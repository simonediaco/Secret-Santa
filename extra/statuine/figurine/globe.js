// The family snow globe: glass dome, wooden base, little village, falling snow.
// Figurines are placed on slots; shake() whips up a snowstorm.
import * as THREE from 'three';
import { softDiscTexture } from './patterns.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function house(color, roof) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.45), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  body.position.y = 0.21;
  g.add(body);
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.42, 0.32, 4, 1), new THREE.MeshStandardMaterial({ color: roof, roughness: 0.7 }));
  r.rotation.y = Math.PI / 4;
  r.position.y = 0.58;
  r.scale.set(1, 1, 0.82);
  g.add(r);
  const snowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.3, 0.14, 4, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
  snowCap.rotation.y = Math.PI / 4;
  snowCap.position.y = 0.7;
  g.add(snowCap);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffb347', emissiveIntensity: 1.6 }));
  win.position.set(0, 0.24, 0.226);
  g.add(win);
  g.userData.window = win;
  return g;
}

function tree(h = 1) {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: '#1f5a3c', roughness: 0.75 });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.34 - i * 0.08, 0.42, 20), green);
    c.position.y = 0.3 + i * 0.24;
    g.add(c);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffbf3a', emissiveIntensity: 1.4 }));
  star.position.y = 1.02;
  g.add(star);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.15, 10), new THREE.MeshStandardMaterial({ color: '#6b4a33' }));
  trunk.position.y = 0.07;
  g.add(trunk);
  g.scale.setScalar(h);
  return g;
}

export function createGlobe({ radius = 1.6, flakes = 900 } = {}) {
  const globe = new THREE.Group();
  const groundY = -radius * 0.42;
  const inner = new THREE.Group();          // everything inside the glass
  globe.add(inner);

  // base
  const rimR = Math.sqrt(radius * radius - groundY * groundY);
  const prof = [[0, 0.02], [rimR * 1.02, 0.02], [rimR * 1.06, -0.04], [rimR * 1.1, -0.42], [rimR * 1.16, -0.5], [rimR * 1.12, -0.62], [0, -0.62]]
    .reverse()   // bottom → top, so lathe normals face outwards
    .map(([x, y]) => new THREE.Vector2(x, y));
  const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshStandardMaterial({ color: '#3a170d', roughness: 0.55, envMapIntensity: 0.5 }));
  base.position.y = groundY - 0.09;
  globe.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(rimR * 1.04, 0.045, 10, 96), new THREE.MeshStandardMaterial({ color: '#d4a84a', metalness: 0.9, roughness: 0.25 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = groundY - 0.07;
  const ring2 = ring.clone();
  ring2.geometry = new THREE.TorusGeometry(rimR * 1.15, 0.03, 10, 96);
  ring2.position.y = groundY - 0.58;
  globe.add(ring2);
  globe.add(ring);

  // snowy ground: a gently bumpy disc
  const gGeo = new THREE.CircleGeometry(Math.sqrt(radius * radius - groundY * groundY) * 0.995, 96, 0, Math.PI * 2);
  gGeo.rotateX(-Math.PI / 2);
  const gp = gGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    gp.setY(i, 0.04 * Math.sin(x * 3.1) * Math.cos(z * 2.7) + 0.03 * Math.sin(x * 7 + z * 5));
  }
  gGeo.computeVertexNormals();
  const ground = new THREE.Mesh(gGeo, new THREE.MeshPhysicalMaterial({ color: '#fdfbf7', roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#d6e6ff') }));
  ground.position.y = groundY + 0.03;
  inner.add(ground);

  // village at the back
  const houses = [];
  [[-0.85, -0.75, '#e9d3b0', '#a3332a', -0.4], [0.0, -1.05, '#cfe0e8', '#2d4f8f', 0], [0.85, -0.75, '#f0e2c4', '#1f5a3c', 0.4]].forEach(([x, z, c, r, ry]) => {
    const h = house(c, r);
    h.position.set(x, groundY, z);
    h.rotation.y = ry;
    h.scale.setScalar(0.85);
    inner.add(h);
    houses.push(h);
  });
  const t1 = tree(0.95); t1.position.set(-0.4, groundY, -1.0); inner.add(t1);
  const t2 = tree(0.7); t2.position.set(0.45, groundY, -1.15); inner.add(t2);
  const bigTree = tree(1.25); bigTree.position.set(0, groundY, -0.45); bigTree.visible = false; inner.add(bigTree);

  // glass: no refraction (washes colours out and is heavy on phones).
  // A fresnel shell (bright edges, clear centre) + a faint reflective layer for highlights.
  const glassGeo = new THREE.SphereGeometry(radius, 96, 64, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const glass = new THREE.Mesh(glassGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color('#dcecff') } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 tint; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.6); gl_FragColor = vec4(tint, 0.55 * f); }`,
  }));
  glass.renderOrder = 2;
  globe.add(glass);
  const shine = new THREE.Mesh(glassGeo, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.06, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 2.2, depthWrite: false }));
  shine.renderOrder = 3;
  globe.add(shine);

  // frost (closed phase): a milky layer we fade in
  const frost = new THREE.Mesh(glassGeo, new THREE.MeshPhysicalMaterial({ color: '#eef4ff', roughness: 1, transparent: true, opacity: 0, depthWrite: false }));
  frost.scale.setScalar(1.003);
  frost.renderOrder = 4;
  globe.add(frost);

  // snow
  const pos = new Float32Array(flakes * 3);
  const vel = new Float32Array(flakes * 3);
  const r2 = (radius * 0.94) ** 2;
  const spawn = (i, anywhere) => {
    let x, y, z;
    do {
      x = (Math.random() * 2 - 1) * radius; z = (Math.random() * 2 - 1) * radius;
      y = anywhere ? groundY + Math.random() * (radius - groundY) : radius * 0.85;
    } while (x * x + y * y + z * z > r2);
    pos.set([x, y, z], i * 3);
    vel.set([0, -(0.08 + Math.random() * 0.12), 0], i * 3);
  };
  for (let i = 0; i < flakes; i++) spawn(i, true);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snow = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.05, map: softDiscTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false, sizeAttenuation: true }));
  inner.add(snow);

  // figurine slots: rows on arcs, front row lower/closer
  let figures = [];
  const layout = (scale) => {
    const n = figures.length;
    const rows = n <= 4 ? [n] : n <= 10 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [Math.ceil(n / 3), Math.ceil(n / 3), n - 2 * Math.ceil(n / 3)];
    let k = 0;
    rows.forEach((count, row) => {
      const z = 0.55 - row * 0.42;
      const span = Math.min(2.2, 0.55 * count) * (1 - row * 0.08);
      for (let i = 0; i < count; i++, k++) {
        const f = figures[k];
        const x = count === 1 ? 0 : -span / 2 + (span * i) / (count - 1);
        f.position.set(x + (row % 2 ? 0.12 : 0), groundY, z - Math.abs(x) * 0.18);
        f.rotation.y = -x * 0.25;
        f.scale.setScalar(scale);
      }
    });
  };

  let storm = 0;
  const api = {
    group: globe, inner, glass, frost, groundY, radius, houses, bigTree,
    setFigures(list, scale = 0.42) {
      figures.forEach((f) => inner.remove(f));
      figures = list;
      figures.forEach((f) => inner.add(f));
      layout(scale);
    },
    shake(power = 1) { storm = Math.min(2, storm + power); },
    get storm() { return storm; },
    update(t, dt) {
      const p = sGeo.attributes.position.array;
      const swirl = storm;
      for (let i = 0; i < flakes; i++) {
        const j = i * 3;
        let x = p[j], y = p[j + 1], z = p[j + 2];
        if (swirl > 0.02) {
          // vortex around the vertical axis + lift
          const a = 2.2 * swirl * dt;
          const nx = x * Math.cos(a) - z * Math.sin(a), nz = x * Math.sin(a) + z * Math.cos(a);
          x = nx; z = nz;
          y += (Math.sin(t * 3 + i) * 0.9 + 0.4) * swirl * dt;
        }
        y += vel[j + 1] * dt * (1 - Math.min(swirl, 1) * 0.6);
        x += Math.sin(t * 0.6 + i * 0.37) * 0.03 * dt;
        if (y < groundY + 0.02 || x * x + y * y + z * z > r2) { spawn(i, swirl > 0.3); continue; }
        p[j] = x; p[j + 1] = y; p[j + 2] = z;
      }
      sGeo.attributes.position.needsUpdate = true;
      storm = Math.max(0, storm - dt * 0.45);
      inner.rotation.z = Math.sin(t * 40) * 0.02 * Math.min(storm, 1);
      figures.forEach((f) => f.userData.anim?.update(t, dt));
      houses.forEach((h, i) => { h.userData.window.material.emissiveIntensity = 1.3 + 0.4 * Math.sin(t * 2 + i); });
    },
  };
  return api;
}
