#!/usr/bin/env python3
"""Build the Free Resources page (resources.html) from tools/resources-guides.json.

Fills three blocks:
  <!-- @res-season -->  ... a banner for any guide with an "expires" date still ahead (seasonal help)
  <!-- @res-start -->   ... "Start here": 4 topics, each opening a short list of situations
  <!-- @res-shelves --> ... the library, one shelf per category, compact cards
Card details come from each guide page itself (read time, number of downloads, checked date), so the cards
never disagree with the guides. Add a guide: add it to the JSON, run this, then run tools/build_search.py.
Usage: python3 tools/build_resources.py [YYYY-MM-DD]
"""
import datetime, html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "tools" / "resources-guides.json"
PAGE = ROOT / "resources.html"

CATS = [  # key, shelf title, short label (tag), one-line shelf intro
    ("work", "Finding work", "Work", "Resumes, interviews, training, remote jobs and spotting scams."),
    ("money", "Money & credit", "Money", "Credit, budgets, cars and protecting what you have."),
    ("housing", "Housing, help & second chances", "Housing & records", "Renting after an eviction, clearing a record, and help right now."),
    ("biz", "Business owners", "Business", "Starting up, getting found, funding, credit and contracts."),
]
TOPICS = [  # key, button label, situations [(text, href)]
    ("work", "Work", [
        ("I just lost my job", "/job-seekers-toolkit#ui"),
        ("I'm applying but nobody calls back", "/resume-templates#bullets"),
        ("I have an interview coming up", "/interview-questions#before"),
        ("I want free job training", "/training-jobs"),
        ("I want to work from home", "/remote-jobs#where"),
        ("Is this job offer real?", "/job-scams#flags"),
        ("My teen wants a job", "/first-job#rules"),
    ]),
    ("money", "Money & credit", [
        ("What's my credit score? What raises it?", "/credit-simulator#sim"),
        ("I'm worried about my credit", "/credit#reports"),
        ("A debt collector keeps calling", "/credit#collectors"),
        ("Money is tight this month", "/budget#budget"),
        ("I need a car", "/car-buying#afford"),
        ("My paycheck doesn't look right", "/job-seekers-toolkit#pay"),
    ]),
    ("housing", "Housing & second chances", [
        ("I have an eviction and need a place", "/rent-after-eviction#see"),
        ("I have a record and I'm job hunting", "/second-chances#rights"),
        ("Clean up my background check", "/background-check#see"),
        ("I need a warm place or heat help this winter", "/winter-help"),
    ]),
    ("biz", "My business", [
        ("I want to start a business", "/start-a-business#structure"),
        ("Customers can't find my business", "/get-found-on-google#setup"),
        ("I need money for my business", "/small-business-help#grants"),
        ("Show me Illinois grants", "/illinois-grants"),
        ("Credit in my business's name", "/business-credit#setup"),
        ("Get certified (minority or women-owned)", "/certifications#check"),
        ("Show me open government contracts", "/open-contracts"),
    ]),
]
SHOW = 3  # cards shown per shelf before "See all" (one row on desktop)


def esc(s):
    return html.escape(str(s or ""), quote=True)


def page_facts(href):
    p = ROOT / (href.strip("/").split("#")[0] + ".html")
    if not p.exists():
        return {}
    s = p.read_text()
    f = {}
    m = re.search(r"<li>(\d+) min read</li>", s)
    if m:
        f["time"] = f"{m[1]} min"
    dl = {re.sub(r"\.[a-z]+$", "", x) for x in re.findall(r'href="(/downloads/[^"]+)"', s)}
    f["downloads"] = len(dl)
    m = re.search(r'guide-meta__by">(?:Checked|Updated) ([A-Z][a-z]{2})[a-z]* (?:\d{1,2}, )?(\d{4})', s)
    if m:
        f["checked"] = f"{m[1]} {m[2]}"
    return f


def meta(g):
    f = page_facts(g["href"])
    first = g.get("kind") or f.get("time", "")
    n = f.get("downloads", 0)
    second = f"{n} free download{'s' if n != 1 else ''}" if n else g.get("extra", "")
    checked = g.get("checked") or f.get("checked") or "Dec 2026"
    return [x for x in (first, second, f"Checked {checked}") if x]


def card(g, i, label):
    items = "".join(f"<li>{esc(x)}</li>" for x in meta(g))
    tool = '<span class="gcard__tool">Tool</span>' if g.get("tool") else ""
    extra = ' data-more' if i >= SHOW else ""
    tags = f'<span class="gcard__tags">{tool}</span>' if tool else ''
    return (f'<a class="gcard gcard--{g["cat"]}" href="{esc(g["href"])}" data-filter-item data-guide="{esc(g["href"])}" '
            f'data-keywords="{esc(g.get("keywords", ""))}"{extra}>'
            f'<span class="gcard__icon" aria-hidden="true">{g.get("icon", "")}</span>'
            f'{tags}'
            f'<h3>{esc(g["title"])}</h3>'
            f'<p class="gcard__when">{esc(g.get("when", ""))}</p>'
            f'<p class="gcard__desc">{esc(g.get("desc", ""))}</p>'
            f'<ul class="gcard__meta">{items}</ul>'
            f'<span class="gcard__go">Open <span class="u-visually-hidden">{esc(g["title"])}</span><span aria-hidden="true">→</span></span></a>')


def main():
    today = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
    guides = json.loads(DATA.read_text())["guides"]
    live = [g for g in guides if not (g.get("expires") and g["expires"] < today)]
    seasonal = [g for g in live if g.get("expires")]

    season = "".join(
        f'<a class="res-season" href="{esc(g["href"])}" data-expires="{esc(g["expires"])}">'
        f'<span class="res-season__badge">Right now</span><span class="res-season__title">{esc(g["title"])}</span>'
        f'<span class="res-season__what">{esc(g.get("desc", ""))}</span><span class="res-season__go" aria-hidden="true">→</span></a>'
        for g in seasonal)

    start = ['<div class="topics">']
    for key, label, sits in TOPICS:
        lis = "".join(f'<li><a href="{esc(h)}">{esc(t)}</a></li>' for t, h in sits)
        start.append(f'<details class="topic topic--{key}" name="topic"><summary><span class="topic__dot" aria-hidden="true"></span>'
                     f'<span class="topic__label">{esc(label)}</span><span class="topic__n">{len(sits)}</span></summary>'
                     f'<ul class="topic__list">{lis}</ul></details>')
    start.append("</div>")

    shelves = []
    for key, title, tag, intro in CATS:
        items = [g for g in live if g["cat"] == key and not g.get("expires")]
        if not items:
            continue
        cards = "".join(card(g, i, tag) for i, g in enumerate(items))
        more = (f'<button type="button" class="shelf__more" data-shelf-more aria-expanded="false">See all {len(items)} in {esc(title.split(",")[0].lower())}</button>'
                if len(items) > SHOW else "")
        shelves.append(f'<section class="shelf shelf--{key}" id="shelf-{key}" aria-labelledby="shelf-{key}-t" data-shelf>'
                       f'<div class="shelf__head"><h3 class="shelf__title" id="shelf-{key}-t"><span class="topic__dot" aria-hidden="true"></span>{esc(title)} <span class="shelf__n">{len(items)}</span></h3>'
                       f'<p class="shelf__intro">{esc(intro)}</p></div>'
                       f'<div class="gcards" data-res-cards>{cards}</div>{more}</section>')

    src = PAGE.read_text()
    for name, block in (("res-season", season), ("res-start", "\n".join(start)), ("res-shelves", "\n".join(shelves))):
        src, n = re.subn(rf"<!-- @{name} -->.*?<!-- /@{name} -->", lambda _: f"<!-- @{name} -->\n{block}\n<!-- /@{name} -->", src, flags=re.S)
        assert n == 1, name
    PAGE.write_text(src)
    print(f"{len(live)} guides ({len(seasonal)} seasonal) on {len(shelves)} shelves")


if __name__ == "__main__":
    main()
