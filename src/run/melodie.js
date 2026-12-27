// Melodie di pubblico dominio, riscritte a mano: [semitoni dalla tonica, durata in battiti]; null = pausa.
// acc: un accordo ogni "passo" battiti, [semitoni dalla tonica, 'M' maggiore | 'm' minore]
const n = (s) => s.trim().split(/\s+/).map((x) => { const [a, d] = x.split(':'); return [a === 'r' ? null : +a, +(d || 0.5)]; });
const a = (s) => s.trim().split(/\s+/).map((x) => [parseInt(x), x.at(-1)]);
export const MELODIE = {
  // Vivaldi, La primavera (1725)
  primavera: { t: 64, passo: 2, note: n('4 4 4 2:.25 0:.25 7:1.5 7:.25 5:.25 4 4 4 2:.25 0:.25 7:1.5 7:.25 5:.25 4 5:.25 7:.25 5 4 2:1.5 0 4 5:.25 7:.25 5 4 2 -1 0:1'), acc: a('0M 0M 0M 0M 0M 7M 0M 7M') },
  // Canto dei marinai, tradizionale
  marinai: { t: 62, passo: 2, note: n('7 7:.25 7:.25 7 7:.25 7:.25 7 0 3 7 5 5:.25 5:.25 5 5:.25 5:.25 5 -2 2 5 7 7:.25 7:.25 7 7:.25 7:.25 7 9 10 12 10 7 5 2 0:1 0:1'), acc: a('0m 0m -2M -2M 0m 0m -2M 0m') },
  // Offenbach, Orfeo all'inferno, galop (1858)
  cancan: { t: 60, passo: 2, note: n('0:2 2 5 4 2 7:1 7:1 7 9 4 5 2:1 2:1 2 5 4 2 0 12 11 9 7 5 4 2'), acc: a('0M 7M 0M 0M 7M 7M 0M 7M') },
  // Pierpont, Jingle Bells (1857)
  campanelle: { t: 65, passo: 4, note: n('4:1 4:1 4:2 4:1 4:1 4:2 4:1 7:1 0:1.5 2 4:4 5:1 5:1 5:1.5 5 5:1 4:1 4:1 4 4 4:1 2:1 2:1 4:1 2:2 7:2 4:1 4:1 4:2 4:1 4:1 4:2 4:1 7:1 0:1.5 2 4:4 5:1 5:1 5:1.5 5 5:1 4:1 4:1 4 4 7:1 7:1 5:1 2:1 0:4'), acc: a('0M 0M 0M 0M 5M 0M 2M 7M 0M 0M 0M 0M 5M 0M 7M 0M') },
  // Mozart, Rondo alla turca (1783)
  turca: { t: 69, passo: 2, leva: n('2:.25 0:.25 -1:.25 0:.25'), note: n('3 r 5:.25 3:.25 2:.25 3:.25 7 r 8:.25 7:.25 6:.25 7:.25 14:.25 12:.25 11:.25 12:.25 14:.25 12:.25 11:.25 12:.25 15:1 12 15 14 12 10 12 14 12 10 12 14 12 10 9 7:1 2:.25 0:.25 -1:.25 0:.25'), acc: a('0m 0m 0m 0m 7m 7m 2M 7m') },
  // Cajkovskij, Il lago dei cigni (1876)
  cigni: { t: 71, passo: 2, note: n('7:2 0 2 3 5 7:1.5 3 7:1.5 3 7:1.5 0 3 0 -4 3 0:2.5 5 3 2'), acc: a('0m 0m 0m 0m 0m -4M 0m 7M') },
  // Beethoven, Quinta sinfonia (1808)
  quinta: { t: 60, passo: 2, note: n('r 7 7 7 3:2 r 5 5 5 2:2 r 7 7 7 3 8 8 8 7 15 15 15 12:2 r 7 7 7 2 8 8 8 7 17 17 17 14:2 r 19 19 17 15 19 19 17 15 19 19 17 15:1 12:1'), acc: a('0m 0m 7M 7M 0m 0m 0m 0m 7M 7M 7M 7M 0m 0m 0m 0m') },
  // Rossini, Guglielmo Tell, galop (1829)
  tell: { t: 64, passo: 2, leva: n('7:.25 7:.25'), note: n('7 7:.25 7:.25 7 7:.25 7:.25 12 14 16 7:.25 7:.25 7 7:.25 7:.25 7 12:.25 16:.25 16 14 11 7:.25 7:.25 7 7:.25 7:.25 7 7:.25 7:.25 12 14 16 12:.25 16:.25 19:1.25 17:.25 16:.25 14:.25 12 16 12 7:.25 7:.25'), acc: a('0M 0M 0M 7M 0M 0M 7M 0M') },
  // Grieg, Peer Gynt: Nell'antro del re della montagna, Il mattino (1875)
  antro: { t: 59, passo: 4, note: n('0 2 3 5 7 3 7:1 6 2 6:1 5 1 5:1 0 2 3 5 7 3 7 12 10 7 3 7 10:2') },
  mattino: { t: 76, passo: 6, note: n('7:1 4:1 2:1 0:1 2:1 4:1 7:1 4:1 2:1 0:1 2 4 2 4 7:1 4:1 7:1 9:1 4:1 9:1 7:1 4:1 2:1 0:3'), acc: a('0M 0M 9m 0M') },
};
for (const [k, m] of Object.entries(MELODIE)) { m.dur = m.note.reduce((s, x) => s + x[1], 0); if (m.dur % 8 || (m.acc && m.acc.length * m.passo !== m.dur)) throw new Error(`melodia ${k}: ${m.dur} battiti`); }
