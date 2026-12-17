'use strict';

// Name + password accounts, signed session cookie, per-session CSRF token.
// Cookie = id.session_version.hmac: bumping members.session_version closes every session of that person.
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const config = require('./config');
const repo = require('./repo');

const scrypt = promisify(crypto.scrypt);
const COOKIE = 'santa';
const mac = (msg, len) => crypto.createHmac('sha256', config.SECRET).update(msg).digest('base64url').slice(0, len);
const same = (a, b) => typeof a === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/* ---------- passwords ---------- */
const PW_MIN = 4;
const KEYLEN = 32;

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(pw).normalize('NFC'), salt, KEYLEN);
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

const DUMMY = `scrypt$${'A'.repeat(22)}$${'A'.repeat(43)}`;
// always runs scrypt, also for unknown names, so timing does not reveal who has an account
async function checkPassword(pw, stored) {
  const [, salt, key] = (stored || DUMMY).split('$');
  const got = await scrypt(String(pw).normalize('NFC'), Buffer.from(salt, 'base64url'), KEYLEN);
  return crypto.timingSafeEqual(got, Buffer.from(key, 'base64url')) && !!stored;
}

// generated password, easy to read, dictate and type: "torrone482".
// It is short on purpose: guessing is stopped by the login rate limit.
const WORDS = ['panettone', 'pandoro', 'torrone', 'renna', 'slitta', 'befana', 'tombola', 'calzino', 'candito', 'spumante', 'lenticchia', 'elfo',
  'pigiama', 'maglione', 'abete', 'vischio', 'zampone', 'cotechino', 'mandarino', 'fiocco', 'presepe', 'caminetto', 'pantofola', 'polenta'];
const easyPassword = () => `${WORDS[crypto.randomInt(WORDS.length)]}${crypto.randomInt(100, 1000)}`;

/* ---------- session ---------- */
const sessionSig = (m) => mac(`sess:${m.id}:${m.session_version}`, 32);
const csrfToken = (m) => mac(`csrf:${m.id}:${m.session_version}`, 24);
const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: config.HTTPS, path: '/' };

const setSession = (res, m) => res.cookie(COOKIE, `${m.id}.${m.session_version}.${sessionSig(m)}`, { ...cookieOpts, maxAge: 120 * 864e5 });
const clearSession = (res) => res.clearCookie(COOKIE, cookieOpts);

function readCookie(req) {
  for (const part of (req.headers.cookie || '').split(/;\s*/)) {
    const i = part.indexOf('=');
    if (part.slice(0, i) === COOKIE) return part.slice(i + 1);
  }
  return '';
}

function sessionMiddleware(pool) {
  return async (req, res, next) => {
    req.member = null;
    const [id, ver, sig] = readCookie(req).split('.');
    if (/^\d{1,9}$/.test(id || '') && ver && sig) {   // 1–9 digits: always a valid integer id
      const m = await repo.members.byId(pool, Number(id));
      if (m && String(m.session_version) === ver && same(sig, sessionSig(m))) req.member = m;
    }
    res.locals.csrf = req.member ? csrfToken(req.member) : '';
    next();
  };
}

// every POST: same-origin check (covers login too) + token for logged-in actions
function requireCsrf(req, res, next) {
  const origin = req.get('origin');
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.get('host'))) {
    return res.status(403).type('text').send('Richiesta non valida.');
  }
  if (req.member && !same(String(req.body?._csrf || ''), csrfToken(req.member))) {
    return res.status(403).type('text').send('Pagina scaduta: torna indietro e ricarica.');
  }
  next();
}

module.exports = { PW_MIN, hashPassword, checkPassword, easyPassword, setSession, clearSession, sessionMiddleware, requireCsrf };
