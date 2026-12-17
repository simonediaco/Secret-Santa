'use strict';

// Data access: every SQL statement of the app lives here (except the first-start seed in db.js).
// Each function takes `q` = the pool or a transaction client (both have .query).
const one = async (q, sql, params) => (await q.query(sql, params)).rows[0] ?? null;
const all = async (q, sql, params) => (await q.query(sql, params)).rows;

const members = {
  byId: (q, id) => one(q, 'SELECT * FROM members WHERE id = $1', [id]),
  byName: (q, name) => one(q, 'SELECT * FROM members WHERE lower(name) = lower($1)', [name]),
  list: (q) => all(q, 'SELECT * FROM members ORDER BY id'),
  // a new password always closes the open sessions; `initial` is the readable copy of a generated one (or null)
  setPassword: (q, id, hash, initial) => one(q,
    'UPDATE members SET password_hash = $2, initial_password = $3, session_version = session_version + 1 WHERE id = $1 RETURNING *',
    [id, hash, initial]),
  // a new person always takes part in the edition; `password` is the readable copy of the generated one
  async add(q, { name, hash, password, isAdmin = false }, edId) {
    const m = await one(q, 'INSERT INTO members (name, password_hash, initial_password, is_admin) VALUES ($1, $2, $3, $4) RETURNING *', [name, hash, password, isAdmin]);
    await q.query('INSERT INTO participations (edition_id, member_id) VALUES ($1, $2)', [edId, m.id]);
    return m;
  },
  // preferences and couples go with them (ON DELETE CASCADE)
  remove: (q, id) => q.query('DELETE FROM members WHERE id = $1', [id]),
  touchLogin: (q, id, at) => q.query('UPDATE members SET last_login_at = $2 WHERE id = $1', [id, at]),
};

const editions = {
  current: (q) => one(q, 'SELECT * FROM editions ORDER BY year DESC LIMIT 1'),
  // row lock: two draws at the same moment run one after the other
  lockCurrent: (q) => one(q, 'SELECT * FROM editions ORDER BY year DESC LIMIT 1 FOR UPDATE'),
  setDrawn: (q, id, at) => q.query('UPDATE editions SET drawn_at = $2 WHERE id = $1', [id, at]),
};

const PART_FIELDS = ['hints', 'assignment_seen_at', 'gift_bought', 'gift_wrapped'];

const participations = {
  get: (q, edId, memberId) => one(q, 'SELECT * FROM participations WHERE edition_id = $1 AND member_id = $2', [edId, memberId]),
  list: (q, edId) => all(q, 'SELECT * FROM participations WHERE edition_id = $1', [edId]),
  update(q, edId, memberId, fields, at) {
    const keys = Object.keys(fields);
    const bad = keys.find((k) => !PART_FIELDS.includes(k));
    if (bad) throw new Error(`campo non ammesso: ${bad}`);
    return q.query(
      `UPDATE participations SET ${keys.map((k, i) => `${k} = $${i + 4}`).join(', ')}, updated_at = $3 WHERE edition_id = $1 AND member_id = $2`,
      [edId, memberId, at, ...keys.map((k) => fields[k])]);
  },
  // the draw was cancelled: nobody has seen or bought anything any more
  resetAfterDraw: (q, edId, at) => q.query(
    'UPDATE participations SET assignment_seen_at = NULL, gift_bought = false, gift_wrapped = false, updated_at = $2 WHERE edition_id = $1',
    [edId, at]),
};

const exclusions = {
  list: async (q, edId) => (await all(q, 'SELECT a, b FROM exclusions WHERE edition_id = $1 ORDER BY a, b', [edId])).map((r) => [r.a, r.b]),
  add: (q, edId, a, b) => q.query('INSERT INTO exclusions (edition_id, a, b) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [edId, Math.min(a, b), Math.max(a, b)]),
  remove: (q, edId, a, b) => q.query('DELETE FROM exclusions WHERE edition_id = $1 AND a = $2 AND b = $3', [edId, Math.min(a, b), Math.max(a, b)]),
};

const assignments = {
  list: (q, edId) => all(q, 'SELECT * FROM assignments WHERE edition_id = $1 ORDER BY giver_id', [edId]),
  of: (q, edId, giverId) => one(q, 'SELECT * FROM assignments WHERE edition_id = $1 AND giver_id = $2', [edId, giverId]),
  insertAll: (q, edId, pairs) => q.query(
    'INSERT INTO assignments (edition_id, giver_id, recipient_id) SELECT $1, g, r FROM unnest($2::int[], $3::int[]) AS t(g, r)',
    [edId, pairs.map((p) => p[0]), pairs.map((p) => p[1])]),
  clear: (q, edId) => q.query('DELETE FROM assignments WHERE edition_id = $1', [edId]),
};

const events = {
  log: (q, { type, at, editionId = null, actorId = null, subjectId = null, data = {} }) => q.query(
    'INSERT INTO events (type, at, edition_id, actor_id, subject_id, data) VALUES ($1, $2, $3, $4, $5, $6)',
    [type, at, editionId, actorId, subjectId, data]),
  recent: (q, limit) => all(q, 'SELECT * FROM events ORDER BY at DESC, id DESC LIMIT $1', [limit]),
};

module.exports = { members, editions, participations, exclusions, assignments, events };
