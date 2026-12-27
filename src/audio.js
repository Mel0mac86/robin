// Suoni e musica generati nel browser, nessun file esterno.
let C = null, out, mus, noiseB, muted = false, timer = 0, next = 0, step = 0;
const cache = {};
export function start() {
  if (C) { C.resume?.(); return; }
  try { C = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = C.createGain(); out.gain.value = muted ? 0 : 0.8; const k = C.createDynamicsCompressor(); out.connect(k); k.connect(C.destination);
  mus = C.createGain(); mus.gain.value = 0.32; mus.connect(out); const d = C.createDelay(1), g = C.createGain(); d.delayTime.value = 0.23; g.gain.value = 0.25; mus.connect(d); d.connect(g); g.connect(d); g.connect(out);
  noiseB = C.createBuffer(1, C.sampleRate, C.sampleRate); const a = noiseB.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  next = C.currentTime + 0.2; timer = setInterval(tick, 60);
}
export function mute(m = !muted) { muted = m; if (out) out.gain.value = m ? 0 : 0.8; return muted; }
let key = 0, beat = 0.172; export function theme(n, fast) { key = [0, 2, -3, 3, -2, -5, -4, 1, -1, -7][n] || 0; beat = fast ? 0.15 : 0.172; } // ogni livello ha tonalità e passo suoi
export function suspend(s) { if (C) s ? C.suspend() : C.resume(); }
function burst(f, q, t, v, type = 'bandpass') { if (!C || C.state !== 'running') return; const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(), n = C.currentTime; s.buffer = noiseB; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t); s.connect(b); b.connect(g); g.connect(out); s.start(n, Math.random() * 0.5, t + 0.02); }
function tone(f0, f1, t, v, type = 'sine', dl = 0) { if (!C || C.state !== 'running') return; const o = C.createOscillator(), g = C.createGain(), n = C.currentTime + dl; o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t); o.connect(g); g.connect(out); o.start(n); o.stop(n + t + 0.02); }
const PENTA = [0, 2, 4, 7, 9];
export const sfx = {
  hoof: (w) => { burst(w ? 900 : 260 + Math.random() * 80, 1.2, w ? 0.12 : 0.07, w ? 0.13 : 0.3); tone(95, 50, 0.07, 0.22); },
  bow: () => { tone(240, 90, 0.16, 0.22, 'triangle'); burst(2600, 0.8, 0.16, 0.14); }, enemy: () => burst(1700, 1.5, 0.22, 0.13),
  hit: () => { burst(500, 1, 0.12, 0.5); tone(150, 60, 0.12, 0.3); }, wood: () => { burst(700, 3, 0.1, 0.5); tone(210, 110, 0.09, 0.25, 'square'); },
  coin: () => { const f = 1500 + Math.random() * 500; tone(f, f * 0.98, 0.14, 0.05, 'triangle'); tone(f * 1.5, f * 1.48, 0.2, 0.04, 'sine', 0.04); },
  give: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.35, 0.1, 'triangle', i * 0.08)), hurt: () => { tone(200, 70, 0.3, 0.3, 'sawtooth'); burst(300, 0.7, 0.25, 0.5); },
  coinUp: (n) => { const f = 880 * 2 ** ((PENTA[n % 5] + 12 * Math.min(1, Math.floor(n / 5) % 2)) / 12); tone(f, f, 0.12, 0.07, 'triangle'); tone(f * 2, f * 2, 0.18, 0.03, 'sine', 0.03); }, step: () => { burst(420 + Math.random() * 160, 1.4, 0.05, 0.13); }, flip: () => { burst(900, 0.7, 0.3, 0.14); tone(320, 640, 0.18, 0.07, 'triangle'); }, slide: () => burst(1300, 0.5, 0.45, 0.2), stomp: () => { tone(180, 60, 0.16, 0.4); burst(380, 1, 0.12, 0.45); tone(660, 990, 0.12, 0.08, 'triangle', 0.05); },
  splash: () => { burst(700, 0.4, 0.6, 0.5, 'lowpass'); burst(2400, 0.6, 0.35, 0.18); }, power: () => [659, 880, 1175].forEach((f, i) => tone(f, f, 0.25, 0.09, 'triangle', i * 0.07)), shield: () => { tone(900, 300, 0.3, 0.2, 'triangle'); burst(3000, 2, 0.2, 0.2); }, thunder: () => { burst(110, 0.4, 0.95, 0.9, 'lowpass'); setTimeout(() => burst(70, 0.4, 0.95, 0.7, 'lowpass'), 350); },
  win: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, f, i > 5 ? 0.9 : 0.22, 0.12, 'triangle', i * 0.13)),
  jump: () => burst(500, 0.6, 0.25, 0.12), crash: () => { burst(240, 0.5, 0.7, 0.8, 'lowpass'); burst(1200, 0.7, 0.4, 0.4); }, horn: () => [196, 196, 294].forEach((f, i) => tone(f, f * 1.01, i === 2 ? 0.9 : 0.25, 0.14, 'sawtooth', i * 0.3)),
};
function pluck(m) { // corda pizzicata (Karplus-Strong)
  if (cache[m]) return cache[m]; const sr = C.sampleRate, f = 440 * 2 ** ((m - 69) / 12), n = Math.round(sr / f), len = sr * 1.3 | 0, b = C.createBuffer(1, len, sr), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; for (let i = n; i < len; i++) d[i] = (d[i - n] + d[i - n + 1]) * 0.4975; for (let i = 0; i < len; i++) d[i] *= 1 - i / len; return (cache[m] = b);
}
const MEL = [62, 0, 65, 69, 0, 67, 65, 0, 64, 62, 0, 60, 62, 0, 0, 0, 65, 0, 67, 69, 0, 72, 71, 0, 69, 67, 0, 64, 69, 0, 0, 0, 74, 0, 72, 69, 0, 71, 72, 0, 69, 67, 0, 65, 67, 0, 64, 0, 62, 0, 64, 65, 0, 64, 62, 0, 60, 57, 0, 60, 62, 0, 0, 0];
const BAS = [38, 45, 36, 43, 41, 48, 45, 45, 38, 41, 36, 43, 38, 36, 33, 38];
function play(m, t, v) { const s = C.createBufferSource(), g = C.createGain(); s.buffer = pluck(m + key); g.gain.value = v; s.connect(g); g.connect(mus); s.start(t); }
function tick() { if (!C || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + 0.05; while (next < C.currentTime + 0.25) { const i = step % 64, m = MEL[i]; if (m) { play(m, next, 0.6); if (i % 8 === 0) play(m - 5, next, 0.2); } if (i % 4 === 0) { play(BAS[i / 4], next, 0.7); play(BAS[i / 4] + 12, next + 0.17, 0.25); } next += beat; step++; } }
