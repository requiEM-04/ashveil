// Die Bücher und Pläne aus dem Kloster auf dem Kartentisch (Insel 1), bis der Rat entschieden hat. Kleine Teile aus einfachen Formen:
// Deckel aus Leder, Rücken mit Bünden, heller Block, dazu gerollte Pläne mit Band.
import * as T from 'drei';

const LEDER = ['#3b2418', '#4a1a18', '#2b2c22', '#52391f', '#30211a'], stoffe = {};
const stoff = (farbe, rau) => stoffe[farbe] ||= new T.MeshStandardMaterial({ color: farbe, roughness: rau });
function buch(b, t, h, farbe) {   // Breite, Tiefe, Höhe; der Rücken liegt bei −z
  const g = new T.Group(), L = stoff(farbe, 0.72), P = stoff('#b9a683', 0.95), D = 0.006;
  const teil = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  teil(new T.BoxGeometry(b, D, t), L, 0, D / 2, 0); teil(new T.BoxGeometry(b, D, t), L, 0, h - D / 2, 0); teil(new T.BoxGeometry(b - 0.014, h - 2 * D, t - 0.012), P, 0, h / 2, -0.002);
  const r = teil(new T.CylinderGeometry(h / 2, h / 2, b, 10, 1, false, 0, Math.PI), L, 0, h / 2, -t / 2 + 0.002); r.rotation.set(0, 0, Math.PI / 2); r.rotation.order = 'YXZ'; r.scale.z = 0.5; r.rotation.y = Math.PI;
  for (const x of [-0.3, 0, 0.3]) { const w = teil(new T.TorusGeometry(h / 2 + 0.001, 0.004, 5, 10, Math.PI), L, x * b, h / 2, -t / 2 + 0.002); w.rotation.set(0, Math.PI / 2, Math.PI / 2); w.scale.y = 1; w.rotation.order = 'YXZ'; }
  return g;
}
export class Buecher {
  constructor(gruppe, p) {
    const G = this.g = new T.Group(); G.name = 'buecher'; G.position.copy(p); gruppe.add(G);
    let y = 0; [[0.34, 0.25, 0.062, 0, 0.06], [0.31, 0.23, 0.05, 1, -0.16], [0.33, 0.24, 0.07, 3, 0.22], [0.27, 0.2, 0.045, 2, -0.05], [0.24, 0.17, 0.04, 4, 0.4]].forEach(([b, t, h, f, w]) => { const B = buch(b, t, h, LEDER[f]); B.position.y = y; B.rotation.y = w; y += h; G.add(B); });
    y = 0; [[0.3, 0.22, 0.055, 2, -0.5], [0.26, 0.19, 0.045, 1, -0.2]].forEach(([b, t, h, f, w]) => { const B = buch(b, t, h, LEDER[f]); B.position.set(0.42, y, 0.08); B.rotation.y = w; y += h; G.add(B); });
    for (const [x, z, w, l] of [[-0.38, 0.02, 0.5, 0.55], [-0.42, 0.09, 0.62, 0.48], [-0.4, 0.05, 0.54, 0.5]]) {
      const r = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, l, 14), stoff('#a8946d', 0.95)), s = new T.Mesh(new T.CylinderGeometry(0.0275, 0.0275, 0.018, 14), stoff('#6d1a20', 0.8)); r.add(s);
      r.rotation.set(Math.PI / 2, 0, w); r.position.set(x, 0.026 + (l === 0.5 ? 0.045 : 0), z); r.castShadow = r.receiveShadow = true; G.add(r);
    }
  }
  weg() { this.g.visible = false; }
}
