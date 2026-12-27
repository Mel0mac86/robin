import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp } from './util.js';
import { U, SCAT } from './materials.js';
import { model } from './photo.js';


export const L = 30, SLOTS = 9;
const LAND = new Set(['quercia', 'chioma', 'pino', 'aghi', 'cespuglio', 'erba', 'felce', 'sasso', 'sassoB', 'ceppo', 'ombra']); // non crescono sull'acqua

const WARM = [1.0, 0.56, 0.2], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();

function scatter(n, seed, f) { const r = rng(seed), l = []; for (let i = 0; i < n; i++) l.push(f(r, i)); return mergeGeometries(l); }
function geos() {
  const g = {};
  g.box = new THREE.BoxGeometry(1, 1, 1);
  { // prisma del timpano
    const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath();
    g.prism = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.prism.translate(0, 0, -0.5); g.prism.rotateY(Math.PI / 2);
  }
  const limb = (a, b, r1, r2, seg = 6) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), c = new THREE.CylinderGeometry(r2, r1, l, seg, 1, true); const uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(r1 * 5)), uv.getY(i) * l * 0.4);
    c.translate(0, l / 2, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); c.translate(...a); return c;
  };
  const gnarl = (geo, k) => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), t = Math.atan2(z, x), f = 1 + k * (Math.sin(t * 5 + y * 1.3) * 0.5 + Math.sin(t * 3 - y * 2) * 0.5) + 0.8 * Math.exp(-Math.max(0, y) * 3.2) * (0.6 + 0.5 * Math.sin(t * 5)); if (Math.hypot(x, z) < 1) { a.setX(i, x * f); a.setZ(i, z * f); } } geo.computeVertexNormals(); return geo; };
  const trunk = new THREE.CylinderGeometry(0.2, 0.42, 5.2, 14, 9, true); { const uv = trunk.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2); } trunk.translate(0, 2.5, 0); gnarl(trunk, 0.1);
  g.oak = mergeGeometries([trunk, limb([0, 3.6, 0], [2.3, 6, 0.6], 0.17, 0.06), limb([0, 4.1, 0], [-2.2, 6.2, -0.7], 0.17, 0.06), limb([0, 4.6, 0], [0.4, 7, 2], 0.14, 0.05), limb([0, 4.4, 0], [-0.4, 6.8, -2.1], 0.14, 0.05), limb([0, 4.9, 0], [0.1, 7.8, 0], 0.19, 0.06), limb([0.9, 4.6, 0.2], [2.6, 4.8, 1.3], 0.07, 0.03)]);
  const pt = new THREE.CylinderGeometry(0.05, 0.34, 10.6, 9, 6, true); { const uv = pt.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 5); } pt.translate(0, 5.3, 0); g.pine = gnarl(pt, 0.05);
  const card = (w, h) => new THREE.PlaneGeometry(w, h);
  const soft = (geo, cy, k) => { const a = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < a.count; i++) { p3.set(a.getX(i), (a.getY(i) - cy) * k, a.getZ(i)).normalize(); p3.multiplyScalar(0.8); n.setXYZ(i, n.getX(i) * 0.35 + p3.x, n.getY(i) * 0.35 + p3.y, n.getZ(i) * 0.35 + p3.z); } return geo; };
  g.leaves = soft(scatter(128, 11, (r) => {
    const a = r() * 6.28, u = r.range(-0.75, 1), d = Math.cbrt(r.range(0.25, 1)), c = card(r.range(1.5, 2.4), r.range(1.5, 2.4)); c.rotateX(r.range(-1.2, 1.2)); c.rotateY(r() * 6.28);
    const k = Math.sqrt(1 - u * u * 0.8); c.translate(Math.cos(a) * 3.1 * k * d, 6.7 + u * 1.9 * d, Math.sin(a) * 3.1 * k * d); return c;
  }), 5.6, 1.3);
  g.needles = soft(scatter(66, 12, (r, i) => {
    const t = i / 66, y = 2.4 + t * 9.6, w = (1 - t) * 3.4 + 0.9, a = i * 2.4, c = card(w, w * 0.8); c.rotateX(-1.15); c.translate(0, 0, w * 0.42); c.rotateY(a); c.translate(0, y, 0); return c;
  }), 3, 0.5);
  g.bush = soft(scatter(20, 13, (r) => { const a = r() * 6.28, d = r() * 0.7, c = card(1.1, 1.1); c.rotateX(r.range(-1, 1)); c.rotateY(r() * 6); c.translate(Math.cos(a) * d, r.range(0.2, 0.9), Math.sin(a) * d); return c; }), 0, 1);
  g.tuft = scatter(3, 14, (r, i) => { const c = card(0.75, 0.6); c.translate(0, 0.28, 0); c.rotateY(i * 1.05); return c; }); { const n = g.tuft.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
  g.fern = scatter(6, 15, (r, i) => { const c = card(0.6, 1.1); c.translate(0, 0.5, 0); c.rotateX(-0.85 - r() * 0.3); c.rotateY(i * 1.05 + r() * 0.4); return c; }); { const n = g.fern.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
  g.rock = new THREE.IcosahedronGeometry(0.5, 1); { const a = g.rock.attributes.position; for (let i = 0; i < a.count; i++) { p3.fromBufferAttribute(a, i); const f = 1 + 0.18 * Math.sin(p3.x * 9 + 1) * Math.cos(p3.z * 8) + 0.12 * Math.sin(p3.y * 13); a.setXYZ(i, p3.x * f, p3.y * f * 0.75, p3.z * f); } g.rock.computeVertexNormals(); }
  g.barrel = model(['botte', 'fondo'], [0.86, 1, 0.86]); g.crate = model('cassa', [1, 0.42, 0.52], 1); g.chest = model(['cassone', 'coperchio'], [1.15, 0.72, 0.68], 1); g.rockA = model('sasso1', [1, 0.7, 1.35]); g.rockB = model('sasso2', [1.05, 0.85, 1]); g.stump = model('ceppo', 0, 1);
  const w = [new THREE.TorusGeometry(0.46, 0.055, 6, 22), new THREE.CylinderGeometry(0.09, 0.09, 0.18, 10).rotateX(Math.PI / 2)]; for (let i = 0; i < 5; i++) w.push(new THREE.BoxGeometry(0.9, 0.05, 0.05).rotateZ((i * Math.PI) / 5)); g.wheel = mergeGeometries(w); g.wheel.rotateY(Math.PI / 2);
  g.log = model('tronco', [1, 1.05, 1.05]);
  { // corda tesa tra le case, con bandierine
    const l = []; for (let i = 0; i < 12; i++) { const y = (t) => Math.pow(t * 2 - 1, 2) - 1, a = i / 12, b = (i + 1) / 12, c = new THREE.BoxGeometry(1 / 12, 0.02, 0.02); const P = c.attributes.position; for (let j = 0; j < P.count; j++) P.setY(j, P.getY(j) + P.getX(j) * 12 * (y(b) - y(a))); c.translate(a + 1 / 24 - 0.5, (y(a) + y(b)) / 2, 0); l.push(c); } g.rope = mergeGeometries(l);
  }
  g.lamp = mergeGeometries([new THREE.CylinderGeometry(0.1, 0.075, 0.26, 6)]);
  const cap = new THREE.ConeGeometry(0.16, 0.14, 6); cap.translate(0, 0.2, 0); const bs = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 6); bs.translate(0, -0.15, 0); const br = []; for (let i = 0; i < 6; i++) { const c = new THREE.BoxGeometry(0.014, 0.28, 0.014); c.translate(Math.cos((i * Math.PI) / 3) * 0.095, 0, Math.sin((i * Math.PI) / 3) * 0.095); br.push(c); } g.cage = mergeGeometries([cap, bs, ...br]);
  g.cone = new THREE.CylinderGeometry(0.06, 1, 1, 28, 6, true); g.cone.translate(0, -0.5, 0);
  g.quad = new THREE.PlaneGeometry(1, 1); g.flat = new THREE.PlaneGeometry(1, 1); g.flat.rotateX(-Math.PI / 2);
  g.cloth = new THREE.PlaneGeometry(1, 1, 4, 8);
  // occlusione dentro le chiome e alla base dell'erba, scritta nei vertici
  const shade = (geo, f) => { const a = geo.attributes.position, k = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) k.fill(clamp(f(a.getX(i), a.getY(i), a.getZ(i)), 0.12, 1.7), i * 3, i * 3 + 3); geo.setAttribute('color', new THREE.BufferAttribute(k, 3)); };
  shade(g.leaves, (x, y, z) => 0.1 + 0.3 * Math.hypot(x, z) + 0.17 * (y - 4.6)); shade(g.needles, (x, y, z) => 0.2 + 0.42 * Math.hypot(x, z) + 0.02 * y); shade(g.bush, (x, y, z) => 0.2 + 0.55 * y + 0.25 * Math.hypot(x, z)); shade(g.tuft, (x, y) => 0.5 + y * 3); shade(g.fern, (x, y, z) => 0.25 + Math.hypot(x, z) * 1.1);
  return g;
}

// Tecnica 6: coni e aloni additivi, senza scrittura in profondità, sfumati ai bordi e verso terra.
const volume = (vs, fs, add = true) => new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
  vertexShader: `varying vec2 vUv2; varying vec3 vC,vN,vP; varying float vD,vR; uniform float uTime; void main(){ vUv2=uv; vC=instanceColor; vR=fract(dot(instanceMatrix[3].xyz,vec3(.1373,.7317,.2191))); vec4 w=instanceMatrix*vec4(position,1.); vN=vec3(0.); ${vs} vP=w.xyz; vec4 mv=viewMatrix*w; vD=length(mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec2 vUv2; varying vec3 vC,vN,vP; varying float vD,vR; uniform float uTime,uVol,uEmi,uAO,uFogDen; uniform sampler2D uNoise; ${SCAT} void main(){ float a; vec3 c=vC; ${fs} gl_FragColor=vec4(c,a); }`,
});
export const fx = {
  bruma: volume(`vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); w=vec4(instanceMatrix[3].xyz+r*position.x*length(instanceMatrix[0].xyz)+vec3(0.,position.y*length(instanceMatrix[1].xyz),0.),1.);`,
    `vec2 e=smoothstep(0.,.42,vUv2)*smoothstep(1.,.45,vUv2); float up=vC.b>.9?1.:0.; vec2 q=vUv2*vec2(.45,.22)+vec2(vR*7.+uTime*.006*(1.-up),vR*3.-uTime*.045*up); float n=texture2D(uNoise,q).r*.6+texture2D(uNoise,q*2.7+uTime*.004).g*.4;
    a=e.x*e.y*smoothstep(.34,.7,n)*vC.r*smoothstep(3.,14.,vD)*uVol; c=mist(vec3(.03,.045,.065),vP-cameraPosition)*1.15;`, false),
  cono: volume('vN=normalize(mat3(instanceMatrix)*normal);', `vec3 V=normalize(cameraPosition-vP); float e=abs(dot(normalize(vN),V)); float h=1.-vUv2.y;
    a=pow(1.-h,1.7)*smoothstep(0.,.9,e)*e*.17*smoothstep(0.,1.6,vP.y)*smoothstep(1.5,6.,vD)*exp(-vD*.012)*uVol*uEmi; a*=.88+.12*sin(uTime*.7+vP.x*2.+vP.y*3.);`),
  alone: volume(`vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); w=vec4(instanceMatrix[3].xyz+(r*position.x+u*position.y)*length(instanceMatrix[0].xyz),1.);`,
    `float d=length(vUv2-.5)*2.; a=pow(max(0.,1.-d),3.)*.42*smoothstep(1.,6.,vD)*exp(-vD*.008)*uVol*uEmi*(.9+.1*sin(uTime*8.+vR*50.));`),
  chiazza: volume('w.y+=.0;', `float d=length(vUv2-.5)*2.; a=pow(max(0.,1.-d),2.)*.2*exp(-vD*.016)*uEmi;`),
  ombra: volume('', `float d=length(vUv2-.5)*2.; a=pow(max(0.,1.-d),1.3)*.85*uAO*exp(-vD*.02)*vC.r; c=vec3(.004,.006,.01);`, false),
};

const TYPES = { // geometria, materiale, copie per blocco, ombra, solo camera principale
  pietra: ['box', 'pietra', 110, 1], mattoni: ['box', 'mattoni', 30, 1], intonaco: ['box', 'intonaco', 30, 1], timpano: ['prism', 'intonaco', 14, 0], legno: ['box', 'legno', 1420, 1],
  tetto: ['box', 'tetto', 32, 1], vetro: ['box', 'finestra', 112, 0], metallo: ['box', 'metallo', 40, 0], paglia: ['rock', 'paglia', 8, 1],
  botte: ['barrel', 'botte', 36, 1], cassa: ['crate', 'cassa', 44, 1], porta: ['box', 'porta', 48, 1], tettoPaglia: ['box', 'tettoPaglia', 20, 1], lastrico: ['box', 'lastrico', 2, 1], sponda: ['box', 'terra', 8, 0, 1], argine: ['box', 'pietra', 16, 0, 1], sostegno: ['box', 'legno', 60, 0, 1], acqua: ['flat', 'acqua', 4, 0, 1], ceppo: ['stump', 'ceppo', 3, 1], ruota: ['wheel', 'legno', 10, 1], corda: ['rope', 'corda', 10, 0], lampada: ['lamp', 'vetro', 14, 0], gabbia: ['cage', 'metallo', 14, 0],
  quercia: ['oak', 'corteccia', 20, 1], pino: ['pine', 'cortecciaPino', 22, 1], chioma: ['leaves', 'foglie', 20, 1], aghi: ['needles', 'aghi', 22, 1], cespuglio: ['bush', 'foglie', 44, 0], erba: ['tuft', 'erba', 440, 0, 1], felce: ['fern', 'felce', 60, 0, 1], sasso: ['rockA', 'sasso', 22, 1], sassoB: ['rockB', 'sasso', 24, 1],
  tronco: ['log', 'tronco', 12, 1], insegna: ['box', 'insegna', 8, 1], stendardo: ['cloth', 'stendardo', 26, 0],
  bruma: ['quad', fx.bruma, 12, 0, 1],
  cono: ['cone', fx.cono, 18, 0, 1], alone: ['quad', fx.alone, 18, 0], chiazza: ['flat', fx.chiazza, 16, 0, 1], ombra: ['flat', fx.ombra, 70, 0, 1],
};

export class World {
  constructor(scene, mats) {
    this.group = new THREE.Group(); scene.add(this.group); this.geo = geos(); this.t = {}; this.slots = [];
    for (const [k, [g, m, per, sh, main]] of Object.entries(TYPES)) {
      const mesh = new THREE.InstancedMesh(this.geo[g], typeof m === 'string' ? mats[m] : m, per * SLOTS);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(per * SLOTS * 3).fill(1), 3);
      mesh.instanceMatrix.array.fill(0); mesh.frustumCulled = false; mesh.castShadow = !!sh; mesh.receiveShadow = typeof m === 'string' && !sh ? false : !!sh; mesh.name = k;
      if (main) mesh.layers.set(1);
      if (k === 'ombra') mesh.renderOrder = 1; if (k === 'chiazza') mesh.renderOrder = 2; if (k === 'bruma') mesh.renderOrder = 4; if (k === 'cono' || k === 'alone') mesh.renderOrder = 5;
      this.group.add(mesh); this.t[k] = { mesh, per, n: 0 };
    }
    for (let i = 0; i < SLOTS; i++) this.slots.push({ i: -1, lamps: [], obst: [] });
  }
  put(k, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, c = 0xffffff, rx = 0, rz = 0) {
    if (LAND.has(k) && this.wet(-z)) return;
    const t = this.t[k]; if (t.n >= t.per) { t.over = (t.over || 0) + 1; return; } const id = this.cur * t.per + t.n++;
    m4.compose(p3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s3.set(sx, sy, sz)); m4.toArray(t.mesh.instanceMatrix.array, id * 16);
    const a = t.mesh.instanceColor.array; if (Array.isArray(c)) { a[id * 3] = c[0]; a[id * 3 + 1] = c[1]; a[id * 3 + 2] = c[2]; } else { col.set(c); a[id * 3] = col.r; a[id * 3 + 1] = col.g; a[id * 3 + 2] = col.b; }
  }
  // Un blocco che esce dall'inquadratura viene riscritto più avanti: nessuna memoria nuova.
  build(slot, i) {
    this.cur = slot; const S = this.slots[slot]; S.i = i; S.lamps.length = 0; S.obst.length = 0; this.S = S;
    for (const k in this.t) this.t[k].n = 0;
    const r = rng(7001 + i * 977 + this.n * 131), z0 = -i * L, zone = this.P.lv.zone;
    if (zone === 0) this.forest(r, z0, 1); else { if (zone === 3) this.castle(r, z0, i); else this.town(r, z0, zone, i); this.forest(r, z0, 0.28); }
    const a = i * L, b = a + L, P = this.P, own = (o) => o.d >= a && o.d < b;
    for (const o of P.obst) if (own(o)) this.obstacle(o, zone); for (const o of P.plats) if (own(o)) this.platform(o, zone); for (const o of P.pits) if (own(o)) this.pit(o, zone); if (own({ d: P.lv.len }) && !P.lv.boss) this.finish(-P.lv.len, zone);
    for (const k in this.t) {
      const { mesh, per, n } = this.t[k], a = mesh.instanceMatrix, c = mesh.instanceColor, o = slot * per; a.array.fill(0, (o + n) * 16, (o + per) * 16);
      a.addUpdateRange(o * 16, per * 16); a.needsUpdate = true; c.addUpdateRange(o * 3, per * 3); c.needsUpdate = true;
    }
  }
  update(playerZ) {
    const first = Math.floor(-playerZ / L) - 1;
    for (let k = first; k < first + SLOTS; k++) { const s = ((k % SLOTS) + SLOTS) % SLOTS; if (this.slots[s].i !== k) this.build(s, k); }
  }
  load(n, P) { this.n = n; this.P = P; this.reset(); }
  wet(d, m = 0.4) { for (const p of this.P.pits) if (d > p.d - m && d < p.d + p.len + m) return true; return false; }
  reset() { for (const s of this.slots) s.i = -999; }
  lamp(x, y, z, k = 1, cone = true, c = WARM) {
    this.put('lampada', x, y, z, 1, 1, 1, 0, c.map((v) => v * 7 * k)); this.put('gabbia', x, y, z);
    if (cone) this.put('cono', x, y + 0.05, z, y * 0.62, y * 1.02, y * 0.62, 0, c); this.put('alone', x, y, z, 3.6, 3.6, 1, 0, c); this.put('chiazza', x, 0.035, z, y * 3.1, 1, y * 3.1, 0, c);
    this.S.lamps.push({ x, y, z, k, c });
  }
  post(x, z, side, k = 1) {
    if (this.wet(-z, 1)) return;
    this.put('legno', x, 1.75, z, 0.13, 3.5, 0.13, 0, 0x8a7a6a); this.put('legno', x - side * 0.4, 3.35, z, 0.95, 0.09, 0.09, 0, 0x8a7a6a); this.put('legno', x - side * 0.25, 3.08, z, 0.62, 0.06, 0.06, 0, 0x8a7a6a, 0, -side * 0.75);
    this.put('metallo', x - side * 0.75, 3.22, z, 0.02, 0.22, 0.02); this.put('ombra', x, 0.03, z, 0.8, 1, 0.8); this.lamp(x - side * 0.75, 2.98, z, k);
  }
  forest(r, z0, dens) {
    const wild = dens === 1, near = wild ? 6.6 : 17;
    for (let k = 0; k < 20 * dens; k++) { const s = k % 2 ? 1 : -1, x = s * (near + Math.pow(r(), 1.6) * 26 + 0.6), z = z0 - r() * L, h = r.range(0.85, 1.5), a = r() * 6.28; this.put('quercia', x, 0, z, h, h * r.range(0.9, 1.2), h, a, r.pick([0xffffff, 0xd8d0c4, 0xc4ccc0])); this.put('chioma', x, 0, z, h, h * 1.05, h, a, r.pick([0xffffff, 0xd8e6b0, 0xb8d0a0, 0xe8d49a])); this.put('ombra', x, 0.03, z, 3.2 * h, 1, 3.2 * h); }
    for (let k = 0; k < 22 * dens; k++) { const s = k % 2 ? 1 : -1, x = s * (near + 3 + r() * 30), z = z0 - r() * L, h = r.range(0.8, 1.5), a = r() * 6.28; this.put('pino', x, 0, z, h, h, h, a); this.put('aghi', x, 0, z, h, h, h, a, r.pick([0xffffff, 0xc8dcd0, 0xb0c8b8])); }
    if (!wild) return;
    for (let k = 0; k < 24; k++) { const s = k % 2 ? 1 : -1, b = r.range(0.7, 1.7); this.put('cespuglio', s * r.range(6.6, 16), 0, z0 - r() * L, b, b * 0.9, b, r() * 6, r.pick([0xb8c8a0, 0x9ab088, 0xd0c890])); }
    for (let k = 0; k < 400; k++) { const s = k % 2 ? 1 : -1, x = s * (4.9 + Math.pow(r(), 1.8) * 13), b = r.range(0.6, 1.5); this.put('erba', x, 0, z0 - r() * L, b, b, b, r() * 6, r.pick([0xffffff, 0xc8d8a8, 0xe0cc90])); }
    for (let k = 0; k < 56; k++) { const s = k % 2 ? 1 : -1, b = r.range(0.7, 1.4); this.put('felce', s * r.range(5.8, 15), 0, z0 - r() * L, b, b, b, r() * 6); }
    for (let k = 0; k < 28; k++) { const s = k % 2 ? 1 : -1, b = r.range(0.2, 1) ** 1.6 * 1.7; this.put(k % 4 < 2 ? 'sasso' : 'sassoB', s * r.range(5.4, 13), b * 0.15, z0 - r() * L, b * 1.3, b, b, r() * 6); }
    for (let k = 0; k < 2; k++) { const b = r.range(0.7, 1.25); this.put('ceppo', r.pick([-1, 1]) * r.range(6.2, 11), -0.06, z0 - r() * L, b, b, b, r() * 6); }
    if (r.chance(0.72)) { const s = r.chance(0.5) ? 1 : -1; this.post(s * 5.7, z0 - r.range(4, L - 4), s); }
    for (let k = 0; k < 3; k++) this.put('cono', r.range(-16, 16), 13, z0 - r() * L, 2.2, 16, 2.2, 0, [0.3, 0.46, 0.75], 0.5, -0.32); // raggi di luna
    for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, h = r.range(2.2, 4.5); this.put('bruma', s * r.range(5, 24), h * 0.42, z0 - r() * L, r.range(13, 22), h, 1, 0, [r.range(0.35, 0.7), 0, 0]); } // banchi di foschia
    for (let k = 0; k < 16; k++) { const b = r.range(0.35, 0.7); this.put('erba', r.pick([-1, 1]) * r.range(3.7, 5), 0, z0 - r() * L, b, b * 0.8, b, r() * 6, 0xc8d8a8); }
    if (r.chance(0.3)) this.poster(r, r.pick([-1, 1]) * 5.9, z0 - r.range(3, 25));
  }
  poster(r, x, z) { this.put('legno', x, 0.9, z, 0.12, 1.8, 0.12); this.put('insegna', x, 1.55, z + 0.08, 0.75, 0.95, 0.04, 0, [10 / 16, 0, 0], 0, r.range(-0.1, 0.1)); }
  gate(z, big) {
    const m = big ? 'pietra' : 'porta', h = big ? 9 : 5.2;
    for (const s of [-1, 1]) {
      this.put(m, s * 7.6, h / 2, z, 4, h, 4, 0, big ? 0xffffff : 0x9a8a78); this.put('ombra', s * 7.6, 0.03, z + 2, 7, 1, 5);
      if (big) { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b += 2) this.put('pietra', s * 7.6 + a * 1.55, h + 0.45, z + b * 1.7, 0.9, 0.9, 0.6); this.put('stendardo', s * 7.6, 5.4, z + 2.12, 1.7, 3.8, 1, 0, [8 / 16, 0, 0]); this.put('pietra', s * 17, 3, z, 15, 6, 2.2); }
      else { this.put('tetto', s * 7.6 + 1.25, h + 0.8, z, 3.2, 0.14, 4.8, 0, 0xffffff, 0, -0.75); this.put('tetto', s * 7.6 - 1.25, h + 0.8, z, 3.2, 0.14, 4.8, 0, 0xffffff, 0, 0.75); for (let k = 0; k < 16; k++) this.put('porta', s * (10 + k * 0.62), 1.6 + (k % 3) * 0.1, z, 0.55, 3.3, 0.4, 0, 0x8a7a68); this.put('stendardo', s * 7.6, 3.2, z + 2.12, 1.4, 2.6, 1, 0, [9 / 16, 0, 0]); }
      this.lamp(s * 5.2, big ? 4.3 : 3.6, z + 2.3, 1.3);
    }
    this.put(m, 0, big ? 7.6 : 4.9, z, 11.4, big ? 2.4 : 0.5, big ? 3.4 : 0.5); if (big) { for (let a = -3; a < 4; a++) this.put('pietra', a * 1.6, 9.2, z + 1.4, 0.9, 0.9, 0.6); for (let a = -9; a < 10; a++) this.put('metallo', a * 0.56, 5.9, z, 0.07, 1.3, 0.07); }
    else this.put('legno', 0, 4.3, z, 11.4, 0.25, 0.25);
  }
  house(r, side, zc, w, zone) {
    const X = 6.7, dep = 6.2, h0 = 2.75, fl = zone === 2 ? r.int(1, 3) : r.int(1, 2), hf = 2.4, tint = r.pick([0xffffff, 0xf0dcb8, 0xe0c8a8, 0xd8d8c8, 0xe8c0a0, 0xc8d0c8]), tim = r.pick([0x6a5a50, 0x58483c, 0x7a6858]), base = r.pick(['pietra', 'pietra', 'mattoni']), roof = r.chance(zone === 1 ? 0.55 : 0.12) ? 'tettoPaglia' : 'tetto', thick = roof === 'tetto' ? 0.16 : 0.42;
    const at = (k, d, y, u, sd, sy, su, c, rx = 0, rz = 0) => this.put(k, side * (X + d), y, zc + u, sd, sy, su, 0, c, rx, rz * side);
    const glow = () => { const on = r(), k = r.range(0.9, 3); return on < 0.42 ? [0.02, 0.025, 0.04] : [k, k * r.range(0.46, 0.6), k * r.range(0.12, 0.26)]; };
    const win = (d, y, u, sw, sh, end) => { // end: finestra sul fianco che guarda chi arriva
      const c = glow(), P = end ? (k, a, b, c1, A, B, cc) => at(k, d + a, y + b, u + c1, A, B, 0.07, cc) : (k, a, b, c1, A, B, cc) => at(k, d - c1, y + b, u + a, 0.07, B, A, cc);
      P('vetro', 0, 0, 0.0, sw, sh, c); for (const s of [-1, 1]) { P('legno', s * sw * 0.5, 0, 0.03, 0.08, sh + 0.12, tim); P('legno', 0, s * sh * 0.5, 0.03, sw + 0.1, 0.08, tim); P('legno', s * (sw * 0.75 + 0.08), 0, 0.035, sw * 0.42, sh, 0xa88868); } P('legno', 0, 0, 0.03, 0.045, sh, tim); P('legno', 0, 0, 0.03, sw, 0.045, tim);
    };
    at(base, dep / 2, h0 / 2, 0, dep, h0, w, base === 'pietra' ? r.pick([0xffffff, 0xd8d0c4]) : 0xffffff);
    this.put('ombra', side * (X + 0.1), 0.03, zc, 3, 1, w * 1.35); this.put('ombra', side * (X + dep / 2), 0.03, zc + w / 2, dep * 1.2, 1, 2.6);
    const du = r.range(-w * 0.3, w * 0.3); at('porta', -0.03, 1.05, du, 0.1, 2.1, 1.05, 0xd8b890); at('legno', -0.05, 2.17, du, 0.16, 0.16, 1.35, tim); at('pietra', -0.3, 0.08, du, 0.7, 0.16, 1.3);
    win(-0.03, 1.55, du > 0 ? du - w * 0.42 : du + w * 0.42, 0.85, 0.85, false); if (r.chance(0.6)) win(1.6, 1.55, w / 2 + 0.03, 0.8, 0.85, true);
    let f = 0; for (let k = 0; k < fl; k++) {
      f = -0.38 * (k + 1); const y = h0 + hf * k, D = dep - f, m = f + D / 2;
      at('intonaco', m, y + hf / 2, 0, D, hf, w, tint); const n = Math.round(w / 1.45);
      for (const yy of [y + 0.09, y + hf - 0.08]) { at('legno', f - 0.03, yy, 0, 0.14, 0.18, w + 0.12, tim); at('legno', f + D / 2, yy, w / 2 + 0.03, D, 0.18, 0.14, tim); }
      for (let j = 0; j <= n; j++) at('legno', f - 0.02, y + hf / 2, -w / 2 + (j * w) / n, 0.12, hf, 0.15, tim);
      for (let j = 0; j <= 4; j++) at('legno', f + (j * D) / 4, y + hf / 2, w / 2 + 0.02, 0.15, hf, 0.12, tim);
      for (let j = 0; j < n; j++) { const u = -w / 2 + ((j + 0.5) * w) / n; if (j % 2 === (k + (side > 0 ? 0 : 1)) % 2) win(f - 0.02, y + hf * 0.53, u, 0.62, 0.95, false); else at('legno', f - 0.015, y + hf / 2, u, 0.1, Math.hypot(w / n, hf) * 0.94, 0.13, tim, (j + k) % 4 < 2 ? Math.atan2(w / n, hf) : -Math.atan2(w / n, hf)); }
      win(f + D * 0.375, y + hf * 0.53, w / 2 + 0.02, 0.62, 0.95, true); at('legno', f + D * 0.125, y + hf / 2, w / 2 + 0.015, 0.13, hf, 0.1, tim, 0, -0.5); if (r.chance(0.5)) win(f + D * 0.625, y + hf * 0.53, w / 2 + 0.02, 0.62, 0.95, true);
      for (let j = 0; j <= n; j++) at('legno', f + 0.24, y - 0.1, -w / 2 + (j * w) / n, 0.5, 0.16, 0.16, tim);
    }
    const top = h0 + hf * fl, D = dep - f, xc = side * (X + f + D / 2), rc = r.pick([0xffffff, 0xd0b8a8, 0xb8c0b8, 0xe0c0a0]);
    if (r.chance(0.65)) { // timpano verso la strada
      const H = w * 0.62, a = Math.atan2(H, w / 2), l = Math.hypot(H, w / 2) + 0.55; this.put('timpano', xc, top, zc, D - 0.1, H, w, 0, tint);
      for (const s of [-1, 1]) this.put(roof, xc - side * 0.2, top + H / 2 - 0.08, zc + s * (w / 4 + 0.13), l, thick, D + 0.9, -Math.PI / 2 * s, rc, 0, -a);
      const x = f - 0.02; at('legno', x, top + H * 0.42, 0, 0.12, H * 0.84, 0.15, tim); at('legno', x, top + H * 0.4, 0, 0.12, 0.14, w * 0.58, tim); for (const s of [-1, 1]) at('legno', f - 0.62, top + H / 2 - 0.05, s * w * 0.27, 0.1, l, 0.2, tim, -s * (Math.PI / 2 - a)); if (w > 5.5) win(x, top + H * 0.2, -w * 0.13, 0.5, 0.6, false);
    } else {
      const H = D * 0.5, a = Math.atan2(H, D / 2), l = Math.hypot(H, D / 2) + 0.6; this.put('timpano', xc, top, zc, w - 0.1, H, D, Math.PI / 2, tint);
      for (const s of [-1, 1]) this.put(roof, xc + s * (D / 4 + 0.13), top + H / 2 - 0.08, zc, l, thick, w + 0.7, 0, rc, 0, -s * a);
      at('legno', f + D / 2, top + H * 0.42, w / 2 + 0.0, 0.15, H * 0.84, 0.12, tim); at('legno', f + D / 2, top + H * 0.36, w / 2 + 0.0, D * 0.62, 0.14, 0.12, tim);
    }
    const cu = r.range(-0.25, 0.25) * w; at('mattoni', f + D * 0.7, top + 2.4, cu, 0.75, 4, 0.75); if (r.chance(0.7)) this.put('bruma', side * (X + f + D * 0.7), top + 7.4, zc + cu, 3.2, 7, 1, 0, [0.6, 0, 1]); // fumo dal camino
    if (r.chance(0.55)) { const u = r.range(-0.3, 0.3) * w, y = h0 - 0.12; at('metallo', f - 0.45, y + 0.02, u, 0.95, 0.04, 0.04); this.put('insegna', side * (X + f - 0.52), y - 0.5, zc + u, 0.85, 0.85, 0.06, 0, [r.int(0, 7) / 16, 0, 0], 0, 0); }
    if (r.chance(0.62)) { const u = (r.chance(0.5) ? 0.46 : -0.46) * w; at('metallo', -0.3, 2.62, u, 0.6, 0.04, 0.04); this.lamp(side * (X - 0.6), 2.4, zc + u, 0.85, true); }
  }
  town(r, z0, zone) {
    for (const s of [-1, 1]) {
      let z = z0 - 0.3; const end = z0 - L;
      while (z > end + 4.8) { let w = r.range(5, zone === 2 ? 8.2 : 7.4); if (z - w < end + 4.8) w = z - end - 0.3; w = Math.min(w, 9); this.house(r, s, z - w / 2, w, zone); z -= w + (r.chance(zone === 2 ? 0.25 : 0.6) ? r.range(0.8, 2.4) : 0.12); }
      this.put('lastrico', s * 5.85, 0.07, z0 - L / 2, 1.7, 0.14, L, 0, 0xb8b4ac); // marciapiede
      for (let k = 0; k < 5; k++) { const x = s * r.range(5.4, 6.2), zz = z0 - r() * L; if (r.chance(0.55)) { const n = r.int(1, 3); for (let a = 0; a < n; a++) this.put('botte', x, 0.62, zz - a * 0.88, 1, 0.96, 1, r() * 6, r.pick([0xffffff, 0xc8a888])); this.put('ombra', x, 0.16, zz - n * 0.44 + 0.44, 1.5, 1, n + 0.6); } else { const b = r.range(0.5, 0.85); const k2 = b * 1.35, a = r() * 6; this.put('cassa', x, 0.14, zz, k2, k2, k2, a); if (r.chance(0.6)) this.put('cassa', x, 0.14 + k2 * 0.42, zz, k2 * 0.85, k2 * 0.85, k2 * 0.85, a + r.range(-0.5, 0.5)); this.put('ombra', x, 0.16, zz, b * 2, 1, b * 2); } }
      if (r.chance(0.45)) this.parked(r, s * 5.0, z0 - r.range(5, 25)); if (r.chance(0.5)) this.post(s * 5.15, z0 - r.range(2, 28), s, 0.9);
      for (let k = 0; k < 5; k++) { const w = r.range(6, 9), h = r.range(6, 10), z = z0 - (k + 0.5) * 6, x = s * r.range(19, 24); if (k % 2) continue; this.put('intonaco', x, h / 2, z, 7, h, w, 0, 0x8a8478); for (const q of [-1, 1]) this.put('tetto', x, h + w * 0.28, z + q * w * 0.27, w * 0.82, 0.2, 7.6, -Math.PI / 2 * q, 0xb0a498, 0, -0.85); }
      for (let k = 0; k < 14; k++) this.put('erba', s * r.range(5.0, 6.6), 0, z0 - r() * L, 0.5, 0.45, 0.5, r() * 6, 0xc8c090);
    }
    const n = zone === 2 ? 2 : 1; for (let k = 0; k < n; k++) { const z = z0 - r.range(3, 27), y = r.range(5.6, 6.8); this.put('corda', 0, y, z, 13, 1.1, 1, 0); for (let a = 0; a < 5; a++) { const t = (a + 0.5) / 5 * 2 - 1; if (zone === 2 ? a % 2 : 1) this.put('stendardo', t * 6, y - 1.1 * (1 - t * t) - 0.42, z, 0.55, 0.8, 1, 0, [(8 + (a % 2)) / 16, 0, 0]); } }
  }
  parked(r, x, z) {
    if (this.wet(-z, 3)) return; // carro in sosta
    const c = r.pick([0xffffff, 0xc8b098, 0xa89080]); this.put('ombra', x, 0.04, z, 2.6, 1, 4); this.put('legno', x, 0.78, z, 1.25, 0.1, 2.5, 0, c); for (const s of [-1, 1]) { this.put('legno', x + s * 0.62, 1.05, z, 0.07, 0.5, 2.5, 0, c); this.put('ruota', x + s * 0.76, 0.55, z + 0.2, 1.1, 1.1, 1.1, 0, c); this.put('legno', x + s * 0.4, 0.55, z - 2, 0.08, 0.08, 1.9, 0, c, 0.25); }
    this.put('legno', x, 1.05, z + 1.22, 1.25, 0.5, 0.07, 0, c); if (r.chance(0.6)) { this.put('paglia', x, 1.2, z + 0.45, 1.3, 1, 1.5, 0.3); this.put('paglia', x, 1.05, z - 0.5, 1.2, 0.8, 1.2, 2); } else this.put('botte', x, 1.32, z, 0.95, 0.95, 0.95, 0, c);
  }
  // ---------- Elementi del percorso ----------
  obstacle(o, zone) {
    const z = -o.d, r = rng(o.s * 1e6), pale = [1.6, 1.35, 1.1];
    if (o.k === 'low') {
      const w = o.w * 2, full = o.l.length > 1; this.put('ombra', o.x, 0.03, z, w * 1.1, 1, 1.8);
      if (zone === 0) { if (full || r.chance(0.6)) this.put('tronco', o.x, 0.36, z, w * (full ? 1.12 : 1.05), 0.8, 0.8, r.range(-0.06, 0.06) + (r.chance(0.5) ? Math.PI : 0), [1.9, 1.75, 1.5]); else { this.put('sassoB', o.x - 0.45, 0.28, z, 1.5, 1, 1, r() * 6); this.put('sassoB', o.x + 0.6, 0.22, z + 0.1, 1.2, 0.85, 0.9, r() * 6); } }
      else if (full || r.chance(0.45)) { const n = full ? 4 : 2; for (let k = 0; k < n; k++) { const x = o.x + (k / (n - 1) - 0.5) * (w - 0.4); for (const a of [0.6, -0.6]) this.put('legno', x, 0.42, z, 0.12, 1.1, 0.12, 0, pale, a); } this.put('legno', o.x, 0.78, z, w, 0.16, 0.16, 0, pale); this.put('legno', o.x, 0.42, z, w, 0.12, 0.12, 0, pale); }
      else if (r.chance(0.5)) for (const q of [-0.55, 0.55]) this.put('botte', o.x + q, 0.4, z, 0.85, 1, 0.85, 0, 0xffffff, Math.PI / 2, 0); // botti coricate
      else for (const q of [-0.6, 0.6]) this.put('cassa', o.x + q, 0, z, 1.15, 1.9, 1.3, r.range(-0.1, 0.1));
    } else if (o.k === 'tall') {
      this.put('ombra', o.x, 0.03, z, 3, 1, 2.8);
      if (zone === 0) { this.put('sassoB', o.x, 1.15, z, 2.1, 3, 1.9, r() * 6); this.put('sasso', o.x + 0.5, 0.3, z + 0.6, 1.1, 1.1, 0.9, r() * 6); this.put('felce', o.x - 0.7, 0, z + 0.8, 0.9); }
      else if (r.chance(0.35)) this.parked(r, o.x, z - 0.3);
      else if (r.chance(0.5)) { for (const q of [-0.46, 0.46]) { this.put('botte', o.x + q, 0.5, z, 1, 1, 1, r() * 6); this.put('botte', o.x + q, 1.47, z, 0.95, 0.95, 0.95, r() * 6); } this.put('botte', o.x, 2.36, z, 0.9, 0.9, 0.9, r() * 6); }
      else { let y = 0; for (let k = 0; k < 4; k++) { const b = 2 - k * 0.12; this.put('cassa', o.x + r.range(-0.08, 0.08), y, z, b, b * 0.85, b * 1.05, r.range(-0.12, 0.12)); y += b * 0.42 * 0.85; } }
    } else {
      const w = o.w * 2, y = o.y0; this.put('ombra', o.x, 0.03, z, w, 1, 1.4);
      for (const q of [-1, 1]) this.put('legno', o.x + q * (o.w - 0.08), (y + 1.5) / 2, z, 0.2, y + 1.5, 0.2, 0, pale);
      if (zone === 0) { this.put('tronco', o.x, y + 0.32, z, w * 1.05, 0.72, 0.72, r.chance(0.5) ? Math.PI : 0, [1.9, 1.75, 1.5]); for (let k = 0; k < w * 0.9; k++) this.put('cespuglio', o.x + (k / (w * 0.9 - 1) - 0.5) * (w - 0.8), y + 0.65, z, 1.1, 1.1, 0.7, r() * 6, 0xe0e8b8); }
      else if (zone === 3) { this.put('legno', o.x, y + 1.42, z, w + 0.2, 0.26, 0.26, 0, pale); for (let k = 0; k < w / 0.34; k++) this.put('metallo', o.x - o.w + 0.24 + k * 0.34, y + 0.66, z, 0.07, 1.32, 0.07); for (const q of [0.12, 0.7]) this.put('metallo', o.x, y + q, z, w - 0.3, 0.07, 0.09); }
      else { this.put('legno', o.x, y + 0.14, z, w + 0.3, 0.28, 0.28, 0, pale); this.put('legno', o.x, y + 1.4, z, w + 0.3, 0.2, 0.2, 0, pale); const n = Math.max(1, Math.round(w / 1.3)); for (let k = 0; k < n; k++) this.put('stendardo', o.x + ((k + 0.5) / n - 0.5) * w, y + 0.82, z + 0.12, (w / n) * 0.86, 1.05, 1, 0, [(8 + (k % 2)) / 16, 0, 0]); }
    }
  }
  platform(o, zone) {
    const w = o.w * 2 + 0.25, m = zone === 3 ? 'pietra' : 'legno', c = zone === 3 ? 0xffffff : [1.5, 1.3, 1.05], z = (d) => -(o.d + d);
    if (!o.h) { this.put('legno', o.x, -0.05, z(o.len / 2), w, 0.14, o.len, 0, c); for (let d = 0.4; d < o.len; d += 2.6) { for (const s of [-1, 1]) this.put('sostegno', o.x + s * (o.w - 0.1), -1.3, z(d), 0.2, 2.6, 0.2); this.put('sostegno', o.x, -0.24, z(d), w + 0.3, 0.2, 0.2); } return; }
    const a = o.ramp || 0, n = o.len - a; this.put(m, o.x, o.h - 0.1, z(a + n / 2), w, 0.2, n, 0, c); this.put('legno', o.x, o.h - 0.06, z(a), w + 0.08, 0.2, 0.16, 0, [2.2, 1.7, 1]); // bordo chiaro: si legge da lontano
    if (a) { const g = Math.atan2(o.h, a), l = Math.hypot(o.h, a); this.put('legno', o.x, o.h / 2 - 0.1, z(a / 2), w, 0.14, l, 0, [1.8, 1.45, 1.05], g); for (let k = 1; k < 6; k++) this.put('legno', o.x, (o.h * k) / 6, z((a * k) / 6), w * 0.9, 0.05, 0.07, 0, [0.8, 0.6, 0.45], g); }
    if (zone === 3) this.put('pietra', o.x, o.h / 2 - 0.1, z(a + n / 2), w - 0.3, o.h - 0.2, n - 0.4);
    else for (let d = a + 0.2; d < o.len; d += (n - 0.4) / Math.max(1, Math.round(n / 3)) - 0.001) for (const s of [-1, 1]) { this.put('legno', o.x + s * (o.w - 0.05), o.h / 2, z(d), 0.16, o.h, 0.16, 0, c); if (d < o.len - 2) this.put('legno', o.x + s * (o.w - 0.02), o.h / 2, z(d + 1.3), 0.08, 0.1, 2.8, 0, c, s > 0 ? 0.4 : -0.4); }
    this.put('ombra', o.x, 0.03, z(o.len / 2), w * 1.25, 1, o.len * 1.1);
  }
  pit(o, zone) {
    const W = zone ? 10.1 : 130, k = zone ? 'argine' : 'sponda', a = -o.d, b = -(o.d + o.len), t = 0.7;
    this.put(k, 0, -1.56, a + t / 2 - 0.05, W, 3, t, 0, zone ? 0xffffff : 0xd8c8b0); this.put(k, 0, -1.56, b - t / 2 + 0.05, W, 3, t, 0, zone ? 0xffffff : 0xd8c8b0);
    if (zone) for (const s of [-1, 1]) this.put(k, s * (W / 2 + 0.3), -1.56, (a + b) / 2, 0.6, 3, o.len + 1.2);
    this.put('acqua', 0, -1.35, (a + b) / 2, W, 1, o.len + 0.6);
    const r = rng(o.d * 97 | 0); if (!zone) for (let q = 0; q < 8; q++) { const s = q % 2 ? 1 : -1; this.put('tronco', s * r.range(7, 20), -1.1, r.range(b + 1, a - 1), r.range(2, 4), 0.6, 0.6, r() * 3); if (q > 2) break; }
  }
  finish(z, zone) {
    if (zone) this.gate(z, zone > 1);
    else { for (const s of [-1, 1]) { this.put('legno', s * 5.1, 2.6, z, 0.42, 5.2, 0.42, 0, 0xc8b8a0); this.put('legno', s * 4.4, 4.5, z, 0.2, 2, 0.2, 0, 0xc8b8a0, 0, s * 0.8); this.lamp(s * 4.3, 3.7, z + 0.4, 1.3); this.put('ombra', s * 5.1, 0.03, z, 2, 1, 2); } this.put('tronco', 0, 5.2, z, 12, 0.7, 0.7); }
    for (let k = -2; k <= 2; k++) this.put('stendardo', k * 1.7, zone > 1 ? 5.6 : zone ? 3.7 : 4.2, z + 0.5 + (zone > 1 ? 1.4 : 0), 1.15, 1.7, 1, 0, [(8 + (Math.abs(k) % 2)) / 16, 0, 0]);
  }
  castle(r, z0, i) {
    for (const s of [-1, 1]) {
      const x = s * 8.2; this.put('pietra', x + s * 1, 3.4, z0 - L / 2, 3, 6.8, L); this.put('pietra', x - s * 0.35, 0.45, z0 - L / 2, 0.5, 0.9, L, 0, 0xc8c8c8); this.put('lastrico', s * 5.9, 0.07, z0 - L / 2, 1.8, 0.14, L, 0, 0xb8b4ac); this.put('ombra', s * 6.3, 0.16, z0 - L / 2, 2.4, 1, L * 1.1);
      for (let k = 0; k < 15; k++) this.put('pietra', x - s * 0.3, 7.25, z0 - 1 - k * 2, 0.6, 0.95, 1.1);
      if ((i + (s > 0 ? 1 : 0)) % 2 === 0) { const z = z0 - 8; this.put('pietra', x + s * 0.6, 5.5, z, 4.6, 11, 5); for (let a = -1; a < 2; a++) { this.put('pietra', x - s * 1.5, 11.5, z + a * 1.8, 0.6, 1, 1); this.put('pietra', x + s * 0.6 + a * 1.8, 11.5, z + 2.3, 1, 1, 0.6); } this.put('stendardo', x - s * 0.6, 6.6, z + 2.56, 1.8, 4.4, 1, 0, [8 / 16, 0, 0]); for (const y of [3, 8.6]) this.put('vetro', x - s * 1.72, y, z, 0.06, 1, 0.45, 0, [2.6, 1.4, 0.35]); }
      for (let k = 0; k < 2; k++) { const z = z0 - 14 - k * 12; for (const q of [-0.5, 0.5]) this.put('pietra', x - s * 0.55, 2.6, z - 2.4 + q * 6, 0.35, 5.2, 0.7); this.put('metallo', s * 6.35, 2.75, z, 0.7, 0.05, 0.05); this.lamp(s * 6.0, 2.55, z, 1); if (r.chance(0.6)) this.put('stendardo', x - s * 0.62, 4.6, z - 4.6, 1.1, 2.8, 1, s * -Math.PI / 2, [9 / 16, 0, 0]); }
      for (let k = 0; k < 4; k++) { const z = z0 - r() * L; if (r.chance(0.5)) { this.put('botte', s * 6, 0.62, z, 1, 0.96, 1, r() * 6); if (r.chance(0.5)) this.put('botte', s * 6.1, 0.62, z - 0.9, 1, 0.96, 1, r() * 6); } else this.put('cassa', s * 5.95, 0.14, z, 1.1, 1.1, 1.1, r() * 6); }
    }
    if (i % 3 === 1) { const z = z0 - 24; this.put('pietra', 0, 7, z, 16, 1.8, 3); for (let a = -4; a < 5; a++) this.put('pietra', a * 1.7, 8.3, z + 1.3, 0.95, 0.9, 0.5); for (const s of [-1, 1]) { this.put('pietra', s * 6.9, 5.4, z, 1.6, 1.5, 2.8, 0, 0xffffff, 0, s * 0.7); this.put('stendardo', s * 2.6, 5.1, z + 1.6, 1.3, 2.2, 1, 0, [8 / 16, 0, 0]); } }
  }
}
