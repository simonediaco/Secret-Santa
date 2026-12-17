'use strict';

const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');

const FILE = path.join(config.ROOT, 'content/it.json');
let cached = null;
const load = () => (config.PROD && cached) || (cached = JSON.parse(fs.readFileSync(FILE, 'utf8')));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (str, vars = {}) => String(str ?? '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
const plain = (str, vars) => fill(str, vars).replace(/\*([^*]+)\*/g, '$1');
// escaped HTML with *accent* → <em>
const rich = (str, vars) => esc(fill(str, vars)).replace(/\*([^*]+)\*/g, '<em>$1</em>');

// sentences about clothes disappear when the group has no dress code
const applies = (str, vars = {}) => !!vars.abbigliamento || !str.includes('{abbigliamento}');

// t('home.title') → raw string from content/it.json
const t = (key) => key.split('.').reduce((o, k) => o?.[k], load());

module.exports = { load, t, esc, fill, plain, rich, applies };
