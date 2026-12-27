// Alleggerisce i modelli di Poly Haven e li salva in src/assets/modelli.json
// Uso: npm i --no-save meshoptimizer; node scripts/modelli.mjs <cartella-temporanea>
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const dir = process.argv[2], out = {};
const LIST = [ // nome, modello, filtro dei nodi, triangoli desiderati
  ['botte', 'wine_barrel_01', /barrel_01$/, 440], ['fondo', 'wine_barrel_01', /base|Lid/, 90], ['cassa', 'wooden_crate_01', /./, 300], ['cassone', 'treasure_chest', /bottom|handle|lock/, 1500], ['coperchio', 'treasure_chest', /lid/, 1100],
  ['sasso1', 'rock_moss_set_01', /rock01/, 280], ['sasso2', 'rock_moss_set_01', /rock04/, 280], ['tronco', 'dead_tree_trunk_02', /./, 700], ['ceppo', 'tree_stump_01', /./, 420],
];
const T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, W = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
for (const [name, asset, re, want] of LIST) {
  const g = JSON.parse(readFileSync(`${dir}/${asset}.gltf`)), b = readFileSync(`${dir}/${asset}.bin`), P = [], N = [], U = [], I = [];
  const acc = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], A = T[a.componentType], w = W[a.type], st = v.byteStride || w * A.BYTES_PER_ELEMENT, o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new Float64Array(a.count * w); for (let k = 0; k < a.count; k++) { const s = b.buffer.slice(b.byteOffset + o + k * st, b.byteOffset + o + k * st + w * A.BYTES_PER_ELEMENT), t = new A(s); for (let j = 0; j < w; j++) r[k * w + j] = t[j]; } return r; };
  for (const n of g.nodes) { if (n.mesh === undefined || !re.test(n.name)) continue; const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
    const rot = (x, y, z) => { const [a, c, d, w] = q, ix = w * x + c * z - d * y, iy = w * y + d * x - a * z, iz = w * z + a * y - c * x, iw = -a * x - c * y - d * z; return [ix * w + iw * -a + iy * -d - iz * -c, iy * w + iw * -c + iz * -a - ix * -d, iz * w + iw * -d + ix * -c - iy * -a]; };
    for (const p of g.meshes[n.mesh].primitives) { const o = P.length / 3, ps = acc(p.attributes.POSITION), ns = acc(p.attributes.NORMAL), us = acc(p.attributes.TEXCOORD_0);
      for (let i = 0; i < ps.length; i += 3) { const v = rot(ps[i] * s[0], ps[i + 1] * s[1], ps[i + 2] * s[2]); P.push(v[0] + (/rock/.test(n.name) ? 0 : t[0]), v[1] + (/rock/.test(n.name) ? 0 : t[1]), v[2] + (/rock/.test(n.name) ? 0 : t[2])); N.push(...rot(ns[i], ns[i + 1], ns[i + 2])); } U.push(...us); for (const i of acc(p.indices)) I.push(i + o); } }
  const pos = new Float32Array(P), att = new Float32Array((P.length / 3) * 5); for (let i = 0; i < P.length / 3; i++) { att.set(N.slice(i * 3, i * 3 + 3), i * 5); att.set(U.slice(i * 2, i * 2 + 2), i * 5 + 3); }
  let [idx, err] = S.simplifyWithAttributes(new Uint32Array(I), pos, 3, att, 5, [0.25, 0.25, 0.25, 0.6, 0.6], null, want * 3, 0.5, []);
  if (idx.length > want * 4) [idx, err] = S.simplify(new Uint32Array(I), pos, 3, want * 3, 0.5, ['Permissive']);
  if (idx.length > want * 4) { idx = S.simplifySloppy(new Uint32Array(I), pos, 3, null, want * 3, 0.1)[0]; err = 'sloppy'; }
  const map = new Map(), vi = []; for (const i of idx) { if (!map.has(i)) { map.set(i, vi.length); vi.push(i); } }
  const r = (x, k = 1e4) => Math.round(x * k) / k, o = { p: [], n: [], u: [], i: [...idx].map((i) => map.get(i)) }; for (const i of vi) { for (let j = 0; j < 3; j++) { o.p.push(r(pos[i * 3 + j])); o.n.push(r(N[i * 3 + j], 100)); } o.u.push(r(U[i * 2]), r(U[i * 2 + 1])); }
  const mm = [0, 1, 2].map((a) => { let l = 9, h = -9; for (let i = a; i < o.p.length; i += 3) { l = Math.min(l, o.p[i]); h = Math.max(h, o.p[i]); } return [r(l, 100), r(h, 100)]; });
  out[name] = o; console.log(name, I.length / 3, '->', idx.length / 3, 'vertici', vi.length, 'errore', err, JSON.stringify(mm));
}
writeFileSync(new URL('../src/assets/modelli.json', import.meta.url), JSON.stringify(out));
