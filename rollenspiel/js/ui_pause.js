// Pause im Look des Hauptmenüs: die Menüpunkte links schalten die Glastafel rechts um (Held, Einstellungen, Steuerung).
// Merkt sich den Punkt für diesen Tab. Keine Klick-Töne.
const pause = document.getElementById('pause');
const knoepfe = [...pause.querySelectorAll('[data-reiter]')];
const seiten = [...pause.querySelectorAll('[data-reiter-inhalt]')];
const MERK = 'ashveil.pauseReiter';

function zeigen(name) {
  if (!seiten.some(s => s.dataset.reiterInhalt === name)) name = 'held';
  for (const k of knoepfe) k.classList.toggle('an', k.dataset.reiter === name);
  for (const s of seiten) s.hidden = s.dataset.reiterInhalt !== name;
  pause.querySelector('.pause-tafel').scrollTop = 0;
  try { sessionStorage.setItem(MERK, name); } catch (e) { /* egal */ }
}

// Ein Klick ins freie Bild (auf #pause selbst) spielt weiter wie bisher (start.js), Tafel und Menü fangen das nicht ab.
for (const k of knoepfe) k.addEventListener('click', () => zeigen(k.dataset.reiter));
let start = 'held';
try { start = sessionStorage.getItem(MERK) || 'held'; } catch (e) { /* egal */ }
zeigen(start);
