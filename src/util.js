// Casualità con seme fisso: il mondo è identico a ogni avvio.
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = (l) => l[Math.floor(f() * l.length)];
  f.chance = (p) => f() < p;
  return f;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

const H = new Float32Array(65536);
{ const r = rng(1193); for (let i = 0; i < H.length; i++) H[i] = r(); }
export const hash = (x, y, s = 0) => H[(Math.imul(x, 73) + Math.imul(y, 1471) + Math.imul(s, 9973)) & 65535];
const mod = (a, n) => ((a % n) + n) % n;

// Rumore che si ripete senza giunte, p = periodo in celle
export function noise(u, v, p, s = 0, q = p) {
  const x = u * p, y = v * q, xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = mod(xi, p), x1 = mod(xi + 1, p), y0 = mod(yi, q), y1 = mod(yi + 1, q);
  return lerp(lerp(hash(x0, y0, s), hash(x1, y0, s), fx), lerp(hash(x0, y1, s), hash(x1, y1, s), fx), fy);
}
export function fbm(u, v, p, o = 4, s = 0, q = p) {
  let a = 0.5, t = 0, n = 0;
  for (let i = 0; i < o; i++) { t += a * noise(u, v, p << i, s + i, q << i); n += a; a *= 0.5; }
  return t / n;
}
const W = { f1: 0, f2: 0, id: 0 };
export function worley(u, v, p, s = 0) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
  let a = 9, b = 9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = mod(xi + i, p), cy = mod(yi + j, p);
    const dx = xi + i + 0.15 + 0.7 * hash(cx, cy, s) - x, dy = yi + j + 0.15 + 0.7 * hash(cx, cy, s + 7) - y;
    const d = Math.hypot(dx, dy);
    if (d < a) { b = a; a = d; id = hash(cx, cy, s + 13); } else if (d < b) b = d;
  }
  W.f1 = a; W.f2 = b; W.id = id;
  return W;
}
