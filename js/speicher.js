// Spielstand: sofort im Browser, gesammelt in die Cloud. Alle Schlüssel beginnen mit „wisp.“.
import { standLaden, standSpeichern } from './server.js?v=2.13.0';
import { neueMeta, wegeNachholen } from './feldzug.js?v=2.13.0';

export const AKTUELL = 9;

// Kette kleiner Umwandlungen, die alte Stände auf die aktuelle Version heben.
const HEBEN = {
  // Stände aus den früheren Spielen (0.1 bis 0.3): Ab 0.4 ist es ein neues Spiel, alles beginnt von vorn.
  1: s => ({ ...s, version: 5, meta: neueMeta(), lauf: null }),
  2: s => ({ ...s, version: 5, meta: neueMeta(), lauf: null }),
  3: s => ({ ...s, version: 5, meta: neueMeta(), lauf: null }),
  4: s => ({ ...s, version: 5, meta: neueMeta(), lauf: null }),
  5: s => ({ ...s, version: 6, meta: neueMeta(), lauf: null }),
  // Ab 2.0 ist es ein rundenbasiertes Bandenspiel mit Feldzug: alles beginnt von vorn.
  6: s => ({ version: 7, meta: neueMeta(), feldzug: null, gespeichert: s.gespeichert }),
  // 2.3: neue Rubriken (Kirche, Kalifat, Freistaat, Häretiker). Alles beginnt von vorn, auch Ruf und Vorrat.
  7: s => ({ version: 8, meta: neueMeta(), feldzug: null, gespeichert: s.gespeichert }),
  // 2.12: Wege und Talente. Wer schon aufgestiegen ist, darf seinen Weg nachträglich wählen, alte Werte-Aufstiege bleiben gültig.
  8: s => { if (s.feldzug) wegeNachholen(s.feldzug); return { ...s, version: 9 }; },
};

export function anheben(s) {
  if (!s || typeof s !== 'object') return null;
  s.version = s.version || 1;
  while (s.version < AKTUELL) {
    const f = HEBEN[s.version];
    if (!f) return null;
    s = f(s);
  }
  s.meta = { ...neueMeta(), ...(s.meta || {}) };
  return s;
}

export const leererStand = () => ({ version: AKTUELL, meta: neueMeta(), feldzug: null, gespeichert: new Date(0).toISOString() });

const schluessel = id => 'wisp.stand.' + id;

export function lokalLaden(id) {
  try { return anheben(JSON.parse(localStorage.getItem(schluessel(id)))); } catch { return null; }
}
export function lokalSpeichern(id, stand) {
  try { localStorage.setItem(schluessel(id), JSON.stringify(stand)); } catch { /* voll oder gesperrt */ }
}

// Lädt den neueren Stand aus Browser und Cloud
export async function laden(spieler) {
  const lokal = lokalLaden(spieler.id);
  if (spieler.gast) return lokal || leererStand();
  let cloud = null;
  try { cloud = anheben(await standLaden()); } catch (e) { console.warn('[Wisp] Cloud-Stand nicht geladen', e); }
  if (cloud && (!lokal || cloud.gespeichert >= lokal.gespeichert)) return cloud;
  return lokal || leererStand();
}

// Speichert lokal sofort und in die Cloud höchstens alle 20 s (oder sofort mit jetzt = true)
export class Speicher {
  constructor(spieler) {
    this.spieler = spieler;
    this.letzteCloud = 0;
    this.laeuft = false;
    this.offen = false;
    this.status = 'ok';
  }
  async sichern(stand, jetzt = false) {
    stand.version = AKTUELL;
    stand.gespeichert = new Date().toISOString();
    lokalSpeichern(this.spieler.id, stand);
    if (this.spieler.gast) return;
    const t = Date.now();
    if (!jetzt && t - this.letzteCloud < 20000) { this.offen = true; return; }
    if (this.laeuft) { this.offen = true; return; }
    this.laeuft = true; this.offen = false; this.letzteCloud = t;
    try {
      await standSpeichern(stand);
      this.status = 'ok';
    } catch (e) {
      this.status = 'fehler';
      this.offen = true;
      console.warn('[Wisp] Cloud-Speichern fehlgeschlagen', e);
    } finally { this.laeuft = false; }
  }
}
