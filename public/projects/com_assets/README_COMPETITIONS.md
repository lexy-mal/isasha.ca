# Multi-Competition Dance System

This system now supports managing data for multiple dance competitions. You can easily switch between different competitions and archive old ones.

## Quick Start

### View a Competition
1. Open `com.html`
2. Use the competition dropdown at the top to switch between competitions
3. The data will automatically load from the selected competition's directory

### Add a New Competition

1. **Create a new directory** in `com_assets/`:
   ```bash
   mkdir com_assets/mycompetition2026
   ```

2. **Update `.env`** file to configure scraping:
   ```bash
   COMPETITION_ID=mycompetition2026
   HEAT_LISTS_URL=http://www.comp-mngr.com/mycompetition/entries.htm
   RESULTS_INDEX_URL=http://www.comp-mngr.com/mycompetition/scoresheets.htm  # or empty for no results
   RESULTS_CGI_URL=http://www.comp-mngr.com/cgi-bin/ScoresheetHandler.pl
   RESULTS_DATA_FILE=<root>/mycompetition/scoresheetdata.dat
   ```

3. **Update `competitions.json`** to register the new competition:
   ```json
   {
     "competitions": [
       {
         "id": "mycompetition2026",
         "name": "My Competition 2026",
         "description": "Description of the competition",
         "entryListUrl": "http://www.comp-mngr.com/mycompetition/entries.htm",
         "hasResults": true,
         "archived": false
       },
       // ... other competitions
     ]
   }
   ```

4. **Scrape the entry lists**:
   ```bash
   cd com_assets
   python3 scrape_data_flexible.py mycompetition2026
   ```

5. **Scrape results** (if available):
   ```bash
   python3 scrape_results_dat.py mycompetition2026
   ```

## File Structure

```
com_assets/
├── .env                                # Configuration file (add to .gitignore)
├── .env.sample                         # Configuration template
├── competitions.json                   # List of all competitions
├── competition-manager.js              # Frontend competition switching
├── config.py                           # Python scraper configuration loader
│
├── scrape_data_flexible.py             # Entry list scraper (flexible)
├── scrape_results_flexible.py          # Results scraper (flexible)
│
├── impercup2026/                       # Imperial Cup archive
│   ├── participants.json
│   ├── heat_events.json
│   ├── results.json                   # Results optional
│   ├── person_results.json            # Results optional
│   └── judges.json                    # Results optional
│
└── national2026/                       # National 2026 (current)
    ├── participants.json
    ├── heat_events.json
    ├── results.json                   # Results optional
    ├── person_results.json            # Results optional
    └── judges.json                    # Results optional
```

## Configuration (`.env`)

The `.env` file controls which competition is scraped and used:

```bash
# Which competition directory to use
COMPETITION_ID=national2026

# Which competition to show by default when com.html loads
ACTIVE_COMPETITION=national2026

# Entry lists URL for scraping participants/heats
HEAT_LISTS_URL=http://www.comp-mngr.com/national2026/national2026_EntryLists.htm

# Results URLs (leave empty if no results available)
RESULTS_INDEX_URL=
RESULTS_CGI_URL=http://www.comp-mngr.com/cgi-bin/ScoresheetHandler.pl
RESULTS_DATA_FILE=<root>/national2026/national2026_scoresheetsbyperson.dat

# Scraper settings
REQUEST_DELAY=0.5                      # Seconds between requests (be polite)
MAX_RETRIES=3                          # Retry failed requests up to 3 times
```

## Data Files

Each competition directory should contain:

- **`participants.json`** (required): Map of person name → entries
  ```json
  {
    "Last, First": {
      "entries": [
        {
          "heat": "Heat 123",
          "event": "Solo Bronze",
          "time": "02:15PM Friday",
          "session": "Session A",
          "partner": null
        }
      ]
    }
  }
  ```

- **`heat_events.json`** (required): List of all heats with competitors
  ```json
  [
    {
      "heat": "Heat 123",
      "event": "Solo Bronze",
      "time": "02:15PM Friday",
      "session": "Session A",
      "competitors": ["Last, First", "Another, Person"]
    }
  ]
  ```

- **`results.json`** (optional): Full scoresheet results
- **`person_results.json`** (optional): Person-indexed results
- **`judges.json`** (optional): Judge ID → name mappings

## Scraping Entry Lists

### Using the Flexible Scraper

```bash
cd com_assets
python3 scrape_data_flexible.py national2026
```

Or use the current `.env` COMPETITION_ID:

```bash
python3 scrape_data_flexible.py
```

### Requirements

- The website must follow the comp-mngr.com format
- The page must have person names in `<strong>` tags as "Entries for: PersonName"
- Entry data must be in HTML tables with columns: Session@Time, (blank), Heat, Event

## Daily Scrape Schedule

`daily_scrape_and_push.sh` pulls, scrapes, and commits and pushes to `main` when data
changed. It runs from a systemd user timer and disables that timer after `STOP_DATE`.

**The job is currently off** (Toronto DanceSport 2026 expired on 2026-12-06).

### Re-enable it for a new competition

1. In `daily_scrape_and_push.sh`, update everything tied to the old competition:
   `STOP_DATE` (about a week after the event), `DATA_DIR`, `HEAT_LISTS_URL`, and the
   competition id passed to both scrapers. An old `STOP_DATE` makes the first run
   remove the schedule without scraping.
2. Push that change to `main`.
3. Enable the timer:

   ```bash
   systemctl --user daemon-reload
   systemctl --user enable --now isasha-daily-scrape.timer
   systemctl --user list-timers isasha-daily-scrape.timer
   ```

The unit files live in `~/.config/systemd/user/`, outside this repo:
`isasha-daily-scrape.service` (`Type=oneshot`, runs the script from this directory) and
`isasha-daily-scrape.timer` (`OnCalendar=*-*-* 06:00:00`, `Persistent=true`).

**Do not also add a crontab line.** Cron has no user bus, so the script cannot disable
the timer from there, and a second schedule can outlive the first.

### Check or stop it

```bash
tail -n 20 daily_scrape.log
crontab -l | grep daily_scrape        # should print nothing
systemctl --user disable --now isasha-daily-scrape.timer
```

If `crontab -l` reports `Permission denied`, `/usr/bin/crontab` has lost its setgid bit.
The script cannot detect a leftover entry in that state. Repair it with:

```bash
sudo chgrp crontab /usr/bin/crontab && sudo chmod 2755 /usr/bin/crontab
```

## Scraping Results

### Using the .dat Scraper (current)

```bash
cd com_assets
python3 scrape_results_dat.py national2026
```

CompMngr publishes every scoresheet in one pipe-delimited `.dat` file next to the
ScoresheetsByPerson page. This scraper parses that file, so it needs **2 requests**
instead of one CGI POST per competitor.

### Requirements

- `resultsDatUrl` set for the competition in `competitions.json`
- `resultsIndexUrl` set too — the index page supplies competitor names and the judge
  roster, which the `.dat` does not contain

See **[SCORESHEET_PARSING.md](SCORESHEET_PARSING.md)** for the `.dat` format, the two
parsing traps that previously produced silently-wrong data, and the sanity checks to
run before committing a results scrape.

### Why not the HTML/CGI scraper

`scrape_results_flexible.py` drives `/cgi-bin/ScoresheetHandler.pl` once per person and
parses the returned HTML. It has a structural flaw: CompMngr renders a **single-dance
heat heading** and a **dance sub-heading** identically (`<strong><em>…</em></strong>`),
so the parser cannot tell them apart and silently treats single-dance heats as dances of
the previous heat. That dropped roughly 80% of heats — National 2026 yielded 473 of
2,683, and Imperial Cup 494 of 1,278 with *zero* single-dance heats. The `.dat` marks
multi-dance events with a leading `=`, so no such guess is needed.

It is kept for reference; `scrape_results_dat.py` reuses its index, judge, and save
helpers.

### Round progression

A heat that runs quarter/semi/final appears as several `.dat` records. The decisive
round (the unmarked one) supplies the heat's marks; earlier rounds are kept as a
lightweight `rounds` roster so competitors eliminated before the final can still be
shown as "Semi-finalist" / "Quarter-finalist" rather than a blank.

## Legacy Scripts

Old scripts are still available for reference:

- `scrape_data.py` - Original Imperial Cup scraper (hardcoded)
- `scrape_results.py` - Original results scraper (hardcoded)
- `scrape_results_flexible.py` - CGI/HTML results scraper; superseded by
  `scrape_results_dat.py` (see above), but still provides shared helpers

These are kept for backward compatibility but **should not be used** for new competitions. Use the flexible versions instead.

## Frontend Integration

The frontend (`com.html`) automatically:

1. Loads `competitions.json` on page load
2. Shows a dropdown to select which competition to view
3. Remembers your selection in localStorage
4. Loads data from the selected competition's directory

### Competition Selector

The selector is automatically added by `competition-manager.js`. It appears in the header and allows switching competitions without reloading the page.

```javascript
// Get the currently active competition
const active = window.competitionManager.getActive();

// Switch to a different competition
window.competitionManager.setActive('impercup2026');

// Get the data path for a file
const path = window.competitionManager.getDataPath('participants.json');
// Returns: 'com_assets/impercup2026/participants.json'
```

## Troubleshooting

### "No data found" when switching competitions

Make sure the competition directory exists and contains the required JSON files (`participants.json` and `heat_events.json`).

### Scraper gets encoding errors

The flexible scrapers automatically handle both UTF-8 and ISO-8859-1 (Latin-1) encoding. If you get other encoding errors, open an issue with the error details.

### Scraper finds names but no entries

The HTML structure of the entry lists page might be different. The scraper expects:
- Names in `<strong>` tags formatted as "Entries for: Name"
- Entries in HTML tables with specific column order
- Heat and event information in the 3rd and 4th columns

You may need to customize the parser for different competition websites.

## Maintenance

### Archiving Old Competitions

Set `"archived": true` in `competitions.json` to move a competition to the bottom of the dropdown:

```json
{
  "id": "impercup2026",
  "name": "Imperial Cup 2026",
  "archived": true
}
```

### Cleaning Up

You can delete old competition directories if you no longer need them, but keep the entry in `competitions.json` for records. Or remove completely:

```bash
rm -rf com_assets/oldcompetition/
```

And remove from `competitions.json`.

## Notes

- All competitor data is stored locally in JSON files
- No real-time synchronization with the competition website
- Re-run scrapers to get updated data (run periodically before/during events)
- The system gracefully handles missing results files (shows "N/A" instead of errors)
