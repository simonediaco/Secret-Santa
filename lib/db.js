'use strict';

// PostgreSQL: connection pool, transactions, migrations, first-start seed.
const fs = require('node:fs');
const path = require('node:path');
const pg = require('pg');
const config = require('./config');
const repo = require('./repo');
const { easyPassword, hashPassword } = require('./auth');
const { readGroup } = require('./group');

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

// first start (empty database): everything comes from the group file, each person gets a generated password
async function seed(pool, load = () => readGroup(config.GROUP_FILE)) {
  const { rows: [{ n }] } = await pool.query('SELECT count(*) AS n FROM editions');
  if (n > 0) return false;

  const g = load();
  const people = [];
  for (const name of g.people) {
    const password = easyPassword();
    people.push({ name, password, hash: await hashPassword(password) });
  }
  await tx(pool, async (q) => {
    const { rows: [ed] } = await q.query(
      "INSERT INTO editions (year, exchange_at, budget_max, settings) VALUES ($1, $2::timestamp AT TIME ZONE 'Europe/Rome', $3, $4) RETURNING id, exchange_at",
      [g.year, g.exchange, g.budget, g.settings]);
    if (new Date(ed.exchange_at) < new Date()) throw new Error(`il file del gruppo va corretto:\n- "scambio": ${g.exchange} è già passato`);
    const ids = new Map();
    for (const p of people) ids.set(p.name, (await repo.members.add(q, { ...p, isAdmin: p.name === g.admin }, ed.id)).id);
    for (const [a, b] of g.couples) await repo.exclusions.add(q, ed.id, ids.get(a), ids.get(b));
    await repo.events.log(q, { type: 'gruppo_creato', at: new Date().toISOString(), editionId: ed.id, data: { persone: people.length } });
  });
  console.log(`gruppo "${g.settings.nome}" creato: ${g.people.join(', ')}`);
  console.log(`primo accesso: nome ${g.admin}, password ${people.find((p) => p.name === g.admin).password} (cambiala appena entri)`);
  return true;
}

module.exports = { createPool, waitFor, tx, migrate, seed };
