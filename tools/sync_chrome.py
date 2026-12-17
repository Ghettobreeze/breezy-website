#!/usr/bin/env python3
"""Keep the shared chrome (head boilerplate, header/nav, footer, mobile action bar) identical on every page.

    python3 tools/sync_chrome.py --all             # rewrite marker blocks in every page listed in tools/pages.json
    python3 tools/sync_chrome.py careers,about     # only some pages (comma list, with or without .html)
    python3 tools/sync_chrome.py --all --check     # dry run: list pages that would change, exit 1 if any
    python3 tools/sync_chrome.py --all --bump      # also set pages.json "version" to today (cache-busts ?v=)
    python3 tools/sync_chrome.py --help            # this text (no arguments also prints it and changes nothing)

Each page owns these marker pairs (write them empty the first time; the script fills them):
    <!-- @head-common --><!-- /@head-common -->   inside <head>, after <title>/meta/canonical/OG
    <!-- @header --><!-- /@header -->             first thing in <body>
    <!-- @actionbar --><!-- /@actionbar -->       last thing inside <main> (filled only if pages.json gives one)
    <!-- @footer --><!-- /@footer -->             right after </main>
Optional, wherever a page wants it:
    <!-- @tools-strip --><!-- /@tools-strip -->   the "Popular free tools" tiles (tools/partials/tools-strip.html)
It also sets <html class="no-js"> and the page temperature class (t-warm / t-signal) on <body>.
Idempotent. Only files in pages.json are touched, and *-offer, *-sample, maryanns*, madebykodak* and gopi*
pages are refused even if someone lists them. Standard library only.
"""
import datetime
import json
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
PARTIALS = TOOLS / "partials"
REFUSE = re.compile(r"(-offer|-sample)\.html$|^maryanns|^madebykodak|^gopi")
FONTS = {
    "base": "family=Archivo:wdth,wght@100..125,600..800&family=Inter:wght@400..700",
    "t-warm": "family=Archivo:wdth,wght@100..125,600..800&family=Fraunces:opsz,wght,SOFT@9..144,500..700,0..100&family=Inter:wght@400..700",
    "t-signal": "family=Archivo:wdth,wght@100..125,600..800&family=Inter:wght@400..700&family=JetBrains+Mono:wght@500..700",
    "all": "family=Archivo:wdth,wght@100..125,600..800&family=Fraunces:opsz,wght,SOFT@9..144,500..700,0..100&family=Inter:wght@400..700&family=JetBrains+Mono:wght@500..700",
}
SECTIONS = ("careers", "business", "community", "resources", "about")
NEW_TAB = '<span class="u-visually-hidden"> (opens in a new tab)</span>'


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def link_attrs(href, extra=""):
    ext = href.startswith("http")
    return (' target="_blank" rel="noopener"' if ext else "") + extra, (NEW_TAB if ext else "")


def render(name, cfg, version):
    part = {p.stem: p.read_text().strip("\n") for p in PARTIALS.glob("*.html")}
    temp = cfg.get("temperature") or ""
    fonts = FONTS[cfg.get("fonts") or (temp or "base")]
    robots = f'\n<meta name="robots" content="{esc(cfg["robots"])}">' if cfg.get("robots") else ""
    head = part["head"].replace("{{fonts}}", fonts).replace("{{v}}", version).replace("{{robots}}", robots)

    cta = cfg["cta"]
    attrs, hidden = link_attrs(cta["href"], " data-open-pathfinder" if cta.get("pathfinder") else "")
    header = part["header"].replace("{{cta_href}}", esc(cta["href"])).replace("{{cta_attrs}}", attrs)
    header = header.replace("{{cta_label}}", esc(cta["label"]) + hidden).replace("{{v}}", version)
    for s in SECTIONS:
        header = header.replace("{{cur:%s}}" % s, ' aria-current="page"' if cfg.get("section") == s else "")

    ab = cfg.get("actionbar")
    actionbar = ""
    if ab:
        a_attrs, a_hidden = link_attrs(ab["href"])
        actionbar = (part["actionbar"].replace("{{ab_href}}", esc(ab["href"])).replace("{{ab_attrs}}", a_attrs)
                     .replace("{{ab_label}}", esc(ab["label"]) + a_hidden).replace("{{ab_note}}", esc(ab.get("note", ""))))
        if not ab.get("note"):
            actionbar = actionbar.replace('<p class="action-bar__note"></p>\n', "")
    footer = part["footer"].replace("{{disclaimer}}", esc(cfg["disclaimer"]))
    tools = part["tools-strip"].replace("{{tools_all}}", "#guides" if name == "resources.html" else "/resources")
    return {"head-common": head, "header": header, "actionbar": actionbar, "footer": footer, "tools-strip": tools}, temp


def fill(html, key, body):
    pat = re.compile(r"(<!-- @%s -->)(.*?)(<!-- /@%s -->)" % (key, key), re.S)
    if not pat.search(html):
        return html, False
    inner = ("\n" + body + "\n") if body else ""
    return pat.sub(lambda m: m.group(1) + inner + m.group(3), html, count=1), True


def set_classes(html, temp, version):
    html = re.sub(r"<html(?![^>]*\bclass=)([^>]*)>", r'<html\1 class="no-js">', html, count=1)
    html = re.sub(r'(<html[^>]*class=")(?![^"]*\bno-js\b)', r"\1no-js ", html, count=1)

    def body(m):
        attrs = m.group(1)
        cm = re.search(r'class="([^"]*)"', attrs)
        classes = [c for c in (cm.group(1).split() if cm else []) if not c.startswith("t-")]
        if temp:
            classes.insert(0, temp)
        new = ' class="%s"' % " ".join(classes) if classes else ""
        attrs = re.sub(r'\s*class="[^"]*"', "", attrs)
        return "<body%s%s>" % (new, attrs)

    html = re.sub(r"<body([^>]*)>", body, html, count=1)
    return re.sub(r"(/assets/[\w.-]+\.(?:css|js))\?v=\d+", r"\1?v=" + version, html)


def main():
    args = sys.argv[1:]
    known = {"--all", "--check", "--bump", "--help", "-h"}
    bad = [a for a in args if a.startswith("-") and a not in known]
    names = [a for a in args if not a.startswith("-")]
    if not args or "--help" in args or "-h" in args or bad or ("--all" in args) == bool(names) or len(names) > 1:
        print(__doc__.strip())
        if bad:
            print("\nunknown option: " + " ".join(bad))
        elif args and "--help" not in args and "-h" not in args:
            print("\nGive either --all or one comma list of pages, not both.")
        return 0 if (not args or "--help" in args or "-h" in args) else 2
    check = "--check" in args
    pages = json.loads((TOOLS / "pages.json").read_text())
    if "--bump" in args and not check:
        pages["version"] = datetime.date.today().strftime("%Y%m%d")
        p = TOOLS / "pages.json"
        p.write_text(re.sub(r'"version":\s*"\d+"', '"version": "%s"' % pages["version"], p.read_text(), count=1))
    only = names[0] if names else None
    want = {w if w.endswith(".html") else w + ".html" for w in only.split(",")} if only else None
    changed, skipped = [], []
    for name, own in pages["pages"].items():
        if want and name not in want:
            continue
        if REFUSE.search(name):
            print(f"REFUSED (out of scope): {name}")
            continue
        f = ROOT / name
        if not f.exists():
            skipped.append(f"{name} (missing)")
            continue
        cfg = dict(pages["defaults"])
        cfg.update(own)
        blocks, temp = render(name, cfg, pages["version"])
        html = old = f.read_text()
        found = []
        for key, body in blocks.items():
            html, ok = fill(html, key, body)
            if ok:
                found.append(key)
        if not found:
            skipped.append(f"{name} (no markers yet)")
            continue
        for key in ("head-common", "header", "footer"):
            if key not in found:
                print(f"WARN {name}: missing <!-- @{key} --> markers")
        if cfg.get("actionbar") and "actionbar" not in found:
            print(f"WARN {name}: pages.json has an actionbar but the page has no <!-- @actionbar --> markers")
        html = set_classes(html, temp, pages["version"])
        if html != old:
            changed.append(name)
            if not check:
                f.write_text(html)
    verb = "would change" if check else "updated"
    print(f"{verb}: {', '.join(changed) or 'nothing'}")
    if skipped:
        print("skipped: " + ", ".join(skipped))
    return 1 if (check and changed) else 0


if __name__ == "__main__":
    sys.exit(main())
