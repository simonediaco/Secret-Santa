'use strict';

const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const env = process.env;
const PROD = env.NODE_ENV === 'production';
const BASE_URL = (env.BASE_URL || `http://localhost:${env.PORT || 3000}`).replace(/\/$/, '');

if (PROD && (!env.SECRET || env.SECRET.length < 32)) {
  console.error('SECRET mancante o troppo corto (minimo 32 caratteri). Generalo con: openssl rand -hex 32');
  process.exit(1);
}

module.exports = {
  ROOT,
  PROD,
  PORT: Number(env.PORT || 3000),
  TRUST_PROXY: env.TRUST_PROXY || 'false',
  SECRET: env.SECRET || 'dev-secret-non-usare-in-produzione-0123456789',
  BASE_URL,
  // secure cookies only work on https: a local trial on http (also from a phone on the same wifi) must work too
  HTTPS: BASE_URL.startsWith('https://'),
  DATABASE_URL: env.DATABASE_URL || '',   // postgres://utente:password@host:5432/santa
  // read only at the first start, with an empty database
  GROUP_FILE: env.GROUP_FILE || path.join(ROOT, 'gruppi', `${env.GRUPPO || 'esempio'}.json`),
  TZ: 'Europe/Rome',
};
