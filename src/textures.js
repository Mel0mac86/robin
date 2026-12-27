import * as THREE from 'three';
import { loadPhotos } from './photo.js';
import { fbm, noise, smooth, lerp, rng } from './util.js';

// Tecnica 3: mappe PBR. Le fotografie arrivano da photo.js; metallo, crini, insegne e rumore nascono via codice su canvas.
const N = 512;
function toTex(px, n, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  c.getContext('2d').putImageData(new ImageData(px, n, n), 0, 0);
  return finish(new THREE.CanvasTexture(c), srgb);
}
function finish(t, srgb) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; // sRGB solo sul colore
  return t;
}
function make(fn, bump, n = N) {
  const col = new Uint8ClampedArray(n * n * 4), rough = new Uint8ClampedArray(n * n * 4), nor = new Uint8ClampedArray(n * n * 4);
  const h = new Float32Array(n * n), o = { r: 0, g: 0, b: 0, h: 0, k: 0.8 };
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    fn(x / n, y / n, o);
    col[i * 4] = o.r * 255; col[i * 4 + 1] = o.g * 255; col[i * 4 + 2] = o.b * 255; col[i * 4 + 3] = 255;
    rough[i * 4] = o.h * 255; rough[i * 4 + 1] = o.k * 255; rough[i * 4 + 3] = 255;
    h[i] = o.h;
  }
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const dx = (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]) * bump;
    const dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * bump;
    const l = 1 / Math.hypot(dx, dy, 1);
    nor[i * 4] = (-dx * l * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (dy * l * 0.5 + 0.5) * 255;
    nor[i * 4 + 2] = (l * 0.5 + 0.5) * 255; nor[i * 4 + 3] = 255;
  }
  return { map: toTex(col, n, true), roughnessMap: toTex(rough, n), normalMap: toTex(nor, n) };
}
const set = (o, r, g, b, m = 1) => { o.r = r * m; o.g = g * m; o.b = b * m; };

const recipes = {
  metallo: [(u, v, o) => {
    const f = fbm(u, v, 8, 5, 101), rust = smooth(0.52, 0.68, f), sc = smooth(0.86, 0.95, noise(u + v * 0.3, v, 6, 102, 170)) * 0.5, d = fbm(u, v, 50, 2, 103);
    set(o, lerp(0.44, 0.32, rust), lerp(0.46, 0.16, rust), lerp(0.5, 0.07, rust), 0.75 + d * 0.35 + sc);
    o.h = 0.5 + rust * d * 0.5 - sc * 0.2; o.k = lerp(0.32 + d * 0.15 - sc * 0.15, 0.92, rust);
  }, 3],
};

function card(n, draw) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); draw(g, n);
  const t = finish(new THREE.CanvasTexture(c), true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
const cards = {
  crini: () => card(256, (g, n) => { // ciocche sottili, piene in alto e sfrangiate in basso
    const r = rng(9); g.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const x = r.range(0.1, 0.9) * n, h = r.range(0.5, 1) * n, k = r.range(0.45, 1) * 255 | 0, b = r.range(-26, 26); g.strokeStyle = `rgb(${k},${k},${k})`; g.lineWidth = r.range(1.5, 4.5); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + b * 0.3, h * 0.35, x - b, h * 0.7, x + b, h); g.stroke(); }
  }),
  insegne: () => card(1024, (g, n) => {
    const q = n / 4, r = rng(8), names = ['Il Cervo', 'La Corona', 'Al Boccale', 'Tre Frecce', 'La Luna', 'Il Pesce', 'Fornaio', 'Fabbro'];
    const cols = ['#5a2018', '#1f3a4a', '#2f4a22', '#6a4a16', '#26264e', '#1c4a48', '#6a3a18', '#33302c'];
    for (let i = 0; i < 8; i++) {
      const x = (i % 4) * q, y = Math.floor(i / 4) * q;
      g.fillStyle = '#6b4a2a'; g.fillRect(x, y, q, q); g.fillStyle = cols[i]; g.fillRect(x + 16, y + 16, q - 32, q - 32);
      g.strokeStyle = g.fillStyle = '#e8c878'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
      const cx = x + q / 2, cy = y + q * 0.42; g.beginPath();
      if (i === 0) { for (const s of [-1, 1]) { g.moveTo(cx, cy + 40); g.quadraticCurveTo(cx + s * 60, cy + 20, cx + s * 50, cy - 50); g.moveTo(cx + s * 38, cy + 8); g.lineTo(cx + s * 72, cy - 14); g.moveTo(cx + s * 47, cy - 14); g.lineTo(cx + s * 22, cy - 40); } g.stroke(); }
      if (i === 1) { g.moveTo(cx - 60, cy + 40); g.lineTo(cx - 66, cy - 36); g.lineTo(cx - 28, cy); g.lineTo(cx, cy - 50); g.lineTo(cx + 28, cy); g.lineTo(cx + 66, cy - 36); g.lineTo(cx + 60, cy + 40); g.closePath(); g.fill(); }
      if (i === 2) { g.rect(cx - 40, cy - 40, 66, 84); g.fill(); g.moveTo(cx + 26, cy - 20); g.arc(cx + 28, cy + 4, 26, -1.5, 1.5); g.stroke(); }
      if (i === 3) { for (const d of [-0.6, 0, 0.6]) { g.moveTo(cx - Math.sin(d) * 60, cy + 52); g.lineTo(cx + Math.sin(d) * 60, cy - 52); g.lineTo(cx + Math.sin(d) * 60 - 14, cy - 34); } g.stroke(); }
      if (i === 4) { g.arc(cx, cy, 50, 0.6, 5.0); g.quadraticCurveTo(cx - 24, cy, cx + 42, cy + 28); g.fill(); }
      if (i === 5) { g.ellipse(cx - 10, cy, 52, 26, 0, 0, 7); g.moveTo(cx + 34, cy); g.lineTo(cx + 74, cy - 28); g.lineTo(cx + 74, cy + 28); g.fill(); }
      if (i === 6) { g.ellipse(cx, cy, 62, 34, 0, 0, 7); g.fill(); g.strokeStyle = cols[i]; for (const d of [-26, 0, 26]) { g.beginPath(); g.moveTo(cx + d - 8, cy - 20); g.lineTo(cx + d + 8, cy + 20); g.stroke(); } }
      if (i === 7) { g.rect(cx - 50, cy - 34, 100, 26); g.rect(cx - 18, cy - 10, 36, 40); g.rect(cx - 40, cy + 26, 80, 18); g.fill(); }
      g.fillStyle = '#f0dca0'; g.font = `bold ${q * 0.15}px Georgia,serif`; g.textAlign = 'center'; g.fillText(names[i], cx, y + q * 0.84);
    }
    // stendardi dello sceriffo e taglia su Robin
    for (let i = 0; i < 2; i++) {
      const x = i * q, y = 2 * q; g.fillStyle = i ? '#20222e' : '#7c1a16'; g.fillRect(x, y, q, q);
      g.fillStyle = '#d8a93c'; g.fillRect(x, y, 14, q); g.fillRect(x + q - 14, y, 14, q);
      g.beginPath(); g.moveTo(x + q / 2, y + 40); g.lineTo(x + q - 60, y + q / 2); g.lineTo(x + q / 2, y + q - 40); g.lineTo(x + 60, y + q / 2); g.fill();
      g.fillStyle = i ? '#20222e' : '#7c1a16'; g.fillRect(x + q / 2 - 9, y + 70, 18, q - 140); g.fillRect(x + 90, y + q / 2 - 9, q - 180, 18);
    }
    const x = 2 * q, y = 2 * q; g.fillStyle = '#d9c391'; g.fillRect(x, y, q, q);
    g.fillStyle = '#2a1a10'; g.font = `bold ${q * 0.15}px Georgia,serif`; g.fillText('RICERCATO', x + q / 2, y + q * 0.17);
    g.font = `bold ${q * 0.12}px Georgia,serif`; g.fillText('Robin Hood', x + q / 2, y + q * 0.93);
    g.beginPath(); g.ellipse(x + q / 2, y + q * 0.55, 38, 50, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 60, y + q * 0.45); g.lineTo(x + q / 2, y + q * 0.22); g.lineTo(x + q - 52, y + q * 0.42); g.fill();
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.18})`; g.fillRect(r() * n, r() * n, r() * 7, r() * 26); }
  }),
};

export async function buildTextures(step) {
  const T = await loadPhotos(step);
  for (const [k, [fn, b]] of Object.entries(recipes)) { T[k] = make(fn, b); await step(); }
  for (const [k, f] of Object.entries(cards)) T[k] = f();
  // rumore per pozzanghere, nuvole, polvere
  const n = 256, px = new Uint8ClampedArray(n * n * 4);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const u = x / n, v = y / n;
    px[i] = fbm(u, v, 4, 5, 201) * 255; px[i + 1] = fbm(u, v, 8, 4, 202) * 255; px[i + 2] = fbm(u, v, 32, 3, 203) * 255; px[i + 3] = 255;
  }
  T.rumore = toTex(px, n, false);
  await step();
  return T;
}
