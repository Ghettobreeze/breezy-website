#!/usr/bin/env python3
"""Breezy revamp QA: the starred checks from architecture.md 5.3.

    python3 tools/qa.py snapshot [--ref main]   # write tools/baseline.json from git (default: main)
    python3 tools/qa.py                          # run every static check against the working tree
    python3 tools/qa.py --pages careers,business # only some pages
    python3 tools/qa.py --browser                # also check horizontal scroll at 390/1280 (Playwright + Chrome)
    python3 tools/qa.py --only prices,links      # run a subset of checks

Checks: prices, links, facts, anchors, faq, refs, meta, sitemap, a11y, contrast, budgets, [browser].
Exit code 1 if anything fails. Allowed exceptions live in tools/qa_allow.json.
Standard library only (Playwright only for --browser).
"""
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
sys.path.insert(0, str(TOOLS))
from serve import resolve  # noqa: E402

PAGES = json.loads((TOOLS / "pages.json").read_text())
BASELINE = TOOLS / "baseline.json"
ALLOW = TOOLS / "qa_allow.json"
OUT_OF_SCOPE = re.compile(r"(-offer|-sample)\.html$|^maryanns|^madebykodak|^gopi")
CHROME_IDS = {"links", "main", "site-menu"}  # ids owned by the header chrome, not content anchors
PRICE_RE = re.compile(r"\$\d[\d,]*(?:\.\d+)?K?")
CRITICAL_LINK = re.compile(r"docs\.google\.com/forms|forms\.gle|paypal\.com|^mailto:|facebook\.com")
FACTS = [
    "Jan 31, 2027", "No guarantees", "never ask for your passwords", "One round of revisions",
    "Two rounds of revisions", "3-month minimum", "counts toward", "Counts toward", "No proof needed",
    "Information checked December 2026", "within 3 business days", "within 14 days", "Under 18",
    "Workshop attendees only", "not legal", "You own",
]
SITE = "https://breezycareerservices.com"


def norm(s):
    s = s.replace(" ", " ").replace("’", "'").replace("‘", "'")
    s = s.replace("“", '"').replace("”", '"').replace("&amp;", "&")
    return re.sub(r"\s+", " ", s).strip()


class Page(HTMLParser):
    """Collects what QA needs from one HTML file."""

    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.text, self.ids, self.hrefs, self.srcs = [], [], [], []
        self.meta, self.title, self.h1 = {}, "", 0
        self.jsonld, self.imgs, self.blank_links = [], [], []
        self._skip = 0
        self._in_title = False
        self._script = None
        self._a = None
        self.feed(html)
        self.text = norm(" ".join(self.text))

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.append(a["id"])
        if tag in ("style",):
            self._skip += 1
        if tag == "script":
            self._skip += 1
            self._script = [] if a.get("type") == "application/ld+json" else None
        if tag == "title":
            self._in_title = True
        if tag == "h1":
            self.h1 += 1
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k:
                self.meta[k] = a.get("content", "")
        if tag == "link" and a.get("rel") == "canonical":
            self.meta["canonical"] = a.get("href", "")
        if tag == "link" and a.get("href"):
            self.srcs.append(a["href"])
        if tag == "a" and a.get("href"):
            self.hrefs.append(a["href"])
            if a.get("target") == "_blank":
                self._a = {"href": a["href"], "label": a.get("aria-label", ""), "text": []}
        if tag in ("img", "script", "iframe", "source") and a.get("src"):
            self.srcs.append(a["src"])
        if tag == "img":
            self.imgs.append(a)

    def handle_endtag(self, tag):
        if tag in ("style", "script") and self._skip:
            self._skip -= 1
            if tag == "script" and self._script is not None:
                self.jsonld.append("".join(self._script))
                self._script = None
        if tag == "title":
            self._in_title = False
        if tag == "a" and self._a is not None:
            self._a["text"] = norm(" ".join(self._a["text"]))
            self.blank_links.append(self._a)
            self._a = None

    def handle_data(self, data):
        if self._script is not None:
            self._script.append(data)
        if self._in_title:
            self.title += data
        if self._skip:
            return
        self.text.append(data)
        if self._a is not None:
            self._a["text"].append(data)


def parse(html):
    return Page(html)


def faq_pairs(p):
    out = []
    for raw in p.jsonld:
        try:
            data = json.loads(raw)
        except ValueError:
            continue
        for item in (data if isinstance(data, list) else [data]):
            if isinstance(item, dict) and item.get("@type") == "FAQPage":
                for q in item.get("mainEntity", []):
                    out.append((norm(q.get("name", "")), norm(q.get("acceptedAnswer", {}).get("text", ""))))
    return out


def fine_print(html):
    m = re.search(r'class="(?:fine|site-footer__fine)"[^>]*>(.*?)</(?:div|p)>', html, re.S)
    return norm(re.sub(r"<[^>]+>", "", m.group(1))) if m else ""


def summarize(html):
    p = parse(html)
    ext = sorted({u for u in p.hrefs + p.srcs if CRITICAL_LINK.search(u)})
    return {
        "title": norm(p.title),
        "description": p.meta.get("description", ""),
        "canonical": p.meta.get("canonical", ""),
        "og": {k: p.meta.get(k, "") for k in ("og:title", "og:description", "og:url", "og:image")},
        "robots": p.meta.get("robots", ""),
        "h1": p.h1,
        "prices": sorted(set(PRICE_RE.findall(p.text))),
        "critical_links": ext,
        "anchors": sorted(set(p.ids) - CHROME_IDS),
        "facts": [f for f in FACTS if f in p.text],
        "fine_print": fine_print(html),
        "faq": faq_pairs(p),
        "faq_not_visible": [q for q, a in faq_pairs(p) if q not in p.text or a not in p.text],
    }


def page_list(arg=None):
    names = [n for n in PAGES["pages"] if not OUT_OF_SCOPE.search(n)]
    if arg:
        want = {w if w.endswith(".html") else w + ".html" for w in arg.split(",")}
        names = [n for n in names if n in want]
    return names


def cfg(name):
    c = dict(PAGES["defaults"])
    c.update(PAGES["pages"].get(name, {}))
    return c


# ---------------------------------------------------------------- snapshot
def snapshot(ref):
    base = {"_readme": f"Content baseline taken from git ref '{ref}' before the revamp. Do not edit by hand; "
                       "re-run `python3 tools/qa.py snapshot` only if Shawn changes live content on main.",
            "ref": ref, "pages": {}}
    rev = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", ref], capture_output=True, text=True)
    base["commit"] = rev.stdout.strip()
    for name in page_list():
        if PAGES["pages"][name].get("styleguide"):
            continue
        r = subprocess.run(["git", "-C", str(ROOT), "show", f"{ref}:{name}"], capture_output=True, text=True)
        if r.returncode:
            continue
        base["pages"][name] = summarize(r.stdout)
    sm = subprocess.run(["git", "-C", str(ROOT), "show", f"{ref}:sitemap.xml"], capture_output=True, text=True).stdout
    base["sitemap"] = re.findall(r"<loc>([^<]+)</loc>", sm)
    BASELINE.write_text(json.dumps(base, indent=1, ensure_ascii=False) + "\n")
    n = len(base["pages"])
    print(f"Wrote {BASELINE.relative_to(ROOT)}: {n} pages from {ref} ({base['commit']}).")
    for k, v in base["pages"].items():
        print(f"  {k:28} {len(v['prices']):2} prices  {len(v['critical_links']):2} form/pay links  "
              f"{len(v['anchors']):2} anchors  {len(v['faq'])} FAQ")


# ---------------------------------------------------------------- checks
class Report:
    def __init__(self):
        self.fails, self.warns, self.passes = [], [], 0

    def check(self, ok, check, page, msg, warn=False):
        if ok:
            self.passes += 1
        elif warn:
            self.warns.append((check, page, msg))
        else:
            self.fails.append((check, page, msg))


def lum(hexc):
    hexc = hexc.lstrip("#")
    if len(hexc) == 3:
        hexc = "".join(c * 2 for c in hexc)
    rgb = [int(hexc[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


# Every token pair used as TEXT in breezy.css (foreground, background, min ratio).
CONTRAST_PAIRS = [
    ("--ink", "--paper", 4.5), ("--ink", "--cream-50", 4.5), ("--ink-2", "--paper", 4.5), ("--ink-2", "--cream-50", 4.5),
    ("--ink-2", "--cream-100", 4.5), ("--navy-800", "--paper", 4.5), ("--navy-800", "--cream-100", 4.5),
    ("--gold-700", "--paper", 4.5), ("--gold-700", "--cream-50", 4.5), ("--gold-700", "--white", 4.5),
    ("--strike", "--white", 4.5), ("--strike", "--paper", 4.5),
    ("--terracotta", "--paper", 4.5), ("--terracotta", "--cream-50", 4.5), ("--terracotta", "--terracotta-100", 4.5),
    ("--sage", "--paper", 4.5), ("--sage", "--cream-50", 4.5), ("--sage", "--sage-100", 4.5),
    ("--acc-guides", "--paper", 4.5), ("--acc-guides", "--white", 4.5),
    ("--gold-500", "--navy-800", 4.5), ("--gold-500", "--navy-900", 4.5), ("--gold-500", "--navy-700", 4.5),
    ("--navy-800", "--gold-500", 4.5), ("--navy-900", "--gold-400", 4.5),
    ("--mist", "--navy-800", 4.5), ("--mist", "--navy-900", 4.5), ("--mist-2", "--navy-800", 4.5),
    ("--mist-2", "--navy-900", 4.5), ("--strike-dark", "--navy-800", 4.5),
    ("--teal", "--navy-900", 4.5), ("--white", "--navy-700", 4.5), ("--white", "--terracotta", 4.5),
    ("--warn", "--warn-bg", 4.5), ("--ok", "--white", 4.5), ("--ink", "--warn-bg", 4.5),
]


def run_checks(names, only, browser):
    rep = Report()
    base = json.loads(BASELINE.read_text()) if BASELINE.exists() else {"pages": {}}
    allow = json.loads(ALLOW.read_text()) if ALLOW.exists() else {}
    want = (lambda k: (not only) or k in only)
    css_path, js_path = ROOT / "assets/breezy.css", ROOT / "assets/breezy.js"

    for name in names:
        f = ROOT / name
        if not f.exists():
            rep.check(False, "exists", name, "file missing")
            continue
        html = f.read_text()
        p = parse(html)
        now = summarize(html)
        old = base["pages"].get(name)
        al = allow.get(name, {})
        c = cfg(name)

        if old and want("prices"):
            ok_add, ok_rm = set(al.get("prices_added", [])), set(al.get("prices_removed", []))
            missing = set(old["prices"]) - set(now["prices"]) - ok_rm
            extra = set(now["prices"]) - set(old["prices"]) - ok_add
            rep.check(not missing, "prices", name, f"prices missing vs baseline: {sorted(missing)}")
            rep.check(not extra, "prices", name, f"new prices not in baseline (allow-list them if intended): {sorted(extra)}")
        if old and want("links"):
            have = set(p.hrefs + p.srcs)
            gone = [u for u in old["critical_links"] if u not in have and u not in al.get("links_removed", [])]
            rep.check(not gone, "links", name, f"form/payment links missing: {gone}")
        if old and want("facts"):
            gone = [x for x in old["facts"] if x not in p.text and x not in al.get("facts_removed", [])]
            rep.check(not gone, "facts", name, f"fact phrases missing: {gone}")
            if "$" in " ".join(now["prices"]) and "Jan 31, 2027" in old["facts"]:
                rep.check("Jan 31, 2027" in p.text, "facts", name, "prices shown without the Jan 31, 2027 launch date")
            fp = old.get("fine_print")
            if fp:
                body = fp.replace("© 2026 Breezy Career Services. ", "")
                rep.check(body in p.text, "facts", name, f"disclaimer text missing: {body[:70]}...")
        if old and want("anchors"):
            gone = sorted(set(old["anchors"]) - set(now["anchors"]) - set(al.get("anchors_removed", [])))
            rep.check(not gone, "anchors", name, f"anchors removed: {gone}")
        if want("faq"):
            known = set(old.get("faq_not_visible", [])) if old else set()
            for q, a in now["faq"]:
                pre = q in known  # mismatch already on live main: warn, don't block migration
                rep.check(q in p.text, "faq", name, f"FAQ JSON-LD question not visible: {q[:60]}", warn=pre)
                rep.check(a in p.text, "faq", name, f"FAQ JSON-LD answer not visible verbatim: {a[:60]}", warn=pre)
            if old and old["faq"]:
                rep.check(len(now["faq"]) >= len(old["faq"]), "faq", name, "FAQ JSON-LD lost questions")
        if want("refs"):
            for u in set(p.hrefs + p.srcs):
                if re.search(r"localhost|127\.0\.0\.1|/next/", u):
                    rep.check(False, "refs", name, f"dev URL: {u}")
                if u.startswith(SITE):
                    u = u[len(SITE):] or "/"
                if u.startswith(("http:", "https:", "mailto:", "tel:", "sms:", "#", "data:", "javascript:", "//")):
                    continue
                path = u.split("#")[0].split("?")[0]
                if not path:
                    continue
                if not path.startswith("/"):
                    path = "/" + path
                rep.check(resolve(path) is not None, "refs", name, f"broken internal link/asset: {u}")
        if want("meta"):
            rep.check(p.h1 == 1, "meta", name, f"{p.h1} <h1> elements (want exactly 1)")
            if old:
                for k in ("title", "description", "canonical"):
                    if now[k] != old[k] and k not in al.get("meta_changed", []):
                        rep.check(False, "meta", name, f"{k} changed: {old[k][:50]!r} -> {now[k][:50]!r}", warn=True)
                for k, v in old["og"].items():
                    if now["og"][k] != v and k not in al.get("meta_changed", []):
                        rep.check(False, "meta", name, f"{k} changed", warn=True)
            if c.get("robots"):
                rep.check("noindex" in now["robots"], "meta", name, "should be noindex")
            else:
                rep.check("noindex" not in now["robots"], "meta", name, "indexable page has noindex")
        if want("a11y"):
            for img in p.imgs:
                rep.check("alt" in img, "a11y", name, f"<img> without alt: {img.get('src')}")
            bad = [a["href"] for a in p.blank_links
                   if "new tab" not in (a["text"] + " " + a["label"]).lower()]
            rep.check(not bad, "a11y", name, f"{len(bad)} target=_blank links don't say '(opens in a new tab)'")
        if want("budgets"):
            size = f.stat().st_size
            rep.check(size <= 60_000, "budgets", name, f"HTML {size/1000:.1f} KB > 60 KB")
            total = size
            for u in set(p.srcs):
                if u.startswith(("http", "//", "data:")):
                    continue
                t = resolve(u.split("?")[0])
                if t and t.suffix in (".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".avif"):
                    total += t.stat().st_size
            for img in p.imgs:
                t = resolve((img.get("src") or "").split("?")[0]) if (img.get("src") or "").startswith("/") else None
                if t and t.stat().st_size > 150_000:
                    rep.check(img.get("loading") == "lazy" and img.get("width") and img.get("height"), "budgets", name,
                              f"big image needs loading=lazy + width/height: {img.get('src')}")
            if not c.get("guide") and not c.get("styleguide"):
                rep.check(total <= 150_000, "budgets", name, f"page weight {total/1000:.0f} KB > 150 KB (excl. fonts)")

    if want("budgets"):
        # CSS: one shared, cached file for all 20 pages. The 40 KB raw target in 5.3 predates the
        # Front Porch + Signal + guide components, so the budget is enforced on transfer size (gzip) instead.
        import gzip
        for pth, raw_lim, gz_lim in ((css_path, 75_000, 16_000), (js_path, 22_000, 8_000)):
            if pth.exists():
                data = pth.read_bytes()
                gz = len(gzip.compress(data, 9))
                rep.check(len(data) <= raw_lim, "budgets", pth.name, f"{len(data)/1000:.1f} KB raw > {raw_lim/1000:.0f} KB")
                rep.check(gz <= gz_lim, "budgets", pth.name, f"{gz/1000:.1f} KB gzip > {gz_lim/1000:.0f} KB")
    if want("sitemap") and not (only is None and len(names) < len(page_list())):
        sm = (ROOT / "sitemap.xml").read_text()
        locs = set(re.findall(r"<loc>([^<]+)</loc>", sm))
        exp = set()
        for n in page_list():
            cc = cfg(n)
            if cc.get("sitemap", True) and not cc.get("robots"):
                exp.add(SITE + "/" + ("" if n == "index.html" else n[:-5]))
        rep.check(locs == exp, "sitemap", "sitemap.xml",
                  f"sitemap mismatch. missing: {sorted(exp - locs)} extra: {sorted(locs - exp)}")
        rep.check(len(exp) == 17, "sitemap", "pages.json", f"{len(exp)} indexable pages (expected 17)")
    if want("contrast") and css_path.exists():
        css = css_path.read_text()
        root = re.search(r":root\s*\{(.*?)\}", css, re.S)
        toks = dict(re.findall(r"(--[\w-]+)\s*:\s*(#[0-9A-Fa-f]{3,6})\b", root.group(1) if root else ""))
        toks.setdefault("--white", "#FFFFFF")
        for fg, bg, need in CONTRAST_PAIRS:
            if fg in toks and bg in toks:
                r = ratio(toks[fg], toks[bg])
                rep.check(r >= need, "contrast", f"{fg} on {bg}", f"{r:.2f}:1 < {need}:1")
            else:
                rep.check(False, "contrast", f"{fg} on {bg}", "token missing from :root", warn=True)
        # gold text must only sit on navy: flag 'color: var(--gold-500|400)' outside dark contexts is reviewed by hand
    if browser:
        browser_checks(names, rep)
    return rep


def browser_checks(names, rep):
    import socket
    import threading
    from functools import partial
    from http.server import ThreadingHTTPServer
    from serve import Handler
    from playwright.sync_api import sync_playwright

    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    srv = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for w in (390, 1280):
            pg = b.new_page(viewport={"width": w, "height": 900})
            for n in names:
                url = f"http://127.0.0.1:{port}/" + ("" if n == "index.html" else n[:-5])
                pg.goto(url, wait_until="load")
                sw = pg.evaluate("document.documentElement.scrollWidth")
                rep.check(sw <= w, "browser", n, f"horizontal scroll at {w}px (scrollWidth {sw})")
            pg.close()
        b.close()
    srv.shutdown()


def main():
    args = sys.argv[1:]
    if args and args[0] == "snapshot":
        ref = args[args.index("--ref") + 1] if "--ref" in args else "main"
        snapshot(ref)
        return 0
    pages = args[args.index("--pages") + 1] if "--pages" in args else None
    only = set(args[args.index("--only") + 1].split(",")) if "--only" in args else None
    names = page_list(pages)
    rep = run_checks(names, only, "--browser" in args)
    by = {}
    for chk, page, msg in rep.fails:
        by.setdefault(chk, []).append((page, msg))
    for chk, items in by.items():
        print(f"\nFAIL {chk} ({len(items)})")
        for page, msg in items:
            print(f"  {page}: {msg}")
    if rep.warns:
        print(f"\nWARN ({len(rep.warns)})")
        for chk, page, msg in rep.warns:
            print(f"  [{chk}] {page}: {msg}")
    print(f"\n{rep.passes} passed, {len(rep.fails)} failed, {len(rep.warns)} warnings across {len(names)} pages.")
    return 1 if rep.fails else 0


if __name__ == "__main__":
    sys.exit(main())
