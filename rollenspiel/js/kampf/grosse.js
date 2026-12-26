// Große Gegner einer Insel (marker.boss.art in inselN.json), je einer mit seinem Modul. Es lädt erst, wenn die Insel ihn braucht.
// Ein neuer steht hier mit einer Zeile, dazu in feldzug/sachen.js BOSSBEUTE. Eine Klasse X mit:
//   constructor({ szene, welt, gegner, effekte, marker, karte, hoehe })   marker = marker.boss, karte = alle Marker der Insel
//   async laden(loader) → this      bewegen(dt, { fuss, heldTot })        endzustand() freiwillig, siehe fertig
//   liste, schaden(…) usw. wie jede Gruppe von Zielen (kampf/ziele.js)     erwachen() weckt ihn, wenn es in der Nähe knallt
//   zustand 'ruht' | … | 'tot' | 'fertig' und kampf (Anzeige; Ausgänge sind zu, solange er wach ist)
//   get besiegt() true, sobald er endgültig gefallen ist: Beute und Fortschritt hängen daran
//   marker.boss.sperrt = i: Gruppe i der Insel bleibt liegen, bis er gefallen ist (riese.js). Vier- und Zweibeiner bauen auf riese.js auf.
//   netz (setzt start.js): stand(), folgen(), gastAktion(), Vorbild glockenleib.js   fx, element() (setzt start.js)
export const GROSSE = {
  glockenleib: async () => (await import('./glockenleib.js?v=n0.131')).Glockenleib,   // Insel 6
  apsis: async () => (await import('./apsis.js?v=n0.131')).Apsis,                     // Insel 7: das Tor mit den drei Pfeilern und das Gefäß
  brueckenbrecher: async () => (await import('./brueckenbrecher.js?v=n0.131')).Brueckenbrecher,   // Insel 8, nach der zweiten Welle
  kanonentraeger: async () => (await import('./kanonentraeger.js?v=n0.131')).Kanonentraeger,   // Insel 9, nach dem Besessenen
  brunnen: async () => (await import('./brunnen.js?v=n0.131')).Brunnen,               // Insel 11: drei Siegel halten das Wasser
  gaerten: async () => (await import('./gaerten.js?v=n0.131')).Gaerten,               // Insel 12: drei Schieber, zwei Gärten, ein Kanal
  schluchten: async () => (await import('./schluchten.js?v=n0.131')).Schluchten,       // Insel 13: Steinschlag, Verfolgung, vier Wachskessel und der Wachsgießer
  siegelkoloss: async () => (await import('./siegelkoloss.js?v=n0.131')).Siegelkoloss,   // Insel 16, Die Quelle
  wassertraeger: async () => (await import('./wassertraeger.js?v=n0.131')).Wassertraeger,
  hospiz: async () => (await import('./hospiz.js?v=n0.131')).Hospiz,               // Insel 14: vier Leuchter im Krankensaal, im Hof der Wasserträger
  fliegenmaske: async () => (await import('./fliegenmaske.js?v=n0.131')).Fliegenmaske,   // Insel 15, Die Brücke von Safra
  sturmbruecke: async () => (await import('./sturmbruecke.js?v=n0.131')).Sturmbruecke,   // Insel 15: drei Sturmhörner im Sandsturm, in seinem Auge die Fliegenmaske
  quelle: async () => (await import('./quelle.js?v=n0.131')).Quelle,               // Insel 16, Die alte Quelle: Zisterne mit dem Siegelkoloss, danach bricht das Wasser auf
  sperre: async () => (await import('./sperre.js?v=n0.131')).Sperre,               // Insel 21, Die Sperre: drei Leuchtfeuer, der Ansturm und das Tor, dünnes Eis
  anker: async () => (await import('./anker.js?v=n0.131')).Anker,                 // Insel 22, Der Ankerplatz: dünnes Eis, Lampe im Laderaum, der Ankerträger im Hafenbecken und das Hafenfeuer
  steig: async () => (await import('./steig.js?v=n0.131')).Steig,                 // Insel 23, Der Rabenstieg: Lawinen, Böen, dünne Stufen, Raben und das Steigfeuer
  hof: async () => (await import('./hof.js?v=n0.131')).Hof,                       // Insel 24, Der Küstenhof: Fest, Mitternacht, Feuer wieder anzünden, Glocke, Leuchtfeuer
  gang: async () => (await import('./gang.js?v=n0.131')).Gang,                    // Insel 25, Die Felsgänge: der Kettenzug zieht zweimal vorbei, im Rundgang der Kampf, Ringwand, Kammer, altes Zeichen und das Feuer im Fels
  steingang: async () => (await import('./langekette.js?v=n0.131')).LangeKette,       // Insel 26, Der Steingang: drei Ketten aus dem Tor, vier halten jede fest, an der letzten hängt die Stimme
};
// Schon für immer besiegt (Schlüssel der Region, feldzug/lage.js): beim Wiederkommen gilt gleich boss.endzustand()
const FERTIG = { apsis: 'torZu', brueckenbrecher: 'bruecke_fertig', brunnen: 'w11_brunnen', gaerten: 'w12_gaerten', schluchten: 'w13_schluchten', hospiz: 'w14_hospiz', sturmbruecke: 'w15_bruecke', quelle: 'w16_quelle', sperre: 'w21_sperre', anker: 'w22_anker', steig: 'w23_waechterin', hof: 'w24_mikkel', gang: 'w25_zug', steingang: 'w26_kette' };

export async function grosserGegner(A, loader, gemerkt) {
  const holen = GROSSE[A.marker?.art]; if (!holen) return null;
  try {
    const Art = await holen(), boss = new Art(A); boss.gemerkt = gemerkt; await boss.laden(loader);
    if (FERTIG[A.marker.art] && gemerkt?.(FERTIG[A.marker.art])) boss.endzustand();
    return boss;
  } catch (e) { console.warn('Großer Gegner fehlt', e); return null; }
}
