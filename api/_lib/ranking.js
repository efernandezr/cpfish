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

// The team board (Plan 4 spec 4.4, changed 2026-12-11 by the team invites design). rows: one per
// team from the database (api/_lib/boards.js, teamRows): { id, name, nickname, icon, color, members,
// finishers, total }, where members and finishers leave hidden players out and total is the sum of
// the visible members' best finished scores (0 with none). A team with a total above zero is
// ranked: by total, then more finishers, then the name and the id (two requests never disagree);
// ranks are 1, 2, 3, ... The others follow with rank null: the most members first, then the name.
const byNameThenId = (a, b) => {
  const left = (a.nickname || a.name).toLowerCase();
  const right = (b.nickname || b.name).toLowerCase();
  if (left !== right) return left < right ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

export function rankTeams(rows) {
  const ranked = rows
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total || b.finishers - a.finishers || byNameThenId(a, b))
    .map((row, index) => ({ ...row, rank: index + 1 }));
  const unranked = rows
    .filter((row) => !(row.total > 0))
    .sort((a, b) => b.members - a.members || byNameThenId(a, b))
    .map((row) => ({ ...row, rank: null }));
  return [...ranked, ...unranked];
}

// A ranked board's rows as GET /api/leaderboard?view=teams shows them.
export function teamBoardRows(board) {
  return board.map(({ id, rank, name, nickname, icon, color, members, finishers, total }) => ({
    id,
    rank,
    name,
    nickname,
    icon,
    color,
    members,
    finishers,
    total,
  }));
}

// One team's place on a ranked board, for the title and the team page: rank, total, members,
// finishers and the behind line. behind: { team, points } (the team just above, and how many
// points it is ahead) for rank 2 and below, else null.
export function teamStanding(board, teamId) {
  const index = board.findIndex((row) => row.id === teamId);
  if (index === -1) return null;
  const own = board[index];
  let behind = null;
  if (own.rank !== null && own.rank > 1) {
    const { id, name, nickname, icon, color, total } = board[index - 1];
    behind = { team: { id, name, nickname, icon, color }, points: total - own.total };
  }
  return { rank: own.rank, total: own.total, members: own.members, finishers: own.finishers, behind };
}
