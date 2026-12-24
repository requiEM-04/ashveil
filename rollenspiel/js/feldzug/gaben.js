// Was der Held über seine Klasse hinaus mitbringt, für den Kampf zusammengefasst: Talente (talente.js) und Ausrüstung (beutel.js).
// klassen.js und waffen.js fragen nur hier nach: hat(id) = Talent gewählt, faehig(id, d) = Fähigkeit mit geänderten Zahlen,
// wert(name) = Summe aus der Ausrüstung (schaden, schutz, lauf, ulti, abkling als Anteile, sieg = Leben je besiegtem Gegner). Ohne Talente und Ausrüstung ist alles leer: dann gelten genau die Grundwerte.
import { aktive } from './talente_daten.js?v=n0.121';

export class Gaben {
  constructor() { this.talente = new Set(); this.geaendert = {}; this.werte = {}; }
  talenteSetzen(klasse, stufe, gewaehlt) {
    this.talente = new Set(); this.geaendert = {};
    for (const t of aktive(klasse, stufe, gewaehlt)) {
      this.talente.add(t.id);
      for (const [f, w] of Object.entries(t.aendert || {})) (this.geaendert[f] ||= []).push(w);
    }
  }
  // werte: { schaden: 0.05, leben: 10 … }, was die angelegten Sachen zusammen geben
  ausruestungSetzen(werte) { this.werte = { ...werte }; }
  hat(id) { return this.talente.has(id); }
  faehig(id, d) {
    for (const w of this.geaendert[id] || []) { d = { ...d }; for (const [feld, x] of Object.entries(w)) d[feld] = typeof x === 'function' ? x(d[feld]) : x; }
    return this.werte.abkling && d.abkling ? { ...d, abkling: d.abkling * (1 - this.werte.abkling) } : d;
  }
  wert(name) { return this.werte[name] || 0; }
}
