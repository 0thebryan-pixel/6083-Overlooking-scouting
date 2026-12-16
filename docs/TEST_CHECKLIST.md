<!-- Docs: Sam's hand-test checklist for Phase 1. Tick a box when it works; add notes on anything odd. -->
# Phase 1 hand-test checklist

Status: [x] = Sam confirmed it works · [ ] = still to check. Report problems in the build thread.

## Scout phone
- [ ] Install on iPhone (Safari → Share → Add to Home Screen)
- [ ] Install on Android (Chrome → ⋮ → Install app)
- [ ] Full match in airplane mode, through to the QR screen
- [ ] Tap buttons, long-press to type a count, undo/redo
- [ ] Hold button (defense): hold, double-tap to lock, live timer
- [ ] Incap timer, no-show
- [ ] Endgame + tags + notes on the finish screen
- [ ] Finish without endgame / driver skill / defense quality: highlighted and scrolled to (12-14)
- [ ] QR screen: Edit match info updates the QR (12-14)
- [ ] Override off puts assigned match/team/station back; practice is its own switch (12-14)
- [ ] Match in progress survives switching pages and reloading
- [ ] Past QRs list shows earlier matches again
- [ ] Language toggle (EN / 繁中) and dark mode
- [ ] Match number wheel: hold the box, scroll, numbers fade at the edges (12-14)
- [ ] Start step: tap a start box, Has preload, No-show, Switch orientation stays flipped next match, Proceed starts the timer (12-14)
- [ ] Start step: Drag mode, robot can't cross the centre line; walls swap colour with Switch orientation (12-15)
- [ ] Finish screen: tags grouped (Driving / Defense / Broken), levels coloured red/yellow/green/purple (12-14)
- [ ] Finish screen: "Review this match" switch; QR screen: "I made a mistake" note (12-14)

## Hub laptop
- [ ] Test data: import 2026ausc on the Event page, then Data page > Test data > Generate. Try every hub page, then Clear all and re-import the event
- [x] TBA download with a real key (Event page)
- [ ] Paste-schedule fallback (Event page)
- [x] Scan a scout QR with the webcam
- [ ] Scan a long match that needs several QR codes
- [ ] Rescan says "Already scanned … Next!" (fixed 12-14, recheck)
- [ ] Scan message disappears when the camera is stopped (12-14)
- [ ] Two scouts on the same team in one match: red warning on Scan, fix or disable on Check (12-14)
- [ ] Rotation: shift table, print, scan a scout's assignment QR on a phone
- [ ] Teams table: sort, last-4 and practice switches, print
- [ ] Matches: predictions and 6-robot preview
- [ ] Check vs TBA: Refresh from TBA, mismatches flagged
- [ ] Pick list: weights, drag reorder, picked / DNP
- [ ] Matches: red/blue blocks, winner outlined, win %, ● ◆ RP icons; "Go to match" from a team page opens it (12-14)
- [ ] Team page (click any team number): ranks, Avg/Mdn/Max/Min/SD, last-4 toggle, bar chart (add team, One/Split), notes, prev/next arrows (12-14)
- [ ] Strategy > Tags: filter chips with &/or, sort by tag, tap a count to see matches (12-14)
- [ ] Strategy > Our matches: partners/opponents, expand a team, Print (12-14)
- [ ] Strategy > Rankings: Current and Predicted tabs (12-14)
- [ ] Check: allowed difference % (default 10), sorted by biggest %, Scouts tab, orange mistake notes; "Leave out of stats" (12-14)
- [ ] Pick list: add a divider ("2nd pick"), Lock order, Alliance selection (tick = red strike-through, Change column), DNP list with Send back (12-14)
- [ ] Matches: Get Statbotics (or Paste JSON offline) shows the SB column and "winner called right" counts (12-15)
- [ ] Settings: change number of scouts and names, Save; Rotation uses the new names (12-15)
- [ ] Data: backup CSV opens in Excel with Chinese intact; restore from CSV

## Coach / teammates
- [ ] Snapshot QR from Teams page opens on a phone (Snapshot page)

## Not ready yet (no test needed now)
- 2027 season config (after Jan 9 kickoff)
- Field test with scouts (Feb 12–26)
- Stretch: pit form
- Hub laptop + scanner hardware choice
