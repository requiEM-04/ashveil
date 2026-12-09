// Ein Raum für zwei: vierstelliger Code wie „4821“, Link …/?raum=4821 (führt direkt in den Raum).
// Wer den Raum erstellt hat (früheste Eintrittszeit), bestimmt die Tageszeit für beide.
// Wer im Raum ist, sieht man über die Anwesenheit im Kanal „ashveil-raum-CODE“. Die ersten beiden (nach Eintrittszeit) spielen,
// ein Dritter bekommt „Raum voll“. Über denselben Kanal laufen der Verbindungsaufbau und, falls nötig, der Umweg.
import { kanalOeffnen } from './kanal.js?v=n0.45';
import { Verbindung } from './verbindung.js?v=n0.45';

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

export class Raum {
  constructor(konto, { beiMitspieler, beiDaten, beiStatus }) {
    Object.assign(this, { konto, beiMitspieler, beiDaten, beiStatus });
    this.code = null; this.kanal = null; this.anderer = null; this.verbindung = null;
    this.status = 'aus';      // aus | betreten | warten | verbinden | verbunden | voll
    this.letzterUmweg = 0;
  }
  get link() { return this.code ? einladeLink(this.code) : ''; }
  // Ersteller: wer zuerst im Raum war; allein ist man es selbst
  get binErsteller() { return !this.anderer || this.ersterId === this.konto.id; }
  get weg() { return this.verbindung?.weg || null; }

  statusSetzen(s, info = '') { this.status = s; this.info = info; this.beiStatus?.(s, info); }

  async betreten(code) {
    if (this.code === code && this.kanal) return;
    await this.verlassen();
    this.code = code;
    this.statusSetzen('betreten');
    const k = this.kanal = await kanalOeffnen('ashveil-raum-' + code, this.konto.id);
    if (this.kanal !== k) return;          // inzwischen verlassen
    k.beiNachricht(m => this.nachricht(m));
    // Kommt man aus dem Warteraum als dessen Ersteller (?gruppe=ersteller), bleibt man Ersteller (bestimmt die Tageszeit),
    // auch wenn der Mitspieler schneller lädt
    // (erst hier gelesen: der Warteraum lädt dieses Modul schon im Menü, bevor er ?gruppe setzt)
    const q = new URLSearchParams(location.search);
    this.seit = Date.now() - (q.get('gruppe') === 'ersteller' && q.get('raum') === code ? 60000 : 0);
    k.beiPraesenz(l => this.anwesend(l));
    await k.praesenz({ ...this.konto.profil(), seit: this.seit });
    if (this.status === 'betreten') this.statusSetzen('warten', k.fehler ? 'Treffpunkt nur lokal: ' + k.fehler : '');
  }

  // Profil im Raum erneuern (Klasse oder Bild geändert)
  profilNeu() { if (this.kanal) this.kanal.praesenz({ ...this.konto.profil(), seit: this.seit }); }

  anwesend(liste) {
    if (!this.kanal) return;
    this.liste = liste;
    const l = [...liste].sort((a, b) => (a.seit || 0) - (b.seit || 0) || (a.id < b.id ? -1 : 1));
    const platz = l.findIndex(p => p.id === this.konto.id);
    this.ersterId = l[0]?.id || null;
    if (platz >= 2) { this.verlassen().then(() => this.statusSetzen('voll')); return; }
    const anderer = l.slice(0, 2).find(p => p.id !== this.konto.id) || null;
    if (anderer && this.anderer?.id === anderer.id) { this.anderer = anderer; this.beiMitspieler?.(anderer, false); return; }
    // Kurz aus der Anwesenheit verschwunden (Netz hakt, Tab lädt oder liegt im Hintergrund):
    // solange noch Daten kommen, bleibt die Verbindung; erst nach 6 s Stille ist er weg
    if (!anderer && this.anderer && this.verbindung && performance.now() - this.verbindung.zuletzt < 6000) {
      clearTimeout(this.pruefUhr);
      this.pruefUhr = setTimeout(() => { this.pruefUhr = null; this.anwesend(this.liste || []); }, 2000);
      return;
    }
    clearTimeout(this.pruefUhr); this.pruefUhr = null;
    if (this.verbindung) { this.verbindung.schliessen(); this.verbindung = null; }
    this.anderer = anderer;
    if (!anderer) { this.statusSetzen(platz < 0 ? 'betreten' : 'warten'); this.beiMitspieler?.(null); return; }
    this.statusSetzen('verbinden');
    this.verbindungBauen(anderer);
    this.beiMitspieler?.(anderer, true);
  }

  // Jede Verbindung hat eine Nummer. Nachrichten tragen die eigene (vn) und die des Gegenübers (gn), soweit bekannt.
  // So landen alte Nachrichten nie in einer neuen Verbindung, und fängt der andere neu an (Seite neu geladen),
  // fängt man selbst auch neu an.
  verbindungBauen(anderer, gegenNr = null) {
    const an = anderer.id;
    const nr = Math.random().toString(36).slice(2, 10);
    const raus = (typ, mehr) => {
      const v = this.verbindung;
      if (!v || v.nr !== nr) return;
      this.kanal?.senden({ an, von: this.konto.id, typ, vn: nr, gn: v.gegenNr, ...mehr });
    };
    const v = this.verbindung = new Verbindung({
      nr,
      hoeflich: this.konto.id > an,
      signal: m => raus('sig', { m }),
      beiDaten: m => this.beiDaten?.(m),
      beiZustand: w => this.statusSetzen('verbunden', w),
    });
    v.gegenNr = gegenNr;
    // Umweg: zuverlässige Nachrichten immer, Lage höchstens 10-mal pro Sekunde
    v.umwegSenden = (text, sicher) => {
      const jetzt = performance.now();
      if (!sicher && jetzt - this.letzterUmweg < 95) return;
      if (!sicher) this.letzterUmweg = jetzt;
      raus('d', { t: text });
    };
  }

  nachricht(m) {
    if (!m || m.an !== this.konto.id || !this.verbindung || m.von !== this.anderer?.id) return;
    let v = this.verbindung;
    if (m.gn && m.gn !== v.nr) return;                       // war für eine frühere Verbindung von mir
    if (v.gegenNr && m.vn !== v.gegenNr) {
      if (m.gn) return;
      // Der andere hat neu angefangen: ich auch, mit seiner Nummer
      v.schliessen();
      this.statusSetzen('verbinden');
      this.verbindungBauen(this.anderer, m.vn);
      v = this.verbindung;
    } else if (!v.gegenNr) v.gegenNr = m.vn;
    if (m.typ === 'sig') v.annehmen(m.m);
    else if (m.typ === 'd') { if (v.weg === 'aufbau') v.wegSetzen('umweg'); v.umwegAnkunft(m.t); }
  }

  senden(m, sicher = false) { this.verbindung?.senden(m, sicher); }

  async verlassen() {
    clearTimeout(this.pruefUhr); this.pruefUhr = null;
    if (this.verbindung) { this.verbindung.schliessen(); this.verbindung = null; }
    if (this.kanal) { this.kanal.verlassen(); this.kanal = null; }
    const hatte = !!this.anderer;
    this.anderer = null; this.code = null; this.ersterId = null;
    if (hatte) this.beiMitspieler?.(null);
    this.statusSetzen('aus');
  }
}
