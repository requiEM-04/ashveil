// Warteraum im Hauptmenü: Raum mit vierstelligem Code öffnen oder per Code beitreten, sehen wer da ist, gemeinsam starten.
// Eigener Kanal „ashveil-warte-CODE“ (nur Anwesenheit und das Startsignal). Beim Start betreten alle im Spiel den Raum
// „ashveil-raum-CODE“ wie über einen Einladelink (?raum=CODE), dort läuft die eigentliche Verbindung (raum.js), bis zu vier Spieler.
import { kanalOeffnen } from './kanal.js?v=n0.132';
import { raumCode, codeOk, codeAus, PLAETZE } from './raum.js?v=n0.132';

// Plätze wie im Spiel (raum.js): bis zu vier
export { codeOk, codeAus, PLAETZE };
const warte = ms => new Promise(ok => setTimeout(ok, ms));

export class Warteraum {
  // profil: { id, name, klasse, element }; beiAenderung(): Liste oder Zustand neu; beiStart(ort): der Ersteller startet;
  // beiEnde(grund): 'weg' (Ersteller ist gegangen) oder 'voll'
  constructor(profil, { beiAenderung, beiStart, beiEnde } = {}) {
    Object.assign(this, { profil, beiAenderung, beiStart, beiEnde });
    this.code = null; this.kanal = null; this.liste = []; this.erzeugt = false; this.hatteErsteller = false;
  }
  get ersteller() { return this.liste.find(p => p.ersteller) || null; }
  get binErsteller() { return this.erzeugt; }
  // Ersteller zuerst, dann nach Eintrittszeit; wer hinter PLAETZE steht, kommt nicht mit
  get platz() { return this.liste.findIndex(p => p.id === this.profil.id); }
  get dabei() { return this.liste.slice(0, PLAETZE); }
  get mitspieler() { return this.dabei.filter(p => p.id !== this.profil.id); }
  get plaetze() { return PLAETZE; }

  // Neuen Raum öffnen. Ist der Code schon vergeben (dort wartet schon ein Ersteller), nimmt er einen anderen.
  async erzeugen() {
    for (let i = 0; i < 4; i++) {
      await this.oeffnen(raumCode(), true);
      await warte(600);
      if (!this.liste.some(p => p.ersteller && p.id !== this.profil.id)) break;
      this.verlassen();
    }
    return this.code;
  }

  // Einem Raum beitreten: 'ok', 'code' (keine vier Ziffern), 'leer' (niemand wartet unter dem Code), 'voll'
  async beitreten(code) {
    code = codeAus(code);
    if (!codeOk(code)) return 'code';
    await this.oeffnen(code, false);
    const k = this.kanal;
    const bis = performance.now() + 4500;    // echte Zeit (bei stockendem Bild kommen Zeitgeber später)
    while (performance.now() < bis && !this.ersteller && this.kanal === k) await warte(150);
    if (this.kanal !== k) return 'leer';
    if (!this.ersteller) { this.verlassen(); return 'leer'; }
    await warte(250);     // kurz warten, falls gleichzeitig ein anderer beitritt
    if (this.platz >= PLAETZE) { this.verlassen(); return 'voll'; }
    return 'ok';
  }

  async oeffnen(code, erzeugt) {
    this.verlassen();
    Object.assign(this, { code, erzeugt, seit: Date.now(), hatteErsteller: false, liste: [] });
    const k = await kanalOeffnen('ashveil-warte-' + code, this.profil.id);
    if (this.code !== code) { k.verlassen(); return; }     // inzwischen verlassen
    this.kanal = k;
    k.beiNachricht(m => this.nachricht(m));
    k.beiPraesenz(l => this.anwesend(l));
    await k.praesenz(this.eigen());
  }
  eigen() { return { ...this.profil, seit: this.seit, ersteller: this.erzeugt }; }
  profilNeu(p) { this.profil = { ...this.profil, ...p }; this.kanal?.praesenz(this.eigen()); }

  anwesend(l) {
    if (!this.kanal) return;
    this.liste = [...l].sort((a, b) => (b.ersteller ? 1 : 0) - (a.ersteller ? 1 : 0) || (a.seit || 0) - (b.seit || 0) || (a.id < b.id ? -1 : 1));
    if (!this.erzeugt) {
      if (this.ersteller) this.hatteErsteller = true;
      else if (this.hatteErsteller) { this.verlassen(); this.beiEnde?.('weg'); return; }
      // später Hinzugekommene hinter den Plätzen gehen wieder
      if (this.hatteErsteller && this.platz >= PLAETZE) { this.verlassen(); this.beiEnde?.('voll'); return; }
    }
    this.beiAenderung?.();
  }

  // Nur der Ersteller startet, und nur mit Mitspieler. ort: { insel, von, an }, dort laden alle gleich
  starten(ort = null) {
    if (!this.erzeugt || !this.kanal || !this.mitspieler.length) return false;
    this.kanal.senden({ typ: 'start', code: this.code, von: this.profil.id, an: this.mitspieler.map(p => p.id), ort });
    return true;
  }
  nachricht(m) {
    if (m?.typ !== 'start' || m.code !== this.code || this.erzeugt) return;
    if (m.von !== this.ersteller?.id || !(m.an || []).includes(this.profil.id)) return;
    this.beiStart?.(m.ort);
  }

  verlassen() {
    if (this.kanal) { this.kanal.verlassen(); this.kanal = null; }
    this.code = null; this.liste = [];
  }
}
