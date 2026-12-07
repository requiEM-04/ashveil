// Das einzige Modul, das mit Supabase spricht. Der Rest des Spiels kennt nur diese Funktionen.
// Konten sind die Quizbude-Konten (gleicher Name, gleiches Passwort). Eigene Sitzung unter „wisp.auth“.
import { CONFIG } from './config.js?v=2.13.3';
import { textPruefen } from './filter.js?v=2.13.3';

export const sb = CONFIG.url && window.supabase
  ? window.supabase.createClient(CONFIG.url, CONFIG.key, {
    auth: { storageKey: 'wisp.auth', persistSession: true, autoRefreshToken: true },
  })
  : null;

export const online = () => !!sb;

// Genau wie in der Quizbude: Supabase will mindestens 6 Zeichen, dort reichen 4
const pw = p => p + '#qb26';

function mailVon(name) {
  const lokal = name.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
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

function uebersetzen(err) {
  const m = (err?.message || String(err)).toLowerCase();
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('duplicate')) return 'Den Namen gibt es schon. Melde dich damit an oder nimm einen anderen.';
  if (m.includes('invalid login')) return 'Name oder Passwort stimmt nicht.';
  if (m.includes('database error saving new user')) return 'Das Konto ließ sich nicht anlegen. Vielleicht sind neue Konten gerade geschlossen.';
  if (m.includes('rate limit')) return 'Zu viele Versuche. Warte kurz und probier es dann nochmal.';
  if (m.includes('fetch') || m.includes('network')) return 'Der Server ist gerade nicht erreichbar. Prüf die Verbindung und versuch es nochmal.';
  return 'Das hat nicht geklappt: ' + (err?.message || err);
}

// Was das Spiel von einem Konto braucht
export function spielerVon(user) {
  if (!user) return null;
  const m = user.user_metadata || {};
  const name = m.name || (user.email || '').split('@')[0] || 'Unbekannt';
  return { id: user.id, name };
}

// Ohne Zeichen und Farbe: die Quizbude setzt für ihr Profil selbst Standardwerte
export async function registrieren(name, passwort) {
  const { data, error } = await sb.auth.signUp({
    email: mailVon(name), password: pw(passwort),
    options: { data: { name } },
  });
  if (error) throw new Error(uebersetzen(error));
  if (!data.session) throw new Error('Konto angelegt, aber die Anmeldung fehlt noch. Melde dich einmal mit Name und Passwort an.');
  return spielerVon(data.session.user);
}

export async function anmelden(name, passwort) {
  const { data, error } = await sb.auth.signInWithPassword({ email: mailVon(name), password: pw(passwort) });
  if (error) throw new Error(uebersetzen(error));
  return spielerVon(data.user);
}

export async function abmelden() {
  try { await sb.auth.signOut({ scope: 'local' }); } catch { /* egal */ }
}

export async function sitzungHolen() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return spielerVon(data.session?.user || null);
}

// Spielstand in der Cloud (Tabelle wisp_spielstand, schreiben nur über wisp_speichern)
export async function standLaden() {
  const { data, error } = await sb.from('wisp_spielstand').select('daten,gespeichert').maybeSingle();
  if (error) throw new Error(uebersetzen(error));
  return data?.daten || null;
}

export async function standSpeichern(daten) {
  const { error } = await sb.rpc('wisp_speichern', { p_daten: daten, p_version: daten.version || 1 });
  if (error) throw new Error(error.message);
}
