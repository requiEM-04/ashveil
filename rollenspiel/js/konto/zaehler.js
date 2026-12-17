// Werte fürs Profil zählen (wie narrow.one, nur ausführlicher): Spielzeit, Besiegte, Tode, Strecke, Inseln …
// Gezählt wird immer im Browser. Was noch nicht im Konto ist, liegt als „offen“ im Speicher: für einen Gast sind das seine
// ganzen Werte, angemeldet der Zuwachs seit dem letzten Paket. Angemeldet geht alle 60 s und beim Verlassen ein Paket an
// ashveil_melden (Datenbank). Jedes Paket hat eine Nummer: kommt es doppelt an, zählt der Server es nur einmal, darum bleibt
// ein Paket im Speicher, bis die Antwort da ist. Meldet sich ein Gast an, wird sein „offen“ zum ersten Paket (Werte ziehen mit um).
import * as K from './konto.js?v=n0.115';
import { DURCHGANG } from '../durchgang.js?v=n0.115';

const P = new URLSearchParams(location.search);
const VOR = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : '');
const S = { offen: VOR + 'werteOffen', unterwegs: VOR + 'werteUnterwegs', feldzuege: VOR + 'feldzuege' };
const FELDZUG = VOR + 'feldzug';             // sessionStorage: der laufende Feldzug dieses Tabs (bleibt über die Inselwechsel)
const PAUSE_NEU = 20 * 60 * 1000;            // länger weg: neuer Feldzug
export const ZAEHLER = ['spielzeit', 'besiegt', 'gross', 'tode', 'schaden', 'ultis', 'xp', 'beute', 'feldzuege', 'strecke', 'spruenge', 'dashes', 'raeume', 'gemeinsam', 'faehig'];
export const HOECHST = ['treffer', 'stufe', 'insel'];

const leer = () => ({ zaehler: {}, hoechst: {}, inseln: [], faehig: {}, held: null, sitzung: null });
const istLeer = p => !p || (!Object.keys(p.zaehler || {}).length && !Object.keys(p.hoechst || {}).length && !(p.inseln || []).length && !Object.keys(p.faehig || {}).length && !p.held && !p.sitzung);
// zwei Pakete zusammenlegen: Summen addieren, Höchstwerte behalten, Inseln vereinen, Sitzung und Held: der neuere Stand
function mischen(a, b) {
  const r = { zaehler: { ...(a?.zaehler || {}) }, hoechst: { ...(a?.hoechst || {}) }, inseln: [...new Set([...(a?.inseln || []), ...(b?.inseln || [])])].sort((x, y) => x - y),
    faehig: { ...(a?.faehig || {}) }, held: a?.held || null, sitzung: a?.sitzung || null };
  for (const [k, v] of Object.entries(b?.zaehler || {})) r.zaehler[k] = Math.round(((r.zaehler[k] || 0) + v) * 100) / 100;
  for (const [k, v] of Object.entries(b?.hoechst || {})) r.hoechst[k] = Math.max(r.hoechst[k] || 0, v);
  for (const [k, v] of Object.entries(b?.faehig || {})) r.faehig[k] = (r.faehig[k] || 0) + v;
  if (b?.held && (!r.held || b.held.stufe > r.held.stufe || (b.held.stufe === r.held.stufe && b.held.xp >= r.held.xp))) r.held = b.held;
  if (b?.sitzung) r.sitzung = b.sitzung;
  return r;
}

// ---------- Zählen (im Speicher, alle 5 s in den Browser-Speicher gemischt; mehrere Tabs addieren sich richtig) ----------
let neu = leer(), feldzug = null, geaendert = false;
export function plus(k, n = 1) { if (!(n > 0)) return; neu.zaehler[k] = (neu.zaehler[k] || 0) + n; geaendert = true; }
export function hoch(k, v) { if (!(v > (neu.hoechst[k] || 0))) return; neu.hoechst[k] = v; geaendert = true; }
export function insel(n) { n = +n; if (!(n >= 1 && n <= 99)) return; if (!neu.inseln.includes(n)) neu.inseln.push(n); hoch('insel', n); }
export function faehig(name) { if (!name) return; name = String(name).slice(0, 40); neu.faehig[name] = (neu.faehig[name] || 0) + 1; plus('faehig'); }
export function heldStand(stufe, xp) { neu.held = { stufe: Math.max(1, Math.min(99, stufe | 0)), xp: Math.max(0, Math.round(xp)) }; hoch('stufe', neu.held.stufe); geaendert = true; }

// Der Feldzug (für „Letzte Feldzüge“): beginnt mit dem ersten gespielten Bild, zählt ab 60 s als Feldzug
function feldzugHolen() {
  if (feldzug) return feldzug;
  let f = null; try { f = JSON.parse(sessionStorage.getItem(FELDZUG)); } catch (e) { /* keiner */ }
  if (!f?.id || Date.now() - (f.zuletzt || 0) > PAUSE_NEU) f = { id: crypto.randomUUID(), beginn: new Date().toISOString(), zuletzt: Date.now(), werte: { dauer: 0, besiegt: 0, tode: 0, xp: 0, insel: 0, stufe: 1, gemeinsam: 0 }, gezaehlt: false };
  return (feldzug = f);
}
export function feldzugPlus(k, n = 1) { const f = feldzugHolen(); f.werte[k] = (f.werte[k] || 0) + n; }
export function feldzugSetzen(k, v) { const f = feldzugHolen(); f.werte[k] = Math.max(f.werte[k] || 0, v); }
function feldzugSichern() {
  const f = feldzug; if (!f) return;
  f.zuletzt = Date.now();
  if (!f.gezaehlt && f.werte.dauer >= 60) { f.gezaehlt = true; plus('feldzuege'); }
  try { sessionStorage.setItem(FELDZUG, JSON.stringify(f)); } catch (e) { /* ohne Speicher */ }
  if (f.werte.dauer < 30) return;   // ganz kurze Besuche nicht in die Liste
  const w = { ...f.werte, dauer: Math.round(f.werte.dauer), gemeinsam: f.werte.gemeinsam ? 1 : 0, xp: Math.round(f.werte.xp) };
  neu.sitzung = { id: f.id, beginn: f.beginn, werte: w };
  // auch im Browser: die letzten 10 (für Gäste und bis das Konto antwortet)
  const liste = (K.lies(S.feldzuege) || []).filter(s => s.id !== f.id);
  liste.unshift({ id: f.id, beginn: f.beginn, ende: new Date().toISOString(), werte: w });
  K.schreib(S.feldzuege, liste.slice(0, 10));
  geaendert = true;
}

export function sichern() {
  feldzugSichern();
  if (!geaendert) return;
  // Stufe und Erfahrung auch am Helden im Browser (der nächste Inselwechsel beginnt damit)
  if (neu.held) { const h = K.heldImBrowser(); if (h) K.schreib(K.SPEICHER.held, { ...h, ...neu.held }); }
  K.schreib(S.offen, mischen(K.lies(S.offen), neu));
  neu = leer(); geaendert = false;
}

// ---------- Senden (nur angemeldet) ----------
let laeuft = null, letztes = 0;
const argsVon = p => ({ p_paket: p.paket, p_zaehler: p.zaehler, p_hoechst: p.hoechst, p_inseln: p.inseln, p_faehig: p.faehig, p_sitzung: p.sitzung, p_held: p.held });
export function senden({ warten = false } = {}) {
  sichern();
  if (!K.angemeldet()) return Promise.resolve(false);
  if (laeuft) return laeuft;
  laeuft = (async () => {
    let u = K.lies(S.unterwegs);
    if (!u) {
      const o = K.lies(S.offen);
      if (istLeer(o)) return false;
      u = { ...mischen(leer(), o), paket: crypto.randomUUID() };
      K.schreib(S.unterwegs, u); K.schreib(S.offen, null);
    }
    // Abstand zum letzten Paket (die Datenbank nimmt höchstens eins je 2 s)
    const warte = 2500 - (Date.now() - letztes);
    if (warte > 0) { if (!warten) return false; await new Promise(r => setTimeout(r, warte)); }
    letztes = Date.now();
    try {
      const werte = await K.melden(argsVon(u));
      K.schreib(S.unterwegs, null);
      const a = K.lies(K.SPEICHER.konto);
      if (a && werte) K.schreib(K.SPEICHER.konto, { ...a, werte: { ...(a.werte || {}), ...werte } });
      return true;
    } catch (e) { console.warn('Werte: Paket kommt später', e.message); return false; }
  })().finally(() => { laeuft = null; });
  return laeuft;
}
// Beim Verlassen: ohne Warten mit keepalive. Das Paket bleibt bis zur Antwort gemerkt (nächster Besuch schickt es sonst noch einmal).
function zumAbschied() {
  sichern();
  const z = K.zugang(); if (!z || !K.angemeldet()) return;
  let u = K.lies(S.unterwegs);
  if (!u) { const o = K.lies(S.offen); if (istLeer(o)) return; u = { ...mischen(leer(), o), paket: crypto.randomUUID() }; K.schreib(S.unterwegs, u); K.schreib(S.offen, null); }
  try {
    fetch(z.url + '/rest/v1/rpc/ashveil_melden', { method: 'POST', keepalive: true, headers: { apikey: z.key, Authorization: 'Bearer ' + z.token, 'Content-Type': 'application/json' }, body: JSON.stringify(argsVon(u)) })
      .then(r => { if (r.ok) K.schreib(S.unterwegs, null); }).catch(() => {});
  } catch (e) { /* nächstes Mal */ }
}
// Abmelden: was offen ist, gehört dem alten Konto (vorher gesendet); danach fängt der Browser leer an
export function leeren() { neu = leer(); geaendert = false; K.schreib(S.offen, null); K.schreib(S.unterwegs, null); K.schreib(S.feldzuege, null); try { sessionStorage.removeItem(FELDZUG); } catch (e) { /* egal */ } feldzug = null; }

let gestartet = false;
export function starten() {
  if (gestartet) return; gestartet = true;
  // einmal je Seite: über alle Inselwechsel ohne Neuladen (durchgang.js löst es nicht mit dem Durchgang)
  DURCHGANG.dauerhaft(() => {
    setInterval(sichern, 5000);
    setTimeout(() => DURCHGANG.dauerhaft(() => { senden(); setInterval(senden, 60000); }), 6000);   // erst nach dem Inselwechsel-Abschied des alten Tabs
    addEventListener('pagehide', zumAbschied);
    document.addEventListener('visibilitychange', () => { if (document.hidden) sichern(); });
  });
}

// ---------- Anzeige: Werte des Kontos plus Offenes (angemeldet), sonst nur die im Browser ----------
export function anzeige() {
  sichern();
  const a = K.kontoAbbild();
  const basis = a?.werte ? { zaehler: a.werte.zaehler || {}, hoechst: a.werte.hoechst || {}, inseln: a.werte.inseln || [], faehig: a.werte.faehig || {} } : leer();
  const w = mischen(mischen(basis, K.lies(S.unterwegs)), K.lies(S.offen));
  const lokal = K.lies(S.feldzuege) || [], server = a?.sitzungen || [];
  const feldzuege = [...lokal, ...server.filter(s => !lokal.some(l => l.id === s.id))].sort((x, y) => (y.beginn > x.beginn ? 1 : -1)).slice(0, 10);
  return { ...w, feldzuege, seit: a?.werte?.seit || null, konto: !!a };
}
