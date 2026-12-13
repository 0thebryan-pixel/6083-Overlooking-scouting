# 6083 OVERLOOKING Scouting

Offline-first match scouting app for FRC team 6083. One web app, two modes:

- **Scout mode** (phones): fill in a match form, show the result as a QR code. Works with no internet.
- **Hub mode** (one laptop in Chrome): scan QR codes, pull The Blue Alliance data, show team tables, validation, and a pick list.

The game-specific parts (fields, buttons, weights, TBA validation mapping) live in one **season config** file in `src/seasons/`, so a new game only needs a new config.

## Quick start

```bash
npm install
npm run dev        # local dev server
npm test           # run the test suite once
npm run build      # production build into dist/
```

## Docs

- [Build plan and tickets](docs/BUILD_PLAN.md): the ordered plan for building the system.
- [Glossary](CONTEXT.md): the words we use in code and docs.
