import './seme.js';
import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/grenze-gotisch/latin-700.css';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTextures } from '../textures.js';
import { buildMaterials, U } from '../materials.js';
import { buildCharacters, Human } from '../characters.js';
import { World, fx, L as BLOCCO } from '../world.js';
import { Render, MOODS, LEVELS as QUAL } from '../render.js';
import { clamp, lerp, smooth, rng } from '../util.js';
import { scaletta, ultima, X, VOLO, SCIVOLA } from './scaletta.js';
import { creaCattivi, posaCattivo, guardia, pugno, calcio, acquattato, fermo, respira, creaOcchi, occhi } from './cattivi.js';
import { disegna } from './grafica.js';
import { sonoro, wav } from './suono.js';

const QS = new URLSearchParams(location.search), $ = (i) => document.getElementById(i), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// ---- Neve: imbianca tutto ciò che guarda in alto, tranne i personaggi ----
U.uNeve = { value: 0 }; const K = THREE.ShaderChunk;
K.alphamap_pars_fragment += '\nuniform float uNeve;\n';
K.alphamap_fragment += '\n#if defined(STANDARD) && !defined(SENZA_NEVE) && !defined(FLAT_SHADED)\n if(uNeve>0.){ float nu=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz).y; float nn=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.98,78.23)))*43758.5)*.06; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.64,.76),uNeve*smoothstep(.05,.62,abs(nu)*step(-.15,nu)+nn)); }\n#endif\n';
// ---- Scenari nuovi: cieli e colori delle piante ----
const C3 = (...a) => new THREE.Color(...a), da = (k, o) => ({ ...MOODS[k], ...o });
MOODS.alba = da('alba', { dens: 0.006, esp: 0.98 }); MOODS.giorno = da('giorno', { dens: 0.0058, esp: 0.82 }); MOODS.notte = da('notte', { esp: 1.45, dens: 0.0075 }); MOODS.tempesta = da('tempesta', { esp: 1.4, dens: 0.009 }); MOODS.tramonto = da('tramonto', { esp: 1.12, dens: 0.0075 });
MOODS.autunno = da('alba', { lo: C3(1.25, 0.72, 0.3), hi: C3(0.2, 0.4, 0.68), nube: C3(1.1, 0.8, 0.55), fog: C3(0xc89058), sole: C3(0xffd8a0), forza: 4.1, cielo: 2.5, esp: 0.9, dens: 0.0062 });
MOODS.neve = da('giorno', { lo: C3(0.62, 0.76, 0.95), hi: C3(0.12, 0.28, 0.62), nube: C3(0.7, 0.8, 0.95), fog: C3(0x8aa8cc), scat: C3(0.1, 0.1, 0.12), sole: C3(0xfff0d8), forza: 2.7, cielo: 1.35, tinta: C3(0xa8c4f0), riemp: 0.9, dens: 0.0055, esp: 0.72, luci: 0.8 });
MOODS.stregato = da('notte', { lo: C3(0.2, 0.09, 0.3), hi: C3(0.03, 0.015, 0.08), nube: C3(0.13, 0.06, 0.2), luna: 1.7, fog: C3(0x3a2458), scat: C3(0.32, 0.14, 0.5), sole: C3(0xc0a8ff), forza: 2.6, cielo: 1.7, tinta: C3(0xa888d8), dens: 0.0095, esp: 1.4 });
for (const k in MOODS) MOODS[k].esp *= { notte: 1.3, tempesta: 1.35, stregato: 1.3, neve: 1.12 }[k] || 1.28;
const PELLI = { // tinta delle piante per scenario
  autunno: { chioma: (r) => r.pick([[3.2, 0.9, 0.2], [3.6, 1.5, 0.25], [2.6, 0.55, 0.2], [3.4, 2, 0.35]]), cespuglio: () => [2.2, 0.85, 0.35], erba: () => [1.7, 1.15, 0.5], felce: () => [2, 0.95, 0.35], aghi: () => [1.1, 0.95, 0.6] },
  stregato: { chioma: () => [0.75, 0.5, 1.1], cespuglio: () => [0.8, 0.5, 1.2], erba: () => [0.8, 0.75, 1.3], felce: () => [0.8, 0.7, 1.4], aghi: () => [0.6, 0.55, 1.1] }, neve: { erba: () => [1.4, 1.5, 1.6], felce: () => [1.3, 1.4, 1.5] },
};
const LONTANO = { erba: 48, felce: 48, sasso: 80, sassoB: 80, cespuglio: 85, ceppo: 60, gabbia: 60, lampada: 110, metallo: 85, sostegno: 85, botte: 75, cassa: 75 };
class Scena extends World { // disegna solo ciò che è in vista: il video si calcola senza scheda grafica
  constructor(s, m) { super(s, m); const q = (a) => ({ array: a, addUpdateRange() {}, set needsUpdate(v) { void v; } }); for (const k in this.t) { const t = this.t[k], M = t.mesh, a = M.instanceMatrix.array, c = M.instanceColor.array; t.vera = M; if (new RegExp('^(erba|felce|sassoB|cespuglio|bruma|alone|chiazza' + (QS.get('nc') || '') + ')$').test(k)) M.castShadow = false; M.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(a.length), 16); M.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c.length), 3); t.mesh = { instanceMatrix: q(a), instanceColor: q(c) }; } this.tr = rng(8); }
  put(k, x, y, z, sx, sy, sz, ry, c, rx, rz) { const f = this.pelle?.[k]; super.put(k, x, y, z, sx, sy, sz, ry, f ? f(this.tr) : c, rx, rz); if (k === 'chioma' && this.spoglio) void 0; }
  build(s, i) { this.tr = rng(i * 131 + 5); super.build(s, i); this.sporco = true; }
  stringi(z, dietro = 11) { // copia in testa le sole istanze visibili
    if (!this.sporco && Math.abs(z - this.uz) < 4 && dietro === this.ud) return; this.sporco = false; this.ud = dietro; this.uz = z;
    for (const k in this.t) { const t = this.t[k], a = t.mesh.instanceMatrix.array, c = t.mesh.instanceColor.array, A = t.vera.instanceMatrix.array, Q = t.vera.instanceColor.array, far = LONTANO[k] || 165; const vive = []; for (let i = 0; i < a.length / 16; i++) { const o = i * 16; if (a[o + 15] === 0 || (a[o] === 0 && a[o + 1] === 0 && a[o + 2] === 0)) continue; const w = a[o + 14], lung = Math.max(Math.abs(a[o + 8]), Math.abs(a[o + 10]), Math.abs(a[o + 2]), 3) * 0.6 + 2; if (w > z + dietro + lung || w < z - far) continue; if ((k === 'chioma' || k === 'aghi') && Math.hypot(a[o + 12] - cam.position.x, a[o + 13] - cam.position.y, w - cam.position.z + 1.5) < 5) continue; vive.push([w, i]); } vive.sort((p, q) => q[0] - p[0]); const n = vive.length; for (let e = 0; e < n; e++) { const i = vive[e][1]; for (let j = 0; j < 16; j++) A[e * 16 + j] = a[i * 16 + j]; for (let j = 0; j < 3; j++) Q[e * 3 + j] = c[i * 3 + j]; } t.vera.count = n; t.vera.visible = n > 0; t.vera.instanceMatrix.needsUpdate = t.vera.instanceColor.needsUpdate = true; }
  }
}
const ID = new THREE.Quaternion(), m4 = new THREE.Matrix4(), s3 = V(), qa = new THREE.Quaternion(), UP = V(0, 1, 0);
class Pool { constructor(sc, g, m, n, ord = 0) { const k = (this.m = new THREE.InstancedMesh(g, m, n)); k.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); k.frustumCulled = false; k.renderOrder = ord; k.layers.set(1); sc.add(k); this.n = 0; this.cap = n; }
  put(p, q, sx, sy, sz, c) { if (this.n >= this.cap) return; m4.compose(p, q, s3.set(sx, sy, sz)); this.m.setMatrixAt(this.n, m4); this.m.instanceColor.setXYZ(this.n++, ...c); } fine() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; this.n = 0; } }

let R, W, io, robin, corpo, giro, boss, P, cam, scene, mats, TL, S = null, ph = 0, uz = 0, fiocchi, zucche; const camP = V(), camL = V();
const out = $('v').getContext('2d', { alpha: false });
async function avvio() {
  await Promise.all([document.fonts.load('170px "Lilita One"'), document.fonts.load('700 200px "Grenze Gotisch"')]); const T = await buildTextures(async () => {}); U.uNoise.value = T.rumore; { const an = +(QS.get('an') ?? 2), v = new Set(), f = (o) => { if (!o || typeof o !== 'object' || v.has(o)) return; v.add(o); if (o.isTexture) { o.anisotropy = an; return; } if (o.constructor === Object || Array.isArray(o)) Object.values(o).forEach(f); }; f(T); } mats = buildMaterials(T); for (const k of ['pelle', 'manto', 'crini', 'mantello', 'piuma', 'oro', 'corda', 'finestra', 'vetro', 'insegna', 'stendardo']) mats[k].defines = { ...mats[k].defines, SENZA_NEVE: 1 };
  buildCharacters(mats); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 600); QUAL.video = { ao: +(QS.get('ao') ?? 0), pr: +(QS.get('pr') || 1), refl: 0, shadow: +(QS.get('om') ?? 1024), bloom: 1, lights: +(QS.get('luci') ?? 3), msaa: +(QS.get('msaa') || 0) }; R = new Render($('c'), scene, cam, T); R.on.riflessi = true; R.setLevel('video'); W = new Scena(scene, mats);
  { const F = R.fu; if (F.uVig) { F.uVig.value = 0.28; F.uCon.value = 0.16; F.uTeal.value = 0.25; F.uGrain.value = 0.012; } } robin = new Human('robin'); corpo = new THREE.Group(); giro = new THREE.Group(); giro.position.y = 0.95; robin.g.position.y = -0.95; giro.add(robin.g); corpo.add(giro); scene.add(corpo); boss = creaCattivi(); io = creaOcchi(T); scene.add(io.g); for (const k in boss) scene.add(boss[k].g);
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 0.45 : 1; st[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } const stg = new THREE.ExtrudeGeometry(st, { depth: 0.25, bevelEnabled: false }); stg.translate(0, 0, -0.125);
  // moneta: disco incavato, bordo tondo e stella in rilievo sulle due facce
  const puro = (g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }, faccia = [[0, 0.016], [0.13, 0.018], [0.185, 0.026], [0.2, 0.034]], profilo = [...faccia.map(([x, y]) => new THREE.Vector2(x, -y)), ...faccia.slice().reverse().map(([x, y]) => new THREE.Vector2(x, y))], gm = mergeGeometries([puro(new THREE.LatheGeometry(profilo, 32).rotateX(Math.PI / 2)), puro(new THREE.TorusGeometry(0.212, 0.034, 10, 36)), puro(new THREE.ExtrudeGeometry(st, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 }).translate(0, 0, -0.05).scale(0.115, 0.115, 0.3))]);
  P = { ombra: new Pool(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), fx.ombra, 12, 1), alone: new Pool(scene, new THREE.PlaneGeometry(1, 1), fx.alone, 200, 6), moneta: new Pool(scene, gm, mats.oro, 120), stella: new Pool(scene, stg, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffb020, emissiveIntensity: 0.9 }), 60), onda: new Pool(scene, new THREE.TorusGeometry(1, 0.07, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd860, transparent: true, opacity: 0.85 }), 4, 3) };
  { const n = 1500, a = new Float32Array(n * 3), r = rng(6); for (let i = 0; i < n; i++) a.set([r() * 30, r() * 14, r() * 36], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); fiocchi = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uH: { value: 1080 } }, transparent: true, depthWrite: false, vertexShader: 'uniform float uTime,uH; varying float a; void main(){ vec3 s=vec3(30.,14.,36.),o=cameraPosition+vec3(-15.,-5.,-33.); vec3 q=position+vec3(sin(uTime*.9+position.y*3.)*.6,-uTime*1.9,cos(uTime*.7+position.x*2.)*.5); vec3 w=o+mod(q-o,s); vec4 v=viewMatrix*vec4(w,1.); a=smoothstep(.8,2.5,-v.z)*smoothstep(33.,16.,-v.z); gl_PointSize=min(uH*.05/-v.z,16.); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.1,1.15,1.25,a*smoothstep(.5,.15,d)*.85); }' })); fiocchi.frustumCulled = false; fiocchi.layers.set(1); fiocchi.renderOrder = 7; fiocchi.visible = false; scene.add(fiocchi); }
  { const o = new THREE.MeshStandardMaterial({ color: 0xff7a14, emissive: 0xff5a00, emissiveIntensity: 0.9, roughness: 0.6 }); zucche = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 14, 10).scale(1, 0.8, 1), o, 40); zucche.frustumCulled = false; zucche.visible = false; const r = rng(31); for (let i = 0; i < 40; i++) { const k = r.range(0.7, 1.5); zucche.setMatrixAt(i, m4.compose(V((i % 2 ? 1 : -1) * r.range(5, 6.6), 0.24 * k, -6 - i * 11 - r() * 5), ID, s3.set(k, k, k))); } scene.add(zucche); }
  TL = scaletta(); for (const s of TL.st) if (s.lv.mood === 'tempesta') { const r = rng(77); s.tuoni = []; for (let t = s.t0 + 4; t < s.t1 - 3; t += r.range(6, 11)) s.tuoni.push(t); }
}
function cambia(s) {
  S = s; const lv = s.lv; R.setMood(lv.mood); R.pits = s.P.pits; R.ground.userData.un.uTown.value = lv.zone ? 1 : 0; U.uNeve.value = lv.mood === 'neve' ? 0.93 : 0; U.uWet.value = 1; R.on.riflessi = lv.mood !== 'neve'; W.pelle = PELLI[lv.mood] || null; W.load(20 + s.n, s.P); W.sporco = true; fiocchi.visible = lv.mood === 'neve'; zucche.visible = lv.mood === 'stregato'; for (const k in boss) boss[k].g.visible = k === lv.boss; robin.ps = boss[lv.boss].ps = null; ph = 0; uz = 0; camP.set(1e9, 0, 0);
}
// ---------- Un istante del video ----------
const f0 = (t) => smooth(S.scontro - 0.3, S.scontro + 0.5, t) * (1 - smooth(S.festa, S.festa + 0.4, t));
function passo(t, dt) {
  const s = TL.st.find((x) => t < x.t1) || TL.st.at(-1); if (s !== S) cambia(s); const { b, lv } = S, B = boss[lv.boss], d = S.dist(t), v = S.vel(t), K1 = 1 - Math.exp(-22 * dt); U.uTime.value = t;
  let x = X[S.corsia[0][1]]; for (let i = 1; i < S.corsia.length; i++) { const [q, l] = S.corsia[i]; x = lerp(x, X[l], smooth(q - 0.02, q + 0.36, t)); } const z = -d, vx = (() => { for (let i = 1; i < S.corsia.length; i++) { const [q, l] = S.corsia[i], u = (t - q) / 0.36; if (u > 0 && u < 1) return Math.sign(X[l] - X[S.corsia[i - 1][1]]) * Math.sin(u * Math.PI); } return 0; })();
  const jp = ultima(S, t, (a) => a.k === 'J' || a.k === 'P' || a.k === 'su'), ju = jp ? (t - jp.t) / VOLO : 9, y = ju < 1 ? 4 * 1.32 * ju * (1 - ju) : 0, dk = ultima(S, t, (a) => a.k === 'D' || a.k === 'giu'), du = dk ? t - dk.t : 9, sp = ultima(S, t, (a) => a.k === 'G'), su = sp ? (t - sp.t) / 1.05 : 9, fr = S.az.find((a) => a.k === 'F' && t > a.t - 0.05 && t < a.t + 4 * b), at = ultima(S, t + 0.1, (a) => /pugno|calcio|super/.test(a.k)), au = at ? (t - at.t) / b : 9, inF = t > S.scontro + b * 0.4, bz = -S.arena - 1.72;
  let avanti = 0; ph = S.fase(t);
  if (S.fine && t > S.fine) robin.cheer(t * 0.8, K1); else if (S.riposo && t > S.riposo) { const u = ((t - S.riposo) / 4.2) % 2; respira(robin, u < 1 ? smooth(0, 1, u) : 1 - smooth(1, 2, u), K1 * 0.6); }
  else if (t > S.festa) robin.cheer(t * (Math.PI / 6 / b), K1);
  else if (S.titolo && t < S.titolo[1] - b) robin.cheer(t * (Math.PI / 6 / b), K1); else if (au > -0.25 && au < 0.72) { const e = au < 0 ? smooth(-0.25, 0, au) : 1 - smooth(0.32, 0.72, au), l = at.k.at(-1) === 'L' ? 'L' : 'R'; avanti = e * (at.k[0] === 'c' ? 0.12 : at.k === 'super' ? 0.75 : 0.5) * (at.prova ? 0 : 1); if (at.k[0] === 'c') calcio(robin, l, e, Math.min(1, K1 * 1.7)); else pugno(robin, l, e, Math.min(1, K1 * 1.8)); }
  else if (ju < 1) robin.leap((0.5 - ju) * 16, K1); else if (du < SCIVOLA) { if (v > 3) robin.skid(K1); else acquattato(robin, K1); } else if (fr) fermo(robin, 1 - Math.exp(-30 * dt)); else if (inF) guardia(robin, t, b, K1); else robin.sprint(ph, clamp(v / 11), K1);
  { const m = lerp(1, 0.62, f0(t)); robin.b.maL.scale.setScalar(m); robin.b.maR.scale.setScalar(m); robin.cape.scale.set(lerp(1, 0.72, f0(t)), 1, 1); }
  giro.rotation.y = su < 1 ? -smooth(0, 1, su) * Math.PI * 2 : 0; corpo.position.set(x, y, z - avanti); let voltato = 0; if (t > S.festa) voltato = smooth(S.festa, S.festa + 0.5, t) * Math.PI; if (S.titolo && t < S.partenza + 0.3) voltato = Math.PI * (1 - smooth(S.partenza - 0.4, S.partenza + 0.3, t)); corpo.rotation.set(0, -vx * 0.35 + voltato, -vx * 0.14); U.uWind.value = 0.5 + clamp(v / 16) * 0.6;
  // cattivo
  posaCattivo(B, S, t, K1); const rug = t > S.ruggito && t < S.ruggito + 3 * b ? 1 + 0.05 * Math.sin((t - S.ruggito) * 24) : 1, bk = at && !at.prova && au >= 0 && au < 0.8 ? (1 - au / 0.8) * (at.k === 'super' ? 0.5 : 0.22) : 0, kz = t > S.ko ? smooth(0, 0.6, t - S.ko) * 0.55 : 0; B.g.position.set(0, 0, bz - bk - kz); B.g.scale.setScalar(B.scala * rug);
  W.update(z);
  // camera
  const f = smooth(S.scontro - 0.6, S.scontro + 1, t), h = B.scala, w = t > S.festa ? smooth(S.festa, S.festa + 1.1, t) : 0, tt = S.titolo ? 1 - smooth(S.partenza, S.partenza + 1, t) : 0, cr = lerp(5.1, 5.2, f), ca = lerp(0, 0.66 + Math.sin((t - S.scontro) * 0.35) * 0.07, f), a = V(x * lerp(0.72, 1, f) + f * 0.15 + Math.sin(ca) * cr, lerp(2.75, 1.7 + h * 0.32, f) + y * 0.45 * (1 - f), z + Math.cos(ca) * cr - f * 0.6 + clamp((v - 9) / 8) * 0.5), l = V(x * 0.8 * (1 - f) + f * 0.25, lerp(1.45, h * 0.76, f) + y * 0.4 * (1 - f), lerp(z - 11, z - 1.0, f));
  if (w) { a.lerp(V(-2.0, 1.75, z + 4.3), w); l.lerp(V(-0.1, 1.72, z - 0.4), w); } if (tt) { a.lerp(V(Math.sin(t * 0.3) * 0.7, 1.25, z + 4.3), tt); l.lerp(V(0, lerp(1.98, 1.5, S.scelta ? smooth(S.scelta[1], S.scelta[1] + 1, t) : 0), z), tt); }
  if (camP.x > 1e8) { camP.copy(a); camL.copy(l); } else { const k = 1 - Math.exp(-9 * dt); camP.z -= z - uz ? uz - z : 0; camL.z -= z - uz ? uz - z : 0; camP.lerp(a, k); camL.lerp(l, k); } uz = z;
  let sc = 0; for (const e of S.colpi) { const u = t - e.t; if (u >= 0 && u < 0.4) sc = Math.max(sc, (1 - u / 0.4) * (e.k === 'super' ? 0.16 : 0.055)); } for (const e of S.az) if (e.lotta && e.k === 'su' && t > e.t && t < e.t + 0.4) sc = Math.max(sc, 0.09 * (1 - (t - e.t) / 0.4)); const seduto = t - S.ko - 1.95; if (seduto > 0 && seduto < 0.4) sc = 0.12 * (1 - seduto / 0.4);
  cam.position.copy(camP); cam.lookAt(camL); let fov = lerp(60 + clamp((v - 9) / 8) * 10, 50, Math.max(f, tt));
  // si gioca con gli occhi di Robin: lo si vede da fuori solo nel riscaldamento e nella festa
  const pp = (S.titolo ? smooth(S.partenza, S.partenza + 0.9, t) : 1) * (1 - smooth(S.festa - 0.1, S.festa + 0.9, t)); io.g.visible = pp > 0.985; robin.g.visible = pp < 0.45;
  if (pp > 0) {
    const bat = Math.sin((t / b) * Math.PI * 2) * 0.018, giuK = du < 0.95 && !dk.prova ? smooth(-0.02, 0.16, du) * (1 - smooth(0.6, 0.95, du)) : 0, e = at && !at.prova && au > -0.3 && au < 0.75 ? (au < 0 ? smooth(-0.3, 0, au) : 1 - smooth(0.25, 0.75, au)) : 0, k = at?.k, s = k?.at(-1) === 'L' ? -1 : 1, cal = occhi(io, k, e), sup = k === 'super' ? 1 : 0;
    const corsa = (1 - f) * clamp(v / 6), eye = V(x + Math.sin(ph) * 0.03 * corsa, 1.66 + bat * f + Math.abs(Math.cos(ph)) * 0.07 * corsa * (ju < 1 ? 0 : 1) + y * lerp(0.95, 0.9, f) - giuK * lerp(1.0, 0.85, f), z + 1.5 * f - e * (cal ? 0.1 : 0.22 + sup * 0.3)), pit = Math.atan((1.8 * h - 1.66) / 3.15) + 0.185 - 0.576 - giuK * -0.12 - (t > S.ko ? smooth(S.ko + 1.6, S.ko + 2.1, t) * 0.16 : 0);
    const q0 = cam.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(lerp(-0.07 - y * 0.12 + giuK * 0.1, pit, f) - (cal ? e * 0.05 : 0), s * e * (cal ? 0 : 0.05) + giro.rotation.y, -s * e * 0.03 + Math.sin(ph) * 0.006 * corsa - vx * 0.05, 'YXZ')); cam.position.lerp(eye, pp); cam.quaternion.copy(q0.slerp(q1, pp)); fov = lerp(fov, lerp(70 + clamp((v - 9) / 8) * 14, 66, f), pp);
io.g.position.copy(cam.position); io.g.quaternion.copy(cam.quaternion);
  }
  cam.position.x += Math.sin(t * 71) * sc; cam.position.y += Math.sin(t * 57 + 1) * sc;  cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); W.stringi(Math.max(z, camP.z - 5), su < 1 && pp > 0.5 ? 70 : 11);
  // monete, scintille, ombre
  for (const m of S.monete) { const u = m.t - t; if (u < 0 || u > 4.5) continue; const mz = -S.dist(m.t); qa.setFromAxisAngle(UP, t * 4 + m.t * 3); const k = 1.15 * smooth(0.12, 0.3, u); if (k > 0.01) P.moneta.put(V(m.x, 1.2 + (1 - k / 1.15) * 0.25, mz), qa, k, k, k, [1, 1, 1]); }
  const sprizzo = (t0, p, n, sem, vel, kind, col, vita = 0.6) => { const u = t - t0; if (u < 0 || u > vita) return; const r = rng(sem), q = u / vita; for (let i = 0; i < n; i++) { const A = r() * 6.283, E = r.range(-0.2, 1), g = vel * r.range(0.4, 1); const o = V(p.x + Math.cos(A) * g * u, Math.max(0.05, p.y + E * g * u - 3.5 * u * u), p.z + Math.sin(A) * g * u); if (kind === 's') { qa.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), A + u * 8)); P.stella.put(o, qa, 0.13 * (1 - q), 0.13 * (1 - q), 0.13 * (1 - q), col); } else P.alone.put(o, ID, 0.75 * (1 - q), 1, 1, col); } };
  for (const m of S.monete) if (t >= m.t - 0.17 && t < m.t + 0.23) sprizzo(m.t - 0.17, V(m.x, 1.35, -S.dist(t) - 2), 5, m.t * 100 | 0, 1.6, 's', [1, 0.8, 0.25], 0.35);
  for (const e of S.colpi) sprizzo(e.t, V(0, 1.66 + 1.7 * Math.tan(Math.atan((1.8 * h - 1.66) / 3.15) - 0.43) - 0.08, -S.arena + 1.28 - 1.6), e.k === 'super' ? 30 : 12, e.t * 100 | 0, e.k === 'super' ? 5 : 2.6, 's', [1, 0.85, 0.25], e.k === 'super' ? 1 : 0.55);
  for (const e of S.az) if ((e.k === 'su' || e.k === 'J' || e.k === 'P') && t > e.t + VOLO && t < e.t + VOLO + 0.5) sprizzo(e.t + VOLO, V(x, 0.08, -S.dist(e.t + VOLO)), 7, e.t * 90 | 0, 2.4, 'a', [0.35, 0.3, 0.24], 0.5);
  for (const e of S.az) if (e.lotta && e.k === 'su') { const u = (t - e.t + 0.04) / 0.75; if (u > 0 && u < 1) { const q = 0.5 + u * 5.5; P.onda.put(V(0, 0.12, bz), ID, q, 1.4 * (1 - u), q, [1, 1, 1]); } }
  if (t > S.ko && t < S.t1) for (let i = 0; i < 5; i++) { const A = t * 3.4 + i * 1.2566, p = B.b.testa.getWorldPosition(V()); qa.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), A)); P.stella.put(p.add(V(Math.cos(A) * 0.55, 0.38 * h, Math.sin(A) * 0.55)), qa, 0.13, 0.13, 0.13, [1, 0.85, 0.2]); }
  if (du < SCIVOLA && v > 3) for (let i = 0; i < 3; i++) P.alone.put(V(x + Math.sin(i * 5 + t * 40) * 0.4, 0.1, z + 0.3 + i * 0.4), ID, 0.6, 1, 1, [0.3, 0.26, 0.2]);
  if (robin.g.visible) P.ombra.put(V(x, 0.05, z - avanti), ID, 1.4 * (1 - y * 0.25), 1, 1.4 * (1 - y * 0.25), [1 - y * 0.3, 0, 0]); P.ombra.put(V(0, 0.05, B.g.position.z), ID, h * 1.35, 1, h * 1.35, [1, 0, 0]); for (const k in P) P[k].fine();
  const lampi = S.tuoni?.some((q) => t >= q && t < q + dt * 1.01); R.next = 1e9; R.weather(0); void lampi; const il = (lv.mood === 'neve' ? 0.3 : lv.zone > 1 ? 1.5 : 1) / R.mood.luci, lu = [{ x: x + lerp(-0.4, 1.3, f), y: lerp(4, 2.7, f) + y, z: z + lerp(2.6, 2.1, f), k: 1.7 * il, c: [1, 0.86, 0.68], d: 0 }]; if (f > 0.1) lu.push({ x: 2.6, y: 2.7, z: bz + 2.6, k: 1.3 * f * il, c: { stregato: [0.7, 0.5, 1], tempesta: [0.6, 0.8, 1], notte: [1, 0.75, 0.5] }[lv.mood] || [1, 0.85, 0.7], d: 0 }); for (const q of W.slots) for (const e of q.lamps) lu.push(e);
  return { lu, x, z, v };
}
const LAMPO = () => { if (!S.tuoni) return 0; let k = 0; const t = U.uTime.value; for (const q of S.tuoni) { const u = t - q; if (u >= 0 && u < 0.5) k = Math.max(k, (1 - u / 0.5) * (u > 0.12 && u < 0.18 ? 0.2 : 1)); } return k; };
function quadro(t, o) {
  if (S.riposo && t > S.festa) R.setMoodK ||= 0; R.sky.material.uniforms.uLampo.value = LAMPO(); if (S.riposo && t > S.festa) { const k = smooth(S.festa, S.riposo + 3, t); if (Math.abs(k - (S.kA ?? -1)) > 0.004) { S.kA = k; R.setMood('notte', 'alba', k); } } else S.kA = undefined;
  R.frame(o.lu, o.x, o.z, o.v * 1.15); let n = 0; for (const s of TL.st) for (const m of s.monete) if (m.t <= t) n++;
  out.drawImage($('c'), 0, 0, 1920, 1080); disegna(out, S, TL, t, n);
}
const pronto = avvio().then(() => {
  innerWidth && R.resize(); const API = (window.__run = { TL, R, scene, cam, get S() { return S; }, passo, quadro, sonoro, wav, W,
    // prepara lo stato un secondo prima, poi ogni fotogramma dipende solo dal tempo
    vai(t, fps = 30) { S = null; const s = TL.st.find((q) => t < q.t1) || TL.st.at(-1), da = Math.max(s.t0, t - 1.2); let o; for (let i = Math.ceil(da * fps - 1e-6); i <= Math.round(t * fps); i++) o = passo(i / fps, 1 / fps); this.o = o; },
    foto(t) { this.vai(t); quadro(t, this.o); }, avanti(i, fps) { this.o = passo(i / fps, 1 / fps); quadro(i / fps, this.o); },
    jpg(q = 0.93) { return new Promise((r) => $('v').toBlob(async (b) => r(new Uint8Array(await b.arrayBuffer())), 'image/jpeg', q)); } });
  if (QS.has('fermo')) { $('go').remove(); return; }
  API.foto(0.6); $('go').textContent = 'Guarda'; $('go').disabled = false; $('go').onclick = async () => { $('go').textContent = 'Preparo la musica…'; await new Promise((r) => setTimeout(r, 50)); const buf = await sonoro(TL); $('go').remove(); const C = new AudioContext(), s = C.createBufferSource(); s.buffer = buf; s.connect(C.destination); const t0 = C.currentTime + 0.1; s.start(t0); S = null; let l = 0; const giro = () => { const t = Math.max(0, C.currentTime - t0); if (t > TL.dur) return; const o = passo(t, clamp(t - l, 0.001, 0.05)); quadro(t, o); l = t; requestAnimationFrame(giro); }; giro(); };
}); void pronto; void BLOCCO;
