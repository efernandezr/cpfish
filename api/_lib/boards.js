// The database side of the boards (Plans 3 and 4). The queries live here; the order and the
// shapes are pure (api/_lib/ranking.js). db: anything with query(sql, params), the pool or a client.
import { rankPlayers } from './ranking.js';

// A team as the answers carry it, built in SQL from the teams row aliased t (null without one).
export const TEAM_JSON = `case when t.id is null then null
  else json_build_object('id', t.id, 'name', t.name, 'nickname', t.nickname, 'icon', t.icon, 'color', t.color) end`;

// One row per player with a finished run who is not hidden: their best score, the earliest finish
// among runs with that score (the tie-break) and their team now.
export async function bestRows(db) {
  const { rows } = await db.query(
    `select distinct on (r.player_id)
       r.player_id as "playerId", p.name, ${TEAM_JSON} as team, r.score as "bestScore", r.finished_at as "finishedAt"
     from runs r
     join players p on p.id = r.player_id
     left join teams t on t.id = p.team_id
     where r.status = 'finished' and not p.hidden
     order by r.player_id, r.score desc, r.finished_at asc`,
  );
  return rows;
}

// A player's rank and best score, for the finish answer. A hidden player has no rank.
export async function standing(db, playerId) {
  const own = rankPlayers(await bestRows(db)).find((row) => row.playerId === playerId);
  if (own) return { rank: own.rank, bestScore: own.bestScore };
  const { rows } = await db.query(
    "select max(score) as \"bestScore\" from runs where player_id = $1 and status = 'finished'",
    [playerId],
  );
  return { rank: null, bestScore: rows[0].bestScore };
}

// Finished dives of players who are not hidden: the title's "live, N dives finished".
export async function finishedDives(db) {
  const { rows } = await db.query(
    `select count(*)::int as count from runs r join players p on p.id = r.player_id
     where r.status = 'finished' and not p.hidden`,
  );
  return rows[0].count;
}

// One row per team for rankTeams, with its captainId: members and finishers without hidden players, the whole-number
// average of the finishers' best scores (null without one), and when the minFinishers-th member
// first finished a dive (null before).
export async function teamRows(db, minFinishers) {
  const { rows } = await db.query(
    `with best as (
       select player_id, max(score) as best, min(finished_at) as first_finish
       from runs where status = 'finished' group by player_id
     ), members as (
       select p.team_id, p.id, b.best, b.first_finish
       from players p left join best b on b.player_id = p.id
       where p.team_id is not null and not p.hidden
     )
     select t.id, t.name, t.nickname, t.icon, t.color, t.captain_id as "captainId",
       count(m.id)::int as members,
       count(m.best)::int as finishers,
       round(avg(m.best))::int as average,
       (array_agg(m.first_finish order by m.first_finish) filter (where m.first_finish is not null))[$1::int] as "thirdFinishAt"
     from teams t left join members m on m.team_id = t.id
     group by t.id`,
    [minFinishers],
  );
  return rows;
}

// One row per registered player for the organizers' report, hidden players included (the report
// is the organizers' full record): email and team ("Los Gauchos (DM Argentina)", or the functional
// name alone), their runs, finished runs, complete runs (finished with every video, pieceCount of
// them; a dive left early is finished but not complete, partial dives 2026-12-11), flagged runs, best finished score (null without one), the
// most videos watched in one run (the server's own events), the most Golden Eggs, rings, chain
// rings and right quiz answers in one finished run, the minutes played over all runs (each run counted from its start to its finish, or to its
// last ping or event when it never finished), and whether the organizers have hidden the player.
export async function reportRows(db, pieceCount) {
  const { rows } = await db.query(
    `select p.name, p.email,
       case when t.id is null then null when t.nickname is null then t.name else t.nickname || ' (' || t.name || ')' end as team,
       p.hidden as hidden,
       count(r.id)::int as runs,
       count(r.id) filter (where r.status = 'finished')::int as "finishedRuns",
       count(r.id) filter (where r.status = 'finished' and v.videos >= $1)::int as "completeRuns",
       count(r.id) filter (where r.status = 'flagged')::int as "flaggedRuns",
       max(r.score) filter (where r.status = 'finished') as "bestScore",
       coalesce(max(v.videos), 0)::int as "videosWatched",
       coalesce(max(r.eggs) filter (where r.status = 'finished'), 0)::int as "eggsFound",
       coalesce(max(r.rings) filter (where r.status = 'finished'), 0)::int as "ringsPassed",
       coalesce(max(r.chain_rings) filter (where r.status = 'finished'), 0)::int as "chainRings",
       coalesce(max(r.quiz_correct) filter (where r.status = 'finished'), 0)::int as "quizCorrect",
       (coalesce(sum(extract(epoch from coalesce(r.finished_at, r.last_seen_at) - r.started_at)), 0) / 60)::float8 as "minutesPlayed"
     from players p
     left join teams t on t.id = p.team_id
     left join runs r on r.player_id = p.id
     left join lateral (select count(*) as videos from video_events e where e.run_id = r.id) v on true
     group by p.id, t.id
     order by t.name nulls last, p.name`,
    [pieceCount],
  );
  return rows;
}
