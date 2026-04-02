#!/usr/bin/env python3
import hashlib
import html
import json
import os
import pathlib
import re
import threading
import time

import requests
from dotenv import load_dotenv
from google import genai
from google.genai import types

ROOT = pathlib.Path(__file__).parent.parent
load_dotenv(ROOT / ".env")

MODEL = "gemini-3.1-flash-lite-preview"

api_key = os.environ.get("GEMINI_API_KEY")
if not api_key:
    raise SystemExit("GEMINI_API_KEY not found in .env")

client = genai.Client(api_key=api_key)

mock_festivals = json.loads((ROOT / "src" / "data" / "mock_festivals.json").read_text())
schema = json.dumps(mock_festivals[0], indent=2)

FIELD_RULES = f"""
For every festival found, return one JSON entry matching this schema exactly:

{schema}

Field rules:
- "id": leave as empty string — will be set automatically
- "url": REQUIRED — the URL you found this festival at. Use the ticket/registration page if available, otherwise the official site, otherwise the aggregator listing URL. Every festival you found has a URL — use it. Never null.
- "image": a relevant Unsplash photo URL, or empty string
- "ticketStatus": "open" | "opening-soon" | "not-announced" | "sold-out"
- "verificationStatus": "confirmed" (official site found) | "likely" (Instagram/social only) | "unconfirmed"
- "festivalLength": "weekend" (≤3 days) | "short" (4–5 days) | "long" (6+ days)
- "category": "coastal" | "city" | "intimate" | "big-gathering"
- "followers": integer from social media, or null if unknown
- "lastUpdate": "April 3, 2026"
- Unknown tickets → ticketStatus "not-announced", one passType with status "not_announced"

STRICT ACCURACY RULES — these override everything else:
- Do NOT invent, guess, or hallucinate any field values.
- If a venue, date, attendee count, or price cannot be confirmed from a real source, set it to null.
- If a festival cannot be found via search at all, omit it entirely.
- "url" must be a real URL you retrieved — not constructed or guessed. It must always be filled.
- "dates", "startDate", "endDate" must come from the actual event page — null if not found.

Only include festivals actually found via search. Return ONLY the raw JSON array, no markdown.
"""

AGGREGATORS = [
    "https://www.oop-trainer.de/tucano/",
    "https://forro.events/events/",
    "https://www.forro-festivals.com/",
]

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; FestivalBot/1.0)"}


def _html_to_text(raw: str, max_chars: int = 8000) -> str:
    """Strip tags and collapse whitespace, keeping readable text."""
    # Remove script/style blocks
    raw = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", raw, flags=re.S | re.I)
    # Strip remaining tags
    text = re.sub(r"<[^>]+>", " ", raw)
    text = html.unescape(text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n\n", text)
    return text.strip()[:max_chars]


def crawl_aggregators() -> str:
    """Fetch each aggregator page and return their combined text."""
    sections: list[str] = []
    for url in AGGREGATORS:
        try:
            r = requests.get(url, headers=HEADERS, timeout=15)
            r.raise_for_status()
            text = _html_to_text(r.text)
            sections.append(f"=== {url} ===\n{text}")
            print(f"  ✓ crawled {url} ({len(text)} chars)")
        except Exception as exc:
            print(f"  ⚠ could not fetch {url}: {exc}")
    return "\n\n".join(sections)


REGIONS = [
    {
        "label": "DACH + Benelux + Eastern Europe",
        "countries": "Germany, Austria, Switzerland, Netherlands, Belgium, Czech Republic, Poland",
        "queries": [
            '"forró festival" 2026 Germany OR Austria OR Switzerland',
            '"forró festival" 2026 Netherlands OR Belgium OR Czech Republic OR Poland',
            'site:forro.events OR site:oop-trainer.de OR site:forro-festivals.com 2026',
        ],
    },
    {
        "label": "Southern Europe",
        "countries": "France, Spain, Portugal, Italy",
        "queries": [
            '"festival forró" 2026 France OR Spain OR Portugal OR Italy',
            '"forró festival" 2026 site:helloasso.com OR site:eventbrite.fr OR site:eventbrite.es',
        ],
    },
    {
        "label": "UK + Scandinavia + rest of Europe",
        "countries": "UK, Ireland, Sweden, Denmark, Norway, Finland, and any other European country",
        "queries": [
            '"forró festival" 2026 UK OR Sweden OR Denmark OR Norway OR Finland',
            '"forró festival" Europe 2026',
        ],
    },
]


def make_prompt(region: dict, crawled: str) -> str:
    queries_block = "\n".join(f"  - {q}" for q in region["queries"])
    return f"""You are building a dataset of real Forró dance festivals in Europe in 2026.

## Aggregator pages already crawled for you

The following content was fetched directly from festival listing sites. Use it as your primary source of truth:

{crawled}

## Your task

Find ALL Forró dance festivals taking place in {region['countries']} in 2026 — both from the aggregator content above AND by running additional web searches:
{queries_block}

Collect EVERY distinct festival. There may be 10 or more in this region.
{FIELD_RULES}"""


def fetch_region(region: dict, crawled: str) -> list:
    label = region["label"]
    stop = threading.Event()

    def ticker():
        start = time.time()
        while not stop.is_set():
            elapsed = int(time.time() - start)
            print(f"\r  [{elapsed:3d}s] Searching: {label}…", end="", flush=True)
            time.sleep(2)

    t = threading.Thread(target=ticker, daemon=True)
    t.start()
    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=[make_prompt(region, crawled)],
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())]
            ),
        )
        text = response.text.strip()
    finally:
        stop.set()
        t.join()
        print()  # newline after ticker

    if text.startswith("```"):
        text = text.split("\n", 1)[1].rsplit("```", 1)[0].strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        print(f"  ⚠ Non-JSON response for {label}:")
        print(text[:400])
        return []


print("Crawling aggregator sites…")
crawled_content = crawl_aggregators()

print("\nSearching across regions…")
all_entries: list = []
seen_urls: set = set()

for region in REGIONS:
    entries = fetch_region(region, crawled_content)
    added = 0
    for entry in entries:
        url = entry.get("url") or ""
        key = url.lower().rstrip("/") if url else entry.get("name", "").lower()
        if key and key not in seen_urls:
            seen_urls.add(key)
            src = url or entry.get("name") or str(entry)
            entry["id"] = hashlib.sha1(src.encode()).hexdigest()[:8]
            all_entries.append(entry)
            added += 1
    print(f"  → {added} new festivals (total so far: {len(all_entries)})")

out = ROOT / "src" / "data" / "festivals.json"
out.write_text(json.dumps(all_entries, indent=2, ensure_ascii=False) + "\n")
print(f"\n✓ Written {len(all_entries)} festivals to {out}")

