// Der Feldzug im Konto: hält den Stand im Browser (feldzug/stand.js) mit dem des Kontos gleich, damit er auf jedem Gerät weitergeht und
// auch bleibt, wenn der Browser seinen Speicher leert. Gespielt wird immer mit dem Stand im Browser, ohne Netz ändert sich also nichts.
// - Hauptmenü: holen() nach der Anmeldung und bei jeder Rückkehr. Hat ein anderes Gerät weitergespielt und dieses nicht, kommt dessen
//   Stand; haben beide weitergespielt, entscheidet der Spieler (einstieg.js, Tafel „feldzugwahl“, waehlen()).
// - Im Spiel: starten(). Geschickt wird kurz nach einer Änderung und beim Weglegen des Handys, nie wird ein laufender Stand ersetzt.
// Woran ein Gerät merkt, was neu ist: Jedes Sichern im Konto zählt nr hoch. Gemerkt wird je Konto { nr, zeit, pakete, wahl, merken }:
// nr und zeit des Standes, der zuletzt auf beiden Seiten gleich war, dazu die eigenen letzten Pakete (kam die Antwort nicht an, erkennt
// das Gerät daran seinen eigenen Stand wieder). Datenbank: werkzeuge/migrationen/003_ashveil_feldzug.sql; fehlt sie, bleibt alles im Browser.
import * as K from './konto.js?v=n0.136';
import { alles, gesichert, ersetzen, beobachten } from '../feldzug/stand.js?v=n0.136';
import { DURCHGANG } from '../durchgang.js?v=n0.136';

const PROFIL = new URLSearchParams(location.search).get('profil'), VOR = 'ashveil.' + (PROFIL ? PROFIL + '.' : '') + 'feldzugKonto.';
const BALD = 8000, SPAETER = 60000, KEEPALIVE = 60000;
const lies = id => ({ nr: 0, zeit: 0, pakete: [], ...K.lies(VOR + id) });
const merke = (id, y) => K.schreib(VOR + id, y);
const wer = () => K.angemeldet()?.id || null;
const gleich = (a, b) => JSON.stringify(a?.bereiche) === JSON.stringify(b?.bereiche);
let ohne = false;      // die Datenbank kennt den Feldzug noch nicht: in diesem Besuch nicht weiter fragen
const fehltDort = e => /^(PGRST202|42883)$/.test(e?.code || '') || /could not find the function/i.test(e?.message || '');

// Hat der Held hier schon etwas erlebt? Ein frischer Stand (neues Gerät, gelöschter Speicher) weicht dem Konto ohne Frage
export const erlebt = s => !!s?.bereiche && !!(s.bereiche.ort?.insel || s.bereiche.held?.fertig || s.bereiche.beutel?.sachen?.length || Object.keys(s.bereiche.welt?.merke || {}).length);
const offen = (id, y = lies(id)) => { const s = gesichert(id); return erlebt(s) && (s.zeit || 1) !== y.zeit; };

// ---------- Vergleichen (Hauptmenü) ----------
// darf(): gilt der Stand im Browser noch als ungespielt? Hat das Spiel schon begonnen, bleibt er, wie er ist.
// Zurück kommt { art }: 'gast', 'ohne' (nicht eingerichtet), 'netz', 'gleich', 'geholt', 'geschickt' oder 'wahl' mit { hier, dort }
let wahl = null;       // der Stand des Kontos, solange der Spieler nicht gewählt hat
export async function holen(darf = () => true) {
  const id = wer(); if (!id) return { art: 'gast' }; if (ohne) return { art: 'ohne' };
  alles();             // zieht den Stand eines Gastes mit demselben Helden ins Konto um
  await laeuft; let dort; try { dort = await K.feldzugLaden(); } catch (e) { if (fehltDort(e)) ohne = true; else console.warn('Feldzug: Konto nicht erreicht', e.message); return { art: ohne ? 'ohne' : 'netz' }; }
  if (wer() !== id) return { art: 'gast' };
  const y = lies(id), hier = gesichert(id), art = hier?.held || alles().held; wahl = null;
  const schicken = async () => { delete y.wahl; merke(id, y); return { art: await senden() ? 'geschickt' : offen(id) ? 'netz' : 'gleich' }; };
  if (!dort?.stand?.bereiche) { y.nr = 0; return schicken(); }                                       // das Konto hat noch keinen
  if (art && dort.held !== art) { y.nr = dort.nr; y.merken = 1; return schicken(); }                 // der eines anderen Helden zählt nicht mehr
  const eigen = y.pakete.find(p => p[0] === dort.paket); if (eigen) { y.nr = dort.nr; y.zeit = eigen[1]; }   // mein eigener, nur die Antwort fehlte
  if (y.nr === dort.nr) return schicken();
  if (gleich(hier, dort.stand)) { y.nr = dort.nr; y.zeit = hier.zeit || 1; return schicken(); }
  if (!erlebt(hier) || !offen(id, y)) { if (!darf()) return { art: 'spielt' }; uebernehmen(id, y, dort); return { art: 'geholt' }; }
  y.wahl = dort.nr; merke(id, y); wahl = { id, dort };
  return { art: 'wahl', hier, dort: { ...dort.stand, zeit: dort.stand.zeit || Date.parse(dort.zeit) } };
}
function uebernehmen(id, y, dort) {
  const s = { ...dort.stand, zeit: dort.stand.zeit || 1 };
  ersetzen(id, s); delete y.wahl; delete y.merken; merke(id, { ...y, nr: dort.nr, zeit: s.zeit });
}
// Die Wahl zwischen zwei Geräten: 'hier' schickt diesen Stand (der andere bleibt in der Datenbank als Kopie), 'dort' holt den des Kontos
export async function waehlen(was) {
  const w = wahl; wahl = null; if (!w || w.id !== wer()) return false; const y = lies(w.id);
  if (was === 'dort') { uebernehmen(w.id, y, w.dort); return true; }
  delete y.wahl; merke(w.id, { ...y, nr: w.dort.nr, merken: 1 }); await senden(); return true;
}
// Fürs Profil: 'gast', 'ohne' (nur im Browser), 'leer' (noch nichts erlebt), 'wahl' (steht aus), 'offen' (noch nicht geschickt) oder 'da'
export const lage = () => { const id = wer(); if (!id) return 'gast'; const y = lies(id); return ohne ? 'ohne' : y.wahl ? 'wahl' : offen(id, y) ? 'offen' : y.nr ? 'da' : 'leer'; };

// ---------- Schicken ----------
let laeuft = null, beiAnderem = null;
// Paket mit dem Stand im Browser; sein Zeitpunkt geht mit in die Liste der eigenen
function packen(id) {
  const y = lies(id); if (ohne || y.wahl || !offen(id, y)) return null;
  const s = gesichert(id), paket = crypto.randomUUID(), zeit = s.zeit || 1;
  y.pakete = [...y.pakete, [paket, zeit]].slice(-8); merke(id, y);
  return { zeit, args: { p_held: s.held, p_stand: s, p_nr: y.nr, p_paket: paket, p_merken: !!y.merken } };
}
// true: angekommen; 'nochmal': der Stand im Konto war mein eigener; false: ein anderes Gerät war schneller
function antwort(id, zeit, r) {
  const y = lies(id); if (!r?.konflikt) { delete y.merken; merke(id, { ...y, nr: r.nr, zeit }); return true; }
  const eigen = y.pakete.find(p => p[0] === r.paket); if (eigen) { merke(id, { ...y, nr: r.nr, zeit: eigen[1] }); return 'nochmal'; }
  if (!y.wahl) { y.wahl = r.nr; merke(id, y); beiAnderem?.(); }   // gewählt wird im Hauptmenü (holen)
  return false;
}
export function senden() {
  return laeuft ||= (async () => {
    for (let i = 0; i < 3; i++) {
      const id = wer(), p = id && packen(id); if (!p) return false;
      try { const e = antwort(id, p.zeit, await K.feldzugSichern(p.args)); if (e !== 'nochmal') return e; }
      catch (e) { if (fehltDort(e)) ohne = true; else console.warn('Feldzug: kommt später ins Konto', e.message); return false; }
    }
    return false;
  })().finally(() => { laeuft = null; });
}
// Seite geht weg oder in den Hintergrund: ohne Warten. Große Stände nimmt der Browser dabei nicht mehr mit, sie gehen beim nächsten Mal
function zumAbschied() {
  const id = wer(), z = K.zugang(); if (!id || !z || laeuft) return;
  const p = packen(id); if (!p) return; const body = JSON.stringify(p.args); if (new Blob([body]).size > KEEPALIVE) return void senden();
  laeuft = fetch(z.url + '/rest/v1/rpc/ashveil_feldzug_sichern', { method: 'POST', keepalive: true, headers: { apikey: z.key, Authorization: 'Bearer ' + z.token, 'Content-Type': 'application/json' }, body })
    .then(async r => r.ok && antwort(id, p.zeit, await r.json()) === true).catch(() => false).finally(() => { laeuft = null; });
}

// ---------- Im Spiel (konto/zaehler.js startet es) ----------
let gestartet = false, uhr = 0, faellig = 0, weg = 0;
const bald = ms => { const t = Date.now() + ms; if (uhr && faellig <= t) return; clearTimeout(uhr); faellig = t; uhr = setTimeout(() => { uhr = 0; senden(); }, ms); };
// Lag die Seite länger im Hintergrund, kann inzwischen ein anderes Gerät weiter sein
async function nachsehen() {
  const id = wer(); if (!id || ohne) return; const y = lies(id); if (y.wahl) return;
  try { const d = await K.feldzugLaden(); if (d && wer() === id && d.nr !== lies(id).nr && !lies(id).pakete.some(p => p[0] === d.paket)) beiAnderem?.(); } catch (e) { /* beim nächsten Schicken */ }
}
// anderes(): im Spiel merkt es, dass ein anderes Gerät weitergespielt hat (start.js sagt es an)
export function starten(anderes) {
  beiAnderem = anderes; if (gestartet) return; gestartet = true;
  // einmal je Seite, über alle Inselwechsel (durchgang.js löst es nicht); Spielzeit und Siege allein haben Zeit
  DURCHGANG.dauerhaft(() => {
    beobachten(name => bald(name === 'bilanz' ? SPAETER : BALD), true);
    addEventListener('pagehide', zumAbschied);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { weg = Date.now(); zumAbschied(); } else if (weg && Date.now() - weg > 120000) nachsehen(); });
  });
  bald(BALD);
}
