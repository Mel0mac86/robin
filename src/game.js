import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Human, Horse, gear } from './characters.js';
import { U } from './materials.js';
import { fx, ZONE, zoneAt, L } from './world.js';
import { clamp, lerp, damp, smooth } from './util.js';
import { sfx } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), c = V(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0), FWD = V(0, 0, -1), col = new THREE.Color();
export const HEARTS = 5;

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
    this.horse = new Horse('baio'); this.robin = new Human('robin'); this.horse.seat.add(this.robin.g); scene.add(this.horse.g, this.robin.bow);
    this.string = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.LineBasicMaterial({ color: 0xcfc4a8 })); this.string.frustumCulled = false; scene.add(this.string);
    const sh = new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6).rotateX(Math.PI / 2), hd = new THREE.ConeGeometry(0.03, 0.12, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.47), f1 = new THREE.BoxGeometry(0.09, 0.005, 0.16).translate(0, 0, 0.34), f2 = new THREE.BoxGeometry(0.005, 0.09, 0.16).translate(0, 0, 0.34);
    const paint = (g, h) => { col.set(h); const n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; };
    this.pArrow = new Pool(scene, mergeGeometries([paint(sh, 0xa07a48), paint(hd, 0xc0c4cc), paint(f1, 0xe8e0d0), paint(f2, 0xc8302a)]), mats.freccia, 50);
    this.nocked = new THREE.Mesh(this.pArrow.m.geometry, mats.freccia.clone()); scene.add(this.nocked);
    this.pTrail = new Pool(scene, new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 50, 1, 6);
    this.pCoin = new Pool(scene, new THREE.CylinderGeometry(0.13, 0.13, 0.035, 14).rotateX(Math.PI / 2), mats.oro, 160);
    this.pBlob = new Pool(scene, world.geo.flat, fx.ombra, 60, 1, 1); this.pHalo = new Pool(scene, world.geo.quad, fx.alone, 40, 0, 5); this.pPool = new Pool(scene, world.geo.flat, fx.chiazza, 20, 1, 2); this.pCone = new Pool(scene, world.geo.cone, fx.cono, 8, 1, 5);
    this.pBarrel = new Pool(scene, world.geo.barrel, mats.botte, 12);
    this.pLamp = new Pool(scene, world.geo.lamp, mats.vetro, 16); this.pCage = new Pool(scene, world.geo.cage, mats.metallo, 16);
    this.initDust(); this.initLeaves();
    this.guards = Array.from({ length: 9 }, () => { const h = new Human('guardia'); const p = new THREE.Mesh(gear().alabarda, mats.metallo); p.castShadow = true; scene.add(h.g, h.bow, p); h.pole = p; return { h, on: false }; });
    this.folk = Array.from({ length: 5 }, (_, i) => { const h = new Human(i % 2 ? 'popolano' : 'popolana'); scene.add(h.g); return { h, on: false }; });
    this.carts = [this.mkCart(false), this.mkCart(true)];
    this.hide(); this.lamps = []; this.arrows = []; this.coins = []; this.barrels = []; this.dyn = []; this.in = { x: 0, y: 0, tx: null }; this.p = { x: 0, z: 0, y: 0, vy: 0, vx: 0, v: 0 }; this.camP = V(0, 3, 6); this.camL = V(0, 2, -10);
    this.ptr = { x: 0, y: 0.1, touch: false }; this.ray = new THREE.Raycaster(); this.aimDir = V(0, 0, -1); this.aimW = 0; this.draw = 0; this.cool = 0; this.held = false; this.shake = 0; this.t = 0; this.saved = { z: 0, gold: 0, given: 0 };
    world.onSpawn = (i, z, zone, r) => this.spawn(i, z, zone, r); this.reset(0, true);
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
  reset(z, menu) {
    this.hide(); this.arrows.length = this.coins.length = this.barrels.length = 0; Object.assign(this.p, { x: 0, z, y: 0, vy: 0, vx: 0, v: menu ? 10 : 6 }); this.state = menu ? 'menu' : 'play'; this.start = z;
    this.hp = HEARTS; this.inv = menu ? 0 : 2; this.gold = menu ? 0 : this.saved.gold; this.given = menu ? 0 : this.saved.given; this.combo = 0; this.kills = menu ? 0 : this.kills || 0; this.bossOn = false; this.win = 0; this.zone = -1; this.dead = 0; this.held = false; this.draw = 0;
    this.camP.set(1, 3, z + 6); this.camL.set(0, 2, z - 10); this.world.reset(); this.world.update(z); this.ui.hud(this); this.robin.g.rotation.set(0, 0, 0);
  }
  begin() { this.saved = { z: 0, gold: 0, given: 0 }; this.kills = 0; this.reset(0, false); }
  retry() { this.reset(this.saved.z, false); }
  free(l) { return l.find((k) => !k.on); }
  spawn(i, z0, zone, r) {
    if (this.state !== 'play' || z0 > this.p.z - 25 || i * L >= ZONE[3] - 20) return;
    const n = i < 3 ? 0 : i < 6 ? 1 : r.chance(0.25 + zone * 0.18) ? 2 : 1, folk = i % 7 === 4, cart = i % 14 === 9;
    for (let k = 0; k < n; k++) {
      const g = this.free(this.guards); if (!g) break; const s = r.pick([-1, 1]), road = !cart && r.chance(0.35);
      Object.assign(g, { on: true, x: road ? r.range(-3, 3) : s * r.range(4.4, 5.1), z: z0 - 12 - k * 11 - r() * 5, road, hp: 1, fall: 0, cd: r.range(0.3, 1.2), wind: 0, t: r() * 9, y: !road && zone > 0 ? 0.14 : 0, vz: 0, seen: false }); g.h.g.visible = true; g.h.g.rotation.set(0, Math.PI, 0); g.h.g.scale.setScalar(1.04); g.h.bow.visible = !road; g.h.pole.visible = road;
    }
    if (folk) { const s = r.pick([-1, 1]); for (let k = 0; k < 2; k++) { const f = this.free(this.folk); if (!f) break; Object.assign(f, { on: true, x: s * (4.5 + k * 0.55), z: z0 - 20 - k * 0.8, s, given: false, lead: k === 0, t: r() * 9, y: zone > 0 && k ? 0.14 : 0 }); f.h.g.visible = true; f.h.g.scale.setScalar(r.range(0.88, 1)); } }
    if (cart && !this.carts[0].on) this.sendCart(this.carts[0], z0 - 22);
  }
  sendCart(k, z) { Object.assign(k, { on: true, z, x: 0, tx: 1.4, v: k.boss ? 20 : 9.5, hp: k.boss ? 44 : 6, max: k.boss ? 44 : 6, cd: 2, wind: 0, t: 0, broke: 0, bump: 0 }); k.g.visible = k.rear.bow.visible = true; k.rear.g.visible = k.driver.g.visible = true; k.g.rotation.set(0, 0, 0); k.rear.g.rotation.set(0, Math.PI, 0); }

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
  enemyShot(x, y, z, spread = 0, sp = 17) { const p = this.p, t = clamp((p.z - z) / (sp + p.v), 0.25, 3), o = V(x, y, z), P = V(clamp(p.x + p.vx * t * 0.5, -4.4, 4.4) + spread, 1.55, p.z - p.v * t), v = P.sub(o).divideScalar(t); v.y += 0.5 * 3 * t; this.arrows.push({ p: o, v, mine: false, life: 4 }); sfx.enemy(); }
  burstCoins(x, y, z, n, val) { for (let i = 0; i < n && this.coins.length < 150; i++) this.coins.push({ p: V(x, y, z), v: V((Math.random() - 0.5) * 7, 3 + Math.random() * 5, (Math.random() - 0.5) * 5 - this.p.v * 0.75), t: 0, val, s: Math.random() * 6 }); }
  hurt(why) { if (this.inv > 0 || this.state !== 'play' || this.win) return; this.hp--; this.inv = 1.6; this.combo = 0; this.shake = 1; this.hitFx = 1; sfx.hurt(); const lost = Math.min(this.gold, 8); if (lost) { this.gold -= lost; this.burstCoins(this.p.x, 1.6, this.p.z - 2, 4, 1); } this.ui.hud(this); if (this.hp <= 0) { this.state = 'dead'; this.dead = 0; this.why = why; } }
  jump() { if (this.state === 'play' && this.p.y <= 0.01) { this.p.vy = 7.6; sfx.jump(); } }

  update(dt, cam, opt) {
    this.cam = cam; this.t += dt; const p = this.p, play = this.state === 'play', menu = this.state === 'menu'; this.lamps = [];
    this.cool -= dt; this.inv -= dt; this.shake = Math.max(0, this.shake - dt * 2.2); this.hitFx = Math.max(0, (this.hitFx || 0) - dt * 1.8); this.recoil = Math.max(0, (this.recoil || 0) - dt * 4);
    const acc = play ? this.in.y : 0; let tv = menu ? 11 : play ? 15 + acc * (acc > 0 ? 6.5 : 7.5) : 0; if (this.win) tv = 7; if (this.state === 'dead') tv = 0; const old = p.v; p.v = damp(p.v, tv, this.state === 'dead' ? 1.6 : acc < 0 ? 2.6 : 1.5, dt); this.brake = damp(this.brake || 0, clamp((old - p.v) / Math.max(dt, 1e-3) / 9), 7, dt);
    let ix = this.in.x; if (menu) ix = this.pilot(); if (this.in.tx != null && play) ix = clamp((this.in.tx - p.x) * 1.1, -1, 1); if (!play && !menu) ix = 0; p.vx = damp(p.vx, ix * 8.4, 8, dt); p.x = clamp(p.x + p.vx * dt, -4.3, 4.3); if (Math.abs(p.x) > 4.29) p.vx = 0; p.z -= p.v * dt;
    if (p.vy || p.y > 0) { p.vy -= 17 * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; this.shake = Math.max(this.shake, 0.22); this.puff(p.x, 0.1, p.z, 0, 8, 1.3); sfx.hoof(false); } }
    this.world.update(p.z); const d = -p.z, zn = d >= ZONE[3] ? 3 : zoneAt(d);
    if (play && zn !== this.zone) { this.zone = zn; this.ui.zone(zn); if (zn < 3 && zn > 0) { this.saved = { z: p.z, gold: this.gold, given: this.given }; this.hp = Math.min(HEARTS, this.hp + 1); this.ui.hud(this); } if (zn === 3 && !this.bossOn) { this.saved = { z: p.z + 40, gold: this.gold, given: this.given }; this.bossOn = true; this.sendCart(this.carts[1], p.z - 45); sfx.horn(); } }
    this.animate(dt); if (play) this.collide(); this.updGuards(dt); this.updFolk(dt); for (const k of this.carts) if (k.on) this.updCart(k, dt); this.updArrows(dt); this.updCoins(dt); this.updBarrels(dt); this.updDust(dt);
    if (this.state === 'dead') { this.dead += dt; if (this.dead > 1.7) { this.state = 'over'; this.ui.over(this); } } if (this.win) { this.win += dt; if (this.win > 6.5 && play) { this.state = 'won'; this.ui.won(this); } }
    for (const s of this.world.slots) for (const l of s.lamps) this.lamps.push(l);
    for (const k of ['pArrow', 'pTrail', 'pCoin', 'pBlob', 'pHalo', 'pPool', 'pCone', 'pBarrel', 'pLamp', 'pCage']) this[k].end();
    this.camera(dt, cam, opt); if (play) this.ui.tick(this);
  }
  pilot() { const p = this.p; let ix = clamp((Math.sin(this.t * 0.35) * 1.2 - p.x) * 0.5, -0.5, 0.5); for (const s of this.world.slots) for (const o of s.obst) { const dz = p.z - o.z; if (dz > 0 && dz < 22 && Math.abs(o.x - p.x) < o.w + 0.9) { if (o.low) { if (dz < 5.5 && p.y <= 0.01) p.vy = 7.6; } else ix = p.x >= o.x && o.x < 2.6 ? 1 : -1; } } return ix; }
  animate(dt) {
    const p = this.p, h = this.horse, r = this.robin; h.g.position.set(p.x, p.y, p.z); h.g.rotation.set(clamp(p.vy * 0.035, -0.22, 0.25), -p.vx * 0.035, -p.vx * 0.022);
    if (this.state === 'dead' || this.state === 'over') { const k = smooth(0, 0.9, this.dead); r.g.rotation.z = k * 1.1; r.g.position.set(k * 0.5, -k * 0.25, 0); } else { r.g.position.set(0, Math.sin(h.ph * 6.28 + 0.6) * 0.035 * clamp(p.v / 12), 0); }
    const hits = h.update(dt, p.v, p.y, this.brake); if (hits && p.v > 2) { if (this.state !== 'menu') sfx.hoof(Math.random() < 0.25); const wet = Math.random() < 0.55; this.puff(p.x + (Math.random() - 0.5) * 0.5, 0.08, p.z + (Math.random() - 0.5) * 1.4, wet ? 1 : 0, wet ? 4 : 2); }
    U.uWind.value = damp(U.uWind.value, 0.55 + clamp(p.v / 20) * 0.6, 3, dt);
    r.ride(h.ph * 6.28); if (this.state === 'play') { this.lock = this.pick(); this.ui.aim(this); } if (this.held) this.draw = Math.min(1, this.draw + dt * 1.9);
    this.aimW = damp(this.aimW, this.state === 'play' ? (this.held || this.recoil > 0 ? 1 : 0.75) : 0, 9, dt); const w = this.aimW;
    if (this.state === 'play') { this.aimPoint(a); b.set(p.x, 2.35 + p.y, p.z); a.sub(b).normalize(); this.aimDir.lerp(a, 1 - Math.exp(-14 * dt)).normalize(); } else this.aimDir.lerp(FWD, 0.05).normalize();
    const D = this.aimDir, yaw = clamp(Math.atan2(-D.x, -D.z), -1.1, 1.1), pit = Math.asin(clamp(D.y, -0.7, 0.7)), tw = lerp(0, -0.95, w); const bu = r.b.busto; bu.rotation.set(-0.16 * (1 - w) * clamp(p.v / 14) - 0.05, yaw * w + tw, 0, 'YXZ'); r.b.testa.rotation.set(pit * w + 0.05, -tw * 0.92 + yaw * 0.25 * w, 0, 'YXZ');
    // braccia: riferimento del busto, quindi si toglie la torsione
    const loc = (x, y, z, o) => o.set(x, y, z).applyAxisAngle(UP, -tw * 1), dr = this.held ? this.draw : this.recoil > 0 ? 0 : 0.12; const e = loc(0, Math.sin(pit) + 0.02, -1, V()), lu = V(lerp(-0.45, e.x, w), lerp(-0.85, e.y, w), lerp(-0.25, e.z, w)), ll = V(lerp(-0.25, e.x, w), lerp(-0.55, e.y, w), lerp(-0.8, e.z, w)); r.arm('L', lu.x, lu.y, lu.z, ll.x, ll.y, ll.z);
    const bk = loc(0.75, 0.05, lerp(-0.85, 0.75, dr), V()), fw = loc(lerp(-0.75, -0.95, dr), 0.12, lerp(-0.75, -0.55, dr), V()); r.arm('R', lerp(0.4, bk.x, w), lerp(-0.85, bk.y, w), lerp(-0.35, bk.z, w), lerp(-0.2, fw.x, w), lerp(-0.45, fw.y, w), lerp(-0.85, fw.z, w));
    h.g.updateMatrixWorld(true); const lh = r.b.maL.getWorldPosition(V()), rh = r.b.maR.getWorldPosition(V()); this.bowPos = lh.clone(); const B = r.bow; B.position.copy(lh).addScaledVector(D, 0.06); m4.lookAt(b.set(0, 0, 0), D, UP); q.setFromRotationMatrix(m4); a.set(0, 0, 1); const roll = new THREE.Quaternion().setFromAxisAngle(a, lerp(0.9, -0.18, w)); q.multiply(roll); B.quaternion.slerp(q, 0.6);
    const S = this.string.geometry.attributes.position; a.set(0, 0.72, 0.2).applyQuaternion(B.quaternion).add(B.position); S.setXYZ(0, a.x, a.y, a.z); b.set(0, -0.72, 0.2).applyQuaternion(B.quaternion).add(B.position); S.setXYZ(2, b.x, b.y, b.z); const nk = w > 0.5 && this.held ? rh : a.clone().add(b).multiplyScalar(0.5); S.setXYZ(1, nk.x, nk.y, nk.z); S.needsUpdate = true;
    this.nocked.visible = this.held && this.cool <= 0; if (this.nocked.visible) { b.copy(lh).sub(rh).normalize(); this.nocked.quaternion.setFromUnitVectors(FWD, b); this.nocked.position.copy(rh).addScaledVector(b, 0.42); }
    this.pBlob.put(b.set(p.x, 0.05, p.z + 0.1), ID, 2.1 * (1 - p.y * 0.2), 1, 3.6 * (1 - p.y * 0.2), [1 - p.y * 0.35, 0, 0]);
    // lanterna appesa alla sella
    const sp = b.set(0.44, 0.52, -0.5).applyMatrix4(h.seat.matrixWorld).clone(); sp.y -= 0.02; this.lampAt(sp.x, sp.y + 0.35, sp.z, 0.8, 1.5); this.lamps.push({ x: p.x + 0.3, y: 2.2 + p.y, z: p.z - 2.4, k: 0.95, c: WARM, d: 0 });
    if (this.inv > 0 && this.state === 'play') h.g.visible = Math.sin(this.t * 34) > -0.55; else h.g.visible = true;
  }
  lampAt(x, y, z, k, halo) { const P = V(x, y, z); this.pLamp.put(P, ID, 0.8, 0.8, 0.8, [6 * k, 3.2 * k, 1.1 * k]); this.pCage.put(P, ID, 0.8, 0.8, 0.8, W1); this.pHalo.put(P, ID, halo, halo, 1, WARM); }
  collide() { const p = this.p; for (const s of this.world.slots) for (const o of s.obst) if (Math.abs(p.z - 0.5 - o.z) < o.d + 0.75 && Math.abs(p.x - o.x) < o.w + 0.32 && p.y < o.h - 0.25 && !o.hit) { if (this.inv > 0) continue; o.hit = true; p.v *= 0.45; sfx.wood(); this.puff(o.x, 0.6, o.z, 0, 14, 2); this.hurt(o.low ? 'Salta i tronchi e le barriere con la barra spaziatrice.' : 'Schiva carri, barili e massi: non si saltano.'); } }
  kill(g) { g.hp = 0; g.fall = 0.001; sfx.hit(); this.kills++; this.combo++; const n = 8 + Math.min(this.combo, 6); this.burstCoins(g.x, 1.3, g.z, Math.min(n, 8), n / Math.min(n, 8)); this.puff(g.x, 1.3, g.z, 2, 8, 1.6); if (this.combo > 2) this.ui.pop(`${this.combo} di fila!`, V(g.x, 2.6, g.z)); }
  updGuards(dt) {
    const p = this.p; for (const g of this.guards) {
      if (!g.on) continue; const h = g.h, dz = p.z - g.z; if (dz < -9 || this.state === 'menu') { g.on = false; h.g.visible = h.bow.visible = h.pole.visible = false; continue; } g.t += dt; h.g.position.set(g.x, g.y, g.z);
      if (g.hp <= 0) { g.fall += dt; const k = smooth(0, 0.55, g.fall); h.g.rotation.x = k * 1.5; h.g.position.y = g.y + k * 0.12 - smooth(1.6, 2.6, g.fall) * 0.5; h.pole.rotation.z = k * 1.5; h.pole.position.y = 1.2 - k * 1.1; h.bow.visible = false; this.pBlob.put(b.set(g.x, 0.17, g.z - k * 0.8), ID, 1.2, 1, 1.2 + k, W1); continue; }
      this.pBlob.put(b.set(g.x, g.y + 0.045, g.z), ID, 1.2, 1, 1.2, W1); const near = dz < 52 && dz > 4 && this.state === 'play'; h.g.rotation.y = Math.PI + Math.atan2(p.x - g.x, dz) * 0.9;
      if (g.road) { const run = near && dz < 34; g.vx = damp(g.vx || 0, run ? clamp(p.x - g.x, -1, 1) * 1.5 : 0, 4, dt); g.x = clamp(g.x + g.vx * dt, -4, 4); if (Math.abs(g.vx) > 0.3) h.run(g.t * 9); else h.stand(g.t); h.arm('R', 0.4, -0.75, -0.55, 0, -0.1, -1); h.arm('L', -0.1, -0.7, -0.6, 0.55, 0.1, -0.9); h.pole.position.set(g.x - 0.12, 1.35, g.z + 0.42); h.pole.rotation.set(0.75, 0, 0.25); if (dz < 1.6 && dz > -0.9 && Math.abs(p.x - g.x) < 0.95 && p.y < 1.1) { this.hurt('Le guardie con l’alabarda bloccano la strada: colpiscile da lontano o aggirale.'); this.kill(g); } }
      else { h.stand(g.t); g.cd -= dt * (near ? 1 : 0); if (g.cd < 0.75 && near) g.wind = Math.min(1, g.wind + dt * 1.5); this.bowman(h, g.wind); if (g.wind > 0.3) this.pHalo.put(b.set(g.x, 1.55, g.z + 0.75), ID, 1.7 * g.wind, 1, 1, [1, 0.16, 0.05]); if (g.cd <= 0) { this.enemyShot(g.x, 1.5, g.z + 0.6); g.cd = 2.6 - (this.zone || 0) * 0.35; g.wind = 0; } }
      const s = g.x > 0 ? 1 : -1; if (!g.road) this.lampAt(g.x + s * 0.55, 0.32 + g.y, g.z + 0.1, 0.7, 2.2);
    }
  }
  bowman(h, w) { h.b.busto.rotation.y = -0.9 * w; h.b.testa.rotation.y = 0.8 * w; const l = V(0, 0.02, -1).applyAxisAngle(UP, 0.9 * w); h.arm('L', lerp(-0.4, l.x, w), lerp(-0.8, l.y, w), lerp(-0.3, l.z, w), lerp(-0.2, l.x, w), lerp(-0.6, l.y, w), lerp(-0.6, l.z, w)); const k = V(0.8, 0.05, 0.6).applyAxisAngle(UP, 0.9 * w), f = V(-0.95, 0.1, -0.6).applyAxisAngle(UP, 0.9 * w); h.arm('R', lerp(0.4, k.x, w), lerp(-0.85, k.y, w), lerp(0, k.z, w), lerp(0.2, f.x, w), lerp(-0.7, f.y, w), lerp(-0.5, f.z, w)); h.g.updateMatrixWorld(true); h.b.maL.getWorldPosition(h.bow.position); h.g.getWorldQuaternion(h.bow.quaternion); h.bow.rotateX(-(1 - w) * 0.9); }
  updFolk(dt) {
    const p = this.p; for (const f of this.folk) {
      if (!f.on) continue; const h = f.h, dz = p.z - f.z; if (dz < -10 || this.state === 'menu') { f.on = false; h.g.visible = false; continue; } f.t += dt; h.stand(f.t); h.g.position.set(f.x, f.y + (f.given ? Math.abs(Math.sin(f.t * 7)) * 0.16 : 0), f.z); h.g.rotation.y = Math.PI + Math.atan2(p.x - f.x, Math.max(dz, 0.5)); const k = Math.sin(f.t * 6) * 0.25; h.arm('R', 0.45 + k, 0.85, -0.2, k, 1, -0.2); if (f.given) h.arm('L', -0.45 - k, 0.85, -0.2, -k, 1, -0.2); else h.arm('L', -0.15, -0.8, -0.35, 0.2, 0.05, -1); this.pBlob.put(b.set(f.x, f.y + 0.045, f.z), ID, 1.3, 1, 1.3, W1); if (!f.lead) continue;
      this.lampAt(f.x + f.s * 0.6, 0.35 + f.y, f.z + 0.2, 0.9, 2.6); this.lamps.push({ x: f.x, y: 2, z: f.z + 2.6, k: 0.35, c: GOLD });
      if (!f.given) { const x = f.s * 2.6; this.pPool.put(b.set(x, 0.05, f.z), ID, 6.4, 1, 8, [3, 2.1, 0.5]); this.pCone.put(b.set(x, 5, f.z), ID, 1.5, 5, 1.5, [1.3, 0.95, 0.3]); if (Math.abs(dz) < 2.6 && Math.abs(p.x - x) < 1.75) this.give(f); }
    }
  }
  give(f) { f.given = true; const n = Math.min(this.gold, 60); if (n < 1) { this.ui.pop('La borsa è vuota', V(f.x, 2.4, f.z)); return; } for (const g of this.folk) if (g.on && Math.abs(g.z - f.z) < 3) g.given = true; this.gold -= n; this.given += n; sfx.give(); if (n >= 25 && this.hp < HEARTS) { this.hp++; this.ui.pop('Una vita in più', V(f.x, 3.2, f.z)); } this.ui.pop(`${n} monete ai poveri`, V(f.x, 2.5, f.z)); this.puff(f.x, 1.6, f.z, 2, 16, 1.5); this.ui.hud(this); }
  updCart(k, dt) {
    const p = this.p, dz = p.z - k.z; k.t += dt; if (dz < -14 || this.state === 'menu') { k.on = false; k.g.visible = k.rear.bow.visible = false; return; }
    if (k.hp > 0) { if (k.boss) { const want = 17 + Math.sin(k.t * 0.5) * 5; k.v = damp(k.v, clamp(p.v + (want - dz) * 0.9, 4, 34), 3, dt); k.tx = Math.sin(k.t * 0.8) * 2.5; } else { k.v = 9.5; k.tx = Math.sin(k.t * 0.45 + 1) * 2.1; } } else { k.broke += dt; k.v = damp(k.v, 0, 1.6, dt); k.g.rotation.z = smooth(0, 0.5, k.broke) * 0.22; }
    const ox = k.x; k.x = damp(k.x, k.tx, 1.4, dt); k.z -= k.v * dt; k.g.position.set(k.x, 0, k.z); k.g.rotation.y = clamp(-(k.x - ox) / Math.max(dt, 1e-3) * 0.05, -0.2, 0.2); k.wheels.forEach((w) => (w.rotation.x -= (k.v * dt) / 0.55)); k.horses.forEach((h) => { h.update(dt, k.v); this.pBlob.put(b.set(k.x + h.g.position.x, 0.05, k.z - 3.1), ID, 2, 1, 3.4, W1); }); k.driver.ride(0); k.driver.arm('L', -0.2, -0.7, -0.6, 0.2, -0.1, -1); k.driver.arm('R', 0.2, -0.7, -0.6, -0.2, -0.1, -1); this.pBlob.put(b.set(k.x, 0.05, k.z + 0.1), ID, 3, 1, 4.6, W1);
    this.lampAt(k.x + 0.62, 2.85, k.z - 0.95, 1, 3); this.lampAt(k.x - 0.62, 2.4, k.z + 1.35, 1, 3); this.lamps.push({ x: k.x, y: 2.9, z: k.z + 2.2, k: 1, c: WARM });
    k.rear.stand(k.t); if (k.hp > 0) { if (dz < 48 && dz > 3 && this.state === 'play') k.cd -= dt; k.wind = k.cd < 0.8 ? Math.min(1, k.wind + dt * 1.5) : 0; this.bowman(k.rear, k.wind); if (k.wind > 0.3) this.pHalo.put(b.set(k.x, 2.6, k.z + 2.3), ID, 1.9 * k.wind, 1, 1, [1, 0.16, 0.05]);
      if (k.cd <= 0) { const rage = k.hp < k.max / 2; if (k.boss) { k.n = (k.n || 0) + 1; if (k.n % 3 === 0) { for (let i = 0; i < (rage ? 2 : 1); i++) this.barrels.push({ x: k.x + (i ? (k.x > 0 ? -2.6 : 2.6) : 0), y: 1.6, z: k.z + 2.6, vy: 2, r: 0 }); } else for (const s of rage ? [-2.4, 0, 2.4] : [0]) this.enemyShot(k.x, 2.6, k.z + 2, s, 15); k.cd = rage ? 1.35 : 1.9; } else { this.enemyShot(k.x, 2.6, k.z + 2); k.cd = 2.5; } }
      if (Math.abs(dz + 0.3) < 2.6 && Math.abs(p.x - k.x) < 1.35 && this.state === 'play' && this.inv <= 0) { p.v = Math.min(p.v, k.v * 0.7); this.hurt('Resta dietro ai carri e colpiscili con le frecce, senza tamponarli.'); } }
    else { k.rear.g.visible = k.broke < 0.1 || k.broke > 99; k.rear.bow.visible = false; }
  }
  hitCart(k, n) { k.hp -= n; sfx.wood(); this.burstCoins(k.x, 1.8, k.z + 1, 3, 2); this.puff(k.x, 1.7, k.z + 1.4, 0, 5, 1.5); if (k.hp <= 0) { k.hp = 0; k.broke = 0.0001; sfx.crash(); this.shake = 0.6; this.burstCoins(k.x, 1.9, k.z + 0.6, k.boss ? 70 : 26, k.boss ? 3 : 2); this.puff(k.x, 1.4, k.z, 0, 40, 3); this.puff(k.x, 1.6, k.z, 2, 26, 2.4); this.ui.pop(k.boss ? 'Lo Sceriffo è sconfitto!' : 'Tasse recuperate!', V(k.x, 3.4, k.z)); if (k.boss) { this.win = 0.01; sfx.give(); this.arrows = this.arrows.filter((x) => x.mine); this.barrels.length = 0; } } }
  updArrows(dt) {
    const p = this.p, T = this.targets(); this.arrows = this.arrows.filter((s) => {
      if (s.stuck) { s.life -= dt; q.copy(s.q); this.pArrow.put(s.p, q, 1, 1, 1, W1); return s.life > 0; }
      const o = s.p.clone(); s.v.y -= (s.mine ? 9 : 3) * dt; s.p.addScaledVector(s.v, dt); s.life -= dt; q.setFromUnitVectors(FWD, a.copy(s.v).normalize()); const k = s.mine ? 1 : 1.3; this.pArrow.put(s.p, q, k, k, k, W1); this.pTrail.put(s.p, q, 0.025, 0.025, s.mine ? 2.6 : 1.8, s.mine ? [0.7, 0.8, 1] : [1.6, 0.25, 0.08]); if (!s.mine) this.pHalo.put(s.p, ID, 1.1, 1, 1, [1, 0.2, 0.06]);
      const seg = b.copy(s.p).sub(o), len2 = seg.lengthSq(); const near = (P, r) => { const t = clamp(a.copy(P).sub(o).dot(seg) / len2); return a.copy(o).addScaledVector(seg, t).distanceTo(P) < r; };
      if (s.mine) { for (const t of T) if (t.e.hp > 0 && near(t.p, t.r)) { if (t.e.g) this.hitCart(t.e, s.dmg); else this.kill(t.e); return false; } }
      else if (this.state === 'play' && near(V(p.x, 1.65 + p.y, p.z), 0.72)) { this.hurt('Quando la freccia nemica si accende di rosso, spostati di lato.'); return false; } else if (s.p.z > p.z + 6) return false;
      if (s.p.y < 0.08) { s.p.y = 0.12; s.stuck = true; s.q = q.clone(); s.life = 1.4; this.puff(s.p.x, 0.1, s.p.z, 1, 4); } return s.life > 0;
    });
  }
  updCoins(dt) {
    const p = this.p; let got = 0; this.coins = this.coins.filter((k) => { k.t += dt; const m = k.t > 0.45; if (m && this.state !== 'over') { a.set(p.x, 1.5 + p.y, p.z - 0.3).sub(k.p); const d = a.length(); if (d < 0.9) { got += k.val; return false; } const s = 14 + k.t * 22; k.v.lerp(a.multiplyScalar(s / d).add(b.set(0, 0, -p.v)), 1 - Math.exp(-7 * dt)); } else k.v.y -= 15 * dt; k.p.addScaledVector(k.v, dt); if (k.p.y < 0.15) { k.p.y = 0.15; k.v.y = Math.abs(k.v.y) * 0.5; } q.setFromAxisAngle(UP, k.s + k.t * 9); this.pCoin.put(k.p, q, 1, 1, 1, W1); return k.t < 6; });
    if (got) { this.gold += got; this.goldF = (this.goldF || 0); sfx.coin(); this.gold = Math.round(this.gold); this.ui.hud(this); }
  }
  updBarrels(dt) { const p = this.p; this.barrels = this.barrels.filter((k) => { k.vy -= 14 * dt; k.y += k.vy * dt; if (k.y < 0.42) { k.y = 0.42; k.vy *= -0.35; } k.z -= 3 * dt; k.r -= dt * 6; q.setFromEuler(new THREE.Euler(k.r, 0, Math.PI / 2, 'XYZ')); this.pBarrel.put(b.set(k.x, k.y, k.z), q, 1, 1.1, 1, W1); this.pBlob.put(b.set(k.x, 0.05, k.z), ID, 1.7, 1, 1.5, W1); if (Math.abs(p.z - k.z - 0.5) < 1 && Math.abs(p.x - k.x) < 0.95 && p.y < 0.65) { this.hurt('Salta i barili che lo Sceriffo lascia cadere.'); sfx.wood(); return false; } return k.z < p.z + 8; }); }
  updDust(dt) { const P = this.dust.geometry.attributes.position, I = this.dust.geometry.attributes.info; this.dp.forEach((d, i) => { if (d.l > 0) { d.l -= dt * (d.k ? 1.9 : 1.2); d.vy -= (d.k ? 10 : -0.4) * dt; d.x += d.vx * dt; d.y = Math.max(0.03, d.y + d.vy * dt); d.z += d.vz * dt; } P.setXYZ(i, d.x, d.y, d.z); I.setXY(i, Math.max(0, d.l), d.k); }); P.needsUpdate = I.needsUpdate = true; const f = this.flies.material.uniforms; f.uZ.value = this.p.z; f.uK.value = damp(f.uK.value, this.world.constructor && zoneAt(-this.p.z) === 0 ? 1 : 0.12, 1, dt); }
  // Tecnica 9: camera in leggero ritardo, campo visivo legato alla velocità
  camera(dt, cam, o) {
    const p = this.p, narrow = cam.aspect < 0.9, v = clamp((p.v - 9) / 13), live = o.camera; let fov;
    if (this.state === 'menu') { const s = Math.sin(this.t * 0.16); a.set(p.x + (narrow ? 2.6 : 3.4) + s * 0.6, 1.75 + s * 0.25, p.z + (narrow ? 5.2 : 3.9)); b.set(p.x - (narrow ? 0.2 : 4.3), narrow ? 0.55 : 2.0, p.z - 2.6); this.camP.copy(a); this.camL.copy(b); fov = narrow ? 66 : 50; }
    else { const cin = this.win ? smooth(1, 4, this.win) : 0; a.set(p.x * 0.78 + 0.95 + cin * 2.4, 3.15 + p.y * 0.35 - cin * 0.8, p.z + (narrow ? 6.6 : 5.5) + (live ? v * 0.7 : 0)); b.set(p.x * 0.82, 1.95 + p.y * 0.2, p.z - 12); const k = live ? 9 : 60; this.camP.x = damp(this.camP.x, a.x, k * 0.6, dt); this.camP.y = damp(this.camP.y, a.y, k * 0.6, dt); this.camP.z = live ? damp(this.camP.z - p.v * dt, a.z, 4, dt) : a.z; this.camL.x = damp(this.camL.x, b.x, k * 0.8, dt); this.camL.y = damp(this.camL.y, b.y, k, dt); this.camL.z = b.z; fov = (narrow ? 72 : 58) + (live ? v * 11 : 0); }
    cam.position.copy(this.camP); if (live && o.vibrazione && this.state !== 'menu') { const s = this.shake * 0.13 + v * 0.011, t = this.t; cam.position.x += Math.sin(t * 47) * s; cam.position.y += Math.sin(t * 39 + 1) * s; } cam.lookAt(this.camL); if (live) cam.rotateZ(-p.vx * 0.0035); cam.fov = damp(cam.fov, fov, 5, dt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
