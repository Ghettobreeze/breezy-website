#!/usr/bin/env python3
"""Build training-jobs.html from tools/training-jobs.json.

The JSON is the source of truth (weekly update task edits it, then runs this).
- Entries whose "date" (one-day event / deadline) or "end" (series / application close) has passed are left out.
- Cards are baked into the page so search engines and no-JS visitors see them; assets/pages/training-jobs.js
  adds the category tabs, area filter, "free only" toggle and hides anything that expires after the build.
Usage: python3 tools/build_training_jobs.py [YYYY-MM-DD]   (date defaults to today, America/Chicago)
"""
import datetime, html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "tools" / "training-jobs.json"
PAGE = ROOT / "training-jobs.html"

CATS = [
    ("healthcare", "Healthcare"),
    ("trades", "Trades & CDL"),
    ("tech", "Tech & office"),
    ("culinary", "Food & hospitality"),
    ("youth", "Youth (16–24)"),
    ("reentry", "Second chance"),
    ("fairs", "Job fairs"),
    ("help", "Free job help"),
]
AREAS = {
    "south-side": "Chicago South Side",
    "south-suburbs": "South suburbs",
    "chicago": "Chicago",
    "west-side": "Chicago West Side",
    "online": "Online",
    "will-county": "Will County",
    "statewide": "Statewide",
}
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def esc(s):
    return html.escape(str(s or ""), quote=True)


def nice(iso):
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})$", iso or "")
    return f"{MONTHS[int(m[2]) - 1]} {int(m[3])}, {m[1]}" if m else (iso or "")


def is_free(e):
    return (e.get("cost") or "").lower().startswith("free")


def card(e):
    rows = []
    for label, key in (("What it costs", "cost"), ("Paid while training", "pay"), ("How long", "length"),
                       ("Who it's for", "who"), ("When", "when"), ("Where", "where"), ("How to start", "apply")):
        if e.get(key):
            rows.append(f"<dt>{label}</dt><dd>{esc(e[key])}</dd>")
    phone = e.get("phone") or ""
    tel = re.sub(r"[^\d]", "", phone.split("ext")[0].split("x")[0])
    phone_html = f'<a href="tel:+1{tel[-10:]}">{esc(phone)}</a>' if len(tel) >= 10 else esc(phone)
    if phone:
        rows.append(f"<dt>Phone</dt><dd>{phone_html}</dd>")
    badges = []
    if is_free(e):
        cond = any(w in (e.get("cost") or "").lower() for w in (" if ", "with a", "may pay", "scholarship", "grant"))
        badges.append('<span class="tj-badge tj-badge--free">' + ("Free if you qualify" if cond else "Free") + '</span>')
    if e.get("pay"):
        badges.append('<span class="tj-badge tj-badge--paid">Paid</span>')
    area = AREAS.get(e.get("area"), "")
    link = (f'<a class="btn btn--primary btn--sm" href="{esc(e["url"])}" target="_blank" rel="noopener">Official page'
            f'<span class="u-visually-hidden"> for {esc(e["name"])} (opens in a new tab)</span></a>') if e.get("url") else ""
    note = f'<p class="tj-note">{esc(e["note"])}</p>' if e.get("note") else ""
    return (
        f'<details class="tj-card" id="{esc(e["id"])}" data-cat="{esc(e["cat"])}" data-area="{esc(e.get("area",""))}" '
        f'data-free="{1 if is_free(e) else 0}" data-date="{esc(e.get("date",""))}" data-end="{esc(e.get("end",""))}">'
        f'<summary><span class="tj-card__top">{"".join(badges)}<span class="tj-area">{esc(area)}</span></span>'
        f'<span class="tj-card__name">{esc(e["name"])}</span>'
        f'<span class="tj-card__org">{esc(e.get("org",""))}</span>'
        f'<span class="tj-card__what">{esc(e.get("what",""))}</span></summary>'
        f'<div class="tj-card__body"><dl>{"".join(rows)}</dl>{note}'
        f'<p class="tj-card__links">{link}</p>'
        f'<p class="tj-checked">Checked {esc(nice(e.get("verified","")))}. Programs change, so confirm with the organizer before you go.</p>'
        f"</div></details>"
    )


def main():
    today = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.now(
        datetime.timezone(datetime.timedelta(hours=-6))).date().isoformat()
    data = json.loads(DATA.read_text())
    entries = data["entries"]
    live = [e for e in entries
            if not (e.get("date") and e["date"] < today) and not (e.get("end") and e["end"] < today)]
    # Order: dated events soonest first, then free first, then by name.
    live.sort(key=lambda e: (e.get("date") or e.get("end") or "9999", 0 if is_free(e) else 1, e["name"].lower()))
    tabs, panels = [], []
    for i, (key, label) in enumerate(CATS):
        items = [e for e in live if e["cat"] == key]
        if not items:
            continue
        sel = "true" if not tabs else "false"
        tabs.append(f'<button type="button" role="tab" id="tab-{key}" aria-controls="panel-{key}" aria-selected="{sel}" '
                    f'data-tj-tab="{key}">{esc(label)} <span class="tj-count">{len(items)}</span></button>')
        intro = data.get("intros", {}).get(key, "")
        intro_html = f'<p class="tj-intro">{intro}</p>' if intro else ""
        panels.append(f'<section class="tj-panel" role="tabpanel" id="panel-{key}" aria-labelledby="tab-{key}" data-tj-panel="{key}">'
                      f'<h2 class="tj-panel__title">{esc(label)}</h2>{intro_html}'
                      f'<div class="tj-list">{"".join(card(e) for e in items)}</div>'
                      f'<p class="tj-empty" hidden>Nothing matches these filters in this tab. Try "All areas" or turn off "Free only".</p></section>')
    block = ("<!-- @tj -->\n"
             f'<div class="tj-tabs" role="tablist" aria-label="Kinds of programs">{"".join(tabs)}</div>\n'
             + "\n".join(panels) + "\n<!-- /@tj -->")
    src = PAGE.read_text()
    src = re.sub(r"<!-- @tj -->.*?<!-- /@tj -->", lambda _: block, src, flags=re.S)
    stats = (f"<!-- @tj-stats --><strong>{len(live)} free or low-cost programs, job fairs and help centers</strong>, "
             f"last checked {nice(data.get('checked', today))}.<!-- /@tj-stats -->")
    src = re.sub(r"<!-- @tj-stats -->.*?<!-- /@tj-stats -->", lambda _: stats, src, flags=re.S)
    PAGE.write_text(src)
    print(f"{len(live)} live of {len(entries)} entries; tabs: " + ", ".join(t.split('data-tj-tab="')[1].split('"')[0] for t in tabs))


if __name__ == "__main__":
    main()
