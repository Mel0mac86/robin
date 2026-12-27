import * as THREE from 'three';
import MODELS from './assets/modelli.json';

// Materiali e modelli fotografici di Poly Haven (CC0), incorporati nella pagina: nessuna richiesta di rete.
// _c colore, _n normali (OpenGL), _p impacchettata: R altezza, G rugosità, B occlusione. Si rigenerano con scripts/materiali.py.
const URLS = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
const url = (n) => URLS[`./assets/${n}.webp`];
export const SETS = Object.keys(URLS).filter((k) => k.endsWith('_c.webp')).map((k) => k.slice(9, -7));
const CARDS = ['foglie', 'aghi', 'felce', 'erba'];
const small = matchMedia('(pointer:coarse)').matches; // telefoni: metà risoluzione, un quarto della memoria

async function tex(name, srgb, card) {
  const im = new Image(); im.src = url(name); await im.decode(); let src = im;
  if (small && !card && im.width > 512) { src = document.createElement('canvas'); src.width = src.height = 512; src.getContext('2d').drawImage(im, 0, 0, 512, 512); }
  const t = new THREE.Texture(src); t.wrapS = t.wrapT = card ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}
export async function loadPhotos(step) {
  const T = {}; await Promise.all([
    ...SETS.map(async (n) => { const [map, normalMap, roughnessMap] = await Promise.all([tex(n + '_c', true), tex(n + '_n'), tex(n + '_p')]); T[n] = { map, normalMap, roughnessMap }; await step(); }),
    ...CARDS.map(async (n) => { T[n] = await tex(n, true, true); }),
  ]); return T;
}
// size: ingombro finale; il modello viene centrato (y: 0 = centro, 1 = appoggiato a terra)
export function model(name, size, foot = 0) {
  const list = [].concat(name).map((n) => MODELS[n]), g = new THREE.BufferGeometry(), P = [], N = [], T = [], I = [];
  for (const m of list) { const o = P.length / 3; for (const v of m.p) P.push(v); for (const v of m.n) N.push(v); for (const v of m.u) T.push(v); for (const v of m.i) I.push(v + o); }
  for (let i = 1; i < T.length; i += 2) T[i] = 1 - T[i]; // glTF ha l'origine in alto
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  g.computeBoundingBox(); const b = g.boundingBox, d = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  g.translate(-c.x, foot ? -b.min.y : -c.y, -c.z); if (size) g.scale(size[0] / d.x, size[1] / d.y, size[2] / d.z); g.normalizeNormals(); return g;
}
