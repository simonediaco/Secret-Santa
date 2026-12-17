'use strict';

const { page, badge } = require('./layout');
const { t, esc, rich, plain, applies } = require('../lib/content');
const { when, hintsText } = require('../lib/santa');
const { PW_MIN } = require('../lib/auth');

// ---------- small components ----------
const csrfField = (c) => `<input type="hidden" name="_csrf" value="${esc(c.csrf)}">`;
const form = (c, action, inner, cls = '') => `<form method="post" action="${action}" class="${cls}">${csrfField(c)}${inner}</form>`;

function globe(cfg, cls = '') {
  return `<div class="globe ${cls}" data-globe="${esc(JSON.stringify(cfg))}">
    <canvas class="globe__canvas" aria-label="Palla di neve con ${cfg.names.length} nomi"></canvas>
    <div class="globe__fallback">${cfg.names.map((n) => `<span>${esc(n)}</span>`).join('')}</div>
  </div>`;
}

function countdown(isoDate, label) {
  const ms = Math.max(0, new Date(isoDate) - Date.now());
  const cell = (v, l) => `<span class="count__cell"><b>${String(v).padStart(2, '0')}</b><small>${l}</small></span>`;
  return `<section class="card card--count">
    <p class="label">${esc(label)}</p>
    <div class="count" data-countdown="${esc(isoDate)}">${cell(Math.floor(ms / 864e5), 'giorni')}${cell(Math.floor(ms / 36e5) % 24, 'ore')}${cell(Math.floor(ms / 6e4) % 60, 'min')}${cell(Math.floor(ms / 1e3) % 60, 'sec')}</div>
    <p class="count__date">${esc(when(isoDate))}</p>
  </section>`;
}

const hero = (c, title, sub = '') => `<header class="hero">
    ${badge(c.vars, 'hero__badge')}
    <h1 class="title js-split">${title}</h1>
    ${sub ? `<p class="hero__sub">${sub}</p>` : ''}
  </header>`;
const heroCompact = (title, sub) => `<header class="hero hero--compact"><h1 class="title js-split">${title}</h1><p class="hero__sub">${sub}</p></header>`;

const rulesCard = (c) => `<section class="card">
    <h2 class="card__title">${esc(t('rules.title'))}</h2>
    <ol class="rules">${t('rules.items').filter(([, p]) => applies(p, c.vars)).map(([h, p], i) => `<li><b class="rule__n">${i + 1}</b><div><h3>${rich(h, c.vars)}</h3><p>${rich(p, c.vars)}</p></div></li>`).join('')}</ol>
  </section>`;

const pwField = (label, autocomplete, err = '') => `<label class="field${err ? ' has-err' : ''}"><span>${esc(label)}</span>
    <span class="pw"><input type="password" name="password" maxlength="64" required autocomplete="${autocomplete}" autocapitalize="none" autocorrect="off" spellcheck="false"${autocomplete === 'new-password' ? ` minlength="${PW_MIN}"` : ''}>
    <button type="button" class="pw__toggle" data-pw-toggle data-show="${esc(t('account.show'))}" data-hide="${esc(t('account.hide'))}" hidden>${esc(t('account.show'))}</button></span>
    ${err ? `<p class="field__err" role="alert">${rich(err)}</p>` : ''}</label>`;

// bottom of every personal page
const accountBar = (c) => `${c.m.is_admin ? '<a class="admin-link" href="/admin">Pannello organizzatore →</a>' : ''}
  <nav class="account">
    <span>${esc(plain(t('account.not_me'), c.vars))}</span>
    ${form(c, '/esci', `<button class="btn btn--link btn--small" type="submit">${esc(t('account.logout'))}</button>`, 'inline')}
    <span aria-hidden="true">·</span>
    <a class="link" href="/password">${esc(t('account.change_pw'))}</a>
  </nav>`;

// shown until the generated password has been replaced
const passwordNudge = (c) => (c.m.initial_password ? `<section class="card">
    <h2 class="card__title">${esc(t('password.nudge_title'))}</h2>
    <p>${rich(t('password.nudge'), c.vars)}</p>
    <a class="btn btn--small" href="/password">${esc(t('account.change_pw'))}</a>
  </section>` : '');

function hintsHtml(h) {
  return `${h.interessi.length ? `<div class="chips">${h.interessi.map((i) => `<span class="chip">${esc(i)}</span>`).join('')}</div>` : ''}
    ${h.mi_piace ? `<p class="quote">“${esc(h.mi_piace)}”</p>` : ''}
    ${h.per_favore_no ? `<p class="no"><b>${esc(t('home.avoid'))}</b> ${esc(h.per_favore_no)}</p>` : ''}`;
}

const mineCard = (c) => `<section class="card">
    <div class="card__head"><h2 class="card__title">${esc(t('home.mine_title'))}</h2><a class="link" href="/preferenze">${esc(t('home.edit'))}</a></div>
    <p>${esc(hintsText(c.part.hints))}${c.part.hints.per_favore_no ? `<br><span class="muted">${esc(t('home.avoid'))} ${esc(c.part.hints.per_favore_no)}</span>` : ''}</p>
  </section>`;

// ---------- pages ----------
function landingPage(c) {
  return page({
    importmap: c.importmap,
    vars: c.vars,
    bodyClass: 'is-public',
    body: `${hero(c, rich(t('landing.title'), c.vars), rich(t('landing.text'), c.vars))}
    ${globe({ names: c.names, plaque: c.plaque, mode: 'home' })}
    <div class="actions"><a class="btn btn--primary btn--xl" href="/accedi">${esc(t('landing.login'))}</a></div>
    ${rulesCard(c)}`,
  });
}

function loginPage(c, { name = '', error = '' } = {}) {
  return page({
    importmap: c.importmap,
    vars: c.vars,
    title: 'Entra · Secret Santa',
    body: `${heroCompact(rich(t('login.title'), c.vars), rich(t('login.text'), c.vars))}
    ${error ? `<p class="flash flash--err" role="alert">${rich(error, c.vars)}</p>` : ''}
    ${form(c, '/accedi', `<div class="card">
        <label class="field"><span>${esc(t('login.name_label'))}</span>
          <input name="nome" maxlength="24" required autocomplete="username" autocapitalize="words" autocorrect="off" spellcheck="false" value="${esc(name)}" placeholder="${esc(t('login.name_ph'))}"></label>
        ${pwField(t('login.pw_label'), 'current-password')}
      </div>
      <div class="actions"><button class="btn btn--primary btn--xl" type="submit">${esc(t('login.cta'))}</button></div>`, 'auth')}
    <p class="fineprint center">${rich(t('login.forgot'), c.vars)}</p>`,
  });
}

function passwordPage(c, { error = '' } = {}) {
  return page({
    importmap: c.importmap,
    vars: c.vars,
    title: 'Nuova password · Secret Santa',
    body: `${heroCompact(rich(t('password.title'), c.vars), rich(t('password.text'), c.vars))}
    ${form(c, '/password', `<input type="hidden" name="nome" autocomplete="username" value="${esc(c.m.name)}">
      <div class="card">${pwField(t('password.label'), 'new-password', error)}</div>
      <div class="actions"><button class="btn btn--primary btn--xl" type="submit">${esc(t('password.cta'))}</button>
        <a class="btn btn--link" href="/">Torna indietro</a></div>`, 'auth')}`,
  });
}

function hintsPage(c, { hints, error = '' }) {
  const h = hints || { interessi: [], mi_piace: '', per_favore_no: '' };
  const cats = c.categories.map((cat) => `<label class="tag"><input type="checkbox" name="interessi" value="${esc(cat)}" ${h.interessi.includes(cat) ? 'checked' : ''}><span>${esc(cat)}</span></label>`).join('');
  return page({
    importmap: c.importmap,
    vars: c.vars,
    title: 'Le tue preferenze · Secret Santa',
    body: `${heroCompact(rich(t('hints.title'), c.vars), rich(t('hints.text'), c.vars))}
    ${error ? `<p class="flash flash--err" role="alert">${esc(error)}</p>` : ''}
    ${form(c, '/preferenze', `<div class="card">
        <p class="hint-rule">${esc(t('hints.rule'))}</p>
        <div class="tags">${cats}</div>
        <label class="field"><span>${esc(t('hints.likes_label'))}</span>
          <textarea name="mi_piace" maxlength="200" rows="3" placeholder="${esc(t('hints.likes_ph'))}">${esc(h.mi_piace)}</textarea></label>
        <label class="field"><span>${esc(t('hints.avoid_label'))}</span>
          <input name="per_favore_no" maxlength="100" placeholder="${esc(t('hints.avoid_ph'))}" value="${esc(h.per_favore_no)}"></label>
      </div>
      <div class="actions actions--sticky"><button class="btn btn--primary btn--xl" type="submit">${esc(t('hints.save'))}</button></div>`)}
    ${accountBar(c)}`,
  });
}

function waitPage(c) {
  return page({
    importmap: c.importmap,
    vars: c.vars,
    bodyClass: 'is-waiting',
    body: `${hero(c, rich(t('wait.title'), c.vars), rich(t(c.m.is_admin ? 'wait.text_admin' : 'wait.text'), c.vars))}
    ${globe({ names: c.names, plaque: c.plaque, me: c.m.name, mode: 'sealed' })}
    ${c.m.is_admin ? `<div class="actions"><a class="btn btn--primary btn--xl" href="/admin">${esc(t('wait.admin_cta'))}</a></div>` : ''}
    ${passwordNudge(c)}
    ${rulesCard(c)}
    ${mineCard(c)}
    ${accountBar(c)}`,
  });
}

function revealPage(c, { recipient }) {
  return page({
    importmap: c.importmap,
    vars: c.vars,
    bodyClass: 'is-reveal',
    body: `<header class="hero hero--compact reveal__head" data-reveal-intro>
      <h1 class="title js-split">${rich(t('reveal.title'), c.vars)}</h1>
      <p class="hero__sub">${rich(t('reveal.text'), c.vars)}</p>
    </header>
    ${globe({ names: c.names, plaque: c.plaque, mode: 'reveal', target: recipient.name }, 'globe--big')}
    <div class="reveal__result" data-reveal-result hidden>
      <p class="label">${esc(t('reveal.result'))}</p>
      <p class="reveal__name">${esc(recipient.name)}</p>
      <p class="hero__sub">${rich(t('reveal.after'), c.vars)}</p>
    </div>
    ${form(c, '/scopri', `<div class="actions actions--sticky">
        <button class="btn btn--primary btn--xl" type="submit" data-reveal-shake>${esc(t('reveal.cta'))}</button>
        <button class="btn btn--primary btn--xl" type="submit" data-reveal-next hidden>${esc(t('reveal.next'))}</button>
      </div>`, 'reveal__form')}`,
  });
}

function giftPage(c, { recipient, hints }) {
  const { name } = recipient;
  return page({
    importmap: c.importmap,
    vars: c.vars,
    body: `${hero(c, rich(t('home.title'), c.vars), rich(t('home.text'), c.vars))}
    <section class="card card--gift">
      <div class="secret" data-secret>
        <p class="label">${esc(t('reveal.result'))}</p>
        <p class="secret__name">${esc(name)}</p>
        <button type="button" class="secret__cover" data-secret-toggle>${esc(t('home.reveal_hidden'))}</button>
      </div>
      <div class="secret__more" data-secret-more>
        <h2 class="card__title">${rich(t('home.their_hints'), { nome: name })}</h2>
        ${hints ? hintsHtml(hints) : `<p>${rich(t('home.no_hints'), { nome: name })}</p>`}
        <button type="button" class="btn btn--link btn--small" data-secret-hide>${esc(t('home.hide'))}</button>
      </div>
    </section>
    <section class="card">
      <dl class="facts facts--grid">
        <div><dt>${esc(t('home.budget'))}</dt><dd class="big">${c.ed.budget_max} €</dd></div>
        <div><dt>${esc(t('home.when'))}</dt><dd>${esc(when(c.ed.exchange_at))}</dd></div>
        ${c.vars.abbigliamento ? `<div class="span2"><dt>${esc(t('home.dress'))}</dt><dd>${rich(c.vars.abbigliamento)}</dd></div>` : ''}
      </dl>
    </section>
    <section class="card">
      <h2 class="card__title">${esc(t('home.mission'))}</h2>
      ${form(c, '/regalo', `<div class="checks">
        <label class="check"><input type="checkbox" name="comprato" value="1" ${c.part.gift_bought ? 'checked' : ''} data-autosubmit><span>${esc(t('home.bought'))}</span></label>
        <label class="check"><input type="checkbox" name="impacchettato" value="1" ${c.part.gift_wrapped ? 'checked' : ''} data-autosubmit><span>${esc(t('home.wrapped'))}</span></label>
      </div><noscript><button class="btn btn--ghost" type="submit">Salva</button></noscript>`)}
    </section>
    ${new Date(c.ed.exchange_at) > Date.now() ? countdown(c.ed.exchange_at, t('home.countdown')) : ''}
    ${passwordNudge(c)}
    ${rulesCard(c)}
    ${mineCard(c)}
    ${accountBar(c)}`,
  });
}

function overPage(c) {
  return page({
    importmap: c.importmap,
    vars: c.vars,
    body: `${hero(c, rich(t('home.over_title'), c.vars), rich(t('home.over_text'), c.vars))}
    ${globe({ names: c.names, plaque: c.plaque, me: c.m.name, mode: 'home' })}
    ${accountBar(c)}`,
  });
}

function messagePage(c, title, text) {
  return page({
    importmap: c.importmap,
    vars: c.vars,
    body: `${hero(c, rich(title), rich(text))}<div class="actions"><a class="btn btn--ghost" href="/">Torna indietro</a></div>`,
  });
}

module.exports = { landingPage, loginPage, passwordPage, hintsPage, waitPage, revealPage, giftPage, overPage, messagePage, form };
