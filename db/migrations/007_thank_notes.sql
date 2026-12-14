-- Deep Harvest, the thank-you board (spec 2026-12-14): anonymous notes, removed by admins, never deleted.
create table thank_notes (
  id serial primary key,
  player_id uuid not null references players (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by uuid references players (id) on delete set null
);
create index thank_notes_shown on thank_notes (id desc) where removed_at is null;
create index thank_notes_player_day on thank_notes (player_id, created_at);
