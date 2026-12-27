import * as THREE from 'three';
import { buildTextures } from './textures.js';
import { buildMaterials, U } from './materials.js';
import { buildCharacters } from './characters.js';
import { World } from './world.js';
import { Render, LEVELS as QUAL } from './render.js';
import { LEVELS } from './levels.js';
import { Game, HEARTS } from './game.js';
import * as audio from './audio.js';

const $ = (i) => document.getElementById(i), QS = new URLSearchParams(location.search), coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem('robin-' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('robin-' + k, JSON.stringify(v)); } catch { /* senza memoria si gioca lo stesso */ } } };
const HEART = '<path d="M12 21C4 14.6 2 11 2 7.6 2 4.6 4.4 2.6 7 2.6c2 0 3.8 1 5 3 1.2-2 3-3 5-3 2.6 0 5 2 5 5C22 11 20 14.6 12 21z"/>';
const ARROW = (on) => `<svg viewBox="0 0 24 48" class="fr ${on ? 'on' : ''}" aria-hidden="true"><path d="M12 1l6 11h-4.4v20.500l5.400 5v9L12 40.500 5 46.500v-9l5.400-5V12H6z"/></svg>`; // freccia d'oro
const PICS = import.meta.glob('./assets/livelli/*.webp', { eager: true, query: '?url', import: 'default' });
const prog = { get all() { return store.get('progressi') || {}; }, get open() { const a = this.all; let n = 0; while (n < LEVELS.length - 1 && a[n]) n++; return n; }, get arrows() { return Object.values(this.all).reduce((s, l) => s + l.s.filter(Boolean).length, 0); }, get coins() { return Object.values(this.all).reduce((s, l) => s + l.m, 0); },
  save(n, s, m) { const a = this.all, o = a[n] || { s: [0, 0, 0], m: 0 }; a[n] = { s: o.s.map((v, i) => +(v || s[i])), m: Math.max(o.m, m) }; store.set('progressi', a); } };

const ui = {
  level(g) { const lv = g.P.lv; R.setMood(lv.mood); R.pits = g.P.pits; R.ground.userData.un.uTown.value = lv.zone ? 1 : 0; audio.theme(g.n, lv.horse); clearTimeout(this.ht); $('zone').textContent = `${g.n + 1}. ${lv.name}`; $('goal').textContent = ` / ${Math.ceil(g.total * 0.75)}`; if (g.state === 'play') this.say(lv.name, lv.hint, 4200); },
  say(t, s, ms = 3000) { const h = $('hint'); h.replaceChildren(Object.assign(document.createElement('b'), { textContent: t }), s); h.hidden = false; clearTimeout(this.ht); this.ht = setTimeout(() => (h.hidden = true), ms); },
  boss() { this.say('Lo Sceriffo!', 'Colpisci la carrozza, salta i barili, schiva le frecce.', 3000); },
  hud(g) { $('hearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < g.hp ? '' : 'o'}">${HEART}</svg>`).join('') + (g.shield ? '<svg viewBox="0 0 24 24" class="s"><path d="M3 3h18c0 9-2 15-9 19C5 18 3 12 3 3z"/></svg>' : ''); $('gold').textContent = g.gold; $('gold').parentNode.classList.toggle('ok', g.gold >= Math.ceil(g.total * 0.75)); },
  pop(t, p) { const v = p.project(cam); if (v.z > 1 || g_menu()) return; const d = document.createElement('div'); d.textContent = t; d.style.left = Math.min(innerWidth - 130, Math.max(130, (v.x * 0.5 + 0.5) * innerWidth)) + 'px'; d.style.top = Math.max(120, (0.5 - v.y * 0.5) * innerHeight) + 'px'; $('pops').append(d); setTimeout(() => d.remove(), 1400); },
  aim(g) { const c = $('cross'); c.classList.toggle('on', !!g.lock); let x = g.ptr.x, y = g.ptr.y; if (g.ptr.auto || g.ptr.touch) { if (g.lock) { const v = g.lock.p.clone().project(cam); x = v.x; y = v.y; } c.style.opacity = g.lock ? 1 : 0; } else c.style.opacity = 1; c.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(0.5 - y * 0.5) * innerHeight}px) scale(${1.25 - g.draw * 0.55})`; },
  tick(g) { $('prog').style.width = Math.min(100, (g.d / g.P.lv.len) * 100) + '%'; const b = g.carts[1]; $('boss').hidden = !b.on || b.hp <= 0; if (b.on) $('bosshp').style.width = (b.hp / b.max) * 100 + '%'; },
  finish() { $('cross').hidden = $('hint').hidden = true; this.say('Traguardo!', '', 2200); },
  over(g) { $('marks').innerHTML = ''; end('Catturato!', g.why, 'Riprova', () => play(g.n)); $('redo').hidden = true; },
  won(g) {
    prog.save(g.n, g.stars, g.gold); const lastL = g.n === LEVELS.length - 1, rows = [lastL ? 'Sceriffo sconfitto' : 'Traguardo raggiunto', `${g.gold} monete su ${Math.ceil(g.total * 0.75)} richieste`, g.clean ? 'Nessun cuore perso' : 'Senza perdere cuori'];
    $('marks').innerHTML = rows.map((t, i) => `<li class="${g.stars[i] ? 'on' : ''}">${ARROW(g.stars[i])}<span>${t}</span></li>`).join(''); $('redo').hidden = false;
    end(lastL ? 'Nottingham è libera' : g.stars.every(Boolean) ? 'Colpo perfetto' : 'Livello superato', lastL ? `Hai restituito al popolo ${prog.coins} monete e vinto ${prog.arrows} frecce d’oro su ${LEVELS.length * 3}.` : `Prossimo: ${LEVELS[g.n + 1].name}, ${LEVELS[g.n + 1].where}.`, lastL ? 'Vedi tutti i livelli' : 'Livello successivo', () => (lastL ? levels() : play(g.n + 1)));
  },
};
const g_menu = () => game.state === 'menu';
let endFn; function end(t, p, b, f) { $('pops').innerHTML = ''; $('et').textContent = t; $('ep').textContent = p; $('again').textContent = b; endFn = f; show('end'); $('again').focus({ preventScroll: true }); }
function show(id) { for (const k of ['menu', 'levels', 'end', 'pause']) $(k).hidden = k !== id; const p = !id; $('hud').hidden = $('cross').hidden = !p; $('bpause').hidden = !p; document.body.classList.toggle('playing', p); if (!p) $('hint').hidden = true; }
let paused = false;
function play(n) { paused = false; game.held = false; game.in.duck = false; show(null); document.activeElement?.blur(); audio.start(); audio.suspend(false); game.start(n, false); store.set('ultimo', n); }
function pause(v) { if (!game || (v && game.state !== 'play') || paused === v) return; paused = v; audio.suspend(v); $('pz').textContent = `${game.P.lv.name}, ${game.P.lv.where}`; show(v ? 'pause' : null); }
function demo(n) { paused = false; audio.suspend(false); if (game.state !== 'menu' || game.n !== n) game.start(n, true); }
function home() { demo(prog.open); $('play').textContent = Object.keys(prog.all).length ? `Livello ${prog.open + 1}: ${LEVELS[prog.open].name}` : 'Corri!'; $('choose').hidden = false; show('menu'); }
function levels() {
  demo(game.n ?? prog.open); const a = prog.all, open = prog.open; $('best').innerHTML = `${ARROW(true)} ${prog.arrows} su ${LEVELS.length * 3} frecce d’oro, ${prog.coins} monete al popolo`;
  $('grid').innerHTML = LEVELS.map((l, i) => { const lock = i > open, o = a[i], pic = PICS[`./assets/livelli/${i + 1}.webp`]; return `<li><button data-n="${i}" ${lock ? 'disabled' : ''} class="${i === open ? 'now' : ''}"><img alt="" src="${pic || ''}"><span class="num">${i + 1}</span><span class="nm">${l.name}</span><small>${lock ? 'Supera il livello precedente' : l.where + (l.horse ? ', a cavallo' : '')}</small><span class="ar">${[0, 1, 2].map((k) => ARROW(o?.s[k])).join('')}</span></button></li>`; }).join('');
  show('levels'); $('grid').querySelector('.now')?.scrollIntoView({ block: 'nearest' });
}

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600); let R, game, world, auto = true, last = 0;
const tick = () => new Promise((r) => setTimeout(r, 0));

async function boot() {
  let n = 0; const T = await buildTextures(() => { $('play').textContent = `Preparo la foresta… ${Math.min(95, Math.round((++n / 21) * 95))}%`; return tick(); });
  U.uNoise.value = T.rumore; const mats = buildMaterials(T); buildCharacters(mats); await tick();
  R = new Render($('c'), scene, cam, T); world = new World(scene, mats); game = new Game(scene, mats, world, ui); game.cam = cam; for (const l of [game.pBarrel, game.pCoin]) l.m.castShadow = true;
if (coarse) $('keys').innerHTML = [['Striscia di lato', 'cambia corsia'], ['Striscia in su', 'salta, due volte in aria'], ['Striscia in giù', 'scivola'], ['Tocca', 'tira con l’arco']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  if (calm) R.on.vibrazione = R.on.sfocatura = false;
  if (coarse) R.setLevel('medio'); const s = store.get('livello'); if (QUAL[s]) { R.setLevel(s); auto = false; } if (QUAL[QS.get('q')]) { R.setLevel(QS.get('q')); auto = false; }
  addEventListener('resize', () => R.resize()); input(); panel(); home(); $('play').disabled = false; window.__robin = { play, prog, LEVELS, game, R, cam, U, world, scene, THREE, measure, frame, step };
  if (!QS.has('fermo')) requestAnimationFrame(loop);
}
function step(dt) { U.uTime.value += dt; game.update(dt, cam, R.on); if (game.win) R.setMood('tempesta', 'alba', Math.min(1, game.win / 4.5)); if (R.weather(dt) && game.state === 'play') audio.sfx.thunder(); R.fu.uHit.value = game.hitFx || 0; }
function frame() { world.group.visible = R.on.instancing; R.frame(game.lamps, game.p.x, game.p.z, game.state === 'play' ? game.p.v * (game.P.lv.horse ? 1 : 1.12) : 0); }
const st = { n: 0, t: 0, fps: 0, bad: 0, warm: 0 };
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (document.hidden) return; const dt = Math.min(raw, 0.05);
  if (!paused) step(dt); frame();
  if (raw < 0.5) { st.n++; st.t += raw; } if (st.t > 1) { st.fps = st.n / st.t; st.n = st.t = 0; st.warm++; tuneQ(); if (!$('panel').hidden) stats(); }
}
// Scelta automatica: misura i primi secondi, poi scende se il gioco non è fluido.
function tuneQ() { if (!auto || st.warm < 2) return; const min = coarse ? 28 : 45; if (st.fps < min) { if (++st.bad >= 2) { st.bad = 0; st.warm = 0; const n = { alto: 'medio', medio: 'basso' }[R.level]; if (n) R.setLevel(n); else if (R.r.getPixelRatio() > 0.45) { R.r.setPixelRatio(R.r.getPixelRatio() * 0.8); R.resize(); } const s = $('qlev'); if (s && n) s.value = n; } } else st.bad = 0; }

function input() {
  const g = game, on = () => g.state === 'play' && !paused, keys = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', Space: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'd' };
  const act = { l: () => g.go(-1), r: () => g.go(1), u: () => g.jump(), d: () => { g.in.duck = true; g.duck(); } };
  const down = () => { if (on() && !g.held) { g.held = true; g.draw = 0; } }, up = () => { if (g.held) { g.held = false; g.shoot(g.draw); g.draw = 0; } };
  addEventListener('keydown', (e) => {
    if (/INPUT|SELECT/.test(e.target.tagName)) return; if (e.code === 'Escape') { if (!$('panel').hidden) $('panel').hidden = true; else if (!$('levels').hidden) home(); else pause(!paused); return; } if (e.code === 'KeyM') return mute(); if (e.code === 'KeyP') return togglePanel(); if (!on()) return;
    const k = keys[e.code]; if (k) { if (!e.repeat) act[k](); e.preventDefault(); } if (e.code === 'KeyF' || e.code === 'Enter') { if (!e.repeat) { g.ptr.auto = true; down(); } e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { if (keys[e.code] === 'd') g.in.duck = false; if (e.code === 'KeyF' || e.code === 'Enter') up(); });
  const c = $('c'), at = (e) => { g.ptr.x = (e.clientX / innerWidth) * 2 - 1; g.ptr.y = 1 - (e.clientY / innerHeight) * 2; g.ptr.auto = false; }, F = new Map();
  c.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { if (e.button) return; g.ptr.touch = false; at(e); down(); return; } g.ptr.touch = true; F.set(e.pointerId, { x: e.clientX, y: e.clientY, used: false }); });
  addEventListener('pointermove', (e) => { // strisciate: una per direzione, e il dito può restare appoggiato
    if (e.pointerType === 'mouse') { g.ptr.touch = false; at(e); return; } const f = F.get(e.pointerId); if (!f || !on()) return; const dx = e.clientX - f.x, dy = e.clientY - f.y, m = Math.max(26, innerWidth * 0.05); const far = Math.max(Math.abs(dx), Math.abs(dy)), w = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'l' : 'r') : dy < 0 ? 'u' : 'd';
    if (w === f.w) { if (e.timeStamp - f.t < 110 || far < 2) { f.x = e.clientX; f.y = e.clientY; f.t = e.timeStamp; return; } if (far < m * 2.6) return; } else if (far < m) return; // lo stesso verso non si ripete finché il dito non si ferma
    act[w](); f.w = w; f.t = e.timeStamp; f.x = e.clientX; f.y = e.clientY; f.used = true;
  });
  const rel = (e) => { if (e.pointerType === 'mouse') return up(); const f = F.get(e.pointerId); if (!f) return; F.delete(e.pointerId); g.in.duck = false; if (e.type === 'pointerup' && !f.used && on()) { g.ptr.auto = true; g.shoot(0.9); } }; addEventListener('pointerup', rel); addEventListener('pointercancel', rel); c.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', () => { g.in.duck = g.held = false; pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
  $('play').onclick = () => play(prog.open); $('choose').onclick = levels; $('lback').onclick = home; $('grid').onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) play(+b.dataset.n); };
  $('again').onclick = () => endFn(); $('redo').onclick = $('restart').onclick = () => play(g.n); $('home').onclick = $('quit').onclick = levels; $('resume').onclick = () => pause(false); $('bpause').onclick = () => pause(true); $('bmute').onclick = mute; $('bpanel').onclick = togglePanel;
}
function mute() { $('bmute').textContent = audio.mute() ? 'Audio spento' : 'Audio'; }
function togglePanel() { $('panel').hidden = !$('panel').hidden; if (!$('panel').hidden) stats(); }

// Tecnica 1: pannello di prova
const FX = { instancing: 'Città e foresta (instancing)', pbr: 'Texture PBR', riflessi: 'Strada bagnata e riflessi', bloom: 'Luci e bloom', volumetria: 'Fasci di luce e nebbia', grading: 'Color grading', ombre: 'Ombre e contatto', occlusione: 'Occlusione negli angoli', camera: 'Camera in movimento', vibrazione: 'Vibrazione', sfocatura: 'Sfocatura laterale' };
const SL = { uExp: ['Esposizione', 0.4, 2.5], uCon: ['Contrasto', 0, 1], uTeal: ['Ombre blu petrolio', 0, 1.5], uOra: ['Luci arancio', 0, 1.5], uVig: ['Vignettatura', 0, 1], uGrain: ['Grana', 0, 0.15] };
function panel() {
  $('panel').innerHTML = `<h3>Qualità</h3><label>Livello<select id="qlev">${Object.keys(QUAL).map((k) => `<option ${k === R.level ? 'selected' : ''}>${k}</option>`).join('')}</select></label><h3>Numeri</h3><table id="nums"></table><h3>Effetti</h3>${Object.entries(FX).map(([k, v]) => `<label>${v}<input type="checkbox" id="fx-${k}" ${R.on[k] ? 'checked' : ''}></label>`).join('')}<h3>Aspetto da film</h3>${Object.entries(SL).map(([k, [n, a, b]]) => `<label>${n}<input type="range" id="gr-${k}" min="${a}" max="${b}" step=".005" value="${R.fu[k].value}"></label>`).join('')}<label>Forza bloom<input type="range" id="gr-bloom" min="0" max="1.2" step=".01" value="${R.bloom.strength}"></label><button id="meas">Misura il costo di ogni effetto</button><table id="cost"></table>`;
  for (const k in FX) $('fx-' + k).onchange = (e) => (R.on[k] = e.target.checked); for (const k in SL) $('gr-' + k).oninput = (e) => (R.fu[k].value = +e.target.value); $('gr-bloom').oninput = (e) => (R.bloom.strength = +e.target.value);
  $('qlev').onchange = (e) => { auto = false; R.setLevel(e.target.value); store.set('livello', e.target.value); }; $('meas').onclick = () => { const m = measure(); $('cost').innerHTML = `<tr><td>Fotogramma completo</td><td>${m.all.toFixed(1)} ms</td></tr>` + m.list.map(([k, v]) => `<tr><td>${FX[k]}</td><td>${v.toFixed(1)} ms</td></tr>`).join(''); };
}
function stats() { const i = R.r.info; $('nums').innerHTML = [['Fotogrammi al secondo', st.fps.toFixed(0)], ['Draw call', i.render.calls], ['Triangoli', i.render.triangles.toLocaleString('it')], ['Geometrie in memoria', i.memory.geometries], ['Texture in memoria', i.memory.textures], ['Libreria', 'Three.js r' + THREE.REVISION]].map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join(''); }
function measure(N = 8) {
  const gl = R.r.getContext(), px = new Uint8Array(4), run = () => { frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const l = []; for (let i = 0; i < N; i++) { const t = performance.now(); frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - t); } return l.sort((a, b) => a - b)[N >> 1]; };
  const all = run(), list = ['instancing', 'pbr', 'riflessi', 'bloom', 'volumetria', 'grading', 'ombre', 'occlusione', 'sfocatura'].map((k) => { const o = R.on[k]; R.on[k] = false; const v = all - run(); R.on[k] = o; return [k, Math.max(0, v)]; }).sort((a, b) => b[1] - a[1]); return { all, list };
}
boot().catch((e) => { console.error(e); $('play').textContent = 'Il browser non riesce ad avviare la grafica 3D'; });
