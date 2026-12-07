// Physik mit Rapier: feste Körper des Geländes und die Figurensteuerung (kinematische Kapsel mit Character Controller).
import RAPIER from 'rapier';

export let R = null;

export async function physikStart() {
  await RAPIER.init();
  R = RAPIER;
  const welt = new R.World({ x: 0, y: -9.81, z: 0 });
  return welt;
}

const quat = (q) => (q ? { x: q.x, y: q.y, z: q.z, w: q.w } : { x: 0, y: 0, z: 0, w: 1 });

// Fester Quader: Mitte, halbe Kantenlängen, Drehung als Quaternion
export function festerQuader(welt, mitte, halb, drehung = null) {
  const d = R.ColliderDesc.cuboid(halb.x, halb.y, halb.z).setTranslation(mitte.x, mitte.y, mitte.z).setRotation(quat(drehung));
  return welt.createCollider(d.setFriction(0.8));
}
export function festeSaeule(welt, mitte, halbeHoehe, radius) {
  return welt.createCollider(R.ColliderDesc.cylinder(halbeHoehe, radius).setTranslation(mitte.x, mitte.y, mitte.z));
}
// Festes Dreiecksnetz aus einer three.js-Geometrie (in Weltkoordinaten)
export function festesNetz(welt, geo) {
  const pos = geo.attributes.position.array;
  const idx = geo.index ? geo.index.array : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
  return welt.createCollider(R.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx)));
}

// Die Kapsel des Helden. Füße auf der Höhe von p.y; die Physik bewegt nur, gerechnet wird in steuerung.js.
export class Kapsel {
  constructor(welt, p, { radius = 0.28, hoehe = 1.8 } = {}) {
    this.welt = welt;
    this.radius = radius;
    this.halb = hoehe / 2 - radius;
    this.mitte = hoehe / 2;
    this.koerper = welt.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y + this.mitte, p.z));
    this.collider = welt.createCollider(R.ColliderDesc.capsule(this.halb, radius), this.koerper);
    const cc = welt.createCharacterController(0.02);
    cc.setUp({ x: 0, y: 1, z: 0 });
    cc.setMaxSlopeClimbAngle(46 * Math.PI / 180);
    cc.setMinSlopeSlideAngle(50 * Math.PI / 180);
    cc.enableAutostep(0.38, 0.2, true);
    cc.enableSnapToGround(0.32);
    cc.setSlideEnabled(true);
    this.cc = cc;
    this.amBoden = false;
    this.fang = true;
  }

  // Fängt die Figur am Boden (Treppen abwärts, Hügelkuppen). Beim Springen aus.
  bodenfang(an) {
    if (an === this.fang) return;
    this.fang = an;
    if (an) this.cc.enableSnapToGround(0.32); else this.cc.disableSnapToGround();
  }

  // Wunschbewegung (Meter für diesen Schritt) gegen das Gelände prüfen und ausführen. Gibt die echte Bewegung zurück.
  bewegen(d) {
    this.cc.computeColliderMovement(this.collider, d);
    const m = this.cc.computedMovement();
    const p = this.koerper.translation();
    this.koerper.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
    this.amBoden = this.cc.computedGrounded();
    // Worauf steht die Figur? (für fahrende Plattformen)
    this.untergrund = null;
    for (let i = 0; i < this.cc.numComputedCollisions(); i++) {
      const c = this.cc.computedCollision(i);
      if (c && c.collider && c.normal1.y > 0.6) this.untergrund = c.collider.handle;
    }
    return m;
  }

  setzen(p) {
    this.koerper.setTranslation({ x: p.x, y: p.y + this.mitte, z: p.z }, true);
    this.koerper.setNextKinematicTranslation({ x: p.x, y: p.y + this.mitte, z: p.z });
  }

  // Fußpunkt (nach dem letzten Physikschritt)
  fuss(ziel) {
    const p = this.koerper.translation();
    return ziel.set(p.x, p.y - this.mitte, p.z);
  }
}

// Fahrende Plattform: kinematischer Quader, pendelt zwischen a und b (Dauer einer Strecke in s, kurze Pause an den Enden)
export class Plattform {
  constructor(welt, a, b, halb, dauer = 4) {
    this.a = a; this.b = b; this.dauer = dauer; this.t = 0;
    this.koerper = welt.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(a.x, a.y, a.z));
    this.collider = welt.createCollider(R.ColliderDesc.cuboid(halb.x, halb.y, halb.z).setFriction(1), this.koerper);
    this.p = { x: a.x, y: a.y, z: a.z };
    this.delta = { x: 0, y: 0, z: 0 };
  }
  bild(dt) {
    this.t += dt;
    const zyklus = this.dauer * 2 + 2, u = this.t % zyklus;
    let s;
    if (u < 1) s = 0; else if (u < 1 + this.dauer) s = (u - 1) / this.dauer; else if (u < 2 + this.dauer) s = 1; else s = 1 - (u - 2 - this.dauer) / this.dauer;
    s = s * s * (3 - 2 * s);
    const n = { x: this.a.x + (this.b.x - this.a.x) * s, y: this.a.y + (this.b.y - this.a.y) * s, z: this.a.z + (this.b.z - this.a.z) * s };
    this.delta = { x: n.x - this.p.x, y: n.y - this.p.y, z: n.z - this.p.z };
    this.p = n;
    this.koerper.setNextKinematicTranslation(n);
  }
}

// Strahl von a in Richtung r (normiert) bis zur Länge max; gibt die freie Länge zurück. Die Kapsel des Helden zählt nicht.
export function freieStrecke(welt, a, r, max, ohne) {
  const strahl = new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z });
  const treffer = welt.castRay(strahl, max, true, undefined, undefined, ohne);
  return treffer ? treffer.timeOfImpact : max;
}
