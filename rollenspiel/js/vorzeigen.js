// Beim Laden einmal alles zeigen (25.12., Rückmeldung vom iPhone: „es hakt zwischendrin“). Was beim Vorwärmen außer Sicht, weit weg
// oder ausgeblendet ist, baut Shader, Puffer und Bindungen sonst erst, wenn es im Spiel zum ersten Mal ins Bild kommt: gemessen waren das
// je Insel 2 bis 14 Shader und bis zu 70 Teile, jedes ein Ruck. Unter Metal (iPhone) zählt erst ein echtes Zeichnen, übersetzen
// allein reicht nicht. Der Ladeschirm deckt die Bilder zu, danach steht alles wieder wie vorher.
//
// Lichter bleiben, wie sie sind: Ein Licht mehr in der Szene hieße andere Shader für alles. Auch in einer ausgeblendeten Gruppe, die
// hier kurz sichtbar wird, bleibt das Licht aus.
import * as T from 'drei';

const UNTER = new T.Matrix4().makeTranslation(0, -500, 0);   // leere InstancedMesh: ein Exemplar weit unter der Welt

// ohne: Objekte, die samt Kindern ausgelassen werden (freie Mitspieler-Plätze). versteckte: auch ausgeblendete Teile zeigen.
// Gibt eine Funktion zurück, die alles zurücksetzt. Reihenfolge: nach allen anderen vorwaermen(), zurück vor deren vorwaermenEnde().
export function allesZeigen(szene, { ohne = [], versteckte = true } = {}) {
  const aus = new Set(ohne), sicht = [], rand = [], leer = [], teil = [];
  const geh = (o, zuSehen) => {
    if (aus.has(o)) return;
    const an = zuSehen && o.visible;
    if (!an && !versteckte) return;
    if (o.isLight) { if (!an && o.visible) { sicht.push([o, true]); o.visible = false; } return; }
    if (!o.visible) { sicht.push([o, false]); o.visible = true; }
    if (o.isMesh || o.isSprite || o.isLine || o.isPoints) {
      if (o.isInstancedMesh && o.count === 0 && o.instanceMatrix.count > 0) {
        leer.push([o, o.instanceMatrix.array.slice(0, 16)]);
        o.count = 1; o.setMatrixAt(0, UNTER); o.instanceMatrix.needsUpdate = true;
      }
      if (o.frustumCulled) { rand.push(o); o.frustumCulled = false; }
      const G = o.geometry; if (G?.drawRange.count === 0) { teil.push(G); G.drawRange.count = 3; }   // noch leere Form (Pfützen, Risse): ein Dreieck
    }
    for (const k of o.children) geh(k, an);
  };
  geh(szene, true);
  return () => {
    for (const [o, v] of sicht) o.visible = v;
    for (const o of rand) o.frustumCulled = true;
    for (const G of teil) if (G.drawRange.count === 3) G.drawRange.count = 0;
    for (const [o, m] of leer) { if (o.count === 1) o.count = 0; o.instanceMatrix.array.set(m, 0); o.instanceMatrix.needsUpdate = true; }
  };
}
