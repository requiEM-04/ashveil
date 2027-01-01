// Browser-Tasten in Spiel und Menüs (Rückmeldung 10.12.):
// - kein Kontextmenü (Rechtsklick), nur in Eingabefeldern bleibt es zum Einfügen
// - die Zurück-Taste der Maus (und Alt+Links, der Zurück-Knopf des Browsers) wechselt nie die Seite, sondern wirkt wie Esc:
//   in Menüs eine Ebene zurück oder schließen, in der Pause zurück ins Spiel, im Spiel nichts
// - Browser-Kürzel wie Strg+S, P, F, D, H, J, U, O abgefangen
// - Strg+W, Strg+T und Strg+N lassen Browser im normalen Fenster nicht abfangen. Im Spiel-Vollbild (F11) sperrt die
//   Tastatur-Sperre sie; sonst fragt der Browser beim Spielen vor dem Schließen nach.
import { laedtNeu } from './fassung.js?v=n0.135';
const body = () => document.body;
const imSpiel = () => body()?.classList.contains('gefangen');
const feld = el => !!el?.closest?.('input, textarea, [contenteditable="true"]');

// Haken für Ebenen, die nur das Spiel kennt (Regler, Pause): liefern true, wenn sie etwas geschlossen haben
const haken = [];
// gibt eine Funktion zurück, die den Haken wieder löst (Inselwechsel ohne Neuladen: der alte Durchgang geht)
export const zurueckHaken = f => { haken.push(f); return () => { const i = haken.indexOf(f); if (i >= 0) haken.splice(i, 1); }; };

const esc = () => {
  for (const typ of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(typ, { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
};
let zuletzt = 0;
export function zurueck() {
  const t = performance.now();
  if (t - zuletzt < 250) return;   // Maus-Taste und Seiten-Zurück kommen manchmal beide an: nur einmal
  zuletzt = t;
  if (imSpiel()) return;
  // Heldenerschaffung: ihr Zurück-Knopf (Seite zurück, auf Seite 1 schließen, wenn das geht)
  const hw = document.querySelector('#erschaffung:not([hidden])') || document.getElementById('heldenwahl');
  if (hw && !hw.hidden) { const z = hw.querySelector('.zurueck'); if (z && z.style.visibility !== 'hidden') z.click(); return; }
  // Gemeinsam spielen und die Tafeln im Hauptmenü schließen auf Esc
  const netz = document.getElementById('netzTafel');
  if ((netz && !netz.hidden) || body().classList.contains('einstellungen-offen')) { esc(); return; }
  for (const f of haken) if (f()) return;
}

// Rechtsklick: nirgends ein Kontextmenü
addEventListener('contextmenu', e => { if (!feld(e.target)) e.preventDefault(); }, true);

// Maus-Tasten 3 und 4 (Zurück, Vor): Chrome und Edge wechseln die Seite beim Loslassen, das lässt sich hier absagen
addEventListener('mousedown', e => { if (e.button === 3 || e.button === 4) e.preventDefault(); }, true);
addEventListener('mouseup', e => {
  if (e.button !== 3 && e.button !== 4) return;
  e.preventDefault(); e.stopPropagation();
  if (e.button === 3) zurueck();
}, true);
// Mittlere Maustaste: kein Rollmodus
addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }, true);

// Wo der Browser trotzdem zurückgeht (andere Browser, Alt+Links, Zurück-Knopf): ein Platzhalter-Eintrag im Verlauf fängt es.
// Der Eintrag entsteht erst bei einer Eingabe, sonst überspringt der Browser ihn.
let falle = false;
const falleStellen = () => {
  if (falle) return;
  falle = true;
  try { history.pushState({ ashveilFalle: 1 }, '', location.href); } catch (e) { /* ohne Verlauf */ }
};
for (const typ of ['pointerdown', 'keydown']) addEventListener(typ, e => { if (e.isTrusted) falleStellen(); }, true);
addEventListener('popstate', () => { falle = false; zurueck(); });

// Tastatur: Browser-Kürzel, die nur stören (Speichern, Drucken, Suchen, Lesezeichen, Verlauf, Downloads, Quelltext, Öffnen)
const STRG_WEG = new Set(['KeyS', 'KeyP', 'KeyF', 'KeyG', 'KeyD', 'KeyH', 'KeyJ', 'KeyU', 'KeyO', 'KeyE', 'KeyK', 'KeyL', 'KeyW', 'KeyT', 'KeyN', 'KeyQ']);
addEventListener('keydown', e => {
  const strg = e.ctrlKey || e.metaKey;
  if (strg && !e.altKey && !e.shiftKey && STRG_WEG.has(e.code)) { e.preventDefault(); return; }
  if (e.altKey && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Home')) { e.preventDefault(); if (e.code === 'ArrowLeft') zurueck(); return; }
  if (e.code === 'F3' || e.code === 'F6' || e.code === 'F7' || e.code === 'BrowserBack' || e.code === 'BrowserForward') { e.preventDefault(); if (e.code === 'BrowserBack') zurueck(); return; }
  if (e.code === 'F11') { e.preventDefault(); vollbild(); }
  // F5 und Strg+R: nur neu laden, ohne Nachfrage (Rückmeldung 11.12.; mit ?raum bleibt man im Raum)
  if (e.code === 'F5' || (strg && !e.altKey && e.code === 'KeyR')) erlaubt = true;
}, true);

// Spiel-Vollbild (F11): mit Tastatur-Sperre kommen Strg+W, Strg+T, Strg+N und Esc beim Spiel an statt beim Browser.
// Esc gibt dann nur die Maus frei (Pause); Vollbild verlässt man mit F11 oder Esc lange halten.
export function vollbild() {
  if (document.fullscreenElement) { document.exitFullscreen?.().catch(() => {}); return; }
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
}
// Als App vom Home-Bildschirm gestartet: dann gibt es keine Browser-Leisten mehr, die stören könnten
export const alsApp = !!navigator.standalone || ['standalone', 'fullscreen'].some(d => !document.fullscreenElement && matchMedia(`(display-mode: ${d})`).matches);
// Zeile „Vollbild“ in den Einstellungen (Hauptmenü und Pause): nur, wo der Browser das für ganze Seiten kann (iPhone nicht)
const vollbildZeilen = () => {
  for (const z of document.querySelectorAll('[data-vollbild]')) {
    z.hidden = alsApp || !document.fullscreenEnabled;
    for (const b of z.querySelectorAll('button')) b.classList.toggle('an', (b.dataset.wert === 'an') === !!document.fullscreenElement);
  }
};
addEventListener('click', e => {
  const b = e.target.closest?.('[data-vollbild] button'); if (!b) return;
  if ((b.dataset.wert === 'an') !== !!document.fullscreenElement) vollbild();
});
vollbildZeilen();
document.addEventListener('fullscreenchange', vollbildZeilen);
const SPERRE = ['KeyW', 'KeyT', 'KeyN', 'KeyQ', 'Tab', 'Escape'];
document.addEventListener('fullscreenchange', () => {
  const k = navigator.keyboard;
  if (!k?.lock) return;
  if (document.fullscreenElement) k.lock(SPERRE).catch(() => {});
  else k.unlock();
});

// Beim Spielen (Maus gefangen) fragt der Browser vor dem Verlassen nach. Gewollte Wechsel (Hauptmenü, Neu laden mit WebGL)
// melden sich vorher mit verlassenErlauben(). Automatische Prüfungen (navigator.webdriver) bleiben ohne Nachfrage.
let erlaubt = false;
export const verlassenErlauben = () => { erlaubt = true; };
addEventListener('beforeunload', e => {
  if (erlaubt || navigator.webdriver || !imSpiel() || laedtNeu()) return;
  e.preventDefault(); e.returnValue = '';
});
