// Druckwellen der Bewegung (Reel 192): Landung aus großer Höhe gibt einen Druckring und Staub-Strahlen am Boden,
// der Luft-Dash einen Wind-Ring quer zur Flugrichtung, der hinter der Figur zurückbleibt.
// Nachtgotik: Asche statt Weiß, weiche, zerfaserte Ränder (keine harten Kreise). Flächen werden wiederverwendet,
// damit nie ein Shader neu gebaut wird.
import * as T from 'drei';

const ASCHE = '#cbbfae';

// Alpha-Bild aus einer Funktion (r 0..1 vom Mittelpunkt, Winkel) → weiße Fläche mit weicher Deckkraft
function bild(n, fn) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), d = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x + 0.5) / n * 2 - 1, dy = (y + 0.5) / n * 2 - 1;
    const a = Math.max(0, Math.min(1, fn(Math.hypot(dx, dy), Math.atan2(dy, dx))));
    const i = (y * n + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.round(a * 255);
  }
  g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}
const glatt = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
// ruhiges Rauschen über den Winkel (Summe weniger Sinus mit festen Phasen): zerfasert den Ring wie Asche
function winkelRauschen(seed) {
  const w = [3, 5, 8, 13, 21].map((k, i) => ({ k, p: Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453 % (Math.PI * 2), a: 1 / (i + 1.5) }));
  const s = w.reduce((x, o) => x + o.a, 0);
  return th => 0.5 + 0.5 * w.reduce((x, o) => x + o.a * Math.sin(o.k * th + o.p), 0) / s;
}

export class Druckwelle {
  constructor(szene, { farbe = ASCHE, staerke = 1 } = {}) {
    this.szene = szene; this.farbe = farbe; this.staerke = staerke;
    this.liste = [];
    this.frei = { ring: [], strahl: [] };
    this.geo = new T.PlaneGeometry(2, 2);
    const rr = winkelRauschen(1.7);
    this.tex = {
      // Ring: weiches Band bei r 0,8, innen lang auslaufend, außen kurz; Deckkraft über den Winkel zerfasert
      ring: bild(256, (r, th) => (glatt(0.52, 0.84, r) * (1 - glatt(0.84, 0.99, r))) * (0.35 + 0.65 * rr(th))),
      // Strahlen: 30 schmale Staubzungen von innen nach außen, jede mit eigener Länge und Breite
      strahl: (() => {
        const z = Array.from({ length: 30 }, (_, i) => {
          const h = k => (Math.sin((i + 1) * 91.7 + k * 13.1) * 43758.5453) % 1;
          return { w: (i / 30) * Math.PI * 2 + Math.abs(h(1)) * 0.2, b: 0.025 + Math.abs(h(2)) * 0.035, r0: 0.18 + Math.abs(h(3)) * 0.15, r1: 0.6 + Math.abs(h(4)) * 0.38, a: 0.5 + Math.abs(h(5)) * 0.5 };
        });
        return bild(256, (r, th) => {
          let a = 0;
          for (const s of z) {
            let dw = Math.abs(th - s.w) % (Math.PI * 2); if (dw > Math.PI) dw = Math.PI * 2 - dw;
            const breite = s.b * (1 - 0.6 * (r - s.r0) / (s.r1 - s.r0));   // spitz nach außen
            if (dw > breite * 1.6 || r < s.r0 || r > s.r1) continue;
            a = Math.max(a, s.a * (1 - glatt(0, breite * 1.6, dw)) * glatt(s.r0, s.r0 + 0.08, r) * (1 - glatt(s.r0 + 0.25, s.r1, r)));
          }
          return a;
        });
      })(),
    };
    // je Art eine Fläche vorweg zeichnen lassen (Shader steht dann schon), danach unsichtbar
    this.halter = ['ring', 'strahl'].map(art => { const m = this._hole(art); m.position.set(0, -60, 0); return m; });
  }
  vorwaermenEnde() { for (const m of this.halter) { m.visible = false; this.frei[m.userData.art].push(m); } this.halter = []; }

  _hole(art) {
    let m = this.frei[art].pop();
    if (!m) {
      m = new T.Mesh(this.geo, new T.MeshBasicMaterial({ map: this.tex[art], color: this.farbe, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, opacity: 0 }));
      m.userData.art = art; m.frustumCulled = false; m.renderOrder = 2;
      this.szene.add(m);
    }
    m.visible = true;
    return m;
  }
  _neu(m, dauer, schritt, warte = 0) { this.liste.push({ m, t: -warte, dauer, schritt }); m.material.opacity = 0; }

  // Landung aus großer Höhe: st 0..1 (Aufpralltempo); Druckring läuft rasch nach außen, Strahlen schießen flach weg
  landung(p, st = 0.5) {
    const ring = this._hole('ring'), strahl = this._hole('strahl');
    for (const m of [ring, strahl]) { m.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2); m.position.set(p.x, p.y + 0.05, p.z); }
    const R = 2.4 + 2.4 * st, S = 1.5 + 1.7 * st, k = this.staerke;
    this._neu(ring, 0.5, u => { ring.scale.setScalar(0.5 + R * (1 - (1 - u) ** 3)); ring.material.opacity = Math.min(1, k * (0.26 + 0.12 * st) * (1 - u) ** 1.6); });
    this._neu(strahl, 0.4, u => { strahl.scale.setScalar(0.4 + S * (1 - (1 - u) ** 2.5)); strahl.material.opacity = Math.min(1, k * (0.3 + 0.16 * st) * (1 - u) ** 2); });
  }

  // Luft-Dash: Wind-Ring quer zur Richtung (d = waagerechte Einheitsrichtung) knapp vor der Brust, die Figur bricht hindurch;
  // er ist verweht, bevor die Kamera ihn erreicht (sonst stünde er vor dem Bild)
  dash(p, d) {
    const blick = Math.atan2(d.x, d.z), k = this.staerke;
    const m = this._hole('ring');
    m.rotation.set(0, blick, Math.random() * Math.PI * 2);
    m.position.set(p.x + d.x * 0.7, p.y + 1.05, p.z + d.z * 0.7);
    m.scale.setScalar(0.3);
    this._neu(m, 0.24, u => { m.scale.setScalar(0.35 + 1.5 * (1 - (1 - u) ** 3)); m.material.opacity = Math.min(1, k * 0.3 * (1 - u) ** 1.7); });
  }

  bild(dt) {
    for (const e of this.liste) {
      e.t += dt;
      if (e.t < 0) continue;
      const u = Math.min(1, e.t / e.dauer);
      e.schritt(u);
      if (u >= 1) { e.m.visible = false; this.frei[e.m.userData.art].push(e.m); e.weg = true; }
    }
    if (this.liste.some(e => e.weg)) this.liste = this.liste.filter(e => !e.weg);
  }
}
