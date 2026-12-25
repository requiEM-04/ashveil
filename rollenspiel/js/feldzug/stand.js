// Der Feldzug-Stand des Helden: alles, was über Inseln, Neuladen und Tage bleibt (Aufträge, Gunst, Talente, Beutel, Ausrüstung).
// Ein Speicher für alle Bereiche, je Konto (oder Gast) und je Held. Bleibt vorerst im Browser; alles() ist das Paket für ein späteres
// Speichern im Konto. Stufe und Erfahrung gehören nicht hierher, die liegen am Helden (konto.js).
// Gebrauch: const S = bereich('auftraege', { offen: [] });  S.offen.push('archiv');  sichern('auftraege');
import { DURCHGANG } from '../durchgang.js?v=n0.128';
import { SPEICHER, lies, schreib, heldImBrowser } from '../konto/konto.js?v=n0.128';

const P = new URLSearchParams(location.search), VOR = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : '') + 'feldzug.';
const werBin = () => lies(SPEICHER.konto)?.id || 'gast';
const heldArt = () => { const h = heldImBrowser(); return h ? h.klasse + '/' + h.element : ''; };
const leer = () => ({ v: 1, held: heldArt(), bereiche: {} });
let wer = null, stand = null;
const horcher = new Map();   // f → Nummer des Durchgangs (0 = bleibt)

function laden() {
  const w = werBin(), h = heldArt();
  if (stand && wer === w && (!h || stand.held === h)) return stand;
  let s = lies(VOR + w);
  // Aus dem Gast wird ein Konto mit demselben Helden: der Stand zieht mit um
  if (!s && w !== 'gast') { const g = lies(VOR + 'gast'); if (g && g.held === h) { s = g; schreib(VOR + 'gast', null); schreib(VOR + w, s); } }
  if (s && !s.held) s.held = h;
  // Ein anderer Held beginnt von vorn
  stand = s && s.bereiche && (!h || s.held === h) ? s : leer(); wer = w;
  return stand;
}
// Lebendes Objekt eines Bereichs; vorgabe füllt nur, was noch fehlt. Nach dem Ändern sichern(name) rufen, nicht über Inseln merken
export function bereich(name, vorgabe = {}) {
  const b = laden().bereiche, o = b[name] ||= {};
  for (const [k, v] of Object.entries(vorgabe)) if (o[k] === undefined) o[k] = structuredClone(v);
  return o;
}
export function sichern(name) {
  const s = laden(); s.held ||= heldArt(); schreib(VOR + wer, s);
  for (const [f, n] of [...horcher]) if (n && n !== DURCHGANG.nummer) horcher.delete(f); else f(name);
}
// f(name) nach jedem sichern(). Gilt bis zum nächsten Inselwechsel, mit dauerhaft für die ganze Seite; gibt die Abmeldung zurück
export function beobachten(f, dauerhaft = false) {
  const ab = () => horcher.delete(f);
  horcher.set(f, dauerhaft ? 0 : DURCHGANG.nummer); if (!dauerhaft) DURCHGANG.beimAbbau(ab);
  return ab;
}
export const alles = () => laden();
// Ein Gast hat Klasse oder Element gewechselt (konto.js heldWechseln): derselbe Feldzug geht mit dem neuen Helden weiter. Talente und
// Tauschfähigkeiten liegen je Klasse, der neue Held wählt seine; Ausrüstung, Taler, Aufträge und Vergangenheit bleiben.
export function mitnehmen() {
  const h = heldArt(), s = lies(VOR + 'gast'); if (werBin() !== 'gast' || !h || !s || s.held === h) return;
  s.held = h; schreib(VOR + 'gast', s); stand = null;
}
