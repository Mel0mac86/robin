// Scaletta del video: livelli, mosse a tempo di musica, cattivi. Tutto è funzione del tempo in secondi.
import { rng, clamp, smooth } from '../util.js';
export const X = [-2.6, 0, 2.6], VOLO = 0.72, SCIVOLA = 0.8;
// mosse: J salto, P salto del fosso, D giù, L e R lati, F fermo, S di corsa, G giravolta
// lotta: P pugni, K calci, D giù, J salto, C pugno pugno calcio, X colpo finale
export const LIVELLI = [
  { nome: 'Sherwood Forest', zone: 0, mood: 'alba', bpm: 112, v: 8.6, musica: 'primavera', mosse: 'JDLJRDF', lotta: 'PKPX', boss: 'cavaliere', chi: 'Sir Clumsy' },
  { nome: 'Splash River', zone: 0, mood: 'giorno', bpm: 116, v: 9, musica: 'marinai', mosse: 'PLPRJPDP', lotta: 'KPDX', boss: 'troll', chi: 'The Bog Troll' },
  { nome: 'Autumn Woods', zone: 0, mood: 'autunno', bpm: 120, v: 9.4, musica: 'cancan', mosse: 'JGDRJLSF', lotta: 'PDKCX', boss: 'bandito', chi: 'The Bandit King' },
  { nome: 'Snowy Pines', zone: 0, mood: 'neve', bpm: 124, v: 9.8, musica: 'campanelle', mosse: 'DJLPFRGD', lotta: 'JPKDX', boss: 'yeti', chi: 'The Big Yeti' },
  { nome: 'Market Town', zone: 1, mood: 'tramonto', bpm: 130, v: 10.2, musica: 'turca', mosse: 'JDRSLJFDG', lotta: 'CPDJX', boss: 'conte', chi: 'Count Coin' },
  { nome: 'Spooky Woods', zone: 0, mood: 'stregato', bpm: 134, v: 10.6, musica: 'cigni', mosse: 'FDJLPFRJD', lotta: 'KDPJCX', boss: 'zucca', chi: 'The Pumpkin Knight' },
  { nome: 'Thunder Streets', zone: 2, mood: 'tempesta', bpm: 140, v: 11, musica: 'quinta', mosse: 'PDLSJRPGF', lotta: 'JCDKPX', boss: 'gigante', chi: 'The Thunder Giant' },
  { nome: 'Nottingham Castle', zone: 3, mood: 'notte', bpm: 146, v: 11.4, musica: 'tell', mosse: 'JDRPLFDSGJ', lotta: 'PKDCJPKX', boss: 'sceriffo', chi: 'The Sheriff' },
];
export const MOSSE = {
  J: { w: 'JUMP!', c: '#ffd21f', i: 'su', voce: 'jump' }, P: { w: 'JUMP!', c: '#ffd21f', i: 'su', voce: 'jump' }, D: { w: 'DUCK!', c: '#38b6ff', i: 'giu', voce: 'duck' }, L: { w: 'LEFT!', c: '#5fe06a', i: 'sx', voce: 'left' }, R: { w: 'RIGHT!', c: '#ff9a2e', i: 'dx', voce: 'right' },
  F: { w: 'FREEZE!', c: '#8ff0ff', i: 'mano', voce: 'freeze' }, S: { w: 'RUN FAST!', c: '#ff5a3c', i: 'corri', voce: 'runfast' }, G: { w: 'SPIN!', c: '#ff7ad9', i: 'gira', voce: 'spin' },
};
export const COLPI = {
  P: { w: 'PUNCH!', c: '#ff5a3c', i: 'pugno', voce: 'punch', a: ['R', 'L', 'R', 'L'].map((s, i) => [i, 'pugno' + s]) }, K: { w: 'KICK!', c: '#c98bff', i: 'piede', voce: 'kick', a: [[0, 'calcioR'], [2, 'calcioL']] },
  D: { w: 'DUCK!', c: '#38b6ff', i: 'giu', voce: 'duck', a: [[0, 'giu']] }, J: { w: 'JUMP!', c: '#ffd21f', i: 'su', voce: 'jump', a: [[0, 'su'], [2, 'su']] },
  C: { w: 'PUNCH + KICK!', c: '#ff8a2e', i: 'pugno', i2: 'piede', voce: 'combo', a: [[0, 'pugnoR'], [1, 'pugnoL'], [2, 'calcioR']] }, X: { w: 'SUPER PUNCH!', c: '#ffd21f', i: 'pugno', voce: 'super', a: [[0, 'super']] },
};
const H = 240;
export function scaletta(solo) {
  let t = 0; const st = [];
  LIVELLI.forEach((lv, n) => {
    if (solo && !solo.includes(n)) return;
    const b = 60 / lv.bpm, S = { n, lv, b, t0: t, az: [], cue: [], voci: [], monete: [], bolle: [], lampi: [] }, T = (k) => t + k * b, say = (k, v) => S.voci.push({ t: T(k), v });
    let k = 0; S.carta = [0, 0];
    if (n === 0) { // titolo e riscaldamento: si provano le mosse prima di partire
      S.titolo = [T(0), T(28)]; S.scelta = [T(14), T(27.5)]; say(2, 'titolo'); say(8, 'intro'); say(14.5, 'scegli'); say(18, 'stelle'); k = 28; S.cue.push({ t: T(28), a: T(28), f: T(31.6), w: 'WARM UP!', c: '#ffffff' }); say(28, 'warmup'); k = 36;
      for (const [m, c] of [['J', MOSSE.J], ['D', MOSSE.D], ['pugno', COLPI.P], ['calcio', COLPI.K]]) { S.cue.push({ t: T(k - 4), a: T(k), f: T(k + 3), stelle: m.length === 1, ...c }); say(k - 4, c.voce); if (m.length > 1) for (const [q, a] of c.a) S.az.push({ t: T(k + q), k: a, prova: 1 }); else for (const q of [0, 2]) S.az.push({ t: T(k + q), k: m, prova: 1 }); k += 8; }
      S.partenza = T(k - 2); k -= 4;
    }
    S.carta = [T(k), T(k + 5)]; say(k + 0.4, 'level' + (n + 1)); say(k + 2.3, 'nome' + (n + 1)); k += 10;
    let lane = 1; S.corsia = [[S.t0 - 1, 1]];
    for (const m of lv.mosse) {
      let c = m; if (m === 'L' && lane === 0) c = 'R'; if (m === 'R' && lane === 2) c = 'L'; const M = MOSSE[c]; S.cue.push({ t: T(k - 4), a: T(k), f: T(k + (c === 'F' ? 4 : c === 'S' ? 6 : 'JPDG'.includes(c) ? 3 : 2)), stelle: 'JPDG'.includes(c), ...M }); say(k - 4, M.voce); const da = lane;
      if (c === 'L' || c === 'R') { lane += c === 'L' ? -1 : 1; S.corsia.push([T(k), lane]); } S.az.push({ t: T(k), k: c, da, a: lane }); const lungo = c === 'F' || c === 'S';
      if (c === 'F') { S.cue.push({ t: T(k + 4), a: T(k + 4), f: T(k + 5.5), w: 'GO!', c: '#5fe06a' }); say(k + 4, 'go'); }
      for (let q = c === 'F' ? 5 : 1.5; q <= (lungo ? 7 : 4); q += 0.5) S.monete.push({ t: T(k + q), x: X[lane] }); k += lungo ? 12 : 8;
    }
    // il cattivo
    k -= 4; if (k % 2) k++; S.cue.push({ t: T(k), a: T(k), f: T(k + 3.4), w: 'WATCH OUT!', c: '#ff5a3c' }); say(k, 'watchout'); S.frena = [T(k + 1), T(k + 5)]; S.scontro = T(k + 4); S.ruggito = T(k + 5); say(k + 7, 'boss' + (n + 1)); S.nomeB = [T(k + 5), T(k + 11)]; k += 16; if (lane !== 1) S.corsia.push([T(k - 13.5), 1]);
    const colpi = []; for (const m of lv.lotta) { const c = COLPI[m]; S.cue.push({ t: T(k - 4), a: T(k), f: T(k + (m === 'X' ? 2 : 3)), ...c }); say(k - 4, c.voce); for (const [q, a] of c.a) { const e = { t: T(k + q), k: a, lotta: 1 }; S.az.push(e); if (/pugno|calcio|super/.test(a)) colpi.push(e); } k += 8; }
    const peso = (e) => (e.k === 'super' ? 5 : e.k[0] === 'c' ? 2 : 1), tot = colpi.reduce((s, e) => s + peso(e), 0); let vita = 1; for (const e of colpi) { vita -= peso(e) / tot; e.vita = Math.max(0, vita); } S.colpi = colpi;
    S.ko = colpi.at(-1).t; k -= 8; S.cue.push({ t: T(k + 5), a: T(k + 5), f: T(k + 11), w: n === 7 ? 'YOU DID IT!' : 'YOU WIN!', c: '#ffd21f' }); say(k + 5, n === 7 ? 'finale' : 'win' + (n % 3 + 1)); S.festa = T(k + 5); k += 12;
    if (n === 7) { S.riposo = T(k); for (let q = 0; q < 2; q++) { const r = 4.2 / b; S.cue.push({ t: T(k), a: T(k), f: T(k + r * 0.96), w: 'BREATHE IN', c: '#bfe8ff', i: 'su', calma: 1 }, { t: T(k + r), a: T(k + r), f: T(k + r * 1.96), w: 'BREATHE OUT', c: '#bfe8ff', i: 'giu', calma: 1 }); if (!q) { say(k, 'inspira'); say(k + r, 'espira'); } k += r * 2; } S.fine = T(k); say(k + 1, 'ciao'); k += 9 / b; }
    S.t1 = T(k); S.battute = k; t = S.t1;
    // velocità e distanza percorsa, integrate una volta sola
    const N = Math.ceil((S.t1 - S.t0) * H) + 2, D = new Float32Array(N), V = new Float32Array(N), F = new Float32Array(N); let d = 0, fa = 0; for (let i = 0; i < N; i++) {
      const s = S.t0 + i / H; let v = lv.v; if (S.partenza) v *= 0.62 + 0.38 * smooth(S.partenza, S.partenza + 2, s); for (const a of S.az) { if (a.k === 'F') v *= 1 - smooth(a.t - 0.12, a.t + 0.1, s) * (1 - smooth(a.t + 4 * b - 0.05, a.t + 4 * b + 0.35, s)); if (a.k === 'S') v *= 1 + 0.5 * smooth(a.t - 0.2, a.t + 0.3, s) * (1 - smooth(a.t + 6 * b, a.t + 7 * b, s)); }
      v *= 1 - smooth(S.frena[0], S.frena[1], s); D[i] = d; V[i] = v; F[i] = fa; d += v / H; fa += (v / H) * (Math.PI / (1.3 + 0.85 * clamp(v / 13)));
    }
    const at = (A, s) => { const q = clamp((s - S.t0) * H, 0, N - 2), i = Math.floor(q); return A[i] + (A[i + 1] - A[i]) * (q - i); }; S.dist = (s) => at(D, s); S.vel = (s) => at(V, s); S.fase = (s) => at(F, s); S.arena = d;
    S.az.sort((p, q) => p.t - q.t); percorso(S); st.push(S);
  });
  return { st, dur: t };
}
function percorso(S) {
  const { lv, n } = S, r = rng(900 + n * 77), P = (S.P = { lv: { zone: lv.zone, len: 1e6, boss: true, mood: lv.mood }, obst: [], plats: [], pits: [], coins: [], foes: [], folk: [], power: [], carts: [], rolls: [] }), D = S.dist;
  for (const a of S.az) { if (a.prova || a.lotta) continue; const s = r();
    if (a.k === 'J') P.obst.push({ k: 'low', l: [0, 1, 2], x: 0, w: 3.9, d: D(a.t + VOLO * 0.46), t: 0.35, y0: 0, y1: 0.75, s });
    if (a.k === 'P') P.pits.push({ d: D(a.t + 0.13), len: D(a.t + VOLO - 0.14) - D(a.t + 0.13) });
    if (a.k === 'D') P.obst.push({ k: 'beam', l: [0, 1, 2], x: 0, w: 3.9, d: D(a.t + 0.4), t: 0.3, y0: 1.12, y1: 2.6, s });
    if (a.k === 'L' || a.k === 'R') for (const l of [0, 1, 2]) if (l !== a.a) P.obst.push({ k: 'tall', l: [l], x: X[l], w: 1.1, d: D(a.t + 0.62) + (l === a.da ? 0 : 1.6), t: 0.9, y0: 0, y1: 3, s: r() });
  }
}
// ultima azione iniziata prima di t
export const ultima = (S, t, f) => { let o = null; for (const a of S.az) { if (a.t > t) break; if (f(a)) o = a; } return o; };
