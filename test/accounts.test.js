'use strict';

// Pure functions always run. Database tests need postgres (DATABASE_URL, e.g. `docker compose up -d db`):
// each run works in a throwaway schema, dropped at the end.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { service, hintsOk, phase } = require('../lib/santa');
const auth = require('../lib/auth');
const dbm = require('../lib/db');
const { parseGroup, INTERESTS } = require('../lib/group');
const example = require('../gruppi/esempio.json');

const RAW = {
  nome: 'Amici', scambio: '2099-12-25 10:00', budget_massimo: 15, admin: 'anna',
  persone: ['Anna', 'Bruno', ' Carla  B. ', 'Dario', 'Élise', 'Mike'], coppie: [['Anna', 'bruno'], ['Dario', 'Mike']],
};
const group = parseGroup(RAW);
const COUPLES = group.couples.map((c) => [...c].sort().join('+'));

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

test('group file: the example works, names are tidied, every mistake is explained', () => {
  assert.equal(parseGroup(example).admin, 'Anna');
  assert.deepEqual(group.people[2], 'Carla B.');
  assert.equal(group.admin, 'Anna');
  assert.deepEqual(group.couples[0], ['Anna', 'Bruno']);
  assert.deepEqual(group.settings, { nome: 'Amici', targa: '', abbigliamento: '', interessi: INTERESTS });
  const fails = (change, msg) => assert.throws(() => parseGroup({ ...RAW, ...change }), msg);
  fails({ nome: '' }, /"nome"/);
  fails({ targa: 'x'.repeat(31) }, /"targa"/);
  for (const scambio of ['25/12/2099', '2099-02-30 10:00', '2099-12-25', undefined]) fails({ scambio }, /"scambio"/);
  fails({ budget_massimo: '20' }, /"budget_massimo"/);
  fails({ persone: ['Anna', 'Bruno'], coppie: [] }, /almeno 3/);
  fails({ persone: ['Anna', 'ANNA', 'Bruno'], coppie: [] }, /doppi/);
  fails({ persone: ['Anna', '<b>', 'Bruno'], coppie: [] }, /non valido/);
  fails({ admin: 'Zoe' }, /"admin"/);
  fails({ coppie: [['Anna', 'Zoe']] }, /"coppie"/);
  fails({ coppie: [['Anna']] }, /"coppie"/);
  fails({ persone: ['Anna', 'Bruno', 'Carla'], coppie: [['Anna', 'Bruno']] }, /impossibile/);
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
  await dbm.seed(pool, () => group);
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
    assert.deepEqual(before.map((m) => m.name), group.people);
    assert.deepEqual(before.filter((m) => m.is_admin).map((m) => m.name), [group.admin]);
    const names = new Map(before.map((m) => [m.id, m.name]));
    const couples = (await santa.exclusions(await santa.edition())).map((c) => c.map((id) => names.get(id)).sort().join('+'));
    assert.deepEqual(couples.sort(), [...COUPLES].sort());
    assert.deepEqual(await dbm.migrate(pool), []);
    assert.equal(await dbm.seed(pool, () => group), false);
    assert.deepEqual(await santa.members(), before);
  });

  await t.test('generated password works and is readable; a personal one is not', async () => {
    const { santa, simo } = await fresh();
    const other = await santa.byName('BRUNO');
    assert.equal(await auth.checkPassword(other.initial_password, other.password_hash), true);

    const own = await santa.changePassword(other, await auth.hashPassword('solo mia'));
    assert.equal(own.initial_password, null);
    assert.notEqual(own.session_version, other.session_version, 'other sessions are closed');
    assert.equal(await auth.checkPassword(other.initial_password, own.password_hash), false);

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
      assert.equal(new Set(pairs.values()).size, group.people.length);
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
    assert.deepEqual(draws[0].data, { partecipanti: group.people.length });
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

  await t.test('date in Italian time, a past one is refused', async () => {
    const { santa } = await fresh();
    const ed = await santa.edition();
    assert.equal(ed.exchange_at, '2099-12-25T09:00:00.000Z');
    assert.equal(ed.budget_max, 15);
    const { pool } = await fresh();
    await pool.query('DELETE FROM editions');
    await pool.query('DELETE FROM members');
    await assert.rejects(dbm.seed(pool, () => ({ ...group, exchange: '2020-12-25 10:00' })), /già passato/);
    assert.equal((await pool.query('SELECT 1 FROM members')).rowCount, 0, 'nothing half-created');
  });

  await t.test('people: added and removed only before the draw', async () => {
    const { santa, simo } = await fresh();
    const add = (name) => santa.addMember(name, 'renna123', 'x', simo.id);
    assert.equal((await add('  Zoe ')).ok, true);
    assert.equal((await add('zoe')).ok, false, 'same name');
    assert.equal((await add('<b>')).ok, false);
    assert.equal((await add(undefined)).ok, false);
    const zoe = await santa.byName('Zoe');
    assert.equal(zoe.is_admin, false);
    assert.equal(zoe.initial_password, 'renna123');
    assert.ok(await santa.participation(await santa.edition(), zoe.id));

    const bruno = await santa.byName('Bruno');
    assert.equal((await santa.removeMember(simo.id, simo.id)).ok, false, 'the admin stays');
    assert.equal((await santa.removeMember(bruno.id, simo.id)).ok, true);
    assert.equal((await santa.exclusions(await santa.edition())).length, COUPLES.length - 1, 'the couple goes too');

    assert.equal((await santa.runDraw(simo.id)).count, group.people.length);
    assert.equal((await add('Tardi')).ok, false);
    assert.equal((await santa.removeMember(zoe.id, simo.id)).ok, false);
    assert.equal((await santa.members()).length, group.people.length);
  });

  await t.test('couples change only before the draw', async () => {
    const { santa, simo } = await fresh();
    const other = await santa.byName('Dario');
    assert.equal((await santa.setExclusion(simo.id, simo.id, true, simo.id)).ok, false);
    assert.equal((await santa.setExclusion(simo.id, other.id, true, simo.id)).ok, true);
    assert.equal((await santa.runDraw(simo.id)).ok, true);
    assert.equal((await santa.setExclusion(simo.id, other.id, false, simo.id)).ok, false);
  });
});
