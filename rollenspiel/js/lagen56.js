// Lagen der Kleidung: Schwingt ein Bein unter Rock oder Mantel, liegt der Schenkel in manchen Bildern ein paar Zentimeter vor dem Tuch und sticht hindurch.
// Darum gibt jede Lage beim Zeichnen eine Tiefe an, die ein Stück näher an der Kamera liegt, die äußere weiter als die innere. Bildort, Licht, Schatten
// und Nebel rechnen mit dem echten Ort, nur die Tiefe entscheidet zugunsten der äußeren Lage. Kostet ein paar Rechenschritte je Punkt und keinen Bildpunkt.
// _LAGE steht in der Datei (ein Byte, 128 = nichts, 1,25 Millimeter je Schritt): positiv nur auf der zugewandten Seite, damit man durch einen Schlitz
// weiter die Innenseite hinter dem Bein sieht; negativ rundum gleich viel (Arme, Hände, Waffe).
import * as T from 'drei';

const { attribute, positionView, normalLocal, modelViewMatrix, cameraProjectionMatrix, vec4, float, dot, normalize, length, clamp, mix, step, abs } = T.TSL;
function tiefe(bild) {
  const l = attribute('_lage', 'vec4').x.mul(255).sub(128).div(800), weit = length(positionView);
  const zu = clamp(dot(normalize(modelViewMatrix.mul(vec4(normalLocal, 0)).xyz), positionView.negate().div(weit)).mul(4), 0, 1);
  const vor = abs(l).mul(mix(float(1), zu, step(0, l))).min(weit.mul(.5));
  const nah = cameraProjectionMatrix.mul(vec4(positionView.mul(float(1).sub(vor.div(weit))), 1));
  return vec4(bild.xy, nah.z.div(nah.w).mul(bild.w), bild.w);
}
const P = T.MeshStandardNodeMaterial.prototype, sonst = P.setupModelViewProjection;
P.setupModelViewProjection = function (b) {
  const bild = sonst.call(this, b);
  return b.geometry?.attributes?._lage ? tiefe(bild) : bild;
};
