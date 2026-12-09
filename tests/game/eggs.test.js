import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { checkEggs } from '../../src/game/eggs.js';

const eggs = [
  { id: 1, zone: 3, position: { x: 0, y: 2, z: 0 } },
  { id: 2, zone: 5, position: { x: 10, y: 2, z: 0 } },
];
const trigger = { radius: 2 };

describe('checkEggs', () => {
  it('finds the egg the sub comes within the trigger radius of', () => {
    expect(checkEggs([], eggs, { x: 0, y: 2, z: 1.9 }, trigger)).toBe(1);
    expect(checkEggs([], eggs, { x: 10, y: 3.5, z: 0 }, trigger)).toBe(2);
  });

  it('finds nothing farther away', () => {
    expect(checkEggs([], eggs, { x: 0, y: 2, z: 2.1 }, trigger)).toBeNull();
    expect(checkEggs([], eggs, { x: 5, y: 2, z: 0 }, trigger)).toBeNull();
  });

  it('never finds an egg twice', () => {
    expect(checkEggs([1], eggs, { x: 0, y: 2, z: 0 }, trigger)).toBeNull();
  });

  it('reads the two eggs and the radius from config', () => {
    for (const egg of config.eggs) expect(checkEggs([], config.eggs, egg.position, config.eggTrigger)).toBe(egg.id);
  });
});
