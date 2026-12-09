// Töne: Aus-Schalter und Lautstärke für alle Effekt-Töne (Synth aus js/klang.js, Dateien aus kampf/toene_datei.js
// und die Zauber-Töne aus kampf/zauberbild.js mit eigenem Ausgang). Gemerkt in ashveil.toene, gilt in Pause und Hauptmenü.
import { klangEinstellen } from '../../js/klang.js?v=n0.33';

const SCHLUESSEL = 'ashveil.toene';
// Stufe → [Lautstärke für klang.js (0..1, Kurve dort), Pegel für das Zauberbild (bisher fest 0,7)]
const STUFEN = { aus: [0, 0], leise: [0.3, 0.3], normal: [0.5, 0.7], laut: [0.75, 1.05] };

export function tonLesen() {
  try { const w = localStorage.getItem(SCHLUESSEL); return w in STUFEN ? w : 'normal'; } catch (e) { return 'normal'; }
}
export function tonMerken(w) {
  if (!(w in STUFEN)) return;
  try { localStorage.setItem(SCHLUESSEL, w); } catch (e) { /* ohne Speicher */ }
}
// zauberbild optional (im Hauptmenü gibt es noch keins)
export function tonAnwenden(w = tonLesen(), zauberbild = null) {
  const [laut, zb] = STUFEN[w] || STUFEN.normal;
  klangEinstellen({ toene: w !== 'aus', lautstaerke: laut });
  if (zauberbild) zauberbild.laut = zb;
}
