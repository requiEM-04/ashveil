// Sichtfeld für Instanzen (Bäume, ferner Wald, Lager-Teile). three.js prüft das Sichtfeld je Netz; ein InstancedMesh mit Bäumen
// über die ganze Insel ist aber immer „im Bild“ (Messung 15.12., Insel 1: mit Blick weg vom Lager zeichnete die Kamera 480 Tsd.
// Dreiecke außer Sicht). Darum wählen die Verteiler (wald.js, elbfurt.js) beim Neuverteilen nur Instanzen im Sichtfeld.
// Neu verteilt wird, sobald sich der Blick um mehr als DREH dreht oder die Kamera ROLL m wandert (stand zählt hoch). Weil die Liste
// zwischen zwei Verteilungen gilt, prüft SICHT gegen ein weiteres Sichtfeld (+ WEITER Grad) mit Rand. Was Schatten ins Bild
// werfen kann, zählen die Verteiler selbst immer mit (Instanzen im Schattenbereich der Sonne). ?sichtalle schaltet es ab.
import * as T from 'drei';

const DREH = Math.cos(T.MathUtils.degToRad(5)), ROLL = 4, WEITER = 16;
const ALLE = new URLSearchParams(location.search).has('sichtalle');

class Sicht {
  constructor() {
    this.stand = 0; this.bereit = false; this.nur = null;
    this.kam = new T.PerspectiveCamera();
    this.fr = new T.Frustum(); this.m = new T.Matrix4(); this.kugel = new T.Sphere();
    this.r = new T.Vector3(); this.rAlt = new T.Vector3(); this.pAlt = new T.Vector3(1e9, 0, 0); this.p = new T.Vector3();
  }
  // je Bild vor den Verteilern: Kamera der Szene
  bild(kamera) {
    if (ALLE) return;
    kamera.getWorldDirection(this.r); kamera.getWorldPosition(this.p);
    if (this.bereit && this.r.dot(this.rAlt) > DREH && this.p.distanceToSquared(this.pAlt) < ROLL * ROLL) return;
    this.rAlt.copy(this.r); this.pAlt.copy(this.p);
    const k = this.kam;
    k.fov = Math.min(160, kamera.fov + WEITER); k.aspect = kamera.aspect; k.near = 0.1; k.far = kamera.far;
    k.position.copy(this.p); k.quaternion.copy(kamera.getWorldQuaternion(k.quaternion));
    k.updateProjectionMatrix(); k.updateMatrixWorld(true);
    this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse));
    this.bereit = true; this.stand++;
  }
  // neue Insel (Inselwechsel ohne Neuladen): bis zum ersten Bild wieder alles, damit Vorwärmen und Shader alle Teile sehen
  zuruecksetzen() { this.nur = null; this.bereit = false; this.stand++; this.pAlt.set(1e9, 0, 0); }
  // Innenraum ohne Blick nach draußen (Insel 5, marker.blind): solange der Held darin ist, zählt nur, was in dieses Rechteck reicht und unter y1 steht
  nurIn(rechteck) { if (rechteck === this.nur) return; this.nur = rechteck; this.stand++; }
  drin(x, y, z, r) { const n = this.nur; return !n || (y < n.y1 && x + r > n.x0 && x - r < n.x1 && z + r > n.z0 && z - r < n.z1); }
  // Kugel (Mitte x, y, z, Halbmesser r) im erweiterten Sichtfeld? Vor dem ersten Bild: alles
  sieht(x, y, z, r) {
    if (!this.drin(x, -1e9, z, r)) return false;
    if (!this.bereit) return true;
    this.kugel.center.set(x, y, z); this.kugel.radius = r + 2;
    return this.fr.intersectsSphere(this.kugel);
  }
}
export const SICHT = new Sicht();
