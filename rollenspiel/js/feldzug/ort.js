// Wo der Held im Feldzug steht: die letzte Insel und wie er dort ankam (Bereich „ort“), dazu die Orte, die er schon kennt (merke besucht_N,
// geschichte.js). Das Hauptmenü setzt den Feldzug dort fort (einstieg.js), das Tagebuch bietet die Orte als Reise an (tagebuch.js).
// Bietet an: k.dienste.orte() → [{ insel, name, region, hier }], k.dienste.reisen(insel, rang) → '' oder warum es gerade nicht geht (rang: Heimsuchung, heim_daten.js heimWert)
import { bereich, sichern } from './stand.js?v=n0.133';
import { heldImBrowser } from '../konto/konto.js?v=n0.133';
import { REGIONEN, regionVon } from '../regionen.js?v=n0.133';

const LEER = { insel: '', von: '', an: '' }, NACH = 3;   // Sekunden, bis ein schon bekannter Ort gilt (im Raum steht dann fest, wer führt); ein neuer gilt sofort
const S = () => bereich('ort', LEER);
const gemerkt = m => !!bereich('welt').merke?.[m];
export const offenerOrt = insel => REGIONEN.some(r => r.offen !== false && r.inseln.includes(String(insel)));
export const ortsname = insel => window.ladebild?.ort(insel) || 'Insel ' + insel;
// Zwischen dem zweiten und dem dritten Akt liegt Schnee an der Elbe: eigenes Ladebild für das Lager (ladebild.js, Welt dazu in leute.js, langerWinter)
if (window.ladebild) window.ladebild.winter = () => gemerkt('akt2_ende') && !gemerkt('akt3_ende') && offenerOrt(21);
const bekannt = () => REGIONEN.flatMap(r => r.inseln).filter(i => offenerOrt(i) && gemerkt('besucht_' + i));

// { insel, von, an } oder null, solange der Held noch nicht aufgebrochen ist
export function letzterOrt() {
  if (!heldImBrowser()) return null;
  const s = S(); if (offenerOrt(s.insel)) return { ...s };
  // Helden, die schon unterwegs waren, bevor der Ort gemerkt wurde: die fernste Insel; ist das Tor verschüttet, ging es von der Apsis ins Lager
  const n = bekannt().pop(); return n ? { ...LEER, insel: n === '7' && gemerkt('torZu') ? '1' : n } : null;
}
const setzen = o => { Object.assign(S(), LEER, o); sichern('ort'); };
export const ortNeu = () => setzen();
// Ort in die Adresse des Spiels schreiben
export function ortInAdresse(q, o) {
  q.set('karte', 'elbfurt'); q.set('insel', o.insel);
  for (const n of ['von', 'an']) o[n] ? q.set(n, o[n]) : q.delete(n);
}

export function ort(k) {
  const I = String(k.insel); if (k.karte !== 'elbfurt' || k.test) return {};
  k.dienste.orte = () => bekannt().map(i => ({ insel: i, name: ortsname(i), region: regionVon(i).titel, hier: i === I }));
  k.dienste.reisen = (ziel, rang = 0) => {
    const U = k.uebergang; if (!U || (ziel === I && rang === (k.heimWert || 0))) return 'Von hier geht es gerade nicht.';
    if (!U.darf()) return 'Der Ersteller des Raums führt weiter.';
    if (U.gesperrt() || k.zustand.tot || k.waffen.imKampf()) return 'Nicht mitten im Kampf.';
    if (!rang) setzen({ insel: ziel, von: I });
    k.eingabe.fangen(); U.beiWechsel?.(ziel, null, rang); U.folgen(ziel, '', null, rang); return '';
  };
  if (!offenerOrt(I) || k.heim) return {};   // eine heimgesuchte Insel ist kein Ort auf dem Weg: fortgesetzt wird davor
  const hier = { insel: I, von: k.von || '', an: k.an || '' };
  let warte = gemerkt('besucht_' + I), ab = 0;   // vor geschichte.js gefragt, die den Besuch gleich einträgt
  if (!warte) setzen(hier);
  return { bild() {
    if (!warte || performance.now() - (ab ||= performance.now()) < NACH * 1000) return; warte = false;
    if (k.netz?.fuehrt !== false) setzen(hier);   // wer einem anderen Helden hilft, behält seinen eigenen Ort
  }, pruef: { ort: { S, letzterOrt, bekannt } } };
}
