# Will-o'-the-Wisp

Ein rundenbasiertes Inselreich. Die Insel besteht aus unregelmäßigen Regionen (Wiese, Wald, Fels, See), das meiste liegt im Nebel. Jede Runde gibt es drei Aktionen: erkunden, besiedeln, bauen, ausbauen, mit Siedlern verhandeln oder Räuber vertreiben. Am Rundenende wird geerntet, gegessen und geheizt; die Jahreszeiten verlangen Vorräte für den Winter. Ziel ist es, die Insel in möglichst wenigen Runden zu vereinen. Danach gibt es Wissen für die Chronik (eine Karte dauerhafter Stärken), und die nächste Insel wird aus drei Angeboten mit eigenen Merkmalen gewählt.

Spielen: https://requiem-04.github.io/will-o-the-wisp/

## Aufbau

- Statische Seite mit Vanilla-ES-Modulen, läuft auf GitHub Pages.
- `js/regeln.js`: die Spielregeln ohne Oberfläche (Aktionen, Rundenende mit Vorschau, Jahreszeiten, Siedler, Räuber, Wissen).
- `js/karte.js`: Inselerzeugung aus dem Seed (Voronoi-Regionen mit gewellten Grenzen, Gelände, besondere Orte, Lager).
- `js/hex.js`: Zufall und Hash-Hilfen.
- `js/meta.js`: Chronik-Karte, Merkmale der Inseln, Erfolge (dauerhafter Fortschritt).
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
- `node werkzeuge/test/sim.mjs [anzahl] [insel] [maxRunden]`: Balance-Test ohne Browser (ein Bot spielt eine Insel Runde für Runde).
- `python3 -m http.server 8765` und dann `python3 werkzeuge/test/spieltest.py`: Spieltest im Browser mit nachgebautem Supabase.
