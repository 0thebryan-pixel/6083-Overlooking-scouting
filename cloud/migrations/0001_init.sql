-- Cloud database (Cloudflare D1, which is SQLite): first tables for the scouting sync.
-- records: one row per match record, keyed the same way the hub keys them (recordKey in
-- src/core/records.ts). data holds the whole record as JSON so new season fields need no migration.
CREATE TABLE records (
  key TEXT PRIMARY KEY,
  event_key TEXT NOT NULL,
  match_number INTEGER NOT NULL,
  team_number INTEGER NOT NULL,
  scout_name TEXT NOT NULL,
  practice INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  -- Server time in ms when this row last changed; clients pull "everything changed since X".
  updated_at INTEGER NOT NULL
);
CREATE INDEX records_event_updated ON records (event_key, updated_at);
CREATE INDEX records_updated ON records (updated_at);

-- hub_state: the hub's other saved data (event schedule, pick list, team notes, Statbotics),
-- one JSON blob per name, the same pieces the hub keeps in IndexedDB (src/hub/storage.ts).
CREATE TABLE hub_state (
  name TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
