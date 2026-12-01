# Will-o'-the-Wisp

Ein ruhiges Aufbauspiel auf einer Hex-Insel im Nebel. Du bist ein Irrlicht. Am Anfang gibt es nur ein Lagerfeuer und zwei Leute. Mit Licht holst du Feld für Feld aus dem Nebel und baust auf jedes Feld, was dort Sinn hat: Holzfäller auf Wald, Acker auf Wiese, Steinbruch auf Fels, Fischersteg auf Wasser, dazu Hütten, Laternen, Lager und Schreine. Nachbarn zählen, Gebäude lassen sich ausbauen, und die Leute laufen sichtbar zwischen Zuhause und Arbeit. Ziel ist die ganze Insel. Ab 30 % gibt es einen Neubeginn mit Erbe für dauerhafte Stärken im Ahnenhain.

Spielen: https://requiem-04.github.io/will-o-the-wisp/

## Aufbau

- Statische Seite mit Vanilla-ES-Modulen, läuft auf GitHub Pages.
- `js/logik.js`: die Spielregeln ohne Oberfläche (Zustand + Zeit/Aktion → neuer Zustand, eigener Zufall im Zustand), Gebäude und Aufgaben für den Anfang.
- `js/welt.js`, `js/hex.js`: Inselerzeugung und Hex-Raster.
- `js/meta.js`: Erbe und Ahnenhain (dauerhafter Fortschritt).
- `js/zeichnen.js`: Canvas-Darstellung.
- `js/app.js`: Oberfläche, Eingabe, Schleife.
- `js/server.js`: das einzige Modul, das mit Supabase spricht.
- `js/speicher.js`: Spielstand im Browser und in der Cloud, mit Versionskette für alte Stände.

## Daten

Konten sind die Konten der Quizbude (gleiches Supabase-Projekt). Alles von diesem Spiel trägt das Kürzel `wisp`:
Tabellen und Funktionen `wisp_…`, Browser-Schlüssel `wisp.…`, die Anmeldesitzung liegt unter `wisp.auth`.
Migrationen liegen in `werkzeuge/migrationen/` und sind wiederholbar.

## Werkzeuge

- `python3 werkzeuge/release.py <version>`: Version setzen und Cache-Anhänge erneuern.
- `node werkzeuge/test/sim.mjs [anzahl] [anleitungFertig 0/1] [minuten]`: Balance-Test ohne Browser (ein Bot baut eine Insel auf).
- `python3 -m http.server 8765` und dann `python3 werkzeuge/test/spieltest.py`: Spieltest im Browser mit nachgebautem Supabase.
