'use strict';

const { head } = require('./layout');

// JSON inside <script type="application/json">: escape "<" so no "</script>" can break out
const safeJson = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

module.exports = function labPage({ schema, people, importmap }) {
  return `<!DOCTYPE html>
<html lang="it">
${head({ title: 'Laboratorio statuine · Secret Santa', importmap, css: ['/css/base.css', '/css/lab.css'] })}
<body class="lab">
  <header class="lab__head">
    <p class="eyebrow">Fase 0 · laboratorio</p>
    <h1>Le statuine <em>di prova</em></h1>
    <p class="lab__lead">Trascina per ruotare, tocca una statuina per farla saltare. Scegli una persona per vederla da vicino e cambiarne i tratti.</p>
  </header>

  <main class="lab__main">
    <section class="lab__view">
      <div class="seg" role="group" aria-label="Vista">
        <button type="button" class="seg__btn is-on" data-mode="fila">In fila</button>
        <button type="button" class="seg__btn" data-mode="globo">Nel globo</button>
      </div>
      <div class="lab__canvas">
        <canvas id="stage" aria-label="Statuine 3D"></canvas>
        <button type="button" id="shake" class="btn btn--primary lab__shake" hidden>Scuoti il globo</button>
      </div>
      <div class="lab__bar">
        <div id="people" class="chips" role="group" aria-label="Persone"></div>
        <label class="toggle"><input type="checkbox" id="hat"> <span>Cappello da iscritto</span></label>
      </div>
    </section>

    <aside id="editor" class="lab__editor" hidden>
      <h2 id="editor-title"></h2>
      <p id="editor-hint" class="lab__hint"></p>
      <form id="fields" class="fields"></form>
      <div class="lab__actions">
        <button type="button" id="reset" class="btn btn--ghost">Ripristina originale</button>
        <button type="button" id="copy" class="btn btn--ghost">Copia JSON</button>
      </div>
      <details class="lab__json"><summary>JSON della statuina</summary><pre id="json"></pre></details>
    </aside>
  </main>

  <script type="application/json" id="lab-data">${safeJson({ schema, people })}</script>
  <script type="module" src="/js/lab.js"></script>
</body>
</html>`;
};
