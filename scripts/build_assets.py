"""Genera los recursos de Trail Scanner a partir del material original del proyecto.

Uso: python3 scripts/build_assets.py --fotos <carpeta fotos originales> --gpx <miradorCuernos.gpx>
        --kml <doc.kml> --poi <convertcsv.csv> --modelo public/models/trailscanner.onnx [--detect <floresypumas_detect>]

- Fotos de especies optimizadas (800 px) en public/assets/species/
- Galeria de referencia para el reconocimiento por similitud (public/models/gallery.*)
- Geometria real del sendero Mirador Cuernos en src/geo/miradorCuernos.ts
"""
import argparse, csv, json, math, os, random, re
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageEnhance, ImageOps

FOTO_A_ESPECIE = {
    '7camisas': 'siete-camisas', '7males': 'siete-males', 'Arjona': 'arjona', 'Arvejilla': 'arvejilla',
    'Azorella monantha': 'azorella', 'Blanquita': 'blanquita', 'CalafateEnano': 'calafate-enano',
    'Campanilla': 'campanilla', 'Capachito': 'capachito', 'Cerastium': 'cerastium', 'Chaura': 'chaura',
    'Chinita': 'chinita', 'Estrellita': 'estrellita', 'FlorViento': 'flor-viento', 'Geranium': 'geranio',
    'Guanaco': 'guanaco', 'HCuncuna': 'cuncuna', 'MataBarrosa': 'mata-barrosa', 'Notro': 'notro',
    'Nudito': 'nudito', 'OrqPorce': 'orq-porcelana', 'OrqVL': 'orq-verde-limon', 'SiempreViva': 'siempreviva',
    'bacaris': 'baccharis', 'cadillo': 'cadillo', 'donDiego': 'don-diego', 'paramela': 'paramela',
    'purpurea': 'purpurea', 'viola': 'viola-bosque', 'zapatito': 'zapatito',
}
S = 416

def letterbox(im):
    w, h = im.size; r = min(S / w, S / h); nw, nh = round(w * r), round(h * r)
    c = Image.new('RGB', (S, S), (114, 114, 114)); c.paste(im.resize((nw, nh), Image.BILINEAR), ((S - nw) // 2, (S - nh) // 2))
    return (np.asarray(c, dtype=np.float32) / 255).transpose(2, 0, 1)[None]

def variantes(im, n, rng):
    w, h = im.size; out = [im]
    for _ in range(n):
        s = rng.uniform(0.45, 0.9); cw, ch = int(w * s), int(h * s)
        x, y = rng.randint(0, w - cw), rng.randint(0, h - ch); c = im.crop((x, y, x + cw, y + ch))
        if rng.random() < .5: c = c.transpose(Image.FLIP_LEFT_RIGHT)
        c = ImageEnhance.Brightness(c).enhance(rng.uniform(.75, 1.25)); c = ImageEnhance.Color(c).enhance(rng.uniform(.8, 1.2))
        out.append(c)
    return out

def fotos_y_galeria(carpeta, modelo, raiz, detect=None):
    import onnxruntime as ort
    sess = ort.InferenceSession(modelo, providers=['CPUExecutionProvider'])
    rng = random.Random(7); emb, labels = [], []
    os.makedirs(f'{raiz}/public/assets/species', exist_ok=True)
    for f in sorted(os.listdir(carpeta)):
        if not f.lower().endswith('.jpg'): continue
        sid = FOTO_A_ESPECIE[f.rsplit('-2', 1)[0]]
        im = ImageOps.exif_transpose(Image.open(os.path.join(carpeta, f))).convert('RGB')
        web = im.copy(); web.thumbnail((800, 800)); web.save(f'{raiz}/public/assets/species/{sid}.jpg', quality=78, optimize=True, progressive=True)
        im.thumbnail((1024, 1024))
        for v in variantes(im, 15, rng):
            emb.append(sess.run(['embedding'], {'images': letterbox(v)})[0][0]); labels.append(sid)
    # Recortes de las imagenes del entrenamiento "floresypumas" (clases sin foto propia y refuerzo de las demas).
    if detect:
        C2S = [None, 'zapatito', 'amancay', 'chilco', 'gota-de-sangre', 'notro', 'orq-litoral', 'orq-porcelana', 'puma', 'puma']
        for f in sorted(os.listdir(detect)):
            im = Image.open(os.path.join(detect, f)).convert('RGB')
            o, _ = sess.run(None, {'images': letterbox(im)}); o = o[0]; sc = o[:, 4:5] * o[:, 5:]
            k = int(sc.max(1).argmax()); c = int(sc[k].argmax())
            if sc[k, c] < 0.5 or not C2S[c]: continue
            r = min(S / im.width, S / im.height); px, py = (S - im.width * r) / 2, (S - im.height * r) / 2
            x, y, w, h = o[k, :4]; x, y, w, h = (x - px) / r, (y - py) / r, w / r, h / r
            f_ = 0.12  # recorte interior: evita las lineas de las cajas dibujadas en esas imagenes
            crop = im.crop((max(0, x - w / 2 + f_ * w), max(0, y - h / 2 + f_ * h), min(im.width, x + w / 2 - f_ * w), min(im.height, y + h / 2 - f_ * h)))
            emb.append(sess.run(['embedding'], {'images': letterbox(crop)})[0][0]); labels.append(C2S[c])
    e = np.array(emb, dtype=np.float32)
    q = np.clip(np.round(e * 127 / np.abs(e).max(1, keepdims=True)), -127, 127).astype(np.int8)
    q.tofile(f'{raiz}/public/models/gallery.bin')
    json.dump({'dim': int(e.shape[1]), 'labels': labels}, open(f'{raiz}/public/models/gallery.json', 'w'))
    print('galeria', q.shape)

def hav(a, b):
    dl = math.radians(b[0] - a[0]); dn = math.radians(b[1] - a[1])
    x = math.sin(dl / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(dn / 2) ** 2
    return 6371000 * 2 * math.asin(math.sqrt(x))

def geometria(gpx, kml, poi, raiz):
    r = ET.parse(gpx).getroot(); ns = r.tag.split('}')[0][1:]
    pts = [(float(p.get('lat')), float(p.get('lon')), float(p.findtext(f'{{{ns}}}ele', '0'))) for p in r.iter(f'{{{ns}}}trkpt')]
    pois = {x['name']: (float(x['latitude']), float(x['longitude'])) for x in csv.DictReader(open(poi)) if x['geometry'] == 'Point'}
    mir = pois['Mirador Cuernos']; salto = pois['Salto Grande']
    # El GPX es ida y vuelta: se usa la ida hasta el punto mas cercano al mirador.
    k = min(range(len(pts)), key=lambda i: hav(pts[i], mir)); ida = pts[:k + 1]
    cum = [0.0]
    for a, b in zip(ida, ida[1:]): cum.append(cum[-1] + hav(a, b))
    total = cum[-1]
    ele = np.convolve([p[2] for p in ida], np.ones(25) / 25, mode='valid')
    subida = float(np.clip(np.diff(ele), 0, None).sum())
    js = min(range(len(ida)), key=lambda i: hav(ida[i], salto))
    lat0 = sum(p[0] for p in ida) / len(ida); kx = math.cos(math.radians(lat0))
    lats = [p[0] for p in ida]; lons = [p[1] for p in ida]
    W, H, M = 360, 200, 26
    spanx = (max(lons) - min(lons)) * kx; spany = max(lats) - min(lats)
    sc = min((W - 2 * M) / spanx, (H - 2 * M) / spany); cx = (max(lons) + min(lons)) / 2; cy = (max(lats) + min(lats)) / 2
    proj = lambda la, lo: (W / 2 + (lo - cx) * kx * sc, H / 2 - (la - cy) * sc)
    dentro = lambda x, y: -40 < x < W + 40 and -40 < y < H + 40
    def d_path(seq, paso=1):
        xy = [proj(la, lo) for la, lo in seq[::paso]] + [proj(*seq[-1])]
        return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in xy)
    path = d_path([(p[0], p[1]) for p in ida], 4)
    contexto = []
    kr = ET.parse(kml).getroot(); kn = '{http://www.opengis.net/kml/2.2}'
    for pm in kr.iter(kn + 'Placemark'):
        for ls in pm.iter(kn + 'LineString'):
            c = [tuple(map(float, t.split(',')[:2])) for t in ls.findtext(kn + 'coordinates').split()]
            seq = [(la, lo) for lo, la in c]
            if len(seq) > 1 and any(dentro(*proj(*s)) for s in seq): contexto.append(d_path(seq))
    for x in csv.DictReader(open(poi)):
        if x['geometry'] == 'LineString' and x['name'].startswith('Ruta Vehicular'):
            nums = [float(v) for v in x['coordinates'].split(',') if v.strip()]
            seq = [(nums[i + 1], nums[i]) for i in range(0, len(nums) - 2, 3)]
            if any(dentro(*proj(*s)) for s in seq): contexto.append(d_path(seq))
    marcas = []
    for n, (la, lo) in pois.items():
        x, y = proj(la, lo)
        if 0 < x < W and 0 < y < H: marcas.append({'name': n, 'x': round(x, 1), 'y': round(y, 1)})
    horas = round((total / 1000) / 3.0 + subida / 600, 2)
    out = {
        'km': round(total / 1000, 1), 'climb': round(subida), 'hours': horas, 'path': path, 'context': contexto, 'pois': marcas,
        'waypoints': [{'name': 'Inicio (Pudeto)', 'at': 0}, {'name': 'Salto Grande', 'at': round(cum[js] / total, 3)}, {'name': 'Mirador Cuernos', 'at': 1}],
        'start': [round(ida[0][0], 5), round(ida[0][1], 5)], 'end': [round(mir[0], 5), round(mir[1], 5)],
        'line': [[round(p[0], 5), round(p[1], 5)] for p in ida[::6]],
    }
    with open(f'{raiz}/src/geo/miradorCuernos.ts', 'w') as f:
        f.write('// Generado por scripts/build_assets.py desde miradorCuernos.gpx, senderos_torres_del_paine.kmz y convertcsv.csv\n')
        f.write('export const miradorCuernos = ' + json.dumps(out, ensure_ascii=False) + ' as const;\n')
    print('sendero', out['km'], 'km', out['climb'], 'm', len(contexto), 'tramos de contexto', [m['name'] for m in marcas])

if __name__ == '__main__':
    a = argparse.ArgumentParser()
    for k in ['fotos', 'gpx', 'kml', 'poi', 'modelo']: a.add_argument('--' + k, required=True)
    a.add_argument('--detect', help='carpeta floresypumas_detect (opcional)')
    a.add_argument('--raiz', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    o = a.parse_args()
    geometria(o.gpx, o.kml, o.poi, o.raiz)
    fotos_y_galeria(o.fotos, o.modelo, o.raiz, o.detect)
