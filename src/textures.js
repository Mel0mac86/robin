import * as THREE from 'three';
import { fbm, noise, worley, hash, smooth, lerp, clamp, rng } from './util.js';

// Tecnica 3: mappe di colore, rugosità e normali generate via codice su canvas.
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

function blocks(u, v, cols, rows, gap, s) {
  const y = v * rows, r = Math.floor(y), x = u * cols + (r % 2) * 0.5 + (hash(r, 3, s) - 0.5) * 0.3, c = Math.floor(x);
  const fx = x - c, fy = y - r, w = fbm(u, v, 16, 2, s) * 0.05;
  const ex = Math.min(fx, 1 - fx) / cols, ey = Math.min(fy, 1 - fy) / rows;
  return [smooth(gap * 0.4, gap * 2.2, Math.min(ex, ey) + w * 0.12), hash(((c % cols) + cols) % cols, r, s + 5)];
}

const recipes = {
  acciottolato: [(u, v, o) => {
    const w = worley(u + noise(u, v, 8, 3) * 0.02, v, 11, 2), e = smooth(0.03, 0.32, w.f2 - w.f1), id = w.id;
    const d = fbm(u, v, 8, 4, 9), f = fbm(u, v, 48, 2, 4);
    set(o, lerp(0.10, 0.36 + id * 0.12, e), lerp(0.085, 0.34 + id * 0.10, e), lerp(0.07, 0.32 + id * 0.06, e), 0.6 + d * 0.5 + f * 0.15);
    o.h = e * (0.65 + id * 0.2) + f * 0.1; o.k = lerp(0.95, 0.45 + d * 0.35, e);
  }, 5],
  fango: [(u, v, o) => {
    const a = fbm(u, v, 5, 5, 21), b = fbm(u, v, 40, 3, 22), w = worley(u + noise(u, v, 30, 6) * 0.02, v + noise(u, v, 30, 7) * 0.02, 38, 5), k = hash(Math.floor(w.id * 9999), 5), peb = w.id > 0.86 ? smooth(0.12 + k * 0.3, 0.04 + k * 0.12, w.f1) : 0;
    const lw = worley(u + 0.37, v * 1.0, 17, 6), leaf = w.id <= 0.86 && lw.id > 0.8 ? smooth(0.2, 0.13, lw.f1 * (0.8 + 0.6 * noise(u, v, 60, 8))) : 0;
    set(o, 0.25, 0.185, 0.125, 0.55 + a * 0.6 + b * 0.3);
    if (peb) { o.r = lerp(o.r, 0.2 + k * 0.18, peb); o.g = lerp(o.g, 0.18 + k * 0.17, peb); o.b = lerp(o.b, 0.15 + k * 0.15, peb); }
    if (leaf) { o.r = lerp(o.r, 0.3, leaf); o.g = lerp(o.g, 0.17, leaf); o.b = lerp(o.b, 0.06, leaf); }
    o.h = a * 0.7 + b * 0.18 + peb * 0.22; o.k = lerp(0.62 + b * 0.35, 0.5, peb);
  }, 7],
  muschio: [(u, v, o) => {
    const a = fbm(u, v, 6, 4, 31), b = fbm(u, v, 60, 3, 32), w = worley(u, v, 34, 8), leaf = w.id > 0.6 ? smooth(0.42, 0.3, w.f1) : 0;
    set(o, 0.10 + a * 0.1, 0.17 + a * 0.13, 0.06, 0.5 + b);
    if (leaf) { const t = hash(Math.floor(w.id * 9999), 1); o.r = lerp(o.r, 0.3 + t * 0.22, leaf); o.g = lerp(o.g, 0.17 + t * 0.1, leaf); o.b = lerp(o.b, 0.06, leaf); }
    o.h = a * 0.4 + b * 0.45 + leaf * 0.15; o.k = 0.92 - leaf * 0.25;
  }, 5],
  pietra: [(u, v, o) => {
    const [e, id] = blocks(u, v, 4, 8, 0.012, 41), d = fbm(u, v, 5, 5, 42), f = fbm(u, v, 40, 3, 43), moss = smooth(0.55, 0.75, fbm(u, v, 4, 4, 44));
    set(o, lerp(0.2, 0.42 + id * 0.12, e), lerp(0.185, 0.40 + id * 0.10, e), lerp(0.16, 0.36 + id * 0.08, e), 0.55 + d * 0.5 + f * 0.25);
    o.r = lerp(o.r, 0.13, moss * 0.6); o.g = lerp(o.g, 0.19, moss * 0.6); o.b = lerp(o.b, 0.09, moss * 0.6);
    o.h = e * (0.6 + id * 0.15) + f * 0.22; o.k = 0.72 + d * 0.25;
  }, 6],
  mattoni: [(u, v, o) => {
    const [e, id] = blocks(u, v, 6, 18, 0.006, 51), d = fbm(u, v, 5, 5, 52), f = fbm(u, v, 50, 2, 53);
    set(o, lerp(0.36, 0.44 + id * 0.16, e), lerp(0.33, 0.2 + id * 0.07, e), lerp(0.28, 0.13 + id * 0.04, e), 0.5 + d * 0.55 + f * 0.2);
    o.h = e * 0.7 + f * 0.2; o.k = 0.78 + f * 0.2;
  }, 5],
  intonaco: [(u, v, o) => {
    const a = fbm(u, v, 4, 5, 61), f = fbm(u, v, 48, 3, 62), drip = fbm(u, v, 24, 3, 63, 2);
    const crack = smooth(0.018, 0.0, Math.abs(fbm(u, v, 5, 4, 64) - 0.5)) * smooth(0.5, 0.62, fbm(u, v, 3, 2, 65));
    set(o, 0.74, 0.66, 0.51, (0.62 + a * 0.45) * (1 - 0.35 * smooth(0.5, 0.8, drip)) * (0.92 + f * 0.16) * (1 - crack * 0.6));
    o.h = 0.5 + a * 0.3 + f * 0.18 - crack * 0.45; o.k = 0.86 + f * 0.14;
  }, 4],
  legno: [(u, v, o) => {
    const w = noise(u, v, 4, 71) * 0.05, g = fbm(u + w, v, 40, 3, 72, 3), g2 = noise(u + w, v, 128, 73, 4), pl = Math.abs(((u * 4) % 1) - 0.5) * 2, gap = smooth(0.94, 0.985, pl);
    const id = hash(Math.floor(u * 4 + 0.5) % 4, 2, 9);
    set(o, 0.36, 0.235, 0.14, (0.45 + g * 0.75 + (id - 0.5) * 0.25) * (0.85 + g2 * 0.3) * (1 - gap * 0.75));
    o.h = g * 0.6 + g2 * 0.25 - gap * 0.6 + 0.2; o.k = 0.7 + g2 * 0.2;
  }, 4],
  scandole: [(u, v, o) => {
    const rows = 12, y = v * rows, r = Math.floor(y), fy = y - r, x = u * 11 + hash(r, 1, 81) * 3, c = Math.floor(x), fx = x - c, id = hash(c % 11, r, 82);
    const g = Math.min(fx, 1 - fx), e = smooth(0.01, 0.08, g), low = fy < 0.9 + id * 0.09 ? 1 : 0.35, f = fbm(u, v, 40, 3, 83), moss = smooth(0.55, 0.72, fbm(u, v, 5, 4, 84));
    set(o, 0.27 + id * 0.1, 0.19 + id * 0.05, 0.14 + id * 0.02, (0.55 + f * 0.7) * (0.45 + 0.55 * e) * low);
    o.r = lerp(o.r, 0.13, moss * 0.65); o.g = lerp(o.g, 0.18, moss * 0.65); o.b = lerp(o.b, 0.08, moss * 0.65);
    o.h = fy * 0.6 * e * low + f * 0.15; o.k = 0.6 + f * 0.3;
  }, 5],
  corteccia: [(u, v, o) => {
    const w = noise(u, v, 5, 91) * 0.12, a = Math.abs(fbm(u + w, v, 10, 4, 92, 3) - 0.5) * 2, f = fbm(u, v, 40, 3, 93), moss = smooth(0.52, 0.7, fbm(u, v, 4, 4, 94));
    const r = smooth(0.02, 0.3, a);
    set(o, 0.25, 0.185, 0.13, (0.3 + r * 0.7) * (0.6 + f * 0.7));
    o.r = lerp(o.r, 0.14, moss * 0.7); o.g = lerp(o.g, 0.21, moss * 0.7); o.b = lerp(o.b, 0.08, moss * 0.7);
    o.h = r * 0.75 + f * 0.2; o.k = 0.85 + f * 0.12;
  }, 7],
  metallo: [(u, v, o) => {
    const f = fbm(u, v, 8, 5, 101), rust = smooth(0.52, 0.68, f), sc = smooth(0.86, 0.95, noise(u + v * 0.3, v, 6, 102, 170)) * 0.5, d = fbm(u, v, 50, 2, 103);
    set(o, lerp(0.44, 0.32, rust), lerp(0.46, 0.16, rust), lerp(0.5, 0.07, rust), 0.75 + d * 0.35 + sc);
    o.h = 0.5 + rust * d * 0.5 - sc * 0.2; o.k = lerp(0.32 + d * 0.15 - sc * 0.15, 0.92, rust);
  }, 3],
  stoffa: [(u, v, o) => {
    const wv = (Math.sin(u * Math.PI * 128) * Math.sin(v * Math.PI * 128)) * 0.5 + 0.5, f = fbm(u, v, 6, 5, 111);
    set(o, 1, 1, 1, 0.72 + f * 0.36 + wv * 0.08); o.h = wv * 0.5 + f * 0.5; o.k = 0.75 + f * 0.25;
  }, 2.2],
};

function card(n, draw) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); draw(g, n);
  const t = finish(new THREE.CanvasTexture(c), true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
function leafShape(g, x, y, l, w, a, col) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, l * 0.4, 0, l); g.quadraticCurveTo(-w, l * 0.4, 0, 0); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l * 0.9); g.stroke(); g.restore();
}
const cards = {
  foglie: () => card(512, (g, n) => { // rametti con foglie lobate: più scure sotto, più chiare sopra
    const r = rng(5); g.lineCap = 'round';
    for (let t = 0; t < 26; t++) {
      const a = r() * 6.28, L = r.range(0.24, 0.44) * n, sx = n / 2 + Math.cos(a + 2) * r() * 60, sy = n / 2 + Math.sin(a + 2) * r() * 60;
      g.strokeStyle = '#3a2c1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * L, sy + Math.sin(a) * L); g.stroke();
      for (let i = 0; i < 11; i++) { const p = 0.2 + (i / 11) * 0.8, s = i % 2 ? 1 : -1, k = (0.5 + (t / 26) * 0.55) * r.range(0.85, 1.15), y = r.chance(0.12) ? 1.6 : 1; leafShape(g, sx + Math.cos(a) * L * p, sy + Math.sin(a) * L * p, r.range(26, 44), r.range(11, 17), a - 1.57 + s * r.range(0.5, 1.2), `rgb(${66 * k * y | 0},${106 * k | 0},${34 * k | 0})`); }
    }
  }),
  crini: () => card(256, (g, n) => { // ciocche sottili, piene in alto e sfrangiate in basso
    const r = rng(9); g.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const x = r.range(0.1, 0.9) * n, h = r.range(0.5, 1) * n, k = r.range(0.45, 1) * 255 | 0, b = r.range(-26, 26); g.strokeStyle = `rgb(${k},${k},${k})`; g.lineWidth = r.range(1.5, 4.5); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + b * 0.3, h * 0.35, x - b, h * 0.7, x + b, h); g.stroke(); }
  }),
  aghi: () => card(256, (g, n) => {
    const r = rng(6); g.lineCap = 'round';
    for (let b = 0; b < 9; b++) {
      const y0 = 14 + b * 26, s = b % 2 ? 1 : -1; let x = n / 2;
      for (let i = 0; i < 46; i++) {
        x = n / 2 + (i / 46) * s * n * 0.46; const y = y0 + (i / 46) * 34, k = r.range(0.5, 1), L = 15 * (1.15 - i / 46);
        g.strokeStyle = `rgb(${44 * k | 0},${82 * k | 0},${46 * k | 0})`; g.lineWidth = 2.6;
        for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * L * 0.6, y + q * L); g.stroke(); }
      }
    }
  }),
  erba: () => card(256, (g, n) => {
    const r = rng(7);
    for (let i = 0; i < 46; i++) {
      const x = r.range(0.2, 0.8) * n, h = r.range(0.4, 0.97) * n, b = (x - n / 2) * 0.7 + r.range(-40, 40), k = r.range(0.5, 1);
      g.fillStyle = `rgb(${88 * k | 0},${112 * k | 0},${42 * k | 0})`;
      g.beginPath(); g.moveTo(x - 4, n); g.quadraticCurveTo(x, n - h * 0.6, x + b, n - h); g.quadraticCurveTo(x + 5, n - h * 0.5, x + 5, n); g.fill();
    }
  }),
  felce: () => card(256, (g, n) => {
    for (let i = 0; i < 26; i++) {
      const t = i / 26, y = n - t * n * 0.95, l = Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.22)) * n * 0.44, k = 0.6 + t * 0.4;
      for (const s of [-1, 1]) leafShape(g, n / 2, y, l, 9, s * -1.9 + (s > 0 ? Math.PI * 0 : 0), `rgb(${60 * k | 0},${108 * k | 0},${42 * k | 0})`);
    }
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
  const T = {};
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
