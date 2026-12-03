# Packt die Oberflächen-Kacheln (je Kachel <name>_farbe.jpg und <name>_rauh.jpg, nahtlos, Graustufen, 128 = neutral)
# in eine Datei für das Spiel: alle Kacheln untereinander, je erst Farbe, dann Rauheit, verkleinert auf 256 × 256.
# Aufruf: python3 werkzeuge/kacheln_packen.py <Ordner mit den Kacheln> modelle/kacheln/kacheln.jpg [256]
# Reihenfolge wie KACHELN in js/kacheln.js
import sys
from PIL import Image

NAMEN = ['wolle', 'leinen', 'leder', 'eisen', 'messing', 'holz', 'knochen', 'haut', 'haar', 'fischgrat', 'sackleinen', 'cord', 'fell']
quelle, ziel = sys.argv[1], sys.argv[2]
groesse = int(sys.argv[3]) if len(sys.argv) > 3 else 256
streifen = Image.new('L', (groesse, groesse * 2 * len(NAMEN)))
for i, n in enumerate(NAMEN):
    for j, art in enumerate(['farbe', 'rauh']):
        b = Image.open(f'{quelle}/{n}_{art}.jpg').convert('L')
        # ganzzahlig im Kasten mitteln: bleibt nahtlos
        if b.size[0] != groesse:
            b = b.reduce(b.size[0] // groesse)
        streifen.paste(b, (0, (i * 2 + j) * groesse))
streifen.save(ziel, quality=90, optimize=True)
