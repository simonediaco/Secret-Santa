'use strict';

// Pure functions always run. Database tests need postgres (DATABASE_URL, e.g. `docker compose up -d db`):
// each run works in a throwaway schema, dropped at the end.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { service, hintsOk, phase } = require('../lib/santa');
const auth = require('../lib/auth');
const dbm = require('../lib/db');
const group = require('../data/gruppo.json');

const COUPLES = group.coppie.map((c) => [...c].sort().join('+'));

test('passwords: hash, check, unknown name, generated ones', async () => {
  const h = await auth.hashPassword('torrone482');
  assert.equal(await auth.checkPassword('torrone482', h), true);
  assert.equal(await auth.checkPassword('Torrone482', h), false);
  assert.equal(await auth.checkPassword('torrone482', undefined), false);
  assert.match(auth.easyPassword(), /^[a-z]+\d{3}$/);
});

test('preferences: two interests or an idea are enough, nothing is not', () => {
  const h = (interessi, mi_piace = '', per_favore_no = '') => hintsOk({ interessi, mi_piace, per_favore_no });
  assert.equal(h(['Libri', 'Cucina']), true);
  assert.equal(h([], 'Un giallo'), true);
  assert.equal(h(['Libri']), false);
  assert.equal(h([], '', 'Bagnoschiuma'), false);
});

test('phase: waiting → drawn → over twelve hours after the exchange', () => {
  const ed = { drawn_at: null, exchange_at: '2026-12-25T09:00:00Z' };
  assert.equal(phase(ed), 'attesa');
  ed.drawn_at = '2026-12-18T20:00:00Z';
  assert.equal(phase(ed, new Date('2026-12-25T15:00:00Z')), 'estratta');
  assert.equal(phase(ed, new Date('2026-12-25T21:00:00Z')), 'concluso');
});

const URL_ = process.env.DATABASE_URL;
const schema = `test_${crypto.randomBytes(4).toString('hex')}`;
let admin;   // pool used to create/drop the schemas
const pools = [];

async function fresh() {
  const name = `${schema}_${pools.length}`;
  await admin.query(`CREATE SCHEMA ${name}`);
  const pool = dbm.createPool(URL_, { options: `-c search_path=${name}`, max: 4 });
  pools.push([pool, name]);
  await dbm.migrate(pool);
  await dbm.seed(pool, group);
  const santa = service(pool);
  return { pool, santa, simo: await santa.byName(group.admin) };
}

test('database', { skip: !URL_ && 'DATABASE_URL non impostato' }, async (t) => {
  admin = dbm.createPool(URL_, { max: 1 });
  t.after(async () => {
    for (const [p, name] of pools) { await p.end(); await admin.query(`DROP SCHEMA ${name} CASCADE`); }
    await admin.end();
  });

  await t.test('first start: people, one admin, couples; a second start changes nothing', async () => {
    const { pool, santa } = await fresh();
    const before = await santa.members();
    assert.deepEqual(before.map((m) => m.name), group.persone);
    assert.deepEqual(before.filter((m) => m.is_admin).map((m) => m.name), [group.admin]);
    const names = new Map(before.map((m) => [m.id, m.name]));
    const couples = (await santa.exclusions(await santa.edition())).map((c) => c.map((id) => names.get(id)).sort().join('+'));
    assert.deepEqual(couples.sort(), [...COUPLES].sort());
    assert.deepEqual(await dbm.migrate(pool), []);
    assert.equal(await dbm.seed(pool, group), false);
    assert.deepEqual(await santa.members(), before);
  });

  await t.test('generated password works and is readable; a personal one is not', async () => {
    const { santa, simo } = await fresh();
    const fabi = await santa.byName('FABI');
    assert.equal(await auth.checkPassword(fabi.initial_password, fabi.password_hash), true);

    const own = await santa.changePassword(fabi, await auth.hashPassword('solo mia'));
    assert.equal(own.initial_password, null);
    assert.notEqual(own.session_version, fabi.session_version, 'other sessions are closed');
    assert.equal(await auth.checkPassword(fabi.initial_password, own.password_hash), false);

    const reset = await santa.resetPassword(own, 'renna123', await auth.hashPassword('renna123'), simo.id);
    assert.equal(reset.initial_password, 'renna123');
    const log = await santa.activity(10);
    assert.ok(!JSON.stringify(log).includes('renna123'), 'passwords never end up in the log');
  });

  await t.test('draw: 60 times, never yourself, never your partner, never a swap', async () => {
    const { santa, simo } = await fresh();
    const names = new Map((await santa.members()).map((m) => [m.id, m.name]));
    for (let i = 0; i < 60; i++) {
      assert.equal((await santa.runDraw(simo.id)).ok, true);
      const pairs = new Map((await santa.assignments(await santa.edition())).map((a) => [a.giver_id, a.recipient_id]));
      assert.equal(new Set(pairs.values()).size, group.persone.length);
      for (const [g, r] of pairs) {
        assert.notEqual(g, r);
        assert.ok(!COUPLES.includes([names.get(g), names.get(r)].sort().join('+')), 'a couple was drawn');
        assert.notEqual(pairs.get(r), g, 'two people swapping gifts');
      }
      await santa.cancelDraw(simo.id);
    }
  });

  await t.test('double tap on the button: a single draw; nobody is named in the log', async () => {
    const { pool, santa, simo } = await fresh();
    const results = await Promise.all([santa.runDraw(simo.id), santa.runDraw(simo.id)]);
    assert.equal(results.filter((r) => r.ok && !r.already).length, 1);
    const draws = (await santa.activity(20)).filter((e) => e.type === 'estrazione');
    assert.equal(draws.length, 1);
    assert.deepEqual(draws[0].data, { partecipanti: group.persone.length });
    // the database itself refuses a self-assignment
    await assert.rejects(pool.query('UPDATE assignments SET recipient_id = giver_id WHERE giver_id = $1', [simo.id]), { code: '23514' });
  });

  await t.test('cancel: back to before the draw, preferences and passwords stay', async () => {
    const { santa, simo } = await fresh();
    let ed = await santa.edition();
    const hints = { interessi: ['Libri', 'Dolci'], mi_piace: '', per_favore_no: '' };
    await santa.saveHints(ed, simo, hints);
    await santa.runDraw(simo.id);
    ed = await santa.edition();
    await santa.markSeen(ed, simo);
    await santa.giftProgress(ed, simo, { bought: true, wrapped: true });
    await santa.cancelDraw(simo.id);
    ed = await santa.edition();
    assert.equal(ed.drawn_at, null);
    assert.equal(await santa.assignmentFor(ed, simo.id), null);
    const p = await santa.participation(ed, simo.id);
    assert.deepEqual([p.assignment_seen_at, p.gift_bought, p.gift_wrapped], [null, false, false]);
    assert.deepEqual(p.hints, hints);
    assert.equal((await santa.member(simo.id)).initial_password, simo.initial_password);
  });

  await t.test('couples change only before the draw', async () => {
    const { santa, simo } = await fresh();
    const fabi = await santa.byName('Fabi');
    assert.equal((await santa.setExclusion(simo.id, simo.id, true, simo.id)).ok, false);
    assert.equal((await santa.setExclusion(simo.id, fabi.id, true, simo.id)).ok, true);
    assert.equal((await santa.runDraw(simo.id)).ok, true);
    assert.equal((await santa.setExclusion(simo.id, fabi.id, false, simo.id)).ok, false);
  });
});
