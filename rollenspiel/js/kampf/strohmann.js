// Strohmänner (im Spiel „Roman“ genannt, ohne Schriftzug über den Leisten): sterbliche Übungsgegner, verteilt auf der Lichtung (Wunsch 09.12.). Anders als die festen Übungspuppen:
// geschwärzter Pfahl, karmesin gefärbtes Leinen, Rundschild am Arm, helle Knochen-Marke am Kopf.
// Werte in STROHMANN: 100 Leben und 50 Schild. Der Schild fängt zuerst ab und ist nach schildPause s ohne Treffer auf einmal wieder
// voll (kein langsames Nachladen), das Leben nicht. Bei null Leben kippen sie um, versinken und steigen nach einer Weile an einer anderen Stelle aus der Erde.
// Ein voll geladener Kopfschuss des Schützen (135 bis 155) wirft sie in einem Treffer um. Nur lokal (zu zweit sieht jeder seine eigenen).
import * as T from 'drei';
import { Puppen, leinenTextur, kopfTextur, zusammen } from './puppen.js?v=n0.121';
import { ELEMENTE } from './elemente.js?v=n0.121';
import * as toene from './toene_datei.js?v=n0.121';
import { setzStil, schalt } from './anzeige.js?v=n0.121';

export const STROHMANN = {
  leben: 100, schild: 50,
  schildPause: 60,                      // s ohne Treffer, dann ist der Schild auf einmal wieder voll
  fallen: 0.5, liegen: 2.2, versinken: 1.3,   // umkippen, liegen bleiben, im Boden versinken (s)
  wieder: 7, aufsteigen: 1.4,           // bis zum Auftauchen an anderer Stelle, Dauer des Aufsteigens (s)
  abstandHeld: 12,                      // neue Stelle mindestens so weit vom Helden
  xp: 25, xpJeSchaden: 0.5,             // Erfahrung für den Sieg, dazu je Schadenspunkt (Puppen 0,25, Gegner 1)
};
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const glatt = u => u * u * (3 - 2 * u);
const Y = V(0, 1, 0), qA = new T.Quaternion(), qB = new T.Quaternion(), achse = V();

export class Strohmaenner extends Puppen {
  // plaetze: [{ x, y, z, blick }] mögliche Stellen; anzahl: so viele stehen zugleich; held(): Fußpunkt des Helden
  constructor(szene, welt, { plaetze = [], anzahl = 6, held = () => null, kamera = null, ebene = null } = {}) {
    super(szene, welt);
    const m = this.mat;
    m.holz = new T.MeshStandardMaterial({ color: '#2e2620', roughness: 0.9 });
    m.holzDunkel = new T.MeshStandardMaterial({ color: '#1d1815', roughness: 0.95 });
    m.seil = new T.MeshStandardMaterial({ color: '#1b1916', roughness: 1 });
    m.leinen = leinenTextur('#5e2622');
    m.kopfTex = kopfTextur(m.leinen, '#d8ccb2');
    m.schildHolz = new T.MeshStandardMaterial({ color: '#3a2c20', roughness: 0.85 });
    m.eisen = new T.MeshStandardMaterial({ color: '#4d4a45', roughness: 0.5, metalness: 0.7 });
    this.plaetze = plaetze; this.held = held; this.kamera = kamera; this.zb = null;
    // ebene: Leisten einer zweiten Gruppe (Arena) in dieselbe Ebene wie die der ersten
    if (ebene) this.ebene = ebene; else { this.ebene = document.createElement('div'); this.ebene.id = 'strohleisten'; document.body.appendChild(this.ebene); }
    const frei = [...plaetze].sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(anzahl, frei.length); i++) { const q = frei[i]; this.setzen(q.x, q.z, q.blick ?? 0, q.y ?? 0); }
  }

  setzen(x, z, blick = 0, y = 0) {
    const p = super.setzen(x, z, blick, y), m = this.mat;
    // Rundschild am linken Arm, Eisenrand und Buckel
    const schild = new T.Group(); schild.position.set(-0.56, 1.4, 0.08); schild.rotation.set(0, 0.2, 0);
    const brett = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.035, 22), m.schildHolz); brett.rotation.x = Math.PI / 2; schild.add(brett);
    // Eisenrand und Buckel als ein Netz (ein Zeichenaufruf weniger je Strohmann und Pass)
    const eisen = zusammen([
      { geo: new T.TorusGeometry(0.22, 0.014, 6, 28), px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 },
      { geo: new T.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), px: 0, py: 0, pz: 0.018, rx: Math.PI / 2, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 },
    ]);
    schild.add(new T.Mesh(eisen, m.eisen));
    schild.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    p.wipp.add(schild); p.schildBild = schild;
    // Collider dieser Puppe (zum Abschalten und Umsetzen) mit Abstand zum Fußpunkt
    p.collider = [];
    for (const [h, i] of this.handles) if (i.puppe === p) { const c = this.welt.getCollider(h), t = c.translation(); p.collider.push({ c, d: V(t.x - x, t.y - y, t.z - z) }); }
    Object.assign(p, { art: 'strohmann', leben: STROHMANN.leben, schild: STROHMANN.schild, ruheT: 99, zeigen: 0, nachL: 1, nachS: 1, zustand: 'steht', t: 0, fallR: V(0, 0, 1), y0: y });
    const leiste = document.createElement('div'); leiste.className = 'gleiste';
    leiste.innerHTML = '<b class="schild"><i class="wert"></i></b><b class="leben"><i class="nach"></i><i class="wert"></i></b>';
    this.ebene.appendChild(leiste); p.leiste = leiste;
    return p;
  }

  // Treffer: erst der Schild, dann das Leben. Gibt { xp, besiegt } wie die Gegner
  schaden(p, n, { richtung = V(0, 0, 1) } = {}) {
    if (p.tot) return null;
    p.ruheT = 0; p.zeigen = 4;
    let rest = n, ab = 0;
    if (p.schild > 0) {
      ab = Math.min(p.schild, rest); p.schild -= ab; rest -= ab;
      if (p.schild <= 0) { toene.spiele('block', { p: p.rumpf, pegel: 0.8 }); p.leiste.classList.add('bruch'); setTimeout(() => p.leiste.classList.remove('bruch'), 350); }
    }
    const echt = Math.min(rest, Math.max(0, p.leben));
    p.leben -= rest;
    const xp = (ab + echt) * STROHMANN.xpJeSchaden;
    if (p.leben <= 0) { this.umfallen(p, richtung); return { xp: xp + STROHMANN.xp, besiegt: true }; }
    return { xp };
  }

  umfallen(p, richtung) {
    p.tot = true; p.leben = 0; p.schild = 0; p.zustand = 'faellt'; p.t = 0; p.zeigen = 0.8;
    p.fallR.set(richtung.x, 0, richtung.z); if (p.fallR.lengthSq() < 1e-4) p.fallR.set(0, 0, 1); p.fallR.normalize();
    for (const { c } of p.collider) c.setEnabled(false);
    toene.spiele('koerper_faellt', { p: p.p, nach: STROHMANN.fallen * 0.8 });
  }

  // Neue Stelle: frei (kein anderer Strohmann in 4 m), weit genug vom Helden, möglichst nicht dieselbe
  stelleWaehlen(p) {
    const h = this.held(), andere = this.liste.filter(q => q !== p);
    const gut = this.plaetze.filter(q => !andere.some(o => Math.hypot(o.p.x - q.x, o.p.z - q.z) < 4) && Math.hypot(q.x - p.p.x, q.z - p.p.z) > 3);
    const weit = h ? gut.filter(q => Math.hypot(q.x - h.x, q.z - h.z) > STROHMANN.abstandHeld) : gut;
    const l = weit.length ? weit : gut.length ? gut : this.plaetze;
    return l[Math.floor(Math.random() * l.length)];
  }

  umsetzen(p, q) {
    const y = q.y ?? 0;
    p.wurzel.position.set(q.x, y, q.z); p.wurzel.rotation.y = q.blick ?? 0;
    p.p.set(q.x, y, q.z); p.rumpf.set(q.x, y + 1.27, q.z); p.kopf.set(q.x, y + 1.83, q.z); p.y0 = y;
    for (const { c, d } of p.collider) c.setTranslation({ x: q.x + d.x, y: y + d.y, z: q.z + d.z });
  }

  // Staub und Krumen wie bei einem Umfallenden, immer in Erdfarben; am Original vorbei (der Spiegel zu zweit würde ihn sonst
  // beim anderen zeigen, der diesen Strohmann gar nicht hat)
  staub(p, st = 1) {
    const zb = this.zb, f = zb && Object.getPrototypeOf(zb).hinfallen;
    if (!f) return;
    try { zb._mitElement ? zb._mitElement(ELEMENTE.grabeserde, () => f.call(zb, p.clone(), { st })) : f.call(zb, p.clone(), { st }); } catch (e) { /* ohne Staub */ }
  }

  bild(dt) {
    super.bild(dt);
    const S = STROHMANN;
    for (const p of this.liste) {
      p.t += dt;
      if (p.zustand === 'steht') {
        // Schild lädt nach einer Pause ohne Treffer wieder auf
        p.ruheT += dt;
        if (p.ruheT > S.schildPause && p.schild < S.schild) p.schild = S.schild;
        // Rundschild nur sichtbar, solange er hält; wächst beim Aufladen zurück
        const ss = p.schild > 0 ? Math.min(1, 0.4 + p.schild / S.schild * 1.2) : 0;
        p.schildBild.visible = ss > 0; p.schildBild.scale.setScalar(Math.max(0.001, ss));
        continue;
      }
      // Umkippen in Schlagrichtung (der Pfahl bricht vom Fuß), liegen, versinken, später woanders aus der Erde
      // Richtung in Lage der Wurzel; der Pfahl dreht sich dabei so, dass der Querarm flach zu liegen kommt
      const d = p.fallR.clone().applyAxisAngle(Y, -p.wurzel.rotation.y);
      let gier = Math.atan2(d.x, d.z); if (gier > Math.PI / 2) gier -= Math.PI; else if (gier < -Math.PI / 2) gier += Math.PI;
      achse.set(d.z, 0, -d.x).normalize();
      const kipp = (w, g = 1) => p.wipp.quaternion.multiplyQuaternions(qA.setFromAxisAngle(achse, w), qB.setFromAxisAngle(Y, gier * g));
      if (p.zustand === 'faellt') {
        const u = Math.min(1, p.t / S.fallen); kipp(1.45 * u * u, glatt(Math.min(1, u * 1.6)));
        if (u >= 1) { p.zustand = 'liegt'; p.t = 0; this.staub(p.p.clone().addScaledVector(p.fallR, 1.0), 0.8); }
      } else if (p.zustand === 'liegt') {
        kipp(1.45 + Math.sin(Math.min(1, p.t / 0.25) * Math.PI) * 0.06);
        if (p.t > S.liegen) { p.zustand = 'sinkt'; p.t = 0; }
      } else if (p.zustand === 'sinkt') {
        kipp(1.45); const u = Math.min(1, p.t / S.versinken);
        p.wurzel.position.y = p.y0 - 0.9 * u * u;
        if (u >= 1) { p.zustand = 'weg'; p.t = 0; p.wurzel.visible = false; }
      } else if (p.zustand === 'weg') {
        if (p.t > S.wieder) {
          this.umsetzen(p, this.stelleWaehlen(p));
          p.zustand = 'steigt'; p.t = 0; p.wurzel.visible = true; p.wipp.rotation.set(0, 0, 0); p.schildBild.visible = true; p.schildBild.scale.setScalar(1);
          p.wurzel.position.y = p.y0 - 2.0;
          if (p.verkohlen?.kohle) p.verkohlen.kohle.value = 0;
          this.staub(p.p, 1.2); toene.spiele('landung_hart', { p: p.p, tief: 4, pegel: 2 });
        }
      } else if (p.zustand === 'steigt') {
        const u = Math.min(1, p.t / S.aufsteigen), e = glatt(u);
        p.wurzel.position.y = p.y0 - 2.0 * (1 - e);
        p.wipp.rotation.set(Math.sin(p.t * 14) * 0.05 * (1 - u), 0, Math.cos(p.t * 11) * 0.05 * (1 - u));   // schüttelt die Erde ab
        if (p.t > 0.5 && p.t - dt <= 0.5) this.staub(p.p, 0.7);
        if (u >= 1) {
          p.zustand = 'steht'; p.tot = false; p.leben = S.leben; p.schild = S.schild; p.ruheT = 99; p.nachL = 1;
          p.wurzel.position.y = p.y0; p.kipp.set(0, 0); p.kippV.set(0, 0);
          for (const { c } of p.collider) c.setEnabled(true);
        }
      }
    }
  }

  // Leisten über dem Kopf: Schild (hell) über dem Leben (rot), nur kurz nach Treffern
  nachher(dt, breite, hoehe, kamera = this.kamera) {
    const S = STROHMANN, v = V();
    for (const p of this.liste) {
      const l = Math.max(0, p.leben) / S.leben, s = Math.max(0, p.schild) / S.schild;
      p.nachL += (l - p.nachL) * Math.min(1, dt * (p.nachL > l ? 2.2 : 20));
      p.zeigen = Math.max(0, p.zeigen - dt);
      v.copy(p.p); v.y = p.wurzel.position.y + 2.25; v.project(kamera);
      const an = p.zeigen > 0 && p.wurzel.visible && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      schalt(p.leiste, 'an', an);
      if (!an) continue;
      const L = p.leisteEl ??= { s: p.leiste.querySelector('.schild .wert'), l: p.leiste.querySelector('.leben .wert'), n: p.leiste.querySelector('.leben .nach') };
      setzStil(p.leiste, 'transform', `translate(${((v.x + 1) / 2 * breite).toFixed(1)}px, ${((1 - v.y) / 2 * hoehe).toFixed(1)}px) translate(-50%, -100%)`);
      setzStil(L.s, 'transform', `scaleX(${s.toFixed(3)})`);
      setzStil(L.l, 'transform', `scaleX(${l.toFixed(3)})`);
      setzStil(L.n, 'transform', `scaleX(${p.nachL.toFixed(3)})`);
    }
  }
}
