'use strict';

// The group file (gruppi/<name>.json): who takes part, couples, date, budget.
// Read once, when the database is empty. Mistakes stop the start with a message that says what to fix.
const fs = require('node:fs');
const { isFeasible } = require('./draw');

const INTERESTS = ['Libri', 'Cucina', 'Casa', 'Sport', 'Tecnologia', 'Viaggi', 'Musica', 'Giardino', 'Benessere', 'Vino & co.', 'Dolci', 'Giochi'];
const MIN_PEOPLE = 3;

const tidy = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const key = (name) => tidy(name).toLowerCase();
// written on a bauble: 2–24 letters, digits, spaces, . ' -
const nameOk = (name) => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’-]{1,23}$/u.test(name);

// raw JSON object → clean group, or an Error listing every problem
function parseGroup(raw) {
  const bad = [];
  const need = (ok, msg) => { if (!ok) bad.push(msg); return ok; };
  const list = (v) => (Array.isArray(v) ? v : []);

  const nome = tidy(raw.nome);
  need(nome.length >= 2 && nome.length <= 20, '"nome": da 2 a 20 caratteri');

  const targa = tidy(raw.targa);
  need(targa.length <= 30, '"targa": al massimo 30 caratteri');

  const scambio = tidy(raw.scambio);
  const [, d, time] = scambio.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/) || [];
  const at = new Date(`${d}T${time}:00Z`);
  need(d && !Number.isNaN(+at) && at.toISOString().startsWith(d), '"scambio": data e ora italiane, es. "2026-12-25 10:00"');

  const budget = raw.budget_massimo;
  need(Number.isInteger(budget) && budget > 0, '"budget_massimo": un numero intero in euro, es. 20');

  const persone = list(raw.persone).map(tidy);
  need(persone.length >= MIN_PEOPLE, `"persone": servono almeno ${MIN_PEOPLE} nomi`);
  for (const p of persone) need(nameOk(p), `"persone": nome non valido "${p}" (da 2 a 24 lettere)`);
  const ids = new Map(persone.map((p, i) => [key(p), i]));
  need(ids.size === persone.length, '"persone": ci sono nomi doppi; distinguili, es. "Mike" e "Mike R."');

  const admin = persone[ids.get(key(raw.admin))];
  need(admin, '"admin": deve essere una delle persone');

  const coppie = list(raw.coppie).map((c) => list(c).map((n) => ids.get(key(n))));
  const couplesOk = need(coppie.every((c) => c.length === 2 && c[0] !== c[1] && c.every((i) => i !== undefined)),
    '"coppie": ogni coppia ha due nomi diversi presi da "persone"');
  if (couplesOk && persone.length >= MIN_PEOPLE) {
    need(isFeasible(persone.map((_, i) => i), coppie), '"coppie": con queste coppie l’estrazione è impossibile');
  }

  const interessi = raw.interessi === undefined ? INTERESTS : [...new Set(list(raw.interessi).map(tidy).filter(Boolean))];
  need(interessi.length >= 2, '"interessi": almeno due voci, oppure togli la riga per usare quelle standard');

  if (bad.length) throw new Error(`il file del gruppo va corretto:\n- ${bad.join('\n- ')}`);
  return {
    year: Number(d.slice(0, 4)),
    exchange: scambio,                                   // Italian time, converted by Postgres
    budget,
    admin,
    people: persone,
    couples: coppie.map((c) => c.map((i) => persone[i])),
    settings: { nome, targa, abbigliamento: tidy(raw.abbigliamento), interessi },
  };
}

function readGroup(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    throw new Error(`non riesco a leggere il file del gruppo (${file}): copia gruppi/esempio.json e imposta GRUPPO nel file .env`);
  }
  try {
    return parseGroup(JSON.parse(text));
  } catch (err) {
    if (err instanceof SyntaxError) throw new Error(`${file} non è un JSON valido (virgole e virgolette?): ${err.message}`);
    throw err;
  }
}

module.exports = { INTERESTS, parseGroup, readGroup, nameOk, tidy };
