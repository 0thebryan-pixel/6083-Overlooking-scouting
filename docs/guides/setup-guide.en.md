# Setup and maintenance guide

For whoever maintains the app (Sam and future students).

## Run it on your computer

1. Install Node.js 22 (nodejs.org) and Git.
2. `git clone https://github.com/0thebryan-pixel/6083-Overlooking-scouting` and `cd` into it.
3. `npm install`, then `npm run dev` and open the address it prints.
4. `npm test` runs all tests. `npm run build` checks types and builds.

Every push to `main` runs the tests and publishes to GitHub Pages automatically (`.github/workflows/deploy.yml`). Phones pick up the new version the next time they open the app with internet.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/core/` | All the logic, no screens: match log, QR codes, stats, rotation, validation, CSV. Tests sit next to each file. |
| `src/scout/` | Scout phone screens. |
| `src/hub/` | Hub laptop pages. |
| `src/seasons/` | One file per game. **The only file to write each season.** |
| `src/config/team.ts` | Roster, event key, team number, shift length, which season is active. |
| `src/i18n/i18n.ts` | All on-screen text in English and 繁體中文. |
| `docs/BUILD_PLAN.md` | The plan and ticket list. |

## New season (kickoff week)

1. Copy `src/seasons/demo.ts` to `src/seasons/2027.ts`.
2. Fill in, from the game manual:
   - `phases`: usually auto, teleop, endgame, with their lengths.
   - `actions`: every button scouts tap. `kind: 'tap'` counts, `kind: 'hold'` measures seconds. `code` is 1–2 letters, unique. `points` per phase feeds the predictions.
   - `endgame`: the endgame choices with points.
   - `tags`: post-match questions, `bool` (yes/no) or `level` (1–4).
   - `tbaChecks`: which TBA `score_breakdown` keys to compare with which actions. Check real key names on a TBA match page from week 0 events.
   - `pickWeights`: starting pick-list weights.
   - `pit`: pit scouting questions. `kind` is `choice` (give `options`), `number` (optional `unit`), `yesno` or `text`; `category` groups them. Ids must be unique; answers are saved by id, so renaming an id loses old answers. Remove `pit` to hide the Pit scouting page.
3. In `src/config/team.ts` set `SEASON` to the new config, and update `EVENT_KEY` and `ROSTER`.
4. `npm test`: the season validation test tells you about duplicate codes, wrong phases, or unknown metrics.
5. Push. QR codes from the old season are rejected by the new one on purpose.

## Version number

The version under the app name is `major.minor.commits`, for example `v0.9.212`. The last number is the number of commits, so every push gets a new version on its own. For a big change, raise the minor (or major) number in `package.json` `version`; the third number there is ignored. Hover the version on a laptop to see the commit id.

## Code rules

- Many small commits, clear messages (`feat:`, `fix:`, `docs:`).
- Each file starts with a comment saying what it handles.
- New logic goes in `src/core/` with a test first.
- UI uses the team library `@team6083/ui` (see ui.cmsrobotics.org).
- Never commit scouting data.
