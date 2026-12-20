# Build plan: 6083 OVERLOOKING scouting system

This is the ordered plan for building the system. It turns the approved design doc into a spec and a list of small tickets. Each ticket is a **tracer bullet**: a thin slice that works end to end and can be tested on its own. Tickets list what they are **blocked by**, so you always know what can be started next.

- Design doc (approved 2026-12-13): https://claude.ai/artifact/NAszKvRyfhNjyjCpBBmqNB
- Glossary: [CONTEXT.md](../CONTEXT.md)
- Reference: Team 1678 Citrus Circuits 2026 Scouting Whitepaper (Match Collection, Viewer, Validation chapters).

## 1. Spec

### 1.1 Goal

Give team 6083 reliable match data on every robot at every event, collected by 6 scouts on their own phones, with no internet needed in the stands, and turned into team stats and a pick list on one hub laptop.

### 1.2 Users

| Who | Device | Needs |
| --- | --- | --- |
| Scout (8 on roster, 6 active) | Own phone (iPhone or Android), offline | Pick name, see assigned robot, tap actions fast, show QR |
| Hub operator (likely Sam) | Laptop, Chrome | Scan QRs, pull TBA data, build rotation, see stats, flag errors, export CSV |
| Drive coach / teammates | Any phone | Scan a read-only snapshot QR from the hub |

### 1.3 Must-haves (Phase 1, target Feb 26, 2027; first event Mar 12, 2027)

1. Installable PWA that works fully offline after first load (GitHub Pages hosting, no server).
2. Bilingual UI (English and Traditional Chinese, toggle). Game field names stay in English.
3. Season config drives the form, the summary, the QR codes, the stats columns, the pick-list weights, and the TBA validation mapping. A new game = a new config file, no other code changes.
4. Match form: timestamped action log, optional hold-to-record buttons, undo/redo, incap, no-show, endgame choice, post-match tags (yes/no or level 1-4), notes.
5. QR transfer: compact codes, compression, multi-frame looping QR only when needed, checksum, green confirm on hub. Phones keep all past QRs until the event ends.
6. Hub: scan QRs with webcam, store records locally (IndexedDB), detect duplicates.
7. Hub: import TBA event teams + schedule + score breakdowns (API key entered on hub), manual schedule paste as fallback.
8. Hub: build scout rotation from the schedule and roster; print a shift plan in ~10-match blocks; give each scout their assignments by QR.
9. Hub views: schedule with simple predictions, 6-robot match preview, team table (avg / median / max, last-4 toggle), validation vs TBA, CSV export + import, basic pick list (weights + drag reorder).
10. Practice/override records kept separate, optional include.
11. Snapshot QR for the drive coach; printable fallback.
12. Setup and user guides in English and Traditional Chinese.

### 1.4 Out of scope for Phase 1

Pit scouting, robot photos, team pages with graphs, tag filters, auto path view, full pick list, cloud sync (all Phase 2). Python analysis helper and scoreboard scraping (Phase 3, optional). Stretch items move into Phase 1 only if the core is tested by Feb 12.

### 1.5 Architecture

- **TypeScript + Vite + React**, no Next.js. `vite-plugin-pwa` for the service worker.
- **Pure logic in `src/core/`** (no React, no browser APIs). This is where almost all tests live.
- **UI in `src/scout/` and `src/hub/`**, thin React components that call `src/core/`.
- **Storage**: scouts use `localStorage` for past QRs and settings; the hub uses IndexedDB (`idb-keyval`).
- **Season configs in `src/seasons/`**. `demo.ts` is a made-up game used for tests and practice until 2027 kickoff (Jan 9, 2027).

### 1.6 Test seams (where tests go)

Tests check behaviour through these public interfaces only. They never reach into internals.

| Seam | Module | What we check |
| --- | --- | --- |
| `validateSeason(config)` | `core/season` | Bad configs are rejected with clear messages (duplicate codes, unknown phases, bad weights) |
| `matchReducer(state, event)` + `summarize(record, season)` | `core/match` | Taps, holds, undo/redo, incap locking, phase changes, no-show; correct derived counts |
| `encodeRecord` / `decodeRecord`, `toFrames` / `FrameAssembler` | `core/qr` | Round trip is lossless; corrupt or mixed frames are rejected; frames reassemble in any order |
| `buildRotation(schedule, roster, opts)` | `core/rotation` | Every robot covered each match, no scout twice in one match, scouts see varied robots, rest breaks |
| `teamStats(records, season, opts)` | `core/stats` | avg / median / max, last-4, practice excluded by default |
| `validateMatch(records, tbaBreakdown, season)` | `core/validation` | Matches and mismatches flagged per mapped field |
| `toCsv` / `fromCsv` | `core/csv` | Round trip; columns follow season config |
| TBA client (`parseTbaMatches`, `parseTbaTeams`) | `core/tba` | Parses saved real TBA JSON fixtures; no live network in tests |
| UI smoke tests | `scout/`, `hub/` | A scout can complete a match and see a QR (React Testing Library) |

## 2. Tickets (in build order)

Status: `[x]` done, `[~]` in progress, `[ ]` not started. "Blocked by" lists tickets that must be done first.

### Phase 1: core (game-agnostic, December to kickoff)

- [x] **T00 Repo scaffold.** Vite + React + TS, Vitest, PWA plugin, README, glossary, this plan. Blocked by: none.
- [x] **T01 Season config model + demo season.** Types for phases, actions (tap / hold), endgame options, tags, stat columns, pick-list weights, TBA mapping. `validateSeason`. A `demo` season. Blocked by: T00.
- [x] **T02 Match action log.** `matchReducer` (start, tap, hold start/stop, undo, redo, incap on/off, next/previous phase, no-show, endgame, tags, notes) and `summarize`. Blocked by: T01.
- [x] **T03 QR payload codec.** Compact encode/decode using season codes, `lz-string` compression, frames with index/total/checksum, `FrameAssembler`. Blocked by: T02.
- [x] **T04 i18n.** Tiny translation helper with `en` and `zh-TW` dictionaries, language toggle saved in localStorage. Blocked by: T00.
- [x] **T05 Scout app tracer.** Start screen (name from roster, match no., station), config-driven form screens per phase, summary screen, QR screen (auto-looping frames), past QRs list. Blocked by: T02, T03, T04.
- [x] **T06 Offline install + deploy.** GitHub Actions workflow to GitHub Pages; check install on iPhone Safari and Android Chrome; offline reload works. Blocked by: T05, GitHub repo.
- [x] **T07 Hub scanner.** Webcam QR scanning (`jsQR`), frame assembly with progress, green confirm, store in IndexedDB, duplicate handling (same match + station + scout). Also accept a USB/handheld scanner that types text. Blocked by: T03.
- [x] **T08 TBA import + manual schedule.** API key settings, fetch event teams / matches / score breakdowns, cache offline, paste-schedule fallback. Blocked by: T00.
- [x] **T09 Rotation + assignments.** `buildRotation`, printable shift plan in ~10-match blocks, assignment QR scouts scan once (auto-fill team per match). Override mode for practice/replays. Blocked by: T08, T05.
- [x] **T10 Team table.** `teamStats` + sortable table, last-4 toggle, practice include toggle. Blocked by: T07, T01.
- [x] **T11 CSV export/import.** Backup to USB, restore after a crash. Blocked by: T07.
- [x] **T12 Validation vs TBA.** `validateMatch` + view listing flagged matches and which scout. Blocked by: T08, T10.
- [x] **T13 Schedule + match preview.** Upcoming matches with simple predicted scores; 6-robot preview card. Blocked by: T10, T08.
- [x] **T14 Basic pick list.** Weight sliders from season config, ranked list, drag to reorder, mark picked. Blocked by: T10.
- [x] **T15 Coach snapshot QR.** Hub shows read-only snapshot QR(s) of team stats; scout app can open them; printable page fallback. Blocked by: T03, T10.
- [x] **T16 Guides.** Setup guide + scout guide + hub guide in EN and zh-TW. Blocked by: T05, T07.

### Kickoff week (Jan 9, 2027 onward)

- [ ] **T20 2027 season config.** Read the game manual, write `src/seasons/2027.ts`, map TBA score breakdown keys. Blocked by: T01, game release.
- [ ] **T21 Field test with scouts.** Run practice with recorded matches; fix pain points. Blocked by: T20, T06, T09.

### Phase 1 stretch (only if core is tested by Feb 12)

- [x] **S1 Pit scouting form via QR** (photos to a shared Drive folder). Done 2026-12-20: Pit scouting page, hub scan, Team page, CSV backup.
- [ ] **S2 Team pages with simple graphs.**
- [ ] **S3 Tag filters.**

### Phase 2 (after first event)

In-app pit photos, full team pages with graphs, auto path view (zone tracking per season config), full pick list, optional Firebase sync behind a team password.

## 3. Order to build in

```
T00 ─┬─ T01 ── T02 ── T03 ─┬─ T05 ── T06
     │                     │     └─ T09 (also needs T08)
     ├─ T04 ───────────────┘
     ├─ T08 ──────────────────── T09, T12, T13
     └─ T03 ── T07 ─┬─ T10 ─┬─ T12, T13, T14, T15
                    └─ T11  
```

Critical path for the first event: T01 → T02 → T03 → T05 → T07 → T10 → T20 → T21.

## 4. Working rules

- Many small commits, each with a clear message (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
- Every file starts with a short summary comment of what it handles (for example `// Core: derives match counts from the action log.`).
- Code and comments in English. User guides in English and Traditional Chinese.
- Test first for everything in `src/core/` (red, then green, one behaviour at a time).
- No scouting data in the repo. Data stays on the hub laptop and USB backups.

## 5. Running the Matt Pocock skills

Some of these skills can only be started by typing the command in Claude Code yourself:

- `/mattpocock-skills:setup-matt-pocock-skills`: run once after the GitHub repo exists to set the issue tracker.
- `/mattpocock-skills:to-spec` and `/mattpocock-skills:to-tickets`: turn this plan into GitHub issues with blocking links.
- `/mattpocock-skills:implement` or `/mattpocock-skills:tdd`: build one ticket test-first.
- `/mattpocock-skills:code-review`: review a branch against the ticket and this repo's rules.
