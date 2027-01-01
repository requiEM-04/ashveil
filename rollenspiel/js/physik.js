// Physik mit Rapier: feste Körper des Geländes und die Figurensteuerung (kinematische Kapsel mit Character Controller).
import RAPIER from 'rapier';
import './fassung.js?v=n0.136';   // liegt dieses Modul doppelt vor (gemischte Fassungen), bliebe R leer

export let R = null;

export async function physikStart() {
  await RAPIER.init();
  R = RAPIER; DURCH.clear();   // neue Insel: keine Kapsel der alten festhalten
  const welt = new R.World({ x: 0, y: -9.81, z: 0 });
  // Leistung (15.12.): Rapier gleicht nach jedem step() alle Körper und Collider mit seinen JS-Listen ab (für Körper, die die
  // Physik selbst anlegt, etwa beim Zerreißen weicher Körper). Das gibt es hier nicht; anlegen und entfernen pflegen die Listen
  // selbst. Der Abgleich kostete auf der Elbfurt (670 Collider) 0,6 ms je Schritt und viel Speicher-Müll.
  welt.mapNewSoftBodies = () => {};
  return welt;
}

const quat = (q) => (q ? { x: q.x, y: q.y, z: q.z, w: q.w } : { x: 0, y: 0, z: 0, w: 1 });

// Fester Quader: Mitte, halbe Kantenlängen, Drehung als Quaternion
export function festerQuader(welt, mitte, halb, drehung = null) {
  const d = R.ColliderDesc.cuboid(halb.x, halb.y, halb.z).setTranslation(mitte.x, mitte.y, mitte.z).setRotation(quat(drehung));
  return welt.createCollider(d.setFriction(0.8));
}
// Ebener Boden als Halbraum (unendlich, robust): ein riesiger Quader ließ die Kapsel an manchen Stellen durchsinken
export function festerBoden(welt, y = 0) {
  if (R.HalfSpace) return welt.createCollider(new R.ColliderDesc(new R.HalfSpace({ x: 0, y: 1, z: 0 })).setTranslation(0, y, 0).setFriction(0.8));
  return festerQuader(welt, { x: 0, y: y - 2, z: 0 }, { x: 200, y: 2, z: 200 });
}
export function festeSaeule(welt, mitte, halbeHoehe, radius) {
  return welt.createCollider(R.ColliderDesc.cylinder(halbeHoehe, radius).setTranslation(mitte.x, mitte.y, mitte.z));
}
// Festes Dreiecksnetz aus einer three.js-Geometrie (in Weltkoordinaten)
// glatt: innere Kanten ausgleichen (großes Gelände, sonst hakt die Kapsel an Dreieckskanten)
export function festesNetz(welt, geo, glatt = false) {
  const pos = geo.attributes.position.array;
  const idx = geo.index ? geo.index.array : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
  const f = glatt && R.TriMeshFlags ? R.TriMeshFlags.FIX_INTERNAL_EDGES : undefined;
  const d = f != null ? R.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx), f) : R.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx));
  return welt.createCollider(d.setFriction(0.8));
}

// Kollisionsgruppen (oben Mitglied, unten Filter): Gegner halten Figuren auf und werden getroffen,
// aber Kamera- und Fußstrahlen gehen durch sie hindurch (sonst springt die Kamera, wenn einer dazwischen läuft)
export const GRUPPE_GEGNER = (0x0002 << 16) | 0xffff;
export const OHNE_GEGNER = (0xffff << 16) | (0xffff & ~0x0002);
// Leute im Lager (schmale Säulen, damit niemand durch die Menge läuft): eigene Gruppe, damit Boden-Suche und Kamera sie übergehen
export const GRUPPE_FIGUR = (0x0004 << 16) | 0xffff;
// nur feste Welt: ohne Gegner und ohne Leute (Boden für Risse, Brandflecken, Splitter; Kamera)
export const NUR_WELT = (0xffff << 16) | (0xffff & ~0x0006);

// Die Kapsel des Helden. Füße auf der Höhe von p.y; die Physik bewegt nur, gerechnet wird in steuerung.js.
export const STEIG_MAX = 46 * Math.PI / 180;   // steilster begehbarer Hang

const DURCH = new Set();   // Kapseln, die gerade durch andere hindurchlaufen (Sturm des Läufers)
export class Kapsel {
  constructor(welt, p, { radius = 0.28, hoehe = 1.8, gruppen = null } = {}) {
    this.welt = welt;
    this.radius = radius;
    this.halb = hoehe / 2 - radius;
    this.mitte = hoehe / 2;
    this.koerper = welt.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y + this.mitte, p.z));
    this.koerper.userData = { kapsel: true };
    const form = R.ColliderDesc.capsule(this.halb, radius);
    if (gruppen != null) form.setCollisionGroups(gruppen);
    this.collider = welt.createCollider(form, this.koerper);
    const cc = welt.createCharacterController(0.02);
    cc.setUp({ x: 0, y: 1, z: 0 });
    cc.setMaxSlopeClimbAngle(STEIG_MAX);
    cc.setMinSlopeSlideAngle(50 * Math.PI / 180);
    cc.enableAutostep(0.38, 0.2, true);
    cc.enableSnapToGround(0.32);
    cc.setSlideEnabled(true);
    this.cc = cc;
    this.amBoden = false;
    this.fang = true;
    this.waende = [];
  }

  // durch: läuft durch Helden und Gegner hindurch und stößt niemanden an; die feste Welt hält ihn weiter auf
  get durch() { return !!this.koerper.userData.durch; }
  set durch(an) { if (!!an === this.durch) return; this.koerper.userData.durch = !!an; if (an) DURCH.add(this); else DURCH.delete(this); }

  // Fängt die Figur am Boden (Treppen abwärts, Hügelkuppen). Beim Springen aus.
  bodenfang(an) {
    if (an === this.fang) return;
    this.fang = an;
    if (an) this.cc.enableSnapToGround(0.32); else this.cc.disableSnapToGround();
  }

  // Wunschbewegung (Meter für diesen Schritt) gegen das Gelände prüfen und ausführen. Gibt die echte Bewegung zurück.
  // ohne: Collider, der nicht zählt (die Plattform, die die Figur gerade trägt); minY: Füße nicht tiefer als hier.
  bewegen(d, ohne = null, minY = null, dt = 1 / 120) {
    // Ohne Zeit (Welt steht im Einfrieren der Ulti): nichts rechnen. Der Controller hob die Kapsel sonst bei jedem Aufruf ohne Weg
    // um eine halbe Körperhöhe an (Gegner stiegen in 2,4 s gut 60 m hoch und fielen nach dem Ruck herunter)
    if (dt <= 0) { const p = this.koerper.translation(); this.koerper.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z }); this.waende = []; this.steil = null; return { x: 0, y: 0, z: 0 }; }
    // Im Filter nur JS-Felder lesen (Rapier ist währenddessen gesperrt, jeder Aufruf dorthin wirft und zählt als „ja“)
    const filter = ohne || DURCH.size ? (c => { const u = c.parent()?.userData; return c.handle !== ohne?.handle && !u?.durch && !(this.durch && u?.kapsel); }) : undefined;
    this.cc.computeColliderMovement(this.collider, d, undefined, undefined, filter);
    const m = this.cc.computedMovement();
    const p = this.koerper.translation();
    let mm = { x: m.x, y: m.y, z: m.z };
    // Auf ebenem Boden hält der Controller manchmal für ein Bild ganz an (gekippte Bodennormale, keine Wand).
    // Dann waagrecht ohne Abwärtsanteil noch einmal rechnen; das Fangen zieht die Füße danach wieder an den Boden.
    const dh0 = Math.hypot(d.x, d.z);
    if (dh0 > 1e-3 && Math.hypot(mm.x, mm.z) < dh0 * 0.5) {
      let nurBoden = true;
      for (let i = 0; i < this.cc.numComputedCollisions(); i++) { const c = this.cc.computedCollision(i); if (c && Math.abs(c.normal1.y) < 0.7) { nurBoden = false; break; } }
      if (nurBoden) {
        this.cc.computeColliderMovement(this.collider, { x: d.x, y: Math.max(0, d.y), z: d.z }, undefined, undefined, filter);
        const m2 = this.cc.computedMovement();
        if (Math.hypot(m2.x, m2.z) > Math.hypot(mm.x, mm.z)) mm = { x: m2.x, y: m2.y, z: m2.z };
      }
    }
    // Stufen: aufgehalten, obwohl am Boden? Dann hoch, vor und wieder hinunter tasten (Treppen, Kanten bis 42 cm)
    let gestiegen = false;
    if (this.fang && d.y <= 0.001) { const st = this.stufe(p, d, mm, ohne); if (st) { mm = st; gestiegen = true; } }
    // Nach einer Stufe kurz auf der neuen Höhe halten, bis die Kapsel ganz über der Stufe steht (sonst rutscht sie an der Kante zurück)
    if (gestiegen) this.halt = { y: p.y - this.mitte + mm.y, t: 0.14 };
    if (this.halt) {
      this.halt.t -= dt;
      if (!this.fang || this.halt.t <= 0) this.halt = null;
      else if (!gestiegen) { minY = minY == null ? this.halt.y : Math.max(minY, this.halt.y); gestiegen = true; }
    }
    if (minY != null && p.y - this.mitte + mm.y < minY) mm.y = minY - (p.y - this.mitte);
    this.koerper.setNextKinematicTranslation({ x: p.x + mm.x, y: p.y + mm.y, z: p.z + mm.z });
    this.amBoden = this.cc.computedGrounded() || gestiegen;
    // Wände, an die die Figur stößt (waagrechte Normalen, zeigen von der Wand zur Figur)
    this.waende = [];
    this.steil = null;    // zu steiler Hang, an den die Kapsel stößt (waagrechte Richtung bergab)
    for (let i = 0; i < this.cc.numComputedCollisions(); i++) {
      const c = this.cc.computedCollision(i);
      if (!c) continue;
      const n = c.normal1;
      if (Math.abs(n.y) < 0.7) { const l = Math.hypot(n.x, n.z); if (l > 0.01) this.waende.push({ x: n.x / l, z: n.z / l }); }
      // Steil nur, wenn die Fläche selbst steil ist: Kanten (Stufen, Kistenränder) liefern schräge Kontaktnormalen, ihre Flächen aber nicht
      if (n.y > 0.17 && n.y < Math.cos(STEIG_MAX)) {
        const q = this.koerper.translation();
        const h = this.welt.castRayAndGetNormal(new R.Ray({ x: q.x, y: q.y - this.halb, z: q.z }, { x: -n.x, y: -n.y, z: -n.z }), this.radius + 0.15, true, undefined, OHNE_GEGNER, this.collider);
        if (h && h.normal.y > 0.17 && h.normal.y < Math.cos(STEIG_MAX)) { const l = Math.hypot(n.x, n.z); this.steil = { x: n.x / l, z: n.z / l }; }
      }
    }
    return mm;
  }

  // Boden unter der Kapsel: Strahl aus der unteren Kugel senkrecht nach unten. Gibt Abstand und Normale (für steile Hänge).
  untergrund() {
    const p = this.koerper.translation();
    const h = this.welt.castRayAndGetNormal(new R.Ray({ x: p.x, y: p.y - this.halb, z: p.z }, { x: 0, y: -1, z: 0 }), this.radius * 2.8, true, undefined, OHNE_GEGNER, this.collider);
    if (!h) return null;
    const rutschig = !!this.welt.rutschig?.has(h.collider?.handle);
    let n = h.normal;
    // Genau auf der Spitze (Kegel, First) liefert der Strahl eine flache Normale: dann von der Mitte des Colliders weg abrutschen
    if (rutschig && n.y >= 0.97) {
      const m = h.collider.translation(); let dx = p.x - m.x, dz = p.z - m.z, l = Math.hypot(dx, dz);
      if (l < 1e-3) { const w = Math.random() * 6.283; dx = Math.cos(w); dz = Math.sin(w); l = 1; }
      n = { x: dx / l * 0.71, y: 0.7, z: dz / l * 0.71 };
    }
    return { t: h.timeOfImpact ?? h.time_of_impact ?? h.toi, n, rutschig };
  }

  // Eigenes Stufensteigen über Formabtastung (das eingebaute Autostep greift bei hoher Bildrate nicht zuverlässig)
  stufe(p, d, m, ohne) {
    const dh = Math.hypot(d.x, d.z), mh = Math.hypot(m.x, m.z);
    if (dh < 1e-4 || mh > dh * 0.8) return null;
    const rx = d.x / dh, rz = d.z / dh;
    const H = 0.42, vor = Math.max(dh, this.radius * 0.8);   // weit genug tasten, dass die Füße auf der Stufe landen
    this.form ||= new R.Capsule(this.halb, this.radius);
    const rot = { x: 0, y: 0, z: 0, w: 1 };
    const ohneH = ohne ? ohne.handle : -1;
    const filt = c => c.handle !== this.collider.handle && c.handle !== ohneH;
    const tasten = (a, r, max) => {
      const h = this.welt.castShape(a, rot, r, this.form, 0.002, max, false, undefined, undefined, this.collider, undefined, filt);
      return h ? { t: h.time_of_impact ?? h.timeOfImpact, n: h.normal1 } : null;
    };
    const hoch = tasten(p, { x: 0, y: 1, z: 0 }, H);
    const auf = hoch ? hoch.t - 0.01 : H;
    if (auf < 0.12) return null;
    const a1 = { x: p.x, y: p.y + auf, z: p.z };
    const weiter = tasten(a1, { x: rx, y: 0, z: rz }, vor);
    if (weiter && weiter.t < vor * 0.9) return null;           // auch oben versperrt: eine Wand
    const a2 = { x: a1.x + rx * vor, y: a1.y, z: a1.z + rz * vor };
    const runter = tasten(a2, { x: 0, y: -1, z: 0 }, auf + 0.05);
    if (!runter) return null;
    const steigen = auf - runter.t;
    if (steigen < 0.02 || steigen > H) return null;
    // Landefläche zu steil: Stufen nur auf (fast) ebenen Flächen, sonst stiege die Figur steile Hänge in Stufen hinauf
    if (Math.abs(runter.n.y) < Math.cos(STEIG_MAX)) return null;
    return { x: rx * dh, y: steigen + 0.005, z: rz * dh };      // nur so weit vor, wie gewollt
  }

  // Kante zum Hochziehen: Wand vor der Figur, oben frei, Oberkante 0,45 bis 2,1 m über den Füßen? Gibt den Versatz zurück.
  kante(rx, rz) {
    this.form ||= new R.Capsule(this.halb, this.radius);
    const p = this.koerper.translation();
    const rot = { x: 0, y: 0, z: 0, w: 1 };
    const filt = c => c.handle !== this.collider.handle;
    const tasten = (a, r, max) => {
      const h = this.welt.castShape(a, rot, r, this.form, 0.002, max, false, undefined, undefined, this.collider, undefined, filt);
      return h ? { t: h.time_of_impact ?? h.timeOfImpact, n: h.normal1 } : null;
    };
    const vor = this.radius + 0.35;
    const wand = tasten(p, { x: rx, y: 0, z: rz }, vor);
    if (!wand) return null;                                     // keine Wand vor der Figur
    const hoch = tasten(p, { x: 0, y: 1, z: 0 }, 2.2);
    const auf = hoch ? hoch.t - 0.02 : 2.2;
    const a1 = { x: p.x, y: p.y + auf, z: p.z };
    const weiter = tasten(a1, { x: rx, y: 0, z: rz }, vor);
    if (weiter && weiter.t < vor * 0.9) return null;           // oben auch zu
    const a2 = { x: a1.x + rx * vor, y: a1.y, z: a1.z + rz * vor };
    const runter = tasten(a2, { x: 0, y: -1, z: 0 }, auf + 0.2);
    if (!runter) return null;
    const steigen = auf - runter.t;
    if (steigen < 0.45 || steigen > 2.1 || Math.abs(runter.n.y) < 0.7) return null;
    return { x: rx * vor, y: steigen + 0.03, z: rz * vor };
  }

  // Direkt verschieben, ohne Prüfung (für das Hochziehen, der Weg ist vorher abgetastet)
  schieben(d) {
    const p = this.koerper.translation();
    this.koerper.setNextKinematicTranslation({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
  }

  // Etwas über dem Boden absetzen: liegt die Kapsel genau auf, zählt der Controller das als Eindringen und lässt sie durchsinken
  setzen(p) {
    const y = p.y + this.mitte + 0.06;
    this.koerper.setTranslation({ x: p.x, y, z: p.z }, true);
    this.koerper.setNextKinematicTranslation({ x: p.x, y, z: p.z });
    // Collider sofort mitnehmen: sonst rechnet der nächste Schritt noch von der alten Stelle (nach einem Übertritt
    // stand die Figur dort an der Wand und verlor ihr Tempo)
    this.welt.propagateModifiedBodyPositionsToColliders?.();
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
    this.a = a; this.b = b; this.dauer = dauer; this.t = 0; this.halb = halb;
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

// Kugel (Halbmesser rad) von a in Richtung r (normiert) bis zur Länge max: wie weit kommt ihre Mitte? Für die Kamera: ein dünner
// Strahl schlüpft durch Fugen und lässt die Nahebene in die Wand ragen. zweite: weitere Welt nur für Abfragen (kamerawand.js).
// Steckt die Kugel am Anfang schon in etwas und bewegt sich davon weg, zählt das nicht (sonst klebte die Kamera fest).
const KUGELN = new Map(), DREH0 = { x: 0, y: 0, z: 0, w: 1 };
export function freieKugel(welt, a, r, max, rad, ohne, zweite = null, streng = false) {
  let k = KUGELN.get(rad); if (!k) KUGELN.set(rad, k = new R.Ball(rad));
  const p = { x: a.x, y: a.y, z: a.z }, v = { x: r.x, y: r.y, z: r.z };
  let t = max;
  const h = welt.castShape(p, DREH0, v, k, 0, max, false, undefined, NUR_WELT, ohne);
  if (h) t = Math.min(t, h.time_of_impact ?? h.timeOfImpact);
  if (zweite) {
    const h2 = zweite.castShape(p, DREH0, v, k, 0, max, false); let t2 = h2 ? h2.time_of_impact ?? h2.timeOfImpact : max;
    // Die Sichtform ragt über den Kasten hinaus, an dem der Held steht: Lehnt er an einer Säule, berührt die Kugel sie schon am Anfang.
    // Das zählte als Wand, und die Kamera saß ihm im Kampf im Kopf. Dann mit einer kleinen Kugel fragen und den Rand abziehen
    // (streng: nicht. Im Gespräch gilt ein Zeltpfosten an der Wange als zu, sonst stünde die Kamera hinter der Stoffbahn daneben)
    if (t2 < 0.02 && !streng) {
      const fein = KUGELN.get(0.05) || (KUGELN.set(0.05, new R.Ball(0.05)), KUGELN.get(0.05)), h3 = zweite.castShape(p, DREH0, v, fein, 0, max, false);
      t2 = h3 ? Math.max(0, (h3.time_of_impact ?? h3.timeOfImpact) - (rad - 0.05)) : max;
    }
    t = Math.min(t, t2);
  }
  return t;
}

// Strahl von a in Richtung r (normiert) bis zur Länge max; gibt die freie Länge zurück. Die Kapsel des Helden zählt nicht.
export function freieStrecke(welt, a, r, max, ohne) {
  const strahl = new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z });
  const treffer = welt.castRay(strahl, max, true, undefined, OHNE_GEGNER, ohne);
  return treffer ? treffer.timeOfImpact : max;
}
