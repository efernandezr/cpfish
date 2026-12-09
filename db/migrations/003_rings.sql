-- Deep Harvest, Plan 4b (spec 4.3): the rings. A finish stores how many rings the run passed and
-- how many of those were chain rings. Additive: no table is dropped and every stored run keeps its
-- score; a run from before the rings counts 0 of each. Applied once by scripts/db-migrate.js.

alter table runs
  add column rings integer not null default 0,
  add column chain_rings integer not null default 0;
