# Ashveil

Rundenbasierte Gefechte im Niemandsland zwischen 1700 und 1930. Du wählst eine von vier Rubriken (das Regiment der Stillen Trommel, die Feldscher von St. Lazarus, Hallgrund & Söhne, der Gelbe Atem) und eine ihrer drei Banden, wirbst Kämpfer an, rüstest sie aus und führst sie in einem Feldzug über drei Akte. Im Gefecht sind beide Seiten abwechselnd mit je einer Figur dran: laufen und eine Aktion, geworfen wird mit 2W6.

Spielen: https://requiem-04.github.io/ashveil/ (das neue Spiel aus `rollenspiel/`, die Startseite leitet dorthin weiter)

- Altes Spiel: https://requiem-04.github.io/ashveil/klassik.html
- Lore-Karte „Das Niemandsland“: https://requiem-04.github.io/ashveil/karte.html (aus dem neuen Hauptmenü erreichbar). Die Chronik als Scrollytelling über dem Kartenblock: `js/chronik.js`, `js/chronik-szene.js`, `css/chronik.css`; Karte und Texte aus `modelle/weltkarte/`, Szenen je Ereignis (Blender-Standbilder in Tiefen-Ebenen) aus `modelle/szenen/<id>/`.

## Aufbau

- Statische Seite mit Vanilla-ES-Modulen, läuft auf GitHub Pages.
- `js/welt.js`: Rubriken, Banden, Charaktere, Ausrüstung. Nur Daten.
- `js/regeln.js`: das Gefecht (Hexfeld, Schlachtfelder, Bewegung, Proben, Schaden, Zustände, Gas), deterministisch über einen Zufallsstand.
- `js/ki.js`: die Gegner-KI.
- `js/feldzug.js`: Feldzug, Lager, Karte, Gegner, Beute, Verwundung, Erfahrung.
- `js/ruestung.js`, `js/backen.js`: Figuren aus Modellteilen und Ausrüstung bauen und zusammenfassen.
- `js/feld.js`: das Schlachtfeld in 3D. `js/zeichnen.js`: Bühne, Figuren, Effekte, Porträts, Vitrine, Symbole.
- `js/app.js`, `js/lager.js`, `js/kampfui.js`, `js/lore.js`, `js/oberflaeche.js`: Oberfläche.
- `js/server.js`: das einzige Modul, das mit Supabase spricht. `js/speicher.js`: Spielstand im Browser und in der Cloud.
- Modelle in `modelle/` (Quaternius, CC0, siehe `modelle/LIZENZ.txt`), Schriften in `schrift/` (OFL), three.js gebündelt in `vendor/drei.js`.

## Daten

Konten sind die Konten der Quizbude (gleiches Supabase-Projekt). Alles von diesem Spiel trägt das Kürzel `wisp`:
Tabellen und Funktionen `wisp_…`, Browser-Schlüssel `wisp.…`, die Anmeldesitzung liegt unter `wisp.auth`.
Migrationen liegen in `werkzeuge/migrationen/` und sind wiederholbar.

## Werkzeuge

- `python3 werkzeuge/release.py <version>`: Version setzen und Cache-Anhänge erneuern.
- `node werkzeuge/assets.mjs <quelle> modelle/figuren`: Figurenmodelle zusammenstellen.
- `SEED=1 node werkzeuge/test/gefecht.mjs [anzahl] [budget]`: KI gegen KI, Siegquoten pro Bande.
- `python3 -m http.server 8765` und dann `python3 werkzeuge/test/spieltest.py`: Spieltest im Browser mit nachgebautem Supabase.
- `werkzeuge/test/buehne.html`, `figuren.html`, `teile.html`: Prüfseiten für Schlachtfeld, Figuren und Ausrüstungssymbole.
