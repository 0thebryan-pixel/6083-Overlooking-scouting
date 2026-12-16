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
- [Hand-test checklist](docs/TEST_CHECKLIST.md)
- [Glossary](CONTEXT.md): the words we use in code and docs.
- Guides (English / 繁體中文):
  - Scout guide: [EN](docs/guides/scout-guide.en.md) · [中文](docs/guides/scout-guide.zh-TW.md)
  - Hub guide: [EN](docs/guides/hub-guide.en.md) · [中文](docs/guides/hub-guide.zh-TW.md)
  - Setup and new-season guide: [EN](docs/guides/setup-guide.en.md) · [中文](docs/guides/setup-guide.zh-TW.md)
  - Cloudflare cloud sync (optional): [EN](docs/guides/cloudflare-guide.en.md) · [中文](docs/guides/cloudflare-guide.zh-TW.md)

Live app: https://0thebryan-pixel.github.io/6083-Overlooking-scouting/
