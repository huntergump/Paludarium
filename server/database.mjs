// The deployed pg pool needs a single checked-out connection per transaction.
// PGlite supplies the equivalent callback directly for development and tests.
async function transaction(db, work) {
  if (db.transaction) return db.transaction(work)
  const client = await db.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function initialize(db) {
  await transaction(db, async tx => {
    await tx.query("SELECT pg_advisory_xact_lock(hashtext('paludarium.schema'))")
    await tx.query('CREATE SCHEMA IF NOT EXISTS paludarium')
    await tx.query(`CREATE TABLE IF NOT EXISTS paludarium.users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      created_at timestamptz NOT NULL DEFAULT now()
    )`)
    await tx.query(`CREATE TABLE IF NOT EXISTS paludarium.user_identities (
      provider text NOT NULL,
      issuer text NOT NULL,
      subject text NOT NULL,
      user_id uuid NOT NULL REFERENCES paludarium.users(id),
      PRIMARY KEY (provider, issuer, subject),
      UNIQUE (user_id, provider, issuer)
    )`)
    await tx.query(`CREATE TABLE IF NOT EXISTS paludarium.habitats (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_hash text UNIQUE,
      user_id uuid UNIQUE REFERENCES paludarium.users(id),
      revision integer NOT NULL DEFAULT 1,
      state jsonb NOT NULL,
      saved_at timestamptz NOT NULL DEFAULT now(),
      CHECK (num_nonnulls(owner_hash, user_id) = 1)
    )`)
    // Upgrade the original guest-only table in place. The old service can
    // still read/write by cookie hash during a rolling deployment.
    const { rows } = await tx.query(`SELECT 1 FROM information_schema.columns
      WHERE table_schema='paludarium' AND table_name='habitats' AND column_name='user_id'`)
    if (!rows.length) {
      await tx.query(`ALTER TABLE paludarium.habitats
        DROP CONSTRAINT habitats_pkey,
        ADD COLUMN id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        ADD COLUMN user_id uuid UNIQUE REFERENCES paludarium.users(id),
        ALTER COLUMN owner_hash DROP NOT NULL,
        ADD UNIQUE (owner_hash),
        ADD CHECK (num_nonnulls(owner_hash, user_id) = 1)`)
    }
  })
}

export async function lookupUser(db, identity) {
  const { rows } = await db.query(`SELECT user_id FROM paludarium.user_identities
    WHERE provider=$1 AND issuer=$2 AND subject=$3`,
    [identity.provider, identity.issuer, identity.subject])
  return rows[0]?.user_id
}

// Provision on the first verified sign-in. Serialize concurrent first visits
// for the same external identity, including requests to different instances.
export function signIn(db, identity, guestHash) {
  return transaction(db, async tx => {
    const keys = [identity.provider, identity.issuer, identity.subject]
    await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [JSON.stringify(keys)])
    let userId = await lookupUser(tx, identity)
    if (!userId) {
      const { rows } = await tx.query('INSERT INTO paludarium.users DEFAULT VALUES RETURNING id')
      userId = rows[0].id
      await tx.query(`INSERT INTO paludarium.user_identities (provider, issuer, subject, user_id)
        VALUES ($1, $2, $3, $4)`, [...keys, userId])
    }
    if (!guestHash) return { userId, claimed: false }
    const { rows } = await tx.query(`UPDATE paludarium.habitats
      SET user_id=$1, owner_hash=NULL
      WHERE owner_hash=$2 AND NOT EXISTS (SELECT 1 FROM paludarium.habitats WHERE user_id=$1)
      RETURNING id`, [userId, guestHash])
    return { userId, claimed: rows.length > 0 }
  })
}

export async function load(db, owner) {
  const { rows } = await db.query(
    `SELECT state, revision, saved_at FROM paludarium.habitats WHERE ${owner.userId ? 'user_id' : 'owner_hash'} = $1`,
    [owner.userId ?? owner.guestHash],
  )
  const row = rows[0]
  if (!row) return { state: null, revision: 0, elapsed: 0 }
  const elapsed = Math.max(0, (Date.now() - new Date(row.saved_at).getTime()) / 1000)
  return { state: row.state, revision: row.revision, elapsed }
}

// A second tab with an old copy must never silently replace a newer save.
export async function save(db, owner, revision, state) {
  const column = owner.userId ? 'user_id' : 'owner_hash'
  const args = [owner.userId ?? owner.guestHash, JSON.stringify(state)]
  const { rows } = revision === 0
    ? await db.query(`INSERT INTO paludarium.habitats (${column}, state)
        VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING revision`, args)
    : await db.query(`UPDATE paludarium.habitats SET state = $2, revision = revision + 1, saved_at = now()
        WHERE ${column} = $1 AND revision = $3 RETURNING revision`, [...args, revision])
  return rows[0]
}
