# Villa Nobby — Claude Project Guide

**Live site:** https://www.villanobby.com  
**GitHub repo:** https://github.com/VillaNobby/VillaNobby.github.io (GitHub Pages, `main` branch auto-deploys)  
**Working directory:** `C:\Users\simzf\OneDrive\00 Claude AI\01 VillaNobby_Website`

---

## What this project is

Villa Nobby is a luxury Japandi-inspired guest suite in Miami, Gold Coast, Queensland. This repo is the marketing website (static HTML/JS/CSS on GitHub Pages). It shows the property, handles direct enquiries, displays live availability, and syncs Airbnb reviews.

---

## No personal details on the website

Owner's request, 30 December 2026: no email address, phone number, street address, surname or host's first name on any page, in page code, form messages or files the site serves. Guests write through the booking request form (it needs dates) or Instagram. Don't put an email link back. The site speaks as "we" and signs off as "The Villa Nobby team". Guest reviews stay as the guests wrote them.

## Key files

| File | Purpose |
|---|---|
| `index.html` | Homepage: opening photos, suite, booking form, location, eat and drink, reviews, Instagram videos, house essentials, guest list |
| `explore.html` | Gold Coast guide: Local Love (`#local-love`), picture tiles with filters and a map (`#dining`, one `<li class="tile">` per place, between the `guide:start` and `guide:end` comments), What's On from events.json, markets |
| `privacy.html` | Privacy page. Keep it true: change it whenever what the site collects or which services it uses changes |
| `site/hotel.css`, `site/hotel.js`, `site/explore.js` | Styles and behaviour of all pages. `site/leaflet/` is Leaflet 1.9.4, `site/map.json` the drawn map |
| `site/track.js` | Counts taps and sections reached for Google Analytics. Counts only: never send anything a guest types. See *Analytics* |
| `rates.json` | Nightly rates and discounts behind the estimated totals. Copied from Airbnb by hand, the calendar feed has no prices |
| `minimum-nights.json` | Minimum stays, copied from Airbnb by hand |
| `scripts/venue-pictures.json`, `scripts/venue_pictures.py`, `social/venues/` | Each Host Pick's photo, taken from the venue's own Instagram, with the post it came from, the credit and who said it may be used. Only add a photo the venue lets Villa Nobby use |
| `Villa_Nobby_Local_Guide.xlsx` | The venue list (name, Instagram, type, distance, section, host pick, special occasion). Change it together with the tiles in explore.html |
| `events.json` | **Source of truth for the What's On section** on explore.html (period, intro, 4 top picks, 9-11 event cards with verified images). The page renders it client-side; static HTML in explore.html is only a fallback. The weekly routine edits ONLY this file |
| `blocked-dates.json` | Airbnb blocked date ranges — powers the availability calendar on the site |
| `reviews.json` | Airbnb guest reviews — powers the reviews carousel |
| `analytics-dashboard.js` | Writes the website report, `analytics-dashboard.html`, from Google Analytics. `--example out.html` uses made up figures |
| `analytics-report.js` | CLI analytics report |
| `villa-nobby-analytics-a4de0661bd06.json` | Google service account key (GA4 Property ID: `528294646`) |
| `.github/scripts/sync-availability.js` | GitHub Action script — syncs Airbnb iCal to blocked-dates.json |
| `.github/workflows/sync-availability.yml` | Runs every 6 hours via GitHub Actions |
| `.github/workflows/sync-reviews.yml` | GitHub Action for reviews (backup method) |

---

## blocked-dates.json format

```json
{
  "updated": "ISO timestamp",
  "blocked": [
    { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" }
  ]
}
```

- `start` = check-in day (first occupied night, inclusive)
- `end` = checkout day (exclusive — first free day)
- Owner blocks arrive through the Airbnb iCal feed like bookings do (as of Oct 2026 the long owner block runs Mar–Oct 2027; the old Nov 2026–Jun 2027 block was lifted by the owner). **Never hand-edit ranges** — fix the calendar on Airbnb and let the sync propagate it

### How the website renders dates (night-occupancy model)

The calendar (`site/hotel.js`) derives **three** states per day from the set of
occupied nights (the union of every `[start, end)` interval) — matching Airbnb:

| State | Rule | Display |
|---|---|---|
| Available | night D is free | solid, selectable |
| Checkout-only | night D occupied **and** night D−1 free | light diagonal, "Checkout only" tooltip, not selectable as check-in (but selectable as a checkout) |
| Fully blocked | night D occupied **and** night D−1 occupied | strikethrough, disabled |

This needs no special-casing for chained/back-to-back bookings, 1-night stays, or
the owner block — it all falls out of the occupied-nights set. **If a date looks
wrong on the live site, the data in `blocked-dates.json` is wrong (a sync gap) —
not the display logic.** Both `blocked-dates.json` and `reviews.json` fetches are
cache-busted (`?v=<timestamp>`) so updated data shows on the next page load.

---

## reviews.json format

```json
{
  "updated": "ISO timestamp",
  "rating": 5,
  "totalReviews": 57,
  "categories": { "cleanliness": 5, "accuracy": 5, "checkIn": 5, "communication": 5, "location": 5, "value": 5 },
  "reviews": [
    { "id": "unique_string", "name": "First name", "date": "Month Year", "rating": 5, "text": "Review text" }
  ]
}
```

**Airbnb listing ID:** `1554938675549327457`  
**Airbnb listing URL:** https://www.airbnb.com.au/rooms/1554938675549327457

---

## Automated routines

### 1. Daily Availability Sync (7:03 AM every day) — REDESIGNED 27 Oct 2026
- **Primary data source is the iCal GitHub Action** (`sync-availability.yml`, every 6 h): parses Airbnb's official iCal feed (secret `AIRBNB_ICAL_URL`) and commits `blocked-dates.json`. Bookings AND owner blocks both flow through the feed; the night-occupancy model derives checkout-only display automatically, so no scraping or day-state mapping is needed.
- The 7:03 AM claude.ai routine is now a **health check only** (Firecrawl removed 27 Oct 2026 — it was failing and its API key sat in the prompt): pulls the repo, validates JSON, auto-fixes conflict markers, and raises an "ALERT:" summary if `updated` is staler than 12 h (meaning the Action broke — check github.com/VillaNobby/VillaNobby.github.io/actions). It never rewrites availability data itself.

### 2. Weekly Reviews Sync (Monday 9:01 AM) — REDESIGNED 29 Oct 2026, Firecrawl removed
- No reliable automated source exists for Airbnb reviews (no official feed; Airbnb blocks cloud fetches), so the routine is now opportunistic + reminder-based:
  - Validates reviews.json (auto-fixes conflict markers)
  - Tries ONE plain fetch of the listing; if readable reviews appear, adds genuinely new ones verbatim to the top (never invents/paraphrases), updates totalReviews/timestamp AND the JSON-LD aggregateRating in index.html, commits, pushes
  - If reviews.json is staler than 21 days, notifies the owner ("REMINDER:") to screenshot new reviews into a Claude Code session — the owner-screenshot workflow is the primary update path
- ⚠️ Never embed credentials in routine prompts (the old prompt carried a Firecrawl key and a GitHub PAT in plain text; both removed 29 Oct 2026 — PAT to be revoked). The cloud env's repo checkout is already authenticated; plain `git push` works.

### 3. Weekly Explore Events Update (Sunday 8:06 AM) — REDESIGNED 29 Oct 2026, Firecrawl removed
- The What's On section renders from **events.json** (repo root) — the routine refreshes ONLY that file and never edits explore.html
- Sources fetched directly with curl + a browser User-Agent (Must Do Gold Coast whats-on + HOTA whats-on); if both are unreachable it changes nothing and reports "ALERT"
- Keeps: drop expired events, exactly 4 topPicks for the current 7-day window, 9-11 events, real verified images (og:image / HOTA api/img, curl -sI 200 + image/*, no duplicates, distinct Unsplash fallbacks), schema validation via node before commit, commit-only-on-change
- ⚠️ Prompts must never embed credentials (the old prompt carried the Firecrawl key and a GitHub PAT; PAT revoked 29 Oct 2026; env checkout auth handles pushes)

### 4. Weekly Analytics Report (Monday 6:08 AM)
- Runs `node analytics-dashboard.js`
- Writes `analytics-dashboard.html`: the last 28 days against the 28 before
- Shows visits, the path to a booking, taps on each page, suburbs opened and what was tapped inside them, months looked at, sections reached, top places, videos and photos, sources, cities, devices, pages

### 5. Weekly MailerLite Form Sync (Sunday 9:05 AM)
- Checks that the MailerLite form in index.html still points at form 38781269 (account 2210061)
- ⚠️ **Report only, never edit index.html.** The form is restyled by hand to match the hotel design, so it differs from MailerLite's own embed code on purpose. Pasting their code in would break the page. If the form id or action address has changed, report it to the owner

### 6. Monthly "Local Love" feature rotation (MANUAL for now)
The `#local-love` section at the top of `explore.html` spotlights one local venue per month
(July 2026: Choubidou Café). **No routine edits this section** — the Weekly Explore routine is
explicitly instructed to leave it alone. To rotate it for a new month:

1. Owner picks the venue (rotate categories: breakfast → dinner → drinks → dessert …; venue
   should be a ♥ Host Pick from `Villa_Nobby_Local_Guide.xlsx`). Proposed shortlist: Aug Paddock
   Bakery, Sep Bar Monte, Oct Roji Cat, Nov Gelato Gemelli, Dec Shoto, Jan Choubidou.
2. Take four to six tall photos (9:16, 900 by 1600 JPEG) from the venue's own Instagram, only with the venue's okay, into
   `social/local-love/` as `venue-dish.jpg`, plus its round logo as `venue-logo.jpg` (96 by 96).
3. In `#local-love` change the month label, venue name, distance, words, Directions and Follow links, then the cards: one `<li>` in
   `#lovePosts` per photo (the post it opens, photo, alt text, @account, title, a line or two) and the photo credit. The cards share their
   look and the "more" captions with Life at Villa Nobby on the homepage (`#posts`), so change both together in `site/hotel.css`.
   Also change the first card of Eat and drink on the homepage and the "Local Love" badge in the dining guide.
4. Verify in preview, push. Optimise photos first (PNG → JPEG ~85 quality; webp fine as-is).

**⚠️ Instagram embed lesson (July 2026):** live IG embeds (`blockquote.instagram-media` +
embed.js) rendered as empty ~50px stubs for the chosen reels even with Instagram's own embed
code, in a real browser — reels with licensed audio and accounts with embedding disabled do
this. Always probe first (render a test page and measure iframe height); if embeds fail, use
owner-supplied photo tiles with click-through links + credit line — that's the current pattern.

---

## Explore by suburb

Places added 29 December 2026: John Laws Park, Astra Lumina (its own evening ticket, not the daytime sanctuary) and Tarte Beach House. HOTA is 18 min drive everywhere, in events.json too.

### Travel times (owner's request, 30 December 2026)

Places within a walk show the walk from the suite. Everything the tram reaches shows minutes by tram instead of a drive: `data-way="tram"`, `<b>9&nbsp;min tram</b>`. In events.json write `Place · 9 min tram`. Only places the tram doesn't usefully reach keep `min drive`: both airports, Varsity Lakes station, Springbrook, Currumbin, Tallebudgera Creek, Palm Beach, Carrara, the Turf Club and HOTA (20 minutes' walk from the Surfers Paradise stops).

A tram time is the ride from Christine Avenue on Translink's L1 timetable (30 Dec 2026, the longer of the two when trips differ) plus the walk at the other end. Rides: Second Avenue 3, Burleigh Heads 5, Miami 1, Miami North 3, Nobby Beach 6, Mermaid Beach South 8, Mermaid Beach 10, Broadbeach South 13, Broadbeach North 16, Surfers Paradise 22, Cavill Avenue 24, Cypress Avenue 27. Walk: straight line from the stop x 1.3 at 75 m a minute, rounded up, never under 2. Pacific Fair is 13 plus its own page's 500 m walk.

`data-min` on each place orders the lists: the walk, or the tram time plus 5 for the walk to the stop, or the drive plus 30.

`#suburbs` in `explore.html` is a row of five cards: Miami, Nobby Beach, Burleigh Heads, Broadbeach and Surfers, Currumbin. Each `<li data-name>` keeps its photo,
name, time to its nearest place and, in a hidden `<div>`, its words and photo credit. `site/explore.js` builds the page a card opens from the places already on
Explore: every `<li>` in the dining guide and markets whose `data-sub` is that name, nearest first, plus events from events.json whose address names the suburb
(`WHERE` in `site/explore.js`). The counts on the cards work themselves out.
The Broadbeach and Surfers card is the exception: it shows the homepage's two tram times (Broadbeach 13, Surfers Paradise 22), not its nearest place. Change both pages together.
- **A new place needs a `data-sub`**, taken from its street address, not its distance. The Nobby Beach strip is officially Mermaid Beach. Leave it off when no card fits (Carrara Markets, Palm Beach Farmers' Market).
- Photos must really show that suburb, 3:4, owner's own or a free licence, with credit. Never use Experience Gold Coast's pictures.
- `explore.html#suburb-burleigh-heads` opens a suburb directly.

### The small page for each place

Tapping a place anywhere on Explore (guide, lists, suburb page, markets, events, "Read more" on a map pin) opens `<dialog id="card">`. Its extra pictures and words come from `site/places.json`,
keyed by the entry's exact `<h3>` name; without a match the entry's own picture, note and links still show. Extra pictures are in `social/places/` (`-s.webp` is the small list one).
- **A new place or a renamed one needs an entry in `site/places.json`** with the same name. Read the facts at the venue's own site first, in our own words. Note the sources in `scripts/places-sources.json` and move `checked` on when the lot has been checked again.
- A short lived notice (summer closure, holiday hours) uses `soon` and `until` (YYYY-MM-DD) and drops off by itself.
- Pictures: the venue's own, only with the owner's approval, or a free licence with credit. Never Experience Gold Coast's.
- Removed 30 December 2026: The Village Markets, closed for good.

---

## Analytics

`site/track.js` sends one event per tap, with `content_type` (part of the page) and `content_id` (which place, video or button); Google Analytics shows both as built in dimensions. A tap inside an open suburb has `content_type` "suburb: NAME", so the report can say where it happened.
Events: check_dates, dates_chosen, booking_started, generate_lead, book_click, airbnb_click, instagram_click, reel_open, caption_more, award_click, directions_click, suburb_open, reserve_click, details_click, venue_instagram, venue_open, event_open, explore_filter, map_open, map_pin, email_click, photo_open, review_open, guest_list_joined, section_view.
Opening any page once with `?owner=1` stops counting that phone or computer (`?owner=0` counts it again). Nothing is counted away from villanobby.com. Advertising features are off.

---

## Git safety rules — CRITICAL

**Always validate JSON files before committing.** The `blocked-dates.json` and `reviews.json` files are parsed by the live website — invalid JSON silently breaks the site.

### Before every commit on a JSON file, run:
```bash
node -e "JSON.parse(require('fs').readFileSync('FILE.json','utf8')); console.log('Valid');"
```

### After every `git pull --rebase`, check for conflict markers:
```bash
node -e "const t=require('fs').readFileSync('FILE.json','utf8'); if(t.includes('<<<<<<<')){console.error('CONFLICT MARKERS FOUND');process.exit(1);} console.log('Clean');"
```

### Auto-fix conflict markers if found:
```bash
node -e "const fs=require('fs'); const t=fs.readFileSync('FILE.json','utf8'); const clean=t.replace(/^<<<<<<[^\n]*\n/gm,'').replace(/^=======[^\n]*\n/gm,'').replace(/^>>>>>>>[^\n]*\n/gm,''); fs.writeFileSync('FILE.json',clean); JSON.parse(clean); console.log('Fixed and valid');"
```

### Push workflow (always):
```bash
git push
# if rejected:
git pull --rebase
# validate JSON (see above)
git push
```

---

## Known issues / history

- **June 2026:** reviews.json had a `<<<<<<< HEAD` conflict marker on line 2 after a concurrent push from the GitHub Action and the local scheduled task. This caused the reviews section to silently break on the live site. Fixed 4 June 2026. All routines now include JSON validation + conflict marker auto-fix steps.
- **GitHub Action vs local sync:** The GitHub Actions workflow (`sync-availability.yml`) runs every 6 hours and also pushes to the repo. If the local Claude routine pushes at a similar time, a rebase conflict can occur. Always `git pull --rebase` before pushing and validate JSON after rebase.
- **June 2026 (calendar date logic):** the website previously classified availability by `start`/`end` date, which **inverted checkout-only days** and mislabelled chained-booking junctions (e.g. 20 Jun showed bookable when it was checkout-only). Rewrote `index.html` around the night-occupancy model (see *blocked-dates.json format → How the website renders dates*). Separately, a real **12–16 Jul** booking was missing from `blocked-dates.json` because the sync had not captured the checkout-only boundary — the Daily Availability Sync routine was rewritten to treat checkout-only days as occupied nights. Fixed 15 June 2026.

---

## Deployment

Push to `main` → GitHub Pages auto-deploys within ~1 minute. No build step needed — pure static HTML/CSS/JS.

**Custom domain:** villanobby.com (CNAME file in repo root)
