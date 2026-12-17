// The family snow globe, "trash but modern": chrome/iridescent name baubles that
// bounce with real (tiny) physics, a gold tinsel tree, multicolour glitter,
// red lacquer base with a gold plaque. Modes: public · home · drop · sealed · reveal.
import * as THREE from 'three';

const R = 1.6;                          // glass radius
const GY = -R * 0.42;                   // ground height (inner space)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(screen.width, screen.height) < 380;

const BAUBLES = [
  { bg: '#c3112e', fg: '#fff3df' }, { bg: '#d6ff3b', fg: '#1a0a0c' }, { bg: '#ff5cad', fg: '#1a0a0c' },
  { bg: '#b9ecff', fg: '#1a0a0c' }, { bg: '#1a0a0c', fg: '#ffd76a' }, { bg: '#fff3df', fg: '#8e0f26' },
  { bg: '#1f6b46', fg: '#fff3df' }, { bg: '#7a3cff', fg: '#fff3df' },
];
const GOLD = { bg: '#e7b443', fg: '#1a0a0c' };

// ---------- helpers ----------
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function labelTexture(name, { bg, fg }) {
  return canvasTex(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // kitsch: glitter bands + little stars
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = 0; i < 260; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    ctx.fillStyle = fg;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, 150, w, 10); ctx.fillRect(0, 352, w, 10);
    ctx.globalAlpha = 1;
    ctx.font = '700 34px Bricolage, sans-serif';
    for (let x = 0; x < w; x += 64) { ctx.fillText('✦', x + 16, 120); ctx.fillText('✦', x + 48, 412); }
    // the name, centred at u = 0.25 (faces +z on a SphereGeometry)
    const label = String(name || '?').toUpperCase();
    let size = 150;
    ctx.font = `800 ${size}px Bricolage, sans-serif`;
    const maxW = 360;
    const mw = ctx.measureText(label).width;
    if (mw > maxW) { size = Math.max(64, Math.floor(size * maxW / mw)); ctx.font = `800 ${size}px Bricolage, sans-serif`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = bg; ctx.strokeText(label, 256, 262);
    ctx.fillText(label, 256, 262);
  });
}

function makeEnvironment(renderer) {
  // colourful softboxes → chrome reflects pink, lime, ice and warm light (the trash glow)
  const env = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: '#2a0a12', side: THREE.BackSide }));
  env.add(box);
  const panel = (color, k, pos, size) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); env.add(m);
  };
  panel('#fff2dc', 6, V(0, 9, 2), [10, 6]);
  panel('#ff5cad', 4, V(-9, 2, 3), [5, 9]);
  panel('#b9ecff', 3.5, V(9, 3, 2), [5, 9]);
  panel('#d6ff3b', 2.2, V(3, -2, -9), [6, 3]);
  panel('#ffd27a', 4, V(-3, 4, 9), [6, 4]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.03).texture;
  pmrem.dispose();
  return tex;
}

function glitterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, pr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float size; attribute float phase; attribute vec3 color; varying vec3 vC; varying float vT; uniform float time; uniform float pr;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
        vT = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(time * 3.0 + phase), 3.0); vC = color;
        gl_PointSize = size * pr * (7.0 / -mv.z); }`,
    fragmentShader: `varying vec3 vC; varying float vT;
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = abs(p.x) + abs(p.y); float star = smoothstep(0.5, 0.0, d) + 0.6 * smoothstep(0.08, 0.0, min(abs(p.x), abs(p.y))) * smoothstep(0.5, 0.1, length(p));
        if (star < 0.02) discard; gl_FragColor = vec4(vC * vT * 1.4, star * vT); }`,
  });
}

// ---------- scene ----------
export async function mountGlobe(el, cfg = JSON.parse(el.dataset.globe || '{}')) {
  const canvas = el.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch { return null; }                           // no WebGL → the CSS fallback stays
  try { await document.fonts.load('800 100px Bricolage'); } catch { /* fine */ }

  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight('#ffe9d6', '#3a0612', 0.9));
  const key = new THREE.DirectionalLight('#fff0d8', 2.4); key.position.set(2.5, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight('#ff5cad', 2.2); rim.position.set(-4, 2, -3); scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#b9ecff', 1.8); rim2.position.set(4, 1.5, -3); scene.add(rim2);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const target = V(0, 0.1, 0);

  const globe = new THREE.Group();
  scene.add(globe);
  const inner = new THREE.Group();
  globe.add(inner);

  // base: red lacquer, chrome gold rings, plaque
  const rimR = Math.sqrt(R * R - GY * GY);
  const baseProf = [[0, -0.7], [rimR * 1.16, -0.7], [rimR * 1.2, -0.6], [rimR * 1.12, -0.12], [rimR * 1.04, -0.04], [rimR * 1.0, 0.02], [0, 0.02]];
  const lacquer = new THREE.MeshPhysicalMaterial({ color: '#a50f27', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.16 });
  const base = new THREE.Mesh(new THREE.LatheGeometry(baseProf.map(([x, y]) => new THREE.Vector2(x, y)), 96), lacquer);
  base.position.y = GY - 0.06;
  globe.add(base);
  for (const [y, r, tube] of [[GY - 0.05, rimR * 1.03, 0.05], [GY - 0.64, rimR * 1.19, 0.045]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 120), chrome);
    ring.rotation.x = Math.PI / 2; ring.position.y = y; globe.add(ring);
  }
  const plaqueTex = canvasTex(1024, 160, (ctx, w, h) => {
    ctx.fillStyle = '#1a0a0c'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, w - 20, h - 20);
    const text = cfg.plaque || 'SECRET SANTA';
    ctx.fillStyle = '#f2c14e'; ctx.font = '800 84px Bricolage, sans-serif';
    const fit = Math.min(1, (w - 80) / ctx.measureText(text).width);      // long group names get smaller
    ctx.font = `800 ${Math.floor(84 * fit)}px Bricolage, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
  const plaque = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 1.152, rimR * 1.197, 0.26, 48, 1, true, -0.62, 1.24),
    new THREE.MeshStandardMaterial({ map: plaqueTex, metalness: 0.4, roughness: 0.3 }));
  plaque.position.y = GY - 0.38;
  globe.add(plaque);

  // ground: glittery snow
  const gGeo = new THREE.CircleGeometry(rimR * 0.995, 96);
  gGeo.rotateX(-Math.PI / 2);
  const gp = gGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, 0.035 * Math.sin(gp.getX(i) * 3.1) * Math.cos(gp.getZ(i) * 2.7));
  gGeo.computeVertexNormals();
  const ground = new THREE.Mesh(gGeo, new THREE.MeshPhysicalMaterial({ color: '#fffaf4', roughness: 0.75, sheen: 1, sheenColor: new THREE.Color('#ffc2e2'), iridescence: 0.4 }));
  ground.position.y = GY + 0.02;
  inner.add(ground);

  // gold tinsel tree
  const tree = new THREE.Group();
  const treeH = 1.45, treeR = 0.5;
  const tinsel = new THREE.MeshPhysicalMaterial({ color: '#f0b93a', metalness: 1, roughness: 0.28, iridescence: 0.8, iridescenceIOR: 1.8 });
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(treeR * (1 - i * 0.2), 0.55, 40, 1, true), tinsel);
    cone.position.y = 0.32 + i * 0.3;
    tree.add(cone);
  }
  const starMat = new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffcf4a', emissiveIntensity: 2.4, metalness: 0.3, roughness: 0.3 });
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.07 : 0.16; i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), starMat);
  star.position.set(0, treeH + 0.04, -0.025);
  tree.add(star);
  const lightsN = 34;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), lightsN);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  const bulbColors = ['#ff5cad', '#d6ff3b', '#b9ecff', '#ffd76a'];
  for (let i = 0; i < lightsN; i++) {
    const t = i / lightsN, y = 0.15 + t * (treeH - 0.25), r = treeR * (1 - (y - 0.05) / treeH) + 0.02, a = t * Math.PI * 9;
    m4.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r);
    bulbs.setMatrixAt(i, m4);
    bulbs.setColorAt(i, col.set(bulbColors[i % 4]).multiplyScalar(2.2));
  }
  tree.add(bulbs);
  tree.position.set(0, GY + 0.02, -0.15);
  inner.add(tree);

  // glass
  const glassGeo = new THREE.SphereGeometry(R, 96, 64, 0, Math.PI * 2, 0, Math.PI * 0.645);
  const glass = new THREE.Mesh(glassGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color('#ffe3f1') } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 tint; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(tint, 0.6 * f); }',
  }));
  glass.renderOrder = 5;
  globe.add(glass);
  const shine = new THREE.Mesh(glassGeo, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, roughness: 0.02, clearcoat: 1, envMapIntensity: 3, depthWrite: false, iridescence: 1, iridescenceIOR: 1.5 }));
  shine.renderOrder = 6;
  globe.add(shine);
  const frost = new THREE.Mesh(glassGeo, new THREE.MeshPhysicalMaterial({ color: '#f4f8ff', roughness: 1, transparent: true, opacity: 0, depthWrite: false }));
  frost.scale.setScalar(1.004); frost.renderOrder = 7;
  globe.add(frost);

  // sealed: red satin ribbon + bow
  const sealed = new THREE.Group();
  const satin = new THREE.MeshPhysicalMaterial({ color: '#d0122f', roughness: 0.35, sheen: 1, sheenColor: new THREE.Color('#ff9bb0'), clearcoat: 0.4 });
  for (const ry of [0, Math.PI / 2]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(R * 1.012, 0.06, 10, 140, Math.PI * 1.29), satin);
    band.scale.z = 0.35;
    band.rotation.set(0, ry, -Math.PI * 0.145);
    sealed.add(band);
  }
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 10, 32), satin);
    loop.scale.set(1, 0.6, 0.45);
    loop.position.set(s * 0.22, R + 0.08, 0);
    loop.rotation.z = s * 0.5;
    sealed.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), satin);
  knot.position.y = R + 0.06; sealed.add(knot);
  sealed.visible = cfg.mode === 'sealed';
  frost.material.opacity = cfg.mode === 'sealed' ? 0.38 : 0;
  globe.add(sealed);

  // glitter
  const N = reduceMotion ? 260 : lowEnd ? 600 : 1100;
  const gPos = new Float32Array(N * 3), gVel = new Float32Array(N), gCol = new Float32Array(N * 3), gSize = new Float32Array(N), gPhase = new Float32Array(N);
  const palette = ['#ffd76a', '#ffffff', '#ff5cad', '#b9ecff', '#d6ff3b', '#ffd76a'].map((c) => new THREE.Color(c));
  const r2 = (R * 0.93) ** 2;
  const spawn = (i, anywhere) => {
    let x, y, z;
    do { x = rand(-R, R); z = rand(-R, R); y = anywhere ? rand(GY, R) : R * 0.8; } while (x * x + y * y + z * z > r2);
    gPos.set([x, y, z], i * 3);
    gVel[i] = rand(0.05, 0.16);
  };
  for (let i = 0; i < N; i++) {
    spawn(i, true);
    const c = palette[i % palette.length];
    gCol.set([c.r, c.g, c.b], i * 3);
    gSize[i] = rand(2.2, 5.5);
    gPhase[i] = rand(0, 20);
  }
  const glGeo = new THREE.BufferGeometry();
  glGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  glGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  glGeo.setAttribute('size', new THREE.BufferAttribute(gSize, 1));
  glGeo.setAttribute('phase', new THREE.BufferAttribute(gPhase, 1));
  const glitterMat = glitterMaterial();
  const glitter = new THREE.Points(glGeo, glitterMat);
  glitter.renderOrder = 4;
  inner.add(glitter);

  // ---------- name baubles ----------
  const names = cfg.mode === 'public' ? ['?', '?', '?', '?', '?', '?'] : (cfg.names || []);
  const rB = THREE.MathUtils.clamp(1.15 / Math.sqrt(names.length + 2), 0.2, 0.36);
  const capMat = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.2 });
  const baubles = names.map((name, i) => {
    const style = cfg.me && name === cfg.me ? GOLD : BAUBLES[i % BAUBLES.length];
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(rB, 48, 32), new THREE.MeshPhysicalMaterial({
      map: labelTexture(name, style), metalness: style === GOLD ? 0.75 : 0.32, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05,
      iridescence: 0.55, iridescenceIOR: 1.7, envMapIntensity: 1.2,
    }));
    g.add(ball);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rB * 0.22, rB * 0.26, rB * 0.22, 20), capMat);
    cap.position.y = rB * 1.02; g.add(cap);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(rB * 0.1, rB * 0.03, 8, 16), capMat);
    hook.position.y = rB * 1.2; g.add(hook);
    inner.add(g);
    const b = { name, group: g, r: rB, p: V(), v: V(), spin: rand(-1, 1), free: true, me: name === cfg.me };
    // start scattered on the floor, away from the tree
    const a = (i / Math.max(1, names.length)) * Math.PI * 2 + rand(-0.2, 0.2);
    const d = rand(0.65, rimR - rB - 0.1);
    b.p.set(Math.cos(a) * d, GY + rB + rand(0.2, 1.4), Math.sin(a) * d);
    if (cfg.mode === 'drop' && b.me) b.p.set(0.1, R * 0.7, 0.55);
    return b;
  });

  // ---------- physics ----------
  const G = 7.5, WALL = R * 0.94;
  function physics(dt) {
    for (const b of baubles) {
      if (!b.free) continue;
      b.v.y -= G * dt;
      b.v.multiplyScalar(1 - 0.5 * dt);
      b.p.addScaledVector(b.v, dt);
      if (b.p.y - b.r < GY + 0.03) {                    // floor
        b.p.y = GY + 0.03 + b.r;
        if (b.v.y < 0) b.v.y *= -0.38;
        b.v.x *= 0.9; b.v.z *= 0.9;
      }
      const d = b.p.length();                            // glass wall
      if (d + b.r > WALL) {
        const n = b.p.clone().divideScalar(d);
        b.p.copy(n).multiplyScalar(WALL - b.r);
        const vn = b.v.dot(n);
        if (vn > 0) b.v.addScaledVector(n, -1.5 * vn);
      }
      const ty = b.p.y - tree.position.y;                // tree (cone)
      if (ty < treeH + b.r && ty > -b.r) {
        const tr = treeR * Math.max(0, 1 - ty / treeH) + b.r;
        const dx = b.p.x - tree.position.x, dz = b.p.z - tree.position.z, dh = Math.hypot(dx, dz) || 1e-4;
        if (dh < tr) {
          b.p.x = tree.position.x + (dx / dh) * tr; b.p.z = tree.position.z + (dz / dh) * tr;
          const vn = (b.v.x * dx + b.v.z * dz) / dh;
          if (vn < 0) { b.v.x -= 1.4 * vn * dx / dh; b.v.z -= 1.4 * vn * dz / dh; }
        }
      }
    }
    for (let i = 0; i < baubles.length; i++) for (let j = i + 1; j < baubles.length; j++) {
      const a = baubles[i], b = baubles[j];
      if (!a.free && !b.free) continue;
      const dv = b.p.clone().sub(a.p), d = dv.length(), min = a.r + b.r;
      if (d > 0 && d < min) {
        const n = dv.divideScalar(d), push = (min - d) / (a.free && b.free ? 2 : 1);
        if (a.free) a.p.addScaledVector(n, -push);
        if (b.free) b.p.addScaledVector(n, push);
        const rel = b.v.clone().sub(a.v).dot(n);
        if (rel < 0) { if (a.free) a.v.addScaledVector(n, rel * 0.7); if (b.free) b.v.addScaledVector(n, -rel * 0.7); }
      }
    }
  }
  // settle before the first frame (except the "drop" newcomer, who falls in view)
  const dropper = baubles.find((b) => cfg.mode === 'drop' && b.me);
  if (dropper) dropper.free = false;
  for (let k = 0; k < 240; k++) physics(1 / 60);
  if (dropper) { dropper.free = true; dropper.v.set(0, -1, 0); }

  // ---------- interaction ----------
  let storm = 0, spinV = 0, dragging = false, lastX = 0, moved = 0, holdT = 0, holding = false;
  const listeners = new Set();
  const emit = (ev) => listeners.forEach((fn) => fn(ev));
  const sealedMode = () => cfg.mode === 'sealed';

  function shake(power = 1) {
    if (sealedMode()) { globe.rotation.z = 0.04; storm = Math.min(storm + 0.15, 0.3); return; }
    storm = Math.min(2.2, storm + power);
    for (const b of baubles) if (b.free) b.v.add(V(rand(-1.6, 1.6), rand(2.2, 4.4), rand(-1.6, 1.6)).multiplyScalar(Math.min(power, 1.4)));
  }

  canvas.addEventListener('pointerdown', (e) => { dragging = true; holding = true; holdT = 0; lastX = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx);
    if (moved > 8) holding = false;
    globe.rotation.y += dx * 0.007; spinV = dx * 0.007;
  });
  const up = () => {
    if (!dragging) return;
    dragging = false;
    if (moved < 8 && holdT < 0.35) shake(0.5);   // tap = little shake
    holding = false;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  // real shake on phones that allow it without a permission prompt (Android)
  window.addEventListener('devicemotion', (e) => {
    const a = e.accelerationIncludingGravity;
    if (a && Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 24) { shake(0.8); emit('shake'); }
  });

  // ---------- reveal ----------
  let revealing = null;
  function reveal(targetName) {
    if (revealing) return revealing;
    const b = baubles.find((x) => x.name === targetName) || baubles[0];
    revealing = new Promise((resolve) => {
      const stormFor = reduceMotion ? 0 : 2.4;
      let tStorm = 0;
      const pump = setInterval(() => { tStorm += 0.25; shake(1.1); if (tStorm >= stormFor) { clearInterval(pump); lift(); } }, 250);
      if (!stormFor) { clearInterval(pump); lift(); }
      function lift() {
        b.free = false;
        const from = b.p.clone(), to = V(0, 0.25, 0.62);
        const s0 = b.group.scale.x, s1 = Math.min(2.6, 0.95 / b.r);
        const dur = reduceMotion ? 0.3 : 1.5;
        let k = 0;
        const step = (dt) => {
          k = Math.min(1, k + dt / dur);
          const e = 1 - Math.pow(1 - k, 3);
          b.p.lerpVectors(from, to, e);
          b.p.y += Math.sin(e * Math.PI) * 0.3;
          b.group.scale.setScalar(s0 + (s1 - s0) * e);
          for (const o of baubles) if (o !== b) o.group.scale.setScalar(1 - 0.35 * e);
          if (k >= 1) { tickers.delete(step); resolve(b.name); }
        };
        tickers.add(step);
      }
    });
    return revealing;
  }

  // ---------- render loop ----------
  const tickers = new Set();
  const camLocal = V();
  let visible = true, last = performance.now(), time = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fitW = 3.9, fitH = 4.15;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = Math.max(fitW / 2 / Math.tan(hfov / 2), fitH / 2 / Math.tan(vfov / 2));
    camera.position.set(0, 0.55 + dist * 0.05, dist);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || document.hidden) return;
    time += dt;

    if (holding && dragging) {
      holdT += dt;
      if (holdT > 0.35) { shake(dt * 3); if (holdT > 1.1) emit('hold'); }
    }
    if (!dragging && Math.abs(spinV) > 1e-4) { globe.rotation.y += spinV; spinV *= 0.93; }
    if (!dragging && !reduceMotion && Math.abs(spinV) < 0.002) globe.rotation.y += Math.sin(time * 0.3) * 0.0008;
    globe.rotation.z *= 0.9;
    inner.rotation.z = Math.sin(time * 38) * 0.015 * Math.min(storm, 1);

    // physics at fixed sub-steps
    const sub = 3;
    for (let s = 0; s < sub; s++) physics(dt / sub);
    for (const fn of tickers) fn(dt);

    camLocal.copy(camera.position);
    inner.worldToLocal(camLocal);
    for (const b of baubles) {
      b.group.position.copy(b.p);
      const face = Math.atan2(camLocal.x - b.p.x, camLocal.z - b.p.z);
      const wob = Math.min(storm, 1.2);
      b.group.rotation.set(Math.sin(time * 5 + b.spin * 9) * 0.5 * wob, face + Math.sin(time * 4 + b.spin * 5) * 1.6 * wob, Math.cos(time * 6 + b.spin * 7) * 0.4 * wob);
    }

    // glitter
    const p = glGeo.attributes.position.array;
    const swirl = storm;
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      let x = p[j], y = p[j + 1], z = p[j + 2];
      if (swirl > 0.02) {
        const a = 2.4 * swirl * dt, c = Math.cos(a), s = Math.sin(a);
        const nx = x * c - z * s; z = x * s + z * c; x = nx;
        y += (Math.sin(time * 3 + i) * 0.9 + 0.55) * swirl * dt;
      }
      y -= gVel[i] * dt * (1 - Math.min(swirl, 1) * 0.7);
      x += Math.sin(time * 0.7 + i * 0.37) * 0.025 * dt;
      if (y < GY + 0.03 || x * x + y * y + z * z > r2) { spawn(i, swirl > 0.3); continue; }
      p[j] = x; p[j + 1] = y; p[j + 2] = z;
    }
    glGeo.attributes.position.needsUpdate = true;
    glitterMat.uniforms.time.value = time;
    storm = Math.max(0, storm - dt * 0.5);
    star.rotation.y = time * 0.8;

    camera.lookAt(target);
    renderer.render(scene, camera);
  });

  el.classList.add('is-3d');
  return { shake, reveal, on: (fn) => listeners.add(fn), names, baubles };
}
