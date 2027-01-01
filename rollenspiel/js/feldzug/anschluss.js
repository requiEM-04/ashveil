// Der Feldzug im laufenden Spiel: Aufträge, Gespräche, Talente, Ausrüstung. start.js ruft anschliessen(k) einmal je Durchgang und danach
// die Haken; jeder Baustein steht mit einer Zeile in BAUSTEINE und ändert start.js nicht.
// Ein Baustein ist eine Funktion k => ({ schritt, kamera, bild, ereignis, beute, besiegt }), alle Haken freiwillig:
//   schritt(dt, spielt)  je festem Schritt (1/60 s)        bild(dt)        je gezeigtem Bild
//   kamera(dt)           nachdem die Kamera dem Helden gefolgt ist und bevor gezeichnet wird (eigene Lage, Blick, Sichtfeld für Gespräche)
//   ereignis(ev)         'treffer' | 'tod' | 'stufe'       beute(b)        eingesammelte Beute der Karte (marker.beute)
//   besiegt(ziel, folge) Gegner oder großer Gegner fällt durch den eigenen Treffer (keine Puppen, keine Pfeiler)
// k: karte, insel, heim (Rang der Heimsuchung oder 0), von, an, marker, gruppe (Kartengruppe), figuren (Leute der Karte: { art, k: Figur, liegt }), test (Übungskarte), held, steuerung, waffen, zustand,
//    gegner, boss, netz, mitspieler, anzeige, effekte, toene, kam, grafik, welt, tageszeit, eingabe, beute, spreng, ansprechen, tafeln, uebergang (Inselwechsel, elbfurt.js)
// k.dienste: was ein Baustein den anderen anbietet, jeder prüft mit ?. ob es das gibt (Namen: siehe dort, wo sie eingetragen werden)
import { weg } from './weg.js?v=n0.136';
import { beutel } from './beutel.js?v=n0.136';
import { markt } from './markt.js?v=n0.136';
import { vergangenheit } from './vergangenheit.js?v=n0.136';
import { geschichte } from './geschichte.js?v=n0.136';
import { wadi } from './wadi.js?v=n0.136';
import { fjord } from './fjord.js?v=n0.136';
import { nord } from './nord.js?v=n0.136';
import { folgen } from './folgen.js?v=n0.136';
import { schwierigkeit } from './schwierigkeit.js?v=n0.136';
import { bilanz } from './bilanz.js?v=n0.136';
import { gemeinsam } from './gemeinsam.js?v=n0.136';
import { ort } from './ort.js?v=n0.136';
import { wegweiser } from './wegweiser.js?v=n0.136';
import { totenbuch } from './totenbuch.js?v=n0.136';
import { foto } from './foto.js?v=n0.136';
import { heim, traumOhneLeute } from './heim.js?v=n0.136';

const BAUSTEINE = [ort, weg, beutel, markt, vergangenheit, geschichte, wadi, fjord, nord, folgen, schwierigkeit, bilanz, totenbuch, gemeinsam, wegweiser, foto, heim];   // ort vor geschichte (war der Held schon hier?); geschichte nach weg bis vergangenheit: sie nutzt deren Dienste; danach die weiteren Akte

export function anschliessen(k) {
  k.dienste = {}; if (k.heim) traumOhneLeute(k);
  const haken = BAUSTEINE.map(f => { try { return f(k) || {}; } catch (e) { console.error('Feldzug', e); return {}; } });
  const ruf = name => { const l = haken.filter(h => h[name]); return (...a) => { for (const h of l) h[name](...a); }; };
  const H = { schritt: ruf('schritt'), kamera: ruf('kamera'), bild: ruf('bild'), ereignis: ruf('ereignis'), beute: ruf('beute'), besiegt: ruf('besiegt') };
  const vorher = k.waffen.beiSchaden, apsis = k.marker?.boss?.art === 'apsis';
  k.waffen.beiSchaden = (ziel, n, folge) => {
    vorher?.(ziel, n, folge);
    if (folge?.besiegt && (ziel.gruppe === k.gegner || (ziel.gruppe === k.boss && !apsis))) H.besiegt(ziel, folge);
  };
  H.dienste = k.dienste; H.pruef = Object.assign({}, ...haken.map(h => h.pruef || {}));   // pruef: nur für Prüfskripte (__tg.feldzug.pruef)
  return H;
}
