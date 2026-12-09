-- Deep Harvest server, first schema (Plan 3 note, section 5). Applied once by scripts/db-migrate.js.
-- Rings and crop penalties are not stored until Plan 4 adds rings back (one migration then).

create table players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  team text not null,
  -- The name as the upsert compares it: trimmed, inner spaces collapsed, lowercased.
  name_key text not null,
  created_at timestamptz not null default now(),
  -- An organizer hides an offensive name from both boards with one update.
  hidden boolean not null default false,
  unique (name_key, team)
);

create table runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players (id),
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  finished_at timestamptz,
  -- The submitted score and breakdown, stored for finished and flagged runs alike.
  score integer,
  pest_hits integer not null default 0,
  pest_touches integer not null default 0,
  eggs integer not null default 0,
  status text not null default 'active' check (status in ('active', 'finished', 'flagged')),
  flag_reason text
);

create index runs_player_status on runs (player_id, status);

create table video_events (
  run_id uuid not null references runs (id) on delete cascade,
  piece smallint not null check (piece between 1 and 5),
  completed_at timestamptz not null default now(),
  primary key (run_id, piece)
);
