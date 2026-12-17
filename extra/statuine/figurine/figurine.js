// Figurine engine: builds a stylised "animated film" character from a JSON of traits.
// Everything is procedural (no model files): head = deformed sphere, hair/beard = shells
// on the same deformation, body = lathe + capsules. See docs/03-statuine.md.
import * as THREE from 'three';
import { fabricTexture, irisTexture, softDiscTexture } from './patterns.js';

const R = 0.42;                       // head radius (chibi proportions: big head)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = THREE.MathUtils.lerp;
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dirFrom = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

// ---------- face shapes ----------
const FACES = {
  ovale:     { w: 0.92, h: 1.07, d: 0.96, jaw: 0.80, chin: 1.08, sq: 0 },
  tondo:     { w: 1.02, h: 0.97, d: 0.98, jaw: 0.94, chin: 0.94, sq: 0 },
  squadrato: { w: 0.98, h: 1.00, d: 0.95, jaw: 1.02, chin: 1.00, sq: 0.55 },
  allungato: { w: 0.86, h: 1.14, d: 0.93, jaw: 0.80, chin: 1.16, sq: 0.15 },
  cuore:     { w: 1.00, h: 1.04, d: 0.96, jaw: 0.66, chin: 1.06, sq: 0 },
};

function makeDeform(face, cheeks) {
  const n = 2 + 3 * face.sq;
  return (dir, out = V()) => {
    let { x, y, z } = dir;
    if (face.sq > 0) {
      const k = Math.pow(Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n, 1 / n);
      x /= k; y /= k; z /= k;
    }
    const low = y < 0 ? Math.min(1, -y) : 0;
    const jaw = lerp(1, face.jaw, Math.pow(low, 1.4));
    const bump = cheeks * Math.exp(-((y + 0.3) ** 2) / 0.035) * smooth(-0.3, 0.6, z);
    return out.set(
      x * face.w * jaw * (1 + 0.11 * bump) * R,
      y * face.h * (y < 0 ? face.chin : 1) * R,
      z * face.d * (1 + 0.05 * bump) * R,
    );
  };
}

// surface point + outward normal for a direction (normal estimated numerically)
function frameOf(deform, dir) {
  const d = dir.clone().normalize();
  const pos = deform(d);
  const up = Math.abs(d.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0);
  const t1 = V().crossVectors(d, up).normalize();
  const t2 = V().crossVectors(d, t1).normalize();
  const e = 0.01;
  const p1 = deform(d.clone().addScaledVector(t1, e).normalize());
  const p2 = deform(d.clone().addScaledVector(t2, e).normalize());
  const normal = V().crossVectors(p1.sub(pos), p2.sub(pos)).normalize();
  if (normal.dot(pos) < 0) normal.negate();
  return { pos, normal };
}

function orient(obj, normal, roll = 0) {
  obj.quaternion.setFromUnitVectors(V(0, 0, 1), normal);
  if (roll) obj.rotateZ(roll);
}

// shell over the head: mask(dir) 0..1 selects the region, scale(dir) its volume.
// Vertices outside the mask sink inside the head, so edges meet the skin cleanly.
function shell(deform, mask, scale, material, segW = 72, segH = 54) {
  const g = new THREE.SphereGeometry(1, segW, segH);
  const pos = g.attributes.position;
  const keep = new Float32Array(pos.count);
  const d = V(), p = V();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const m = mask(d);
    keep[i] = m;
    deform(d, p).multiplyScalar(lerp(0.955, scale(d), m));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  // drop triangles fully outside the mask: less overdraw, no hidden z-fighting
  const idx = g.index.array, out = [];
  for (let i = 0; i < idx.length; i += 3) {
    if (keep[idx[i]] > 0.01 || keep[idx[i + 1]] > 0.01 || keep[idx[i + 2]] > 0.01) out.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(out);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

// hairline threshold interpolated front → side → back (dir.y units)
const around = (d, front, side, back) => {
  const t = (1 - d.z / Math.hypot(d.x, d.z || 1e-6)) / 2;
  return t < 0.5 ? lerp(front, side, t * 2) : lerp(side, back, (t - 0.5) * 2);
};

const HAIR = {
  rasati:       { line: [0.62, 0.22, -0.40], scale: 1.025 },
  corti_lisci:  { line: [0.56, 0.14, -0.46], scale: 1.07, top: 0.05 },
  corti_ricci:  { line: [0.56, 0.14, -0.46], scale: 1.05, curls: true },
  ciuffo:       { line: [0.58, 0.14, -0.46], scale: 1.065, top: 0.04, quiff: true },
  medi:         { line: [0.50, -0.30, -0.62], scale: 1.08, top: 0.03, flare: 0.05, part: true },
  caschetto:    { line: [0.34, -0.58, -0.7], scale: 1.075, top: 0.015, flare: 0.11, part: true },
  lunghi_lisci: { line: [0.48, -0.70, -0.80], scale: 1.08, top: 0.02, flare: 0.04, long: true, part: true },
  lunghi_mossi: { line: [0.46, -0.70, -0.80], scale: 1.1, top: 0.03, flare: 0.06, long: true, waves: true, part: true },
  raccolti:     { line: [0.55, 0.06, -0.36], scale: 1.045, bun: true },
  coda:         { line: [0.55, 0.06, -0.36], scale: 1.045, tail: true },
  stempiato:    { line: [0.95, -0.08, -0.42], cut: [0.2, 0.36, 0.5], scale: 1.07 },
  calvo:        null,
};

export const SCHEMA_DEFAULT = {
  viso: { forma: 'ovale', guance: 'normali', carnagione: 3 },
  occhi: { forma: 'tondi', colore: 'marrone', ciglia: false },
  sopracciglia: { tipo: 'medie', colore: 'castano' },
  naso: 'medio', bocca: 'sorriso',
  capelli: { stile: 'corti_lisci', colore: 'castano', grigio: 0 },
  barba: { tipo: 'nessuna', colore: 'castano', grigio: 0 },
  occhiali: { tipo: 'nessuno', colore: 'nero' },
  corpo: { corporatura: 'media', altezza: 'media' },
  abito: { tipo: 'pigiama', colore: 'rosso_natale', secondario: 'bianco', fantasia: 'quadri' },
  accessorio: 'nessuno', animazione: 'calmo',
};

const merge = (base, over) => {
  const out = structuredClone(base);
  for (const [k, v] of Object.entries(over || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...out[k], ...v } : v;
  }
  return out;
};

/**
 * @param {object} cfg   statuina JSON (see data/avatar-schema.json)
 * @param {object} pal   palettes from the schema
 * @param {object} opts  { santaHat: boolean }
 */
export function buildFigurine(cfg, pal, opts = {}) {
  const c = merge(SCHEMA_DEFAULT, cfg);
  const skinHex = pal.carnagioni[(c.viso.carnagione || 3) - 1];
  const hairCol = (name, grey) => mix(pal.colori_capelli[name] || '#5c3d27', '#ecebe6', grey || 0);
  const cloth = (name) => pal.colori_abiti[name] || '#b3202a';

  const mat = {
    skin: new THREE.MeshPhysicalMaterial({ color: skinHex, roughness: 0.58, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ff8f73'), clearcoat: 0.08 }),
    hair: new THREE.MeshPhysicalMaterial({ color: hairCol(c.capelli.colore, c.capelli.grigio), roughness: 0.42, sheen: 0.45, sheenRoughness: 0.3, sheenColor: hairCol(c.capelli.colore, c.capelli.grigio).lerp(new THREE.Color('#ffffff'), 0.5), clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    beard: new THREE.MeshPhysicalMaterial({ color: hairCol(c.barba.colore, c.barba.grigio), roughness: 0.6, sheen: 0.6, sheenRoughness: 0.5 }),
    brow: new THREE.MeshStandardMaterial({ color: hairCol(c.sopracciglia.colore, 0).multiplyScalar(0.9), roughness: 0.7 }),
    sclera: new THREE.MeshPhysicalMaterial({ color: '#fbf8f3', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }),
    dark: new THREE.MeshStandardMaterial({ color: '#1d1411', roughness: 0.6 }),
    mouth: new THREE.MeshStandardMaterial({ color: '#5a1d20', roughness: 0.7 }),
    white: new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.5 }),
    pink: new THREE.MeshStandardMaterial({ color: '#d9686e', roughness: 0.6 }),
  };

  // outer group is positioned by the scene; the inner one is moved by the animations
  const outer = new THREE.Group();
  outer.name = 'figurine';
  const root = new THREE.Group();
  outer.add(root);
  const rig = { root, lids: [] };

  // ---------- body ----------
  const girth = { esile: 0.84, media: 1, robusta: 1.2 }[c.corpo.corporatura] ?? 1;
  const legH = { bassa: 0.22, media: 0.27, alta: 0.33 }[c.corpo.altezza] ?? 0.27;
  const torsoH = { bassa: 0.6, media: 0.66, alta: 0.72 }[c.corpo.altezza] ?? 0.66;
  const gl = Math.sqrt(girth);
  const pajama = c.abito.tipo === 'pigiama';
  const c1 = cloth(c.abito.colore), c2 = cloth(c.abito.secondario);

  const topTex = fabricTexture(c.abito.tipo, c.abito.fantasia, c1, c2);
  topTex.repeat.set(3, 1.2);
  const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.92 });
  const sleeveTex = fabricTexture(c.abito.tipo, c.abito.fantasia, c1, c2);
  sleeveTex.repeat.set(1, 1.2);
  const sleeveMat = new THREE.MeshStandardMaterial({ map: sleeveTex, roughness: 0.92 });
  const pantsTex = pajama
    ? fabricTexture('pigiama', c.abito.fantasia, c1, c2)
    : fabricTexture('pigiama', 'quadri', '#2f3446', '#4a5068');
  pantsTex.repeat.set(1, 1);
  const pantsMat = new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.95 });
  const trimMat = new THREE.MeshStandardMaterial({ color: pajama ? c2 : c2, roughness: 0.9 });

  const hipY = 0.09 + legH + 0.05;
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.12 * gl, hipY, 0);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.1 * gl, legH, 8, 18), pantsMat);
    m.position.y = -legH / 2 - 0.02;
    leg.add(m);
    // slippers with a pompom: it's the 25th morning
    const slip = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), trimMat);
    slip.scale.set(0.11 * gl, 0.07, 0.17);
    slip.position.set(0, -hipY + 0.065, 0.045);
    leg.add(slip);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), mat.white);
    pom.position.set(0, -hipY + 0.12, 0.17);
    leg.add(pom);
    root.add(leg);
    legs.push(leg);
  }
  rig.legL = legs[0]; rig.legR = legs[1];

  const upper = new THREE.Group();
  upper.position.y = hipY - 0.04;
  root.add(upper);
  rig.upper = upper;

  const baseR = 0.32 * girth;
  const belly = 1 + (girth - 1) * 0.6;
  const prof = [[0.0, 0], [0.92, 0], [1.0, 0.1], [1.03 * belly, 0.36], [1.0, 0.6], [0.88, 0.8], [0.6, 0.94], [0.28, 1.0], [0.0, 1.0]];
  const torso = new THREE.Mesh(
    new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r * baseR, y * torsoH)), 48),
    topMat,
  );
  torso.scale.z = 0.84;
  upper.add(torso);
  rig.torso = torso;
  const frontZ = (f) => {           // front surface z at height fraction f
    for (let i = 1; i < prof.length; i++) {
      if (prof[i][1] >= f) {
        const t = (f - prof[i - 1][1]) / (prof[i][1] - prof[i - 1][1] || 1);
        return lerp(prof[i - 1][0], prof[i][0], t) * baseR * 0.84;
      }
    }
    return 0;
  };

  // collar ribbing + neck
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13 * gl, 0.04, 10, 28), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = torsoH * 0.96;
  collar.scale.set(1, 0.84, 1);
  upper.add(collar);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 16), mat.skin);
  neck.position.y = torsoH + 0.02;
  upper.add(neck);

  if (pajama) {               // buttons on the placket
    for (const f of [0.3, 0.52, 0.74]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), mat.white);
      b.scale.z = 0.5;
      b.position.set(0, f * torsoH, frontZ(f) + 0.005);
      upper.add(b);
    }
  }

  // arms
  const armLen = 0.3 + (torsoH - 0.6) * 0.5;
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * baseR * 0.92, torsoH * 0.8, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.075 * gl, armLen, 8, 16), sleeveMat);
    sleeve.position.y = -armLen / 2 - 0.02;
    arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.07 * gl, 0.022, 8, 20), trimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -armLen - 0.04;
    arm.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), mat.skin);
    hand.position.y = -armLen - 0.1;
    arm.add(hand);
    arm.userData = { side: s, rest: { x: 0, z: s * 0.3 }, hand: hand.position.clone() };
    arm.rotation.z = s * 0.3;
    upper.add(arm);
    arms.push(arm);
  }
  rig.armL = arms[0]; rig.armR = arms[1];

  // ---------- head ----------
  const head = new THREE.Group();
  head.position.y = torsoH + R * 0.86;
  upper.add(head);
  rig.head = head;

  const face = FACES[c.viso.forma] || FACES.ovale;
  const deform = makeDeform(face, c.viso.guance === 'piene' ? 1 : 0);
  const headGeo = new THREE.SphereGeometry(1, 72, 54);
  {
    const p = headGeo.attributes.position, d = V(), o = V();
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize();
      deform(d, o);
      p.setXYZ(i, o.x, o.y, o.z);
    }
    headGeo.computeVertexNormals();
  }
  head.add(new THREE.Mesh(headGeo, mat.skin));

  // ears
  for (const s of [-1, 1]) {
    const { pos, normal } = frameOf(deform, dirFrom(s * 1.5, -0.08));
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), mat.skin);
    ear.scale.set(0.05, 0.085, 0.04);
    ear.position.copy(pos).addScaledVector(normal, 0.01);
    orient(ear, normal);
    head.add(ear);
  }

  // eyes: big, glossy, with an iris cap, catchlight and eyelids (that blink)
  const EYES = {
    tondi:      { r: 0.105, lid: -1.05, low: 0.65 },
    mandorla:   { r: 0.098, lid: -0.72, low: 0.28 },
    piccoli:    { r: 0.08,  lid: -0.85, low: 0.5 },
    sorridenti: { r: 0.1,   lid: -0.9,  low: -0.08 },
  };
  const ey = EYES[c.occhi.forma] || EYES.tondi;
  const eyeEl = -0.05, eyeAz = 0.36;
  const eyeCenters = [];
  const irisMat = new THREE.MeshPhysicalMaterial({ map: irisTexture(pal.colori_occhi[c.occhi.colore] || '#5a3a22'), roughness: 0.15, clearcoat: 1 });
  for (const s of [-1, 1]) {
    const { pos, normal } = frameOf(deform, dirFrom(s * eyeAz, eyeEl));
    const eye = new THREE.Group();
    eye.position.copy(pos).addScaledVector(normal, -ey.r * 0.5);
    eye.rotation.y = s * 0.07;           // look forward, slightly apart (no cross-eyes)
    head.add(eye);
    eyeCenters.push(eye.position.clone());

    eye.add(new THREE.Mesh(new THREE.SphereGeometry(ey.r, 32, 24), mat.sclera));
    const iris = new THREE.Mesh(new THREE.SphereGeometry(ey.r * 1.012, 32, 12, 0, Math.PI * 2, 0, 0.72), irisMat);
    iris.rotation.x = Math.PI / 2;
    eye.add(iris);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(ey.r * 0.17, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    glint.position.set(-ey.r * 0.3, ey.r * 0.36, ey.r * 0.93);
    eye.add(glint);

    const lid = new THREE.Group();
    lid.rotation.x = ey.lid;
    lid.add(new THREE.Mesh(new THREE.SphereGeometry(ey.r * 1.06, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat.skin));
    // lash line: thin always (gives the "animated" outline), thick with ciglia
    const lashR = ey.r * (c.occhi.ciglia ? 0.1 : 0.05);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(ey.r * 1.06, lashR, 6, 28, Math.PI), mat.dark);
    lash.rotation.x = Math.PI / 2;
    lid.add(lash);
    if (c.occhi.ciglia) {
      const flick = new THREE.Mesh(new THREE.ConeGeometry(lashR * 1.1, ey.r * 0.5, 6), mat.dark);
      flick.position.set(s * ey.r * 1.02, ey.r * 0.08, ey.r * 0.25);
      flick.rotation.z = -s * 1.1;
      lid.add(flick);
    }
    lid.userData.open = ey.lid;
    eye.add(lid);
    rig.lids.push(lid);

    const low = new THREE.Mesh(new THREE.SphereGeometry(ey.r * 1.05, 32, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat.skin);
    low.rotation.x = ey.low;
    eye.add(low);
  }

  // eyebrows: tubes lying on the forehead
  const browR = { sottili: 0.011, medie: 0.017, folte: 0.027, arcuate: 0.014 }[c.sopracciglia.tipo] ?? 0.017;
  const arch = c.sopracciglia.tipo === 'arcuate' ? 0.06 : c.sopracciglia.tipo === 'folte' ? 0.0 : 0.03;
  for (const s of [-1, 1]) {
    const pts = [[0.15, 0.17], [0.34, 0.22 + arch], [0.52, 0.15]].map(([az, el]) => {
      const { pos, normal } = frameOf(deform, dirFrom(s * az, el + (ey.r - 0.1) * 0.6));
      return pos.addScaledVector(normal, 0.012 + browR * 0.5);
    });
    const curve = new THREE.CatmullRomCurve3(pts);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, browR, 8), mat.brow);
    if (c.sopracciglia.tipo === 'folte') brow.scale.set(1, 1.25, 1);
    head.add(brow);
    for (const p of [pts[0], pts[2]]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(browR, 8, 6), mat.brow);
      cap.position.copy(p);
      head.add(cap);
    }
  }

  // nose
  {
    const sz = { piccolo: [0.05, 0.042, 0.048], medio: [0.066, 0.056, 0.064], pronunciato: [0.08, 0.072, 0.1] }[c.naso] || [0.066, 0.056, 0.064];
    const { pos, normal } = frameOf(deform, dirFrom(0, -0.2));
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), mat.skin);
    nose.scale.set(...sz);
    nose.position.copy(pos).addScaledVector(normal, sz[2] * 0.35);
    orient(nose, normal);
    head.add(nose);
  }

  // mouth
  const mouthDir = dirFrom(0, -0.44);
  {
    const { pos, normal } = frameOf(deform, mouthDir);
    const m = new THREE.Group();
    // with a full beard the smile sits on the beard surface, not hidden under it
    const lift = c.barba.tipo === 'folta' ? 0.07 * R : c.barba.tipo === 'corta' ? 0.035 * R : 0;
    m.position.copy(pos).addScaledVector(normal, 0.006 + lift);
    orient(m, normal);
    head.add(m);
    const arc = (rho, span, tube) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(rho, tube, 8, 28, span), mat.mouth);
      t.rotation.z = -Math.PI / 2 - span / 2;
      t.position.y = rho;
      return t;
    };
    if (c.bocca === 'sorriso_aperto') {
      const g = new THREE.Group();
      const cav = new THREE.Mesh(new THREE.CircleGeometry(0.085, 28, Math.PI, Math.PI), mat.mouth);
      g.add(cav);
      const teeth = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.022), mat.white);
      teeth.position.set(0, -0.012, 0.001);
      g.add(teeth);
      const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.035, 18), mat.pink);
      tongue.scale.y = 0.6;
      tongue.position.set(0, -0.058, 0.001);
      g.add(tongue);
      g.scale.y = 0.78;
      g.position.y = 0.02;
      m.add(g);
    } else if (c.bocca === 'neutra') {
      m.add(arc(0.32, 0.4, 0.011));
    } else {
      m.add(arc(0.085, 1.9, 0.012));
    }
  }

  // cheeks blush
  for (const s of [-1, 1]) {
    const { pos, normal } = frameOf(deform, dirFrom(s * 0.56, -0.24));
    const blush = new THREE.Mesh(
      new THREE.PlaneGeometry(0.17, 0.12),
      new THREE.MeshBasicMaterial({ map: softDiscTexture('rgba(255,110,100,0.45)', 'rgba(255,110,100,0)'), transparent: true, depthWrite: false }),
    );
    blush.position.copy(pos).addScaledVector(normal, 0.006);
    orient(blush, normal);
    head.add(blush);
  }

  // ---------- hair ----------
  const hs = HAIR[c.capelli.stile];
  let hairScale = 1.0;
  if (hs) {
    hairScale = hs.scale;
    const e = 0.06;
    const mask = (d) => {
      let m = smooth(around(d, ...hs.line) - e, around(d, ...hs.line) + e, d.y);
      if (hs.cut) m *= 1 - smooth(around(d, ...hs.cut) - e, around(d, ...hs.cut) + e, d.y);
      return m;
    };
    const scale = (d) => {
      let s = hs.scale + (hs.top || 0) * Math.max(0, d.y);
      if (hs.flare) s += hs.flare * smooth(0.1, -0.7, d.y);
      if (hs.waves) s += 0.018 * Math.sin(d.y * 26 + Math.atan2(d.x, d.z) * 3);
      // side parting: a soft valley on the top-left, hair sweeps away from it
      if (hs.part) s -= 0.035 * Math.exp(-((d.x + 0.28) ** 2) / 0.004) * smooth(0.3, 0.8, d.y) * smooth(-0.6, 0.4, d.z);
      // strand grooves: breaks the "helmet" look
      if (hs.scale > 1.03) s += 0.007 * Math.sin(Math.atan2(d.x, d.z) * 34 + d.y * 6) * smooth(-0.9, 0.6, d.y);
      return s;
    };
    head.add(shell(deform, mask, scale, mat.hair));

    if (hs.quiff) {
      const q = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), mat.hair);
      const { pos } = frameOf(deform, dirFrom(0.12, 0.98));
      q.position.copy(pos).multiplyScalar(1.05);
      q.position.z += 0.08;
      q.scale.set(0.24, 0.12, 0.2);
      q.rotation.set(-0.45, 0, 0.15);
      head.add(q);
    }
    if (hs.curls) {
      const geo = new THREE.SphereGeometry(0.058, 12, 10);
      const dirs = [];
      const N = 260;
      for (let i = 0; i < N; i++) {          // fibonacci sphere
        const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
        const d = V(Math.cos(th) * r, y, Math.sin(th) * r);
        if (mask(d) > 0.7) dirs.push(d);
      }
      const inst = new THREE.InstancedMesh(geo, mat.hair, dirs.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      dirs.forEach((d, i) => {
        const p = deform(d).multiplyScalar(hs.scale + 0.02);
        const s = 0.85 + ((i * 37) % 10) / 30;
        m4.compose(p, q, V(s, s, s));
        inst.setMatrixAt(i, m4);
      });
      head.add(inst);
    }
    if (hs.bun) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 18), mat.hair);
      bun.position.copy(deform(dirFrom(Math.PI, 0.95))).multiplyScalar(1.18);
      head.add(bun);
    }
    if (hs.tail) {
      const tail = new THREE.Group();
      tail.position.copy(deform(dirFrom(Math.PI, 0.35))).multiplyScalar(1.02);
      const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.36, 8, 14), mat.hair);
      t.position.y = -0.2;
      tail.add(t);
      tail.rotation.x = 0.35;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 16), new THREE.MeshStandardMaterial({ color: '#b3202a' }));
      tie.rotation.x = Math.PI / 2;
      tail.add(tie);
      head.add(tail);
      rig.tail = tail;
    }
    if (hs.long) {
      const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.42, 10, 24), mat.hair);
      back.scale.set(1, 1, 0.42);
      back.position.set(0, -0.36, -0.2);
      if (hs.waves) {
        const p = back.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + 0.06 * Math.sin(p.getY(i) * 22)));
        back.geometry.computeVertexNormals();
      }
      head.add(back);
      for (const s of [-1, 1]) {
        const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.36, 8, 14), mat.hair);
        strand.position.set(s * 0.34, -0.42, 0.02);
        strand.rotation.z = s * 0.12;
        strand.scale.z = 0.7;
        head.add(strand);
      }
    }
  }

  // ---------- beard ----------
  if (c.barba.tipo !== 'nessuna') {
    const t = c.barba.tipo;
    const chinDir = dirFrom(0, -0.78);
    if (t === 'corta' || t === 'folta' || t === 'pizzetto') {
      const e = 0.05;
      const mask = t === 'pizzetto'
        ? (d) => 1 - smooth(0.2, 0.3, d.angleTo(chinDir))
        : (d) => {
            const top = around(d, -0.3, 0.12, -0.2);
            let m = 1 - smooth(top - e, top + e, d.y);
            m *= smooth(-0.35, 0.05, d.z / Math.hypot(d.x, d.z || 1e-6));
            return m;
          };
      const scale = t === 'folta' ? (d) => 1.07 + 0.1 * smooth(-0.45, -0.95, d.y) : () => 1.035;
      head.add(shell(deform, mask, scale, mat.beard));
    }
    if (t !== 'corta') {
      // moustache: two soft lobes drooping outwards
      const big = t === 'baffi' ? 1.2 : 1;
      for (const s of [-1, 1]) {
        const { pos, normal } = frameOf(deform, dirFrom(s * 0.13, -0.33));
        const lobe = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat.beard);
        lobe.scale.set(0.11 * big, 0.045 * big, 0.05);
        lobe.position.copy(pos).addScaledVector(normal, 0.03);
        orient(lobe, normal, -s * 0.32);
        head.add(lobe);
      }
    }
  }

  // ---------- glasses ----------
  if (c.occhiali.tipo !== 'nessuno') {
    const col = pal.colori_montatura[c.occhiali.colore] || '#1e1c1c';
    const frameMat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.3, metalness: c.occhiali.colore === 'oro' || c.occhiali.colore === 'argento' ? 0.8 : 0.1, clearcoat: 0.6 });
    const sun = c.occhiali.tipo === 'da_sole_in_testa';
    const lensMat = new THREE.MeshPhysicalMaterial({ color: sun ? '#1b1b22' : '#ffffff', transparent: true, opacity: sun ? 0.85 : 0.12, roughness: 0.05, clearcoat: 1, depthWrite: false });
    const g = new THREE.Group();
    const T = c.occhiali.tipo;
    const er = ey.r;
    const tube = T === 'grandi' ? 0.014 : 0.01;
    const shapeFor = () => {
      const sh = new THREE.Shape();
      if (T === 'tondi') { sh.absarc(0, 0, er * 1.32, 0, Math.PI * 2); return sh; }
      if (T === 'mezzaluna') {
        const r = er * 1.15;
        sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.absarc(0, 0, r, 0, -Math.PI, true); return sh;
      }
      const [w, h, k] = T === 'grandi' ? [er * 2.8, er * 2.3, 0.065] : sun ? [er * 2.6, er * 2.0, 0.05] : [er * 2.6, er * 1.75, 0.035];
      sh.moveTo(-w / 2 + k, -h / 2);
      sh.lineTo(w / 2 - k, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + k);
      sh.lineTo(w / 2, h / 2 - k); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - k, h / 2);
      sh.lineTo(-w / 2 + k, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - k);
      sh.lineTo(-w / 2, -h / 2 + k); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + k, -h / 2);
      return sh;
    };
    const sh = shapeFor();
    const pts = sh.getSpacedPoints(64).map((p) => V(p.x, p.y, 0));
    const ring = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, tube, 8, true);
    const lens = new THREE.ShapeGeometry(sh, 24);
    const halfW = new THREE.Box3().setFromPoints(pts).max.x;
    let inner = 0;
    for (const [i, s] of [-1, 1].entries()) {
      const e = eyeCenters[i];
      const ring1 = new THREE.Group();
      ring1.position.set(e.x, e.y + (T === 'mezzaluna' ? -er * 0.95 : 0), e.z + er + (T === 'mezzaluna' ? 0.07 : 0.035));
      ring1.rotation.y = s * 0.12;
      ring1.add(new THREE.Mesh(ring, frameMat));
      ring1.add(new THREE.Mesh(lens, lensMat));
      g.add(ring1);
      inner = Math.abs(e.x) - halfW;
      // temple arm back to the ear
      const armM = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.36), frameMat);
      armM.position.set(e.x + s * halfW * 0.97, ring1.position.y + 0.01, ring1.position.z - 0.18);
      armM.rotation.y = -s * 0.22;
      g.add(armM);
    }
    const ez = eyeCenters[0].z + er + (T === 'mezzaluna' ? 0.07 : 0.035);
    const by = eyeCenters[0].y + (T === 'mezzaluna' ? -er * 0.95 : er * 0.25);
    const bridge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-inner - 0.005, by, ez), V(0, by + 0.025, ez + 0.012), V(inner + 0.005, by, ez)), 12, tube * 0.9, 6), frameMat);
    g.add(bridge);
    if (sun) {        // sunglasses pushed up on the head
      g.position.set(0, R * 0.62 + (hairScale - 1) * R, -0.1);
      g.rotation.x = -0.75;
    }
    head.add(g);
  }

  // ---------- accessories ----------
  const holding = c.accessorio === 'tazza' || c.accessorio === 'libro';
  const acc = c.accessorio;
  if (acc === 'cerchietto_renna') {
    const brown = new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.7 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(R * hairScale * 1.02, 0.018, 8, 40, Math.PI), new THREE.MeshStandardMaterial({ color: '#b3202a', roughness: 0.5 }));
    band.position.y = 0.02; band.rotation.y = 0; band.rotation.x = -0.25;
    head.add(band);
    for (const s of [-1, 1]) {
      const base = V(s * R * 0.62, R * hairScale * 0.82, 0);
      const mk = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, r, 8), brown);
      head.add(mk([base, base.clone().add(V(s * 0.08, 0.14, 0)), base.clone().add(V(s * 0.12, 0.3, -0.02))], 0.022));
      head.add(mk([base.clone().add(V(s * 0.07, 0.12, 0)), base.clone().add(V(s * 0.0, 0.22, 0.02))], 0.016));
      head.add(mk([base.clone().add(V(s * 0.11, 0.22, -0.01)), base.clone().add(V(s * 0.2, 0.3, 0))], 0.015));
      for (const p of [base.clone().add(V(s * 0.12, 0.3, -0.02)), base.clone().add(V(s * 0.0, 0.22, 0.02)), base.clone().add(V(s * 0.2, 0.3, 0))]) {
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), brown);
        tip.position.copy(p); head.add(tip);
      }
    }
  }
  if (acc === 'berretto') {
    const tex = fabricTexture('maglione_buffo', 'righe', c2, c1);
    tex.repeat.set(4, 2);
    const hatMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
    const s0 = Math.max(hairScale, 1.04) + 0.04;
    head.add(shell(deform, (d) => smooth(0.3, 0.4, d.y), () => s0, hatMat, 48, 36));
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(R * 0.92 * s0 * face.w, 0.05, 10, 36), hatMat);
    cuff.rotation.x = Math.PI / 2; cuff.position.y = R * 0.36 * face.h; cuff.scale.y = face.d / face.w;
    head.add(cuff);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14), mat.white);
    pom.position.y = R * face.h * s0 + 0.06;
    head.add(pom);
  }
  if (acc === 'sciarpa') {
    const sm = new THREE.MeshStandardMaterial({ map: fabricTexture('maglione_buffo', 'righe', c2, '#b3202a'), roughness: 0.95 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.15 * gl, 0.06, 12, 28), sm);
    wrap.rotation.x = Math.PI / 2; wrap.position.y = torsoH * 0.98; wrap.scale.y = 0.85;
    upper.add(wrap);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.03), sm);
    tail.position.set(0.1, torsoH * 0.72, frontZ(0.75) + 0.04); tail.rotation.z = 0.12;
    upper.add(tail);
  }
  if (acc === 'collana') {
    const n = 22, bead = new THREE.SphereGeometry(0.018, 10, 8);
    const pearls = new THREE.InstancedMesh(bead, new THREE.MeshPhysicalMaterial({ color: '#f4efe6', roughness: 0.2, clearcoat: 1, sheen: 1 }), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const drop = Math.max(0, Math.cos(a)) * 0.06;   // hangs lower at the front
      m4.makeTranslation(Math.sin(a) * 0.19 * gl, torsoH * 0.9 - drop, Math.cos(a) * 0.17 * gl);
      pearls.setMatrixAt(i, m4);
    }
    upper.add(pearls);
  }
  if (holding) {
    const arm = rig.armL;
    arm.userData.rest = { x: -1.05, z: -0.15 };
    arm.rotation.set(-1.05, 0, -0.15);
    const item = new THREE.Group();
    item.position.copy(arm.userData.hand).add(V(0, -0.02, 0.05));
    if (acc === 'tazza') {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.12, 20), new THREE.MeshPhysicalMaterial({ color: '#b3202a', roughness: 0.3, clearcoat: 1 }));
      cup.rotation.x = 1.05;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16), cup.material);
      handle.position.set(0.07, 0, 0); handle.rotation.y = Math.PI / 2;
      cup.add(handle);
      const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.058, 20), new THREE.MeshStandardMaterial({ color: '#4a2c1a' }));
      coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.055;
      cup.add(coffee);
      item.add(cup);
    } else {
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.045), [mat.white, mat.white, mat.white, mat.white,
        new THREE.MeshStandardMaterial({ color: '#1f5a3c' }), new THREE.MeshStandardMaterial({ color: '#1f5a3c' })]);
      book.rotation.x = 1.05 - Math.PI / 2;
      item.add(book);
    }
    arm.add(item);
  }

  // Santa hat: worn by those who joined (status, not identity)
  if (opts.santaHat) {
    const H = 0.62;
    const hatGeo = new THREE.LatheGeometry(
      Array.from({ length: 12 }, (_, i) => { const t = i / 11; return new THREE.Vector2(R * 1.04 * (1 - t) ** 1.25 * Math.max(hairScale, 1), t * H); }), 32);
    const p = hatGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / H;
      p.setZ(i, p.getZ(i) - 0.32 * t * t);       // floppy tip falls backwards
      p.setY(i, p.getY(i) * (1 - 0.25 * t * t));
    }
    hatGeo.computeVertexNormals();
    const hat = new THREE.Group();
    hat.position.y = R * face.h * 0.42 + (hairScale - 1) * R;
    hat.rotation.x = -0.12;
    hat.add(new THREE.Mesh(hatGeo, new THREE.MeshPhysicalMaterial({ color: '#c0182a', roughness: 0.75, sheen: 1, sheenColor: new THREE.Color('#ff6b6b') })));
    const fur = new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 1 });
    const brim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02 * Math.max(hairScale, 1), 0.065, 12, 40), fur);
    brim.rotation.x = Math.PI / 2;
    hat.add(brim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), fur);
    pom.position.set(0, H * 0.75, -0.32);
    hat.add(pom);
    head.add(hat);
    rig.hat = hat;
  }

  outer.userData = {
    config: c, rig,
    height: hipY - 0.04 + torsoH + R * 0.86 + R * face.h * hairScale + (opts.santaHat ? 0.4 : 0),
    footprint: 0.3 * gl,
    anim: makeAnimator(rig, c.animazione, holding),
  };
  return outer;
}

// ---------- idle animations (presets chosen per person) ----------
function makeAnimator(rig, preset, holding) {
  const seed = Math.random() * 100;
  let nextBlink = 1 + Math.random() * 3, blinkT = -1;
  let surprise = 0;
  const setArm = (arm, x, z) => { arm.rotation.x = x; arm.rotation.z = z; };
  const rest = (arm) => arm.userData.rest;

  const api = {
    // short reaction used by the scene (tap, joined, drawn)
    poke() { surprise = 1; },
    update(time, dt) {
      const t = time + seed;
      const { upper, head, torso, armL, armR, legR, root } = rig;
      // breathing + gentle head motion for everyone
      torso.scale.y = 1 + 0.012 * Math.sin(t * 2.1);
      head.rotation.set(0.03 * Math.sin(t * 0.7), 0.12 * Math.sin(t * 0.45), 0.035 * Math.sin(t * 0.9));
      upper.rotation.set(0, 0, 0);
      root.position.y = 0;
      setArm(armL, rest(armL).x, rest(armL).z + (holding ? 0 : -0.03 * Math.sin(t * 1.3)));
      setArm(armR, rest(armR).x, rest(armR).z + 0.03 * Math.sin(t * 1.3));
      legR.rotation.x = 0;

      switch (preset) {
        case 'saltellante': {
          const b = Math.abs(Math.sin(t * 3.2));
          root.position.y = 0.05 * b;
          upper.rotation.z = 0.03 * Math.sin(t * 3.2);
          if (!holding) setArm(armL, 0, -0.3 - 0.35 * b);
          setArm(armR, 0, 0.3 + 0.35 * b);
          break;
        }
        case 'braccia_conserte': {
          if (!holding) setArm(armL, -1.25, 0.75);
          setArm(armR, -1.15, -0.8);
          legR.rotation.x = -0.12 * Math.max(0, Math.sin(t * 6)) * (Math.sin(t * 0.8) > 0.3 ? 1 : 0);
          head.rotation.z += 0.06;
          break;
        }
        case 'saluta': {
          const on = (t % 5) < 2.2;                  // waves in bursts, not forever
          if (on) setArm(armR, 0, 2.55 + 0.28 * Math.sin(t * 9));
          upper.rotation.z = on ? -0.04 : 0;
          break;
        }
        case 'ride': {
          const on = (t % 4.5) < 1.4;
          if (on) {
            upper.rotation.x = -0.06 + 0.035 * Math.sin(t * 24);
            head.rotation.x -= 0.15;
            root.position.y = 0.012 * Math.abs(Math.sin(t * 24));
          }
          break;
        }
        case 'balla': {
          upper.rotation.z = 0.11 * Math.sin(t * 3);
          root.position.y = 0.025 * Math.abs(Math.sin(t * 6));
          if (!holding) setArm(armL, -0.4 + 0.4 * Math.sin(t * 3), -0.6);
          setArm(armR, -0.4 - 0.4 * Math.sin(t * 3), 0.6);
          break;
        }
        default:
          upper.rotation.z = 0.025 * Math.sin(t * 1.1);
      }

      // surprise hop (poke)
      if (surprise > 0) {
        surprise = Math.max(0, surprise - dt * 1.8);
        const k = Math.sin((1 - surprise) * Math.PI);
        root.position.y += 0.12 * k;
        setArm(armR, 0, 0.3 + 2.0 * k);
        if (!holding) setArm(armL, 0, -0.3 - 2.0 * k);
      }

      // blink
      nextBlink -= dt;
      if (nextBlink <= 0) { blinkT = 0; nextBlink = 2.5 + Math.random() * 3.5; }
      if (blinkT >= 0) {
        blinkT += dt;
        const k = blinkT < 0.07 ? blinkT / 0.07 : Math.max(0, 1 - (blinkT - 0.07) / 0.09);
        for (const lid of rig.lids) lid.rotation.x = lerp(lid.userData.open, 1.45, k);
        if (blinkT > 0.16) blinkT = -1;
      }
    },
  };
  return api;
}
