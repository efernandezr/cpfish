// Piece triggers. A piece fires once when the sub comes within `radius`.
// If its video is closed early, the piece re-arms only after the sub has moved
// beyond radius x rearmFactor, so it does not reopen straight away.

export function createTriggerState(pieces) {
  return { armed: Object.fromEntries(pieces.map((piece) => [piece.id, true])) };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function checkTriggers(state, pieces, foundIds, subPosition, trigger) {
  const armed = { ...state.armed };
  let touched = null;
  for (const piece of pieces) {
    if (foundIds.includes(piece.id)) continue;
    const d = distance(subPosition, piece.position);
    if (!armed[piece.id] && d > trigger.radius * trigger.rearmFactor) armed[piece.id] = true;
    if (touched === null && armed[piece.id] && d <= trigger.radius) {
      touched = piece.id;
      armed[piece.id] = false;
    }
  }
  return { state: { armed }, touched };
}
