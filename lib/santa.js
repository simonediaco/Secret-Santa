'use strict';

// Domain logic: preferences, draw, gift progress, activity log.
// SQL lives in repo.js; every action that changes something leaves an event (never who gives to whom).
const config = require('./config');
const { tx } = require('./db');
const repo = require('./repo');
const { drawAssignments, isFeasible } = require('./draw');
const { INTERESTS, nameOk, tidy } = require('./group');

const iso = () => new Date().toISOString();
const HOUR = 36e5;

// what the group file said, with the standard values where it said nothing
const settingsOf = (ed) => ({ nome: '', targa: '', abbigliamento: '', interessi: INTERESTS, ...ed.settings });

// attesa → (Simo preme il bottone) → estratta → (12 ore dopo lo scambio) → concluso
function phase(ed, t = new Date()) {
  if (!ed.drawn_at) return 'attesa';
  return t.getTime() >= new Date(ed.exchange_at).getTime() + 12 * HOUR ? 'concluso' : 'estratta';
}

// enough to be useful to the giver: two interests, or an idea in their own words
const hintsOk = (h) => h.interessi.length >= 2 || h.mi_piace.length >= 3;

function service(pool) {
  const log = (q, type, f = {}) => repo.events.log(q, { type, at: iso(), ...f });
  const setPart = (q, ed, memberId, fields) => repo.participations.update(q, ed.id, memberId, fields, iso());

  /* ---------- reading ---------- */
  const edition = () => repo.editions.current(pool);
  const members = () => repo.members.list(pool);
  const member = (id) => repo.members.byId(pool, id);
  const byName = (name) => repo.members.byName(pool, name);
  const participation = (ed, memberId) => repo.participations.get(pool, ed.id, memberId);
  const exclusions = (ed) => repo.exclusions.list(pool, ed.id);
  const assignments = (ed) => repo.assignments.list(pool, ed.id);
  const activity = (limit) => repo.events.recent(pool, limit);

  async function feasible(ed) {
    return isFeasible((await members()).map((m) => m.id), await exclusions(ed), { noReciprocal: ed.no_reciprocal });
  }

  async function assignmentFor(ed, memberId) {
    const a = await repo.assignments.of(pool, ed.id, memberId);
    if (!a) return null;
    const [recipient, p] = await Promise.all([member(a.recipient_id), participation(ed, a.recipient_id)]);
    return { recipient, hints: p.hints };
  }

  async function stats(ed) {
    const parts = new Map((await repo.participations.list(pool, ed.id)).map((p) => [p.member_id, p]));
    const rows = (await members()).map((m) => ({ member: m, part: parts.get(m.id) }));
    const count = (k) => rows.filter((r) => r.part[k]).length;
    return { rows, total: rows.length, ready: count('hints'), seen: count('assignment_seen_at'), bought: count('gift_bought'), wrapped: count('gift_wrapped') };
  }

  /* ---------- accounts ---------- */
  async function loggedIn(m) {
    await repo.members.touchLogin(pool, m.id, iso());
    await log(pool, 'accesso', { actorId: m.id, data: { nome: m.name } });
  }
  const loginFailed = (m) => log(pool, 'accesso_fallito', { subjectId: m?.id, data: { nome: m?.name } });

  // the person chooses their own: from now on nobody can read it, admin included
  async function changePassword(m, hash) {
    const updated = await repo.members.setPassword(pool, m.id, hash, null);
    await log(pool, 'password_cambiata', { actorId: m.id, data: { nome: m.name } });
    return updated;
  }
  // the admin generates a new one, readable until the person changes it
  async function resetPassword(m, password, hash, actorId) {
    const updated = await repo.members.setPassword(pool, m.id, hash, password);
    await log(pool, 'password_generata', { actorId, subjectId: m.id, data: { nome: m.name } });
    return updated;
  }

  /* ---------- participant actions ---------- */
  async function saveHints(ed, m, hints) {
    await setPart(pool, ed, m.id, { hints });
    await log(pool, 'preferenze', { editionId: ed.id, actorId: m.id, data: { nome: m.name } });
  }

  async function markSeen(ed, m) {
    const p = await participation(ed, m.id);
    if (p.assignment_seen_at) return;
    await setPart(pool, ed, m.id, { assignment_seen_at: iso() });
    await log(pool, 'estrazione_vista', { editionId: ed.id, actorId: m.id, data: { nome: m.name } });
  }

  async function giftProgress(ed, m, { bought, wrapped }) {
    const p = await participation(ed, m.id);
    if (p.gift_bought === bought && p.gift_wrapped === wrapped) return;
    await setPart(pool, ed, m.id, { gift_bought: bought, gift_wrapped: wrapped });
    await log(pool, 'regalo', { editionId: ed.id, actorId: m.id, data: { nome: m.name, comprato: bought, impacchettato: wrapped } });
  }

  /* ---------- draw (admin) ---------- */
  // the edition row is locked: a double tap on the button still produces a single draw
  const runDraw = (actorId) => tx(pool, async (q) => {
    const ed = await repo.editions.lockCurrent(q);
    if (ed.drawn_at) return { ok: true, already: true };
    const ids = (await repo.members.list(q)).map((m) => m.id);
    const result = drawAssignments(ids, await repo.exclusions.list(q, ed.id), { noReciprocal: ed.no_reciprocal });
    if (!result) return { ok: false, reason: 'Con queste coppie l’estrazione è impossibile: togline una.' };
    await repo.assignments.insertAll(q, ed.id, [...result]);
    await repo.editions.setDrawn(q, ed.id, iso());
    await log(q, 'estrazione', { editionId: ed.id, actorId, data: { partecipanti: result.size } });
    return { ok: true, count: result.size };
  });

  // back to before the draw; passwords and preferences stay
  const cancelDraw = (actorId) => tx(pool, async (q) => {
    const ed = await repo.editions.lockCurrent(q);
    if (!ed.drawn_at) return;
    await repo.assignments.clear(q, ed.id);
    await repo.participations.resetAfterDraw(q, ed.id, iso());
    await repo.editions.setDrawn(q, ed.id, null);
    await log(q, 'estrazione_annullata', { editionId: ed.id, actorId });
  });

  /* ---------- people (admin, only before the draw) ---------- */
  const DRAWN = 'L’estrazione è già fatta: per cambiare le persone prima annullala.';

  const addMember = (rawName, password, hash, actorId) => tx(pool, async (q) => {
    const ed = await repo.editions.lockCurrent(q);
    const name = tidy(rawName);
    if (ed.drawn_at) return { ok: false, reason: DRAWN };
    if (!nameOk(name)) return { ok: false, reason: 'Nome non valido: servono da 2 a 24 lettere.' };
    if (await repo.members.byName(q, name)) return { ok: false, reason: `${name} c’è già. Se sono due persone, aggiungi l’iniziale del cognome.` };
    const m = await repo.members.add(q, { name, hash, password }, ed.id);
    await log(q, 'persona_aggiunta', { editionId: ed.id, actorId, subjectId: m.id, data: { nome: name } });
    return { ok: true };
  });

  const removeMember = (id, actorId) => tx(pool, async (q) => {
    const ed = await repo.editions.lockCurrent(q);
    const m = await repo.members.byId(q, id);
    if (ed.drawn_at) return { ok: false, reason: DRAWN };
    if (!m || m.is_admin) return { ok: false, reason: 'Questa persona non si può togliere.' };
    await repo.members.remove(q, id);
    await log(q, 'persona_tolta', { editionId: ed.id, actorId, data: { nome: m.name } });
    return { ok: true };
  });

  const setExclusion = (a, b, on, actorId) => tx(pool, async (q) => {
    const ed = await repo.editions.lockCurrent(q);
    if (ed.drawn_at) return { ok: false, reason: 'L’estrazione è già fatta: per cambiare le coppie prima annullala.' };
    const [ma, mb] = [await repo.members.byId(q, a), await repo.members.byId(q, b)];
    if (!ma || !mb || a === b) return { ok: false, reason: 'Scegli due persone diverse.' };
    await (on ? repo.exclusions.add(q, ed.id, a, b) : repo.exclusions.remove(q, ed.id, a, b));
    await log(q, on ? 'coppia_aggiunta' : 'coppia_tolta', { editionId: ed.id, actorId, data: { coppia: [ma.name, mb.name] } });
    return { ok: true };
  });

  return {
    edition, members, member, byName, participation, exclusions, assignments, activity, feasible, assignmentFor, stats,
    loggedIn, loginFailed, changePassword, resetPassword, saveHints, markSeen, giftProgress, runDraw, cancelDraw, setExclusion, addMember, removeMember,
  };
}

// short text of someone's preferences
const hintsText = (h) => (h ? [...h.interessi, h.mi_piace].filter(Boolean).join(' · ') : '');

// "venerdì 25 dicembre alle ore 10:00" (Europe/Rome)
const fmt = (opts) => new Intl.DateTimeFormat('it-IT', { timeZone: config.TZ, ...opts });
const fmtDay = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const fmtTime = fmt({ hour: '2-digit', minute: '2-digit' });
const day = (d) => fmtDay.format(new Date(d));
const when = (d) => `${fmtDay.format(new Date(d))} alle ore ${fmtTime.format(new Date(d))}`;

module.exports = { service, phase, settingsOf, hintsOk, hintsText, when, day };
