// Was der Held über seine Klasse hinaus mitbringt, für den Kampf zusammengefasst: Talente (talente.js), Ausrüstung (beutel.js) und was er
// aus der Heldenerschaffung mitbringt (vergangenheit.js, gerechnet und gedeckelt in erschaffung/wirkung.js).
// klassen.js und waffen.js fragen nur hier nach: hat(id) = Talent gewählt, faehig(id, d) = Fähigkeit mit geänderten Zahlen,
// wert(name) = Summe aus der Ausrüstung (schaden, schutz, lauf, ulti, abkling als Anteile, sieg = Leben je besiegtem Gegner). Ohne das alles ist es leer: dann gelten genau die Grundwerte.
import { aktive } from './talente_daten.js?v=n0.120';
import { DECKEL, ERSTE, NAH_BIS, NOT_UNTER } from '../erschaffung/wirkung.js?v=n0.120';

export class Gaben {
  constructor() { this.talente = new Set(); this.geaendert = {}; this.werte = {}; this.held = {}; this.erste = null; }
  talenteSetzen(klasse, stufe, gewaehlt) {
    this.talente = new Set(); this.geaendert = {};
    for (const t of aktive(klasse, stufe, gewaehlt)) {
      this.talente.add(t.id);
      for (const [f, w] of Object.entries(t.aendert || {})) (this.geaendert[f] ||= []).push(w);
    }
  }
  // werte: { schaden: 0.05, leben: 10 … }, was die angelegten Sachen zusammen geben
  ausruestungSetzen(werte) { this.werte = { ...werte }; }
  // werte: kampf() aus erschaffung/wirkung.js, erste: Kennung der Fähigkeit, die er zuerst gelernt hat (KLASSEN kit)
  heldSetzen(werte, erste = null) { this.held = { ...werte }; this.erste = erste; }
  hat(id) { return this.talente.has(id); }
  faehig(id, d) {
    for (const w of this.geaendert[id] || []) { d = { ...d }; for (const [feld, x] of Object.entries(w)) d[feld] = typeof x === 'function' ? x(d[feld]) : x; }
    const m = this.abkling(id); return m !== 1 && d.abkling ? { ...d, abkling: d.abkling * m } : d;
  }
  wert(name) { return (this.werte[name] || 0) + (this.held[name] || 0); }
  // Faktor auf die Abklingzeit der Fähigkeit id (Magier: element_q, element_e)
  abkling(id) { return (1 - this.wert('abkling')) * (this.erste === id ? 1 - ERSTE : 1); }
  // Schadensfaktor gegen ein Ziel: weite in m, gross = großer Gegner, leben = Anteil Leben des Helden
  schaden({ art, weite, gross, leben }) {
    const h = this.held, not = leben < NOT_UNTER ? h.not || 0 : 0;
    const n = (h.immer || 0) + (art === 'hieb' || weite <= NAH_BIS ? h.nah || 0 : h.fern || 0) + (gross ? h.gross || 0 : 0);
    return 1 + this.wert('schaden') + Math.min(DECKEL.schaden + (not ? DECKEL.not : 0), n + not);
  }
}
