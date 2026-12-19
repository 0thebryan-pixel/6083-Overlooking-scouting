# Switching to Cloudflare (cloud sync)

The app can run on Cloudflare instead of (or next to) GitHub Pages. One Cloudflare **Worker**
serves the app and a small API (`/api/...`), and a **D1** database (SQLite in the cloud) keeps
the match records. Everything is free-tier. QR codes keep working exactly as before; cloud sync
is an extra path, off until a key is typed into Settings.

Code: `cloud/` (server), `src/core/cloud.ts` (app side), Settings > "Cloud sync" card, Data page
> "Cloud sync" card.

## What you get

- Hub laptop(s) press **Sync with cloud** on the Data page: every record goes up, and records
  other hubs uploaded come down. Two laptops (or a laptop at home) stay in step.
- A **view key** for teammates: they can download all data but can't change anything.
- An optional TBA proxy (`/api/tba/...`) so phones never need a TBA key.

## One-time setup (about 15 minutes)

You need Node 22 and a free Cloudflare account (dash.cloudflare.com).

1. Install and log in:
   ```sh
   cd cloud
   npm ci
   npx wrangler login
   ```
2. Make the database, then copy the `database_id` it prints into `cloud/wrangler.jsonc`
   (replace the `0000...` value) and commit that change:
   ```sh
   npx wrangler d1 create scouting
   ```
3. Create the tables: `npm run db:migrate:remote`
4. Set the keys (each command asks for the value; pick long random words, not student names):
   ```sh
   npx wrangler secret put TEAM_KEY   # hub laptops: read + write
   npx wrangler secret put VIEW_KEY   # teammates: read only (optional)
   npx wrangler secret put TBA_KEY    # your TBA read key (optional)
   ```
5. Build the app and deploy:
   ```sh
   cd .. && npm run build && cd cloud && npm run deploy
   ```
   Wrangler prints the address, like `https://overlooking-scouting.<you>.workers.dev`.
6. Open that address, go to **Settings > Cloud sync**, leave the server address blank, type
   the team key, press **Test connection**, then **Save cloud settings**.
7. Go to **Data** and press **Sync with cloud**.

## Deploy from GitHub instead of your laptop (optional)

In the repo: Settings > Secrets and variables > Actions, add `CLOUDFLARE_API_TOKEN` (Cloudflare
dashboard > My Profile > API Tokens > "Edit Cloudflare Workers" template, plus D1 Edit) and
`CLOUDFLARE_ACCOUNT_ID`. Then Actions > **Cloudflare** > Run workflow. Tests for `cloud/` run
on every push either way.

## Switch-over day checklist

Browser data belongs to one web address. The hub's records on the GitHub Pages address are
**not** visible on the Cloudflare address by themselves. Move them one of two ways:

- **Easiest:** on the old (GitHub Pages) site, set Settings > Cloud sync with the full Cloudflare
  address and team key, press Sync. Then open the new address and Sync again.
- **Offline:** Data > Download backup CSV on the old site, then Restore from backup on the new one.
  Do the same for team notes.

Then:
- Scouts open the new address once while online and add it to their home screen again.
- Keep GitHub Pages running until the new address has been used at a practice. To call the API
  from the GitHub Pages site, leave `ALLOWED_ORIGINS` as `*` or set it to
  `https://0thebryan-pixel.github.io` in `wrangler.jsonc`.

## Local testing (no Cloudflare account)

```sh
cd cloud
cp .dev.vars.example .dev.vars        # local keys
npm run db:migrate:local
cd .. && npm run build && cd cloud
npx wrangler dev                      # app + API at http://localhost:8787
npm test                              # 19 server tests in Cloudflare's runtime
```

## Good to know

- Free tier: 100,000 API requests, 5 million database rows read and 100,000 rows written a
  day (reset 08:00 Taipei time); loading the app itself is free and unlimited. A full event is
  about 500 records. Each sync uploads only new or edited records, 25 per request, so each
  request stays inside the free plan's 10 ms CPU limit. Syncing after every match uses
  well under 1% of the free tier. If a limit is ever hit, sync fails until the reset;
  stored data is safe, and QR codes keep working.
- Records are matched the same way as QR scans (event + match + station + scout). A newer copy
  replaces the old one; a "disabled" mark set on the hub syncs too.
- If the hub changes a record's match number or station, the old copy stays on the server
  under its old key. Disable it instead of changing it if that matters.
- Never put the keys in the repo. Change a key with `npx wrangler secret put TEAM_KEY` and
  type the new one into Settings on each laptop.
