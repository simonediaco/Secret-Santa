'use strict';

const { esc, t, plain, applies } = require('../lib/content');

function head({ title, description = '', importmap = '', css = ['/css/app.css'] }) {
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#6e0b1d">
  <meta name="color-scheme" content="light">
  <title>${esc(title)}</title>
  ${description ? `<meta name="description" content="${esc(description)}">` : ''}
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/bricolage/bricolage-grotesque-latin-standard-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/instrument-serif/instrument-serif-latin-400-italic.woff2" as="font" type="font/woff2" crossorigin>
  ${css.map((h) => `<link rel="stylesheet" href="${h}">`).join('\n  ')}
  ${importmap ? `<script type="importmap">${importmap}</script>` : ''}
</head>`;
}

const marquee = (vars) => {
  const items = t('marquee').filter((s) => applies(s, vars)).map((s) => `<span>${esc(plain(s, vars))}</span><i aria-hidden="true">✦</i>`).join('');
  return `<div class="marquee" aria-hidden="true"><div class="marquee__track">${items}${items}${items}</div></div>`;
};

// circular rotating sticker (SVG textPath)
const badge = (vars, cls = '') => `<svg class="badge ${cls}" viewBox="0 0 200 200" aria-hidden="true">
  <defs><path id="badge-circle" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0"/></defs>
  <circle cx="100" cy="100" r="98" class="badge__bg"/>
  <text class="badge__text"><textPath href="#badge-circle" textLength="486" lengthAdjust="spacing">${esc(plain(t('badge'), vars))}</textPath></text>
  <text x="100" y="118" text-anchor="middle" class="badge__star">✦</text>
</svg>`;

function page({ title, body, bodyClass = '', importmap, vars, scripts = ['/js/app.js'] }) {
  return `<!DOCTYPE html>
<html lang="it">
${head({ title: title || plain(t('meta.title'), vars), description: plain(t('meta.description'), vars), importmap })}
<body class="${bodyClass}">
  <div class="grain" aria-hidden="true"></div>
  ${marquee(vars)}
  <main class="wrap">
${body}
  </main>
  <footer class="foot"><p>${esc(plain(t('foot'), vars))}</p></footer>
  ${scripts.map((s) => `<script type="module" src="${s}"></script>`).join('\n  ')}
</body>
</html>`;
}

module.exports = { head, page, badge, esc };
