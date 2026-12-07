// Kleiner Bodenring aus Staub bei harter Landung und beim Doppelsprung (dort heller und mit einem Lichtschimmer).
import * as T from 'drei';

export class Staub {
  constructor(szene) {
    this.szene = szene;
    this.liste = [];
    this.geo = new T.RingGeometry(0.55, 1, 48);
  }
  ring(p, { radius = 1.2, farbe = '#d8d2c6', dauer = 0.45, staerke = 0.55 } = {}) {
    const mat = new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: staerke, depthWrite: false, side: T.DoubleSide });
    const m = new T.Mesh(this.geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, p.y + 0.04, p.z);
    m.scale.setScalar(0.2);
    this.szene.add(m);
    this.liste.push({ m, t: 0, dauer, radius, staerke });
  }
  bild(dt) {
    for (const e of this.liste) {
      e.t += dt;
      const u = Math.min(1, e.t / e.dauer);
      e.m.scale.setScalar(0.2 + e.radius * (1 - (1 - u) ** 3));
      e.m.material.opacity = e.staerke * (1 - u) ** 1.5;
      if (u >= 1) { this.szene.remove(e.m); e.m.material.dispose(); e.weg = true; }
    }
    if (this.liste.some(e => e.weg)) this.liste = this.liste.filter(e => !e.weg);
  }
}
