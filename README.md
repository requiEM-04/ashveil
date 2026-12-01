# Will-o'-the-Wisp

Ein ruhiges Aufbauspiel auf einer Hex-Insel im Nebel. Am Anfang gibt es nur ein Lagerfeuer und zwei Leute. Mit Münzen erkundest du Feld für Feld und baust auf jedes Feld, was dort Sinn hat: Holzfäller auf Wald, Acker und Hütten auf Wiese, Steinbruch auf Fels, Fischersteg auf Wasser, dazu Markt, Lager, Brunnen und Rathaus. Münzen kommen vom Lagerfeuer, als Steuern aus bewohnten Hütten und vom Markt. Die Insel besteht aus benannten Regionen; ganz erkundet bringen sie einen Bonus, und jede hat ein besonderes Feld. Ist die Insel ganz erkundet, ziehen die Leute weiter: Es gibt Wissen für die Chronik (eine Karte dauerhafter Stärken), und die nächste Insel wird aus drei Angeboten mit eigenen Merkmalen gewählt.

Spielen: https://requiem-04.github.io/will-o-the-wisp/

## Aufbau

- Statische Seite mit Vanilla-ES-Modulen, läuft auf GitHub Pages.
- `js/logik.js`: die Spielregeln ohne Oberfläche (Zustand + Zeit/Aktion → neuer Zustand, eigener Zufall im Zustand), Gebäude und Aufgaben für den Anfang.
- `js/welt.js`, `js/hex.js`: Inselerzeugung und Hex-Raster.
- `js/meta.js`: Chronik-Karte, Merkmale der Inseln, Erfolge (dauerhafter Fortschritt).
- `js/ton.js`: kleine Töne mit der Web-Audio-API, ohne Dateien.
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
