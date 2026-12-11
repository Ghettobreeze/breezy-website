#!/usr/bin/env python3
"""Bake tools/contracts-snapshot.json into open-contracts.html between <!-- @contracts --> markers.

Rows are checked by hand on each source site. assets/pages/contracts.js hides cards whose
due date has passed, so the list never shows a dead deadline as open.
"""
import html, json, pathlib, re
from urllib.parse import quote

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / "open-contracts.html"
SNAP = ROOT / "tools" / "contracts-snapshot.json"
SRC = {
    "sam": ("SAM.gov", lambda r: "https://sam.gov/search/?index=opp&page=1&sort=-relevance&sfm%5Bstatus%5D%5Bis_active%5D=true&sfm%5BsimpleSearch%5D%5BkeywordRadio%5D=ALL&sfm%5BsimpleSearch%5D%5BkeywordTags%5D%5B0%5D%5Bkey%5D=" + quote(r["ref"]) + "&sfm%5BsimpleSearch%5D%5BkeywordTags%5D%5B0%5D%5Bvalue%5D=" + quote(r["ref"])),
    "bidbuy": ("Illinois BidBuy", lambda r: ("https://www.bidbuy.illinois.gov/bso/external/bidDetail.sdo?bidId=" + quote(r["ref"])) if r["ref"] else "https://www.bidbuy.illinois.gov/bso/view/search/external/advancedSearchBid.xhtml?openBids=true"),
    "cook": ("Cook County Bonfire", lambda r: "https://cookcountyil.bonfirehub.com/portal/?tab=openOpportunities"),
    "chicago": ("City of Chicago solicitations", lambda r: "https://webapps1.chicago.gov/vcsearch/solicitations"),
    "cta": ("City of Chicago solicitations (CTA)", lambda r: "https://webapps1.chicago.gov/vcsearch/cta/solicitationdetails/" + quote(r["ref"])),
}
LEVEL_ID = {"Federal": "federal", "Illinois": "state", "Cook County": "county", "City of Chicago": "city", "CTA": "city"}
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def esc(s):
    return html.escape(str(s or ""), quote=True)


def nice(iso):
    y, m, d = iso.split("-")
    return f"{MONTHS[int(m) - 1]} {int(d)}, {y}"


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def card(r):
    src_name, link = SRC[r["src"]]
    cid = "c-" + slug(r["ref"] or r["title"])
    ref = f'<dt>Number</dt><dd><code>{esc(r["ref"])}</code></dd>' if r["ref"] else ""
    how = {
        "sam": "Opens a SAM.gov search for this notice number. Free; a SAM.gov account is only needed to bid.",
        "bidbuy": "Opens the bid on Illinois BidBuy. Viewing is free; register as a vendor to respond.",
        "cook": "Opens Cook County's open opportunities. Search the number above.",
        "chicago": "Opens Chicago's active solicitations. Type the number above into Specification #, then open Details.",
        "cta": "Opens the CTA notice. CTA takes bids through its Bonfire portal (free to register).",
    }[r["src"]]
    note = f'<p class="oc-note">{esc(r["note"])}</p>' if r.get("note") else ""
    return (
        f'<details class="gr-card oc-card" id="{esc(cid)}" data-level="{esc(r["level"])}" data-cat="{esc(r["cat"])}" data-due="{esc(r["due"])}">'
        f'<summary><span class="gr-card__top"><span class="gr-status gr-status--open oc-due">Due {esc(nice(r["due"]))}</span>'
        f'<span class="gr-level oc-level--{LEVEL_ID[r["level"]]}">{esc(r["level"])}</span><span class="gr-level">{esc(r["kind"])}</span></span>'
        f'<span class="gr-card__name">{esc(r["title"])}</span>'
        f'<span class="gr-card__where">{esc(r["where"])} · {esc(r["buyer"])}</span></summary>'
        f'<div class="gr-card__body"><dl>'
        f'<dt>Buyer</dt><dd>{esc(r["buyer"])}</dd>'
        f'<dt>Where</dt><dd>{esc(r["where"])}</dd>'
        f'<dt>Type</dt><dd>{esc(r["kind"])}</dd>'
        f'<dt>Due</dt><dd>{esc(nice(r["due"]))} (check the notice for the exact time)</dd>'
        f'{ref}<dt>Listed on</dt><dd>{esc(src_name)}</dd></dl>'
        f'{note}<p class="gr-tags"><span class=tag>{esc(r["cat"])}</span></p>'
        f'<p class="gr-card__links"><a class="btn btn--primary btn--sm" href="{esc(link(r))}" target="_blank" rel="noopener">Official listing<span class="u-visually-hidden"> for {esc(r["title"])} (opens in a new tab)</span></a> '
        f'<a class="gr-share" href="#{esc(cid)}" data-gr-share>Copy link</a></p>'
        f'<p class="oc-how">{how}</p>'
        f'<p class="gr-fit">Worth bidding? <a href="/government-contracts#services">Get a Bid or No-Bid Review →</a></p>'
        f'</div></details>'
    )


def main():
    data = json.loads(SNAP.read_text())
    rows = sorted(data["rows"], key=lambda r: (r["due"], r["title"].lower()))
    block = "<!-- @contracts -->\n" + "\n".join(card(r) for r in rows) + "\n<!-- /@contracts -->"
    src = PAGE.read_text()
    src = re.sub(r"<!-- @contracts -->.*?<!-- /@contracts -->", lambda _: block, src, flags=re.S)
    src = re.sub(r'data-checked="[^"]*"', f'data-checked="{data["checked"]}"', src)
    src = re.sub(r"<!-- @checked -->.*?<!-- /@checked -->", f"<!-- @checked -->{nice(data['checked'])}<!-- /@checked -->", src)
    PAGE.write_text(src)
    cats = sorted({r["cat"] for r in rows})
    print(f"baked {len(rows)} contracts into {PAGE.name}; categories: {cats}")


if __name__ == "__main__":
    main()
