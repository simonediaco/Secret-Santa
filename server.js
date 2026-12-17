'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');

const config = require('./lib/config');
const dbm = require('./lib/db');
const auth = require('./lib/auth');
const { service, phase, settingsOf, hintsOk, when, day } = require('./lib/santa');
const { t } = require('./lib/content');
const pages = require('./views/pages');
const { adminPage } = require('./views/admin');

const pool = dbm.createPool();
const santa = service(pool);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.TRUST_PROXY === 'false' ? false : Number(config.TRUST_PROXY) || config.TRUST_PROXY);

// ES modules: "three" and its addons from our own /vendor (no CDN)
const IMPORTMAP = JSON.stringify({ imports: { three: '/vendor/three/build/three.module.js', 'three/addons/': '/vendor/three/examples/jsm/' } });
const importmapHash = `'sha256-${crypto.createHash('sha256').update(IMPORTMAP).digest('base64')}'`;

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", importmapHash],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      upgradeInsecureRequests: config.HTTPS ? [] : null,
    },
  },
  strictTransportSecurity: config.HTTPS,
  // helmet's default (no-referrer) makes browsers send "Origin: null" with our own forms, and requireCsrf would refuse them
  referrerPolicy: { policy: 'same-origin' },
}));
app.use((req, res, next) => { res.set('X-Robots-Tag', 'noindex, nofollow'); next(); });   // family site: never indexed
app.use(compression());

/* ---------- static ---------- */
const vendor = (dir) => express.static(path.join(config.ROOT, 'node_modules', dir), { maxAge: '30d' });
app.use('/vendor/three/build', vendor('three/build'));
app.use('/vendor/three/examples/jsm', vendor('three/examples/jsm'));
app.use('/vendor/gsap', vendor('gsap'));
const fontDir = (pkg) => express.static(path.join(config.ROOT, 'node_modules', pkg, 'files'), { maxAge: '365d', immutable: true });
app.use('/fonts/bricolage', fontDir('@fontsource-variable/bricolage-grotesque'));
app.use('/fonts/instrument-serif', fontDir('@fontsource/instrument-serif'));
app.use(express.static(path.join(config.ROOT, 'public'), { maxAge: 0, index: false }));

app.get('/robots.txt', (req, res) => res.type('text').send('User-agent: *\nDisallow: /\n'));
// healthy = the app answers AND postgres answers
app.get('/healthz', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.type('text').send('ok');
  } catch {
    res.status(503).type('text').send('database non raggiungibile');
  }
});

app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(auth.sessionMiddleware(pool));
app.use((req, res, next) => (req.method === 'POST' ? auth.requireCsrf(req, res, next) : next()));
app.use(async (req, res, next) => { req.ed = await santa.edition(); next(); });

/* ---------- context ---------- */
async function ctx(req) {
  const { ed, member: m } = req;
  const [members, part] = await Promise.all([santa.members(), m && santa.participation(ed, m.id)]);
  const { nome, targa, abbigliamento, interessi } = settingsOf(ed);
  return {
    m,
    ed,
    part,
    phase: phase(ed),
    names: members.map((x) => x.name),
    plaque: (targa || `${nome || 'Secret Santa'} ✦ ${ed.year}`).toUpperCase(),
    categories: interessi,
    csrf: req.res.locals.csrf,
    importmap: IMPORTMAP,
    vars: {
      nome: m?.name || '',
      admin: members.find((x) => x.is_admin).name,
      budget: ed.budget_max,
      scambio: when(ed.exchange_at),
      giorno: day(ed.exchange_at),
      anno: ed.year,
      gruppo: nome,
      abbigliamento,
      link: config.BASE_URL,
    },
  };
}
const send = (res, html, status = 200) => res.status(status).set('Cache-Control', 'no-store').type('html').send(html);
const needMember = (req, res, next) => (req.member ? next() : res.redirect('/accedi'));
const needGuest = (req, res, next) => (req.member ? res.redirect('/') : next());
const needAdmin = (req, res, next) => (req.member?.is_admin ? next() : res.status(404).type('text').send('Non trovato'));
const wantsJson = (req) => (req.get('accept') || '').includes('application/json');
const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
// phone keyboards like to add a space at the end: never part of a password here
const pwOf = (req) => (typeof req.body.password === 'string' ? req.body.password.trim() : '');

/* ---------- login ---------- */
// counts only failed attempts (status ≥ 400): a family behind the same home wifi can still log in
const loginLimiter = rateLimit({
  windowMs: 15 * 6e4, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false, skipSuccessfulRequests: true,
  handler: async (req, res) => send(res, pages.loginPage(await ctx(req), { name: str(req.body.nome, 24), error: t('login.too_many') }), 429),
});

app.get('/accedi', needGuest, async (req, res) => send(res, pages.loginPage(await ctx(req))));
app.post('/accedi', needGuest, loginLimiter, async (req, res) => {
  const name = str(req.body.nome, 24);
  const m = await santa.byName(name);
  if (!await auth.checkPassword(pwOf(req), m?.password_hash)) {
    await santa.loginFailed(m);
    return send(res, pages.loginPage(await ctx(req), { name, error: t('login.error') }), 401);
  }
  await santa.loggedIn(m);
  auth.setSession(res, m);
  res.redirect('/');
});
app.post('/esci', (req, res) => { auth.clearSession(res); res.redirect('/'); });

app.get('/password', needMember, async (req, res) => send(res, pages.passwordPage(await ctx(req))));
app.post('/password', needMember, async (req, res) => {
  const pw = pwOf(req);
  if (pw.length < auth.PW_MIN || pw.length > 64) return send(res, pages.passwordPage(await ctx(req), { error: t('password.error') }), 422);
  // other phones where they were logged in get logged out; this one gets a fresh cookie
  auth.setSession(res, await santa.changePassword(req.member, await auth.hashPassword(pw)));
  res.redirect('/');
});

/* ---------- participant flow: preferences → wait for the draw → reveal → gift ---------- */
app.get('/', async (req, res) => {
  const c = await ctx(req);
  if (!c.m) return send(res, pages.landingPage(c));
  if (c.phase === 'concluso') return send(res, pages.overPage(c));
  if (!c.part.hints) return res.redirect('/preferenze');
  if (c.phase === 'attesa') return send(res, pages.waitPage(c));
  if (!c.part.assignment_seen_at) return res.redirect('/scopri');
  send(res, pages.giftPage(c, await santa.assignmentFor(c.ed, c.m.id)));
});

// the waiting page asks every few seconds: every globe opens by itself when the admin presses the button
app.get('/stato', needMember, (req, res) => res.set('Cache-Control', 'no-store').json({ estratta: !!req.ed.drawn_at }));

app.get('/preferenze', needMember, async (req, res) => {
  const c = await ctx(req);
  send(res, pages.hintsPage(c, { hints: c.part.hints }));
});
app.post('/preferenze', needMember, async (req, res) => {
  const picked = [].concat(req.body.interessi || []);
  const hints = {
    interessi: settingsOf(req.ed).interessi.filter((x) => picked.includes(x)),
    mi_piace: str(req.body.mi_piace, 200),
    per_favore_no: str(req.body.per_favore_no, 100),
  };
  if (!hintsOk(hints)) return send(res, pages.hintsPage(await ctx(req), { hints, error: t('hints.error') }), 422);
  await santa.saveHints(req.ed, req.member, hints);
  res.redirect('/');
});

app.get('/scopri', needMember, async (req, res) => {
  const c = await ctx(req);
  if (c.phase !== 'estratta' || !c.part.hints) return res.redirect('/');
  send(res, pages.revealPage(c, await santa.assignmentFor(c.ed, c.m.id)));
});
app.post('/scopri', needMember, async (req, res) => {
  if (phase(req.ed) === 'estratta') await santa.markSeen(req.ed, req.member);
  if (wantsJson(req)) return res.status(204).end();
  res.redirect('/');
});

app.post('/regalo', needMember, async (req, res) => {
  if (phase(req.ed) === 'estratta') {
    await santa.giftProgress(req.ed, req.member, { bought: req.body.comprato === '1', wrapped: req.body.impacchettato === '1' });
  }
  if (wantsJson(req)) return res.status(204).end();
  res.redirect('/');
});

/* ---------- admin ---------- */
const MESSAGES = {
  estratto: 'Fatto! Ora ognuno può scoprire a chi fa il regalo. Anche tu.',
  annullato: 'Estrazione annullata. Password e preferenze sono rimaste.',
  coppia: 'Coppie aggiornate.',
  aggiunta: 'Persona aggiunta: in fondo all’elenco trovi la sua password, pronta da mandare.',
  tolta: 'Persona tolta.',
  password: 'Password nuova creata: è qui sotto, pronta da mandare.',
};
async function adminView(req, res, { error = '', status = 200 } = {}) {
  const c = await ctx(req);
  const showAssignments = !!c.ed.drawn_at && req.query.abbinamenti === '1';
  const [stats, exclusions, feasible, activity, assignments] = await Promise.all([
    santa.stats(c.ed), santa.exclusions(c.ed), santa.feasible(c.ed), santa.activity(80), showAssignments ? santa.assignments(c.ed) : null,
  ]);
  const message = Object.hasOwn(MESSAGES, req.query.ok || '') ? MESSAGES[req.query.ok] : '';
  send(res, adminPage({ ...c, stats, exclusions, feasible, activity, assignments, message, error }), status);
}
const done = (req, res, r, ok) => (r.ok ? res.redirect(`/admin?ok=${ok}`) : adminView(req, res, { error: r.reason, status: 422 }));
const memberId = (v) => (/^\d{1,9}$/.test(v) ? Number(v) : 0);

app.get('/admin', needAdmin, (req, res) => adminView(req, res));
app.post('/admin/estrai', needAdmin, async (req, res) => done(req, res, await santa.runDraw(req.member.id), 'estratto'));
app.post('/admin/annulla', needAdmin, async (req, res) => {
  await santa.cancelDraw(req.member.id);
  res.redirect('/admin?ok=annullato');
});
app.post('/admin/coppie', needAdmin, async (req, res) => done(req, res, await santa.setExclusion(memberId(req.body.a), memberId(req.body.b), true, req.member.id), 'coppia'));
app.post('/admin/coppie/togli', needAdmin, async (req, res) => done(req, res, await santa.setExclusion(memberId(req.body.a), memberId(req.body.b), false, req.member.id), 'coppia'));
app.post('/admin/persone', needAdmin, async (req, res) => {
  const password = auth.easyPassword();
  done(req, res, await santa.addMember(req.body.nome, password, await auth.hashPassword(password), req.member.id), 'aggiunta');
});
app.post('/admin/persone/togli/:id', needAdmin, async (req, res) => done(req, res, await santa.removeMember(memberId(req.params.id), req.member.id), 'tolta'));
app.post('/admin/password/:id', needAdmin, async (req, res) => {
  const m = await santa.member(memberId(req.params.id));
  if (!m) return done(req, res, { ok: false, reason: 'Persona non trovata.' });
  const password = auth.easyPassword();
  const updated = await santa.resetPassword(m, password, await auth.hashPassword(password), req.member.id);
  if (m.id === req.member.id) auth.setSession(res, updated);     // resetting your own must not log you out
  res.redirect('/admin?ok=password');
});

/* ---------- fallbacks ---------- */
app.use(async (req, res) => send(res, pages.messagePage(await ctx(req), 'Qui non c’è *niente.*', 'Questa pagina non esiste.'), 404));
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(err.status || 500).type('text').send('Qualcosa è andato storto. Torna indietro e riprova.');
});

/* ---------- start ---------- */
async function main() {
  await dbm.waitFor(pool);
  const applied = await dbm.migrate(pool);
  if (applied.length) console.log(`migrazioni applicate: ${applied.join(', ')}`);
  await dbm.seed(pool);
  const server = app.listen(config.PORT, '0.0.0.0', () => console.log(`listening on :${config.PORT} · ${config.BASE_URL}`));
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
}
main().catch((err) => {
  console.error('avvio non riuscito:', err.message);
  process.exit(1);
});
