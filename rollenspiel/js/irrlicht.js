// Irrlicht: führt den Helden einen Weg entlang (Punkte der Karte, z. B. marker.irrlicht in insel1.json).
// Es schwebt ein Stück vor dem Helden auf dem Weg, wartet, wenn er zurückbleibt oder abseits ist, und eilt nach, wenn er
// vorausläuft. Look wie im ersten Prototyp (Colini mochte es dort): mintgrüner Kern, weicher Schein, feiner Staub dahinter.
// Kein Ton. Licht nur auf mittel/hoch (ein Punktlicht, das mitwandert).
import * as T from 'drei';

const FARBE = { kern: '#f4fffb', mitte: '#7dffd8', koerper: '#2fbf9f', licht: '#5fffd0' };

function scheinTextur(n = 64) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), v = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.25, 'rgba(255,255,255,0.55)'); v.addColorStop(0.6, 'rgba(255,255,255,0.12)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, n, n);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}

export class Irrlicht {
  // punkte: [[x, y, z], …] in Weltkoordinaten (y = Schwebehöhe), vorlauf: so viele Meter Weg vor dem Helden
  constructor(gruppe, punkte, { stufe = 'mittel', vorlauf = 9, warteAb = 26 } = {}) {
    this.kurve = new T.CatmullRomCurve3(punkte.map(p => new T.Vector3(...p)), false, 'centripetal');
    this.laenge = this.kurve.getLength();
    // Tabelle für „wo auf dem Weg steht der Held“: Punkte im Abstand von ~1 m
    const n = Math.max(32, Math.ceil(this.laenge));
    this.tab = this.kurve.getSpacedPoints(n);
    Object.assign(this, { vorlauf, warteAb, s: 0, zeit: 0, sAusHeld: 0, staubT: 0 });
    const tex = scheinTextur();
    const sprite = (farbe, gr, op) => {
      const m = new T.Sprite(new T.SpriteMaterial({ map: tex, color: farbe, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }));
      m.scale.setScalar(gr); m.renderOrder = 6;
      return m;
    };
    this.obj = new T.Group();
    this.kern = sprite(FARBE.kern, 0.32, 1);
    this.mitte = sprite(FARBE.mitte, 0.95, 0.85);
    this.hof = sprite(FARBE.koerper, 3.4, 0.2);
    this.obj.add(this.hof, this.mitte, this.kern);
    if (stufe !== 'leicht') { this.licht = new T.PointLight(FARBE.licht, 5, 14, 1.6); this.obj.add(this.licht); }
    // Staub: kleine Funken, die zurückbleiben, leicht steigen und verglimmen
    this.staub = Array.from({ length: stufe === 'leicht' ? 8 : 18 }, () => {
      const m = sprite(FARBE.mitte, 0.12, 0); m.userData = { t: 9, v: new T.Vector3() }; gruppe.add(m); return m;
    });
    this.obj.position.copy(this.kurve.getPointAt(0));
    gruppe.add(this.obj);
  }

  // Weg-Meter des nächsten Wegpunkts zum Helden und Abstand dorthin
  aufWeg(p) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.tab.length; i++) { const q = this.tab[i], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = i; } }
    return { s: best / (this.tab.length - 1) * this.laenge, d: Math.sqrt(bd) };
  }

  bild(dt, held) {
    this.zeit += dt;
    if (held) {
      const w = this.aufWeg(held);
      // abseits des Wegs: wartet dort, wo es ist; sonst ein Stück vor dem Helden (nie zurück hinter ihn, wenn er wiederkommt)
      if (w.d < this.warteAb) this.sAusHeld = Math.min(this.laenge, w.s + this.vorlauf);
    }
    const ziel = Math.max(this.sAusHeld, Math.min(this.s, this.laenge));
    // vorwärts zügig (bis ~5 m/s, Held rennt schneller: dann holt es auf), rückwärts gar nicht
    const ds = ziel - this.s;
    if (ds > 0) this.s += Math.min(ds, (1.2 + ds * 0.9) * dt);
    const p = this.kurve.getPointAt(Math.min(1, this.s / this.laenge)), t = this.zeit;
    this.obj.position.set(p.x + Math.sin(t * 0.9) * 0.5, p.y + 0.35 + Math.sin(t * 1.7) * 0.22, p.z + Math.cos(t * 0.7) * 0.4);
    // Flackern
    const f = 0.85 + 0.1 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7);
    this.kern.scale.setScalar(0.32 * f); this.mitte.material.opacity = 0.85 * f; this.hof.material.opacity = 0.2 * (0.9 + 0.1 * Math.sin(t * 2.3));
    if (this.licht) this.licht.intensity = 5 * f;
    // Staub ausstoßen und bewegen
    this.staubT -= dt;
    if (this.staubT <= 0) {
      this.staubT = 0.09;
      const m = this.staub.find(x => x.userData.t > 1.4);
      if (m) {
        m.userData.t = 0; m.position.copy(this.obj.position).add(new T.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3));
        m.userData.v.set((Math.random() - 0.5) * 0.25, 0.15 + Math.random() * 0.2, (Math.random() - 0.5) * 0.25);
      }
    }
    for (const m of this.staub) {
      const u = m.userData; if (u.t > 1.4) { m.visible = false; continue; }
      u.t += dt; m.visible = true;
      m.position.addScaledVector(u.v, dt);
      m.material.opacity = Math.max(0, 0.9 * (1 - u.t / 1.4)) * (0.7 + 0.3 * Math.sin(u.t * 20 + m.id));
      m.scale.setScalar(0.12 * (1 - u.t / 2));
    }
  }
}
