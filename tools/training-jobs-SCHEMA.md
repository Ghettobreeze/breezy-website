# Training & Jobs guide — data schema (JSON array of entries)

Each entry is an object:
- "id": short kebab-case unique id (prefix with your file letter, e.g. "a-malcolm-x-cna")
- "cat": one of "healthcare", "trades", "tech", "culinary", "youth", "reentry", "fairs", "help"
- "name": program or event name as the organizer writes it
- "org": who runs it
- "what": 1–2 plain-English sentences, max ~220 characters, what you learn/get
- "cost": short, e.g. "Free", "Free (WIOA may pay)", "$3,900", "Tuition + fees (call)", or "" if unknown
- "pay": paid training / stipend wording if any, e.g. "$17.50/hr while training", "$200/mo stipend", else ""
- "length": e.g. "16 weeks", "10 days", "" if unknown
- "who": short eligibility, e.g. "18+, low-income, no diploma needed"
- "when": next start / schedule / "Open enrollment" / "Rolling" ; for events the human-readable date+time
- "date": ISO date "YYYY-MM-DD" ONLY for one-day events or a hard deadline (so the page can hide it after it passes); "" otherwise
- "end": ISO last date for multi-date series or a program whose application closes on a known date; "" otherwise
- "where": street address, city (or "Online")
- "area": one of "south-side", "south-suburbs", "chicago", "west-side", "online", "will-county", "statewide"
- "phone": as published, or ""
- "url": the official page a reader should open (organizer's own page preferred)
- "apply": how to start, short (e.g. "Wednesday info sessions 9 a.m. or 4 p.m.")
- "note": caveats in plain words (e.g. "Call to confirm the next start date"); keep short; "" if none
- "verified": "YYYY-MM-DD" date the fact was checked in the notes
- "source": URL(s) the facts came from (string)

Rules:
- Use ONLY facts in the notes files given to you. Never invent numbers, dates, phones or addresses.
- Leave out anything already expired as of 2026-12-23, closed programs, things the notes say were shut down, and things with no official source.
- Where notes conflict, follow the browser follow-up notes (browser_*.md, checked 2026-12-23) and say "call to confirm" in "note".
- Items marked [confirm] may be included only if the core facts come from an official page; put the uncertainty in "note".
- Plain language, no jargon, no ALL CAPS. Write "Free" only where the source says free.
- Output: a valid JSON array, UTF-8, pretty-printed, saved to the path you're given. Validate it with python3 -c "import json;json.load(open(PATH))".
