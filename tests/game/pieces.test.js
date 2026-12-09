import { describe, it, expect } from 'vitest';
import { createTriggerState, checkTriggers } from '../../src/game/pieces.js';

const pieces = [
  { id: 1, position: { x: 0, y: 0, z: 0 } },
  { id: 2, position: { x: 20, y: 0, z: 0 } },
];
const trigger = { radius: 2.5, rearmFactor: 1.6 };
const at = (x) => ({ x, y: 0, z: 0 });

describe('checkTriggers', () => {
  it('touches an armed piece within the radius', () => {
    const result = checkTriggers(createTriggerState(pieces), pieces, [], at(2), trigger);
    expect(result.touched).toBe(1);
  });

  it('ignores a piece outside the radius', () => {
    const result = checkTriggers(createTriggerState(pieces), pieces, [], at(3), trigger);
    expect(result.touched).toBeNull();
  });

  it('never touches a found piece', () => {
    const result = checkTriggers(createTriggerState(pieces), pieces, [1], at(0), trigger);
    expect(result.touched).toBeNull();
  });

  it('does not fire again while the sub stays inside the radius', () => {
    const first = checkTriggers(createTriggerState(pieces), pieces, [], at(1), trigger);
    const second = checkTriggers(first.state, pieces, [], at(1.5), trigger);
    expect(second.touched).toBeNull();
  });

  it('re-arms once the sub moves beyond radius x rearmFactor, then fires again', () => {
    const first = checkTriggers(createTriggerState(pieces), pieces, [], at(1), trigger);
    const stillClose = checkTriggers(first.state, pieces, [], at(3.5), trigger);
    expect(stillClose.state.armed[1]).toBe(false);
    const away = checkTriggers(stillClose.state, pieces, [], at(4.5), trigger);
    expect(away.state.armed[1]).toBe(true);
    const back = checkTriggers(away.state, pieces, [], at(1), trigger);
    expect(back.touched).toBe(1);
  });

  it('does not mutate the previous state', () => {
    const state = createTriggerState(pieces);
    checkTriggers(state, pieces, [], at(0), trigger);
    expect(state.armed[1]).toBe(true);
  });
});
