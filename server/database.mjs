// Keep all names qualified so another app can use its own schema and search path.
export async function initialize(db) {
  await db.query('CREATE SCHEMA IF NOT EXISTS paludarium')
  await db.query(`CREATE TABLE IF NOT EXISTS paludarium.habitats (
    owner_hash text PRIMARY KEY,
    revision integer NOT NULL DEFAULT 1,
    state jsonb NOT NULL,
    saved_at timestamptz NOT NULL DEFAULT now()
  )`)
}

export async function load(db, owner) {
  const { rows } = await db.query(
    'SELECT state, revision, saved_at FROM paludarium.habitats WHERE owner_hash = $1',
    [owner],
  )
  const row = rows[0]
  if (!row) return { state: null, revision: 0, elapsed: 0 }
  const elapsed = Math.max(0, (Date.now() - new Date(row.saved_at).getTime()) / 1000)
  return { state: row.state, revision: row.revision, elapsed }
}

// A second tab with an old copy must never silently replace a newer save.
export async function save(db, owner, revision, state) {
  const args = [owner, JSON.stringify(state)]
  const { rows } = revision === 0
    ? await db.query(`INSERT INTO paludarium.habitats (owner_hash, state)
        VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING revision`, args)
    : await db.query(`UPDATE paludarium.habitats SET state = $2, revision = revision + 1, saved_at = now()
        WHERE owner_hash = $1 AND revision = $3 RETURNING revision`, [...args, revision])
  return rows[0]
}
