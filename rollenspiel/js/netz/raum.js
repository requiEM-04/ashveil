// Ein Raum für bis zu vier: vierstelliger Code wie „4821“, Link …/?raum=4821 (führt direkt in den Raum).
// Wer den Raum erstellt hat (früheste Eintrittszeit), bestimmt die Tageszeit und rechnet die Gegner für alle (Gastgeber).
// Wer im Raum ist, sieht man über die Anwesenheit im Kanal „ashveil-raum-CODE“. Die ersten vier (nach Eintrittszeit) spielen,
// ein Fünfter bekommt „Raum voll“. Jeder verbindet sich mit jedem (je Mitspieler eine Verbindung, zu viert also drei).
// Über denselben Kanal laufen der Verbindungsaufbau und, falls nötig, der Umweg: brauchen ihn mehrere, geht eine Nachricht
// an alle zugleich (mit den Verbindungsnummern je Empfänger), damit der Kanal nicht überläuft.
import { kanalOeffnen } from './kanal.js?v=n0.107';
import { Verbindung } from './verbindung.js?v=n0.107';

export const PLAETZE = 4;

// belegt: Codes, in denen gerade jemand ist (aus dem Treffpunkt), werden nicht vergeben
export function raumCode(belegt = new Set()) {
  let c;
  for (let i = 0; i < 40; i++) { c = String(Math.floor(1000 + Math.random() * 9000)); if (!belegt.has(c)) break; }
  return c;
}
export const codeOk = c => /^\d{4}$/.test(c || '');
// Eingabe säubern: nur Ziffern („48 21“, „#4821“ → „4821“)
export const codeAus = t => String(t || '').replace(/\D/g, '').slice(0, 4);

export function einladeLink(code) {
  const P = new URLSearchParams(location.search);
  return location.origin + location.pathname + '?raum=' + encodeURIComponent(code) + (P.get('netz') === 'lokal' ? '&netz=lokal' : '');
}

// Beitrittszeit je Tab (sessionStorage), übersteht Neuladen; netz.js löscht sie beim Verlassen des Raums (raumMerken(null))
export const SEIT_MERK = 'ashveil.raumSeit';
const nachSeit = (a, b) => (a.seit || 0) - (b.seit || 0) || (a.id < b.id ? -1 : 1);
const STILLE = 6000;     // ms ohne Daten, bis ein aus der Anwesenheit Verschwundener wirklich weg ist

export class Raum {
  // beiMitspieler(profil, neu): jemand kommt (neu) oder hat sein Profil geändert; beiGeht(id); beiDaten(m, von);
  // beiVerbunden(id, weg): die Verbindung zu id steht (direkt oder Umweg); beiStatus(status, info)
  constructor(konto, { beiMitspieler, beiGeht, beiDaten, beiVerbunden, beiStatus }) {
    Object.assign(this, { konto, beiMitspieler, beiGeht, beiDaten, beiVerbunden, beiStatus });
    this.code = null; this.kanal = null; this.ersterId = null; this.platz = -1;
    this.andere = new Map();          // id → Profil, nach Eintrittszeit
    this.verbindungen = new Map();    // id → Verbindung
    this.status = 'aus';      // aus | betreten | warten | verbinden | verbunden | voll
    this.letzterUmweg = new Map();    // je Nachrichtenart: Zeitpunkt der letzten Lage über den Umweg
    this.frueh = new Map();           // id → Aufbau-Nachrichten, die vor seiner Anwesenheit ankamen
  }
  get link() { return this.code ? einladeLink(this.code) : ''; }
  get spieler() { return [...this.andere.values()]; }
  // Zu zweit hieß es „der andere“: der erste der anderen (für ältere Stellen)
  get anderer() { return this.spieler[0] || null; }
  get verbindung() { return this.verbindungen.values().next().value || null; }
  // Ersteller: wer zuerst im Raum war; allein ist man es selbst
  get binErsteller() { return !this.andere.size || this.ersterId === this.konto.id; }
  get ersteller() { return this.ersterId === this.konto.id ? { ...this.konto.profil(), ich: true } : this.andere.get(this.ersterId) || null; }
  // Weg über alle Verbindungen: Umweg, sobald einer ihn braucht; direkt, wenn alle stehenden direkt sind
  get weg() {
    const w = [...this.verbindungen.values()].map(v => v.weg);
    return w.includes('umweg') ? 'umweg' : w.includes('direkt') ? 'direkt' : w.length ? 'aufbau' : null;
  }
  wegVon(id) { return this.verbindungen.get(id)?.weg || null; }
  rttVon(id) { return this.verbindungen.get(id)?.rtt || 0; }
  verbundenMit(id) { const w = this.wegVon(id); return w === 'direkt' || w === 'umweg'; }
  get verbundene() { return [...this.verbindungen].filter(([, v]) => v.weg === 'direkt' || v.weg === 'umweg').map(([id]) => id); }

  statusSetzen(s, info = '') { this.status = s; this.info = info; this.beiStatus?.(s, info); }
  statusNeu(info = '') {
    if (!this.kanal) return;
    this.statusSetzen(!this.andere.size ? (this.platz < 0 ? 'betreten' : 'warten') : this.verbundene.length ? 'verbunden' : 'verbinden', info || this.info);
  }

  async betreten(code) {
    if (this.code === code && this.kanal) return;
    await this.verlassen();
    this.code = code;
    this.statusSetzen('betreten');
    const k = this.kanal = await kanalOeffnen('ashveil-raum-' + code, this.konto.id);
    if (this.kanal !== k) return;          // inzwischen verlassen
    k.beiNachricht(m => this.nachricht(m));
    // Kommt man aus dem Warteraum als dessen Ersteller (?gruppe=ersteller), bleibt man Ersteller (Tageszeit, Gegner),
    // auch wenn die Mitspieler schneller laden
    // (erst hier gelesen: der Warteraum lädt dieses Modul schon im Menü, bevor er ?gruppe setzt)
    const q = new URLSearchParams(location.search);
    this.seit = Date.now() - (q.get('gruppe') === 'ersteller' && q.get('raum') === code ? 60000 : 0);
    // Neu geladen im selben Raum (Inselwechsel, F5): alte Reihenfolge behalten, der Ersteller bleibt Ersteller
    try {
      const alt = JSON.parse(sessionStorage.getItem(SEIT_MERK) || 'null');
      if (alt?.code === code && alt.seit > 0) this.seit = Math.min(this.seit, alt.seit);
      sessionStorage.setItem(SEIT_MERK, JSON.stringify({ code, seit: this.seit }));
    } catch (e) { /* ohne Speicher: neue Reihenfolge */ }
    this.platz = -1;
    k.beiPraesenz(l => this.anwesend(l));
    await k.praesenz({ ...this.konto.profil(), seit: this.seit });
    if (this.status === 'betreten') this.statusSetzen('warten', k.fehler ? 'Treffpunkt nur lokal: ' + k.fehler : '');
  }

  // Profil im Raum erneuern (Klasse oder Bild geändert)
  profilNeu() { if (this.kanal) this.kanal.praesenz({ ...this.konto.profil(), seit: this.seit }); }

  anwesend(liste) {
    if (!this.kanal) return;
    this.liste = liste;
    const l = [...liste].sort(nachSeit);
    this.platz = l.findIndex(p => p.id === this.konto.id);
    this.ersterId = l[0]?.id || null;
    if (this.platz >= PLAETZE) { this.verlassen().then(() => this.statusSetzen('voll')); return; }
    const da = l.slice(0, PLAETZE).filter(p => p.id !== this.konto.id);
    const ids = new Set(da.map(p => p.id));
    // Gegangen? Kurz aus der Anwesenheit verschwunden (Netz hakt, Tab lädt oder liegt im Hintergrund):
    // solange von ihm noch Daten kommen, bleibt die Verbindung; erst nach 6 s Stille ist er weg
    clearTimeout(this.pruefUhr); this.pruefUhr = null;
    let warten = false;
    for (const id of [...this.andere.keys()]) {
      if (ids.has(id)) continue;
      const v = this.verbindungen.get(id);
      if (v && performance.now() - v.zuletzt < STILLE) { warten = true; continue; }
      this.entfernen(id);
    }
    if (warten) this.pruefUhr = setTimeout(() => { this.pruefUhr = null; this.anwesend(this.liste || []); }, 2000);
    for (const p of da) {
      const neu = !this.andere.has(p.id);
      this.andere.set(p.id, p);
      if (neu) { this.verbindungBauen(p); this.fruehNachholen(p.id); }
      this.beiMitspieler?.(p, neu);
    }
    // Reihenfolge nach Eintrittszeit (Anzeige, Plätze)
    this.andere = new Map([...this.andere].sort(([, a], [, b]) => nachSeit(a, b)));
    this.statusNeu();
  }

  fruehNachholen(id) {
    const l = this.frueh.get(id);
    if (!l) return;
    this.frueh.delete(id);
    const jetzt = performance.now();
    for (const x of l) if (jetzt - x.t < 15000) this.nachricht(x.m);
  }

  entfernen(id) {
    this.verbindungen.get(id)?.schliessen();
    this.verbindungen.delete(id);
    if (this.andere.delete(id)) this.beiGeht?.(id);
  }

  // Jede Verbindung hat eine Nummer. Nachrichten tragen die eigene (vn) und die des Gegenübers (gn), soweit bekannt.
  // So landen alte Nachrichten nie in einer neuen Verbindung, und fängt der andere neu an (Seite neu geladen),
  // fängt man selbst auch neu an.
  verbindungBauen(p, gegenNr = null) {
    const an = p.id;
    this.verbindungen.get(an)?.schliessen();
    const nr = Math.random().toString(36).slice(2, 10);
    const raus = (typ, mehr) => {
      const v = this.verbindungen.get(an);
      if (!v || v.nr !== nr) return;
      this.kanal?.senden({ an, von: this.konto.id, typ, vn: nr, gn: v.gegenNr, ...mehr });
    };
    const v = new Verbindung({
      nr,
      hoeflich: this.konto.id > an,
      signal: m => raus('sig', { m }),
      beiDaten: m => this.beiDaten?.(m, an),
      beiZustand: w => {
        if (this.verbindungen.get(an) !== v) return;
        this.statusNeu(w);
        if (w === 'direkt' || w === 'umweg') this.beiVerbunden?.(an, w);
      },
    });
    v.gegenNr = gegenNr;
    // Umweg nur an diesen einen (Ping, Nachrichten an einen): zuverlässige immer, Lage je Art höchstens 10-mal pro Sekunde
    v.letzterUmweg = new Map();
    v.umwegSenden = (text, sicher, art = '') => {
      const jetzt = performance.now();
      if (!sicher && jetzt - (v.letzterUmweg.get(art) || 0) < 95) return;
      if (!sicher) v.letzterUmweg.set(art, jetzt);
      raus('d', { t: text });
    };
    this.verbindungen.set(an, v);
    return v;
  }

  nachricht(m) {
    if (!m || m.von === this.konto.id) return;
    // Umweg an mehrere: { typ: 'dm', von, z: { id: [vn, gn] }, t } → wie eine einzelne Nachricht an mich
    if (m.typ === 'dm') {
      const z = m.z?.[this.konto.id];
      if (!z) return;
      m = { an: this.konto.id, von: m.von, typ: 'd', vn: z[0], gn: z[1], t: m.t };
    }
    if (m.an !== this.konto.id) return;
    const p = this.andere.get(m.von);
    let v = this.verbindungen.get(m.von);
    if (!p || !v) {
      // Sein Angebot kam vor seiner Anwesenheit (zu viert häufig): aufheben und nachholen, sobald er da ist.
      // Sonst wartet jeder auf das Angebot des anderen, und es bleibt beim Umweg.
      const l = this.frueh.get(m.von) || [];
      if (l.length < 80) { l.push({ m, t: performance.now() }); this.frueh.set(m.von, l); }
      return;
    }
    if (m.gn && m.gn !== v.nr) return;                       // war für eine frühere Verbindung von mir
    if (v.gegenNr && m.vn !== v.gegenNr) {
      if (m.gn) return;
      // Der andere hat neu angefangen: ich auch, mit seiner Nummer
      v = this.verbindungBauen(p, m.vn);
      this.statusNeu();
    } else if (!v.gegenNr) v.gegenNr = m.vn;
    if (m.typ === 'sig') v.annehmen(m.m);
    else if (m.typ === 'd') { if (v.weg === 'aufbau') v.wegSetzen('umweg'); v.umwegAnkunft(m.t); }
  }

  // An alle (an = null) oder an einen. Direkt je Verbindung; wer den Umweg braucht, bekommt eine gemeinsame Nachricht.
  senden(m, sicher = false, an = null) {
    if (!this.verbindungen.size) return;
    const text = JSON.stringify(m);
    const umweg = [];
    for (const [id, v] of this.verbindungen) {
      if (an && id !== an) continue;
      if (v.weg === 'direkt') v.textSenden(text, sicher, m.a);
      else if (v.weg === 'umweg') umweg.push([id, v]);
    }
    if (umweg.length === 1 || umweg.some(([, v]) => !v.gegenNr)) { for (const [, v] of umweg) v.textSenden(text, sicher, m.a); return; }
    if (!umweg.length) return;
    const jetzt = performance.now();
    if (!sicher && jetzt - (this.letzterUmweg.get(m.a) || 0) < 95) return;
    if (!sicher) this.letzterUmweg.set(m.a, jetzt);
    const z = {};
    for (const [id, v] of umweg) { z[id] = [v.nr, v.gegenNr]; v.gesendet += text.length; }
    this.kanal?.senden({ typ: 'dm', von: this.konto.id, z, t: text });
  }

  async verlassen() {
    clearTimeout(this.pruefUhr); this.pruefUhr = null;
    for (const id of [...this.andere.keys()]) this.entfernen(id);
    for (const v of this.verbindungen.values()) v.schliessen();
    this.verbindungen.clear();
    if (this.kanal) { this.kanal.verlassen(); this.kanal = null; }
    this.code = null; this.ersterId = null; this.platz = -1; this.frueh.clear();
    this.statusSetzen('aus');
  }
}
