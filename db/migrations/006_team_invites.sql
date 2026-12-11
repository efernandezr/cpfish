-- Team invites (spec 2026-12-11): every team gets a six character invite code, teams made by
-- players are told apart from admin-made ones, and a member's join time picks the next captain.
alter table teams add column invite_code text, add column made_by_player boolean not null default false;
update teams t set invite_code = (
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6) where t.id is not null
);
alter table teams alter column invite_code set not null, add constraint teams_invite_code_key unique (invite_code);
alter table players add column team_joined_at timestamptz;
update players set team_joined_at = created_at where team_id is not null;
