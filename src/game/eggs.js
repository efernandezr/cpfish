// Golden Eggs (Plan 2b): bonus pickups hidden in odd spots. Pure: no Three.js, no DOM.
// An egg counts the moment the sub comes within trigger.radius of it, once per run.

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// found: the egg ids already found this run. Returns the id of the first egg not yet found within
// reach, or null.
export function checkEggs(found, eggs, subPosition, trigger) {
  const egg = eggs.find((candidate) => !found.includes(candidate.id) && distance(subPosition, candidate.position) <= trigger.radius);
  return egg ? egg.id : null;
}
