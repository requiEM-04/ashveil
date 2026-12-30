// Der Feldzug-Stand des Helden: alles, was über Inseln, Neuladen und Tage bleibt (Aufträge, Gunst, Talente, Beutel, Ausrüstung).
// Ein Speicher für alle Bereiche, je Konto (oder Gast) und je Held. Er liegt im Browser; konto/feldzug_konto.js hält ihn angemeldet mit dem
// Konto gleich (zeit: wann hier zuletzt gesichert wurde). Stufe und Erfahrung gehören nicht hierher, die liegen am Helden (konto.js).
// Gebrauch: const S = bereich('auftraege', { offen: [] });  S.offen.push('archiv');  sichern('auftraege');
import { DURCHGANG } from '../durchgang.js?v=n0.135';
import { SPEICHER, lies, schreib, heldImBrowser } from '../konto/konto.js?v=n0.135';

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
// Heimsuchung (heim.js): Eine Insel spielt noch einmal von vorn. Die Geschichte läuft dabei auf einer Kopie, die vergisst, was dort schon
// geschah (vergisst(schlüssel)), und nie gespeichert wird. Nur geöffnete Truhen bleiben offen. null: wieder der echte Stand
const TRAUM = ['welt', 'auftraege', 'gunst'];
let traum = null;
export function traumSetzen(vergisst = null) { traum = vergisst ? { vergisst, b: {} } : null; }
const imTraum = name => !!traum && TRAUM.includes(name);
function traumBereich(name) {
  if (traum.b[name]) return traum.b[name];
  const o = traum.b[name] = structuredClone(laden().bereiche[name] || {});
  for (const k of Object.keys(o.merke || {})) if (traum.vergisst(k)) delete o.merke[k];
  return o;
}
// Lebendes Objekt eines Bereichs; vorgabe füllt nur, was noch fehlt. Nach dem Ändern sichern(name) rufen, nicht über Inseln merken
export function bereich(name, vorgabe = {}) {
  const b = laden().bereiche, o = imTraum(name) ? traumBereich(name) : b[name] ||= {};
  for (const [k, v] of Object.entries(vorgabe)) if (o[k] === undefined) o[k] = structuredClone(v);
  return o;
}
export function sichern(name) {
  const s = laden(); s.held ||= heldArt(); s.zeit = Math.max(Date.now(), (s.zeit || 0) + 1);
  if (name === 'welt' && imTraum(name)) for (const k of Object.keys(traum.b.welt?.merke || {})) if (k.startsWith('truhe_')) ((s.bereiche.welt ||= {}).merke ||= {})[k] = 1;
  schreib(VOR + wer, s);
  for (const [f, n] of [...horcher]) if (n && n !== DURCHGANG.nummer) horcher.delete(f); else f(name);
}
// f(name) nach jedem sichern(). Gilt bis zum nächsten Inselwechsel, mit dauerhaft für die ganze Seite; gibt die Abmeldung zurück
export function beobachten(f, dauerhaft = false) {
  const ab = () => horcher.delete(f);
  horcher.set(f, dauerhaft ? 0 : DURCHGANG.nummer); if (!dauerhaft) DURCHGANG.beimAbbau(ab);
  return ab;
}
export const alles = () => laden();
// Der gesicherte Stand eines Kontos, und ihn durch den eines anderen Geräts ersetzen (konto/feldzug_konto.js). Der alte bleibt als Kopie liegen
export const gesichert = id => lies(VOR + id);
export function ersetzen(id, s) { const alt = gesichert(id); if (alt) schreib(VOR + id + '.vorher', alt); schreib(VOR + id, s); stand = null; }
// Ein Gast hat Klasse oder Element gewechselt (konto.js heldWechseln): derselbe Feldzug geht mit dem neuen Helden weiter. Talente und
// Tauschfähigkeiten liegen je Klasse, der neue Held wählt seine; Ausrüstung, Taler, Aufträge und Vergangenheit bleiben.
export function mitnehmen() {
  const h = heldArt(), s = lies(VOR + 'gast'); if (werBin() !== 'gast' || !h || !s || s.held === h) return;
  s.held = h; schreib(VOR + 'gast', s); stand = null;
}
