// Irrlicht: führt den Helden einen Weg entlang (Punkte der Karte, z. B. marker.irrlicht in insel1.json).
// Es schwebt ein Stück vor dem Helden auf dem Weg, wartet, wenn er zurückbleibt oder abseits ist, und eilt nach, wenn er
// vorausläuft. Eine kleine mintgrüne Flamme mit weißem Kern, die im Zug flackert, dahinter feiner Staub; den Schein macht das Leuchten
// des Nachbilds. Kein Ton. Licht nur auf mittel/hoch (ein Punktlicht, das mitwandert).
import * as T from 'drei';
import { rauschTextur } from './rauschen.js?v=n0.132';

const FARBE = { mitte: '#7dffd8', koerper: '#2fbf9f', licht: '#5fffd0' };

// Flamme auf einer Bildkarte: unten rund, nach oben spitz, die Spitze schwankt im Rauschen
function flammenMaterial() {
  const { uv, vec2, vec3, color, texture, exp, length, max, select, uniform, float } = T.TSL;
  const m = new T.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const U = { zeit: uniform(0), kraft: uniform(1) };
  const q = uv().sub(0.5).mul(2), hoch = max(q.y.add(0.35), 0);
  const zug = texture(rauschTextur(), vec2(U.zeit.mul(0.045), q.y.mul(0.05).sub(U.zeit.mul(0.11)))).b.sub(0.5).mul(hoch).mul(1.5);
  const y = q.y.add(0.25), r = length(vec2(q.x.add(zug), select(y.greaterThan(0), y.mul(0.5), y.mul(1.2)))).mul(3.4), r2 = r.mul(r);
  const rand = max(float(1).sub(length(q)), 0);
  m.colorNode = vec3(1, 1, 0.96).mul(exp(r2.mul(-7)).mul(3.6))
    .add(color(FARBE.mitte).mul(exp(r2.mul(-2.4)).mul(1.5)))
    .add(color(FARBE.koerper).mul(exp(r2.mul(-0.75)).mul(0.5))).mul(rand.mul(3).min(1)).mul(U.kraft);
  return { m, U };
}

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
    Object.assign(this, { vorlauf, warteAb, s: 0, zeit: 0, still: 0, sAusHeld: 0, staubT: 0 });
    const tex = scheinTextur();
    const sprite = (farbe, gr, op) => {
      const m = new T.Sprite(new T.SpriteMaterial({ map: tex, color: farbe, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }));
      m.scale.setScalar(gr); m.renderOrder = 6;
      return m;
    };
    this.obj = new T.Group();
    const F = flammenMaterial();
    this.u = F.U; this.flamme = new T.Sprite(F.m); this.flamme.scale.setScalar(1.5); this.flamme.renderOrder = 6;
    this.obj.add(this.flamme);
    if (stufe !== 'leicht') { this.licht = new T.PointLight(FARBE.licht, 5, 14, 1.6); this.obj.add(this.licht); }
    // Staub: kleine Funken, die zurückbleiben, leicht steigen und verglimmen
    this.staub = Array.from({ length: stufe === 'leicht' ? 8 : 18 }, () => {
      const m = sprite(FARBE.mitte, 0.12, 0); m.userData = { t: 9, v: new T.Vector3() }; gruppe.add(m); return m;
    });
    this.obj.position.copy(this.kurve.getPointAt(0));
    gruppe.add(this.obj);
  }

  // Neuer Weg ab der Stelle, wo es gerade schwebt (Insel 11: von Siegel zu Siegel)
  // von: erst dorthin (Vektor, Schwebehöhe), warten: so viele s bleibt es noch da, damit man es bemerkt (feldzug/wegweiser.js)
  weg(punkte, { von = null, warten = 0 } = {}) {
    this.wartet = warten; if (von) this.obj.position.set(von.x, von.y + 0.35, von.z);
    const o = this.obj.position; this.kurve = new T.CatmullRomCurve3([new T.Vector3(o.x, o.y - 0.35, o.z), ...punkte.map(p => new T.Vector3(...p))], false, 'centripetal');
    this.laenge = this.kurve.getLength(); this.tab = this.kurve.getSpacedPoints(Math.max(32, Math.ceil(this.laenge))); this.s = this.sAusHeld = 0;
  }

  // Weg-Meter des nächsten Wegpunkts zum Helden und Abstand dorthin
  aufWeg(p) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.tab.length; i++) { const q = this.tab[i], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = i; } }
    return { s: best / (this.tab.length - 1) * this.laenge, d: Math.sqrt(bd) };
  }

  // ruft: es will, dass der Held ihm sofort folgt (Böe auf der Brücke von Safra): eilt und duckt sich auch im Kampf nicht
  // kamera: nah davor wird die Flamme kleiner und blasser, sonst füllte ihr Schein das halbe Bild. kampf: sie duckt sich weg (klein,
  // matt, höher über dem Weg), damit Gegner und Vorwarnungen frei zu sehen sind; leise: ebenso im Gespräch (feldzug/wegweiser.js)
  bild(dt, held, kamera = null, kampf = false) {
    this.zeit += dt; this.still += (((kampf || this.leise) && !this.ruft ? 1 : 0) - this.still) * Math.min(1, dt * 2.5);
    if (held) {
      const w = this.aufWeg(held);
      // abseits des Wegs: wartet dort, wo es ist; sonst ein Stück vor dem Helden (nie zurück hinter ihn, wenn er wiederkommt)
      if (w.d < this.warteAb) this.sAusHeld = Math.min(this.laenge, w.s + this.vorlauf);
    }
    const ziel = Math.max(this.sAusHeld, Math.min(this.s, this.laenge));
    // vorwärts zügig (bis ~5 m/s, Held rennt schneller: dann holt es auf), rückwärts gar nicht
    const ds = ziel - this.s;
    if ((this.wartet = Math.max(0, (this.wartet || 0) - dt)) > 0) { /* bleibt noch */ } else if (ds > 0) this.s += Math.min(ds, (1.2 + ds * 0.9) * (this.ruft ? 2.2 : 1) * dt);
    const p = this.kurve.getPointAt(Math.min(1, this.s / this.laenge)), t = this.zeit;
    this.obj.position.set(p.x + Math.sin(t * 0.9) * 0.5, p.y + 0.35 + this.still * 0.9 + Math.sin(t * 1.7) * 0.22, p.z + Math.cos(t * 0.7) * 0.4);
    // Flackern
    const f = 0.85 + 0.1 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7);
    const nah = kamera ? Math.min(1, Math.max(0, (kamera.distanceTo(this.obj.position) - 1) / 9)) : 1;
    this.u.zeit.value = t; this.u.kraft.value = f * (0.14 + 0.86 * nah) * (1 - 0.6 * this.still);
    this.flamme.scale.setScalar(1.5 * (0.5 + 0.5 * nah) * (1 - 0.4 * this.still));
    if (this.licht) this.licht.intensity = 5 * f * (1 - 0.6 * this.still);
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
