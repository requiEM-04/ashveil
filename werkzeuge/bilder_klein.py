#!/usr/bin/env python3
"""Kleine Fassungen der Bilder fürs Handy und die Stufe „leicht“ (<name>_k.webp neben <name>.webp). Nach jeder Änderung an den großen laufen lassen:

  python3 werkzeuge/bilder_klein.py [name …]     ohne Namen alle (zwei Minuten)

Werkstoffe (modelle/*/stoffe) und Böden: 512 × 512, so groß wie sie dort auf der Grafikkarte liegen. Laub: 1024.
Effekt-Blätter: Anteil „klein“ aus rollenspiel/js/kampf/bilderbuch.js, je Viertel verkleinert, damit nichts über den Rand läuft.
"""
import glob, os, re, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def auf(im, b, h, art=Image.LANCZOS):
    # Kanäle einzeln: im Alpha steht die Höhe, damit darf Pillow die Farben nicht gewichten
    return Image.merge(im.mode, [k.resize((b, h), art) for k in im.split()]) if im.mode in ('RGB', 'RGBA') else im.resize((b, h), art)


def bild(a):
    p, b, h, guete, viertel = a
    im = Image.open(p); im.load(); ziel = p[:-5] + '_k.webp'
    if viertel:
        im = im.convert('L'); x, y = im.width // 2, im.height // 2; neu = Image.new('L', (b * 2, h * 2))
        for i in (0, 1):
            for j in (0, 1): neu.paste(im.crop((i * x, j * y, i * x + x, j * y + y)).resize((b, h), Image.BOX), (i * b, j * h))
        im = neu.convert('RGB')
    else: im = auf(im, min(b, im.width), min(h, im.height))
    im.save(ziel, quality=guete, method=6, exact=True)
    return os.path.getsize(p), os.path.getsize(ziel)


if __name__ == '__main__':
    da = lambda m: [p for p in sorted(glob.glob(os.path.join(W, m))) if not p.endswith('_k.webp')]
    liste = [(p, 512, 512, 86, False) for p in da('modelle/*/stoffe/*.webp') + da('rollenspiel/texturen/boden/*.webp')]
    liste += [(p, 1024, 1024, 88, False) for p in da('modelle/wald/laub.webp')]
    js = open(os.path.join(W, 'rollenspiel/js/kampf/bilderbuch.js'), encoding='utf8').read()
    for name, sp, ze, b, h, k in re.findall(r"datei: '(\w+)\.webp', sp: (\d+), ze: (\d+), b: (\d+), h: (\d+), klein: ([\d.]+)", js):
        rund = lambda v: int(int(v) * float(k) + 0.5)
        liste.append((os.path.join(W, f'rollenspiel/texturen/effekte/{name}.webp'), int(sp) * rund(b), int(ze) * rund(h), 82, True))
    nur = set(sys.argv[1:])
    if nur: liste = [x for x in liste if os.path.basename(x[0])[:-5] in nur]
    with ProcessPoolExecutor() as ex: m = list(ex.map(bild, liste))
    print(f'{len(m)} Bilder: {sum(x for x, _ in m) / 1e6:.1f} → {sum(y for _, y in m) / 1e6:.1f} MB')
