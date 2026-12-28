// Licht auf dem Gesicht dessen, der im Gespräch im Bild ist. Unter Vordächern, im Gegenlicht und bei Nacht lagen die Augen sonst im Schwarzen.
// Kein eigenes Licht in der Szene (das kostete auf jedem Werkstoff und jedes Umschalten neue Programme): ein Aufschlag im Leuchten der Figuren,
// von schräg oben auf der abgewandten Seite, der um die Wange läuft und unter der Brust ausklingt. Außerhalb von Gesprächen ist er null.
import * as T from 'drei';

const { uniform, vec3, float, saturate, smoothstep, distance, normalView, positionView, diffuseColor, metalness, materialEmissive } = T.TSL;
const U = { kraft: uniform(0), ort: uniform(new T.Vector3()), richt: uniform(new T.Vector3(0, 1, 0)), farbe: uniform(new T.Color('#ffe2c2')) };
export const GESICHT = { kraft: 0.56, U };

// Haut lässt Licht ein Stück um die Rundung laufen, rot weiter als blau
export const gesichtsLicht = () => {
  const l = normalView.dot(U.richt), rund = saturate(vec3(l).add(vec3(0.32, 0.2, 0.15)).div(vec3(1.32, 1.2, 1.15)));
  return diffuseColor.rgb.mul(rund.mul(rund.mul(0.4).add(0.6))).mul(U.farbe).mul(float(1).sub(metalness.mul(0.6))).mul(smoothstep(0.95, 0.12, distance(positionView, U.ort))).mul(U.kraft);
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
