// Töne: Aus-Schalter und stufenlose Lautstärke für alle Effekt-Töne (Synth aus js/klang.js, Dateien aus kampf/toene_datei.js
// und die Zauber-Töne aus kampf/zauberbild.js mit eigenem Ausgang). Gemerkt in ashveil.toene (an/aus) und ashveil.lautstaerke
// (0 … 1), gilt in Pause und Hauptmenü. Kräftige Kette (klang.js stark): Rückmeldung 09.12. „viel zu leise“.
import { klangEinstellen } from '../../js/klang.js?v=n0.109';

const AN = 'ashveil.toene', LAUT = 'ashveil.lautstaerke';
// alte Stufen (bis n0.42) als Startwert des Reglers
const ALT = { leise: 0.45, normal: 0.8, laut: 1 };
export const LAUT_START = 0.8;
const klemm = x => Math.max(0, Math.min(1, x));

// → { an, laut }
export function tonLesen() {
  let w = null, l = NaN;
  try { w = localStorage.getItem(AN); l = parseFloat(localStorage.getItem(LAUT)); } catch (e) { /* ohne Speicher */ }
  if (!Number.isFinite(l)) l = ALT[w] ?? LAUT_START;
  return { an: w !== 'aus', laut: klemm(l) };
}
export function tonMerken({ an, laut }) {
  try {
    if (an != null) localStorage.setItem(AN, an ? 'an' : 'aus');
    if (laut != null) localStorage.setItem(LAUT, klemm(laut).toFixed(2));
  } catch (e) { /* ohne Speicher */ }
}
// zauberbild optional (im Hauptmenü gibt es noch keins)
export function tonAnwenden(e = tonLesen(), zauberbild = null) {
  const l = e.an ? klemm(e.laut) : 0;
  klangEinstellen({ toene: l > 0.001, lautstaerke: l, stark: true });
  if (zauberbild) zauberbild.laut = Math.pow(l, 1.5) * 1.25;
}

// Zeile mit Aus-Knopf und Schieber verdrahten (Hauptmenü und Pause). knopf: Aus/An, regler: input[type=range] 0 … 100,
// zahl: Anzeige in Prozent (optional). Kein Ton beim Schieben (keine Klick-Töne).
export function tonZeile({ knopf, regler, zahl = null, zauberbild = () => null }) {
  const zeigen = () => {
    const e = tonLesen();
    knopf.classList.toggle('an', !e.an);
    knopf.setAttribute('aria-pressed', String(!e.an));
    regler.value = String(Math.round(e.laut * 100));
    regler.classList.toggle('stumm', !e.an);
    regler.style.setProperty('--wert', Math.round(e.laut * 100) + '%');
    if (zahl) zahl.textContent = e.an ? Math.round(e.laut * 100) + ' %' : 'aus';
  };
  knopf.onclick = () => { const e = tonLesen(); tonMerken({ an: !e.an }); tonAnwenden(tonLesen(), zauberbild()); zeigen(); };
  regler.oninput = () => { tonMerken({ an: true, laut: regler.value / 100 }); tonAnwenden(tonLesen(), zauberbild()); zeigen(); };
  zeigen();
  return zeigen;
}
