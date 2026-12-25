// Blitzfiguren am Boden: verästelte Brandspuren wie nach echtem Blitzeinschlag (Lichtenberg-Muster), vorab gerechnet
// (Werkzeug sim/lichtenberg.py: kürzeste Wege durch ein zufälliges Widerstandsfeld, Breite nach Durchfluss).
// Liegen wie die Brandflecken über der Szenentiefe auf dem Gelände. Die Entladung läuft in 0,12 s von der Mitte nach außen,
// glüht weiß auf und kühlt an den dünnen Enden zuerst ab; die verkohlte Spur bleibt.
import * as T from 'drei';
import { blatt, vormult, szenePunkt, szeneNormale, heldFrei } from './bilderbuch.js?v=n0.130';
import { szeneTiefe, UMGEBUNG } from './feuer.js?v=n0.130';
import { JETZT, farbeSetzen } from './elementfarben.js?v=n0.130';
const { Fn, uniform, texture, varying, positionWorld, vec2, vec3, vec4, float, abs, clamp, mix, max, smoothstep, pow, sin, cos } = T.TSL;

const KASTEN = new T.BoxGeometry(2, 1.2, 2);
// Herzschlag 0..1: zwei Schläge je Einheit, der zweite schwächer
export const herz = x => { const f = x - Math.floor(x), a = (f - 0.1) / 0.06, b = (f - 0.34) / 0.08; return Math.exp(-a * a) + 0.6 * Math.exp(-b * b); };

export class Blitzfiguren {
  constructor(szene, n = 10) {
    const { t, D } = blatt('blitzfigur');
    this.liste = Array.from({ length: n }, () => {
      const U = { t: uniform(0), tempo: uniform(9), glut: uniform(0), deck: uniform(0), nr: uniform(new T.Vector2()), mitte: uniform(new T.Vector3()), radius: uniform(1), dreh: uniform(0), farbe: uniform(new T.Color('#7a2cff')), kern: uniform(new T.Color(3.2, 2.2, 6)) };
      const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.BackSide; m.depthTest = false; m.toneMapped = false;
      const flaeche = varying(positionWorld);
      m.colorNode = Fn(() => {
        const wp = szenePunkt(flaeche, szeneTiefe()).toVar(), lp = wp.sub(U.mitte), q = lp.xz.div(U.radius);
        const steil = smoothstep(0.35, 0.65, szeneNormale(wp).y), hoch = float(1).sub(smoothstep(0.16, 0.5, abs(lp.y).sub(U.radius.mul(0.05)))).mul(heldFrei(wp));
        const c = cos(U.dreh), s = sin(U.dreh), p = vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)));
        const innen = smoothstep(1.0, 0.96, max(abs(p.x), abs(p.y)));
        // k: Ruß, Kern, Weg vom Ursprung (0..1), Hof
        const k = texture(t, clamp(p.mul(0.5).add(0.5), 0.004, 0.996).add(U.nr).div(vec2(D.sp, D.ze))).mul(innen).mul(steil).mul(hoch);
        const da = smoothstep(0, 0.12, U.t.mul(U.tempo).sub(k.z)), front = smoothstep(0.28, 0, abs(U.t.mul(U.tempo).sub(k.z)));
        // dünne, ferne Enden kühlen zuerst ab
        const heiss = U.glut.mul(mix(float(1.25), float(0.35), k.z)).mul(da).add(front.mul(U.glut).mul(1.5));
        const linie = pow(k.y, 1.4), kmax = max(U.kern.r, max(U.kern.g, U.kern.b));
        const g = vec3(U.farbe).mul(k.w.mul(k.w).mul(0.5).add(linie.mul(1.2))).mul(heiss.min(1.6))
          .add(vec3(U.kern).mul(0.5).add(kmax.mul(0.22)).mul(linie).mul(pow(heiss.min(1.8), 2)).mul(0.55));
        const a = clamp(k.x.mul(0.82).add(k.y.mul(0.3)), 0, 0.9).mul(da).mul(U.deck);
        return vec4(g.mul(UMGEBUNG.mul(0.5).add(0.9)).add(vec3(0.012, 0.01, 0.014).mul(UMGEBUNG).mul(a)), a);
      })();
      const mesh = new T.Mesh(KASTEN, m); mesh.visible = false; mesh.renderOrder = 5; mesh.frustumCulled = false; szene.add(mesh);
      return { mesh, U, frei: true, t: 0 };
    });
  }
  // p: Mitte am Boden, radius in m, dauer: wie lange die Spur bleibt, glut/glutDauer: Nachglühen, tempo: wie schnell sie wächst (1/s; Blitz 9, Fäulnis um 1),
  // puls: Herzschläge je s (Blut), statt gleichmäßigem Nachglühen
  setzen(o) {
    const f = this.liste.find(x => x.frei) || this.liste.reduce((a, b) => (a.t > b.t ? a : b));
    f.frei = false; f.t = 0; f.o = { radius: 1.5, dauer: 8, glut: 1, glutDauer: 1.6, ...o };
    const n = Math.floor(Math.random() * 6), R = f.o.radius * 1.12;
    f.U.nr.value.set(n % 3, Math.floor(n / 3)); f.U.dreh.value = Math.random() * 6.28; f.U.tempo.value = o.tempo ?? 9; f.U.radius.value = R;
    f.mesh.position.set(o.p.x, o.p.y ?? 0, o.p.z); f.U.mitte.value.copy(f.mesh.position); f.mesh.scale.set(R, R < 0.8 ? 0.4 : (o.flach ?? 1) + R * 0.12, R);   // kleine Figuren flach: weniger Bildfläche
    f.mesh.visible = true;
    farbeSetzen(f.U.farbe, JETZT.E.licht); farbeSetzen(f.U.kern, JETZT.E.blitzKern);
    f.U.t.value = 0; f.U.glut.value = 0; f.U.deck.value = 0;
    return f;
  }
  schritt(dt) {
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt; const o = f.o;
      f.U.t.value = f.t;
      f.U.glut.value = o.glut * Math.exp(-f.t / Math.max(0.05, o.glutDauer) * 2.2) * (o.puls ? 0.1 + 1.1 * herz(f.t * o.puls) : 0.88 + 0.12 * Math.sin(f.t * 47));
      f.U.deck.value = Math.min(1, f.t / 0.05) * (1 - Math.max(0, (f.t - o.dauer + 1.5) / 1.5));
      if (f.t > o.dauer) { f.frei = true; f.mesh.visible = false; }
    }
  }
  leeren() { for (const f of this.liste) { f.frei = true; f.mesh.visible = false; } }
}
