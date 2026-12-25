// Leitblitze (Held-Zeit): dünne Blitze, die auch im Einfrieren zucken. Alle Zauber der Dunklen Blitze benutzen sie über _leit.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, RUECKSCHLAG); Konstruktor: this._rueckPools(szene); bild(dt): this.blitzeL.schritt(dt, kam)
import * as T from 'drei';
import { Blitze } from './teilchen.js?v=n0.130';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export const RUECKSCHLAG = {
  _rueckPools(szene) {
    this.blitzeL = new Blitze(szene, 48, { element: true });   // Leitpfade und Bodennetz (Held-Zeit: zucken auch im Einfrieren)
    this.blitzeL.setzen(v3(0, -480, 0), v3(0, -479, 0), { leben: 0.01 });
    if (this.kam) this.blitzeL.schritt(0.001, this.kam);
  },
  _leit(a, b, o = {}) { return this.blitzeL.setzen(a, b, { leben: o.leben ?? 0.1, breite: o.breite ?? 0.5, wild: o.wild ?? 0.3, neu: o.neu ?? [0], spitz: o.spitz }); },
};
