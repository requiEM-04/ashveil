// Der Ruf der Nacht: Jede Nacht ruft eine andere offene Insel unter einem Vorzeichen, das die Regeln verschiebt (heim_daten.js, ZEICHEN; nacht.js).
// Wer sie bricht, bekommt einmal je Nacht mehr Lohn; nach einigen Nächten liegt Beute dabei, die es nur hier gibt. Versäumte Nächte kosten nichts.
// Hier steht nur die Rechnung aus Datum und Stand, ohne Spiel: auch das Hauptmenü (einstieg.js) fragt danach.
import { bereich } from './stand.js?v=n0.134';
import { ZEICHEN, RUF, HEIMINSELN, HOECHSTER, heimWert } from './heim_daten.js?v=n0.134';
import { regionVon } from '../regionen.js?v=n0.134';
import { HEIMTEXTE as TX } from './texte/heim.js?v=n0.134';

// Stand der Heimsuchung (heim.js). nacht: Nummer der letzten gehörten und gebrochenen Nacht, zahl: wie viele schon gebrochen sind
export const heimStand = () => bereich('heim', { frei: {}, rang: {}, splitter: 0, gesagt: {}, nacht: { gehoert: 0, gebrochen: 0, zahl: 0 } });
export const heimFrei = insel => HEIMINSELN.includes(insel) && !!heimStand().frei[regionVon(insel).id];

// Nummer der Nacht: Sie beginnt um RUF.ab Uhr, wer um eins noch spielt, ist also noch in der von gestern
export function nachtNummer(jetzt = Date.now()) { const d = new Date(jetzt - RUF.ab * 36e5); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }

const streu = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };
// Eine aus liste je Nacht, nie dieselbe zweimal hintereinander. Kommt eine Insel dazu, ändert sich nur, was sie selbst gewinnt
function waehlen(nr, liste, was) {
  let l = null;
  for (let n = nr - 8; n <= nr; n++) { const rest = liste.length > 1 ? liste.filter(x => x !== l) : liste; l = rest.reduce((a, b) => streu(was + n + ':' + b) > streu(was + n + ':' + a) ? b : a); }
  return l;
}
// Aus dem Datum allein: Alle Spieler hören denselben Ruf, solange ihnen dieselben Inseln offenstehen. null: noch keine offen
export const rufVon = (nr, inseln) => inseln.length ? { insel: waehlen(nr, inseln, 'insel'), zeichen: waehlen(nr, ZEICHEN.map((_, i) => i).slice(1), 'zeichen') } : null;

// Der Ruf dieser Nacht für diesen Helden: { insel, zeichen, rang, wert (für die Adresse), name, regel, da: schon gebrochen } oder null
export function rufHeute() {
  const nr = nachtNummer(), r = rufVon(nr, HEIMINSELN.filter(heimFrei)); if (!r) return null;
  const S = heimStand(), rang = Math.min(HOECHSTER, (S.rang[r.insel] || 0) + 1), Z = TX.zeichen[r.zeichen];
  return { ...r, rang, wert: heimWert(rang, r.zeichen), name: Z.name, regel: Z.regel, da: S.nacht.gebrochen === nr };
}
