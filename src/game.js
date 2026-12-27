import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Human, Horse, gear } from './characters.js';
import { U } from './materials.js';
import { fx } from './world.js';
import { LANES, plan, speedAt } from './levels.js';
import { clamp, lerp, damp, smooth } from './util.js';
import { sfx } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), c = V(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0), FWD = V(0, 0, -1), col = new THREE.Color();
export const HEARTS = 3;

class Pool { // copie dinamiche disegnate in una sola chiamata
  constructor(scene, geo, mat, n, main, order = 0) { const m = this.m = new THREE.InstancedMesh(geo, mat, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.renderOrder = order; if (main) m.layers.set(1); scene.add(m); this.cap = n; this.n = 0; }
  put(p, quat, sx, sy, sz, cl) { if (this.n >= this.cap) return; m4.compose(p, quat, c.set(sx, sy, sz)); this.m.setMatrixAt(this.n, m4); this.m.instanceColor.setXYZ(this.n++, cl[0], cl[1], cl[2]); }
  end() { this.m.count = this.n; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; this.n = 0; }
}
const ID = new THREE.Quaternion(), W1 = [1, 1, 1], WARM = [1, 0.5, 0.18], GOLD = [1, 0.7, 0.2];

function carriage(mats, boss, chestGeo) {
  const g = new THREE.Group(), w = [], mt = [], gd = [], bx = (l, x, y, z, sx, sy, sz, rx = 0) => { const k = new THREE.BoxGeometry(sx, sy, sz); k.rotateX(rx); k.translate(x, y, z); l.push(k); };
  bx(w, 0, 0.85, 0, 1.5, 0.12, 3); for (const s of [-1, 1]) { bx(w, s * 0.74, 1.15, 0.2, 0.08, 0.55, 2.6); bx(mt, s * 0.79, 1.4, 0.2, 0.04, 0.07, 2.62); bx(mt, s * 0.79, 0.95, 0.2, 0.04, 0.07, 2.62); bx(w, s * 0.42, 0.72, -2.6, 0.09, 0.09, 2.8); for (const z of [-0.8, 0.2, 1.2]) bx(mt, s * 0.79, 1.17, z, 0.045, 0.5, 0.08); }
  bx(w, 0, 1.15, -1.15, 1.5, 0.6, 0.08); bx(w, 0, 1.25, -1.5, 1.4, 0.1, 0.5); bx(w, 0, 0.98, 1.72, 1.5, 0.1, 0.5);
  for (let i = 0; i < 26; i++) { const k = new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10); k.rotateX(Math.sin(i * 7) * 0.7); k.rotateZ(Math.cos(i * 5) * 0.7); k.translate(Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), 0.94, 1.32 + Math.cos(i * 2.4) * 0.055 * Math.sqrt(i)); gd.push(k); } // monete sparse accanto al forziere
  bx(w, 0.62, 2.1, -0.95, 0.07, 1.9, 0.07); bx(w, -0.62, 1.9, 1.35, 0.06, 1.3, 0.06);
  for (const [l, k] of [[w, 'legno'], [mt, 'metallo'], [gd, 'oro']]) { const m = new THREE.Mesh(mergeGeometries(l), mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); if (k === 'legno' && boss) { m.material = mats.legno.clone(); m.material.onBeforeCompile = mats.legno.onBeforeCompile; m.material.customProgramCacheKey = mats.legno.customProgramCacheKey; m.material.color.set(0x5a4a4a); } }
  const chest = new THREE.Mesh(chestGeo, mats.forziere); chest.position.set(0, 0.91, 0.45); chest.castShadow = chest.receiveShadow = true; g.add(chest);
  const wheels = []; for (const [x, z, r] of [[-0.86, -0.9, 1], [0.86, -0.9, 1], [-0.86, 1, 1.2], [0.86, 1, 1.2]]) { const m = new THREE.Mesh(gear().wheel, mats.legno); m.position.set(x, 0.52 * r, z); m.scale.set(1, r, r); m.castShadow = true; g.add(m); wheels.push(m); }
  return { g, wheels };
}

export class Game {
  constructor(scene, mats, world, ui) {
    this.scene = scene; this.mats = mats; this.world = world; this.ui = ui; this.state = 'menu'; gear().wheel = world.geo.wheel;
    this.horse = new Horse('baio'); this.robin = new Human('robin'); this.body = new THREE.Group(); this.flip = new THREE.Group(); this.flip.position.y = 0.95; this.body.add(this.flip); scene.add(this.horse.g, this.body, this.robin.bow);
    this.string = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.LineBasicMaterial({ color: 0xcfc4a8 })); this.string.frustumCulled = false; scene.add(this.string);
    const sh = new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6).rotateX(Math.PI / 2), hd = new THREE.ConeGeometry(0.03, 0.12, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.47), f1 = new THREE.BoxGeometry(0.09, 0.005, 0.16).translate(0, 0, 0.34), f2 = new THREE.BoxGeometry(0.005, 0.09, 0.16).translate(0, 0, 0.34);
    const paint = (g, h) => { col.set(h); const n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; };
    this.pArrow = new Pool(scene, mergeGeometries([paint(sh, 0xa07a48), paint(hd, 0xc0c4cc), paint(f1, 0xe8e0d0), paint(f2, 0xc8302a)]), mats.freccia, 50);
    this.nocked = new THREE.Mesh(this.pArrow.m.geometry, mats.freccia.clone()); scene.add(this.nocked);
    this.pTrail = new Pool(scene, new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 50, 1, 6);
    this.pCoin = new Pool(scene, mergeGeometries([new THREE.CylinderGeometry(0.115, 0.115, 0.022, 18).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.118, 0.017, 6, 20), new THREE.CylinderGeometry(0.045, 0.045, 0.044, 4).rotateX(Math.PI / 2)]), mats.oro, 300);
    const face = (g) => mergeGeometries(g.map((x) => { x = x.index ? x.toNonIndexed() : x; x.deleteAttribute('uv'); return x; })), arcT = new THREE.TorusGeometry(0.3, 0.075, 8, 20, Math.PI * 1.45); arcT.rotateZ(-Math.PI * 0.225);
    const heart = new THREE.Shape(); heart.moveTo(0, -0.38); heart.bezierCurveTo(-0.62, 0.05, -0.38, 0.5, 0, 0.2); heart.bezierCurveTo(0.38, 0.5, 0.62, 0.05, 0, -0.38);
    const shd = new THREE.Shape(); shd.moveTo(0, -0.45); shd.bezierCurveTo(-0.4, -0.2, -0.38, 0.1, -0.36, 0.38); shd.lineTo(0.36, 0.38); shd.bezierCurveTo(0.38, 0.1, 0.4, -0.2, 0, -0.45); const ex = { depth: 0.09, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03, bevelSegments: 2 };
    const glow = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.4 });
    this.pPow = { ferro: new Pool(scene, face([arcT]), glow(0xffb43c), 6), cuore: new Pool(scene, face([new THREE.ExtrudeGeometry(heart, ex)]), glow(0xe02a1c), 6), scudo: new Pool(scene, face([new THREE.ExtrudeGeometry(shd, ex)]), glow(0x3c9a4e), 6) };
    this.pBlob = new Pool(scene, world.geo.flat, fx.ombra, 60, 1, 1); this.pHalo = new Pool(scene, world.geo.quad, fx.alone, 40, 0, 5); this.pPool = new Pool(scene, world.geo.flat, fx.chiazza, 20, 1, 2); this.pCone = new Pool(scene, world.geo.cone, fx.cono, 8, 1, 5);
    this.pBarrel = new Pool(scene, world.geo.barrel, mats.botte, 12);
    this.pLamp = new Pool(scene, world.geo.lamp, mats.vetro, 16); this.pCage = new Pool(scene, world.geo.cage, mats.metallo, 16);
    this.initDust(); this.initLeaves();
    this.guards = Array.from({ length: 9 }, () => { const h = new Human('guardia'); const p = new THREE.Mesh(gear().alabarda, mats.metallo); p.castShadow = true; scene.add(h.g, h.bow, p); h.pole = p; return { h, on: false }; });
    this.folk = Array.from({ length: 6 }, (_, i) => { const h = new Human(i % 2 ? 'popolano' : 'popolana'); scene.add(h.g); return { h, on: false }; });
    this.carts = [this.mkCart(false), this.mkCart(true)];
    this.in = { duck: false }; this.p = { x: 0, lane: 1, z: 0, y: 0, vy: 0, vx: 0, v: 0, jumps: 0, sl: 0 }; this.camP = V(0, 3, 6); this.camL = V(0, 2, -10); this.lamps = []; this.arrows = []; this.coins = []; this.barrels = []; this.ph = 0;
    this.ptr = { x: 0, y: 0.1, touch: false }; this.ray = new THREE.Raycaster(); this.aimDir = V(0, 0, -1); this.aimW = 0; this.draw = 0; this.cool = 0; this.held = false; this.shake = 0; this.t = 0;
  }
  mkCart(boss) {
    const k = carriage(this.mats, boss, this.world.geo.chest); k.boss = boss; k.on = false; k.horses = boss ? [new Horse('morello'), new Horse('morello')] : [new Horse('grigio')]; k.horses.forEach((h, i) => { h.g.position.set(boss ? (i ? 0.62 : -0.62) : 0, 0, -3.1); h.seat.visible = false; k.g.add(h.g); });
    k.driver = new Human('guardia'); k.driver.g.position.set(0, 0.42, -1.45); k.g.add(k.driver.g); k.rear = new Human(boss ? 'sceriffo' : 'guardia'); k.rear.g.position.set(0, 1.03, 1.55); k.rear.g.rotation.y = Math.PI; k.g.add(k.rear.g); this.scene.add(k.g, k.rear.bow); k.driver.bow.visible = false; return k;
  }
  initDust() {
    const n = this.dn = 260, g = new THREE.BufferGeometry(); this.dp = Array.from({ length: n }, () => ({ l: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, k: 0 })); this.di = 0;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('info', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec2 info; varying vec2 vI; void main(){ vI=info; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=(info.y>1.5?70.:info.y>.5?130.:460.)*(info.y>.5?1.:1.6-info.x)/max(-p.z,.5); }', fragmentShader: 'varying vec2 vI; void main(){ float d=length(gl_PointCoord-.5)*2.; if(vI.x<=0.||d>1.) discard; float a=pow(1.-d,1.4)*vI.x; vec3 c=vI.y>1.5?vec3(2.4,1.5,.5):vI.y>.5?vec3(.5,.62,.8):vec3(.11,.105,.1); gl_FragColor=vec4(c,a*(vI.y>.5?.75:.2)); }' }));
    this.dust.frustumCulled = false; this.dust.renderOrder = 6; this.dust.layers.set(1); this.scene.add(this.dust);
    // lucciole
    const f = new THREE.BufferGeometry(), p = new Float32Array(90 * 3); for (let i = 0; i < 90; i++) { p[i * 3] = (i * 37.7 % 34) - 17; p[i * 3 + 1] = 0.4 + (i * 1.37 % 3.2); p[i * 3 + 2] = -(i * 13.3 % 70); } f.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.flies = new THREE.Points(f, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uZ: { value: 0 }, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uTime,uZ; varying float a; void main(){ vec3 p=position; p.z=uZ+8.-mod(uZ-position.z,70.); p+=vec3(sin(uTime*.9+position.z),sin(uTime*1.3+position.x)*.4,cos(uTime*.7+position.x))*.7; a=max(0.,sin(uTime*1.6+position.x*7.)); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=60./max(-v.z,1.); }', fragmentShader: 'varying float a; uniform float uK; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.5,1.7,.5)*pow(max(0.,1.-d),2.)*a*uK*1.6,1.); }' })); this.flies.frustumCulled = false; this.flies.layers.set(1); this.scene.add(this.flies);
  }
  initLeaves() {
    const n = 70, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (i * 29.3 % 26) - 13; p[i * 3 + 1] = i * 1.83 % 9; p[i * 3 + 2] = -(i * 17.9 % 45); } g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.fall = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.flies.material.uniforms, vertexShader: 'uniform float uTime,uZ; varying float a; varying vec3 c; void main(){ vec3 p=position; float t=uTime*(.7+fract(position.x*3.7)*.5); p.y=mod(position.y-t,9.); p.z=uZ+4.-mod(uZ-position.z,45.); p.x+=sin(t*1.9+position.z)*.7; p.z+=cos(t*1.4+position.x)*.5; a=t*3.+position.x; c=mix(vec3(.20,.10,.025),vec3(.10,.12,.03),fract(position.z*1.7)); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=95./max(-v.z,1.5); }', fragmentShader: 'varying float a; varying vec3 c; uniform float uK; void main(){ vec2 q=gl_PointCoord-.5; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; q.y*=1.6+1.8*abs(sin(a*.7)); if(abs(q.x)>.42||abs(q.y)>.42-abs(q.x)*abs(q.x)*2.4||uK<.5) discard; gl_FragColor=vec4(c*(.6+.5*step(0.,q.y)),1.); }' })); this.fall.frustumCulled = false; this.fall.layers.set(1); this.scene.add(this.fall);
  }
  puff(x, y, z, k, n = 1, s = 1) { for (let i = 0; i < n; i++) { const d = this.dp[this.di = (this.di + 1) % this.dn]; d.l = 1; d.k = k; d.x = x; d.y = y; d.z = z; d.vx = (Math.random() - 0.5) * 3 * s; d.vy = Math.random() * (k ? 3.4 : 0.9) * s; d.vz = (Math.random() - 0.5) * 3 * s - (k === 1 ? this.p.v * 0.4 : 0); } }
  hide() { for (const g of this.guards) { g.on = false; g.h.g.visible = g.h.bow.visible = g.h.pole.visible = false; } for (const f of this.folk) { f.on = false; f.h.g.visible = false; } for (const k of this.carts) { k.on = false; k.g.visible = k.rear.bow.visible = false; } }
  // Un livello parte sempre da zero: percorso, cielo, cavalcatura.
  start(n, menu) { // nel menu la camera corre di fianco: via gli ostacoli che la coprirebbero
    this.hide(); this.n = n; this.P = plan(n); this.M = this.P.M; const lv = this.P.lv; if (menu) this.P.obst = this.P.obst.filter((o) => o.k === 'low' || (o.k === 'tall' && o.x < -1)); this.arrows.length = this.coins.length = this.barrels.length = 0; Object.assign(this.p, { x: 0, lane: 1, z: 0, y: 0, vy: 0, vx: 0, v: lv.v[0] * (menu ? 1 : 0.55), jumps: 0, sl: 0, coy: 0 }); this.state = menu ? 'menu' : 'play';
    this.hp = HEARTS; this.inv = 0; this.gold = 0; this.total = this.P.coins.length + this.P.foes.length * 3 + this.P.carts.length * 15 + (lv.boss ? 40 : 0); this.combo = 0; this.kills = 0; this.clean = true; this.bossOn = false; this.win = 0; this.dead = 0; this.held = false; this.draw = 0; this.spin = 0; this.shield = false; this.magnet = 0; this.chain = 0; this.chainT = 0; this.why = ''; this.robbed = 0; this.buf = 0; this.fi = this.ri = this.ci = this.oi = 0; this.hitFx = 0; this.lock = null;
    if (lv.horse) this.horse.seat.add(this.robin.g); else this.flip.add(this.robin.g); this.robin.g.rotation.set(0, 0, 0); this.robin.ps = null; this.robin.b.anche.position.y = 0.95; this.robin.b.anche.rotation.set(0, 0, 0); this.horse.g.visible = !!lv.horse; this.body.visible = !lv.horse;
    this.camP.set(1, 3, 6); this.camL.set(0, 2, -10); this.world.load(n, this.P); this.world.update(0); this.ui.level(this); this.ui.hud(this);
  }
  free(l) { return l.find((k) => !k.on); }
  tall() { return this.p.sl > 0 ? this.M.small : this.M.tall; }
  get d() { return -this.p.z; }
  // Quota d'appoggio sotto i piedi: terra, passerella, rampa oppure vuoto.
  floor(d, x, y) {
    let h = 0; for (const q of this.P.pits) if (d > q.d + 0.25 && d < q.d + q.len - 0.25) h = -99;
    for (const q of this.P.plats) if (d > q.d - 0.15 && d < q.d + q.len + 0.2 && Math.abs(x - q.x) < q.w + 0.3) { const t = q.ramp && d < q.d + q.ramp ? q.h * clamp((d - q.d) / q.ramp) : q.h; if (y > t - 0.45 && t > h) h = t; }
    return h;
  }
  walled(l) { const d = this.d, y = this.p.y; return this.P.plats.some((q) => q.l === l && q.h && d > q.d + (q.ramp ? q.ramp * 0.4 : -0.2) && d < q.d + q.len && y < q.h - 0.45); }
  go(dir) { const p = this.p, l = clamp(p.lane + dir, 0, 2); if (this.state !== 'play' && this.state !== 'menu') return; if (l === p.lane) return; if (this.walled(l)) { this.shake = Math.max(this.shake, 0.25); return; } p.lane = l; if (this.state === 'play') sfx.jump(); }
  jump() {
    const p = this.p, M = this.M; if (this.state !== 'play' && this.state !== 'menu') return; const play = this.state === 'play';
    if (p.coy > 0) { p.vy = M.jv; p.coy = 0; p.jumps = 1; p.sl = 0; if (play) sfx.jump(); this.puff(p.x, p.y + 0.08, p.z, 0, 4); }
    else if (M.jv2 && p.jumps < 2) { p.vy = M.jv2; p.jumps = 2; p.sl = 0; this.spin = 1; if (play) sfx.flip(); this.puff(p.x, p.y + 0.2, p.z, 2, 3, 0.6); }
    else this.buf = 0.14;
  }
  duck() { const p = this.p; if (this.state !== 'play' && this.state !== 'menu') return; if (p.coy <= 0) p.vy = Math.min(p.vy, -15); if (p.sl <= 0 && this.state === 'play') sfx.slide(); p.sl = this.M.slide; }

  sendCart(k, z) { Object.assign(k, { on: true, z, x: 0, tx: LANES[2], v: this.p.v, hp: k.boss ? 40 : 6, max: k.boss ? 40 : 6, cd: 1.6, sw: 2, z0: z, wind: 0, t: 0, broke: 0, bump: 0 }); k.g.visible = k.rear.bow.visible = true; k.rear.g.visible = k.driver.g.visible = true; k.g.rotation.set(0, 0, 0); k.rear.g.rotation.set(0, Math.PI, 0); }

  targets() { const l = []; for (const g of this.guards) if (g.on && g.hp > 0) l.push({ e: g, p: V(g.x, g.y + 1.25, g.z), r: 0.62, v: g.vz || 0 }); for (const k of this.carts) if (k.on && k.hp > 0) l.push({ e: k, p: V(k.x, 1.7, k.z + 0.9), r: 1.05, v: -k.v }); return l; }
  pick() {
    this.ray.setFromCamera(this.ptr, this.cam); const o = this.ray.ray.origin, d = this.ray.ray.direction; let best = null, bs = this.ptr.touch || this.ptr.auto ? 0.3 : 0.06;
    for (const t of this.targets()) { if (t.p.z > this.p.z - 1.5 || t.p.z < this.p.z - 75) continue; a.copy(t.p).sub(o); const dist = a.length(), an = Math.max(0, a.angleTo(d) - t.r / dist); const s = an + dist * 0.0006; if (this.ptr.auto ? dist * 0.004 < (best ? best.s : 9) : s < bs) { best = t; bs = s; t.s = this.ptr.auto ? dist * 0.004 : s; } }
    return best;
  }
  aimPoint(out) { const t = this.lock; if (t) return out.copy(t.p); this.ray.setFromCamera(this.ptr, this.cam); const r = this.ray.ray; let k = 55; if (r.direction.y < -0.01) k = Math.min(k, (0.2 - r.origin.y) / r.direction.y); return out.copy(r.origin).addScaledVector(r.direction, Math.max(k, 9)); }
  shoot(power) {
    if (this.cool > 0 || this.state !== 'play') return; this.cool = 0.32; this.lock = this.pick(); const S = 48 + 30 * power, o = this.bowPos.clone(), P = this.aimPoint(V()), vz = this.lock ? this.lock.v : 0; let t = P.distanceTo(o) / S; for (let i = 0; i < 3; i++) t = Math.hypot(P.x - o.x, P.y - o.y, P.z + vz * t - o.z) / S;
    const v = V((P.x - o.x) / t, (P.y - o.y) / t + 0.5 * 9 * t, (P.z + vz * t - o.z) / t); this.arrows.push({ p: o, v, mine: true, life: 2.2, dmg: power > 0.85 ? 2 : 1 }); sfx.bow(); this.aimW = 1; this.recoil = 1;
  }
  enemyShot(x, y, z, dl = 0, sp = 15) { const p = this.p, t = clamp((p.z - z) / (sp + p.v), 0.25, 3), P = V(LANES[p.lane] + dl, this.M.tall * 0.62, p.z - p.v * t), o = V(x, y, z), v = P.sub(o).divideScalar(t); v.y += 0.5 * 3 * t; this.arrows.push({ p: o, v, mine: false, life: 4 }); sfx.enemy(); }
  burstCoins(x, y, z, n, val) { for (let i = 0; i < n && this.coins.length < 150; i++) this.coins.push({ p: V(x, y, z), v: V((Math.random() - 0.5) * 7, 3 + Math.random() * 5, (Math.random() - 0.5) * 5 - this.p.v * 0.75), t: 0, val, s: Math.random() * 6 }); }
  hurt(why) {
    if (this.inv > 0 || this.state !== 'play' || this.win) return false; if (this.shield) { this.shield = false; this.inv = 1.4; this.shake = 0.7; sfx.shield(); this.puff(this.p.x, 1.4 + this.p.y, this.p.z - 0.5, 2, 18, 1.8); this.ui.hud(this); return false; }
    this.hp--; this.clean = false; this.inv = 1.7; this.combo = 0; this.shake = 1; this.hitFx = 1; sfx.hurt(); this.ui.hud(this); if (this.hp <= 0) { this.state = 'dead'; this.dead = 0; this.why = why; } return true;
  }
  // Caduta nel fosso: un cuore, e si riparte dall'altra sponda.
  splash() {
    const p = this.p, d = this.d, q = this.P.pits.find((q) => d > q.d - 1 && d < q.d + q.len + 1); sfx.splash(); this.puff(p.x, -1, p.z, 1, 26, 2.2); this.shake = 0.8; const safe = this.shield; this.inv = 0; this.hurt('Salta poco prima del bordo. Nei fossi larghi salta una seconda volta in aria.');
    if (this.state === 'dead') return; p.z = -(q ? q.d + q.len + 1.2 : d + 3); p.y = 1.4; p.vy = 6; p.jumps = 1; p.v *= 0.6; p.lane = LANES.reduce((b, x, i) => (Math.abs(x - p.x) < Math.abs(LANES[b] - p.x) ? i : b), 0); this.inv = safe ? 1.4 : 2; this.camP.z = Math.min(this.camP.z, p.z + 9);
  }

  update(dt, cam, opt) {
    this.cam = cam; this.t += dt; const p = this.p, M = this.M, lv = this.P.lv, play = this.state === 'play', menu = this.state === 'menu', run = play || menu || this.state === 'done'; this.lamps = [];
    this.cool -= dt; this.inv -= dt; this.shake = Math.max(0, this.shake - dt * 2.2); this.hitFx = Math.max(0, this.hitFx - dt * 1.8); this.recoil = Math.max(0, (this.recoil || 0) - dt * 4); this.spin = Math.max(0, this.spin - dt / 0.46); this.magnet = Math.max(0, this.magnet - dt); this.buf -= dt; if ((this.chainT -= dt) < 0) this.chain = 0;
    if (menu || (this.auto && play)) this.pilot();
    p.v = damp(p.v, this.state === 'done' ? 4.5 : run ? speedAt(lv, this.d) : 0, this.state === 'dead' ? 2.2 : this.state === 'done' ? 1.1 : 1.7, dt);
    const ox = p.x, tx = LANES[p.lane], step = 15.5 * dt; p.x = Math.abs(tx - p.x) < step ? tx : p.x + Math.sign(tx - p.x) * step; p.vx = damp(p.vx, (p.x - ox) / Math.max(dt, 1e-3), 14, dt); p.z -= p.v * dt;
    // salto e appoggio
    const f = this.floor(this.d, p.x, p.y); if (p.y <= f + 0.02 && p.vy <= 0) { p.y = f; p.vy = 0; p.coy = 0.09; p.jumps = 0; }
    else { p.coy -= dt; if (p.coy <= 0 && !p.jumps) p.jumps = 1; p.vy -= M.g * dt; const oy = p.y; p.y += p.vy * dt; const f2 = this.floor(this.d, p.x, oy); if (p.vy <= 0 && p.y <= f2) { const hard = p.vy < -8; p.y = f2; p.vy = 0; p.jumps = 0; p.coy = 0.09; this.spin = 0; this.puff(p.x, p.y + 0.08, p.z, 0, lv.horse ? 8 : 4, 1.1); if (hard) this.shake = Math.max(this.shake, lv.horse ? 0.25 : 0.14); if (play) lv.horse ? sfx.hoof(false) : sfx.step(); if (this.buf > 0) { this.buf = 0; this.jump(); } } }
    if (p.y < -1.5) { if (this.state === 'dead' || this.state === 'over') { p.y = -1.5; p.vy = 0; } else this.splash(); }
    p.sl = Math.max(0, p.sl - dt); if (this.in.duck && p.coy > 0 && play) p.sl = Math.max(p.sl, 0.1);
    this.world.update(p.z); this.spawn(); this.animate(dt); if (play || menu) this.collide(); this.updGuards(dt); this.updFolk(dt); for (const k of this.carts) if (k.on) this.updCart(k, dt); this.updArrows(dt); this.takeCoins(dt); this.updCoins(dt); this.updPower(dt); this.updBarrels(dt); this.updDust(dt);
    if (play && !lv.boss && this.d >= lv.len) this.finish(); if (menu && this.d > lv.len - 50) this.start(this.n, true);
    if (this.state === 'dead') { this.dead += dt; if (this.dead > 1.6) { this.state = 'over'; this.ui.over(this); } }
    if (this.win) { this.win += dt; if (this.win > 5.5 && play) this.finish(); } if (this.state === 'done') { this.dead += dt; if (this.dead > 2.6) { this.state = 'won'; this.ui.won(this); } }
    for (const s of this.world.slots) for (const l of s.lamps) this.lamps.push(l);
    for (const k of ['pArrow', 'pTrail', 'pCoin', 'pBlob', 'pHalo', 'pPool', 'pCone', 'pBarrel', 'pLamp', 'pCage']) this[k].end(); for (const k in this.pPow) this.pPow[k].end();
    this.camera(dt, cam, opt); if (play) this.ui.tick(this);
  }
  finish() { this.state = 'done'; this.dead = 0; this.held = false; this.arrows = this.arrows.filter((x) => x.mine); this.barrels.length = 0; sfx.win(); this.stars = [true, this.gold >= Math.ceil(this.total * 0.75), this.clean]; for (let i = 0; i < 4; i++) this.puff((i - 1.5) * 2.2, 2.6, this.p.z - 5 - i, 2, 16, 2.2); this.ui.finish?.(this); }
  // Chi abita il percorso entra in scena poco prima di essere visto.
  spawn() {
    const d = this.d, P = this.P; if (this.state === 'dead' || this.state === 'over') return;
    while (this.fi < P.foes.length && P.foes[this.fi].d < d + 88) { const o = P.foes[this.fi++], g = this.free(this.guards); if (!g || this.state === 'menu') continue; const road = o.k === 'road'; Object.assign(g, { on: true, x: road ? LANES[o.l] : o.s * 4.75, z: -o.d, road, hp: 1, fall: 0, cd: 0.5, wind: 0, t: o.d % 9, y: !road && P.lv.zone > 0 ? 0.14 : 0, vz: 0 }); g.h.g.visible = true; g.h.g.rotation.set(0, Math.PI, 0); g.h.g.scale.setScalar(1.06); g.h.bow.visible = !road; g.h.pole.visible = road; }
    while (this.oi < P.folk.length && P.folk[this.oi].d < d + 88) { const o = P.folk[this.oi++]; for (let k = 0; k < 2; k++) this.addFolk(o.s * (4.55 + k * 0.6), -o.d - k * 0.8, o.s, k === 0, false); }
    if (!this.crowd || this.crowd !== P) if (!P.lv.boss && d > P.lv.len - 80) { this.crowd = P; for (let k = 0; k < 6; k++) this.addFolk((k % 2 ? 1 : -1) * (4.5 + (k % 3) * 0.3), -P.lv.len - 2 - k * 1.7, k % 2 ? 1 : -1, false, true); }
    while (this.ri < P.rolls.length && P.rolls[this.ri].d < d + 40) { const o = P.rolls[this.ri++], t = 40 / this.p.v; this.barrels.push({ x: LANES[o.l], y: 0.45, z: -o.d - 3.6 * t, vy: 0, vz: 3.6, r: 0 }); }
    if (this.ci < P.carts.length && d > P.carts[this.ci].d - 6 && this.state === 'play') { this.ci++; if (!this.carts[0].on) { this.sendCart(this.carts[0], this.p.z - 60); sfx.horn(); this.ui.pop('Il carro delle tasse!', V(0, 3, this.p.z - 16)); } }
    if (P.lv.boss && !this.bossOn && d > P.lv.len - 30 && this.state === 'play') { this.bossOn = true; this.sendCart(this.carts[1], this.p.z - 60); sfx.horn(); this.ui.boss?.(); }
  }
  addFolk(x, z, s, lead, given) { const f = this.free(this.folk); if (!f) return; Object.assign(f, { on: true, x, z, s, given, lead, t: Math.abs(z * 1.7) % 9, y: this.P.lv.zone > 0 ? 0.14 : 0, got: false }); f.h.g.visible = true; f.h.g.scale.setScalar(0.92 + (Math.abs(z) % 1) * 0.1); }

  // Guida automatica: anima il menu e serve a verificare che ogni livello si possa finire.
  pilot() {
    const p = this.p, M = this.M, P = this.P, d = this.d, v = p.v, X = LANES; this.ptr.auto = true;
    const low = this.state === 'menu' ? [] : this.guards.filter((g) => g.on && g.hp > 0 && g.road), hz = (l) => { // pericoli in corsia: [distanza, tipo]
      const o = [], R = v * 1.35; for (const q of P.obst) { const e = q.d - d; if (e > R) break; if (e > -0.8 && Math.abs(q.x - X[l]) < q.w + M.w - 0.1) o.push([e, q.k]); }
      for (const q of P.plats) { const e = q.d - d; if (q.l === l && q.h && !q.ramp && e > 0 && e < R && p.y < q.h - 0.4) o.push([e, 'muro']); } for (const g of low) { const e = p.z - g.z; if (e > -0.5 && e < R && Math.abs(g.x - X[l]) < 1) o.push([e, 'guardia']); }
      for (const b of this.barrels) { const e = ((p.z - b.z) * v) / (v + (b.vz || 0)); if (e > -0.3 && e < R && Math.abs(b.x - X[l]) < 1) o.push([e, 'botte']); } for (const k of this.carts) if (k.on && k.hp > 0 && p.z - k.z < 9 && p.z - k.z > -1 && Math.abs(k.x - X[l]) < 1.6) o.push([1, 'tall']);
      for (const a of this.arrows) if (!a.mine && a.p.z < p.z && a.p.z > p.z - 15 && Math.abs(a.p.x + a.v.x * ((p.z - a.p.z) / (a.v.z + v)) - X[l]) < 0.8) o.push([2, 'freccia']); return o.sort((a, b) => a[0] - b[0]);
    };
    if (this.state === 'play') { if (!this.held && this.cool <= 0 && this.pick()) { this.held = true; this.draw = 0; } if (this.held && this.draw > 0.86) { this.held = false; this.shoot(this.draw); this.draw = 0; } }
    const air = p.coy <= 0; if (air) { if (M.jv2 && p.jumps < 2 && p.vy < -2) { const t = (p.vy + Math.sqrt(p.vy * p.vy + 2 * M.g * Math.max(0, p.y))) / M.g; if (this.floor(d + v * t, X[p.lane], 0.3) < -1 && this.floor(d + v * t + 0.8, X[p.lane], 0.3) < -1) this.jump(); } if (d < (this.hold || 0)) return; }
    // orlo del vuoto o fine di una passerella: si cerca l'appoggio successivo
    const here = this.floor(d, p.x, p.y), edge = this.floor(d + v * 0.085 + 0.1, p.x, p.y);
    if (!air && edge < here - 0.6) { const nx = P.plats.filter((q) => q.d > d - 0.5 && q.d - d < v * (M.jv2 ? M.long : M.air) * 0.95 && q.l !== undefined && Math.abs(q.l - p.lane) < 2).sort((a, b) => a.d - b.d || Math.abs(a.l - p.lane) - Math.abs(b.l - p.lane))[0]; if (edge < -1 || (nx && nx.h && !nx.ramp)) { if (nx && nx.l !== p.lane) this.go(nx.l - p.lane); this.hold = nx ? nx.d : d + 2; this.jump(); return; } }
    const pit = P.pits.find((q) => q.d > d - 0.5 && q.d - d < v * 1.6), cost = [0, 1, 2].map((l) => { let c = Math.abs(l - p.lane) * 0.8; for (const [e, k] of hz(l)) c += { tall: 60, freccia: 25, guardia: 9, muro: 7, botte: 4, low: 2, beam: 2 }[k] * (e < v * 0.75 ? 1 : 0.7); for (const q of P.coins) if (!q.on && q.d > d + 1 && q.d < d + v && Math.abs(q.x - X[l]) < 0.5) c -= 0.45; if (pit) { const w = P.plats.filter((q) => q.d > pit.d && q.d < pit.d + pit.len).sort((a, b) => a.d - b.d)[0]; if (w && w.l !== l) c += 30 * Math.abs(w.l - l); } if (this.walled(l)) c += 200; if (here > 0.6 && l !== p.lane) c += 12; return c; });
    let b = p.lane; for (const l of [0, 1, 2]) if (cost[l] < cost[b] - 0.7) b = l; if (b !== p.lane && Math.abs(X[p.lane] - p.x) < 0.2) { const s = Math.sign(b - p.lane), side = hz(p.lane + s)[0]; if (!(side && side[0] < 1.6 && side[1] !== 'freccia' && b !== p.lane + s)) this.go(s); }
    const h = hz(p.lane)[0]; if (!h || air) return; const [e, k] = h; if (k === 'beam') { if (e < v * 0.2 + 0.7 && p.sl < 0.12) this.duck(); } else if (k === 'low' || k === 'botte' || k === 'guardia' || k === 'tall') { if (e < v * M.air * 0.46) this.jump(); } else if (k === 'muro' && e < v * 0.3) this.jump();
  }

  animate(dt) {
    const p = this.p, h = this.horse, r = this.robin, ride = this.P.lv.horse, ko = this.state === 'dead' || this.state === 'over', done = this.state === 'done' || this.state === 'won', K = 1 - Math.exp(-20 * dt), air = p.coy <= 0;
    U.uWind.value = damp(U.uWind.value, 0.5 + clamp(p.v / 18) * 0.6, 3, dt); const blink = this.inv > 0 && this.state === 'play' ? Math.sin(this.t * 34) > -0.55 : true; const aiming = this.held || this.recoil > 0; let bu = r.b.busto;
    if (this.state === 'play') { this.lock = this.pick(); this.ui.aim(this); } if (this.held) this.draw = Math.min(1, this.draw + dt * 2.3); this.aimW = damp(this.aimW, this.state === 'play' && p.sl <= 0 && this.spin <= 0 ? (aiming ? 1 : ride ? 0.75 : 0) : 0, 14, dt); const w = this.aimW;
    if (ride) {
      h.g.visible = blink; h.g.position.set(p.x, p.y, p.z); h.g.rotation.set(clamp(p.vy * 0.035, -0.22, 0.25), -p.vx * 0.03, -p.vx * 0.02); if (ko) { const k = smooth(0, 0.9, this.dead); r.g.rotation.z = k * 1.1; r.g.position.set(k * 0.5, -k * 0.25, 0); } else r.g.position.set(0, Math.sin(h.ph * 6.28 + 0.6) * 0.035 * clamp(p.v / 12), 0);
      const hits = h.update(dt, p.v, air ? 1 : 0, 0); if (hits && p.v > 2) { if (this.state !== 'menu') sfx.hoof(Math.random() < 0.25); const wet = Math.random() < 0.55; this.puff(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.08, p.z + (Math.random() - 0.5) * 1.4, wet ? 1 : 0, wet ? 4 : 2); }
      r.ride(h.ph * 6.28); this.lie = damp(this.lie || 0, p.sl > 0 ? 1 : 0, 16, dt);
    } else {
      this.body.visible = blink; this.body.position.set(p.x, p.y, p.z); this.body.rotation.set(0, clamp(-p.vx * 0.04, -0.5, 0.5), clamp(-p.vx * 0.016, -0.25, 0.25)); r.g.position.set(0, -0.95, 0); this.lie = 0; this.flip.rotation.x = this.spin > 0 ? -(1 - this.spin) * Math.PI * 2 : 0;
      const old = this.ph; if (!air) this.ph += p.v * dt * (Math.PI / lerp(1.3, 2.15, clamp(p.v / 13)));
      if (ko) { r.pose({ y: 0.95 - 0.72 * smooth(0, 0.6, this.dead), ax: 0.4 * smooth(0, 0.6, this.dead), cL: 1.5, gL: -1.9, cR: 1.2, gR: -1.7, bx: -0.5, tx: -0.5 }, K * 0.5); } else if (done && p.v < 6) r.cheer(this.t, K); else if (this.spin > 0) r.tuck(K * 1.4 > 1 ? 1 : K * 1.4); else if (p.sl > 0 && !air) { r.skid(K); if (Math.random() < 0.5) this.puff(p.x, p.y + 0.1, p.z - 0.3, 0, 1, 0.8); } else if (air) r.leap(p.vy, K); else r.sprint(this.ph, clamp(p.v / 12), K);
      if (!air && p.sl <= 0 && Math.floor(old / Math.PI) !== Math.floor(this.ph / Math.PI)) { if (this.state === 'play') sfx.step(); this.puff(p.x, p.y + 0.06, p.z + 0.2, Math.random() < 0.4 ? 1 : 0, 2, 0.7); }
    }
    if (this.state === 'play') { this.aimPoint(a); b.set(p.x, (ride ? 2.35 : 1.4) + p.y, p.z); a.sub(b).normalize(); this.aimDir.lerp(a, 1 - Math.exp(-14 * dt)).normalize(); } else this.aimDir.lerp(FWD, 0.05).normalize();
    const D = this.aimDir, yaw = clamp(Math.atan2(-D.x, -D.z), -1.1, 1.1), pit = Math.asin(clamp(D.y, -0.7, 0.7)), tw = lerp(0, -0.95, w);
    if (ride) { bu.rotation.set((-0.16 * (1 - w) * clamp(p.v / 14) - 0.05) * (1 - this.lie) - 1.15 * this.lie, (yaw * w + tw) * (1 - this.lie), 0, 'YXZ'); r.b.testa.rotation.set(pit * w + 0.05 + this.lie * 0.8, (-tw * 0.92 + yaw * 0.25 * w) * (1 - this.lie), 0, 'YXZ'); }
    else if (w > 0.02) { bu.rotation.set(lerp(bu.rotation.x, -0.05, w), lerp(bu.rotation.y, yaw + tw, w), 0, 'YXZ'); r.b.testa.rotation.set(lerp(r.b.testa.rotation.x, pit + 0.05, w), lerp(r.b.testa.rotation.y, -tw * 0.92 + yaw * 0.25, w), 0, 'YXZ'); }
    if (ride || w > 0.05) { // braccia che tendono l'arco: riferimento del busto, quindi si toglie la torsione
      const loc = (x, y, z, o) => o.set(x, y, z).applyAxisAngle(UP, -tw), dr = this.held ? this.draw : this.recoil > 0 ? 0 : 0.12, k = ride ? 1 : w, W = ride ? w : 1, e = loc(0, Math.sin(pit) + 0.02, -1, V()), lu = V(lerp(-0.45, e.x, W), lerp(-0.85, e.y, W), lerp(-0.25, e.z, W)), ll = V(lerp(-0.25, e.x, W), lerp(-0.55, e.y, W), lerp(-0.8, e.z, W)); r.arm('L', lu.x, lu.y, lu.z, ll.x, ll.y, ll.z, k);
      const bk = loc(0.75, 0.05, lerp(-0.85, 0.75, dr), V()), fw = loc(lerp(-0.75, -0.95, dr), 0.12, lerp(-0.75, -0.55, dr), V()); r.arm('R', lerp(0.4, bk.x, W), lerp(-0.85, bk.y, W), lerp(-0.35, bk.z, W), lerp(-0.2, fw.x, W), lerp(-0.45, fw.y, W), lerp(-0.85, fw.z, W), k);
    }
    (ride ? h.g : this.body).updateMatrixWorld(true); const lh = r.b.maL.getWorldPosition(V()), rh = r.b.maR.getWorldPosition(V()); this.bowPos = lh.clone(); const B = r.bow; B.visible = blink; B.position.copy(lh).addScaledVector(D, 0.06); m4.lookAt(b.set(0, 0, 0), D, UP); q.setFromRotationMatrix(m4); a.set(0, 0, 1); const roll = new THREE.Quaternion().setFromAxisAngle(a, lerp(ride ? 0.9 : 1.25, -0.18, w)); q.multiply(roll); B.quaternion.slerp(q, 0.6);
    const S = this.string.geometry.attributes.position; this.string.visible = blink; a.set(0, 0.72, 0.2).applyQuaternion(B.quaternion).add(B.position); S.setXYZ(0, a.x, a.y, a.z); b.set(0, -0.72, 0.2).applyQuaternion(B.quaternion).add(B.position); S.setXYZ(2, b.x, b.y, b.z); const nk = w > 0.5 && this.held ? rh : a.clone().add(b).multiplyScalar(0.5); S.setXYZ(1, nk.x, nk.y, nk.z); S.needsUpdate = true;
    this.nocked.visible = this.held && this.cool <= 0 && w > 0.4; if (this.nocked.visible) { b.copy(lh).sub(rh).normalize(); this.nocked.quaternion.setFromUnitVectors(FWD, b); this.nocked.position.copy(rh).addScaledVector(b, 0.42); }
    const f = this.floor(this.d, p.x, p.y + 0.3); if (f > -1) { const k = clamp(1 - (p.y - f) * 0.2, 0.35, 1); this.pBlob.put(b.set(p.x, f + 0.05, p.z + 0.1), ID, (ride ? 2.1 : 1.25) * k, 1, (ride ? 3.6 : 1.35) * k, [k, 0, 0]); }
    if (ride) { const sp = b.set(0.44, 0.52, -0.5).applyMatrix4(h.seat.matrixWorld).clone(); this.lampAt(sp.x, sp.y + 0.33, sp.z, 0.8, 1.5); } // lanterna alla sella
    this.lamps.push({ x: p.x + 0.3, y: 2.2 + p.y, z: p.z - 2.4, k: ride ? 0.95 : 0.7, c: WARM, d: 0 });
    if (this.shield) this.pHalo.put(b.set(p.x, p.y + (ride ? 1.7 : 1), p.z), ID, ride ? 4.4 : 3, 1, 1, [0.12, 0.7, 0.25]); if (this.magnet > 0 && (this.magnet > 2 || Math.sin(this.t * 20) > 0)) this.pHalo.put(b.set(p.x, p.y + 1, p.z), ID, 3.4, 1, 1, [0.8, 0.5, 0.08]);
  }
  lampAt(x, y, z, k, halo) { const P = V(x, y, z); this.pLamp.put(P, ID, 0.8, 0.8, 0.8, [6 * k, 3.2 * k, 1.1 * k]); this.pCage.put(P, ID, 0.8, 0.8, 0.8, W1); this.pHalo.put(P, ID, halo, halo, 1, WARM); }
  collide() {
    const p = this.p, d = this.d, M = this.M, len = this.P.lv.horse ? 0.85 : 0.3, top = p.y + this.tall(), safe = this.state === 'menu';
    for (const o of this.P.obst) { if (o.d > d + 4) break; if (o.hit || Math.abs(d - o.d) > o.t + len || Math.abs(p.x - o.x) > o.w + M.w - 0.2 || p.y > o.y1 - 0.2 || top < o.y0) continue; if (this.inv > 0 || safe) continue; o.hit = true; p.v *= 0.5; sfx.wood(); this.puff(p.x, p.y + 0.8, p.z - 0.6, 0, 14, 2); this.hurt({ low: 'Gli ostacoli bassi si saltano.', beam: 'Sotto le travi si scivola: freccia giù.', tall: 'Quello non si salta: cambia corsia.' }[o.k]); }
    for (const q of this.P.plats) { if (q.d > d + 4 || q.d + q.len < d) continue; if (!q.h || q.ramp || d < q.d - 0.3 || d > q.d + 1.4 || Math.abs(p.x - q.x) > q.w || p.y > q.h - 0.45) continue; p.y = q.h; p.vy = 4; p.jumps = 1; p.v *= 0.6; sfx.wood(); if (!safe) this.hurt('Per salire sulle passerelle bisogna saltare, oppure usare la rampa.'); }
    for (const g of this.guards) if (g.on && g.hp > 0 && g.road && Math.abs(p.z - g.z) < 0.55 + len && Math.abs(p.x - g.x) < 0.95 && p.y < 1.95 && !safe) { // pestone, scivolata o schianto
      if (p.y > 0.55 && p.vy < 1) { this.kill(g); p.vy = M.jv * 0.85; p.jumps = 1; this.shake = 0.35; sfx.stomp(); this.ui.pop('In testa!', V(g.x, 2.6, g.z)); } else if (p.sl > 0 && !this.P.lv.horse) { this.kill(g); sfx.stomp(); this.ui.pop('Sgambetto!', V(g.x, 2.4, g.z)); } else if (this.inv <= 0) { this.hurt('Le guardie si colpiscono con l’arco, si saltano in testa o si scivola addosso.'); this.kill(g); } }
  }
  kill(g) { if (g.hp <= 0) return; g.hp = 0; g.fall = 0.001; sfx.hit(); this.kills++; this.combo++; this.burstCoins(g.x, 1.3, g.z, 3, 1); this.puff(g.x, 1.3, g.z, 2, 8, 1.6); if (this.combo > 2) this.ui.pop(`${this.combo} di fila!`, V(g.x, 2.6, g.z)); }
  updGuards(dt) {
    const p = this.p; for (const g of this.guards) {
      if (!g.on) continue; const h = g.h, dz = p.z - g.z; if (dz < -9 || this.state === 'menu') { g.on = false; h.g.visible = h.bow.visible = h.pole.visible = false; continue; } g.t += dt; h.g.position.set(g.x, g.y, g.z);
      if (g.hp <= 0) { g.fall += dt; const k = smooth(0, 0.55, g.fall); h.g.rotation.x = k * 1.5; h.g.position.y = g.y + k * 0.12 - smooth(1.6, 2.6, g.fall) * 0.5; h.pole.rotation.z = k * 1.5; h.pole.position.y = 1.2 - k * 1.1; h.bow.visible = false; this.pBlob.put(b.set(g.x, 0.17, g.z - k * 0.8), ID, 1.2, 1, 1.2 + k, W1); continue; }
      this.pBlob.put(b.set(g.x, g.y + 0.045, g.z), ID, 1.2, 1, 1.2, W1); const near = dz < 34 && dz > 7 && this.state === 'play'; h.g.rotation.y = Math.PI + Math.atan2(p.x - g.x, dz) * 0.9;
      if (g.road) { h.stand(g.t); h.arm('R', 0.4, -0.75, -0.55, 0, -0.1, -1); h.arm('L', -0.1, -0.7, -0.6, 0.55, 0.1, -0.9); h.pole.position.set(g.x - 0.12, 1.35, g.z + 0.42); h.pole.rotation.set(0.75, 0, 0.25); }
      else { h.stand(g.t); g.cd -= dt * (near ? 1 : 0); if (g.cd < 0.75 && near) g.wind = Math.min(1, g.wind + dt * 1.5); this.bowman(h, g.wind); if (g.wind > 0.3) this.pHalo.put(b.set(g.x, 1.55, g.z + 0.75), ID, 1.7 * g.wind, 1, 1, [1, 0.16, 0.05]); if (g.cd <= 0) { this.enemyShot(g.x, 1.5, g.z + 0.6); g.cd = 2.2; g.wind = 0; } }
      const s = g.x > 0 ? 1 : -1; if (!g.road) this.lampAt(g.x + s * 0.55, 0.32 + g.y, g.z + 0.1, 0.7, 2.2);
    }
  }
  bowman(h, w) { h.b.busto.rotation.y = -0.9 * w; h.b.testa.rotation.y = 0.8 * w; const l = V(0, 0.02, -1).applyAxisAngle(UP, 0.9 * w); h.arm('L', lerp(-0.4, l.x, w), lerp(-0.8, l.y, w), lerp(-0.3, l.z, w), lerp(-0.2, l.x, w), lerp(-0.6, l.y, w), lerp(-0.6, l.z, w)); const k = V(0.8, 0.05, 0.6).applyAxisAngle(UP, 0.9 * w), f = V(-0.95, 0.1, -0.6).applyAxisAngle(UP, 0.9 * w); h.arm('R', lerp(0.4, k.x, w), lerp(-0.85, k.y, w), lerp(0, k.z, w), lerp(0.2, f.x, w), lerp(-0.7, f.y, w), lerp(-0.5, f.z, w)); h.g.updateMatrixWorld(true); h.b.maL.getWorldPosition(h.bow.position); h.g.getWorldQuaternion(h.bow.quaternion); h.bow.rotateX(-(1 - w) * 0.9); }
  updFolk(dt) {
    const p = this.p; for (const f of this.folk) {
      if (!f.on) continue; const h = f.h, dz = p.z - f.z; if (dz < -10 || this.state === 'menu') { f.on = false; h.g.visible = false; continue; } f.t += dt; h.stand(f.t); h.g.position.set(f.x, f.y + (f.given ? Math.abs(Math.sin(f.t * 7)) * 0.16 : 0), f.z); h.g.rotation.y = Math.PI + Math.atan2(p.x - f.x, Math.max(dz, 0.5)); const k = Math.sin(f.t * 6) * 0.25; h.arm('R', 0.45 + k, 0.85, -0.2, k, 1, -0.2); if (f.given) h.arm('L', -0.45 - k, 0.85, -0.2, -k, 1, -0.2); else h.arm('L', -0.15, -0.8, -0.35, 0.2, 0.05, -1); this.pBlob.put(b.set(f.x, f.y + 0.045, f.z), ID, 1.3, 1, 1.3, W1); if (!f.lead) continue;
      this.lampAt(f.x + f.s * 0.6, 0.35 + f.y, f.z + 0.2, 0.9, 2.6); this.lamps.push({ x: f.x, y: 2, z: f.z + 2.6, k: 0.35, c: GOLD });
      if (!f.given) { const x = f.s * LANES[2]; this.pPool.put(b.set(x, 0.05, f.z), ID, 6.4, 1, 8, [3, 2.1, 0.5]); this.pCone.put(b.set(x, 5, f.z), ID, 1.5, 5, 1.5, [1.3, 0.95, 0.3]); if (Math.abs(dz) < 1.6 && Math.abs(p.x - x) < 1.2 && this.state === 'play') this.give(f); }
    }
  }
  give(f) { f.given = true; for (const g of this.folk) if (g.on && Math.abs(g.z - f.z) < 3) g.given = true; sfx.give(); this.puff(f.x, 1.6, f.z, 2, 16, 1.5); if (this.hp < HEARTS) { this.hp++; this.ui.pop('Un cuore in dono', V(f.x, 2.6, f.z)); } else { this.ui.pop('Grazie, Robin! +10', V(f.x, 2.6, f.z)); this.gold += 10; } this.ui.hud(this); }
  updCart(k, dt) {
    const p = this.p, dz = p.z - k.z; k.t += dt; if (dz < -14 || this.state === 'menu') { k.on = false; k.g.visible = k.rear.bow.visible = false; return; }
    if (k.hp > 0) { const away = !k.boss && k.z0 - k.z > 175, want = away ? 95 : k.boss ? 15 + Math.sin(k.t * 0.5) * 3.5 : 14; if (away && dz > 80) { k.on = false; k.g.visible = k.rear.bow.visible = false; return; } k.v = damp(k.v, clamp(p.v + (want - dz) * 0.8, 3, 36), 3, dt); if ((k.sw -= dt) < 0) { k.sw = k.boss ? 1.5 : 2.4; k.tx = LANES[(Math.random() * 3) | 0]; } } else { k.broke += dt; k.tx = k.x > 0 ? 4.6 : -4.6; k.v = damp(k.v, 0, 1.2, dt); k.g.rotation.z = smooth(0, 0.5, k.broke) * 0.22; }
    const ox = k.x; k.x = damp(k.x, k.tx, k.hp > 0 ? 2.2 : 3, dt); k.z -= k.v * dt; k.g.position.set(k.x, 0, k.z); k.g.rotation.y = clamp(-(k.x - ox) / Math.max(dt, 1e-3) * 0.05, -0.2, 0.2); k.wheels.forEach((w) => (w.rotation.x -= (k.v * dt) / 0.55)); k.horses.forEach((h) => { h.update(dt, k.v); this.pBlob.put(b.set(k.x + h.g.position.x, 0.05, k.z - 3.1), ID, 2, 1, 3.4, W1); }); k.driver.ride(0); k.driver.arm('L', -0.2, -0.7, -0.6, 0.2, -0.1, -1); k.driver.arm('R', 0.2, -0.7, -0.6, -0.2, -0.1, -1); this.pBlob.put(b.set(k.x, 0.05, k.z + 0.1), ID, 3, 1, 4.6, W1);
    this.lampAt(k.x + 0.62, 2.85, k.z - 0.95, 1, 3); this.lampAt(k.x - 0.62, 2.4, k.z + 1.35, 1, 3); this.lamps.push({ x: k.x, y: 2.9, z: k.z + 2.2, k: 1, c: WARM });
    k.rear.stand(k.t); if (k.hp > 0) { if (dz < 48 && dz > 3 && this.state === 'play') k.cd -= dt; k.wind = k.cd < 0.8 ? Math.min(1, k.wind + dt * 1.5) : 0; this.bowman(k.rear, k.wind); if (k.wind > 0.3) this.pHalo.put(b.set(k.x, 2.6, k.z + 2.3), ID, 1.9 * k.wind, 1, 1, [1, 0.16, 0.05]);
      if (k.cd <= 0) { const rage = k.hp < k.max / 2; if (k.boss) { k.n = (k.n || 0) + 1; if (k.n % 3 === 0) { for (let i = 0; i < (rage ? 2 : 1); i++) this.barrels.push({ x: LANES[clamp(Math.round(k.x / 2.6) + 1 + (i ? (k.x > 0 ? -1 : 1) : 0), 0, 2)], y: 1.6, z: k.z + 2.6, vy: 2, vz: -3, r: 0 }); } else for (const s of rage ? [0, k.n % 2 ? 2.6 : -2.6] : [0]) this.enemyShot(k.x, 2.6, k.z + 2, s, 13); k.cd = rage ? 1.35 : 1.9; } else { k.n = (k.n || 0) + 1; if (k.n % 2) this.enemyShot(k.x, 2.6, k.z + 2, 0, 13); else this.barrels.push({ x: LANES[clamp(Math.round(k.x / 2.6) + 1, 0, 2)], y: 1.6, z: k.z + 2.6, vy: 2, vz: -3, r: 0 }); k.cd = 2.2; } }
      if (dz > -2.5 && dz < 2.4 && Math.abs(p.x - k.x) < 1.35 && this.state === 'play' && this.inv <= 0) { p.v = Math.min(p.v, k.v * 0.7); this.hurt('Resta dietro ai carri e colpiscili con le frecce, senza tamponarli.'); } }
    else { k.rear.g.visible = k.broke < 0.1 || k.broke > 99; k.rear.bow.visible = false; }
  }
  hitCart(k, n) { k.hp -= n; sfx.wood(); if (k.boss && !k.gift && k.hp < k.max / 2) { k.gift = true; this.P.power.push({ k: 'cuore', x: LANES[(Math.random() * 3) | 0], d: this.d + 55, y: 1.1 }); } this.puff(k.x, 1.7, k.z + 1.4, 0, 5, 1.5); if (k.hp <= 0) { k.hp = 0; k.broke = 0.0001; sfx.crash(); this.shake = 0.6; if (!k.boss) this.robbed++; this.burstCoins(k.x, 1.9, k.z + 0.6, k.boss ? 40 : 15, 1); this.puff(k.x, 1.4, k.z, 0, 40, 3); this.puff(k.x, 1.6, k.z, 2, 26, 2.4); this.ui.pop(k.boss ? 'Lo Sceriffo è sconfitto!' : 'Forziere spezzato!', V(k.x, 3.4, k.z)); if (k.boss) { this.win = 0.01; sfx.give(); this.arrows = this.arrows.filter((x) => x.mine); this.barrels.length = 0; } } }
  updArrows(dt) {
    const p = this.p, T = this.targets(); this.arrows = this.arrows.filter((s) => {
      if (s.stuck) { s.life -= dt; q.copy(s.q); this.pArrow.put(s.p, q, 1, 1, 1, W1); return s.life > 0; }
      const o = s.p.clone(); s.v.y -= (s.mine ? 9 : 3) * dt; s.p.addScaledVector(s.v, dt); s.life -= dt; q.setFromUnitVectors(FWD, a.copy(s.v).normalize()); const k = s.mine ? 1 : 1.3; this.pArrow.put(s.p, q, k, k, k, W1); this.pTrail.put(s.p, q, 0.025, 0.025, s.mine ? 2.6 : 1.8, s.mine ? [0.7, 0.8, 1] : [1.6, 0.25, 0.08]); if (!s.mine) this.pHalo.put(s.p, ID, 1.1, 1, 1, [1, 0.2, 0.06]);
      const seg = b.copy(s.p).sub(o), len2 = seg.lengthSq(); const near = (P, r) => { const t = clamp(a.copy(P).sub(o).dot(seg) / len2); return a.copy(o).addScaledVector(seg, t).distanceTo(P) < r; };
      if (s.mine) { for (const t of T) if (t.e.hp > 0 && near(t.p, t.r)) { if (t.e.g) this.hitCart(t.e, s.dmg); else this.kill(t.e); return false; } }
      else if (this.state === 'play' && near(V(p.x, p.y + this.tall() * 0.62, p.z), 0.5)) { this.hurt('Quando l’arciere si accende di rosso, cambia corsia.'); return false; } else if (s.p.z > p.z + 6) return false;
      if (s.p.y < 0.08) { s.p.y = 0.12; s.stuck = true; s.q = q.clone(); s.life = 1.4; this.puff(s.p.x, 0.1, s.p.z, 1, 4); } return s.life > 0;
    });
  }
  // Monete del percorso: ruotano, e col ferro di cavallo volano verso Robin.
  takeCoins() {
    const p = this.p, d = this.d, L = this.P.coins, mid = p.y + this.tall() * 0.5; let got = 0; for (const k of L) { if (k.on || k.d < d - 3 || k.d > d + 85) continue; const z = -k.d, dz = Math.abs(z - p.z + p.v * 0.01), near = Math.abs(k.x - p.x) < 0.95 && dz < 0.8 && Math.abs(k.y + (this.P.lv.horse ? 0.5 : 0) - mid) < this.tall() * 0.5 + 0.55;
      if (near && this.state !== 'over' && this.state !== 'dead') { k.on = true; got++; this.puff(k.x, k.y, z, 2, 2, 0.5); continue; } if (this.magnet > 0 && k.d < d + 9 && this.state === 'play') { k.on = true; this.coins.push({ p: V(k.x, k.y, z), v: V(0, 2, -p.v), t: 0.46, val: 1, s: 0 }); continue; }
      q.setFromAxisAngle(UP, this.t * 4 + k.d * 0.35); this.pCoin.put(b.set(k.x, k.y, z), q, 1.7, 1.7, 1.6, W1); }
    if (got && this.state === 'play') this.earn(got);
  }
  earn(n) { this.gold += n; sfx.coinUp(this.chain++); this.chainT = 0.9; this.ui.hud(this); }
  updPower() {
    const p = this.p, d = this.d; for (const k of this.P.power) { if (k.on || k.d < d - 3 || k.d > d + 85) continue; if (Math.abs(k.d - d) < 1 && Math.abs(k.x - p.x) < 1.1 && p.y < 2.4 && this.state === 'play') { k.on = true; sfx.power(); this.puff(k.x, 1.3, -k.d, 2, 18, 1.6); const at = V(k.x, 2.6, -k.d - 3); if (k.k === 'ferro') { this.magnet = 9; this.ui.pop('Ferro di cavallo: attira l’oro', at); } else if (k.k === 'scudo') { this.shield = true; this.ui.pop('Scudo: un colpo parato', at); } else if (this.hp < HEARTS) { this.hp++; this.ui.pop('Un cuore', at); } else { this.gold += 10; this.ui.pop('+10 monete', at); } this.ui.hud(this); continue; }
      q.setFromAxisAngle(UP, Math.sin(this.t * 2.2) * 0.7); const y = k.y + Math.sin(this.t * 3) * 0.12; this.pPow[k.k].put(b.set(k.x, y, -k.d), q, 1.25, 1.25, 1.25, W1); this.pHalo.put(b.set(k.x, y, -k.d), ID, 2.6, 1, 1, { ferro: GOLD, scudo: [0.2, 0.9, 0.3], cuore: [1, 0.15, 0.08] }[k.k]); }
  }
  updCoins(dt) {
    const p = this.p; let got = 0; this.coins = this.coins.filter((k) => { k.t += dt; const m = k.t > 0.45; if (m && this.state !== 'over') { a.set(p.x, this.tall() * 0.6 + p.y, p.z - 0.3).sub(k.p); const d = a.length(); if (d < 0.9) { got += k.val; return false; } const s = 14 + k.t * 22; k.v.lerp(a.multiplyScalar(s / d).add(b.set(0, 0, -p.v)), 1 - Math.exp(-7 * dt)); } else k.v.y -= 15 * dt; k.p.addScaledVector(k.v, dt); if (k.p.y < 0.15) { k.p.y = 0.15; k.v.y = Math.abs(k.v.y) * 0.5; } q.setFromAxisAngle(UP, k.s + k.t * 9); this.pCoin.put(k.p, q, 1.4, 1.4, 1.3, W1); return k.t < 6; });
    if (got && this.state !== 'dead') this.earn(Math.round(got));
  }
  updBarrels(dt) { const p = this.p; this.barrels = this.barrels.filter((k) => { k.vy -= 14 * dt; k.y += k.vy * dt; if (k.y < 0.42) { k.y = 0.42; k.vy *= -0.35; } k.z += k.vz * dt; if (this.floor(-k.z, k.x, k.y) < -1 && k.vz < 0) k.y = Math.min(k.y, 0.42); k.r += dt * k.vz * 2; q.setFromEuler(new THREE.Euler(k.r, 0, Math.PI / 2, 'XYZ')); this.pBarrel.put(b.set(k.x, k.y, k.z), q, 1, 1.1, 1, W1); this.pBlob.put(b.set(k.x, 0.05, k.z), ID, 1.7, 1, 1.5, W1); if (Math.abs(p.z - k.z - 0.5) < 1 && Math.abs(p.x - k.x) < 0.95 && p.y < 0.62 && this.state === 'play' && this.inv <= 0) { this.hurt('I barili che rotolano si saltano.'); sfx.wood(); return false; } return k.z < p.z + 8; }); }
  updDust(dt) { const P = this.dust.geometry.attributes.position, I = this.dust.geometry.attributes.info; this.dp.forEach((d, i) => { if (d.l > 0) { d.l -= dt * (d.k ? 1.9 : 1.2); d.vy -= (d.k ? 10 : -0.4) * dt; d.x += d.vx * dt; d.y = Math.max(0.03, d.y + d.vy * dt); d.z += d.vz * dt; } P.setXYZ(i, d.x, d.y, d.z); I.setXY(i, Math.max(0, d.l), d.k); }); P.needsUpdate = I.needsUpdate = true; const f = this.flies.material.uniforms; f.uZ.value = this.p.z; f.uK.value = damp(f.uK.value, this.P.lv.zone === 0 && this.P.lv.mood === 'notte' ? 1 : this.P.lv.zone === 0 ? 0.55 : 0.12, 1, dt); }
  // Tecnica 9: camera in leggero ritardo, campo visivo legato alla velocità
  camera(dt, cam, o) {
    const p = this.p, ride = this.P.lv.horse, narrow = cam.aspect < 0.9, v = clamp((p.v - 9) / 12), live = o.camera, y = Math.max(0, p.y), H = ride ? 0.95 : 0; let fov;
    if (this.state === 'menu') { const s = Math.sin(this.t * 0.16); a.set(p.x * 0.6 + (narrow ? 2.2 : 3.1) + s * 0.6, 1.5 + H * 0.4 + y * 0.5 + s * 0.2, p.z + (narrow ? 5 : 3.7) + H); b.set(p.x * 0.6 - (narrow ? 0.2 : 3.6), (narrow ? 0.4 : 1.35) + H * 0.6 + y * 0.5, p.z - 2.6); const k = 1 - Math.exp(-4 * dt); this.camP.x += (a.x - this.camP.x) * k; this.camP.y += (a.y - this.camP.y) * k; this.camP.z = a.z; this.camL.x += (b.x - this.camL.x) * k; this.camL.y += (b.y - this.camL.y) * k; this.camL.z = b.z; fov = narrow ? 66 : 50; }
    else { const e = this.state === 'done' || this.state === 'won' ? smooth(0.2, 2.4, this.dead + (this.state === 'won' ? 9 : 0)) : this.win ? smooth(1, 4, this.win) * 0.5 : 0; const rad = (narrow ? 6.3 : 4.9) + H * 0.7 + (live ? v * 0.7 : 0) - e * 0.8, th = e * 2.5; a.set(p.x * lerp(0.72, 1, e) + Math.sin(th) * rad * 0.85, 2.75 + H * 0.55 + y * 0.72 - e * 1, p.z + Math.cos(th) * rad); b.set(p.x * 0.8 - e * 0.6, 1.5 + H * 0.6 + y * 0.6 - e * 0.3, p.z - 11 * (1 - smooth(0, 0.45, e))); for (const o of this.P.obst) if (o.k === 'beam') { const e = o.d + this.camP.z; if (e > -1.2 && e < 7) a.y = Math.min(a.y, Math.max(1.05, o.y0 - 0.42)); } const k = live ? 9 : 60; this.camP.x = damp(this.camP.x, a.x, k * 0.8, dt); this.camP.y = damp(this.camP.y, a.y, k * 0.7, dt); this.camP.z = live ? damp(this.camP.z - p.v * dt, a.z, 5, dt) : a.z; this.camL.x = damp(this.camL.x, b.x, k, dt); this.camL.y = damp(this.camL.y, b.y, k, dt); this.camL.z = b.z; fov = (narrow ? 74 : 60) + (live ? v * 11 : 0) - e * 12; }
    cam.position.copy(this.camP); if (live && o.vibrazione && this.state !== 'menu') { const s = this.shake * 0.13 + v * 0.008, t = this.t; cam.position.x += Math.sin(t * 47) * s; cam.position.y += Math.sin(t * 39 + 1) * s; } cam.lookAt(this.camL); if (live) cam.rotateZ(clamp(-p.vx * 0.0025, -0.05, 0.05)); cam.fov = damp(cam.fov, fov, 5, dt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
