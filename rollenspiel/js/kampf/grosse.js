// Große Gegner einer Insel (marker.boss.art in inselN.json), je einer mit seinem Modul. Es lädt erst, wenn die Insel ihn braucht.
// Ein neuer steht hier mit einer Zeile, dazu in feldzug/sachen.js BOSSBEUTE. Eine Klasse X mit:
//   constructor({ szene, welt, gegner, effekte, marker, karte, hoehe })   marker = marker.boss, karte = alle Marker der Insel
//   async laden(loader) → this      bewegen(dt, { fuss, heldTot })        endzustand() freiwillig, siehe fertig
//   liste, schaden(…) usw. wie jede Gruppe von Zielen (kampf/ziele.js)     erwachen() weckt ihn, wenn es in der Nähe knallt
//   zustand 'ruht' | … | 'tot' | 'fertig' und kampf (Anzeige; Ausgänge sind zu, solange er wach ist)
//   get besiegt() true, sobald er endgültig gefallen ist: Beute und Fortschritt hängen daran
//   netz (setzt start.js): stand(), folgen(), gastAktion(), Vorbild glockenleib.js   fx, element() (setzt start.js)
export const GROSSE = {
  glockenleib: async () => (await import('./glockenleib.js?v=n0.120')).Glockenleib,   // Insel 6
  apsis: async () => (await import('./apsis.js?v=n0.120')).Apsis,                     // Insel 7: das Tor mit den drei Pfeilern und das Gefäß
};
// Schon für immer besiegt (Schlüssel der Region, feldzug/lage.js): beim Wiederkommen gilt gleich boss.endzustand()
const FERTIG = { apsis: 'torZu' };

export async function grosserGegner(A, loader, gemerkt) {
  const holen = GROSSE[A.marker?.art]; if (!holen) return null;
  try {
    const Art = await holen(), boss = await new Art(A).laden(loader);
    if (FERTIG[A.marker.art] && gemerkt?.(FERTIG[A.marker.art])) boss.endzustand();
    return boss;
  } catch (e) { console.warn('Großer Gegner fehlt', e); return null; }
}
