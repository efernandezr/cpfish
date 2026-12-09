-- Deep Harvest, Plan 4 (spec 4.8): accounts with sessions, teams made by the admin, news and
-- settings. Production held no players on 2026-10-02 and Enrique accepted losing the local test
-- data, so the Plan 3 player tables go and come back on the new shape. Applied once by
-- scripts/db-migrate.js.

drop table if exists video_events, runs, players cascade;

create table teams (
  id uuid primary key default gen_random_uuid(),
  -- The functional name (DM Argentina) set by the admin, and its key: trimmed, inner spaces
  -- collapsed, lowercased (shared/team-rules.js).
  name text not null,
  name_key text not null unique,
  -- The nickname the team picks (Los Gauchos): empty until the captain or the admin sets it.
  nickname text,
  nickname_key text unique,
  -- One of shared/team-icons.js and one of config.teams.colors; the server checks both.
  icon text not null,
  color text not null default '#00a0be',
  -- A member, or none until the admin names one (the foreign key follows the players table).
  captain_id uuid,
  created_at timestamptz not null default now()
);

create table players (
  id uuid primary key default gen_random_uuid(),
  -- Stored lowercased; the domain is one of config.accounts.allowedDomains.
  email text not null unique,
  -- scrypt$<salt>$<hash> (api/_lib/passwords.js); never the password.
  password_hash text not null,
  name text not null,
  role text not null default 'player' check (role in ('player', 'admin')),
  team_id uuid references teams (id),
  -- An organizer hides an offensive name from both boards (the admin page, or one update).
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index players_team on players (team_id);

alter table teams add constraint teams_captain foreign key (captain_id) references players (id) on delete set null;

-- The SHA-256 of the cookie's token; the token itself is never stored.
create table sessions (
  token_hash text primary key,
  player_id uuid not null references players (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index sessions_player on sessions (player_id);
create index sessions_expires on sessions (expires_at);

-- Short texts from the admin; a draft is published = false.
create table news (
  id serial primary key,
  body text not null,
  published boolean not null default true,
  author_id uuid references players (id) on delete set null,
  created_at timestamptz not null default now()
);

-- opens_at and closes_at (ISO timestamps), max_team_members; a missing key takes the config's value.
create table settings (
  key text primary key,
  value text not null
);

-- Unchanged from 001_init.sql.
create table runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players (id),
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  finished_at timestamptz,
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
