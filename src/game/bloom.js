// Zone bloom progress (main spec 4.7, demo design section 6). Pure. A zone's progress runs
// from 0 to 1 over durationSec once it starts; bloomAmount eases it for the scene.

import { smoothstep } from './math.js';

export function createBloom(zoneIds) {
  return { progress: Object.fromEntries(zoneIds.map((id) => [id, 0])), growing: [] };
}

export function startBloom(bloom, zoneId) {
  if (!(zoneId in bloom.progress) || bloom.progress[zoneId] >= 1 || bloom.growing.includes(zoneId)) return bloom;
  return { ...bloom, growing: [...bloom.growing, zoneId] };
}

export function stepBloom(bloom, dt, durationSec) {
  if (bloom.growing.length === 0) return bloom;
  const progress = { ...bloom.progress };
  for (const id of bloom.growing) progress[id] = Math.min(1, progress[id] + dt / durationSec);
  return { progress, growing: bloom.growing.filter((id) => progress[id] < 1) };
}

export function bloomAmount(bloom, zoneId) {
  return smoothstep(bloom.progress[zoneId] ?? 0);
}
