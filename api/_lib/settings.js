// The admin's settings (Plan 4 spec 4.5), key and value as text in the settings table: opens_at
// and closes_at (ISO timestamps, empty for none), max_team_members (a whole number). A key that is
// missing takes the config's value. db: the pool or a client.

export async function readSettings(db, config) {
  const { rows } = await db.query('select key, value from settings');
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const cap = Number(values.get('max_team_members'));
  return {
    opensAt: values.get('opens_at') || null,
    closesAt: values.get('closes_at') || null,
    maxTeamMembers: Number.isInteger(cap) && cap > 0 ? cap : config.teams.maxMembers,
  };
}
