# roll-review

Review page for the January roll. Decisions stay in this browser until you export them.

Open `index.html` through a local web server, or use GitHub Pages once it is enabled. The page is static HTML, CSS, and JavaScript. Search engines are asked not to index it (`noindex, nofollow` plus `robots.txt`). The repository is still reachable by anyone with the URL.

Pages URL, after the site is turned on and this is on `main`: https://adambhuffman-sys.github.io/roll-review/

GitHub: Settings → Pages → Deploy from a branch → `main` → `/` (root) → Save.

## Use

- The list opens in date order. Same-night items share a date heading. Items with no fixed date follow, grouped by category. **Sort** switches back to category order. Category chips and the status menu filter the list.
- Mark each item **Yes, as is**, **Yes, with feedback**, or **No**. Tap the active choice again to clear it.
- Check the dates that should go on the roll. A note is optional on every choice. **Yes, with feedback** opens the box.
- An item with 3 or more dates can be marked **Wildcard**. The date is picked later. Any dates already checked stay saved and are left out of the log until Wildcard is turned off. **Wildcards** shows only those items. Yes items marked Wildcard are listed under `Wildcard dates` in the export.
- The tally adds `cost_low` for yes items (as-is and with feedback) and compares it with $800. A null `cost_low` is counted as no price. `price_basis` of `estimate` is a ballpark and is labeled as such.
- **Export log** copies a plain-text log, downloads `.txt`, or downloads JSON. **Import JSON** replaces this browser’s saved decisions with a file from another device.
- **Reset all decisions** clears this browser after a confirm. It does not change the item files.

## Data

Item text is rendered as stored. Do not edit `data/recommendations.json` to rewrite copy.

- `data/recommendations.json` — review items. Fields: id, category, title, description, dates, flexible, cost_estimate, cost_low, url, roll_format, calendar_note, source_verified. Also shown in Details: item_type, price_basis, verification_note, dropped_dates.
- `data/calendar-conflicts.json` — events from Dec 26, 2026 through Jan 31, 2027. Reference only.
- `data/dropped-items.json` — real events left out. Collapsed on the page. Not review items.

Notes:

- `cost_low` is a low-end USD number for budget math; null means the price couldn't be found. Treat `cost_low` with `price_basis` "estimate" as a ballpark.
- `source_verified` is true only when the date/price/URL claims were confirmed against a source this session. Pure ideas with no external facts are true; anything with an estimated price or an unconfirmed date is false.
- dates are conflict-free only. Timed events were checked with 45 min travel before the start and a 45-75 minute buffer around each calendar event. Whole-day events (Morgan visit, Miami trip, Bills-Jets, Gasparilla float, Chloe's bday) block the full day.
- Sites that returned 403/406 to automated fetches (Cameo, Straz, Florida State Parks, Visit Florida, KSC tickets) were read through search snippets or not at all; see verification_note.
