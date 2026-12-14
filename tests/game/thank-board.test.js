import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { boardYaw, createBoardPrompt, stepBoardPrompt, disarmBoardPrompt } from '../../src/game/thank-board.js';

const board = config.thankBoard;
const at = (distance, y = 8) => ({ x: board.position.x + distance, y, z: board.position.z });

describe('boardYaw', () => {
  it('turns local +z toward the faced point', () => {
    const yaw = boardYaw({ x: -9, z: 37 }, { x: 0, z: 42 });
    const length = Math.hypot(9, 5);
    expect(Math.sin(yaw)).toBeCloseTo(9 / length, 6);
    expect(Math.cos(yaw)).toBeCloseTo(5 / length, 6);
  });
});

describe('the board prompt', () => {
  it('shows within the prompt radius on the floor plane and not beyond', () => {
    const state = createBoardPrompt();
    expect(stepBoardPrompt(state, at(5.9), board).showing).toBe(true);
    expect(stepBoardPrompt(state, at(6.1), board).showing).toBe(false);
  });

  it('ignores height', () => {
    expect(stepBoardPrompt(createBoardPrompt(), at(0, 30), board).showing).toBe(true);
  });

  it('stays disarmed after a note until the sub is rearmFactor times the radius away', () => {
    let state = disarmBoardPrompt(createBoardPrompt());
    expect(state).toEqual({ armed: false, showing: false });
    state = stepBoardPrompt(state, at(3), board);
    expect(state.showing).toBe(false);
    state = stepBoardPrompt(state, at(8.9), board);
    expect(state.armed).toBe(false);
    state = stepBoardPrompt(state, at(9.1), board);
    expect(state.armed).toBe(true);
    expect(stepBoardPrompt(state, at(3), board).showing).toBe(true);
  });
});
