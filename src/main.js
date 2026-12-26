import * as THREE from 'three';
import { buildTextures } from './textures.js';
import { buildMaterials, U } from './materials.js';
import { buildCharacters } from './characters.js';
import { World, ZONE } from './world.js';
import { Render, LEVELS } from './render.js';
import { Game, HEARTS } from './game.js';
import * as audio from './audio.js';

const $ = (i) => document.getElementById(i), QS = new URLSearchParams(location.search), coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem('robin-' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('robin-' + k, JSON.stringify(v)); } catch { /* senza memoria si gioca lo stesso */ } } };
const HEART = '<path d="M12 21C4 14.6 2 11 2 7.6 2 4.6 4.4 2.6 7 2.6c2 0 3.8 1 5 3 1.2-2 3-3 5-3 2.6 0 5 2 5 5C22 11 20 14.6 12 21z"/>';
const NAMES = ['Foresta di Sherwood', 'Villaggio di Locksley', 'Nottingham', 'Lo Sceriffo'], HINTS = [coarse ? 'Trascina a sinistra per guidare, tocca a destra per tirare.' : 'Mira col mouse, tieni premuto per tendere l’arco.', 'Fermati nella luce dorata: i poveri ti aspettano.', 'Raggiungi i carri delle tasse e spezza il forziere.', 'Colpisci la sua carrozza e salta i barili!'];

const ui = {
  hud(g) { $('hearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < g.hp ? '' : 'o'}">${HEART}</svg>`).join(''); $('gold').textContent = Math.round(g.gold); $('given').textContent = Math.round(g.given); },
  zone(z) { $('zone').textContent = NAMES[z]; const h = $('hint'); h.replaceChildren(Object.assign(document.createElement('b'), { textContent: NAMES[z] }), HINTS[z]); h.hidden = false; clearTimeout(this.ht); this.ht = setTimeout(() => (h.hidden = true), 3600); },
  pop(t, p) { const v = p.project(cam); if (v.z > 1) return; const d = document.createElement('div'); d.textContent = t; d.style.left = Math.min(innerWidth - 110, Math.max(110, (v.x * 0.5 + 0.5) * innerWidth)) + 'px'; d.style.top = Math.max(90, (0.5 - v.y * 0.5) * innerHeight) + 'px'; $('pops').append(d); setTimeout(() => d.remove(), 1400); },
  aim(g) { const c = $('cross'); c.classList.toggle('on', !!g.lock); let x = g.ptr.x, y = g.ptr.y; if (g.ptr.auto || g.ptr.touch) { if (g.lock) { const v = g.lock.p.clone().project(cam); x = v.x; y = v.y; } c.style.opacity = g.lock ? 1 : 0; } else c.style.opacity = 1; c.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(0.5 - y * 0.5) * innerHeight}px) scale(${1.25 - g.draw * 0.55})`; },
  tick(g) { $('prog').style.width = Math.min(100, (-g.p.z / ZONE[3]) * 100) + '%'; const b = g.carts[1]; $('boss').hidden = !b.on || b.hp <= 0; if (b.on) $('bosshp').style.width = (b.hp / b.max) * 100 + '%'; },
  over(g) { end('Catturato!', g.why, `Hai donato ${Math.round(g.given)} monete. Riparti dall’ultimo borgo raggiunto.`, 'Riprova', () => { game.retry(); go(); }); },
  won(g) { const n = Math.round(g.given + g.gold); const best = Math.max(n, store.get('best') || 0); store.set('best', best); const r = n >= 1100 ? 'Leggenda di Sherwood' : n >= 700 ? 'Principe dei ladri' : n >= 350 ? 'Amico dei poveri' : 'Fuorilegge'; end(r, 'Lo Sceriffo è in fuga e Nottingham si sveglia libera.', `${n} monete tornate al popolo, ${g.kills} guardie battute. Record: ${best}.`, 'Gioca ancora', () => { game.begin(); go(); }); },
};
let endFn; function end(t, p, s, b, f) { $('et').textContent = t; $('ep').textContent = p; $('es').textContent = s; $('again').textContent = b; endFn = f; show('end'); }
function show(id) { for (const k of ['menu', 'end', 'pause']) $(k).hidden = k !== id; const p = !id; $('hud').hidden = $('cross').hidden = !p; $('bpause').hidden = !p; $('touch').hidden = !(p && coarse); document.body.classList.toggle('playing', p); if (!p) { $('hint').hidden = true; } }
let paused = false; function go() { paused = false; dawn = 0; R.dawn(0); show(null); document.activeElement?.blur(); audio.start(); audio.suspend(false); }
function pause(v) { if (!game || (v && game.state !== 'play')) return; paused = v; audio.suspend(v); show(v ? 'pause' : null); }
function home() { paused = false; dawn = 0; R.dawn(0); audio.suspend(false); game.reset(0, true); best(); show('menu'); }
function best() { const b = store.get('best'); $('best').textContent = b ? `Il tuo record: ${b} monete al popolo` : ''; }

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600); let R, game, world, dawn = 0, auto = true, last = 0;
const tick = () => new Promise((r) => setTimeout(r, 0));

async function boot() {
  let n = 0; const T = await buildTextures(() => { $('play').textContent = `Preparo la foresta… ${Math.min(95, Math.round((++n / 13) * 95))}%`; return tick(); });
  U.uNoise.value = T.rumore; const mats = buildMaterials(T); buildCharacters(mats); await tick();
  R = new Render($('c'), scene, cam, T); world = new World(scene, mats); game = new Game(scene, mats, world, ui); game.cam = cam; for (const l of [game.pBarrel, game.pCoin]) l.m.castShadow = true;
  if (coarse) $('keys').innerHTML = [['A sinistra', 'trascina per guidare, su e giù per il passo'], ['A destra', 'tocca, tieni e rilascia per tirare'], ['Salta', 'il pulsante tondo']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  if (calm) R.on.vibrazione = R.on.sfocatura = false;
  if (coarse) R.setLevel('medio'); const s = store.get('livello'); if (LEVELS[s]) { R.setLevel(s); auto = false; } if (LEVELS[QS.get('q')]) { R.setLevel(QS.get('q')); auto = false; }
  addEventListener('resize', () => R.resize()); input(); panel(); best(); $('play').disabled = false; $('play').textContent = 'Monta a cavallo'; window.__robin = { game, R, cam, U, world, scene, THREE, measure, frame, step };
  if (!QS.has('fermo')) requestAnimationFrame(loop);
}
function step(dt) { U.uTime.value += dt; game.update(dt, cam, R.on); if (game.win) { dawn = Math.min(1, dawn + dt / 5); R.dawn(dawn); } R.fu.uHit.value = game.hitFx || 0; }
function frame() { world.group.visible = R.on.instancing; R.frame(game.lamps, game.p.x, game.p.z, game.state === 'play' ? game.p.v : 0); }
const st = { n: 0, t: 0, fps: 0, bad: 0, warm: 0 };
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (document.hidden) return; const dt = Math.min(raw, 0.05);
  if (!paused) step(dt); frame();
  if (raw < 0.5) { st.n++; st.t += raw; } if (st.t > 1) { st.fps = st.n / st.t; st.n = st.t = 0; st.warm++; tuneQ(); if (!$('panel').hidden) stats(); }
}
// Scelta automatica: misura i primi secondi, poi scende se il gioco non è fluido.
function tuneQ() { if (!auto || st.warm < 2) return; const min = coarse ? 28 : 45; if (st.fps < min) { if (++st.bad >= 2) { st.bad = 0; st.warm = 0; const n = { alto: 'medio', medio: 'basso' }[R.level]; if (n) R.setLevel(n); else if (R.r.getPixelRatio() > 0.45) { R.r.setPixelRatio(R.r.getPixelRatio() * 0.8); R.resize(); } const s = $('qlev'); if (s && n) s.value = n; } } else st.bad = 0; }

function input() {
  const g = game, I = g.in, K = {}, keys = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }; const calc = () => { I.x = (K.r ? 1 : 0) - (K.l ? 1 : 0); I.y = (K.u ? 1 : 0) - (K.d ? 1 : 0); };
  const down = () => { if (g.state === 'play' && !paused && !g.held) { g.held = true; g.draw = 0; } }, up = () => { if (g.held) { g.held = false; g.shoot(g.draw); g.draw = 0; } };
  addEventListener('keydown', (e) => { if (/INPUT|SELECT/.test(e.target.tagName)) return; if (e.code === 'Escape') { if (!$('panel').hidden) $('panel').hidden = true; else pause(!paused); return; } if (e.code === 'KeyM') return mute(); if (e.code === 'KeyP') return togglePanel(); if (g.state !== 'play' || paused) return; const k = keys[e.code]; if (k) { K[k] = 1; I.tx = null; calc(); e.preventDefault(); } if (e.code === 'Space') { if (!e.repeat) g.jump(); e.preventDefault(); } if (e.code === 'KeyF' || e.code === 'Enter') { if (!e.repeat) { g.ptr.auto = true; down(); } e.preventDefault(); } });
  addEventListener('keyup', (e) => { const k = keys[e.code]; if (k) { K[k] = 0; calc(); } if (e.code === 'KeyF' || e.code === 'Enter') up(); });
  const c = $('c'), at = (e) => { g.ptr.x = (e.clientX / innerWidth) * 2 - 1; g.ptr.y = 1 - (e.clientY / innerHeight) * 2; g.ptr.auto = false; }; let steer = null, sx = 0, px = 0, sy = 0, shot = null;
  c.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { if (e.button) return; g.ptr.touch = false; at(e); down(); return; } g.ptr.touch = true; if (e.clientX < innerWidth * 0.45 && steer === null) { steer = e.pointerId; sx = e.clientX; sy = e.clientY; px = g.p.x; } else { shot = e.pointerId; at(e); down(); } });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { g.ptr.touch = false; at(e); } else if (e.pointerId === steer) { I.tx = Math.max(-4.3, Math.min(4.3, px + (e.clientX - sx) / (innerWidth * 0.045))); const dy = e.clientY - sy; I.y = dy < -70 ? 1 : dy > 70 ? -1 : 0; } else if (e.pointerId === shot) at(e); });
  const rel = (e) => { if (e.pointerId === steer) { steer = null; I.y = 0; } else if (e.pointerType === 'mouse' || e.pointerId === shot) { shot = null; up(); } }; addEventListener('pointerup', rel); addEventListener('pointercancel', rel); c.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', () => { for (const k in K) K[k] = 0; calc(); g.held = false; pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
  $('play').onclick = () => { g.begin(); go(); }; $('again').onclick = () => endFn(); $('home').onclick = $('quit').onclick = home; $('resume').onclick = () => pause(false); $('bpause').onclick = () => pause(true); $('bmute').onclick = mute; $('bpanel').onclick = togglePanel; $('tj').addEventListener('pointerdown', (e) => { e.preventDefault(); g.jump(); });
}
function mute() { $('bmute').textContent = audio.mute() ? 'Audio spento' : 'Audio'; }
function togglePanel() { $('panel').hidden = !$('panel').hidden; if (!$('panel').hidden) stats(); }

// Tecnica 1: pannello di prova
const FX = { instancing: 'Città e foresta (instancing)', pbr: 'Texture PBR', riflessi: 'Strada bagnata e riflessi', bloom: 'Luci e bloom', volumetria: 'Fasci di luce e nebbia', grading: 'Color grading', ombre: 'Ombre e contatto', occlusione: 'Occlusione negli angoli', camera: 'Camera in movimento', vibrazione: 'Vibrazione', sfocatura: 'Sfocatura laterale' };
const SL = { uExp: ['Esposizione', 0.4, 2.5], uCon: ['Contrasto', 0, 1], uTeal: ['Ombre blu petrolio', 0, 1.5], uOra: ['Luci arancio', 0, 1.5], uVig: ['Vignettatura', 0, 1], uGrain: ['Grana', 0, 0.15] };
function panel() {
  $('panel').innerHTML = `<h3>Qualità</h3><label>Livello<select id="qlev">${Object.keys(LEVELS).map((k) => `<option ${k === R.level ? 'selected' : ''}>${k}</option>`).join('')}</select></label><h3>Numeri</h3><table id="nums"></table><h3>Effetti</h3>${Object.entries(FX).map(([k, v]) => `<label>${v}<input type="checkbox" id="fx-${k}" ${R.on[k] ? 'checked' : ''}></label>`).join('')}<h3>Aspetto da film</h3>${Object.entries(SL).map(([k, [n, a, b]]) => `<label>${n}<input type="range" id="gr-${k}" min="${a}" max="${b}" step=".005" value="${R.fu[k].value}"></label>`).join('')}<label>Forza bloom<input type="range" id="gr-bloom" min="0" max="1.2" step=".01" value="${R.bloom.strength}"></label><button id="meas">Misura il costo di ogni effetto</button><table id="cost"></table>`;
  for (const k in FX) $('fx-' + k).onchange = (e) => (R.on[k] = e.target.checked); for (const k in SL) $('gr-' + k).oninput = (e) => (R.fu[k].value = +e.target.value); $('gr-bloom').oninput = (e) => (R.bloom.strength = +e.target.value);
  $('qlev').onchange = (e) => { auto = false; R.setLevel(e.target.value); store.set('livello', e.target.value); }; $('meas').onclick = () => { const m = measure(); $('cost').innerHTML = `<tr><td>Fotogramma completo</td><td>${m.all.toFixed(1)} ms</td></tr>` + m.list.map(([k, v]) => `<tr><td>${FX[k]}</td><td>${v.toFixed(1)} ms</td></tr>`).join(''); };
}
function stats() { const i = R.r.info; $('nums').innerHTML = [['Fotogrammi al secondo', st.fps.toFixed(0)], ['Draw call', i.render.calls], ['Triangoli', i.render.triangles.toLocaleString('it')], ['Geometrie in memoria', i.memory.geometries], ['Texture in memoria', i.memory.textures], ['Libreria', 'Three.js r' + THREE.REVISION]].map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join(''); }
function measure(N = 8) {
  const gl = R.r.getContext(), px = new Uint8Array(4), run = () => { frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const l = []; for (let i = 0; i < N; i++) { const t = performance.now(); frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - t); } return l.sort((a, b) => a - b)[N >> 1]; };
  const all = run(), list = ['instancing', 'pbr', 'riflessi', 'bloom', 'volumetria', 'grading', 'ombre', 'occlusione', 'sfocatura'].map((k) => { const o = R.on[k]; R.on[k] = false; const v = all - run(); R.on[k] = o; return [k, Math.max(0, v)]; }).sort((a, b) => b[1] - a[1]); return { all, list };
}
boot().catch((e) => { console.error(e); $('play').textContent = 'Il browser non riesce ad avviare la grafica 3D'; });
