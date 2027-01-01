// Durchsicht: was zwischen Kamera und Held steht (Äste, Balken, Mauerkanten, Pfeiler), wird um den Helden herum aufgerastert,
// so bleibt er sichtbar (Spielvideo 16.12.: schwarze Äste quer über dem Helden, Balken vor der Kamera, Held hinter Mauern).
// Ein Kreis um die Brust des Helden auf dem Bildschirm, dazu alles dicht vor der Linse; dort fällt jedes Pixel weg, das deutlich näher an der Kamera liegt als der Held
// und höher als seine Füße (der Boden, auf dem er steht, bleibt). Weich zum Rand hin, gerastert statt durchsichtig: kein Sortieren,
// keine neuen Schatten. Der Sonnenschatten der Teile bleibt unverändert.
import * as T from 'drei';
import { gesichtBinden } from './gespraechslicht.js?v=n0.136';

const { uniform, vec2, vec4, float, smoothstep, fract, dot, length, max, screenCoordinate, positionView, positionWorld, cameraProjectionMatrix, cameraViewMatrix, bool } = T.TSL;

const U = {
  mitte: uniform(new T.Vector2(0, 0)),   // Brust des Helden in Bildschirm-Koordinaten (-1..1)
  tiefe: uniform(0),                      // ihr Abstand vor der Kamera (m)
  fussY: uniform(-1e4),
  aspekt: uniform(1),
  an: uniform(0),
  fahrt: uniform(0),                      // Kamerafahrt (Ulti): kein Kreis um den Helden, aber was dicht vor die Linse gerät, weicht früher
  figur: uniform(0),                      // Figuren dicht vor der Linse auflösen: an
  figurNah: uniform(new T.Vector2(0.45, 0.95)),   // bis hier ganz weg, ab hier ganz da (m)
  davor: uniform(new T.Vector2(0.3, 0.9)),   // so weit muss etwas vor dem Helden liegen, damit es weicht: ab hier, von hier an ganz (m)
  vorn: uniform(0),                       // Handy: Figuren und Fangarme zwischen Kamera und Held aufrastern
};
const RADIUS = 0.3;          // Halbmesser des Kreises in Bildhöhe (−1..1 = 2)
let maske = null;
const OHNE = bool(true);     // Schattenbild: nichts wegnehmen
const HANDY_AN = !!globalThis.HANDY?.an;
// Rauschen je Pixel (Interleaved Gradient Noise), damit der Übergang weich wirkt
const rauschen = () => fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
// Abstand eines Punktes (Kamera-Raum) von der Brust des Helden auf dem Bildschirm
const vonBrust = p => { const c = cameraProjectionMatrix.mul(vec4(p, 1)); return length(c.xy.div(c.w).sub(U.mitte).mul(vec2(U.aspekt, 1))); };
// Handy: Auf dem kleinen Bild füllt ein Gegner im Rücken des Helden die halbe Fläche. Was deutlich vor dem Helden steht, wird im Kreis um ihn und
// bis knapp zwei Meter vor der Linse aufgerastert; ein Viertel bleibt stehen, damit man den Gegner im Rücken noch sieht. Der Held selbst bleibt ganz
const vornWeg = (p, ab = 0.6) => {
  const t = p.z.negate(), kreis = float(1).sub(smoothstep(RADIUS * 0.8, RADIUS * 1.7, vonBrust(p))), nah = float(1).sub(smoothstep(1.1, 1.9, t));
  return max(kreis, nah).mul(smoothstep(ab, ab + 0.5, U.tiefe.sub(t))).mul(U.an).mul(U.vorn).mul(0.76);
};

function bauen() {
  const davor = U.tiefe.sub(positionView.z.negate());
  // dazu alles, was dicht vor der Linse hängt (Video 0:34: Äste eines kahlen Baums um die Kamera, dick und schwarz über dem ganzen Bild)
  // und bei der Ulti Laub, durch das die Kamera fährt (Friedhof, 25.12.: ein Blatt über dem halben Bild)
  const nah = float(1).sub(smoothstep(U.fahrt.mul(0.6).add(0.3), U.fahrt.mul(0.9).add(0.8), positionView.z.negate())).mul(max(U.an, U.fahrt));
  const a = max(float(1).sub(smoothstep(RADIUS * 0.5, RADIUS, vonBrust(positionView))).mul(smoothstep(U.davor.x, U.davor.y, davor)).mul(U.an), nah)
    .mul(smoothstep(U.fussY.add(0.25), U.fussY.add(0.6), positionWorld.y));
  maske = rauschen().greaterThanEqual(a.mul(0.92));   // 8 % bleiben als Andeutung stehen
}

const GESEHEN = new WeakSet();
// userData.ganz: Höhlenwände. Hinter ihnen ist nichts, aufgerastert sähe man aus dem Berg hinaus; die Kamera bleibt ohnehin davor (kamerawand.js)
export function durchsicht(mat) {
  if (!mat || mat.userData?.ganz || GESEHEN.has(mat) || mat.maskNode) return;
  if (!maske) bauen();
  GESEHEN.add(mat);
  mat.maskNode = maske;
  mat.maskShadowNode = OHNE;
  mat.needsUpdate = true;
}

// Figuren: drückt eine Wand die Kamera bis an den Helden (Krypta, Hausecken) oder steht bei der Ulti ein Gegner vor der Linse, löst sich auf,
// was näher als gut ein halber Meter ist, statt als dunkle Stofffläche das Bild zu füllen
// Gegner (gegner = true, held.js klon) dazu am Handy, wenn sie zwischen Kamera und Held stehen
const figurMasken = [null, null];
export function figurDurchsicht(mat, gegner = false) {
  if (!mat || GESEHEN.has(mat) || mat.maskNode) return;
  const i = gegner && HANDY_AN ? 1 : 0;
  if (!figurMasken[i]) {
    const nah = float(1).sub(smoothstep(U.figurNah.x, U.figurNah.y, positionView.z.negate())).mul(U.figur).mul(1.02);
    figurMasken[i] = rauschen().greaterThanEqual(i ? max(nah, vornWeg(positionView)) : nah);
  }
  GESEHEN.add(mat);
  if (!mat.isNodeMaterial) mat.customProgramCacheKey = () => 'figur' + i;   // three vergleicht maskNode dort nicht, sonst bekäme der Gegner den Shader des Helden
  gesichtBinden(mat); mat.maskNode = figurMasken[i]; mat.maskShadowNode = OHNE; mat.needsUpdate = true;
}

// Fangarme und andere Körper mit eigener Eckpunkt-Rechnung (wasser.js): welt = ihr Punkt in der Welt. Am Laptop nichts
export const vornMaske = welt => HANDY_AN ? rauschen().greaterThanEqual(vornWeg(cameraViewMatrix.mul(vec4(welt, 1)).xyz, 0.15)) : null;

export const DURCHSICHT = { aus: false, vorn: HANDY_AN, U };   // für Prüfungen (Vergleich mit und ohne)
const _v = new T.Vector3();
let eng = 0;
// je Bild: wo der Held steht; aus in der Ego-Sicht und ohne Held; bei Kamerafahrten (fahrt) nur, was dicht vor der Linse hängt
export function durchsichtBild(kamera, fuss, an, ego = false, fahrt = false, saeule = false) {
  U.figur.value = 1;
  if (DURCHSICHT.foto) { an = fahrt = false; U.figurNah.value.set(0.06, 0.1); }   // Fotomodus: nichts weicht, auch ganz nah nicht
  else if (ego) U.figurNah.value.set(0.34, 0.46); else if (DURCHSICHT.aus) U.figurNah.value.set(0.3, 0.5); else U.figurNah.value.set(0.45, 0.95);   // aus den Augen des Helden: Kragen und Kapuze weg, Arme und Waffe bleiben. Im Gespräch (aus) rückt die Kamera bis auf einen Meter heran, da bleibt jeder ganz
  // Säule direkt im Rücken des Helden (kamera.js schmal): Sie steht ihm fast an der Schulter und muss trotzdem weichen
  eng += ((saeule ? 1 : 0) - eng) * 0.2; U.davor.value.set(0.3 - 0.15 * eng, 0.9 - 0.4 * eng);
  if (DURCHSICHT.aus) an = fahrt = false;
  U.an.value = an ? 1 : 0; U.fahrt.value = fahrt ? 1 : 0; U.fussY.value = fuss.y; U.vorn.value = DURCHSICHT.vorn ? 1 : 0;
  if (!an) return;
  kamera.updateMatrixWorld();
  _v.set(fuss.x, fuss.y + 1.1, fuss.z).applyMatrix4(kamera.matrixWorldInverse);
  U.tiefe.value = -_v.z;
  _v.applyMatrix4(kamera.projectionMatrix);
  U.mitte.value.set(_v.x, _v.y);
  U.aspekt.value = kamera.aspect;
}
