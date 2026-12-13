# Glossary (domain language)

Use these words in code, tests, and docs so everyone means the same thing.

| Term | Meaning |
| --- | --- |
| **Season config** | One file per FRC game (`src/seasons/<year>.ts`) that defines phases, actions, tags, endgame options, pick-list weights, and the TBA validation mapping. Everything game-specific lives here. |
| **Scout** | A student filling in the match form on their phone. Picked by name from the roster; no passwords. |
| **Roster** | The list of scout names (8 for 2027, 6 active per match). |
| **Hub** | The one laptop running the same app in hub mode. Collects all records by scanning QR codes. |
| **Assignment** | Which scout watches which robot (alliance station, e.g. `red1`) in which match. Built by the hub from the TBA schedule. |
| **Rotation** | The assignment pattern across matches, made so scouts see different robots. |
| **Action** | One timestamped event a scout taps during a match (e.g. `score_high`). Stored in the **action log**. Counts are derived from the log, never typed in. |
| **Hold action** | An action recorded by holding a button down; it stores a duration. |
| **Incap** | Robot incapacitated. While on, other buttons are locked; start and end times are logged. |
| **No-show** | Robot was not on the field. The record is still sent. |
| **Phase** | A part of the match: `auto`, `teleop`, `endgame`. Comes from the season config. |
| **Match record** | Everything one scout recorded for one robot in one match: header (match, team, station, scout), action log, endgame choice, tags, notes. |
| **Summary** | Counts and durations derived from a match record using the season config. |
| **QR payload** | Compact text encoding of a match record. Uses short codes from the season config, then compression. |
| **Frame** | One QR image. A long payload is split into several frames shown on a loop; each frame carries index, total, and a checksum. |
| **Practice record** | A record from a practice match or override mode. Kept separate; only included in stats when the hub user chooses. |
| **Validation** | Hub check that the sum of the alliance's scout counts matches the TBA official score breakdown. Mismatches are flagged. |
| **Snapshot** | Read-only data QR the hub shows for the drive coach or any teammate phone. |
