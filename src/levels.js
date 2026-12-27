import { rng, clamp, lerp } from './util.js';

// Le tre corsie e i due modi di muoversi. air = durata del salto, long = durata del doppio salto.
export const LANES = [-2.6, 0, 2.6];
const mv = (g, jv, jv2, o) => ({ g, jv, jv2, air: (2 * jv) / g, high: (jv * jv) / 2 / g, long: jv2 ? (jv + jv2 + Math.sqrt(jv * jv + jv2 * jv2)) / g * 0.9 : (2 * jv) / g, ...o });
export const FOOT = mv(27, 9.7, 8.8, { tall: 1.72, small: 0.8, slide: 0.62, beam: 1.12, w: 0.3 });
export const HORSE = mv(20, 9.4, 0, { tall: 2.6, small: 1.85, slide: 0.7, beam: 2.05, w: 0.42 });

// zone: 0 bosco, 1 villaggio, 2 città, 3 castello. mix = peso di ogni passaggio. intro = primi passaggi, sempre gli stessi, che insegnano la novità.
export const LEVELS = [
  { name: 'Il sentiero', where: 'Foresta di Sherwood', zone: 0, mood: 'alba', len: 520, v: [10, 11.5], gap: [1.7, 1.35], hint: 'Cambia corsia, salta i tronchi, scivola sotto i rami.', intro: ['schiva', 'salta', 'scivola'], mix: { salta: 4, scivola: 3, schiva: 4, misto: 1, fosso: 1 } },
  { name: 'Il torrente', where: 'Foresta di Sherwood', zone: 0, mood: 'giorno', len: 620, v: [10.5, 12.5], gap: [1.55, 1.2], hint: 'Salta due volte per superare i fossi più larghi.', intro: ['fosso', 'largo', 'guado'], mix: { salta: 2, scivola: 2, schiva: 2, misto: 2, fosso: 3, largo: 2, guado: 3, poteri: 1 } },
  { name: 'Caccia notturna', where: 'Foresta di Sherwood', zone: 0, mood: 'notte', horse: 1, len: 900, v: [14.5, 17], gap: [1.6, 1.25], hint: 'A cavallo! Colpisci le guardie con l’arco.', intro: ['alabarde', 'arcieri', 'salta'], mix: { salta: 3, scivola: 2, schiva: 3, misto: 1, fosso: 2, alabarde: 3, arcieri: 3, poteri: 1 } },
  { name: 'Festa a Locksley', where: 'Villaggio di Locksley', zone: 1, mood: 'tramonto', len: 700, v: [11, 13], gap: [1.5, 1.15], hint: 'Sali sulle passerelle. Passa nella luce dorata per aiutare i poveri.', intro: ['palco', 'popolo', 'alabarde'], mix: { salta: 2, scivola: 2, schiva: 2, misto: 2, palco: 4, tetti: 2, alabarde: 2, popolo: 1, poteri: 1 }, plus: ['popolo'] },
  { name: 'Il carro delle tasse', where: 'Villaggio di Locksley', zone: 1, mood: 'notte', horse: 1, len: 1000, v: [15, 18], gap: [1.45, 1.15], hint: 'Raggiungi i carri e spezza il forziere a frecciate.', intro: ['salta', 'carro'], mix: { salta: 3, scivola: 2, schiva: 3, misto: 2, alabarde: 2, arcieri: 2, popolo: 1, poteri: 1, botti: 1 }, plus: ['carro', 'popolo', 'carro'] },
  { name: 'Temporale', where: 'Villaggio di Locksley', zone: 1, mood: 'tempesta', len: 820, v: [11.5, 14], gap: [1.35, 1.05], hint: 'I barili rotolano verso di te: saltali.', intro: ['botti', 'misto', 'fosso'], mix: { salta: 2, scivola: 2, schiva: 2, misto: 3, fosso: 2, largo: 1, guado: 2, palco: 2, tetti: 2, botti: 3, alabarde: 1, poteri: 1 }, plus: ['popolo'] },
  { name: 'I vicoli', where: 'Nottingham', zone: 2, mood: 'nebbia', len: 900, v: [12, 14.5], gap: [1.3, 1], hint: 'Poca visibilità: tieni pronti salto e scivolata.', intro: ['arcieri', 'tetti'], mix: { salta: 2, scivola: 3, schiva: 2, misto: 3, fosso: 2, largo: 1, palco: 2, tetti: 3, alabarde: 2, arcieri: 3, botti: 1, poteri: 1 }, plus: ['popolo'] },
  { name: 'La grande rapina', where: 'Nottingham', zone: 2, mood: 'tramonto', horse: 1, len: 1250, v: [16.5, 20], gap: [1.3, 1.02], hint: 'Tre carri d’oro lasciano la città. Fermali tutti.', intro: ['schiva', 'carro'], mix: { salta: 3, scivola: 2, schiva: 3, misto: 3, fosso: 2, alabarde: 2, arcieri: 3, botti: 2, poteri: 1 }, plus: ['carro', 'popolo', 'carro'] },
  { name: 'Le mura', where: 'Castello di Nottingham', zone: 3, mood: 'notte', len: 1050, v: [12.5, 15.5], gap: [1.2, 0.92], hint: 'Il fossato, le guardie, le travi: tutto insieme.', intro: ['guado', 'alabarde', 'misto'], mix: { salta: 2, scivola: 2, schiva: 1, misto: 4, fosso: 2, largo: 3, guado: 4, palco: 2, tetti: 3, alabarde: 3, arcieri: 3, botti: 2, poteri: 1 } },
  { name: 'Lo Sceriffo', where: 'Castello di Nottingham', zone: 3, mood: 'tempesta', horse: 1, boss: 1, len: 700, v: [16.5, 19], gap: [1.25, 1], hint: 'Raggiungi la carrozza dello Sceriffo e abbattila.', intro: ['misto', 'arcieri'], mix: { salta: 3, scivola: 3, schiva: 3, misto: 3, fosso: 2, alabarde: 2, arcieri: 2, poteri: 2 }, plus: ['poteri'] },
];
export const speedAt = (lv, d) => lerp(lv.v[0], lv.v[1], clamp(d / lv.len));

// Costruisce tutto il percorso in anticipo: ostacoli, fossi, passerelle, monete, nemici. d = metri dalla partenza.
export function plan(n) {
  const lv = LEVELS[n], M = lv.horse ? HORSE : FOOT, r = rng(4100 + n * 613), P = { lv, M, obst: [], plats: [], pits: [], coins: [], foes: [], folk: [], power: [], carts: [], rolls: [], log: [] };
  let lane = 1, last = '';
  const other = (l) => r.pick([0, 1, 2].filter((k) => k !== l)), near = (l) => (l === 1 ? r.pick([0, 2]) : 1);
  const line = (l, a, b, y = 0.75, st = 1.9) => { for (let d = a; d <= b; d += st) P.coins.push({ x: LANES[l], y, d }); };
  const arc = (l, a, len, h, st = 1.5) => { const k = Math.max(3, Math.round(len / st)); for (let i = 0; i <= k; i++) { const t = i / k; P.coins.push({ x: LANES[l], y: 0.9 + 4 * h * t * (1 - t), d: a + len * t }); } };
  const low = (l, d) => P.obst.push({ k: 'low', l: [l], x: LANES[l], w: 1.2, d, t: 0.35, y0: 0, y1: 0.85, s: r() }), tall = (l, d) => P.obst.push({ k: 'tall', l: [l], x: LANES[l], w: 1.0, d, t: 0.8, y0: 0, y1: 2.9, s: r() });
  const beam = (ls, d) => { const a = LANES[ls[0]], b = LANES[ls[ls.length - 1]]; P.obst.push({ k: 'beam', l: ls, x: (a + b) / 2, w: (b - a) / 2 + 1.3, d, t: 0.3, y0: M.beam, y1: M.beam + 1.5, s: r() }); };
  const lowAll = (d) => P.obst.push({ k: 'low', l: [0, 1, 2], x: 0, w: 4.2, d, t: 0.35, y0: 0, y1: 0.85, s: r() });
  const plat = (l, d, len, h, ramp = 0) => P.plats.push({ l, x: LANES[l], w: 1.15, d, len, h, ramp });
  const pit = (d, len) => P.pits.push({ d, len });
  const A = { // ogni passaggio restituisce la lunghezza occupata
    schiva(d) { const free = lane === 1 ? other(1) : r.pick([1, near(lane)]); for (let k = 0; k < 3; k++) if (k !== free && (k === lane || r.chance(0.7))) tall(k, d); line(free, d - 4, d + 5); lane = free; return 3; },
    salta(d, v) { if (r.chance(0.5)) lowAll(d); else { const o = other(lane); for (let k = 0; k < 3; k++) if (k !== o) low(k, d); if (r.chance(0.6)) tall(o, d); } arc(lane, d - v * M.air / 2, v * M.air, M.high * 0.8); return 2; },
    scivola(d, v) { beam([0, 1, 2], d); line(lane, d - v * 0.35, d + v * 0.35, M === FOOT ? 0.5 : 0.8, 1.6); return 2; },
    misto(d, v) { const o = r.pick([[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]); low(o[0], d); beam([o[1]], d); tall(o[2], d); lane = r.pick([o[0], o[1]]); if (lane === o[0]) arc(lane, d - v * M.air / 2, v * M.air, M.high * 0.8); else line(lane, d - 4, d + 4, 0.55, 1.6); return 2; },
    fosso(d, v) { const L = v * M.air * r.range(0.45, 0.6); pit(d, L); arc(lane, d + L / 2 - v * M.air / 2, v * M.air, M.high * 0.85); return L; },
    largo(d, v) { const L = v * M.long * 0.68; pit(d, L); arc(lane, d - 1, L + 2, M.high * 1.5); return L; },
    guado(d, v) { const k = r.int(2, 4), g = v * M.air * 0.5; let e = d + g, l = lane; for (let i = 0; i < k; i++) { if (i) l = r.chance(0.6) ? near(l) : l; const len = v * r.range(0.75, 0.95); plat(l, e, len, 0); if (r.chance(0.25) && i) plat(near(l), e, len, 0); line(l, e + 1, e + len - 1, 0.75, 1.7); e += len + g; } lane = l; pit(d, e - d); return e - d; },
    palco(d, v) { const L = v * r.range(1.1, 1.6), h = 1.25, o = near(lane), ramp = r.chance(0.6) ? 3.2 : 0; plat(lane, d, L, h, ramp); line(lane, d + ramp + 1, d + L - 1, h + 0.75); tall(o, d + L * 0.5); for (let k = 0; k < 3; k++) if (k !== lane && k !== o) { if (r.chance(0.5)) low(k, d + L * 0.4); line(k, d + L * 0.65, d + L); } return L; },
    tetti(d, v) { let e = d, l = lane; const k = r.int(2, 4), g = v * M.air * 0.42; for (let i = 0; i < k; i++) { const len = v * r.range(0.8, 1.1), h = i % 2 ? 1.7 : 1.25; plat(l, e, len, h, i ? 0 : 3.2); line(l, e + (i ? 1 : 3.6), e + len - 1, h + 0.75); for (let j = 0; j < 3; j++) if (j !== l && r.chance(0.55)) (r.chance(0.5) ? low : tall)(j, e + len * 0.6); e += len + g; if (r.chance(0.5)) l = near(l); } lane = l; for (const q of P.plats) for (let i = P.obst.length - 1; i >= 0; i--) { const o = P.obst[i]; if (o.l.includes(q.l) && o.d > q.d - v * 0.5 && o.d < q.d + q.len + v * 0.4 && q.d >= d - 1) P.obst.splice(i, 1); } return e - g - d; },
    alabarde(d) { P.foes.push({ k: 'road', l: lane, d }); if (r.chance(0.45)) P.foes.push({ k: 'road', l: other(lane), d: d + 2 }); line(near(lane), d - 5, d + 4); return 3; },
    arcieri(d, v) { const s = r.pick([-1, 1]); P.foes.push({ k: 'bow', s, d: d + 8 }); if (r.chance(0.5)) P.foes.push({ k: 'bow', s: -s, d: d + 8 + v * 0.8 }); line(lane, d, d + v * 0.8); return v; },
    botti(d, v) { const a = lane, b = other(a); P.rolls.push({ l: a, d }, { l: b, d: d + v * 0.55 }); if (r.chance(0.4)) P.rolls.push({ l: 3 - a - b, d: d + v * 1.1 }); line(3 - a - b, d - 6, d + 2); return v * 0.8; },
    popolo(d) { const s = r.pick([-1, 1]); P.folk.push({ s, d: d + 5 }); lane = s < 0 ? 0 : 2; line(lane, d - 3, d + 3); return 9; },
    poteri(d) { const k = r.pick(['ferro', 'scudo', 'ferro', 'cuore']); P.power.push({ k, x: LANES[lane], d: d + 2, y: 1.1 }); line(lane, d - 5, d, 0.75); return 5; },
    carro(d) { P.carts.push({ d }); for (let i = 0; i < 5; i++) { lane = near(lane); line(lane, d + 8 + i * 24, d + 18 + i * 24); } return 130; },
  };
  const bag = Object.entries(lv.mix), sum = bag.reduce((s, [, w]) => s + w, 0), draw = () => { for (;;) { let t = r() * sum; for (const [k, w] of bag) if ((t -= w) <= 0) { if (k !== last || r.chance(0.15)) return k; break; } } };
  line(1, 14, 26); let d = 34, i = 0; const plus = (lv.plus || []).map((k, j, a) => ({ k, d: lv.len * (0.3 + (0.55 * (j + 0.5)) / a.length) }));
  while (d < lv.len - 45) {
    const v = speedAt(lv, d), t = clamp(d / lv.len); let k = i < lv.intro.length ? lv.intro[i] : draw(); if (i >= lv.intro.length && plus.length && d > plus[0].d) k = plus.shift().k; if (k === 'carro' && d > lv.len - 190) k = 'salta'; i++;
    const L = A[k](d, v, t); P.log.push([k, Math.round(d)]); last = k; let g = lerp(lv.gap[0], lv.gap[1], t) * v; if (k === 'carro') g = 12; if (k === 'poteri' || k === 'popolo') g *= 0.55; d += L + g;
  }
  // una moneta non sta mai dentro un ostacolo né sospesa su un fosso senza appoggio
  P.coins = P.coins.filter((c) => c.d < lv.len - 6 && !P.obst.some((o) => Math.abs(o.d - c.d) < o.t + 0.6 && Math.abs(o.x - c.x) < o.w + 0.2 && c.y > o.y0 - 0.25 && c.y < o.y1 + 0.2));
  P.obst.sort((a, b) => a.d - b.d); return P;
}
