// Säule über dem Höllentor (Apsis des Klosters), von allen Inseln zu sehen: schwarzes Feuer, das aus dem Tor in den Himmel reißt.
// Eine Fläche, die sich um die Hochachse zur Kamera dreht. Zwei Lagen einer eigenen Strömungs-Rechnung (saeule.webp, werkzeug/sim/
// saeule.py) laufen verschieden schnell nach oben: heißer Strahl in der Mitte, schwarzer Rauch als Mantel, der den Himmel verdunkelt,
// roter Schein darum. Unten straff und heiß, nach oben rollen Wirbel auf, der Rauch zerfasert und kühlt aus. Ohne Nebel (weithin
// sichtbar), kein Licht (das macht auf „hoch“ ein Punktlicht).
import * as T from 'drei';
import { blatt, vormult } from './bilderbuch.js?v=n0.125';
import { szeneTiefe } from './feuer.js?v=n0.125';

const { Fn, float, vec2, vec3, vec4, uniform, uv, texture, positionView, smoothstep, mix, exp, pow, sin, clamp, floor, abs, dFdx, dFdy } = T.TSL;

export class Hoellentor {
  // S (marker.saeule): p Fuß, hoehe, breiten [Kern, Schein] (Insel 7 steht direkt am Tor: schmal, sonst füllt die Säule das Bild), an 0 … 1
  constructor(gruppe, S, mitLicht) {
    this.S = S; this.zeit = 0; this.blind = false;   // blind: der Held ist unter der Erde (Krypta), die Säule zeichnet nicht
    const nah = !!S.breiten, [kern, schein] = nah ? [S.breiten[0] * 1.35, S.breiten[1] * 1.35] : [10, 38], H = S.hoehe, U = this.U = { zeit: uniform(0), an: uniform(1), puls: uniform(1) }, { t: BILD } = blatt('saeule');
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.DoubleSide;
    m.colorNode = Fn(() => {
      const h = uv().y, y = h.mul(H), rand = abs(uv().x.sub(0.5)).mul(2), weit = mix(float(nah ? 1.15 : 0.75), float(1.5), pow(h, 0.7));
      // die ganze Säule schwankt träge, oben treibt der Wind sie ab und sie wird breiter
      const x = uv().x.sub(0.5).mul(schein).add(sin(y.mul(0.25 / kern).sub(U.zeit.mul(0.4))).mul(kern * 0.14).mul(smoothstep(0, 0.12, h))).sub(h.mul(h).mul(schein * 0.12)).div(weit).toVar();
      const st = clamp(mix(float(nah ? 0.7 : 0), 2.98, pow(h, 0.6)), 0, 2.98), zeile = floor(st), misch = st.sub(zeile);
      // eine Lage: breit (m, ganze Bildzeile), tempo (m/s nach oben), spiegel ±1 → (Rauch, Glut). Die Zeile ist 2,67-mal so lang wie breit
      const lage = (breit, tempo, saat, spiegel) => {
        const q = clamp(x.div(breit * spiegel).add(0.5), 0.008, 0.992), l = vec2(y.sub(U.zeit.mul(tempo)).div(breit * 2.67).add(saat), q.negate().div(3));
        const b = texture(BILD, vec2(l.x, zeile.add(1).sub(q).div(3))).grad(dFdx(l), dFdy(l)); const g = mix(b.y, b.w, misch); return vec2(mix(b.x, b.z, misch), g.mul(g).mul(1.5)).toVar();
      };
      const A = lage(kern * 2.1, kern * 2.2, 0.12, 1), B = lage(kern * 3.3, kern * 1.3, 0.61, -1), quer = abs(x).div(kern).toVar();
      const kalt = pow(float(1).sub(h), 1.7), fuss = exp(y.mul(-0.4 / kern));
      const rauch = clamp(A.x.mul(0.9).add(B.x.mul(0.6)), 0, 1).toVar(), a = smoothstep(0.05, 0.75, rauch).mul(pow(float(1).sub(h), 0.75)).mul(0.93).toVar();
      const hitze = A.y.mul(2.4).add(B.y.mul(0.8)).mul(kalt.mul(0.9).add(fuss.mul(0.9))).mul(U.puls).toVar();
      const farbe = mix(mix(vec3(0.22, 0.005, 0.012), vec3(1.35, 0.055, 0.03), smoothstep(0.06, 0.6, hitze)), vec3(3.4, 0.9, 0.24), smoothstep(0.55, 1.7, hitze));
      const hof = exp(quer.mul(-1.6)).mul(0.13).add(exp(quer.mul(-0.75)).mul(0.05)).mul(smoothstep(1, 0.45, rand)).mul(kalt).mul(U.puls);
      const saum = vec3(0.13, 0.004, 0.008).mul(exp(quer.mul(-1.8))).mul(kalt).add(vec3(0.006, 0.004, 0.005));   // Rauch, von innen angeglüht
      const k = U.an.mul(smoothstep(0, 0.012, h)).mul(nah ? smoothstep(0, 1.2, szeneTiefe().sub(positionView.z.negate())) : float(1));
      return vec4(saum.mul(a).add(farbe.mul(hitze)).add(vec3(0.55, 0.03, 0.05).mul(hof).mul(float(1).sub(a.mul(0.6)))), a).mul(k);
    })();
    const f = this.flaeche = new T.Mesh(new T.PlaneGeometry(schein, H), m); f.position.set(S.p[0], S.p[1] + H / 2 - 2, S.p[2]); f.renderOrder = 5; f.frustumCulled = false; gruppe.add(f);
    // rotes Licht auf die Klosterruine nur auf „hoch“ (fern vom Lager, die Säule selbst leuchtet ohne Licht)
    this.licht = mitLicht ? new T.PointLight('#c4222e', 40, 75, 1.4) : null;
    if (this.licht) { this.licht.position.set(S.p[0], S.p[1] + 7, S.p[2]); gruppe.add(this.licht); }
  }
  ausrichten(kp) { const p = this.flaeche.position; this.flaeche.rotation.y = Math.atan2(kp.x - p.x, kp.z - p.z); }
  // S.an (0 … 1): Insel 7 löscht die Säule, wenn das Tor verschüttet ist (kampf/apsis.js)
  schritt(dt) {
    const t = this.zeit += dt, an = this.S.an ?? 1, U = this.U;
    U.zeit.value = t; U.an.value = an; U.puls.value = 0.9 + 0.1 * Math.sin(t * 1.1) + 0.06 * Math.sin(t * 2.7 + 1); this.flaeche.visible = an > 0.005 && !this.blind;
    if (this.licht) this.licht.intensity = 40 * (0.95 + 0.15 * Math.sin(t * 1.1)) * an;
  }
}
