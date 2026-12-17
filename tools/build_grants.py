#!/usr/bin/env python3
"""Bake grant cards into the two grant list pages, between <!-- @grants --> markers.

illinois-grants.html      <- tools/grants-snapshot.json. The live page re-renders from the published Google
                             Sheet (data-csv on [data-gr-list]); this static copy is what search engines and
                             no-JS visitors see, and the fallback if Google is slow.
small-business-grants.html <- tools/national-grants.json (the source of truth for the national list; no sheet).
                             Also fills the hero counts between <!-- @ng-stats --> markers.

Card markup must match renderCard() in assets/pages/grants.js.
"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / "illinois-grants.html"
SNAP = ROOT / "tools" / "grants-snapshot.json"
NAT_PAGE = ROOT / "small-business-grants.html"
NAT = ROOT / "tools" / "national-grants.json"
COLS = ["id", "program", "funder", "level", "area", "cats", "who", "amount", "status", "deadline", "link", "checked"]
STATUS_CLASS = {"Open": "open", "Rolling": "open", "Opens in rounds": "rounds", "Closed for now": "closed"}
LEVEL_LABEL = {"State": "Illinois", "City": "City", "County": "County", "Regional": "Regional", "National": "National"}
ORDER = {"Open": 0, "Rolling": 1, "Opens in rounds": 2, "Closed for now": 3}


def esc(s):
    return html.escape(str(s or ""), quote=True)


def nice_date(iso):
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})$", iso or "")
    if not m:
        return iso or ""
    months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
    return f"{months[int(m[2]) - 1]} {int(m[3])}, {m[1]}"


def card(g):
    cats = [c.strip() for c in (g["cats"] or "").split(";") if c.strip()]
    st = g["status"]
    return (
        f'<details class="gr-card" id="{esc(g["id"])}" data-level="{esc(g["level"])}" data-status="{esc(st)}" data-cats="{esc("|".join(cats))}">'
        f'<summary><span class="gr-card__top"><span class="gr-status gr-status--{STATUS_CLASS.get(st, "rounds")}">{esc(st)}</span>'
        f'<span class="gr-level">{esc(LEVEL_LABEL.get(g["level"], g["level"]))}</span></span>'
        f'<span class="gr-card__name">{esc(g["program"])}</span>'
        f'<span class="gr-card__where">{esc(g["area"])} · {esc(g["funder"])}</span>'
        f'<span class="gr-card__amt">{esc(g["amount"])}</span></summary>'
        f'<div class="gr-card__body"><dl>'
        f'<dt>Who qualifies</dt><dd>{esc(g["who"])}</dd>'
        f'<dt>Where</dt><dd>{esc(g["area"])}</dd>'
        f'<dt>Deadline</dt><dd>{esc(g["deadline"])}</dd>'
        f'<dt>Run by</dt><dd>{esc(g["funder"])}</dd></dl>'
        f'<p class="gr-tags">{"".join(f"<span class=tag>{esc(c)}</span>" for c in cats)}</p>'
        f'<p class="gr-card__links"><a class="btn btn--primary btn--sm" href="{esc(g["link"])}" target="_blank" rel="noopener">Official page<span class="u-visually-hidden"> for {esc(g["program"])} (opens in a new tab)</span></a> '
        f'<a class="gr-share" href="#{esc(g["id"])}" data-gr-share>Copy link to this grant</a></p>'
        f'<p class="gr-fit">Not sure you qualify? <a href="/grant-help#services">We\'ll check for you →</a></p>'
        f'<p class="gr-checked">Last checked {esc(nice_date(g["checked"]))}. Always confirm details on the funder\'s page.</p>'
        f'</div></details>'
    )


def bake(page, rows):
    grants = [dict(zip(COLS, r)) for r in rows]
    grants.sort(key=lambda g: (ORDER.get(g["status"], 9), g["program"].lower()))
    block = "<!-- @grants -->\n" + "\n".join(card(g) for g in grants) + "\n<!-- /@grants -->"
    src = page.read_text()
    new = re.sub(r"<!-- @grants -->.*?<!-- /@grants -->", lambda _: block, src, flags=re.S)
    page.write_text(new)
    print(f"baked {len(grants)} grants into {page.name}")
    return grants


def main():
    bake(PAGE, json.loads(SNAP.read_text())["rows"])
    if NAT_PAGE.exists():
        grants = bake(NAT_PAGE, json.loads(NAT.read_text())["rows"])
        n_open = sum(g["status"] in ("Open", "Rolling") for g in grants)
        stats = (f"<!-- @ng-stats --><strong>{len(grants)} grants</strong> on the list. "
                 f"<strong>{n_open} are open now</strong> or take applications year-round.<!-- /@ng-stats -->")
        src = NAT_PAGE.read_text()
        NAT_PAGE.write_text(re.sub(r"<!-- @ng-stats -->.*?<!-- /@ng-stats -->", lambda _: stats, src, flags=re.S))


if __name__ == "__main__":
    main()
