// Licht auf dem Gesicht dessen, der im Gespräch im Bild ist. Unter Vordächern, im Gegenlicht und bei Nacht lagen die Augen sonst im Schwarzen.
// Kein eigenes Licht in der Szene (das kostete auf jedem Werkstoff und jedes Umschalten neue Programme): ein Aufschlag im Leuchten der Figuren,
// von schräg oben auf der abgewandten Seite, der um die Wange läuft und unter der Brust ausklingt. Außerhalb von Gesprächen ist er null.
import * as T from 'drei';

const { uniform, vec3, float, saturate, smoothstep, distance, normalView, positionView, positionViewDirection, diffuseColor, metalness, materialEmissive } = T.TSL;
const U = { kraft: uniform(0), ort: uniform(new T.Vector3()), richt: uniform(new T.Vector3(0, 1, 0)), farbe: uniform(new T.Color('#ffe2c2')) };
export const GESICHT = { kraft: 0.56, U };

// Lichtkante des eigenen Helden im Spiel: Vor dunklen Mauern im Schatten verschwand er am Handy. Kühles Streiflicht an den Rändern, oben stärker als
// unten, dazu ein Hauch Aufhellung; nur rund um den Helden, folgt der Helligkeit des Himmels (nachts zart). In der Sonne geht es unter
const K = { kraft: uniform(0), ort: uniform(new T.Vector3()), oben: uniform(new T.Vector3(0, 1, 0)), farbe: uniform(new T.Color('#b9cdd0')) };
export const KANTE = { kraft: 1, fuelle: 0.07, U: K };
const heldenKante = () => {
  const rand = float(1).sub(saturate(normalView.dot(positionViewDirection))), auf = normalView.dot(K.oben).mul(0.5).add(0.5);
  const um = smoothstep(1.5, 1.0, distance(positionView, K.ort));
  return diffuseColor.rgb.mul(0.75).add(0.06).mul(rand.mul(rand).mul(auf.mul(0.8).add(0.2))).add(diffuseColor.rgb.mul(KANTE.fuelle)).mul(K.farbe).mul(um).mul(K.kraft);
};
/** je Bild, nach der Kamera: fuss des Helden, himmel = Himmelslicht, w 0..1 (0 in der Ego-Sicht und im Gespräch) */
export function kanteBild(kamera, fuss, himmel, w) {
  const c = himmel.color, hell = Math.min(1, himmel.intensity * (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) / 1.1);
  K.kraft.value = w * KANTE.kraft * hell; if (!w) return;
  kamera.updateMatrixWorld(); K.ort.value.set(fuss.x, fuss.y + 1.0, fuss.z).applyMatrix4(kamera.matrixWorldInverse); K.oben.value.set(0, 1, 0).transformDirection(kamera.matrixWorldInverse);
}


// Haut lässt Licht ein Stück um die Rundung laufen, rot weiter als blau
export const gesichtsLicht = () => {
  const l = normalView.dot(U.richt), rund = saturate(vec3(l).add(vec3(0.32, 0.2, 0.15)).div(vec3(1.32, 1.2, 1.15)));
  return diffuseColor.rgb.mul(rund.mul(rund.mul(0.4).add(0.6))).mul(U.farbe).mul(float(1).sub(metalness.mul(0.6))).mul(smoothstep(0.95, 0.12, distance(positionView, U.ort))).mul(U.kraft).add(heldenKante());
};
let knoten = null;
/** Werkstoffe ohne eigenes Leuchten bekommen den Aufschlag; ihr emissive (Treffer) bleibt wirksam */
export function gesichtBinden(mat) { if (!mat.emissiveNode && mat.emissive?.isColor) { mat.emissiveNode = knoten ??= materialEmissive.add(gesichtsLicht()); return true; } return false; }
export const nurGesicht = mat => !!knoten && mat.emissiveNode === knoten;

const _o = new T.Vector3(), _r = new T.Vector3();
/** je Bild, nach der Kamera: kopf und richt in der Welt, w 0..1 */
export function gesichtBild(kamera, kopf, richt, w) {
  U.kraft.value = w * GESICHT.kraft; if (!w) return;
  kamera.updateMatrixWorld(); U.ort.value.copy(_o.copy(kopf).applyMatrix4(kamera.matrixWorldInverse)); U.richt.value.copy(_r.copy(richt).transformDirection(kamera.matrixWorldInverse));
}
