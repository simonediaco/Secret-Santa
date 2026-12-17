'use strict';

// PostgreSQL: connection pool, transactions, migrations, first-start seed.
const fs = require('node:fs');
const path = require('node:path');
const pg = require('pg');
const config = require('./config');
const { easyPassword, hashPassword } = require('./auth');

// timestamptz → ISO string, the same format everywhere (views, countdowns, JSON)
pg.types.setTypeParser(pg.types.builtins.TIMESTAMPTZ, (v) => new Date(v).toISOString());
// bigint (ids of events, count(*)): small numbers here, JS numbers are fine
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));

function createPool(url = config.DATABASE_URL, extra = {}) {
  if (!url) throw new Error('DATABASE_URL mancante: vedi .env.example');
  const pool = new pg.Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30_000, ...extra });
  pool.on('error', (err) => console.error('postgres (connessione inattiva):', err.message));
  return pool;
}

// the database container may still be starting: retry for ~30 s
async function waitFor(pool, tries = 30) {
  for (let i = 1; ; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      if (i >= tries) throw err;
      if (i === 1) console.log('in attesa di postgres…');
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

// fn(client) runs inside BEGIN … COMMIT on one connection; any error → ROLLBACK
async function tx(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// applies migrations/NNN_name.sql not yet in schema_migrations, in order, in one transaction.
// The advisory lock makes two app instances starting together safe.
async function migrate(pool, dir = path.join(config.ROOT, 'migrations')) {
  const files = fs.readdirSync(dir).filter((f) => /^\d{3}_[\w-]+\.sql$/.test(f)).sort();
  return tx(pool, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(724300125)');
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await c.query('SELECT version FROM schema_migrations')).rows.map((r) => r.version));
    const applied = [];
    for (const f of files.filter((x) => !done.has(x))) {
      await c.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await c.query('INSERT INTO schema_migrations (version) VALUES ($1)', [f]);
      applied.push(f);
    }
    return applied;
  });
}

// first start: people, couples and date come from data/gruppo.json, each person with a generated password
async function seed(pool, group = JSON.parse(fs.readFileSync(config.GROUP_FILE, 'utf8'))) {
  const { rows: [{ n }] } = await pool.query('SELECT count(*) AS n FROM editions');
  if (n > 0) return false;
  if (!group.persone.includes(group.admin)) throw new Error('gruppo.json: l’admin deve essere una delle persone');

  const people = [];
  for (const name of group.persone) {
    const password = easyPassword();
    people.push({ name, password, hash: await hashPassword(password) });
  }
  await tx(pool, async (q) => {
    const insert = async (sql, params) => (await q.query(`${sql} RETURNING id`, params)).rows[0].id;
    const edId = await insert('INSERT INTO editions (year, exchange_at, budget_max) VALUES ($1, $2, $3)', [group.anno, group.scambio, group.budget_massimo]);
    const ids = new Map();
    for (const p of people) {
      const id = await insert('INSERT INTO members (name, password_hash, initial_password, is_admin) VALUES ($1, $2, $3, $4)',
        [p.name, p.hash, p.password, p.name === group.admin]);
      ids.set(p.name, id);
      await q.query('INSERT INTO participations (edition_id, member_id) VALUES ($1, $2)', [edId, id]);
    }
    for (const couple of group.coppie) {
      const [a, b] = couple.map((name) => ids.get(name)).sort((x, y) => x - y);
      if (!a || !b) throw new Error(`gruppo.json: coppia con un nome sconosciuto (${couple.join(', ')})`);
      await q.query('INSERT INTO exclusions (edition_id, a, b) VALUES ($1, $2, $3)', [edId, a, b]);
    }
    await q.query("INSERT INTO events (type, edition_id, data) VALUES ('gruppo_creato', $1, $2)", [edId, { persone: people.length }]);
  });
  console.log(`gruppo creato: ${group.persone.join(', ')}`);
  return true;
}

module.exports = { createPool, waitFor, tx, migrate, seed };
