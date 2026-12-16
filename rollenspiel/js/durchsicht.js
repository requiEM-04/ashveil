// Durchsicht: was zwischen Kamera und Held steht (Äste, Balken, Mauerkanten, Pfeiler), wird um den Helden herum aufgerastert,
// so bleibt er sichtbar (Spielvideo 16.12.: schwarze Äste quer über dem Helden, Balken vor der Kamera, Held hinter Mauern).
// Ein Kreis um die Brust des Helden auf dem Bildschirm, dazu alles dicht vor der Linse; dort fällt jedes Pixel weg, das deutlich näher an der Kamera liegt als der Held
// und höher als seine Füße (der Boden, auf dem er steht, bleibt). Weich zum Rand hin, gerastert statt durchsichtig: kein Sortieren,
// keine neuen Schatten. Der Sonnenschatten der Teile bleibt unverändert.
import * as T from 'drei';

const { uniform, vec2, vec4, float, smoothstep, fract, dot, length, max, screenCoordinate, positionView, positionWorld, cameraProjectionMatrix, bool } = T.TSL;

const U = {
  mitte: uniform(new T.Vector2(0, 0)),   // Brust des Helden in Bildschirm-Koordinaten (-1..1)
  tiefe: uniform(0),                      // ihr Abstand vor der Kamera (m)
  fussY: uniform(-1e4),
  aspekt: uniform(1),
  an: uniform(0),
};
const RADIUS = 0.3;          // Halbmesser des Kreises in Bildhöhe (−1..1 = 2)
let maske = null;
const OHNE = bool(true);     // Schattenbild: nichts wegnehmen

function bauen() {
  const c = cameraProjectionMatrix.mul(vec4(positionView, 1));
  const d = c.xy.div(c.w).sub(U.mitte).mul(vec2(U.aspekt, 1));
  const davor = U.tiefe.sub(positionView.z.negate());
  // dazu alles, was dicht vor der Linse hängt (Video 0:34: Äste eines kahlen Baums um die Kamera, dick und schwarz über dem ganzen Bild)
  const nah = float(1).sub(smoothstep(0.3, 0.8, positionView.z.negate()));
  const a = max(float(1).sub(smoothstep(RADIUS * 0.5, RADIUS, length(d))).mul(smoothstep(0.5, 1.3, davor)), nah)
    .mul(smoothstep(U.fussY.add(0.25), U.fussY.add(0.6), positionWorld.y))
    .mul(U.an);
  // Rauschen je Pixel (Interleaved Gradient Noise), damit der Übergang weich wirkt; 8 % bleiben als Andeutung stehen
  const n = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
  maske = n.greaterThanEqual(a.mul(0.92));
}

const GESEHEN = new WeakSet();
export function durchsicht(mat) {
  if (!mat || GESEHEN.has(mat) || mat.maskNode) return;
  if (!maske) bauen();
  GESEHEN.add(mat);
  mat.maskNode = maske;
  mat.maskShadowNode = OHNE;
  mat.needsUpdate = true;
}

export const DURCHSICHT = { aus: false };   // für Prüfungen (Vergleich mit und ohne)
const _v = new T.Vector3();
// je Bild: wo der Held steht; aus in der Ego-Sicht, bei Kamerafahrten und ohne Held
export function durchsichtBild(kamera, fuss, an) {
  if (DURCHSICHT.aus) an = false;
  U.an.value = an ? 1 : 0;
  if (!an) return;
  kamera.updateMatrixWorld();
  _v.set(fuss.x, fuss.y + 1.1, fuss.z).applyMatrix4(kamera.matrixWorldInverse);
  U.tiefe.value = -_v.z;
  _v.applyMatrix4(kamera.projectionMatrix);
  U.mitte.value.set(_v.x, _v.y);
  U.fussY.value = fuss.y;
  U.aspekt.value = kamera.aspect;
}
