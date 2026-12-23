// Leuchten (Bloom): helle Stellen des Szenenbilds stufenweise verkleinern, beim Vergrößern wieder aufaddieren. Beginnt bei einem Viertel
// der Auflösung, darum billig genug für die Stufe „leicht“, und wird mit jeder Stufe doppelt so weit: enger Kern und weiter Hof.
import * as T from 'drei';

const { Fn, uniform, uv, texture, vec2, vec4, max, dot, vec3, float } = T.TSL;
const HELL = vec3(0.2126, 0.7152, 0.0722);

const quad = (name, knoten) => {
  const m = new T.NodeMaterial(); m.name = 'gluehen_' + name; m.depthTest = m.depthWrite = false; m.fragmentNode = knoten;
  return new T.QuadMesh(m);
};

export class Gluehen {
  constructor(quelle, stufen = 5) {
    this.schwelle = uniform(1);
    this.lagen = Array.from({ length: stufen }, (_, i) => {
      const ziel = new T.RenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
      ziel.texture.name = 'gluehen' + i;
      return { ziel, von: uniform(new T.Vector2(1, 1)), punkt: uniform(new T.Vector2(1, 1)) };   // Bildpunkt der Quelle und der eigenen Lage
    });
    this.bild = this.lagen[0].ziel.texture;
    this.aktiv = stufen;
    // Erste Lage: nur was heller als die Schwelle ist. Jede Probe zählt weniger, je heller sie ist: ein einzelner Funke flackert nicht
    this.lagen[0].hinab = quad('hell', Fn(() => {
      const t = texture(quelle), p = this.lagen[0].von, u = uv();
      let summe = vec3(0), gewicht = float(0);
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const c = t.sample(u.add(p.mul(vec2(x, y)))).level(0).rgb.min(40), l = dot(c, HELL), g = float(1).div(l.mul(0.5).add(1));
        const ueber = max(l.sub(this.schwelle), 0);
        summe = summe.add(c.mul(ueber.div(max(l, 1e-4))).mul(g)); gewicht = gewicht.add(g);
      }
      return vec4(summe.div(gewicht), 1);
    })());
    for (let i = 1; i < stufen; i++) {
      const t = texture(this.lagen[i - 1].ziel.texture), p = this.lagen[i].von;
      this.lagen[i].hinab = quad('hinab', Fn(() => {
        const u = uv(); let s = t.sample(u).level(0).rgb.mul(4);
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s = s.add(t.sample(u.add(p.mul(vec2(x, y)))).level(0).rgb);
        return vec4(s.div(8), 1);
      })());
    }
    for (let i = 0; i < stufen - 1; i++) {
      const t = texture(this.lagen[i + 1].ziel.texture), p = this.lagen[i + 1].punkt;
      const h = quad('hinauf', Fn(() => {
        const u = uv(); let s = vec3(0);
        for (const [x, y, g] of [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-0.5, -0.5, 2], [0.5, -0.5, 2], [-0.5, 0.5, 2], [0.5, 0.5, 2]]) s = s.add(t.sample(u.add(p.mul(vec2(x, y)))).level(0).rgb.mul(g));
        return vec4(s.div(12).mul(0.85), 1);
      })());
      h.material.transparent = true; h.material.blending = T.AdditiveBlending;
      this.lagen[i].hinauf = h;
    }
  }

  groesse(b, h, stufe) {
    this.aktiv = stufe === 'leicht' ? this.lagen.length - 1 : this.lagen.length;
    let vb = b, vh = h;
    this.lagen.forEach((L, i) => {
      const f = 4 * 2 ** i, lb = Math.max(2, Math.round(b / f)), lh = Math.max(2, Math.round(h / f));
      L.ziel.setSize(lb, lh); L.von.value.set(1 / vb, 1 / vh); L.punkt.value.set(1 / lb, 1 / lh);
      vb = lb; vh = lh;
    });
  }

  rechnen(r) {
    const loeschen = r.autoClear, n = this.aktiv;
    try {
      r.autoClear = true;
      for (let i = 0; i < n; i++) { r.setRenderTarget(this.lagen[i].ziel); this.lagen[i].hinab.render(r); }
      r.autoClear = false;   // hinauf: auf die Lage dazurechnen
      for (let i = n - 2; i >= 0; i--) { r.setRenderTarget(this.lagen[i].ziel); this.lagen[i].hinauf.render(r); }
    } finally { r.autoClear = loeschen; r.setRenderTarget(null); }
  }
}
