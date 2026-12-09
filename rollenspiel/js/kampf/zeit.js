// Zeit-Vertrag (Review 6). Ein fester Schritt ist 1/60 s (ein Takt). Vier Uhren, alle aus dieser einen Stelle:
//  welt         Gegner, Puppen, Geschosse, Brände, Plattformen, verzögerte Treffer, Zustände (Brand, Ladung, Betäubung),
//               Wiederkehr nach dem Fallen. Steht im Einfrieren, läuft im Trefferstopp mit 8 %.
//  spieler      eigener Held: Bewegung und Physik. Steht nur, wenn ein Mitspieler die Welt einfriert, als echter Physikstopp
//               (keine leere Eingabe: kein Fallen, kein Fallschaden, keine Plattform schiebt ihn).
//  spielerBild  Animation des eigenen Helden: wie spieler, im Trefferstopp mit 8 %.
//  darstellung  Teilchen und Spuren der Welt: steht im Einfrieren. Effekte am eigenen Helden laufen weiter (Held-Zeit).
//  ui           Kamera, HUD, Menüs, Töne, Tageszeit: läuft immer.
// Einfrieren: eine Instanz je Ulti { id, von, start, ende } in Takten (id = Kennung des Spielers + laufende Nummer).
// Ist eine fremde angekündigt oder läuft sie, ist die eigene Ulti gesperrt (F sagt warum).
// Kündigen zwei Spieler fast gleichzeitig an (innerhalb der Laufzeit im Netz), laufen beide: die Welt steht in der Vereinigung
// beider Fenster und keiner der beiden Helden wird angehalten. Das gilt auf beiden Rechnern gleich, ohne Absprache.
export const TAKT = 60;
const AUFTAUEN = 9;   // Takte nach dem Ende, bis die Instanz frei ist (Welt taut 0,15 s lang auf)

export class Zeitvertrag {
  constructor() { this.takt = 0; this.n = 0; this.ich = 'ich'; this.liste = []; }
  // Eigene oder fremde Ulti anmelden (frost, los in s ab jetzt); gibt die Instanz zurück
  anmelden(frost, los, von = this.ich, id = null) {
    const f = { id: id || `${von}:${++this.n}`, von, start: this.takt + Math.round(frost * TAKT), ende: this.takt + Math.round(los * TAKT) };
    this.liste = this.liste.filter(x => x.id !== f.id);
    this.liste.push(f);
    return f;
  }
  fremdBelegt() { return this.liste.some(f => f.von !== this.ich); }
  steht() { return this.liste.some(f => this.takt >= f.start && this.takt < f.ende); }
  schritt() { this.takt++; if (this.liste.length) this.liste = this.liste.filter(f => this.takt < f.ende + AUFTAUEN); }
  // dt je Uhr für diesen Schritt bzw. dieses Bild
  uhren(dt, { stopp = 0, gefroren = false, gehalten = false } = {}) {
    const bremse = stopp > 0 ? 0.08 : 1;
    return {
      welt: gefroren ? 0 : dt * bremse,
      spieler: gehalten ? 0 : dt,
      spielerBild: gehalten ? 0 : dt * bremse,
      darstellung: gefroren ? 0 : dt,
      ui: dt,
    };
  }
}
