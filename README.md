# Will-o'-the-Wisp

Du bist ein Irrlicht über einer kleinen Hex-Insel im Nebel. Deine Leute leben von selbst: Sie sammeln Holz, Nahrung und Stein, bauen Hütten und Äcker und bekommen Zuwachs. Ihr Glaube gibt dir Kraft. Damit lichtest du den Nebel, hebst und senkst das Land, lässt Wald wachsen und schützt Felder vor den Nebelwellen. Habt ihr genug beisammen, entzündest du das Leuchtfeuer, und die Insel ist gerettet. Jede Insel bringt Erbe für dauerhafte Stärken im Ahnenhain.

Spielen: https://requiem-04.github.io/will-o-the-wisp/

## Aufbau

- Statische Seite mit Vanilla-ES-Modulen, läuft auf GitHub Pages.
- `js/logik.js`: die Spielregeln ohne Oberfläche (Zustand + Zeit/Aktion → neuer Zustand, eigener Zufall im Zustand).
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
- `node werkzeuge/test/sim.mjs [anzahl] [stufe]`: Balance-Test ohne Browser.
- `python3 -m http.server 8765` und dann `python3 werkzeuge/test/spieltest.py`: Spieltest im Browser mit nachgebautem Supabase.
