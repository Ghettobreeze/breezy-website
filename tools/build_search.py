#!/usr/bin/env python3
"""Build assets/search-index.json for the site search (assets/search.js) and the /resources card filter.

    python3 tools/build_search.py           # rebuild the index from sitemap.xml
    python3 tools/build_search.py --check   # exit 1 if the index is out of date

For every page in sitemap.xml it reads the <title>, meta description, H1 and H2s. On top of that it adds
hand-written entries for the free tools (deep links into a guide), short names, labels (free tool, free guide,
paid service) and keywords, plus a synonyms map so "calculator" also finds "simulator", "felony" finds the
record guides, and so on. Edit NAMES, KEYWORDS, TOOLS and SYN below, then run it again.
Standard library only. Re-run after adding a page or changing headings (the --check mode tells you).
"""
import json
import re
import sys
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "search-index.json"
SITE = "https://breezycareerservices.com"

# short display names (the <title> tags are written for Google and are long)
NAMES = {
    "/": "Breezy Career Services home",
    "/section-8": "Section 8: open waitlists + how to apply",
    "/careers": "Career services for job seekers",
    "/business": "Business services: Google, websites, plans",
    "/illinois-grants": "Illinois small business grants list",
    "/small-business-grants": "National small business grants list",
    "/grant-help": "Grant writing help",
    "/website-design": "Small business website design",
    "/government-contracts": "Government contracts help",
    "/open-contracts": "Open Illinois bids and contracts",
    "/start": "Start a career form",
    "/check": "Free 3-question business check",
    "/visibility-check": "Free visibility check for your business",
    "/community": "Free community workshops",
    "/about": "About Shawn and Breezy",
    "/credit": "Free credit help and dispute letters",
    "/credit-roadmap": "The road to excellent credit",
    "/credit-simulator": "Credit score calculator",
    "/car-buying": "Car buying guide",
    "/resources": "All free guides and tools",
    "/budget": "Budget basics and budget template",
    "/resume-templates": "Free resume templates",
    "/interview-questions": "Interview questions and answers",
    "/job-seekers-toolkit": "Job seeker toolkit and unemployment",
    "/job-scams": "How to spot a job scam",
    "/first-job": "Your first job (teens and parents)",
    "/second-chances": "Second chances: clear your record",
    "/background-check": "What's on your background check",
    "/get-found-on-google": "Get found on Google",
    "/start-a-business": "How to start a business or LLC",
    "/buy-a-franchise": "How to buy a franchise",
    "/certifications": "Business certifications (MBE, WBE, DBE)",
    "/protect-your-assets": "Protect your assets from creditors and lawsuits",
    "/business-credit": "Build business credit",
    "/small-business-help": "Free help and funding for small businesses",
    "/privacy": "Privacy policy",
    "/terms": "Terms and refunds",
}
MERGE = {"/credit-simulator", "/illinois-grants", "/small-business-grants", "/open-contracts"}
PAID = {"/careers", "/business", "/website-design", "/grant-help", "/government-contracts", "/start"}
OTHER = {"/", "/about", "/privacy", "/terms", "/resources", "/community", "/check", "/visibility-check"}

# hidden keywords: words people type that the page itself may not use
KEYWORDS = {
    "/section-8": "section 8 housing choice voucher waitlist waiting list open apply hud rent help landlord portability income limits public housing",
    "/credit-simulator": "credit score calculator simulator estimator checker fico what if raise my score improve score points",
    "/credit": "credit repair fix my credit dispute letter errors wrong item collections credit report equifax experian transunion debt collector",
    "/credit-roadmap": "build credit excellent credit 700 740 800 secured card bad credit no credit card balance calculator utilization",
    "/car-buying": "car auto loan payment calculator down payment dealer used car buy here pay here financing need a car",
    "/budget": "budget template spreadsheet excel worksheet money tight bills pay stub taxes save money",
    "/resume-templates": "resume cv template word pdf ats bullets no calls cover letter",
    "/interview-questions": "interview questions answers star tell me about yourself weakness thank you note",
    "/job-seekers-toolkit": "unemployment ides lost my job laid off fired american job center training job tracker paycheck wage theft",
    "/job-scams": "scam fake job offer check fraud red flags",
    "/first-job": "teen first job how old age 14 15 16 work permit hours parent student summer job",
    "/second-chances": "record felony conviction arrest expunge expungement seal clear my record ban the box second chance fair chance hire felons bonded bonding",
    "/background-check": "background check criminal record felony bonded bonding federal bonding program what employers see report errors",
    "/get-found-on-google": "google maps google business profile reviews local seo show up on google",
    "/start-a-business": "start a business llc register illinois ein sole proprietor side hustle license",
    "/buy-a-franchise": "franchise buy franchise fdd disclosure document sba franchise directory loan franchise cost listings vetfran veteran discount",
    "/certifications": "certification certified minority women owned mbe wbe dbe sbe veteran vbe diverse supplier",
    "/protect-your-assets": "asset protection protect my assets creditors lawsuit sued judgment garnishment garnish wages exemptions homestead trust living trust llc umbrella insurance bankruptcy social security",
    "/business-credit": "business credit net 30 duns d-u-n-s vendor tradelines ein credit",
    "/small-business-help": "funding loans grants free money sba sbdc mentor kiva microloan",
    "/illinois-grants": "grants free money funding illinois small business grant list",
    "/small-business-grants": "grants free money funding national nationwide usa united states small business grant list startup women minority black veteran farm artist contest grant scam",
    "/open-contracts": "bids rfp rfq government contracts open bids city county state bid opportunities",
    "/grant-help": "grant writer grant writing application proposal paid help",
    "/government-contracts": "government contracts help bid proposal paid help",
    "/careers": "resume writing linkedin career coach job search help paid packages",
    "/website-design": "website web design web designer web page site builder prices cost paid help",
    "/business": "website web design google listing marketing prices",
    "/check": "free check quick google listing business",
    "/visibility-check": "free check audit business review",
    "/community": "workshop class seminar church library bank",
    "/about": "shawn breeze contact who",
}

# free tools: deep links into guides, ranked first
TOOLS = [
    ("/credit-simulator#sim", "Credit score calculator", "Move a few sliders, see an estimated score range and what raises it most.", "credit score calculator simulator fico estimate what if raise score"),
    ("/credit#letter-builder", "Dispute letter builder", "Fill in a credit dispute letter online, then print or save it.", "dispute letter credit report error wrong item template"),
    ("/budget#download", "Budget template (Excel or PDF)", "A simple monthly budget spreadsheet you can download.", "budget template spreadsheet excel pdf worksheet"),
    ("/resume-templates#templates", "Resume templates (Word or PDF)", "Two ATS-friendly resume templates to download.", "resume templates word pdf cv download"),
    ("/illinois-grants", "Illinois grants list", "Open grants for Illinois small businesses, updated monthly.", "grants list free money funding"),
    ("/small-business-grants", "National grants list", "Small business grants anyone in the U.S. can apply for, updated monthly.", "grants list free money funding national usa"),
    ("/open-contracts", "Open Illinois bids", "Government contracts small businesses can bid on.", "bids contracts rfp open"),
    ("/credit-roadmap#calc", "Card balance calculator", "How much to pay down to lower your credit card use.", "credit card balance utilization calculator"),
    ("/car-buying#calc", "Car payment calculator", "What car payment you can really afford.", "car payment loan calculator afford down payment"),
    ("/interview-questions#star", "STAR answer planner", "Plan interview answers with the STAR formula.", "star interview answer planner"),
    ("/job-seekers-toolkit#tracker", "Job search tracker", "A free spreadsheet to track your applications.", "job search tracker spreadsheet applications"),
]
EXTRA = [
    ("tel:+17083947489", "Call or text Breezy: (708) 394-7489", "Talk to a real person.", "contact phone call text number reach talk", "contact"),
    ("mailto:breezycareerservices@gmail.com", "Email Breezy", "breezycareerservices@gmail.com", "contact email reach question", "contact"),
    ("/pay", "Pay online", "PayPal, Venmo or card.", "pay invoice payment paypal venmo card", "other"),
    ("/hardship", "Hardship help", "Money tight? Tell us what you can pay. No proof needed.", "hardship cant afford discount payment plan free help", "other"),
]

# query synonyms: a word typed on the left also matches the words on the right
SYN = {
    "evicted": ["eviction", "rent"], "eviction": ["evicted", "rent", "landlord"], "evict": ["eviction"], "landlord": ["eviction", "rent"], "apartment": ["rent", "eviction"], "housing": ["rent", "eviction"],
    "christmas": ["holiday", "toys"], "toys": ["holiday", "toy"], "holiday": ["christmas", "toys"], "heat": ["heating", "liheap", "winter"], "winter": ["cold", "warming", "heat"], "section 8": ["voucher", "housing choice", "waitlist"], "voucher": ["section 8", "housing choice"], "waitlist": ["waiting list", "section 8"], "hud": ["section 8", "voucher", "public housing"], "warming": ["winter", "cold"], "shutoff": ["disconnection", "heat"],
    "remote": ["work from home", "online"], "wfh": ["remote", "work from home"], "online": ["remote"],
    "training": ["job training", "apprenticeship", "program"], "cdl": ["truck", "training"], "cna": ["nursing assistant", "training"], "apprenticeship": ["training", "trades"], "fair": ["job fair", "hiring event"],
    "calculator": ["simulator", "estimator", "calc"], "simulator": ["calculator"], "calc": ["calculator"],
    "score": ["credit score", "fico"], "fico": ["score"],
    "dispute": ["letter", "error"], "letter": ["dispute", "letters"], "error": ["dispute", "wrong"], "repair": ["dispute", "fix"], "fix": ["repair", "dispute"],
    "felony": ["record", "expunge", "conviction", "criminal", "background", "bonded"], "felon": ["felony", "record"],
    "record": ["expunge", "felony", "background", "conviction"], "expunge": ["record", "expungement", "seal"], "expungement": ["expunge", "record"],
    "bonded": ["bonding", "bond"], "bond": ["bonding", "bonded"], "background": ["record", "criminal"], "criminal": ["record", "background"],
    "llc": ["start a business", "register"], "business": ["llc", "company"], "start": ["starting", "llc"],
    "grant": ["grants", "funding", "free money"], "money": ["funding", "grant", "budget"], "funding": ["grant", "loan"],
    "bid": ["bids", "contract", "rfp"], "bids": ["contracts", "rfp"], "contract": ["contracts", "bid"], "rfp": ["bid", "contract"],
    "budget": ["spreadsheet", "budgeting"], "spreadsheet": ["budget", "excel", "template", "tracker"], "excel": ["spreadsheet"], "template": ["templates", "download"],
    "resume": ["resumes", "cv"], "cv": ["resume"], "cover": ["cover letter"],
    "unemployment": ["ides", "lost my job", "laid off"], "ides": ["unemployment"], "laid": ["unemployment", "lost"], "fired": ["unemployment", "lost"],
    "teen": ["first job", "teens", "how old"], "old": ["age", "how old"], "age": ["how old", "old"], "permit": ["work permit"], "kid": ["teen"], "son": ["teen"], "daughter": ["teen"],
    "car": ["auto", "vehicle"], "auto": ["car"], "loan": ["loans", "financing"],
    "certified": ["certification", "mbe", "wbe"], "certification": ["certified", "mbe", "wbe", "dbe"], "minority": ["mbe", "certification"], "women": ["wbe", "certification"],
    "net": ["net 30"], "duns": ["d-u-n-s"],
    "google": ["maps", "reviews", "business profile"], "reviews": ["google"], "website": ["web", "site"],
    "scam": ["scams", "fake", "fraud"], "fake": ["scam"],
    "interview": ["interviews", "questions"], "job": ["jobs", "work"], "work": ["job", "jobs"],
    "phone": ["call", "contact"], "call": ["phone", "contact"], "contact": ["call", "email"], "email": ["contact"],
    "pay": ["payment", "invoice"], "invoice": ["pay"],
    "workshop": ["workshops", "class"], "class": ["workshop"],
}

TAG = re.compile(r"<[^>]+>")


def text(s):
    return re.sub(r"\s+", " ", unescape(TAG.sub(" ", s))).strip()


def page_file(path):
    return ROOT / ("index.html" if path == "/" else path.lstrip("/") + ".html")


def build():
    locs = re.findall(r"<loc>([^<]+)</loc>", (ROOT / "sitemap.xml").read_text())
    entries, tool_at = [], {}
    for url, name, desc, kw in TOOLS:
        entries.append({"t": name, "u": url, "d": desc, "k": kw, "y": "tool"})
        tool_at[url.split("#")[0]] = entries[-1]
    for loc in locs:
        path = loc[len(SITE):] or "/"
        f = page_file(path)
        if not f.exists():
            continue
        html = f.read_text()
        main = html.split('<main', 1)[-1].split('</main>', 1)[0]
        title = text((re.search(r"<title>(.*?)</title>", html, re.S) or [None, ""])[1])
        desc = unescape((re.search(r'<meta name="description" content="([^"]*)"', html) or [None, ""])[1])
        h1 = text((re.search(r"<h1[^>]*>(.*?)</h1>", main, re.S) or [None, ""])[1])
        h2 = [text(h) for h in re.findall(r"<h2[^>]*>(.*?)</h2>", main, re.S)]
        h2 = [h for h in dict.fromkeys(h2) if h][:24]
        y = "paid" if path in PAID else "other" if path in OTHER else "guide"
        if path in MERGE:  # the page *is* the tool: one result, not two
            t = tool_at[path]
            t["k"] += " " + " ".join(x for x in (KEYWORDS.get(path, ""), title, h1) if x)
            t["h"] = " · ".join(h2)
            continue
        entries.append({"t": NAMES.get(path, title.split(" | ")[0]), "u": path, "d": desc,
                        "k": " ".join(x for x in (KEYWORDS.get(path, ""), title, h1) if x), "h": " · ".join(h2), "y": y})
    for url, name, desc, kw, y in EXTRA:
        entries.append({"t": name, "u": url, "d": desc, "k": kw, "y": y})
    return {"_readme": "Built by tools/build_search.py from sitemap.xml. Do not edit by hand.", "syn": SYN, "pages": entries}


def main():
    data = json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--check" in sys.argv:
        same = OUT.exists() and OUT.read_text() == data
        print("search index is up to date" if same else "search index is OUT OF DATE: run python3 tools/build_search.py")
        return 0 if same else 1
    OUT.write_text(data)
    print(f"wrote {OUT.relative_to(ROOT)}: {len(json.loads(data)['pages'])} entries, {len(data.encode())/1000:.1f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
