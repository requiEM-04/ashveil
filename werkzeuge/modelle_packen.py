#!/usr/bin/env python3
"""Modelle (GLB) kleiner machen, ohne dass man es sieht. Der Browser entpackt sie in rollenspiel/js/entpacken.js.

  python3 werkzeuge/modelle_packen.py modelle/wadi/neu.glb …      packen (schon gepackte bleiben, wie sie sind)
  python3 werkzeuge/modelle_packen.py --alle                      alles packen, was nur das neue Spiel lädt
  python3 werkzeuge/modelle_packen.py --entpacken <datei> <ziel>  wieder eine gewöhnliche GLB daraus machen (für Blender und Skripte)

Drei Schritte:
1. Kommazahlen auf das runden, was man sehen kann (Lage 0,1 mm, Normalen 0,1 Grad). Aufbau, Reihenfolge und Datentypen bleiben gleich.
2. Je Puffer den Unterschied zum vorigen Eintrag nehmen und die Bytes nach ihrer Stelle sortieren, dann gzip.
3. Figuren und Gegner: Bilder liegen als eigene Dateien daneben. Große heißen <modell>_<bild>_g.webp und haben eine kleine Fassung _k.webp,
   die „leicht“ und das Handy statt der großen laden.
"""
import glob, gzip, io, json, os, re, struct, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KENNUNG = b'APK1'
CS = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
NT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
BITS = {'POSITION': 15, 'NORMAL': 10, 'TANGENT': 10, 'TEXCOORD_0': 14, 'TEXCOORD_1': 14, 'WEIGHTS_0': 10, 'COLOR_0': 10, 'MORPH': 11, 'CLIP': 15}   # Stellen der Mantisse
HELDEN = {'krieger', 'magier', 'schuetze', 'schurkin', 'gefaess', 'brueckenbrecher', 'fliegenmaske', 'glockenleib56', 'kanonentraeger', 'siegelkoloss', 'wassertraeger', 'konstrukt', 'ankertraeger'}   # klein = 1024 statt 768 oder 512
# Diese Ordner lädt nur das neue Spiel. In waffen/ liegen auch Modelle des alten Spiels, das nicht entpacken kann
ALLE = ['clips/*.glb', 'elbfurt/*.glb', 'wadi/*.glb', 'fjord/*.glb', 'figuren56/*.glb', 'gegner/*.glb', 'schmal/**/*.glb', 'wald/*.glb', 'welt/*.glb', 'logo/*.glb',
        'waffen/*56.glb', 'waffen/buch_guertel.glb', 'waffen/zauberbuch_v2.glb', 'waffen/pistole_v3.glb']
BILDER_DANEBEN = re.compile(r'modelle/(figuren56|gegner)/[^/]+\.glb$')


def lesen(b):
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    rest = b[20 + n:]
    return j, (bytearray(rest[8:8 + struct.unpack('<I', rest[:4])[0]]) if len(rest) >= 8 else bytearray())


def schreiben(j, bin_):
    js = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    bin_ = bytes(bin_) + b'\0' * (-len(bin_) % 4)
    return struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_, 12 + 8 + len(js) + 8


def rollen(j):
    r = {}
    for m in j.get('meshes', []):
        for p in m['primitives']:
            for k, v in p['attributes'].items(): r[v] = k
            if 'indices' in p: r[p['indices']] = 'INDEX'
            for t in p.get('targets', []):
                for v in t.values(): r.setdefault(v, 'MORPH')
    for a in j.get('animations', []):
        for s in a['samplers']: r[s['output']] = 'CLIP'
    for s in j.get('skins', []): r[s.get('inverseBindMatrices')] = 'KNOCHEN'
    return r


def runden(u, bits):
    weg = 23 - bits
    v = (u + np.uint32(1 << (weg - 1))) & ~np.uint32((1 << weg) - 1)
    return np.where((u & 0x7f800000) == 0x7f800000, u, v)


def bilder_heraus(j, bin_, pfad):
    from PIL import Image
    name, ordner = os.path.basename(pfad)[:-4], os.path.dirname(pfad)
    weg = set()
    for i, im in enumerate(j.get('images', [])):
        if 'bufferView' not in im: continue
        bv = j['bufferViews'][im['bufferView']]
        o = bv.get('byteOffset', 0); roh = bytes(bin_[o:o + bv['byteLength']])
        bild = Image.open(io.BytesIO(roh)); w = max(bild.size)
        held, glut = name in HELDEN or name.split('_')[0] in HELDEN, (im.get('name') or '').endswith('_glut')      # krieger_feuer …: Fassung je Element, _glut: Leuchten und Adern
        gross = (w > 1024 if held and not glut else w > 512) and not (im.get('name') or '').startswith('Haar')   # Haare: eigene Stufen, figuren56.js
        endung = {'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png'}[im.get('mimeType', 'image/png')]
        stamm = f"{name}_{re.sub(r'[^A-Za-z0-9]+', '-', im.get('name') or 'bild%d' % i)}"
        datei = f"{stamm}{'_g' if gross else ''}.{endung}"
        open(os.path.join(ordner, datei), 'wb').write(roh)
        if gross:
            ziel = 512 if glut else 1024 if held else 768 if w > 1024 else 512
            klein = bild.resize((round(bild.width * ziel / w), round(bild.height * ziel / w)), Image.LANCZOS)
            klein.save(os.path.join(ordner, stamm + '_k.webp'), quality=90, method=6)
        weg.add(im.pop('bufferView')); im['uri'] = datei
    if not weg: return j, bin_
    neu, wo, views = bytearray(), {}, []
    for i, bv in enumerate(j['bufferViews']):
        if i in weg: continue
        o = bv.get('byteOffset', 0); neu += b'\0' * (-len(neu) % 4)
        wo[i] = len(views); d = bin_[o:o + bv['byteLength']]; bv['byteOffset'] = len(neu); neu += d; views.append(bv)
    j['bufferViews'] = views
    for a in j['accessors']:
        if 'bufferView' in a: a['bufferView'] = wo[a['bufferView']]
        if 'sparse' in a:
            for k in ('indices', 'values'): a['sparse'][k]['bufferView'] = wo[a['sparse'][k]['bufferView']]
    j['buffers'][0]['byteLength'] = len(neu)
    return j, neu


def ebenen(d, zeilen, schritt, breite):
    """Unterschied zum vorigen Eintrag (breite Bytes je Zahl), dann Byte für Byte sortiert"""
    a = np.frombuffer(d, dtype={1: 'u1', 2: '<u2', 4: '<u4'}[breite]).reshape(zeilen, schritt // breite)
    u = a.copy(); u[1:] = a[1:] - a[:-1]
    if breite > 1:
        s = u.astype({2: 'i2', 4: 'i4'}[breite]); u = ((s << 1) ^ (s >> (breite * 8 - 1))).astype(u.dtype)   # kleine Schritte zurück bleiben klein
    return u.view('u1').reshape(zeilen, schritt).T.tobytes()


def packen(pfad):
    b = open(pfad, 'rb').read()
    if b[:4] != b'glTF': return pfad, len(b), len(b)
    j, bin_ = lesen(b)
    if any('uri' in x for x in j.get('buffers', [])): return pfad, len(b), len(b)
    if BILDER_DANEBEN.search(pfad.replace(os.sep, '/')): j, bin_ = bilder_heraus(j, bin_, pfad)
    r = rollen(j); a = np.frombuffer(bytes(bin_) + b'\0' * (-len(bin_) % 4), 'u1').copy(); je = {}
    for i, A in enumerate(j.get('accessors', [])):
        if 'bufferView' not in A: continue
        bv = j['bufferViews'][A['bufferView']]; o = bv.get('byteOffset', 0) + A.get('byteOffset', 0); n = NT[A['type']]
        je.setdefault(A['bufferView'], []).append((A, r.get(i)))
        if A['componentType'] == 5126 and r.get(i) in BITS and 'byteStride' not in bv and o % 4 == 0:
            z = a[o:o + A['count'] * n * 4].view('<u4'); z[:] = runden(z, BITS[r[i]])
    glb, start = schreiben(j, a.tobytes()); aus = bytearray(glb); tafel = []
    for k, l in je.items():
        bv = j['bufferViews'][k]; A = l[0][0]; c = CS[A['componentType']]; s = bv.get('byteStride') or c * NT[A['type']]
        if len({(x['componentType'], x['type']) for x, _ in l}) > 1 and 'byteStride' not in bv: s = c = 1
        o = start + bv.get('byteOffset', 0); n = bv['byteLength'] // s
        if n < 8 or s > 255: continue
        d = glb[o:o + n * s]; wahl = [(len(gzip.compress(e, 6)), w, e) for w in (1, 2, 4) if s % w == 0 and (w == 1 or c == w) for e in [ebenen(d, n, s, w)]]
        g, w, e = min(wahl)
        if g < len(gzip.compress(d, 6)): aus[o:o + n * s] = e; tafel.append([o, n, s, w])
    t = json.dumps(tafel, separators=(',', ':')).encode()
    fertig = gzip.compress(KENNUNG + struct.pack('<I', len(t)) + t + bytes(aus), 9, mtime=0)
    assert zurueck(fertig) == glb, pfad
    open(pfad, 'wb').write(fertig)
    return pfad, len(b), len(fertig)


def zurueck(b):
    if b[:2] != b'\x1f\x8b': return b
    b = gzip.decompress(b); assert b[:4] == KENNUNG
    n = struct.unpack('<I', b[4:8])[0]; tafel = json.loads(b[8:8 + n]); a = np.frombuffer(b[8 + n:], 'u1').copy()
    for o, n, s, w in tafel:
        t = {1: 'u1', 2: '<u2', 4: '<u4'}[w]; u = np.ascontiguousarray(a[o:o + n * s].reshape(s, n).T).view(t)
        if w > 1: u = (u >> 1) ^ (0 - (u & 1)).astype(u.dtype)
        a[o:o + n * s] = np.cumsum(u, axis=0, dtype=u.dtype).view('u1').reshape(-1)
    return a.tobytes()


def verzeichnis():
    """Welche Bilder gehören zu welcher Figur (zum Vorladen, einstieg.js)"""
    o = os.path.join(WURZEL, 'modelle/figuren56'); v = {}
    for p in sorted(glob.glob(o + '/*.glb')):
        g = zurueck(open(p, 'rb').read()); v[os.path.basename(p)[:-4]] = [i['uri'] for i in lesen(g)[0].get('images', []) if 'uri' in i]
    open(o + '/bilder.json', 'w').write(json.dumps(v, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    arg = sys.argv[1:]
    if arg[:1] == ['--entpacken']: open(arg[2], 'wb').write(zurueck(open(arg[1], 'rb').read())); sys.exit()
    liste = sorted({p for m in ALLE for p in glob.glob(os.path.join(WURZEL, 'modelle', m), recursive=True)}) if arg == ['--alle'] else [os.path.abspath(p) for p in arg]
    if not liste: sys.exit(__doc__)
    vor = nach = 0
    with ProcessPoolExecutor() as ex:
        for p, x, y in ex.map(packen, liste):
            vor += x; nach += y
            if len(liste) < 20: print(f'{x / 1e6:6.2f} → {y / 1e6:5.2f} MB  {os.path.relpath(p, WURZEL)}')
    verzeichnis()
    print(f'{len(liste)} Modelle: {vor / 1e6:.1f} → {nach / 1e6:.1f} MB')
