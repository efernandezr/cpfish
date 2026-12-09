// When players can dive (Plan 4 spec 4.5). settings: { opensAt, closesAt } as ISO timestamps or
// null. Returns 'before' until opensAt, 'after' from closesAt on, 'open' otherwise (and always
// without dates). Admins dive whatever this says. Pure.
export function windowState({ opensAt, closesAt }, now = new Date()) {
  const time = now.getTime();
  if (opensAt && time < Date.parse(opensAt)) return 'before';
  if (closesAt && time >= Date.parse(closesAt)) return 'after';
  return 'open';
}
