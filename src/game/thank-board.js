// The thank-you board's rules (spec 2026-12-14). Pure: no Three.js, no DOM.
// boardYaw turns the board's front (local +z) toward a point; the prompt state says when the Write
// pill may show: within promptRadius of the board on the floor plane (height is ignored), and, after
// a note was sent, only once the sub has gone farther than promptRadius * rearmFactor.

import { acceptsInput } from './flow.js';

export function boardYaw(position, faces) {
  return Math.atan2(faces.x - position.x, faces.z - position.z);
}

export function createBoardPrompt() {
  return { armed: true, showing: false };
}

export function stepBoardPrompt(state, subPosition, board) {
  const distance = Math.hypot(subPosition.x - board.position.x, subPosition.z - board.position.z);
  const armed = state.armed || distance > board.promptRadius * board.rearmFactor;
  return { armed, showing: armed && distance <= board.promptRadius };
}

export function disarmBoardPrompt() {
  return { armed: false, showing: false };
}

// The pill shows only in a live dive (flow playing), for a signed-in player, while the rule says
// showing. The game asks this with the flow as it is at that moment, so a freeze earlier in the
// same frame (a video, a quiz card, the finish) wins.
export function boardPromptVisible({ flow, mode, showing }) {
  return acceptsInput(flow) && mode === 'in' && Boolean(showing);
}
