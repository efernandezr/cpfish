// GET /api/leaderboard (Plan 4 spec 4.7).
//   ?view=players   200 { rows: [{ rank, name, team: { id, name, nickname, icon, color } | null, bestScore }],
//                         you: { rank, bestScore } | null, finishedDives }
//                   top config.server.boardSize by best finished score, ties to the earlier finish;
//                   "you" is the session's player; finishedDives counts every finished dive
//   ?view=teams     200 { rows: [{ id, rank | null, name, nickname, icon, color, members, finishers,
//                         average | null, finishersNeeded }] }, ranked by average once a team has
//                   config.teams.minFinishers finishers, the others after them
//   any other view  400 { error: 'view' }
// Hidden players are on neither board, count for no team, and get no "you".
import { config } from '../shared/config.js';
import { getPool } from './_lib/db.js';
import { HttpError, handle, json } from './_lib/http.js';
import { bestRows, finishedDives, teamRows } from './_lib/boards.js';
import { playerBoard, rankPlayers, rankTeams, teamBoardRows } from './_lib/ranking.js';
import { sessionPlayer } from './_lib/session.js';

export const GET = handle(async (request) => {
  const view = new URL(request.url).searchParams.get('view') ?? 'players';
  const db = getPool();
  if (view === 'players') {
    const viewer = await sessionPlayer(db, request);
    const ranked = rankPlayers(await bestRows(db));
    return json({ ...playerBoard(ranked, viewer?.id ?? null, config.server.boardSize), finishedDives: await finishedDives(db) });
  }
  if (view === 'teams') {
    const min = config.teams.minFinishers;
    return json({ rows: teamBoardRows(rankTeams(await teamRows(db, min), min)) });
  }
  throw new HttpError(400, 'view');
});
