# Our places

A small site for the two of us to log where we go out, rate places, keep a want-to-go list, and let it pick when we can't decide.

The site is plain static files (React + Vite). The data lives in a Google Sheet, and a short Apps Script in that sheet lets the site read and write it. No server, no Firebase.

## One-time setup

### 1. The sheet

1. Create a new Google Sheet. Name it whatever you like.
2. In the sheet: Extensions > Apps Script.
3. Delete what's in the editor and paste everything from `apps-script/Code.gs`.
4. Change `PASSCODE` on the first line of code to a word only the two of you know.
5. Deploy > New deployment > type "Web app". Set "Execute as" to Me and "Who has access" to Anyone. Press Deploy and allow the permissions it asks for.
6. Copy the Web app URL. It ends in `/exec`.

The script creates the `places`, `visits` and `config` tabs by itself the first time the site talks to it.

"Anyone" means anyone who has the long address can reach the script, but it answers only when the passcode is right. Don't post the passcode anywhere.

### 2. The site

1. Paste the Web app URL into `src/config.ts`.
2. Push the project to a GitHub repo. In the repo: Settings > Pages > Source: GitHub Actions.
3. Every push to `main` rebuilds and publishes the site. The address shows up on the Pages settings screen.

### 3. Each phone

Open the site, type your name and the passcode. After that, add it to the home screen (iPhone: Share > Add to Home Screen. Android: the three dots > Add to Home screen).

Use the same name every time. Ratings are saved under it.

## Load the history

`history.json` holds the places and visits pulled from the Money Manager export. Go to Settings, press Import history and choose the file. Places that already exist are skipped, so importing twice does no harm.

The script that builds that file from a Money Manager export (`make_history.py`) is kept outside this repo, next to `history.json`, because its matching rules list our places by name.

`history.json` is in `.gitignore` on purpose. It's a record of where we've been, so it shouldn't end up in a public repo.

## Run it on your computer

You need Node 20 or newer.

```
npm install
npm run dev
```

Add `?demo` to the address to look around on sample data without a sheet. Demo mode saves nothing.

## Good to know

- You can open the sheet and fix things by hand. Keep the header row and the `id` column as they are.
- Changes show on your own phone straight away. The other phone picks them up within about 30 seconds, or as soon as the site is reopened.
- If you change the script later, use Deploy > Manage deployments > edit > New version. That keeps the same address. A brand new deployment gets a new address and the site would need updating.

## Where things are

- `apps-script/Code.gs` is the script that goes in the sheet.
- `src/sheets.ts` talks to that script. `src/demo.ts` is the same interface on fake data.
- `src/store.tsx` loads places, visits and settings once and shares them with every page.
- `src/lib.ts` has the picker logic, date helpers and the default categories.
- `src/pages/` has one file per screen. `src/styles.css` is the whole look.

## What the sheet holds

- `places`: id, name, category, status (visited or wishlist), area, phone, menuUrl, mapsUrl, priceLevel, tags, orderNote, neverAgain, ratings, wishSource, addedBy, createdAt
- `visits`: id, placeId, date, withWho (together, solo, work, friends), note, createdBy
- `config`: the category list and the "count only visits together" switch

Visit counts and last-visit dates are worked out in the browser from the visits, nothing is stored twice.
