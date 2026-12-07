// Kampf in Echtzeit auf dem Testgelände: Zielen übers Fadenkreuz, Sichtlinie gegen die Welt (Rapier-Strahl),
// Treffer an Gegnern und Schwachstellen, Geschosse, Zonen (Feuerwand, Falle, Aura), Leben und Kraft des Helden.
// Keine Würfel: Schaden kommt aus Waffe, Zauber und Werten.
import * as T from 'drei';
import { R } from '../physik.js?v=n0.2';
import * as klang from '../../../js/klang.js?v=2.13.1';

const V = () => new T.Vector3();

export class Kampf {
  constructor({ szene, welt, kam, effekte, held, steuerung, kapsel, hud }) {
    Object.assign(this, { szene, welt, kam, effekte, held, steuerung, kapsel, hud });
    this.klang = klang;
    this.gegner = [];
    this.handles = new Map();      // Collider → { gegner, teil }
    this.geschosse = [];
    this.zonen = [];
    this.lebenMax = 120; this.leben = 120;
    this.kraftMax = 10; this.kraft = 6;
    this.unverwundbar = 0;
    this.tot = false;
    this.zeitlupe = 1;
    this._a = V(); this._b = V(); this._d = V();
  }

  anmelden(gegner, collider, teil = null) { this.handles.set(collider.handle, { gegner, teil }); }
  abmelden(collider) { this.handles.delete(collider.handle); }

  // Nur Welt (Gelände, Mauern), ohne Gegner und Held
  nurWelt = c => !this.handles.has(c.handle) && c.handle !== this.kapsel.collider.handle;

  // Freie Strecke von a in Richtung r bis max; mitGegnern: auch Gegner treffen. Gibt { t, info } zurück.
  strahl(a, r, max, mitGegnern = true) {
    const ray = new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z });
    const pred = mitGegnern ? (c => c.handle !== this.kapsel.collider.handle) : this.nurWelt;
    const h = this.welt.castRay(ray, max, true, undefined, undefined, undefined, undefined, pred);
    if (!h) return { t: max, info: null };
    return { t: h.timeOfImpact, info: this.handles.get(h.collider.handle) || null };
  }
  // Sieht a den Punkt b? (nur Welt zählt als Hindernis)
  sicht(a, b) {
    const d = this._d.subVectors(b, a); const l = d.length(); if (l < 0.01) return true;
    d.divideScalar(l);
    return this.strahl(a, d, l, false).t >= l - 0.05;
  }

  // Was liegt unter dem Fadenkreuz? Strahl aus der Kamera, Punkt in der Welt, Gegner oder Schwachstelle
  zielen(max = 80) {
    const k = this.kam.k;
    const a = k.position.clone();
    const r = new T.Vector3(0, 0, -1).applyQuaternion(k.quaternion);
    const { t, info } = this.strahl(a, r, max, true);
    return { punkt: a.addScaledVector(r, t), richtung: r, gegner: info?.gegner || null, teil: info?.teil || null, frei: t >= max };
  }

  // Ausgangspunkt für Zauber und Schüsse des Helden: vor der Brust, etwas zur Wurfhand
  handPunkt(ziel = V()) {
    const f = this.steuerung.fuss, b = this.steuerung.blick;
    return ziel.set(f.x + Math.sin(b) * 0.55 + Math.cos(b) * -0.18, f.y + 1.35, f.z + Math.cos(b) * 0.55 - Math.sin(b) * -0.18);
  }

  // ---------- Treffer ----------
  // wucht: 'leicht' | 'schwer' | 'umwerfen'; richtung: Stoßrichtung (waagrecht)
  treffeGegner(g, schaden, { richtung = null, wucht = 'leicht', teil = null, art = 'hieb', punkt = null } = {}) {
    if (!g || g.tot) return 0;
    const echt = g.schaden(schaden, { richtung, wucht, teil, art });
    if (echt > 0) {
      const p = punkt || g.trefferPunkt();
      this.hud?.zahl(p, echt, teil ? '#ffd08a' : '#f2efe6', wucht !== 'leicht');
      this.hud?.trefferZeichen(teil);
      if (art === 'hieb') this.kraft = Math.min(this.kraftMax, this.kraft + 0.6);
    }
    return echt;
  }

  trefferHeld(schaden, { richtung = null, wucht = 'leicht', von = null } = {}) {
    if (this.tot || this.unverwundbar > 0) return false;
    const hk = this.heldKampf;
    // Block: von vorn abgewehrt
    if (hk?.blockt && von) {
      const zu = this._a.subVectors(von, this.steuerung.fuss).setY(0).normalize();
      const blick = this._b.set(Math.sin(this.steuerung.blick), 0, Math.cos(this.steuerung.blick));
      if (zu.dot(blick) > 0.35) {
        schaden = Math.round(schaden * 0.25);
        this.effekte.funken(this.handPunkt(V()).addScaledVector(zu, 0.3), '#ffe3b0', 16, 5);
        this.effekte.wucht({ wackeln: 4 });
        klang.hieb({ waffe: 'saebel' });
        if (wucht === 'umwerfen') wucht = 'schwer'; else wucht = 'block';
      }
    }
    this.leben = Math.max(0, this.leben - schaden);
    this.hud?.schmerz();
    this.effekte.wucht({ wackeln: wucht === 'umwerfen' ? 14 : wucht === 'schwer' ? 9 : 5 });
    if (wucht !== 'block') klang.einschlag({ krit: wucht !== 'leicht' });
    if (this.leben <= 0) { this.tot = true; hk?.sterben(); return true; }
    hk?.getroffen(wucht, richtung);
    return true;
  }

  // ---------- Geschosse ----------
  // von, richtung (normiert), tempo m/s, schwerkraft, radius (Explosion), vonHeld, farbe, beiTreffer(punkt, info)
  geschoss(o) {
    const obj = this.effekte.kugel(o.farbe || '#ff7a2a', o.groesse || 0.6);
    obj.position.copy(o.von);
    const g = { ...o, obj, p: o.von.clone(), v: o.richtung.clone().multiplyScalar(o.tempo), t: 0, max: o.max || 3 };
    this.geschosse.push(g);
    return g;
  }

  _geschosseBild(dt) {
    for (const g of this.geschosse) {
      g.t += dt;
      if (g.schwerkraft) g.v.y -= g.schwerkraft * dt;
      const schritt = g.v.length() * dt;
      const r = this._d.copy(g.v).normalize();
      // Gegen Welt und Ziele prüfen (Held nur bei gegnerischen Geschossen)
      const ray = new R.Ray({ x: g.p.x, y: g.p.y, z: g.p.z }, { x: r.x, y: r.y, z: r.z });
      const pred = g.vonHeld ? (c => c.handle !== this.kapsel.collider.handle && !this.handles.get(c.handle)?.gegner?.tot) : (c => !this.handles.has(c.handle));
      const h = this.welt.castRay(ray, schritt + 0.05, true, undefined, undefined, undefined, undefined, pred);
      // Feuerwand fängt gegnerische Geschosse
      const wand = !g.vonHeld && this.zonen.find(z => z.art === 'wand' && z.trifftLinie?.(g.p, schritt, r));
      if (h || wand) {
        const p = h ? g.p.clone().addScaledVector(r, h.timeOfImpact) : g.p.clone();
        const info = h ? this.handles.get(h.collider.handle) : null;
        const heldGetroffen = h && h.collider.handle === this.kapsel.collider.handle;
        g.beiTreffer?.(p, info, heldGetroffen, r.clone());
        g.weg = true;
      } else {
        g.p.addScaledVector(r, schritt);
        // Gegnerische Geschosse: Held als Kugel prüfen (Kapsel ist im Strahl schon dabei, das hier fängt Streifschüsse)
        if (!g.vonHeld && this.unverwundbar <= 0) {
          const f = this.steuerung.fuss;
          const dx = g.p.x - f.x, dz = g.p.z - f.z, dy = g.p.y - (f.y + 1);
          if (dx * dx + dz * dz < 0.2 && Math.abs(dy) < 0.95) { g.beiTreffer?.(g.p.clone(), null, true, r.clone()); g.weg = true; }
        }
      }
      if (g.t > g.max || g.p.y < -5) g.weg = true;
      g.obj.position.copy(g.p);
      if (Math.random() < 0.7) this.effekte.spur(g.p, g.farbe || '#ff7a2a', (g.groesse || 0.6) * 0.9);
      if (g.weg) this.effekte.weg(g.obj);
    }
    this.geschosse = this.geschosse.filter(g => !g.weg);
  }

  // Schaden in einem Kreis (Explosion); trifft auch Schwachstellen in Reichweite
  flaeche(p, radius, schaden, { wucht = 'schwer', vonHeld = true, farbe = '#ff8a3c', ohneHeld = true } = {}) {
    this.effekte.blitz(p.clone().setY(p.y + 0.5), '#ffd9a0', radius * 1.6, 0.3);
    this.effekte.ring(p, farbe, radius, 0.5);
    this.effekte.funken(p.clone().setY(p.y + 0.3), farbe, 22, 7);
    this.effekte.wucht({ wackeln: 8 });
    klang.explosion();
    if (vonHeld) {
      for (const g of this.gegner) {
        if (g.tot) continue;
        for (const ziel of g.trefferZiele()) {
          const d = ziel.p.distanceTo(p);
          if (d < radius + ziel.r && this.sicht(p.clone().setY(p.y + 0.4), ziel.p)) {
            const fall = Math.max(0.35, 1 - d / (radius + ziel.r));
            this.treffeGegner(g, Math.round(schaden * fall), { wucht, teil: ziel.teil, richtung: ziel.p.clone().sub(p).setY(0).normalize(), art: 'zauber', punkt: ziel.p });
          }
        }
      }
    }
    if (!ohneHeld || !vonHeld) {
      const f = this.steuerung.fuss;
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d < radius + 0.3 && Math.abs(f.y - p.y) < 2.5) this.trefferHeld(schaden, { wucht, richtung: new T.Vector3(f.x - p.x, 0, f.z - p.z).normalize(), von: p });
    }
  }

  bild(dt) {
    this.unverwundbar = Math.max(0, this.unverwundbar - dt);
    if (!this.tot) this.kraft = Math.min(this.kraftMax, this.kraft + dt * 0.35);
    this._geschosseBild(dt);
    for (const z of this.zonen) z.bild(dt, this);
    this.zonen = this.zonen.filter(z => !z.weg);
    for (const g of this.gegner) g.bild(dt, this);
  }

  heldWiederbeleben() {
    this.leben = this.lebenMax; this.kraft = 6; this.tot = false; this.unverwundbar = 1.5;
  }
}
