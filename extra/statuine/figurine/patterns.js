// Procedural fabric textures (pajamas, ugly sweaters) drawn on a canvas.
import * as THREE from 'three';

const cache = new Map();
const S = 512;

function knit(ctx, alpha = 0.10) {
  // little "V" stitches: reads as wool from a distance
  const step = 16;
  ctx.lineWidth = 2;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 3); ctx.lineTo(x + step / 2, y + step - 2); ctx.lineTo(x + step - 2, y + 3);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.8})`;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 1); ctx.lineTo(x + step / 2, y + step - 5);
      ctx.stroke();
    }
  }
}

function flannel(ctx) {
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function snowflake(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.8);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.25, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function tree(ctx, x, y, h) {
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * 0.28, w = h * (0.28 + i * 0.12);
    ctx.moveTo(x, top); ctx.lineTo(x - w, top + h * 0.42); ctx.lineTo(x + w, top + h * 0.42); ctx.closePath();
  }
  ctx.fill();
  ctx.fillRect(x - h * 0.06, y - h * 0.02, h * 0.12, h * 0.14);
}

function reindeer(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2); ctx.fill();          // body
  ctx.beginPath(); ctx.ellipse(20, -16, 6, 5, -0.4, 0, Math.PI * 2); ctx.fill();      // head
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(19, -13); ctx.stroke();             // neck
  [-12, -5, 8, 14].forEach((lx) => { ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx, 20); ctx.stroke(); });
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(19, -20); ctx.lineTo(14, -32); ctx.moveTo(16, -26); ctx.lineTo(10, -28);
  ctx.moveTo(22, -20); ctx.lineTo(26, -32); ctx.moveTo(24, -27); ctx.lineTo(30, -29); ctx.stroke();
  ctx.restore();
}

function draw(kind, fantasia, c1, c2) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = c1; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = c2; ctx.strokeStyle = c2;

  switch (fantasia) {
    case 'righe':
      for (let y = 0; y < S; y += 64) ctx.fillRect(0, y, S, 26);
      break;
    case 'quadri': {
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < S; i += 128) { ctx.fillRect(i, 0, 48, S); ctx.fillRect(0, i, S, 48); }
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff';
      for (let i = 64; i < S; i += 128) { ctx.fillRect(i, 0, 6, S); ctx.fillRect(0, i, S, 6); }
      ctx.globalAlpha = 1;
      break;
    }
    case 'pois':
      for (let y = 0; y < S; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < S + 32; x += 64) {
        ctx.beginPath(); ctx.arc(x, y + 32, 11, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'fiocchi':
      ctx.lineWidth = 5;
      for (let y = 0; y < S; y += 128) for (let x = (y / 128) % 2 ? 64 : 0; x < S + 64; x += 128) snowflake(ctx, x, y + 64, 30);
      break;
    case 'alberi':
      ctx.fillRect(0, 40, S, 14); ctx.fillRect(0, S - 54, S, 14);
      for (let x = 32; x < S; x += 96) tree(ctx, x, 330, 150);
      ctx.lineWidth = 4;
      for (let x = 80; x < S; x += 96) snowflake(ctx, x, 140, 14);
      break;
    case 'renne': {
      // classic ugly-sweater bands: zigzag, reindeer row, snowflake row
      ctx.fillRect(0, 0, S, 36);
      ctx.beginPath(); ctx.moveTo(0, 36);
      for (let x = 0; x <= S; x += 32) ctx.lineTo(x + 16, 60), ctx.lineTo(x + 32, 36);
      ctx.fill();
      for (let x = 50; x < S; x += 128) reindeer(ctx, x, 200, 2.2);
      ctx.lineWidth = 5;
      for (let x = 32; x < S; x += 64) snowflake(ctx, x, 340, 16);
      ctx.beginPath(); ctx.moveTo(0, S - 70);
      for (let x = 0; x <= S; x += 32) ctx.lineTo(x + 16, S - 94), ctx.lineTo(x + 32, S - 70);
      ctx.lineTo(S, S); ctx.lineTo(0, S); ctx.fill();
      break;
    }
    case 'rombi': {
      const w = 128, h = 128;
      for (let y = 0; y < S; y += h) for (let x = 0; x < S; x += w) {
        ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
      for (let i = -S; i < S * 2; i += w) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + S, 0); ctx.lineTo(i, S); ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }
    default: break;
  }

  if (kind === 'maglione_buffo') knit(ctx); else flannel(ctx);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function fabricTexture(kind, fantasia, c1, c2) {
  const key = [kind, fantasia, c1, c2].join('|');
  if (!cache.has(key)) cache.set(key, draw(kind, fantasia, c1, c2));
  return cache.get(key).clone();   // clone shares the image but allows per-mesh repeat
}

// iris: rings from pupil (top of canvas = pole of the sphere cap) to the outer edge
export function irisTexture(color) {
  const key = 'iris|' + color;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas');
  cv.width = 8; cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  const c = new THREE.Color(color);
  const light = c.clone().lerp(new THREE.Color('#ffffff'), 0.35).getStyle();
  const dark = c.clone().multiplyScalar(0.45).getStyle();
  g.addColorStop(0, '#0b0806');
  g.addColorStop(0.42, '#0b0806');
  g.addColorStop(0.47, dark);
  g.addColorStop(0.62, light);
  g.addColorStop(0.86, c.getStyle());
  g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// soft round blob used for cheeks blush and contact shadows
export function softDiscTexture(inner = 'rgba(0,0,0,1)', outer = 'rgba(0,0,0,0)') {
  const key = 'disc|' + inner + outer;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  cache.set(key, tex);
  return tex;
}
