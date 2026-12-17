'use strict';

const { page } = require('./layout');
const { esc, plain, t, applies } = require('../lib/content');
const { when, hintsText } = require('../lib/santa');
const { form } = require('./pages');

const PHASE = { attesa: 'Da estrarre', estratta: 'Estrazione fatta', concluso: 'Concluso' };
const wa = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
const dot = (v, label) => `<span class="dot ${v ? 'dot--on' : ''}">${esc(label)}</span>`;

// ---------- the button ----------
function drawCard(c) {
  const { ed, stats } = c;
  if (ed.drawn_at) {
    return `<section class="card">
      <div class="card__head"><h2 class="card__title">Il Secret Santa</h2><span class="pill">${esc(PHASE[c.phase])}</span></div>
      <p>Estrazione fatta ${esc(when(ed.drawn_at))}.</p>
      <dl class="facts facts--grid">
        <div><dt>Hanno scoperto</dt><dd class="big">${stats.seen}<small>/${stats.total}</small></dd></div>
        <div><dt>Regali comprati</dt><dd class="big">${stats.bought}<small>/${stats.total}</small></dd></div>
      </dl>
      ${form(c, '/admin/annulla', '<button class="btn btn--small btn--danger" type="submit" data-confirm="Annullare l’estrazione? Gli abbinamenti si cancellano e chi ha già visto il suo nome ne avrà un altro. Password e preferenze restano.">Annulla e rifai</button>', 'add')}
    </section>`;
  }
  const missing = stats.rows.filter((r) => !r.part.hints).map((r) => r.member.name);
  const confirmText = missing.length
    ? `Mancano ancora le preferenze di: ${missing.join(', ')}. Fare comunque il Secret Santa adesso?`
    : 'Fare il Secret Santa adesso? Tutti potranno scoprire a chi fanno il regalo.';
  return `<section class="card">
    <div class="card__head"><h2 class="card__title">Il Secret Santa</h2><span class="pill">${esc(PHASE[c.phase])}</span></div>
    <p>Preferenze pronte: <b>${stats.ready} su ${stats.total}</b>.${missing.length ? ` Mancano ${esc(missing.join(', '))}.` : ' Ci siete tutti!'}</p>
    ${c.feasible
    ? form(c, '/admin/estrai', `<button class="btn btn--primary btn--xl" type="submit" data-confirm="${esc(confirmText)}">Fai il Secret Santa</button>`)
    : '<p class="warn">Con queste coppie l’estrazione è impossibile: togline una.</p>'}
    <p class="muted">Quando lo premi, chi ha la pagina aperta può scoprire subito il suo nome.</p>
  </section>`;
}

// ---------- people ----------
function memberRow(c, { member: m, part: p }) {
  const h = p.hints;
  const pw = m.initial_password;
  const invite = pw && plain(t('wa.person'), { ...c.vars, nome: m.name, password: pw });
  return `<li class="fam">
    <div class="fam__top">
      <b class="fam__name">${esc(m.name)}${m.id === c.m.id ? ' <small>(tu)</small>' : ''}</b>
      <span class="fam__pw">${pw ? `<small>password</small> <code>${esc(pw)}</code>` : '<small>password personale</small>'}</span>
    </div>
    <div class="fam__dots">
      ${dot(m.last_login_at, 'primo accesso')}${dot(h, 'preferenze')}
      ${c.ed.drawn_at ? dot(p.assignment_seen_at, 'ha scoperto') + dot(p.gift_bought, 'comprato') + dot(p.gift_wrapped, 'impacchettato') : ''}
    </div>
    ${h ? `<p class="fam__hints">${esc(hintsText(h))}${h.per_favore_no ? `<br><b>No:</b> ${esc(h.per_favore_no)}` : ''}</p>` : ''}
    <div class="fam__actions">
      ${invite ? `<a class="btn btn--small btn--wa" href="${esc(wa(invite))}" target="_blank" rel="noopener">Manda nome e password</a>` : ''}
      ${form(c, `/admin/password/${m.id}`, `<button class="btn btn--small btn--ghost" type="submit" data-confirm="Creare una password nuova per ${esc(m.name)}? Quella attuale smette di funzionare.">Nuova password</button>`)}
      ${c.ed.drawn_at || m.is_admin ? '' : form(c, `/admin/persone/togli/${m.id}`, `<button class="btn btn--link btn--small" type="submit" data-confirm="Togliere ${esc(m.name)}? Si cancellano anche le sue preferenze e la sua coppia.">Togli</button>`)}
    </div>
  </li>`;
}

// ---------- sealed envelope ----------
function assignmentsCard(c) {
  if (!c.ed.drawn_at) return '';
  const names = new Map(c.stats.rows.map((r) => [r.member.id, r.member.name]));
  const body = c.assignments
    ? `<ol class="pairs">${c.assignments.map((a) => `<li><b>${esc(names.get(a.giver_id))}</b> <span aria-label="fa il regalo a">→</span> ${esc(names.get(a.recipient_id))}</li>`).join('')}</ol>
       <a class="btn btn--small btn--ghost" href="/admin">Chiudi la busta</a>`
    : `<p class="muted">È in busta chiusa anche per te, così la sorpresa resta. Aprila solo per un’emergenza.</p>
       <a class="btn btn--small btn--danger" href="/admin?abbinamenti=1" data-confirm="Vuoi davvero vedere tutto? Scoprirai anche chi fa il regalo a te.">Apri la busta</a>`;
  return `<section class="card"><h2 class="card__title">Chi regala a chi</h2>${body}</section>`;
}

function couplesCard(c) {
  const drawn = !!c.ed.drawn_at;
  const names = new Map(c.stats.rows.map((r) => [r.member.id, r.member.name]));
  const list = c.exclusions.map(([a, b]) => `<li><b>${esc(names.get(a))} ✕ ${esc(names.get(b))}</b>
      ${drawn ? '' : form(c, '/admin/coppie/togli', `<input type="hidden" name="a" value="${a}"><input type="hidden" name="b" value="${b}"><button class="btn btn--link btn--small" type="submit">togli</button>`, 'inline')}</li>`).join('');
  const opts = c.stats.rows.map((r) => `<option value="${r.member.id}">${esc(r.member.name)}</option>`).join('');
  return `<section class="card">
    <h2 class="card__title">Coppie</h2>
    <p class="muted">Non si pescano tra loro, in nessuno dei due sensi.${drawn ? ' Per cambiarle, prima annulla l’estrazione.' : ''}</p>
    <ul class="excl">${list || '<li class="muted">Nessuna coppia.</li>'}</ul>
    ${drawn ? '' : form(c, '/admin/coppie', `<div class="row"><select name="a" aria-label="Prima persona" required>${opts}</select><span>✕</span><select name="b" aria-label="Seconda persona" required>${opts}</select></div><button class="btn btn--ghost btn--small" type="submit">Aggiungi coppia</button>`, 'add')}
  </section>`;
}

function messagesCard(c) {
  const msgs = [['Le regole (prima dell’estrazione)', 'wa.group_rules'], ['Estrazione fatta', 'wa.group_draw']].map(([title, key]) => {
    const text = plain(t(key).split('\n').filter((l) => applies(l, c.vars)).join('\n'), c.vars);
    return `<div class="msg"><h3>${esc(title)}</h3><textarea readonly rows="5" aria-label="${esc(title)}">${esc(text)}</textarea>
      <div class="msg__actions"><a class="btn btn--small btn--wa" href="${esc(wa(text))}" target="_blank" rel="noopener">Manda su WhatsApp</a>
      <button class="btn btn--small btn--ghost" type="button" data-copy="${esc(text)}">Copia</button></div></div>`;
  }).join('');
  return `<section class="card"><h2 class="card__title">Messaggi per il gruppo</h2>${msgs}</section>`;
}

// ---------- activity log ----------
const logTime = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const EVENT = {
  gruppo_creato: (d) => `Gruppo creato: ${d.persone} persone`,
  accesso: (d) => `Accesso: ${d.nome}`,
  accesso_fallito: (d) => (d.nome ? `Password sbagliata: ${d.nome}` : 'Accesso con un nome che non esiste'),
  password_cambiata: (d) => `Password personale scelta: ${d.nome}`,
  password_generata: (d) => `Password nuova creata per ${d.nome}`,
  preferenze: (d) => `Preferenze salvate: ${d.nome}`,
  estrazione: (d) => `Secret Santa fatto, ${d.partecipanti} persone`,
  estrazione_annullata: () => 'Estrazione annullata',
  estrazione_vista: (d) => `Ha scoperto a chi fa il regalo: ${d.nome}`,
  regalo: (d) => `Regalo di ${d.nome}: ${d.comprato ? 'comprato ✓' : 'da comprare'}, ${d.impacchettato ? 'impacchettato ✓' : 'da impacchettare'}`,
  persona_aggiunta: (d) => `Persona aggiunta: ${d.nome}`,
  persona_tolta: (d) => `Persona tolta: ${d.nome}`,
  coppia_aggiunta: (d) => `Coppia aggiunta: ${d.coppia.join(' ✕ ')}`,
  coppia_tolta: (d) => `Coppia tolta: ${d.coppia.join(' ✕ ')}`,
};
const WARN = new Set(['accesso_fallito', 'estrazione_annullata']);

function activityCard(c) {
  const items = c.activity.map((e) => `<li class="${WARN.has(e.type) ? 'log--warn' : ''}"><time datetime="${esc(new Date(e.at).toISOString())}">${esc(logTime.format(new Date(e.at)))}</time> <span>${esc((EVENT[e.type] || (() => e.type))(e.data || {}))}</span></li>`);
  const rest = items.slice(12).join('');
  return `<section class="card">
    <h2 class="card__title">Attività</h2>
    <p class="muted">Dalla più recente. Gli abbinamenti non compaiono mai.</p>
    <ol class="log">${items.slice(0, 12).join('')}</ol>
    ${rest ? `<details class="log__more"><summary>Mostra le precedenti</summary><ol class="log">${rest}</ol></details>` : ''}
  </section>`;
}

function adminPage(c) {
  return page({
    title: 'Pannello organizzatore',
    importmap: c.importmap,
    vars: c.vars,
    bodyClass: 'is-admin',
    body: `<header class="hero hero--compact"><p class="eyebrow">Pannello organizzatore</p><h1 class="title">Ciao <em>${esc(c.m.name)}</em></h1></header>
    ${c.error ? `<p class="flash flash--err" role="alert">${esc(c.error)}</p>` : c.message ? `<p class="flash" role="status">${esc(c.message)}</p>` : ''}
    ${drawCard(c)}
    <section class="card">
      <h2 class="card__title">Le persone</h2>
      <p class="muted">La password si legge finché è quella creata dal sito. Quando una persona ne sceglie una sua non si legge più: se la dimentica, gliene crei una nuova.</p>
      <ul class="fams">${c.stats.rows.map((r) => memberRow(c, r)).join('')}</ul>
      ${c.ed.drawn_at ? '<p class="muted">Per aggiungere o togliere persone, prima annulla l’estrazione.</p>' : form(c, '/admin/persone', '<label class="field"><span>Aggiungi una persona</span><input name="nome" maxlength="24" required autocomplete="off" autocapitalize="words" placeholder="Nome"></label><button class="btn btn--small btn--ghost" type="submit">Aggiungi</button>', 'add')}
    </section>
    ${couplesCard(c)}
    ${messagesCard(c)}
    ${assignmentsCard(c)}
    ${activityCard(c)}
    <div class="actions"><a class="btn btn--ghost" href="/">Torna al sito</a></div>`,
  });
}

module.exports = { adminPage };
