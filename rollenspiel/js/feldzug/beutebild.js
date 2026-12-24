// Beute am Boden: ein kleiner Lederbeutel mit Schein, für den eigenen Spieler (Mitspieler sehen ihre eigene). Er springt aus dem
// Gefallenen, liegt da und fliegt zum Helden, sobald der nah ist; nach WARTEN Sekunden von überall, damit nichts verloren geht.
// Zwei Zeichenaufrufe für alle Beutel zusammen. Ein Beutel liegt immer unter der Welt, damit die Werkstoffe beim Laden übersetzt werden.
import * as T from 'drei';

const PLATZ = 24, NAH = 2.6, WARTEN = 22;
const FARBEN = { taler: '#e8b860', trank: '#9be07a', sache: '#ff5a4a' };
function beutelForm() {
  const p = [[0, 0], [0.085, 0.004], [0.12, 0.035], [0.128, 0.075], [0.105, 0.12], [0.05, 0.155], [0.036, 0.168], [0.05, 0.185], [0.078, 0.205], [0.06, 0.2], [0, 0.18]].map(([x, y]) => new T.Vector2(x, y));
  const g = new T.LatheGeometry(p, 14), a = g.attributes.position, farbe = new Float32Array(a.count * 3), leder = new T.Color('#5a3a20'), schnur = new T.Color('#b08d3c'), c = new T.Color();
  for (let i = 0; i < a.count; i++) {   // Falten zum Hals hin, die Schnur heller
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i), w = Math.atan2(z, x), f = 1 + 0.1 * Math.sin(w * 7) * Math.max(0, y - 0.06) / 0.14;
    a.setXYZ(i, x * f, y, z * f); c.copy(y > 0.158 && y < 0.178 ? schnur : leder).multiplyScalar(0.75 + 0.25 * Math.min(1, y / 0.1)); farbe.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(farbe, 3)); g.computeVertexNormals(); return g;
}
function schein() {
  const w = 64, c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), v = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, w); v.addColorStop(0, '#fff'); v.addColorStop(0.25, '#777'); v.addColorStop(0.6, '#181818'); v.addColorStop(1, '#000'); g.fillStyle = v; g.fillRect(0, 0, w, w);
  return new T.CanvasTexture(c);
}

export class Beutebild {
  constructor(szene) {
    this.liste = []; this.uhr = 0;
    this.beutel = new T.InstancedMesh(beutelForm(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), PLATZ);
    this.glanz = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ transparent: true, alphaMap: schein(), blending: T.AdditiveBlending, depthWrite: false, fog: false }), PLATZ);
    this.glanz.setColorAt(0, new T.Color('#000')); this.glanz.renderOrder = 5;
    for (const m of [this.beutel, this.glanz]) { m.frustumCulled = false; m.count = 1; m.setMatrixAt(0, new T.Matrix4().makeTranslation(0, -400, 0)); m.name = 'beute_feldzug'; szene.add(m); }
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._s = new T.Vector3(); this._v = new T.Vector3(); this._c = new T.Color(); this._o = new T.Vector3(0, 1, 0);
  }
  // von: Ort des Gefallenen; boden: Punkt am Boden, auf dem der Beutel liegen bleibt; nehmen() beim Einsammeln
  neu({ von, boden, art = 'taler', nehmen }) {
    if (this.liste.length >= PLATZ - 1) { this.liste[0].nehmen(); this.liste.shift(); }
    this.liste.push({ von: von.clone(), boden: boden.clone(), p: von.clone(), art, nehmen, t: 0, flug: 0, dreh: Math.random() * 6.28 });
  }
  schritt(dt, held, tot) {
    for (let i = this.liste.length - 1; i >= 0; i--) {
      const b = this.liste[i]; b.t += dt;
      if (b.flug) {
        b.flug += dt; const u = Math.min(1, b.flug / 0.38), z = this._v.copy(held); z.y += 1.1;
        b.p.lerpVectors(b.boden, z, u * u); b.p.y += Math.sin(u * Math.PI) * 0.35;
        if (u >= 1) { this.liste.splice(i, 1); b.nehmen(); }
      } else if (b.t < 0.55) { const u = b.t / 0.55; b.p.lerpVectors(b.von, b.boden, u); b.p.y += Math.sin(u * Math.PI) * 0.8; }
      else { b.p.copy(b.boden); if (!tot && b.t > 0.9 && (b.t > WARTEN || held.distanceTo(b.boden) < NAH)) b.flug = 1e-6; }
    }
  }
  bild(dt, kamera) {
    this.uhr += dt; const n = this.liste.length;
    if (!n && !this.voll) return;
    this.voll = n > 0; this.beutel.count = this.glanz.count = n + 1;
    this.liste.forEach((b, i) => {
      const k = b.flug ? Math.max(0.35, 1 - b.flug * 1.6) : 1, puls = 0.85 + 0.15 * Math.sin(this.uhr * 3 + b.dreh), gr = (b.art === 'taler' ? 0.62 : 0.95) * puls;
      this._q.setFromAxisAngle(this._o, b.dreh + (b.flug ? b.flug * 9 : 0)); this.beutel.setMatrixAt(i + 1, this._m.compose(b.p, this._q, this._s.setScalar((b.art === 'taler' ? 1 : 1.25) * k)));
      this._v.copy(b.p); this._v.y += 0.12; this.glanz.setMatrixAt(i + 1, this._m.compose(this._v, kamera.quaternion, this._s.setScalar(gr)));
      this.glanz.setColorAt(i + 1, this._c.set(FARBEN[b.art]).multiplyScalar(b.art === 'taler' ? 0.55 : 0.8));
    });
    this.beutel.instanceMatrix.needsUpdate = this.glanz.instanceMatrix.needsUpdate = this.glanz.instanceColor.needsUpdate = true;
  }
}
