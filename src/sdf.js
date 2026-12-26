import * as THREE from 'three';
// Corpi organici: capsule fuse con bordi morbidi, trasformate in mesh (surface nets) e legate alle ossa.
const P = {};
function dist(c, x, y, z) {
  const px = x - c.ax, py = y - c.ay, pz = z - c.az;
  const h = c.ll ? Math.min(1, Math.max(0, (px * c.dx + py * c.dy + pz * c.dz) / c.ll)) : 0;
  const qx = px - c.dx * h, qy = py - c.dy * h, qz = pz - c.dz * h;
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (c.r1 + (c.r2 - c.r1) * h);
}
export function cap(bone, part, a, b, r1, r2 = r1, k = 0.04) {
  const c = { bone, part, ax: a[0], ay: a[1], az: a[2], dx: b[0] - a[0], dy: b[1] - a[1], dz: b[2] - a[2], r1, r2, k };
  c.ll = c.dx * c.dx + c.dy * c.dy + c.dz * c.dz; return c;
}
export function mesh(prims, boneIndex, cell, opt = {}) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const c of prims) for (const t of [0, 1]) {
    const q = [c.ax + c.dx * t, c.ay + c.dy * t, c.az + c.dz * t], r = Math.max(c.r1, c.r2) + cell * 3;
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - r); hi[i] = Math.max(hi[i], q[i] + r); }
  }
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz);
  const ev = (x, y, z) => {
    let d = 1e3;
    for (const c of prims) { const e = dist(c, x, y, z), k = c.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; }
    return opt.fold ? d + opt.fold(x, y, z) : d;
  };
  const B = 4, R = cell * B * 0.9 + 0.05;
  for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
    const c = ev(lo[0] + (bx + 1.5) * cell, lo[1] + (by + 1.5) * cell, lo[2] + (bz + 1.5) * cell), far = Math.abs(c) > R;
    for (let z = bz; z < Math.min(nz, bz + B); z++) for (let y = by; y < Math.min(ny, by + B); y++) for (let x = bx; x < Math.min(nx, bx + B); x++)
      F[x + nx * (y + ny * z)] = far ? c : ev(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  }
  const id = new Int32Array(F.length).fill(-1), pos = [], idx = [], S = [1, nx, nx * ny];
  const cor = []; for (let i = 0; i < 8; i++) cor.push([i & 1, (i >> 1) & 1, (i >> 2) & 1]);
  const ed = []; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) ed.push([i, i | b]);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z), v = cor.map((c) => F[o + c[0] + c[1] * S[1] + c[2] * S[2]]);
    let m = 0; for (let i = 0; i < 8; i++) if (v[i] < 0) m |= 1 << i;
    if (!m || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, k = 0;
    for (const [a, b] of ed) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      sx += cor[a][0] + (cor[b][0] - cor[a][0]) * t; sy += cor[a][1] + (cor[b][1] - cor[a][1]) * t; sz += cor[a][2] + (cor[b][2] - cor[a][2]) * t; k++;
    }
    id[o] = pos.length / 3; pos.push(lo[0] + (x + sx / k) * cell, lo[1] + (y + sy / k) * cell, lo[2] + (z + sz / k) * cell);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const o = x + nx * (y + ny * z), a = F[o] < 0;
    for (let ax = 0; ax < 3; ax++) if (a !== (F[o + S[ax]] < 0)) {
      const u = S[(ax + 1) % 3], w = S[(ax + 2) % 3], q = [id[o - u - w], id[o - w], id[o], id[o - u]];
      if (q.includes(-1)) continue;
      if (a) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), parts = [];
  const e = cell * 0.6, fall = opt.fall || 0.03;
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const gx = ev(x + e, y, z) - ev(x - e, y, z), gy = ev(x, y + e, z) - ev(x, y - e, z), gz = ev(x, y, z + e) - ev(x, y, z - e), l = 1 / (Math.hypot(gx, gy, gz) || 1);
    nor[i * 3] = gx * l; nor[i * 3 + 1] = gy * l; nor[i * 3 + 2] = gz * l;
    uv[i * 2] = (x + z) * 1.7; uv[i * 2 + 1] = y * 1.7;
    let dm = 9; const ds = prims.map((c) => { const d = dist(c, x, y, z); if (d < dm) dm = d; return d; });
    const w = {}, pw = {};
    prims.forEach((c, j) => {
      const t = Math.exp(-(ds[j] - dm) / fall); if (t > 0.02) w[c.bone] = Math.max(w[c.bone] || 0, t);
      const s = Math.exp(-(ds[j] - dm) / 0.006); if (s > 0.02) pw[c.part] = Math.max(pw[c.part] || 0, s);
    });
    const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0);
    top.forEach(([b, t], j) => { si[i * 4 + j] = boneIndex[b]; sw[i * 4 + j] = t / sum; });
    const over = opt.over && opt.over(x, y, z, Object.keys(pw).sort((a, b) => pw[b] - pw[a])[0]);
    parts.push(over ? { [over]: 1 } : pw);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx); g.userData.parts = parts;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
  return g;
}
// Stessa forma, abiti diversi: condivide i vertici e cambia solo il colore.
export function dress(g, palette) {
  const o = new THREE.BufferGeometry(), c = new Float32Array(g.userData.parts.length * 3), t = new THREE.Color();
  for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  o.setIndex(g.index); o.boundingSphere = g.boundingSphere;
  const pal = {}; for (const k in palette) pal[k] = new THREE.Color(palette[k]);
  g.userData.parts.forEach((p, i) => {
    let s = 0; t.setRGB(0, 0, 0);
    for (const k in p) { const q = pal[k] || pal.tunica || pal.manto; t.r += q.r * p[k]; t.g += q.g * p[k]; t.b += q.b * p[k]; s += p[k]; }
    c[i * 3] = t.r / s; c[i * 3 + 1] = t.g / s; c[i * 3 + 2] = t.b / s;
  });
  o.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return o;
}
