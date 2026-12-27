import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cap, mesh, dress } from './sdf.js';
import { U } from './materials.js';
import { clamp, lerp, fbm, worley, rng } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const v1 = V(), v2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

// ---------- Persone (guardano verso -Z) ----------
const HB = [['anche', null, 0, 0.95, 0], ['busto', 'anche', 0, 1.1, 0], ['testa', 'busto', 0, 1.53, 0]];
const REST = {};
for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
  const d = V(s * 0.55, -0.83, 0).normalize(), sh = V(s * 0.19, 1.43, 0), el = sh.clone().addScaledVector(d, 0.28), wr = el.clone().addScaledVector(d, 0.26);
  HB.push(['br' + n, 'busto', ...sh], ['av' + n, 'br' + n, ...el], ['ma' + n, 'av' + n, ...wr]);
  HB.push(['co' + n, 'anche', s * 0.09, 0.92, 0], ['ga' + n, 'co' + n, s * 0.1, 0.5, 0], ['pi' + n, 'ga' + n, s * 0.1, 0.1, 0]);
  REST['br' + n] = REST['av' + n] = d;
}
const DOWN = V(0, -1, 0);
function humanPrims(kind) {
  const L = [], c = (...a) => L.push(cap(...a));
  c('anche', 'tunica', [-0.06, 0.96, 0], [0.06, 0.96, 0], 0.125);
  c('busto', 'tunica', [0, 1.03, 0], [0, 1.2, 0], 0.125, 0.135, 0.06);
  c('busto', 'tunica', [-0.075, 1.31, 0], [0.075, 1.31, 0], 0.135, 0.135, 0.06);
  c('busto', 'mantella', [-0.15, 1.425, 0.01], [0.15, 1.425, 0.01], 0.075, 0.075, 0.06);
  c('testa', 'pelle', [0, 1.46, 0.01], [0, 1.58, 0], 0.055, 0.055, 0.03);
  c('testa', 'pelle', [0, 1.67, 0], [0, 1.6, -0.035], 0.1, 0.07, 0.03);
  c('testa', 'pelle', [0, 1.655, -0.105], [0, 1.62, -0.125], 0.012, 0.02, 0.02);
  for (const s of [-1, 1]) c('testa', 'occhi', [s * 0.036, 1.665, -0.089], [s * 0.036, 1.665, -0.09], 0.013, 0.013, 0.004);
  if (kind === 'robin') {
    c('testa', 'capelli', [0, 1.67, 0.035], [0, 1.6, 0.06], 0.1, 0.07, 0.02);
    c('testa', 'capelli', [0, 1.572, -0.065], [0, 1.56, -0.07], 0.042, 0.03, 0.02);
    c('testa', 'cappello', [0, 1.745, 0.02], [0, 1.83, 0.075], 0.108, 0.045, 0.03);
    c('testa', 'cappello', [0, 1.73, -0.02], [0, 1.722, -0.23], 0.1, 0.012, 0.03);
    c('testa', 'cappello', [-0.07, 1.735, 0.09], [0.07, 1.735, 0.09], 0.05, 0.05, 0.03);
  }
  if (kind === 'guardia') {
    c('testa', 'maglia', [0, 1.67, 0.05], [0, 1.5, 0.03], 0.103, 0.098, 0.02);
    c('busto', 'metallo', [-0.21, 1.45, 0], [-0.23, 1.4, 0], 0.075, 0.06, 0.01); c('busto', 'metallo', [0.21, 1.45, 0], [0.23, 1.4, 0], 0.075, 0.06, 0.01);
  }
  if (kind === 'popolano') {
    c('testa', 'cappuccio', [0, 1.69, 0.072], [0, 1.52, 0.05], 0.118, 0.115, 0.02);
    c('testa', 'cappuccio', [0, 1.76, 0.06], [0, 1.72, 0.2], 0.07, 0.02, 0.04);
    c('anche', 'tunica', [0, 0.95, 0], [0, 0.28, 0.01], 0.14, 0.25, 0.12);
  }
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    const B = Object.fromEntries(HB.map((b) => [b[0], b.slice(2)])), sh = B['br' + n], el = B['av' + n], wr = B['ma' + n];
    c('br' + n, 'maniche', sh, el, 0.062, 0.049, 0.03); c('av' + n, 'maniche', el, wr, 0.05, 0.036, 0.02);
    c('av' + n, 'guanti', el.map((e, i) => lerp(e, wr[i], 0.45)), wr, 0.047, 0.04, 0.01);
    c('ma' + n, 'guanti', wr, [wr[0] + s * 0.03, wr[1] - 0.07, -0.01], 0.038, 0.032, 0.02);
    c('co' + n, 'tunica', [s * 0.085, 0.92, 0], [s * 0.11, 0.7, 0], 0.115, 0.118, 0.05);
    c('co' + n, 'calze', [s * 0.1, 0.72, 0], [s * 0.1, 0.5, 0], 0.08, 0.06, 0.012);
    c('ga' + n, 'calze', [s * 0.1, 0.5, 0], [s * 0.1, 0.4, 0.01], 0.06, 0.062, 0.02);
    c('ga' + n, 'stivali', [s * 0.1, 0.42, 0.01], [s * 0.1, 0.12, 0.01], 0.074, 0.054, 0.008);
    c('pi' + n, 'stivali', [s * 0.1, 0.06, 0.03], [s * 0.105, 0.045, -0.15], 0.055, 0.042, 0.03);
  }
  return L;
}
const beltOver = (x, y, z, p) => (p === 'tunica' && y > 1.0 && y < 1.06 ? 'cintura' : null);
const robinOver = (x, y, z, p) => { // tracolla della faretra, orli chiari, cinturini
  if ((p === 'tunica' || p === 'mantella') && y > 1.06 && y < 1.5 && Math.abs(x * 0.8 - (y - 1.27) * 0.62) < 0.021) return 'cintura';
  if (p === 'stivali' && (Math.abs(y - 0.3) < 0.014 || Math.abs(y - 0.2) < 0.014)) return 'cintura';
  return beltOver(x, y, z, p);
};
// Pieghe del tessuto: verticali sulla gonna, a onde su maniche e calze; il viso resta liscio.
const folds = (x, y, z) => { if (y > 1.47 || y < 0.1) return 0; const arm = Math.abs(x) > 0.23 ? 1 : 0; if (arm) return Math.sin(y * 61 + x * 21 + Math.sin(z * 47 + y * 19) * 2.1) * 0.0024; if (y < 0.98 && y > 0.6) return Math.sin(Math.atan2(z, x) * 13 + y * 5) * 0.0075 * (1 - (y - 0.6) / 0.4); return Math.sin(y * 46 + x * 24 + Math.sin(x * 33 + z * 20) * 1.4) * 0.0036; };

// ---------- Cavallo: f = avanti ----------
const HOB = [['corpo', null, 0, 1.3, 0], ['collo', 'corpo', 0, 1.45, -0.55], ['capo', 'collo', 0, 2.02, -1.08], ['coda1', 'corpo', 0, 1.5, 0.92], ['coda2', 'coda1', 0, 1.3, 1.1], ['coda3', 'coda2', 0, 1.0, 1.16]];
for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
  HOB.push(['fa' + n, 'corpo', s * 0.17, 1.12, -0.5], ['fb' + n, 'fa' + n, s * 0.16, 0.56, -0.48], ['fc' + n, 'fb' + n, s * 0.16, 0.16, -0.47]);
  HOB.push(['ha' + n, 'corpo', s * 0.17, 1.28, 0.6], ['hb' + n, 'ha' + n, s * 0.18, 0.92, 0.5], ['hc' + n, 'hb' + n, s * 0.17, 0.57, 0.8], ['hd' + n, 'hc' + n, s * 0.17, 0.17, 0.74]);
}
function horsePrims() {
  const L = [], c = (b, p, f1, y1, x1, f2, y2, x2, r1, r2, k) => L.push(cap(b, p, [x1, y1, -f1], [x2, y2, -f2], r1, r2, k));
  for (const s of [-1, 1]) {
    c('corpo', 'manto', -0.62, 1.4, s * 0.1, -0.3, 1.32, s * 0.08, 0.27, 0.27, 0.12);
    c('corpo', 'manto', -0.3, 1.3, s * 0.07, 0.35, 1.28, s * 0.07, 0.28, 0.27, 0.12);
    c('corpo', 'manto', 0.35, 1.3, s * 0.09, 0.62, 1.32, s * 0.08, 0.26, 0.2, 0.12);
  }
  for (const s of [-1, 1]) { // petto, spalla, groppa, costato, ganascia
    c('corpo', 'manto', 0.68, 1.3, s * 0.085, 0.6, 1.12, s * 0.08, 0.125, 0.1, 0.03); c('corpo', 'manto', 0.36, 1.52, s * 0.1, 0.6, 1.2, s * 0.2, 0.07, 0.085, 0.04);
    c('corpo', 'manto', -0.42, 1.62, s * 0.07, -0.8, 1.46, s * 0.1, 0.09, 0.12, 0.05); c('corpo', 'manto', -0.1, 1.12, s * 0.17, 0.22, 1.1, s * 0.17, 0.12, 0.12, 0.05); c('capo', 'manto', 1.19, 1.86, s * 0.055, 1.24, 1.82, s * 0.055, 0.082, 0.07, 0.02);
    c('capo', 'manto', 1.3, 1.86, s * 0.06, 1.46, 1.68, s * 0.045, 0.02, 0.015, 0.02);
  }
  c('corpo', 'manto', 0.35, 1.55, 0, 0.05, 1.48, 0, 0.12, 0.12, 0.12);
  c('collo', 'manto', 0.5, 1.42, 0, 0.8, 1.72, 0, 0.23, 0.165, 0.12);
  c('collo', 'manto', 0.8, 1.72, 0, 1.08, 2.02, 0, 0.165, 0.105, 0.08);
  c('capo', 'manto', 1.1, 2.0, 0, 1.24, 1.86, 0, 0.12, 0.115, 0.06);
  c('capo', 'manto', 1.22, 1.9, 0, 1.5, 1.6, 0, 0.1, 0.068, 0.06);
  c('capo', 'muso', 1.48, 1.62, 0, 1.55, 1.545, 0, 0.074, 0.066, 0.04);
  for (const s of [-1, 1]) {
    c('capo', 'manto', 1.06, 2.1, s * 0.06, 1.1, 2.25, s * 0.075, 0.036, 0.01, 0.03);
    c('capo', 'nero', 1.24, 1.95, s * 0.092, 1.25, 1.945, s * 0.092, 0.024, 0.022, 0.008);
    c('capo', 'nero', 1.56, 1.6, s * 0.045, 1.57, 1.59, s * 0.045, 0.016, 0.014, 0.006);
  }
  for (let i = 0; i < 9; i++) { const t = i / 8; c(t > 0.9 ? 'capo' : 'collo', 'crine', lerp(0.42, 1.12, t), lerp(1.65, 2.14, t), 0, lerp(0.4, 1.06, t), lerp(1.6, 2.08, t), 0.03, 0.034, 0.03, 0.03); }
  c('capo', 'crine', 1.12, 2.14, 0, 1.24, 2.0, 0.02, 0.04, 0.02, 0.03);
  c('coda1', 'crine', -0.86, 1.52, 0, -1.08, 1.34, 0, 0.05, 0.05, 0.03); c('coda2', 'crine', -1.08, 1.34, 0, -1.16, 1.0, 0, 0.05, 0.045, 0.03); c('coda3', 'crine', -1.16, 1.0, 0, -1.16, 0.72, 0, 0.045, 0.012, 0.03);
  // sella e coperta
  c('corpo', 'coperta', -0.32, 1.44, 0, 0.18, 1.45, 0, 0.21, 0.2, 0.02);
  for (const s of [-1, 1]) c('corpo', 'coperta', -0.3, 1.34, s * 0.14, 0.16, 1.34, s * 0.14, 0.235, 0.225, 0.02);
  c('corpo', 'cuoio', -0.2, 1.62, 0, 0.1, 1.62, 0, 0.09, 0.075, 0.03); c('corpo', 'cuoio', -0.3, 1.7, -0.08, -0.3, 1.7, 0.08, 0.045, 0.045, 0.04); c('corpo', 'cuoio', 0.16, 1.68, 0, 0.19, 1.75, 0, 0.045, 0.035, 0.03);
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    c('fa' + n, 'manto', 0.5, 1.18, s * 0.15, 0.48, 0.9, s * 0.165, 0.155, 0.1, 0.035); c('fa' + n, 'manto', 0.48, 0.9, s * 0.165, 0.48, 0.56, s * 0.16, 0.095, 0.062, 0.03);
    c('fb' + n, 'manto', 0.48, 0.56, s * 0.16, 0.47, 0.18, s * 0.16, 0.06, 0.044, 0.02); c('fc' + n, 'balza', 0.47, 0.18, s * 0.16, 0.51, 0.09, s * 0.16, 0.052, 0.054, 0.02); c('fc' + n, 'nero', 0.52, 0.06, s * 0.16, 0.54, 0.05, s * 0.16, 0.066, 0.064, 0.01);
    c('ha' + n, 'manto', -0.6, 1.3, s * 0.15, -0.5, 0.94, s * 0.175, 0.225, 0.135, 0.045); c('hb' + n, 'manto', -0.52, 0.96, s * 0.175, -0.78, 0.58, s * 0.17, 0.125, 0.065, 0.04);
    c('hc' + n, 'manto', -0.79, 0.58, s * 0.17, -0.74, 0.19, s * 0.17, 0.064, 0.046, 0.02); c('hd' + n, 'balza', -0.74, 0.19, s * 0.17, -0.69, 0.09, s * 0.17, 0.054, 0.055, 0.02); c('hd' + n, 'nero', -0.68, 0.06, s * 0.17, -0.66, 0.05, s * 0.17, 0.066, 0.064, 0.01);
  }
  return L;
}
const horseOver = (x, y, z, p) => {
  if (p !== 'manto' && p !== 'muso') return null; const f = -z;
  if (f > 1.0 && y > 1.5) { const h = ((f - 1.1) * 0.7 - (y - 2.0) * 0.7) / 0.6; if (Math.abs(h - 0.62) < 0.035 || Math.abs(h - 0.12) < 0.03) return 'cuoio'; if (Math.abs(x) < 0.03 && h > 0.2 && h < 0.75 && f - 1.1 + (y - 2) > 0.04) return 'balza'; }
  if (Math.abs(f - 0.2) < 0.03 && y < 1.3 && y > 0.8) return 'cuoio';
  return null;
};

function rig(defs) {
  const idx = {}; defs.forEach((d, i) => (idx[d[0]] = i));
  const pos = Object.fromEntries(defs.map((d) => [d[0], V(d[2], d[3], d[4])]));
  return { idx, make() {
    const b = {}; const list = defs.map(([n, p]) => { const k = new THREE.Bone(); k.name = n; k.position.copy(pos[n]); if (p) { k.position.sub(pos[p]); b[p].add(k); } k.userData.p = k.position.clone(); b[n] = k; return k; });
    list[0].updateMatrixWorld(true); return { b, root: list[0], skeleton: new THREE.Skeleton(list) };
  } };
}
const HR = rig(HB), HO = rig(HOB);
let G = null, M = null;
const PAL = {
  robin: { tunica: 0x2f7a35, mantella: 0x1f5a2c, maniche: 0xb8a57a, guanti: 0x5a3820, cintura: 0x4a2c16, calze: 0x4d4426, stivali: 0x4a2e1a, pelle: 0xd9a37c, occhi: 0x120c08, capelli: 0x6b3a1a, cappello: 0x2a6b30 },
  guardia: { tunica: 0x8e1f1a, mantella: 0x8e1f1a, maniche: 0x5b5f66, guanti: 0x3a2a1c, cintura: 0xc79a3a, calze: 0x30303a, stivali: 0x2a1d14, pelle: 0xc99672, occhi: 0x120c08, maglia: 0x666a72, metallo: 0x9aa0aa },
  sceriffo: { tunica: 0x17171d, mantella: 0x5a1512, maniche: 0x2c2c34, guanti: 0x1c1410, cintura: 0xe0b040, calze: 0x18181c, stivali: 0x120e0c, pelle: 0xd0a080, occhi: 0x120c08, maglia: 0x1a1210, metallo: 0xd8b050 },
  popolano: { tunica: 0x7a5a38, mantella: 0x8a6a42, maniche: 0x9a7c52, guanti: 0xc99672, cintura: 0x3a2414, calze: 0x54452c, stivali: 0x3a281a, pelle: 0xd3a07a, occhi: 0x120c08, cappuccio: 0x8a5a30 },
  popolana: { tunica: 0x3e5a72, mantella: 0xb09468, maniche: 0xc8b48c, guanti: 0xd3a07a, cintura: 0x5a3a20, calze: 0x54452c, stivali: 0x3a281a, pelle: 0xdcae8a, occhi: 0x120c08, cappuccio: 0xb09468 },
};
const HPAL = {
  baio: { manto: 0x6e3a1c, crine: 0x17100c, muso: 0x2a1a12, balza: 0xd8cbb8, nero: 0x0c0a09, coperta: 0x7a2a1c, cuoio: 0x3a2112 },
  morello: { manto: 0x1f1b1c, crine: 0x0c0b0c, muso: 0x141212, balza: 0x2a2626, nero: 0x080707, coperta: 0x8e1f1a, cuoio: 0x2a1a10 },
  grigio: { manto: 0x77746e, crine: 0x3c3a38, muso: 0x3c3836, balza: 0xa8a49c, nero: 0x0c0a09, coperta: 0x5a4a2a, cuoio: 0x3a2112 },
};
// Mantello non uniforme: gambe e dorso più scuri, ventre più chiaro, pomellature sul grigio.
function coat(g, dapple) {
  const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 0.22) continue; let k = 0.86 + fbm(z * 0.35 + 5, y * 0.35 + x * 0.3 + 5, 16, 3, 301) * 0.32; k *= lerp(0.42, 1, clamp((y - 0.35) / 0.6)); if (y > 1.0 && y < 1.2) k *= 1.12; if (dapple && y > 0.9) { const w = worley(z * 0.4 + 5, y * 0.4 + 5, 24, 9); k *= 0.72 + 0.5 * clamp(1 - w.f1 * 1.5); } c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return g;
}
// Criniera e coda a ciocche, legate alle stesse ossa del cavallo.
function hair(color) {
  const P = [], N = [], T = [], C = [], SI = [], SW = [], I = [], r = rng(77), base = new THREE.Color(color), id = HO.idx;
  const strip = (pts, wd, side, nor, k) => { const o = P.length / 3; pts.forEach((p, i) => { const v = 1 - i / (pts.length - 1), [bn, w, b2] = p[3]; for (const s of [-0.5, 0.5]) { P.push(p[0] + side[0] * wd * s, p[1] + side[1] * wd * s, p[2] + side[2] * wd * s); N.push(...nor); T.push(s + 0.5, v); C.push(base.r * k + 0.012, base.g * k + 0.01, base.b * k + 0.009); SI.push(id[bn], id[b2 || bn], 0, 0); SW.push(w, 1 - w, 0, 0); } if (i) I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2 - 1, o + i * 2 + 1, o + i * 2); }); };
  for (let i = 0; i < 44; i++) { const t = i / 43, s = i % 3 ? 1 : -1, y = lerp(1.68, 2.19, t), z = -lerp(0.4, 1.13, t), l = r.range(0.26, 0.42) * (1 - t * 0.25), b = [t > 0.93 ? 'capo' : 'collo', 1], d = r.range(-0.03, 0.05), R = lerp(0.2, 0.125, t); strip([[0.0, y, z, b], [s * R * 0.72, y - l * 0.16, z + d * 0.4, b], [s * (R + 0.03), y - l * 0.55, z + d + 0.03, b], [s * (R + 0.045), y - l, z + d + 0.07, b]], 0.15, [0, 0.55, -0.83], [s * 0.9, 0.35, 0.2], r.range(1, 2)); }
  for (let i = 0; i < 5; i++) strip([[(i - 2) * 0.012, 2.2, -1.12, ['capo', 1]], [(i - 2) * 0.02, 2.1, -1.215, ['capo', 1]], [(i - 2) * 0.026, 1.97, -1.27, ['capo', 1]]], 0.07, [1, 0, 0], [0, 0.4, -0.9], r.range(1, 1.8));
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28, x = Math.cos(a), z = Math.sin(a), q = r.range(0.7, 1.2), e = r.range(0.32, 0.6); strip([[x * 0.02, 1.53, 0.9 + z * 0.02, ['corpo', 0.4, 'coda1']], [x * 0.05 * q, 1.36, 1.07 + z * 0.05, ['coda1', 0.6, 'coda2']], [x * 0.085 * q, 1.08, 1.15 + z * 0.08, ['coda2', 0.7, 'coda3']], [x * 0.095 * q, 0.8, 1.16 + z * 0.09, ['coda3', 1]], [x * 0.06 * q, e, 1.18 + z * 0.07, ['coda3', 1]]], 0.13, [-z, 0, x], [x * 0.8, 0.2, z * 0.8 + 0.2], r.range(1, 2)); }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['color', C, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(I); return g;
}
export function buildCharacters(mats) {
  M = mats; G = { h: {}, c: {} };
  const k = { robin: 'robin', guardia: 'guardia', sceriffo: 'guardia', popolano: 'popolano', popolana: 'popolano' }, base = {};
  for (const n in k) { base[k[n]] ||= mesh(humanPrims(k[n]), HR.idx, n === 'robin' ? 0.0135 : 0.027, { fall: 0.022, over: n === 'robin' ? robinOver : beltOver, fold: folds }); G.h[n] = dress(base[k[n]], PAL[n]); }
  const hg = mesh(horsePrims(), HO.idx, 0.022, { fall: 0.035, over: horseOver }); for (const n in HPAL) { G.c[n] = coat(dress(hg, HPAL[n]), n === 'grigio'); G.crini ||= {}; G.crini[n] = hair(HPAL[n].crine); }
  const pts = [[0, 0.2], [0.05, 0.195], [0.1, 0.15], [0.122, 0.07], [0.125, 0.05], [0.2, 0.012], [0.205, 0.0], [0.12, 0.035]].reverse().map((p) => new THREE.Vector2(...p));
  G.elmo = new THREE.LatheGeometry(pts, 18); G.corona = null;
  const f = new THREE.PlaneGeometry(0.05, 0.42, 2, 8), a = f.attributes.position;
  for (let i = 0; i < a.count; i++) { const t = a.getY(i) / 0.42 + 0.5; a.setXYZ(i, a.getX(i) * Math.sin(Math.PI * clamp(t * 0.85 + 0.1)), t * 0.34, t * t * 0.26); }
  f.rotateZ(-0.35); f.computeVertexNormals(); G.piuma = f;
  G.cape = new THREE.PlaneGeometry(0.42, 1, 8, 12); G.cape.translate(0, -0.5, 0);
  const seg = []; for (const s of [-1, 1]) {
    const cv = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, s * 0.2, 0.01), V(0, s * 0.45, 0.1), V(0, s * 0.62, 0.22), V(0, s * 0.72, 0.2)]);
    seg.push(new THREE.TubeGeometry(cv, 14, 0.016, 6));
  } seg.push(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 8)); G.arco = mergeGeometries(seg);
  const q = [new THREE.CylinderGeometry(0.06, 0.045, 0.5, 10, 1, false)]; for (let i = 0; i < 7; i++) { const c = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4); c.translate(Math.cos(i) * 0.03, 0.31, Math.sin(i * 2) * 0.03); q.push(c); } G.faretra = mergeGeometries(q);
  const h = [new THREE.CylinderGeometry(0.018, 0.018, 2.3, 6)]; const bl = new THREE.ConeGeometry(0.05, 0.4, 4); bl.translate(0, 1.33, 0); h.push(bl); const ax = new THREE.CylinderGeometry(0.13, 0.13, 0.02, 12, 1, false, 0, Math.PI); ax.rotateX(Math.PI / 2); ax.translate(0.02, 1.0, 0); h.push(ax); G.alabarda = mergeGeometries(h.map((x) => x.toNonIndexed()));
  return { triUomo: G.h.guardia.index.count / 3, triCavallo: hg.index.count / 3 };
}

const aim = (bone, rest, dir, k = 1) => { q1.setFromUnitVectors(rest, dir); bone.quaternion.slerp(q1, k); };

export class Human {
  constructor(kind) {
    this.kind = kind; const r = HR.make(); this.b = r.b; this.g = new THREE.Group();
    const m = new THREE.SkinnedMesh(G.h[kind], M.pelle); m.add(r.root); m.bind(r.skeleton); m.castShadow = true; m.frustumCulled = false; this.g.add(m); this.mesh = m;
    this.bow = new THREE.Mesh(G.arco, M.corda); this.tmp = V();
    if (kind === 'robin') {
      const p = new THREE.Mesh(G.piuma, M.piuma); p.position.set(0.09, 0.2, 0.02); r.b.testa.add(p);
      const c = new THREE.Mesh(G.cape, M.mantello); c.position.set(0, 0.36, 0.09); c.castShadow = true; c.frustumCulled = false; r.b.busto.add(c); this.cape = c;
      const f = new THREE.Mesh(G.faretra, M.corda); f.position.set(0.17, 0.2, 0.2); f.rotation.set(0.25, 0, -0.4); r.b.busto.add(f);
    }
    if (kind === 'guardia' || kind === 'sceriffo') { const e = new THREE.Mesh(G.elmo, kind === 'sceriffo' ? M.oro : M.metallo); e.position.set(0, 0.16, 0.005); r.b.testa.add(e); }
  }
  dir(n, x, y, z, k = 1) { aim(this.b[n], REST[n] || DOWN, v1.set(x, y, z).normalize(), k); return this; }
  // direzioni nel riferimento del busto; l'avambraccio va riportato in quello del braccio
  arm(s, ux, uy, uz, lx, ly, lz, k = 1) {
    const u = this.b['br' + s], l = this.b['av' + s], d = REST['br' + s];
    q1.setFromUnitVectors(d, v1.set(ux, uy, uz).normalize()); u.quaternion.slerp(q1, k);
    q2.setFromUnitVectors(d, v1.set(lx, ly, lz).normalize()); q2.premultiply(q1.invert()); l.quaternion.slerp(q2, k);
  }
  ride(t) {
    const p = Math.sin(t) * 0.05;
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) { this.dir('co' + n, s * 0.62, -0.62, -0.55 + p); this.b['ga' + n].rotation.set(-1.15 + p, 0, -s * 0.5); this.b['pi' + n].rotation.set(0.25, 0, s * 0.1); }
  }
  stand(t) { for (const n of ['L', 'R']) { this.b['co' + n].rotation.set(0, 0, n === 'L' ? -0.08 : 0.08); this.b['ga' + n].rotation.set(0, 0, 0); } this.b.busto.rotation.set(Math.sin(t * 1.7) * 0.02, 0, 0); }
  // Pose fluide: ogni valore insegue il bersaglio. x > 0 porta la gamba in avanti, il busto all'indietro.
  pose(o, k) {
    const c = (this.ps ||= { y: 0.95, ax: 0, ay: 0, cL: 0, gL: 0, cR: 0, gR: 0, pL: 0, pR: 0, bx: 0, by: 0, tx: 0 }), b = this.b; for (const n in c) c[n] += ((n in o ? o[n] : n === 'y' ? 0.95 : 0) - c[n]) * k;
    b.anche.position.y = c.y; b.anche.rotation.set(c.ax, c.ay, 0); b.coL.rotation.set(c.cL, 0, -0.04); b.coR.rotation.set(c.cR, 0, 0.04); b.gaL.rotation.set(c.gL, 0, 0); b.gaR.rotation.set(c.gR, 0, 0); b.piL.rotation.set(c.pL, 0, 0); b.piR.rotation.set(c.pR, 0, 0); b.busto.rotation.set(c.bx, c.by, 0, 'YXZ'); b.testa.rotation.set(c.tx, -c.by * 0.9 - c.ay, 0, 'YXZ');
  }
  sprint(t, v, k) {
    const s = Math.sin(t), c = Math.cos(t), A = 0.45 + v * 0.62, leg = (s, c) => [s * A + 0.2, -(0.22 + 1.55 * Math.max(0, c) + 0.45 * Math.max(0, s)) * (0.5 + v * 0.5), s < 0 ? -0.35 : 0.15], L = leg(s, c), R = leg(-s, -c);
    this.pose({ y: 0.93 + Math.abs(c) * 0.075 * v, ax: -0.1 * v, ay: s * 0.16, cL: L[0], gL: L[1], pL: L[2], cR: R[0], gR: R[1], pR: R[2], bx: -0.2 * v, by: -s * 0.26, tx: 0.22 * v }, k);
    const w = (n, q) => { const e = n === 'L' ? -1 : 1; this.arm(n, e * 0.32, -0.8, -q * 0.85, -e * 0.2, 0.1 + q * 0.35, -0.85, k); }; w('L', -s); w('R', s);
  }
  leap(vy, k) { // in volo: ginocchio alto in salita, gambe pronte in discesa
    const u = clamp(vy / 8, -1, 1); if (u > 0) this.pose({ ax: -0.12, cL: 1.35, gL: -1.5, pL: -0.3, cR: -0.55, gR: -0.75, pR: -0.5, bx: -0.12, tx: 0.1 }, k); else this.pose({ ax: 0.05, cL: 0.85 + u * 0.3, gL: -0.85 - u * 0.45, cR: 0.35, gR: -0.75 - u * 0.4, pL: 0.2, bx: -0.16, tx: 0.2 }, k);
    this.arm('L', -0.85, u > 0 ? 0.1 : 0.45, -0.35, -0.7, 0.5, -0.5, k); this.arm('R', 0.85, u > 0 ? -0.1 : 0.4, 0.2, 0.6, 0.55, -0.35, k);
  }
  tuck(k) { this.pose({ ax: 0, cL: 2.1, gL: -2.2, cR: 2.0, gR: -2.2, bx: -0.75, tx: -0.4 }, k); this.arm('L', -0.25, -0.6, -0.75, 0.3, -0.75, -0.6, k); this.arm('R', 0.25, -0.6, -0.75, -0.3, -0.75, -0.6, k); }
  skid(k) { this.pose({ y: 0.3, ax: 0.95, cL: 0.52, gL: -0.05, pL: 0.3, cR: 1.0, gR: -1.35, bx: -0.22, by: 0.35, tx: -0.5 }, k); this.arm('R', 0.55, -0.6, 0.6, 0.35, -0.75, 0.5, k); this.arm('L', -0.6, -0.1, -0.75, -0.25, 0.35, -0.9, k); }
  cheer(t, k) { const j = Math.abs(Math.sin(t * 6)); this.pose({ y: 0.95 + j * 0.12, cL: 0.25 * j, gL: -0.4 * j, cR: 0.25 * j, gR: -0.4 * j, bx: 0.08, tx: 0.12 }, k); this.arm('L', -0.4, 0.95, -0.1, -0.15, 1, -0.1, k); this.arm('R', 0.4, 0.95, -0.1, 0.15, 1, -0.1, k); }
  run(t) { const s = Math.sin(t); for (const [k, n] of [[1, 'L'], [-1, 'R']]) { this.b['co' + n].rotation.x = s * k * 0.7; this.b['ga' + n].rotation.x = -Math.max(0, -Math.cos(t) * k) * 1.1; } }
}

export class Horse {
  constructor(coat) {
    const r = HO.make(); this.b = r.b; this.g = new THREE.Group(); this.ph = Math.random(); this.k = 0;
    const m = new THREE.SkinnedMesh(G.c[coat], M.manto); m.add(r.root); m.bind(r.skeleton); m.castShadow = true; m.frustumCulled = false; this.g.add(m);
    const hm = new THREE.SkinnedMesh(G.crini[coat], M.crini); hm.bind(r.skeleton, new THREE.Matrix4()); hm.frustumCulled = false; hm.castShadow = true; this.g.add(hm);
    this.seat = new THREE.Group(); this.seat.position.set(0, -0.52, 0.05); r.b.corpo.add(this.seat);
  }
  // Il galoppo avanza con la strada percorsa: niente zoccoli che pattinano.
  update(dt, speed, jump = 0, brake = 0) {
    const b = this.b, run = clamp(speed / 16), stride = lerp(2.2, 6.2, run), old = this.ph; this.ph += (speed * dt) / stride;
    const p = this.ph * Math.PI * 2, amp = lerp(0.12, 0.62, run) * clamp(speed / 2), air = jump > 0.02 ? 1 : 0; this.k += (air - this.k) * Math.min(1, dt * 12);
    const k = this.k, j = 1 - k;
    b.corpo.position.y = 1.3 + (Math.sin(p * 1 + 1.2) * 0.07 * run) * j - brake * 0.07;
    b.corpo.rotation.x = Math.sin(p + 2.4) * 0.075 * run * j + k * 0.1 - brake * 0.09;
    b.collo.rotation.x = -Math.sin(p + 2.0) * 0.12 * run + 0.02 * run + brake * 0.12; b.capo.rotation.x = Math.sin(p + 1.5) * 0.06 * run - 0.1 * run - brake * 0.1;
    const L = (n, off, hind) => {
      const t = p + off * Math.PI * 2, sw = Math.cos(t) * amp, fo = Math.max(0, -Math.sin(t)) * lerp(0.4, 1.45, run);
      if (!hind) { b['fa' + n].rotation.x = lerp(sw * 1.05 + fo * 0.3, 0.95, k); b['fb' + n].rotation.x = lerp(-fo, -1.6, k); b['fc' + n].rotation.x = lerp(-fo * 0.45 + sw * 0.2, -0.5, k); }
      else { b['ha' + n].rotation.x = lerp(sw * 0.8 + fo * 0.18, -0.55, k); b['hb' + n].rotation.x = lerp(-fo * 0.62, -0.25, k); b['hc' + n].rotation.x = lerp(fo * 0.78 + sw * 0.12, -0.1, k); b['hd' + n].rotation.x = lerp(-fo * 0.7, -0.5, k); }
    };
    L('L', 0, 0); L('R', 0.12, 0); L('L', 0.52, 1); L('R', 0.62, 1);
    const w = Math.sin(p * 0.5 + U.uTime.value) * 0.12; b.coda1.rotation.set(-0.75 * run + Math.sin(p) * 0.08, w, 0); b.coda2.rotation.set(-0.35 * run + Math.sin(p - 1) * 0.12, w, 0); b.coda3.rotation.set(-0.1 + Math.sin(p - 2) * 0.16, w, 0);
    let hits = 0; for (const o of [0, 0.12, 0.52, 0.62]) if (Math.floor(old + o - 0.25) !== Math.floor(this.ph + o - 0.25)) hits++;
    return air ? 0 : hits;
  }
}
export const gear = () => G;
export { humanPrims, HR, folds, beltOver };
