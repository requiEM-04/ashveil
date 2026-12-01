# Will-o'-the-Wisp

Ein Autobattler mit Kriegsbanden in 3D. Im Laden wirbst du Kämpfer aus vier Banden an (Eisenbund, Aschenschwur, Moorwacht, Salzkrone), stellst sie auf deiner Hälfte eines Hex-Rasters auf und schaust zu, wie der Kampf von allein abläuft. Zwei gleiche Kämpfer verschmelzen zu einem stärkeren (★1 → ★2 → ★3), verschiedene Kämpfer einer Bande oder Klasse geben Boni. Ein Feldzug führt über drei Akte mit Wegen, Elitegegnern, Schätzen, Rast und Ereignissen bis zum Boss.

Spielen: https://requiem-04.github.io/will-o-the-wisp/

## Aufbau

- Statische Seite mit Vanilla-ES-Modulen, läuft auf GitHub Pages.
- `js/daten.js`: Banden, Klassen, Kämpfer, Anführer, Relikte, Boni.
- `js/kampf.js`: die Schlacht als feste Simulation (Hex-Raster, Bewegung, Angriffe, Fähigkeiten).
- `js/lauf.js`: Feldzug, Laden, Verschmelzen, Aufstellen, Gegner, Belohnungen, Erfolge.
- `js/hex.js`: Zufall und Hash-Hilfen.
- `js/zeichnen.js`: 3D-Darstellung mit three.js (`vendor/drei.js`), Modelle in `modelle/` (KayKit-Pakete von Kay Lousberg, CC0, siehe `modelle/LIZENZ.txt`, gebaut mit `werkzeuge/assets.mjs`).
- `js/app.js`: Oberfläche, Eingabe, Schleife.
- `js/server.js`: das einzige Modul, das mit Supabase spricht.
- `js/speicher.js`: Spielstand im Browser und in der Cloud, mit Versionskette für alte Stände.

## Daten

Konten sind die Konten der Quizbude (gleiches Supabase-Projekt). Alles von diesem Spiel trägt das Kürzel `wisp`:
Tabellen und Funktionen `wisp_…`, Browser-Schlüssel `wisp.…`, die Anmeldesitzung liegt unter `wisp.auth`.
Migrationen liegen in `werkzeuge/migrationen/` und sind wiederholbar.

## Werkzeuge

- `python3 werkzeuge/release.py <version>`: Version setzen und Cache-Anhänge erneuern.
- `node werkzeuge/test/feldzug.mjs [anzahl] [härte] [bande|-] [log]`: Balance-Test ohne Browser (ein Bot spielt ganze Feldzüge).
- `python3 -m http.server 8765` und dann `python3 werkzeuge/test/spieltest.py`: Spieltest im Browser mit nachgebautem Supabase.
