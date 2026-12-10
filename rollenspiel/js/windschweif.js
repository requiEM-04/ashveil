// Wind-Schweife an Händen und Füßen (Reel 192): im schnellen Flug und beim Luft-Dash ziehen Hände und Füße kurze, blasse
// Luftfahnen hinter sich her. Bänder zur Kamera gedreht, vorn schmal und deutlich, hinten breit und verweht; Asche statt Weiß.
import * as T from 'drei';

const N = 10;          // Punkte je Fahne
const ALTER = 0.1;     // s, so lang reicht eine Fahne zurück (kurze Fetzen, keine Schnüre)
const KNOCHEN = ['WristL', 'WristR', 'FootL', 'FootR'];

function verlauf() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d'), d = g.createImageData(128, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) {
    const u = x / 127, v = Math.abs(y / 31 * 2 - 1);
    const a = (1 - u) ** 1.6 * (1 - v * v) * Math.min(1, u * 12 + 0.25);
    const i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.round(a * 255);
  }
  g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}

export class Windschweif {
  constructor(szene, held, { farbe = '#cbbfae', staerke = 1 } = {}) {
    this.held = held; this.staerke = staerke;
    this.mat = new T.MeshBasicMaterial({ map: verlauf(), color: farbe, transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0 });
    this.fahnen = KNOCHEN.map(name => {
      const geo = new T.BufferGeometry();
      const pos = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2), idx = [];
      for (let i = 0; i < N; i++) { uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx);
      const m = new T.Mesh(geo, this.mat); m.frustumCulled = false; m.renderOrder = 2; m.visible = false;
      szene.add(m);
      return { name, m, pos, punkte: [] };
    });
    this.st = 0; this.zeit = 0;
    this._p = new T.Vector3(); this._t = new T.Vector3(); this._s = new T.Vector3(); this._k = new T.Vector3();
  }

  // ziel 0..1 (Stärke: schneller Flug, Luft-Dash), kamera für die Ausrichtung der Bänder, fussY: Höhe der Figur. Alte Punkte
  // fahren mit der Figur hoch und runter: die Fahnen zeigen die Fahrt nach vorn und das Schwingen der Glieder, nicht den Sprungbogen
  bild(dt, ziel, kamera, fussY = 0) {
    this.zeit += dt;
    this.st += (ziel - this.st) * Math.min(1, dt * (ziel > this.st ? 14 : 5));
    const an = this.st > 0.02;
    this.mat.opacity = Math.min(1, 0.24 * this.staerke * this.st);
    const kp = kamera.getWorldPosition(this._k);
    for (const F of this.fahnen) {
      if (!an) { F.m.visible = false; F.punkte.length = 0; continue; }
      const p = this.held.punkt(F.name, this._p); if (!p) continue;
      F.punkte.unshift({ x: p.x, y: p.y - fussY, z: p.z, t: this.zeit });
      while (F.punkte.length > N || (F.punkte.length > 2 && this.zeit - F.punkte[F.punkte.length - 1].t > ALTER)) F.punkte.pop();
      const P = F.punkte, n = P.length;
      if (n < 2) { F.m.visible = false; continue; }
      F.m.visible = true;
      // die N Ecken gleichmäßig über die vorhandenen Punkte verteilen: der Verlauf reicht immer bis ans Ende der Fahne
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), q = u * (n - 1), j = Math.min(n - 2, Math.floor(q)), f = q - j;
        const A = P[j], B = P[j + 1];
        const ax = A.x + (B.x - A.x) * f, ay = A.y + (B.y - A.y) * f + fussY, az = A.z + (B.z - A.z) * f;
        const t = this._t.set(A.x - B.x, A.y - B.y, A.z - B.z);
        const s = this._s.set(ax - kp.x, ay - kp.y, az - kp.z).cross(t);
        const l = s.length() || 1, w = (0.03 + 0.08 * u) * this.st;
        s.multiplyScalar(w / l);
        F.pos.set([ax + s.x, ay + s.y, az + s.z, ax - s.x, ay - s.y, az - s.z], i * 6);
      }
      F.m.geometry.attributes.position.needsUpdate = true;
    }
  }
}
