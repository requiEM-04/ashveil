// Glutfaden (Konzepttafel E1): die Kette als dünner glühender Faden statt Zickzack-Blitz.
// Kopf schießt von a nach b, der Faden hängt leicht durch und peitscht nach, dann brennt er vom Anfang her ab.
// Nutzt Material und Bandbau der Blitze (heller Kern, dunkle Hülle), aber ohne Äste und ohne Neueinschläge.
import * as T from 'drei';
import { Blitze, zw } from './teilchen.js?v=n0.111';

const glatt = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class Faeden extends Blitze {
  // o: leben (0.5), kopf (s bis b erreicht, 0.07), durch (m Durchhang, 0.12), peitsche (m, 0.08), breite (0.32)
  setzen(a, b, o = {}) {
    const f = this.liste.find(x => x.frei) || this.liste[0];
    f.frei = false; f.t = 0; f.a = a.clone(); f.b = b.clone(); f.leben = o.leben ?? 0.5; f.breite = o.breite ?? 0.32;
    f.kopf = o.kopf ?? 0.07; f.durch = o.durch ?? 0.12; f.peitsche = o.peitsche ?? 0.08; f.saat = zw(0, 6.28);
    f.quer = new T.Vector3().subVectors(b, a).cross(new T.Vector3(0, 1, 0)).normalize();
    f.kern.visible = f.huelle.visible = true;
    return f;
  }
  punkt(f, u, t, z) {
    const w = u * (1 - u) * 4;
    z.copy(f.a).lerp(f.b, u);
    z.y -= f.durch * w * (0.6 + 0.4 * Math.min(1, t / 0.2));
    z.addScaledVector(f.quer, Math.sin(u * 9.4 + t * 38 + f.saat) * f.peitsche * w * Math.exp(-t * 6));
    return z;
  }
  schritt(dt, kam) {
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt;
      if (f.t > f.leben) { f.frei = true; f.kern.visible = f.huelle.visible = false; continue; }
      const u1 = glatt(f.t / f.kopf), u0 = glatt((f.t - f.leben * 0.45) / (f.leben * 0.55));
      if (u1 - u0 < 0.01) { f.kern.visible = f.huelle.visible = false; continue; }
      f.kern.visible = f.huelle.visible = true;
      const pts = []; const N = 28;
      for (let i = 0; i <= N; i++) pts.push(this.punkt(f, u0 + (u1 - u0) * (i / N), f.t, new T.Vector3()));
      f.zweige = [{ pts, breite: f.breite, st: 1 }];
      const hell = (1.6 - 0.6 * glatt(f.t / 0.15)) * (1 - glatt((f.t - f.leben * 0.7) / (f.leben * 0.3)) * 0.7);
      this.bauen(f, kam, hell);
    }
  }
}
