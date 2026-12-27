"""Scarica da Poly Haven (licenza CC0) e prepara i materiali fotografici in src/assets.
Uso: pip install numpy scipy pillow; python3 scripts/materiali.py <cartella-temporanea>"""
import json, os, random, subprocess, sys
import numpy as np
from PIL import Image
from scipy import ndimage

TMP, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'src', 'assets')
os.makedirs(TMP, exist_ok=True)

def curl(url, out):
    if not os.path.exists(out):
        subprocess.run(['curl', '-sSf', '-m', '90', '--retry', '2', '-o', out, url], check=True)
    return out

def maps(asset, res='1k'):
    d = json.load(open(curl(f'https://api.polyhaven.com/files/{asset}', f'{TMP}/{asset}.json')))
    def get(name, mode='RGB'):
        u = d[name][res].get('jpg') or d[name][res]['png']
        return Image.open(curl(u['url'], f'{TMP}/{asset}_{name}_{res}.' + u['url'].rsplit('.', 1)[1])).convert(mode)
    return get, d

save = lambda im, name, q=78: im.save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True)

def pack(get, d, size):  # R altezza, G rugosità, B occlusione
    ch = []
    for k, dv in (('Displacement', 128), ('Rough', 210), ('AO', 255)):
        if k in d: a = np.asarray(get(k, 'F' if k == 'Displacement' else 'L').resize((size, size), Image.LANCZOS), float)
        else: a = np.full((size, size), dv, float)
        if k == 'Displacement' and np.ptp(a) > 1: lo, hi = np.percentile(a, (1, 99)); a = np.clip((a - lo) / (hi - lo), 0, 1) * 255
        ch.append(a.clip(0, 255).astype('uint8'))
    return Image.fromarray(np.dstack(ch))

def tone(im, sat=1, gain=1, tint=(1, 1, 1), flat=0):
    a = np.asarray(im, float); g = a.mean(2, keepdims=True)
    if flat: a = a - ndimage.gaussian_filter(a, (160, 160, 0), mode='wrap') * flat + a.mean((0, 1)) * flat  # toglie le macchie larghe che rivelano la ripetizione
    return Image.fromarray(((g + (a - g) * sat) * gain * np.array(tint)).clip(0, 255).astype('uint8'))

SETS = {  # nome nel gioco: (materiale Poly Haven, lato in pixel, regolazione)
    'acciottolato': ('cobblestone_floor_04', 1024, dict(sat=.8, flat=.6)), 'fango': ('brown_mud_03', 1024, dict(gain=1.25, tint=(1.08, 1, .9), flat=.6)),
    'muschio': ('forest_leaves_02', 1024, dict(sat=.85, gain=1.05, tint=(.9, 1.04, .85), flat=.7)), 'pietra': ('castle_wall_slates', 1024, dict(sat=.8, gain=.95, flat=.4)),
    'mattoni': ('castle_brick_02_red', 1024, dict(sat=.85, flat=.4)), 'intonaco': ('rough_plaster_broken', 1024, dict(sat=.3, gain=1.42, tint=(1.02, 1, .93), flat=.6)),
    'legno': ('old_planks_02', 1024, dict(gain=1.15, tint=(1.12, 1, .86), flat=.4)), 'scandole': ('roof_07', 1024, dict(sat=.9, flat=.6)),
    'paglia': ('thatch_roof_angled', 512, dict(gain=1.75, tint=(1.12, 1.02, .74))), 'corteccia': ('bark_brown_02', 512, dict(sat=.9, gain=.95, flat=.6)),
    'cortecciaPino': ('pine_bark', 512, dict(sat=.7, gain=.9)), 'porta': ('medieval_wood', 512, dict(gain=.95, tint=(1.12, 1, .85))),
}
def surfaces():
    for n, (a, s, t) in SETS.items():
        get, d = maps(a)
        save(tone(get('Diffuse'), **t).resize((s, s), Image.LANCZOS), n + '_c', 74)
        save(get('nor_gl').resize((s, s), Image.LANCZOS), n + '_n', 78); save(pack(get, d, min(s, 512)), n + '_p', 72)
    get, d = maps('rough_linen'); im = np.asarray(get('Diffuse', 'L').resize((512, 512), Image.LANCZOS), float); im = (im / im.mean() * 205).clip(0, 255).astype('uint8')
    save(Image.fromarray(im).convert('RGB'), 'stoffa_c'); save(get('nor_gl').resize((512, 512), Image.LANCZOS), 'stoffa_n'); save(pack(get, d, 256), 'stoffa_p')

def cut(col, alpha, box=None):
    im = col.convert('RGB'); im.putalpha(alpha.resize(im.size)); return im.crop(box) if box else im
def pieces(im, least):  # ritagli separati dell'atlante
    a = np.asarray(im)[:, :, 3] > 90; lab, _ = ndimage.label(ndimage.binary_dilation(a, iterations=2)); out = []
    for i, s in enumerate(ndimage.find_objects(lab)):
        if (lab[s] == i + 1).sum() < least: continue
        p = np.asarray(im)[s].copy(); p[:, :, 3] = np.where(lab[s] == i + 1, p[:, :, 3], 0); out.append(Image.fromarray(p))
    return out
def solid(im, name, q=80, k=1):  # il colore continua sotto la trasparenza: niente aloni ai bordi
    a = np.asarray(im).copy(); lab, n = ndimage.label(a[:, :, 3] > 60); big = np.bincount(lab.ravel()) > 260; a[:, :, 3] = np.where(big[lab] | (lab == 0), a[:, :, 3], 0); m = a[:, :, 3] > 225; i = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); a[:, :, :3] = (a[:, :, :3][tuple(i)] * k).clip(0, 255); save(Image.fromarray(a), name, q)
def paste(cv, p, x, y, ang, h, k=1):  # base del pezzo in (x, y), punta verso l'angolo; cv ha 200 pixel di margine
    p = p.resize((max(2, round(p.width * h / p.height)), round(h)), Image.LANCZOS); a = np.asarray(p, float).copy(); a[:, :, :3] = (a[:, :, :3] * k).clip(0, 255); p = Image.fromarray(a.astype('uint8'))
    q = Image.new('RGBA', (p.width, p.height * 2)); q.paste(p, (0, 0)); q = q.rotate(ang, Image.BICUBIC, expand=True); X, Y = round(x + 200 - q.width / 2), round(y + 200 - q.height / 2)
    if X >= 0 and Y >= 0 and X + q.width <= cv.width and Y + q.height <= cv.height: cv.alpha_composite(q, (X, Y))
canvas = lambda n=768: Image.new('RGBA', (n + 400, n + 400))
inner = lambda cv, s=512: cv.crop((200, 200, cv.width - 200, cv.height - 200)).resize((s, s), Image.LANCZOS)

def cards():
    R = random.Random(5); from math import cos, sin, pi, degrees
    get, d = maps('island_tree_02'); lv = pieces(cut(get('leaves_diff'), get('leaves_alpha', 'L')), 3000)
    cv = canvas(); N = 46
    for t in range(N):
        a = R.random() * 2 * pi; L = R.uniform(170, 330); w = R.uniform(-1.2, 1.2) + a; e = R.uniform(0, 90); sx, sy = 384 + cos(w) * e, 384 + sin(w) * e
        for i in range(9):
            f = .15 + i / 9 * .85; side = 1 if i % 2 else -1; b = a + side * R.uniform(.4, 1.1)
            paste(cv, R.choice(lv), sx + cos(a) * L * f, sy + sin(a) * L * f, -degrees(b) - 90, R.uniform(62, 92), (.42 + t / N * .55) * R.uniform(.85, 1.1))
    solid(inner(cv), 'foglie', k=1.45)
    get, d = maps('fir_tree_01'); tw = sorted(pieces(cut(get('twig_diff'), get('twig_alpha', 'L')), 5000), key=lambda p: -p.height)
    tw = [p for p in tw if .7 < p.width / p.height < 1.2 and p.width > 240]; print('rametti', [p.size for p in tw]); cv = canvas()
    for i in range(64):
        f = i / 64; side = 1 if i % 2 else -1; paste(cv, tw[i % len(tw)], 384 + side * R.uniform(0, 170) * (1 - f * .8), -10 + f * 600, 180 + side * (58 - f * 45), R.uniform(230, 310) * (1.02 - f * .25), R.uniform(.6, 1.1))
    solid(inner(cv), 'aghi', k=1.5)
    get, d = maps('jacaranda_tree'); fr = max(pieces(cut(get('leaves_diff'), get('leaves_alpha', 'L')), 5000), key=lambda p: p.width * p.height).rotate(90, expand=True); solid(fr.resize((256, 512), Image.LANCZOS), 'felce', k=1.1)
    get, d = maps('grass_medium_01'); g = cut(get('Diffuse'), get('Alpha', 'L'))
    tf = [g.crop(b) for b in ((200, 765, 480, 896), (595, 775, 806, 870), (20, 895, 205, 996), (245, 905, 510, 1000), (590, 895, 805, 1008))]; cv = Image.new('RGBA', (512, 384))
    for i in range(16): p = tf[i % 5]; k = R.uniform(.8, 1.25) * 250 / p.width; f = 1 - i / 16 * .55; p = p.resize((int(p.width * k), int(p.height * k * R.uniform(1.6, 2.5) * f)), Image.LANCZOS); cv.alpha_composite(p, (R.randint(0, max(0, 512 - p.width)), max(0, 384 - p.height)))
    solid(cv, 'erba', k=1.7)

MODELS = {'botte': ('wine_barrel_01', 512), 'cassa': ('wooden_crate_01', 512), 'forziere': ('treasure_chest', 512), 'sasso': ('rock_moss_set_01', 1024), 'tronco': ('dead_tree_trunk_02', 512), 'ceppo': ('tree_stump_01', 512)}
def models():
    for n, (a, s) in MODELS.items():
        get, d = maps(a); g = d['gltf']['1k']['gltf']; curl(g['url'], f'{TMP}/{a}.gltf')
        for k, v in g['include'].items():
            if k.endswith('.bin'): curl(v['url'], f'{TMP}/{a}.bin')
        save(get('Diffuse').resize((s, s), Image.LANCZOS), n + '_c', 74); save(get('nor_gl').resize((s, s), Image.LANCZOS), n + '_n', 76); save(pack(get, d, 256), n + '_p', 72)

for f in (sys.argv[2:] or ['surfaces', 'cards', 'models']): globals()[f]()
