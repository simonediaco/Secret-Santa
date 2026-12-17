// Progressive enhancement: every page works without this file.
import { gsap } from '/vendor/gsap/index.js';
import { SplitText } from '/vendor/gsap/SplitText.js';
import { Physics2DPlugin } from '/vendor/gsap/Physics2DPlugin.js';

gsap.registerPlugin(SplitText, Physics2DPlugin);
gsap.config({ nullTargetWarn: false });
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- titles: chrome letters bouncing in ----------
async function splitTitles() {
  await document.fonts.ready;
  for (const el of $$('.js-split')) {
    const split = SplitText.create(el, { type: 'words,chars', charsClass: 'char', wordsClass: 'word' });
    el.classList.add('is-split');
    if (!reduce) {
      gsap.from(split.chars, {
        yPercent: 110, rotate: () => gsap.utils.random(-25, 25), opacity: 0,
        duration: 0.7, ease: 'back.out(2.2)', stagger: { each: 0.025, from: 'start' },
      });
    }
  }
}

// ---------- cards slide in ----------
function enterCards() {
  if (reduce) return;
  gsap.from('.card, .choices .choice, .actions:not(.actions--sticky)', {
    y: 28, opacity: 0, rotate: () => gsap.utils.random(-1.5, 1.5), duration: 0.6, ease: 'power3.out', stagger: 0.07, delay: 0.15, clearProps: 'transform,opacity',
  });
}

// ---------- confetti (DOM pieces, GSAP physics) ----------
const COLORS = ['#d6ff3b', '#ff5cad', '#b9ecff', '#ffd76a', '#fff3df', '#c3112e'];
export function confetti(count = 90, origin = { x: innerWidth / 2, y: innerHeight * 0.45 }) {
  if (reduce) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  document.body.append(box);
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.style.background = COLORS[i % COLORS.length];
    p.style.left = `${origin.x}px`; p.style.top = `${origin.y}px`;
    if (i % 3 === 0) p.style.borderRadius = '50%';
    box.append(p);
    gsap.to(p, {
      duration: gsap.utils.random(1.8, 3.2),
      physics2D: { velocity: gsap.utils.random(350, 900), angle: gsap.utils.random(200, 340), gravity: 900 },
      rotation: gsap.utils.random(-720, 720), rotationX: gsap.utils.random(-360, 360),
      opacity: 0, ease: 'power1.in',
    });
  }
  setTimeout(() => box.remove(), 3400);
}

// ---------- countdowns ----------
function countdowns() {
  const els = $$('[data-countdown]');
  if (!els.length) return;
  const tick = () => {
    for (const el of els) {
      const ms = Math.max(0, new Date(el.dataset.countdown) - Date.now());
      const v = [Math.floor(ms / 864e5), Math.floor(ms / 36e5) % 24, Math.floor(ms / 6e4) % 60, Math.floor(ms / 1e3) % 60];
      el.querySelectorAll('b').forEach((b, i) => { const s = String(v[i]).padStart(2, '0'); if (b.textContent !== s) b.textContent = s; });
    }
  };
  tick();
  setInterval(tick, 1000);
}

// ---------- small behaviours ----------
function behaviours() {
  // copy buttons (admin)
  for (const b of $$('[data-copy]')) {
    b.addEventListener('click', async () => {
      const old = b.textContent;
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copiato ✓'; } catch { prompt('Copia:', b.dataset.copy); }
      setTimeout(() => { b.textContent = old; }, 1600);
    });
  }
  // password fields: "Mostra" (older relatives like to see what they type)
  for (const b of $$('[data-pw-toggle]')) {
    const input = b.previousElementSibling;
    b.hidden = false;
    b.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      b.textContent = show ? b.dataset.hide : b.dataset.show;
    });
  }
  // confirmations
  for (const b of $$('[data-confirm]')) b.addEventListener('click', (e) => { if (!confirm(b.dataset.confirm)) e.preventDefault(); });
  // secret name: tap to show, button to hide
  for (const s of $$('[data-secret]')) {
    const card = s.closest('.card');
    s.querySelector('[data-secret-toggle]')?.addEventListener('click', () => {
      s.classList.add('is-open');
      if (!reduce) gsap.from(s.querySelector('.secret__name'), { scale: 0.6, rotate: -6, duration: 0.6, ease: 'back.out(2.5)' });
    });
    card?.querySelector('[data-secret-hide]')?.addEventListener('click', () => s.classList.remove('is-open'));
  }
  // gift checklist saves without reloading
  for (const box of $$('[data-autosubmit]')) {
    box.addEventListener('change', async () => {
      const form = box.form;
      try {
        await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)), headers: { Accept: 'application/json' } });
        if (box.checked) {
          const r = box.getBoundingClientRect();
          confetti(36, { x: r.left + r.width / 2, y: r.top });
        }
      } catch { form.submit(); }
    });
  }
}

// ---------- globes ----------
async function globes() {
  const els = $$('[data-globe]');
  if (!els.length) return [];
  const { mountGlobe } = await import('/js/globe/snowglobe.js');
  return Promise.all(els.map((el) => mountGlobe(el).catch((e) => { console.warn('globo 3D non disponibile', e); return null; })));
}

// ---------- reveal page ----------
function revealFlow(globe) {
  const form = document.querySelector('.reveal__form');
  if (!form) return;
  const shakeBtn = form.querySelector('[data-reveal-shake]');
  const nextBtn = form.querySelector('[data-reveal-next]');
  const result = document.querySelector('[data-reveal-result]');
  const intro = document.querySelector('[data-reveal-intro]');
  const target = JSON.parse(document.querySelector('[data-globe]').dataset.globe).target;
  let started = false;

  const go = async () => {
    if (started) return;
    started = true;
    shakeBtn.disabled = true;
    shakeBtn.textContent = 'Il globo decide…';
    if (globe) await globe.reveal(target);
    // record that the person has seen it (works with or without JS)
    fetch('/scopri', { method: 'POST', body: new URLSearchParams(new FormData(form)), headers: { Accept: 'application/json' } }).catch(() => {});
    gsap.to(intro, { opacity: 0, height: 0, duration: 0.4 });
    result.hidden = false;
    const name = result.querySelector('.reveal__name');
    const split = SplitText.create(name, { type: 'chars', charsClass: 'char' });
    if (!reduce) gsap.from(split.chars, { yPercent: 140, scale: 0.2, rotate: () => gsap.utils.random(-40, 40), opacity: 0, duration: 0.9, ease: 'back.out(2.4)', stagger: 0.06 });
    confetti(140);
    setTimeout(() => confetti(80, { x: innerWidth * 0.2, y: innerHeight * 0.3 }), 450);
    setTimeout(() => confetti(80, { x: innerWidth * 0.8, y: innerHeight * 0.3 }), 800);
    shakeBtn.hidden = true;
    nextBtn.hidden = false;
  };

  shakeBtn.addEventListener('click', (e) => { e.preventDefault(); go(); });
  globe?.on((ev) => { if (ev === 'hold' || ev === 'shake') go(); });
}

// ---------- waiting page: when the admin presses the button, every open globe moves on by itself ----------
function waitForDraw() {
  const timer = setInterval(async () => {
    if (document.hidden) return;
    try {
      const { estratta } = await (await fetch('/stato', { headers: { Accept: 'application/json' } })).json();
      if (!estratta) return;
      clearInterval(timer);
      confetti(140);
      setTimeout(() => location.assign('/'), reduce ? 0 : 1400);
    } catch { /* offline for a moment: try again at the next tick */ }
  }, 4000);
}

// ---------- boot ----------
splitTitles();
enterCards();
countdowns();
behaviours();
globes().then((list) => {
  if (document.body.classList.contains('is-reveal')) revealFlow(list[0]);
});
if (document.body.classList.contains('is-waiting')) waitForDraw();
