# Our places

A small website for two people to keep track of where they go out. Log restaurants, coffee places and outings, rate them, keep a want-to-go list, and let it pick when you can't decide. It has a list for movies and series too.

![The places screen and the picker, with sample data](docs/screenshot.png)

**[Try it with sample data](https://mohammoudca.github.io/our-places/?demo)**. No sign-in, and nothing you do there is saved.

**Want your own copy?** You don't need to know how to code. Follow [Set up your own](#set-up-your-own); it takes about 20 minutes on a computer. It's free to run, and your data lives in a Google Sheet that belongs to you.

## What you can do with it

- **Add a place** and log each visit: the date, who you were with, a note.
- **Rate it.** Each of you gives your own stars and comment.
- **Keep a want-to-go list**, and mark places as "never again".
- **Press "Pick for us"** when nobody can decide.
- **Call, open the map, the menu or Instagram** from a place's page, or share it on WhatsApp.
- **Track movies and series** you've watched or want to watch. Posters are found for you.

## Set up your own

There are four steps: make the sheet, copy the project, connect the two, then open it on your phones.

### Step 1. Make the Google Sheet

1. Go to [sheets.new](https://sheets.new) to create an empty Google Sheet. Call it whatever you like.
2. In the sheet's menu, open **Extensions > Apps Script**. A code editor opens in a new tab.
3. Delete everything in the editor. Open [`apps-script/Code.gs`](apps-script/Code.gs) here on GitHub, press the copy button at the top right of the file, and paste it into the editor.
4. Near the top, find the line that starts with `const PASSCODE`. Replace `change-this-word` with your own passcode, keeping the quote marks. Use at least 6 characters. Longer is safer: four random words are easy to type and hard to guess, for example the style of `lamp river tiger bread` (pick your own, not these).
5. Press the save icon, then **Deploy > New deployment**. Press the gear next to "Select type" and choose **Web app**.
6. Set **Execute as** to **Me** and **Who has access** to **Anyone**, then press **Deploy**.
7. Google asks for permission. Pick your account. You'll probably see "Google hasn't verified this app", because it's a private script that you just pasted in. Press **Advanced**, then **Go to (your project's name)**, then **Allow**.
8. Copy the **Web app URL**. It ends in `/exec`. You need it in step 3.

### Step 2. Copy the project

You need a free [GitHub account](https://github.com/signup).

1. At the top right of this page, press **Fork**, then **Create fork**. You now have your own copy, and everything from here on happens in that copy.
2. Open its **Actions** tab and press the green button to turn workflows on.
3. Open **Settings > Pages**. Under "Build and deployment", set **Source** to **GitHub Actions**.

### Step 3. Connect them

1. In your copy, open [`src/config.ts`](src/config.ts) and press the pencil icon to edit it.
2. Replace the link after `SHEET_URL =` with your own Web app URL. Keep the quote marks.
3. Under `PEOPLE`, change the two names to yours. Ratings are saved by name, so choose names you'll keep.
4. Press **Commit changes**. **Don't type your passcode in this file.** The file is public.
5. Open the **Actions** tab and wait for the green tick, usually a minute or two. Your site's address is then under **Settings > Pages**. It looks like `https://your-name.github.io/our-places/`.

### Step 4. Open it on each phone

1. Open the address, pick your name and type the passcode. The script creates the tabs in your sheet by itself.
2. Add it to the home screen so it opens like an app. On iPhone, in Safari: **Share > Add to Home Screen**. On Android, in Chrome: **the three dots > Add to Home screen**. An iPhone may ask you to sign in once more inside the home screen app.

## If something doesn't work

| What you see | What to do |
|---|---|
| "Wrong passcode." | Check the spelling, capitals and spaces against `PASSCODE` in the script. If you changed the script after deploying it, deploy a new version. |
| "The script needs a passcode of your own" | `PASSCODE` is still the example, or shorter than 6 characters. Change it and deploy a new version. |
| "Couldn't reach the sheet." | The link in `config.ts` must end in `/exec`, and "Who has access" must be **Anyone**. Check your connection too. |
| A red cross in the Actions tab | Check that Settings > Pages > Source is **GitHub Actions**. Then open the failed run and press **Re-run jobs**. If you just edited `config.ts`, look for a missing quote mark. |
| The site shows an old version | Press the round arrow at the top. GitHub can take up to 10 minutes. |

**Turning on visit photos (optional):** each visit can have one photo. They're kept as files in a private "Our places photos" folder in your Drive, and the site shows the photo button only once this is done.

1. In the Apps Script editor, make sure the code is the current [`apps-script/Code.gs`](apps-script/Code.gs), with your passcode in it. Save.
2. In the toolbar, choose `setupPhotos` in the list of functions and press **Run**. Google asks for access to Drive, because the script has to create the folder and the photo files. Allow it.
3. **Deploy > Manage deployments > the pencil > Version: New version > Deploy**.

Do step 2 before step 3. Photos are shrunk on the phone first, which also removes the location saved in them. Deleting a photo or its visit moves the file to Drive's trash.

**Changing the script or the passcode later:** in the Apps Script editor use **Deploy > Manage deployments > the pencil > Version: New version > Deploy**. That keeps the same link. A "New deployment" gives you a different link, and the old one keeps working with the old passcode.

## Is my data safe?

- Your data is in your own Google Sheet. Nobody else has a copy, including me.
- The code on GitHub is public, and so is the script's link inside it. The link opens nothing without your passcode, so **the passcode is the lock**. Make it long, and don't reuse one from another account.
- Never write the passcode in the code, in a GitHub issue or in a screenshot. It belongs in two places: the script inside your Google Sheet, and the sign-in screen on your phone.
- Everyone who has the passcode can read and change everything. There are no separate accounts.
- Your phone remembers it. If you lose a phone, or think someone knows the passcode, change it in the script and deploy a new version (see below). Every phone then has to type the new one.
- Anything else you host on the same `your-name.github.io` address can read what this site saves in your browser, so only put sites you trust there.

## Good to know

- You can open the sheet and fix things by hand. Keep the header row and the `id` column as they are. **File > Version history** is your undo.
- Changes show on your own phone straight away. The other phone picks them up within about 30 seconds.
- Settings can load places from a file. Places that already exist are skipped, so loading the same file twice does no harm. Don't upload that file to GitHub: it's a record of where you've been.
- [Money](https://github.com/MoHammoudCa/money), our budget app, can log a visit here when you add an expense at one of your places.

## For developers

React, Vite and TypeScript, hosted on GitHub Pages. You need Node 22.

```
npm install
npm run dev      # add ?demo to the address for sample data
npm run build    # type check and build
npm test         # build, then use the site in Chrome with a pretend sheet
```

- `apps-script/Code.gs` is the script in the sheet. `src/sheets.ts` talks to it, and `src/demo.ts` is the same interface on sample data.
- `src/store.tsx` loads everything once and shares it with the pages in `src/pages/`.
- `src/posters.ts` finds posters through `public/imdb.html`, a sandboxed page that keeps IMDb's script away from the site's storage.
- Every push to `main` publishes the site (`.github/workflows/deploy.yml`).
- The built page has a Content-Security-Policy, set in `vite.config.ts`. If you make the site load something from a new address, add it there or the browser will block it.

The sheet has three tabs:

- `places`: id, name, category, status (visited or wishlist), area, phone, menuUrl, mapsUrl, priceLevel, tags, orderNote, neverAgain, ratings, wishSource, addedBy, createdAt
- `visits`: id, placeId, date, withWho (together, solo, work, friends, family), note, createdBy
- `config`: the category list, the "count only visits together" switch, one `show:` row per movie or series, and one `info:` row per place with its Instagram and branches

The Money site writes to `places` and `visits`, so keep those columns and the script's `load`, `put`, `patch` and `delete` as they are.
