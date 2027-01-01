// Konto des neuen Spiels: Anmeldung mit Name und Passwort (dieselben Konten wie die Quizbude und das alte Spiel), der feste Held
// und die Werte fürs Profil. Einziges Modul, das die Supabase-Anmeldung benutzt; die Mehrspieler-Kanäle (netz/kanal.js) bleiben
// ohne Sitzung. Als Gast liegt alles nur im Browser. Geschrieben wird nur über die Datenbank-Funktionen aus
// werkzeuge/migrationen/002_ashveil_konto.sql und 003_ashveil_feldzug.sql (Row Level Security, der Browser kennt nur den öffentlichen Schlüssel).
// Parameter: ?gast = ohne Anmeldung spielen (nur dieser Tab, für Prüfungen), ?konto=lokal = ohne Server, ?profil=x = getrennte Speicher.
import '../fassung.js?v=n0.136';
import { CONFIG } from '../../../js/config.js';
import { textPruefen } from '../../../js/filter.js';
import { supabaseLaden } from './supabase_laden.js?v=n0.136';

const P = new URLSearchParams(location.search);
const VOR = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : '');
export const SPEICHER = { held: 'ashveil.held', konto: VOR + 'konto', gast: VOR + 'gast', auth: VOR + 'auth' };
export const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
export const schreib = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ohne Speicher */ } };
export const ohneServer = () => P.get('konto') === 'lokal' || !CONFIG?.url;

// ---------- Supabase: eigener Client mit gespeicherter Sitzung (Schlüssel ashveil.auth, unabhängig vom alten Spiel) ----------
let sbVersprechen = null, token = null;
function client() {
  sbVersprechen ||= (async () => {
    if (ohneServer()) return null;
    await supabaseLaden();
    const sb = window.supabase.createClient(CONFIG.url, CONFIG.key, {
      auth: { storageKey: SPEICHER.auth, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
    // Zugangsschlüssel merken: beim Verlassen der Seite geht das letzte Paket ohne Warten (konto/zaehler.js, keepalive)
    // War der Server beim Start nicht da, gilt die Sitzung ab hier (sitzung() hat das Konto-Abbild dann behalten)
    sb.auth.onAuthStateChange((art, s) => { token = s?.access_token || null; if (!ich && s?.user && lies(SPEICHER.konto)?.id === s.user.id) ich = spielerVon(s.user); });
    return sb;
  })().catch(e => { console.warn('Konto: Supabase nicht verfügbar', e); return null; });
  return sbVersprechen;
}
export const zugang = () => token ? { url: CONFIG.url, key: CONFIG.key, token } : null;

// ---------- Namen und Fehler wie im alten Spiel (js/server.js), damit dieselben Konten gelten ----------
const pw = p => p + '#qb26';   // Supabase will mindestens 6 Zeichen, die Quizbude erlaubt 4
function mailVon(name) {
  const lokal = name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/\./g, '-').replace(/[^a-z0-9_-]/g, '');
  return `${lokal}@quizbude.app`;
}
export function nameFehler(name, neu = false) {
  if (name.length < 3) return 'Der Name braucht mindestens 3 Zeichen.';
  if (name.length > 16) return 'Der Name darf höchstens 16 Zeichen haben.';
  if (!/^[A-Za-zÄÖÜäöüß0-9_.-]+$/.test(name)) return 'Im Namen gehen nur Buchstaben, Ziffern, Punkt, Strich und Unterstrich.';
  if (neu && /admin/i.test(name)) return 'Dieser Name ist reserviert. Such dir einen anderen aus.';
  if (neu && textPruefen(name) !== 'ok') return 'Den Namen nehmen wir lieber nicht. Such dir einen anderen aus.';
  return '';
}
export function passwortFehler(p) { return p.length < 4 ? 'Das Passwort braucht mindestens 4 Zeichen.' : ''; }
function uebersetzen(err) {
  const m = (err?.message || String(err)).toLowerCase();
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('duplicate')) return 'Den Namen gibt es schon. Melde dich damit an oder nimm einen anderen.';
  if (m.includes('invalid login')) return 'Name oder Passwort stimmt nicht.';
  if (m.includes('database error saving new user')) return 'Das Konto ließ sich nicht anlegen. Vielleicht sind neue Konten gerade geschlossen.';
  if (m.includes('rate limit')) return 'Zu viele Versuche. Warte kurz und versuch es dann noch einmal.';
  if (m.includes('fetch') || m.includes('network') || m.includes('load failed')) return 'Der Server ist gerade nicht erreichbar. Spiel als Gast oder versuch es gleich noch einmal.';
  return 'Das hat nicht geklappt: ' + (err?.message || err);
}
const spielerVon = u => u ? { id: u.id, name: u.user_metadata?.name || (u.email || '').split('@')[0] || 'Unbekannt' } : null;

// ---------- Wer spielt: angemeldet (ich), Gast (gemerkt oder ?gast) oder noch offen ----------
let ich = null;
export const angemeldet = () => ich;
// Schnell und ohne Netz: gibt es eine gespeicherte Sitzung? (für den ersten Bildschirm)
export const sitzungGemerkt = () => !ohneServer() && !!lies(SPEICHER.auth)?.access_token;
export const gastGewaehlt = () => P.has('gast') || lies(SPEICHER.gast) === 1;
export function gastWaehlen() { schreib(SPEICHER.gast, 1); }
export async function sitzung() {
  const sb = await client(); if (!sb) return (ich = null);
  try { const { data } = await sb.auth.getSession(); token = data.session?.access_token || null; ich = spielerVon(data.session?.user); }
  catch (e) { ich = null; }
  if (ich) schreib(SPEICHER.konto, { ...(lies(SPEICHER.konto) || {}), id: ich.id, name: ich.name });
  // Nur wenn die Sitzung wirklich vorbei ist: ohne Netz bleibt sie gemerkt, und der Held spielt mit seinem Stand weiter (sonst fände er den eines Gastes)
  else if (lies(SPEICHER.konto) && !sitzungGemerkt()) schreib(SPEICHER.konto, null);
  return ich;
}
export async function anmelden(name, passwort, neu = false) {
  const sb = await client();
  if (!sb) throw new Error('Der Server ist gerade nicht erreichbar. Spiel als Gast oder versuch es später noch einmal.');
  const { data, error } = neu
    ? await sb.auth.signUp({ email: mailVon(name), password: pw(passwort), options: { data: { name } } })
    : await sb.auth.signInWithPassword({ email: mailVon(name), password: pw(passwort) });
  if (error) throw new Error(uebersetzen(error));
  if (!data.session) throw new Error('Konto angelegt, aber die Anmeldung fehlt noch. Melde dich einmal mit Name und Passwort an.');
  token = data.session.access_token;
  ich = spielerVon(data.session.user);
  schreib(SPEICHER.konto, { id: ich.id, name: ich.name });
  schreib(SPEICHER.gast, null);
  return ich;
}
// Abmelden: offene Werte noch schicken, dann Sitzung, Konto-Abbild und den Helden dieses Kontos aus dem Browser nehmen
export async function abmelden() {
  try { const z = await import('./zaehler.js?v=n0.136'); await z.senden({ warten: true }); z.leeren(); } catch (e) { /* weiter */ }
  try { await (await import('./feldzug_konto.js?v=n0.136')).senden(); } catch (e) { /* der Stand bleibt unter diesem Konto im Browser */ }
  const sb = await client();
  try { await sb?.auth.signOut({ scope: 'local' }); } catch (e) { /* egal */ }
  ich = null; token = null;
  schreib(SPEICHER.konto, null); schreib(SPEICHER.held, null); schreib(SPEICHER.gast, null);
}

// ---------- Datenbank-Funktionen ----------
async function rpc(name, args = {}) {
  const sb = await client(); if (!sb || !ich) throw new Error('Nicht angemeldet');
  const { data, error } = await sb.rpc(name, args);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
}
export const melden = args => rpc('ashveil_melden', args);
export const feldzugLaden = () => rpc('ashveil_feldzug_laden');
export const feldzugSichern = args => rpc('ashveil_feldzug_sichern', args);
// Alles des Kontos laden und im Browser abbilden (Held, Werte, letzte Feldzüge)
export async function kontoLaden() {
  const d = await rpc('ashveil_laden');
  schreib(SPEICHER.konto, { id: ich.id, name: ich.name, held: d.held, werte: d.werte, sitzungen: d.sitzungen, geladen: Date.now() });
  return d;
}
export const kontoAbbild = () => (ich || sitzungGemerkt()) ? lies(SPEICHER.konto) : null;

// ---------- Der Held: einmal erschaffen, danach fest. Im Browser unter ashveil.held (start.js, heldenwahl.js, Profil) ----------
const heldOk = h => h && /^[a-z_]{2,24}$/.test(h.klasse) && /^[a-z_0-9]{2,24}$/.test(h.waffe) && /^[a-z_]{2,24}$/.test(h.element);
export const heldImBrowser = () => { const h = lies(SPEICHER.held); return heldOk(h) ? h : null; };
const heldMischen = (konto, lokal) => {
  // Stufe und Erfahrung: der weitere Stand gewinnt (im Browser kann ein Aufstieg noch auf dem Weg sein)
  const weiter = lokal && lokal.klasse === konto.klasse && ((lokal.stufe || 1) > (konto.stufe || 1) || ((lokal.stufe || 1) === (konto.stufe || 1) && (lokal.xp || 0) > +konto.xp));
  return { klasse: konto.klasse, waffe: konto.waffe, element: konto.element, stufe: weiter ? lokal.stufe : konto.stufe || 1, xp: weiter ? lokal.xp : +konto.xp || 0 };
};
// h = { klasse, waffe, element }: im Browser merken und, wenn angemeldet, im Konto festlegen. Hat das Konto schon einen Helden,
// gilt der (kommt zurück). Ohne Netz bleibt offen: true, die nächste Anmeldung holt es nach.
export async function heldFestlegen(h) {
  const neu = { klasse: h.klasse, waffe: h.waffe, element: h.element, stufe: 1, xp: 0 };
  try { localStorage.removeItem('ashveil.element'); localStorage.removeItem('ashveil.klasse'); } catch (e) { /* ohne Speicher */ }
  if (!ich) { schreib(SPEICHER.held, { ...neu, offen: !gastGewaehlt() && sitzungGemerkt() }); return neu; }
  try {
    const r = await rpc('ashveil_held_erschaffen', { p_klasse: neu.klasse, p_waffe: neu.waffe, p_element: neu.element });
    const fest = heldMischen(r, null);
    schreib(SPEICHER.held, fest);
    return fest;
  } catch (e) {
    console.warn('Konto: Held nicht gespeichert, später noch einmal', e);
    schreib(SPEICHER.held, { ...neu, offen: true });
    return neu;
  }
}
// Gast: Klasse und Element jederzeit frei wechseln. Stufe und Erfahrung bleiben, der Feldzug geht mit (stand.js mitnehmen).
// Mit Konto steht der Held fest, dann kommt er unverändert zurück.
export async function heldWechseln(h) {
  const alt = heldImBrowser(); if (ich || sitzungGemerkt()) return alt;
  const neu = { klasse: h.klasse, waffe: h.waffe, element: h.element, stufe: alt?.stufe || 1, xp: alt?.xp || 0 };
  schreib(SPEICHER.held, neu);
  try { (await import('../feldzug/stand.js?v=n0.136')).mitnehmen(); } catch (e) { console.warn('Feldzug des Gastes nicht umgeschrieben', e); }
  return neu;
}
// Nach dem Anmelden und bei jedem Start (angemeldet): Konto laden, Held abgleichen, Gast-Werte übernehmen.
// Gibt den Helden zurück (oder null: dann öffnet der Aufrufer die Heldenerschaffung).
export async function abgleichen() {
  if (!ich) return heldImBrowser();
  const d = await kontoLaden();
  const lokal = heldImBrowser();
  let held = null;
  if (d.held) held = heldMischen(d.held, lokal);                        // das Konto hat einen Helden: der gilt
  else if (lokal) held = heldMischen(await heldFestlegen(lokal), lokal);  // Gast-Held (oder offener) wird der Held des Kontos, Stufe bleibt
  if (held) schreib(SPEICHER.held, held); else schreib(SPEICHER.held, null);
  // Gast-Werte dieses Browsers und Offenes gehen als Paket ins Konto (zaehler.js zählt sie als Zuwachs)
  import('./zaehler.js?v=n0.136').then(z => z.senden()).catch(() => {});
  return held;
}
