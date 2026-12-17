// Shared renderer/scene with "animated film" lighting: warm key, cool rim, soft env.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { softDiscTexture } from './patterns.js';

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  scene.add(new THREE.HemisphereLight('#fff3e3', '#6b7aa0', 0.7));
  const key = new THREE.DirectionalLight('#ffe0b8', 2.6);
  key.position.set(2.5, 4.5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#a8c6ff', 2.4);
  rim.position.set(-3.5, 3, -4);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#ffc9a8', 1.2);
  rim2.position.set(4, 2, -3);
  scene.add(rim2);
  const fill = new THREE.DirectionalLight('#ffd6c8', 0.45);
  fill.position.set(-3, 1, 3);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 1.6, 9);
  const target = new THREE.Vector3(0, 1.1, 0);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const tickers = new Set();
  const timer = new THREE.Timer();
  timer.connect(document);
  let running = true;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; });
  renderer.setAnimationLoop(() => {
    if (!running) return;
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05), t = timer.getElapsed();
    for (const fn of tickers) fn(t, dt);
    camera.lookAt(target);
    renderer.render(scene, camera);
  });

  return { renderer, scene, camera, target, onTick: (fn) => tickers.add(fn), offTick: (fn) => tickers.delete(fn) };
}

export function contactShadow(radius, opacity = 0.5) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: softDiscTexture('rgba(60,25,35,1)', 'rgba(60,25,35,0)'), transparent: true, opacity, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.scale.setScalar(radius * 2.6);
  m.position.y = 0.004;
  m.renderOrder = -1;
  return m;
}

// snowy round stage for the line-up view
export function snowStage(radius = 2.4) {
  const g = new THREE.Group();
  const prof = [[0, 0], [radius * 0.98, 0], [radius, 0.04], [radius * 1.0, 0.12], [radius * 0.96, 0.17], [0, 0.17]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const snow = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshPhysicalMaterial({ color: '#fdfbf7', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#cfe2ff') }));
  snow.position.y = -0.17;
  g.add(snow);
  const wood = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.08, 0.28, 96), new THREE.MeshStandardMaterial({ color: '#4f2416', roughness: 0.5 }));
  wood.position.y = -0.31;
  g.add(wood);
  const gold = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.06, 0.025, 8, 96), new THREE.MeshStandardMaterial({ color: '#d4a84a', metalness: 0.9, roughness: 0.25 }));
  gold.rotation.x = Math.PI / 2;
  gold.position.y = -0.18;
  g.add(gold);
  return g;
}
