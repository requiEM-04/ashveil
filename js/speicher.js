// Spielstand: sofort im Browser, gesammelt in die Cloud. Alle Schlüssel beginnen mit „wisp.“.
import { standLaden, standSpeichern } from './server.js?v=0.3.0';
import { neueMeta, neueStat, effekte } from './meta.js?v=0.3.0';
import { inselErzeugen } from './welt.js?v=0.3.0';

export const AKTUELL = 3;

// Kette kleiner Umwandlungen, die alte Stände auf die aktuelle Version heben.
const HEBEN = {
  // 0.1 → 0.2: neues Spielprinzip. Die alte Insel passt nicht mehr, Erbe bleibt, Gekauftes wird gutgeschrieben.
  1: s => {
    const alt = s.meta || {};
    const gekauft = Object.values(alt.upg || {}).reduce((a, b) => a + b, 0);
    s.meta = { ...neueMeta(), erbe: (alt.erbe || 0) + gekauft * 10 };
    s.lauf = null;
    s.version = 2;
    return s;
  },
  // 0.2 → 0.3: Münzen statt Licht, Laterne weg (Kosten zurück), Schrein wird Rathaus, Regionen dazu
  2: s => {
    const z = s.lauf;
    if (z && z.felder) {
      z.vorrat = z.vorrat || {};
      z.vorrat.muenzen = Math.round(z.vorrat.licht || 0); delete z.vorrat.licht;
      z.felder.forEach((f, i) => {
        if (f.bau === 'laterne') {
          z.vorrat.holz = (z.vorrat.holz || 0) + 15; z.vorrat.stein = (z.vorrat.stein || 0) + 8;
          Object.assign(f, { bau: null, stufe: 0 });
          for (const p of z.leute || []) { if (p.job === i) p.job = null; if (p.heim === i) p.heim = null; }
        }
        if (f.bau === 'schrein') f.bau = 'rathaus';
        if (f.fund && f.fund.licht) f.fund = { muenzen: f.fund.licht };
      });
      // Regionen nachtragen: gleiche Insel-Größe, gleiche Reihenfolge der Felder
      try {
        const neu = inselErzeugen(z.seed, z.insel || 1, 0, 1);
        if (neu.felder.length === z.felder.length) {
          z.regionen = neu.regionen;
          z.felder.forEach((f, i) => {
            const n = neu.felder[i];
            f.reg = n.reg;
            if (n.besonders && f.nebel && n.typ === f.typ) f.besonders = n.besonders;
          });
          for (const reg of z.regionen) reg.erschlossen = z.felder.every(f => f.reg !== reg.id || !f.nebel);
        } else z.regionen = [];
      } catch { z.regionen = []; }
      const alt = z.aufgabe || 0;
      z.aufgabe = alt <= 6 ? alt : alt + 1;
      const frei = new Set((z.frei || []).filter(t => t !== 'laterne').map(t => (t === 'schrein' ? 'rathaus' : t)));
      if (z.aufgabe >= 6) { frei.add('markt'); frei.add('lager'); }
      if (z.aufgabe >= 7) frei.add('brunnen');
      if (z.aufgabe >= 9) frei.add('rathaus');
      z.frei = [...frei];
      z.v = 3;
      z.merkmale = z.merkmale || [];
    }
    // Erbe wird zu Wissen; alles im alten Ahnenhain Gekaufte gibt es zurück, um es auf der neuen Karte auszugeben
    const alt = s.meta || {};
    const BASIS = { fleiss: 5, ernte: 5, licht: 6, bau: 8, lager: 6, start: 4, leute: 8, funde: 10, handel: 6 };
    let zurueck = 0;
    for (const [id, n] of Object.entries(alt.upg || {})) for (let k = 0; k < n; k++) zurueck += Math.round((BASIS[id] || 5) * Math.pow(k + 1, 1.5));
    s.meta = { ...neueMeta(), tutorial: !!alt.tutorial, insel: alt.insel || 1, inseln: alt.inseln || 0, gerettet: alt.gerettet || 0, wissen: (alt.erbe || 0) + zurueck, stat: neueStat() };
    if (z && z.felder) z.eff = effekte(s.meta, z.merkmale);
    s.version = 3;
    return s;
  },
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

export const leererStand = () => ({ version: AKTUELL, meta: neueMeta(), lauf: null, gespeichert: new Date(0).toISOString() });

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
