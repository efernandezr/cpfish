import { describe, it, expect } from 'vitest';
import { sonarBlips, nearestMissing, blipPlace } from '../../src/game/sonar.js';

const RANGE = { rangeUnits: 60 };
const at = (x, z) => ({ position: { x, y: 2, z } });
const sub = (x, z, yaw = 0) => ({ position: { x, y: 3, z }, yaw });
const PIECES = [
  { id: 1, ...at(0, -30) },
  { id: 2, ...at(30, 0) },
  { id: 3, ...at(0, 30) },
  { id: 4, ...at(-200, 0) },
  { id: 5, ...at(0, -6) },
];

describe('sonarBlips', () => {
  it('puts a piece straight ahead at the top of the dial, half way out at half the range', () => {
    const [ahead] = sonarBlips(sub(0, 0), PIECES, [], RANGE);
    expect(ahead).toMatchObject({ id: 1, found: false, distance: 30 });
    expect(ahead.angle).toBeCloseTo(0, 6);
    expect(ahead.radius).toBeCloseTo(0.5, 6);
    expect(blipPlace(ahead).left).toBeCloseTo(50, 6);
    expect(blipPlace(ahead).top).toBeCloseTo(27, 6);
  });

  it('puts a piece on the right of the sub on the right, and one behind at the bottom', () => {
    const blips = sonarBlips(sub(0, 0), PIECES, [], RANGE);
    expect(blips[1].angle).toBeCloseTo(Math.PI / 2, 6);
    expect(blipPlace(blips[1]).left).toBeCloseTo(73, 6);
    expect(Math.abs(blips[2].angle)).toBeCloseTo(Math.PI, 6);
    expect(blipPlace(blips[2]).top).toBeCloseTo(73, 6);
  });

  it('turns the dial with the sub: after a left turn the piece ahead sits on the right', () => {
    const [ahead] = sonarBlips(sub(0, 0, Math.PI / 2), PIECES, [], RANGE);
    expect(ahead.angle).toBeCloseTo(Math.PI / 2, 6);
    const [back] = sonarBlips(sub(0, 0, Math.PI), PIECES, [], RANGE);
    expect(Math.abs(back.angle)).toBeCloseTo(Math.PI, 6);
  });

  it('measures from the sub, not the tank, and clamps a far piece to the edge', () => {
    const blips = sonarBlips(sub(10, -30), PIECES, [], RANGE);
    expect(blips[0].distance).toBeCloseTo(10, 6);
    expect(blips[0].angle).toBeCloseTo(-Math.PI / 2, 6);
    expect(blips[3].radius).toBe(1);
    expect(blips[3].distance).toBeGreaterThan(60);
  });

  it('ignores height and flags the found pieces', () => {
    const blips = sonarBlips({ position: { x: 0, y: 20, z: 0 }, yaw: 0 }, PIECES, [2, 5], RANGE);
    expect(blips[0].distance).toBe(30);
    expect(blips.map((blip) => blip.found)).toEqual([false, true, false, false, true]);
  });

  it('pings the nearest missing piece, none once all are found', () => {
    const blips = sonarBlips(sub(0, 0), PIECES, [], RANGE);
    expect(nearestMissing(blips)).toBe(5);
    expect(nearestMissing(sonarBlips(sub(0, 0), PIECES, [5], RANGE))).toBe(1);
    expect(nearestMissing(sonarBlips(sub(0, 0), PIECES, [1, 2, 3, 4, 5], RANGE))).toBeNull();
  });
});
