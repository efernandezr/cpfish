-- Deep Harvest, Plan 4d (spec 7): the quiz balloons. The admin's questions, four options each with
-- the index of the right one; one answer event per (run, question), the server's own record of what
-- each dive answered; and each finished run's count of right answers. Additive: no table is dropped
-- and every stored run keeps its score; a run from before the quiz counts 0. Applied once by
-- scripts/db-migrate.js.

create table questions (
  id serial primary key,
  -- One of config.quiz.balloons (1 to 4, the tank's corners).
  balloon smallint not null check (balloon between 1 and 4),
  body text not null,
  -- A JSON array of exactly four strings (shared/quiz-rules.js checks it before every insert).
  options jsonb not null,
  correct smallint not null check (correct between 0 and 3),
  published boolean not null default true,
  -- The order within the balloon, set by the admin's Up and Down.
  position integer not null default 0,
  author_id uuid references players (id) on delete set null,
  created_at timestamptz not null default now()
);

create index questions_balloon on questions (balloon, position);

create table answer_events (
  run_id uuid not null references runs (id) on delete cascade,
  question_id integer not null references questions (id) on delete cascade,
  choice smallint not null check (choice between 0 and 3),
  correct boolean not null,
  answered_at timestamptz not null default now(),
  primary key (run_id, question_id)
);

alter table runs add column quiz_correct integer not null default 0;
