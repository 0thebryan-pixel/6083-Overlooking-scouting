# Hub guide

For the person running the hub laptop at the event (Chrome on a laptop with a webcam).

> **Watch it instead:** the app has a **Guide** tab (https://0thebryan-pixel.github.io/6083-Overlooking-scouting/#/guide) with a short demo of every page: a cursor clicks through the real page on made-up data and explains each step. The **?** button at the bottom right of each page opens that page's demo.

## Before the event

1. Open the app in Chrome on the laptop and install it (address bar → Install).
2. **Manage → Event**: type the event key (e.g. `2027twtp`) and your TBA read API key (from thebluealliance.com/account), then **Download from TBA**. No internet? Paste the schedule, one line per match: `match red1 red2 red3 blue1 blue2 blue3`.
3. **Manage → Rotation**: check the shifts and **Print shift plan**. Show each scout their **Assignment QR** to scan once.
4. Roster and shift length live in `src/config/team.ts`.

## During the event

| Page | Use it for |
| --- | --- |
| **Scan** | Start the camera and scan each scout QR. Green = saved, yellow = already had it, blue = keep scanning (multi-part QR), red = not a scouting QR. A handheld scanner that types text also works in the text box. Pit scouting QRs are scanned here too; the page shows how many event teams still need one. |
| **Matches** | Schedule with predicted scores and actual scores. The top shows a 6-robot preview of our next match; click any match to preview it. |
| **Teams** | Every team's average / median / max. Each team's page also shows its pit scouting answers. Toggle last 4 matches and practice data. **Snapshot QR** for the drive coach; **Print** as a fallback. |
| **Pick list** | Weighted ranking. Change weights, drag or use arrows to reorder, mark picked / do not pick in the ⋯ menu. Saved on the laptop. |
| **Manage → Check** | Compares scout totals with TBA's official score breakdown. **Refresh from TBA** after matches are scored. Mismatch lists the scouts to talk to; Missing QR lists stations not scanned. |
| **Manage → Data** | **Download backup CSV** after every block of ~10 matches and copy it to a USB drive (also **Pit scouting CSV** once pit scouting is done). **Restore** from a backup if the laptop dies. |

## After the event

1. Download a final backup and team stats CSV.
2. **Manage → Data → Delete all records** only after the backup is safe.

## If something goes wrong

- Laptop crashed: open the app on any laptop, **Event** download again, **Data → Restore** the latest backup, then rescan QR codes from scouts' **Past QR codes**.
- A scout's numbers look wrong: they can open the match from **Past QR codes**; to fix, they re-scout the match in override mode and the hub replaces the old record.
