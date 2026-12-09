// The order of the two boards (main design 4.9 and 4.10, Plan 3 note section 4). Pure: the database
// layer (api/_lib/boards.js) hands over rows, these functions return new arrays.

const byId = (a, b) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0);

// rows: one per player, their best finished run: { playerId, name, team, bestScore, finishedAt }.
// Best score first, ties to the earlier finish, then the player id so two requests never disagree.
// Returns the rows in that order, each with its rank (1, 2, 3, ...).
export function rankPlayers(rows) {
  return [...rows]
    .sort((a, b) => b.bestScore - a.bestScore || a.finishedAt - b.finishedAt || byId(a, b))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

// The players board: the top `size` rows as the contract shows them, and the asking player's own
// rank and best score, or null without a playerId or a finished run.
export function playerBoard(ranked, playerId, size) {
  const own = playerId ? ranked.find((row) => row.playerId === playerId) : undefined;
  return {
    rows: ranked.slice(0, size).map(({ rank, name, team, bestScore }) => ({ rank, name, team, bestScore })),
    you: own ? { rank: own.rank, bestScore: own.bestScore } : null,
  };
}

// The team board of Plan 4 (spec 4.4). rows: one per team from the database (api/_lib/boards.js,
// teamRows): { id, name, nickname, icon, color, members, finishers, average, thirdFinishAt }, where
// members and finishers leave hidden players out, average is the whole-number mean of the
// finishers' best scores (null without a finisher) and thirdFinishAt is when the team's third
// member first finished a dive (null before). A team with at least minFinishers finishers is
// ranked: by average, then more finishers, then the earlier third finish, then the name and the
// id (two requests never disagree); ranks are 1, 2, 3, ... The others follow without a rank or an
// average, with finishersNeeded, the most finishers first, then the most members, then the name.
const byNameThenId = (a, b) => {
  const left = (a.nickname || a.name).toLowerCase();
  const right = (b.nickname || b.name).toLowerCase();
  if (left !== right) return left < right ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

export function rankTeams(rows, minFinishers) {
  const ranked = rows
    .filter((row) => row.finishers >= minFinishers)
    .sort((a, b) => b.average - a.average || b.finishers - a.finishers || a.thirdFinishAt - b.thirdFinishAt || byNameThenId(a, b))
    .map((row, index) => ({ ...row, rank: index + 1, finishersNeeded: 0 }));
  const unranked = rows
    .filter((row) => row.finishers < minFinishers)
    .sort((a, b) => b.finishers - a.finishers || b.members - a.members || byNameThenId(a, b))
    .map((row) => ({ ...row, rank: null, average: null, finishersNeeded: minFinishers - row.finishers }));
  return [...ranked, ...unranked];
}

// A ranked board's rows as GET /api/leaderboard?view=teams shows them.
export function teamBoardRows(board) {
  return board.map(({ id, rank, name, nickname, icon, color, members, finishers, average, finishersNeeded }) => ({
    id,
    rank,
    name,
    nickname,
    icon,
    color,
    members,
    finishers,
    average,
    finishersNeeded,
  }));
}

// One team's place on a ranked board, for the title and the team page: rank, average, members,
// finishers and the behind line. behind: { finishersNeeded } while unranked, null for rank 1, or
// { team, points } (the team just above, and how many average points it is ahead).
export function teamStanding(board, teamId) {
  const index = board.findIndex((row) => row.id === teamId);
  if (index === -1) return null;
  const own = board[index];
  let behind = null;
  if (own.rank === null) behind = { finishersNeeded: own.finishersNeeded };
  else if (own.rank > 1) {
    const { id, name, nickname, icon, color, average } = board[index - 1];
    behind = { team: { id, name, nickname, icon, color }, points: average - own.average };
  }
  return { rank: own.rank, average: own.average, members: own.members, finishers: own.finishers, behind };
}
