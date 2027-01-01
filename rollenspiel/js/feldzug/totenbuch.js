// Totenbuch: wen der Held schon besiegt hat, mit Bild, Zahl und Schwäche (Daten: totenbuch_daten.js, gezeigt vom Tagebuch, tagebuch.js).
// Wer oft genug gegen eine Art gekämpft hat, hat sie studiert und trifft sie etwas härter (gaben.js studiert).
// Speicher: Bereich „totenbuch“ { siege: { art: Zahl } }, eine 0 heißt: bekannt aus der Zeit vor dem Buch. „Feldzug von vorn“ lässt ihn stehen.
// Bietet an: k.dienste.totenbuch() → [{ titel, liste: [{ …Eintrag, da, siege, studiert }] }], k.dienste.gefallen(ziel) für Siege der Mitspieler
import { bereich, sichern } from './stand.js?v=n0.136';
import { BUCH, EINTRAG, GROSS, STUDIERT } from './totenbuch_daten.js?v=n0.136';
import { gemerkt } from './lage.js?v=n0.136';
import { REGIONEN } from '../regionen.js?v=n0.136';

const S = () => bereich('totenbuch', { siege: {}, alt: 0 });
export const hatStudiert = id => { const x = EINTRAG[id]; return !!x?.viele && (S().siege[id] || 0) >= x.viele; };
// Auf diesen Inseln steht die Art zum ersten Mal: Helden, die dort schon waren, bevor es das Buch gab, kennen sie
const ZUERST = { leib: 2, adept: 2, magister: 4, konstrukt: 5, besessener: 8, krieger: 11, hauptmann: 11, krugwerfer: 14, laeufer: 15, siecher: 15, erfroren: 21, losgerissener: 21, kettenmeister: 21, harpunier: 21, nachtgaenger: 21, rabenwaechterin: 23, entfesselter: 24 };
function nachtragen() {
  const s = S(); if (s.alt) return; s.alt = 1;
  const inseln = REGIONEN.flatMap(r => r.inseln), war = inseln.filter(i => gemerkt('besucht_' + i)), weiter = war.length ? inseln.indexOf(war[war.length - 1]) : -1;   // die letzte Insel zählt nicht: dort kann noch alles stehen
  for (const [id, i] of Object.entries(ZUERST)) if (s.siege[id] == null && gemerkt('besucht_' + i) && inseln.indexOf(String(i)) < weiter) s.siege[id] = 0;
  const geholt = bereich('beutel').geholt || {}; for (const [art, id] of Object.entries(GROSS)) if (s.siege[id] == null && geholt['boss_' + art]) s.siege[id] = 1;
  sichern('totenbuch');
}

export function totenbuch(k) {
  if (k.test) return {};
  const gaben = k.waffen.fk?.gaben; nachtragen();
  const studiertSetzen = () => { if (gaben) gaben.studiert = new Set(Object.keys(EINTRAG).filter(hatStudiert)); };
  studiertSetzen();
  let uhr = 0, alt = false, sagen = null, offen = 0; const fertig = () => !!k.boss?.besiegt;
  const zaehlen = id => {
    if (!EINTRAG[id]) return; const s = S(), vorher = hatStudiert(id);
    if (!Object.keys(s.siege).length) sagen = { text: 'Das Totenbuch', unter: 'Wen du besiegst, den findest du im Tagebuch wieder, mit seiner Schwäche' };
    s.siege[id] = (s.siege[id] || 0) + 1; offen = 6;
    if (!vorher && hatStudiert(id)) { studiertSetzen(); sagen = { text: 'Studiert: ' + EINTRAG[id].name, unter: `${s.siege[id]} besiegt. Du triffst diese Gegner jetzt ${Math.round(STUDIERT * 100)} % härter` }; }
  };
  k.dienste.gefallen = ziel => zaehlen(ziel.art);
  k.dienste.totenbuch = () => BUCH.filter(r => REGIONEN.find(x => x.id === r.region)?.inseln.some(i => gemerkt('besucht_' + i)) || r.liste.some(x => S().siege[x.id] != null)).map(r => ({
    titel: REGIONEN.find(x => x.id === r.region).titel, liste: r.liste.map(x => ({ ...x, da: S().siege[x.id] != null, siege: S().siege[x.id] || 0, studiert: hatStudiert(x.id) })) }));
  return {
    schritt(dt) {
      if (uhr < 3) { uhr += dt; alt = fertig(); } else if (fertig() !== alt) { alt = fertig(); if (alt) zaehlen(GROSS[k.marker?.boss?.art]); }   // beim Ankommen schon besiegt zählt nicht
      if (offen > 0 && (offen -= dt) <= 0) sichern('totenbuch');   // gesammelt speichern, nicht bei jedem Treffer
      if (sagen && !k.waffen.imKampf() && !k.zustand.tot) { k.anzeige.meldung(sagen); sagen = null; }
    },
    besiegt(ziel) { if (ziel.gruppe === k.gegner) zaehlen(ziel.art); },
    pruef: { totenbuch: { S, zaehlen, hatStudiert } },
  };
}
