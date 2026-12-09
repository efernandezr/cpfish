-- Deep Harvest, Plan 4d final review (F1): an answer event outlives its question. An admin who
-- deletes a question during the event must not erase the proof of a right answer in a dive still
-- running, which would flag an honest finish as too-many-answers. The run's own events stay; the
-- question id they name may no longer exist. Additive: no table dropped, no row lost. Applied once
-- by scripts/db-migrate.js.

alter table answer_events drop constraint answer_events_question_id_fkey;
