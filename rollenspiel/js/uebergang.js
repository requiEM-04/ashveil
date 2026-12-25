// Weiche Übergänge für jede Figur (Held, Mitspieler, Gegner): was die Clips je Bild vorgeben, ist nur das Ziel. Springt das Ziel
// (Loslaufen, Absprung, Landung, Beginn und Abbruch eines Hiebs, Treffer), bewegt sich der Körper mit seinem Schwung weiter und
// holt den Rest in gut einer Zehntelsekunde auf. Ohne Sprung bleibt der Clip unverändert: Hiebe und Schüsse behalten ihr Tempo.
// Je Knochen: Ziel des letzten Bildes, dessen Drehtempo v, dazu der Abstand x (Drehvektor) samt Tempo xv, der mit begrenzter
// Beschleunigung auf null läuft (weicher Anfang, weiches Ende, große Abstände brauchen länger als kleine). gezeigt = x · Ziel.
import * as T from 'drei';

const KNOCHEN = /^(OberBasis|Body|Hips|Abdomen|Torso|Chest|Neck|Head|(Shoulder|UpperArm|LowerArm(?:Twist2?)?|Wrist|UpperLeg|LowerLeg|Foot)[LR]|Griff_\w+)$/;
const UNTEN = /^(Body|Hips|Abdomen|UpperLeg|LowerLeg|Foot)/;
const WURZEL = /^(OberBasis|Body|Foot[LR])$/;            // hängen an der Wurzel: beim Drehen im Stand dreht die Hülle gegen sie
const ORT = /^(Body|Foot[LR]|Griff_\w+)$/;               // nur diese Knochen verschieben sich in den Clips
const GRAD = Math.PI / 180;
// Erlaubte Änderung des Tempos (je s²): ruhig = nur echte Schnitte fallen auf, im Übergang schon kleine
const DREH = { ruhig: 55000 * GRAD, wechsel: 9000 * GRAD }, WEG = { ruhig: 160, wechsel: 14 };
// Aufholen: a = Beschleunigung, k = Auslaufen; [gemächlich, eilig]
const HOLEN = { dreh: [12000 * GRAD, 26000 * GRAD], weg: [45, 90], k: [18, 32] };
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), G = new T.Quaternion(), Gi = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), Y = new T.Vector3(0, 1, 0);

// Drehvektor (Achse mal Winkel) aus einer Drehung und zurück
const vek = (q, v) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z); if (l < 1e-9) return v.set(0, 0, 0); return v.set(q.x, q.y, q.z).multiplyScalar(s * 2 * Math.atan2(l, q.w * s) / l); };
const dreh = (v, q) => { const w = v.length(); if (w < 1e-9) return q.identity(); const s = Math.sin(w / 2) / w; return q.set(v.x * s, v.y * s, v.z * s, Math.cos(w / 2)); };

// Abstand abbauen: höchstens a (je s²) schneller oder langsamer werden, am Ende sanft auslaufen (k je s)
function abbauen(x, xv, dt, a, k) {
  const l = x.length(); if (l < 1e-6 && xv.lengthSq() < 1e-8) { x.set(0, 0, 0); xv.set(0, 0, 0); return; }
  v3.copy(x).multiplyScalar(l > 1e-9 ? -Math.min(Math.min(k, 0.5 / dt) * l, Math.sqrt(1.2 * a * l)) / l : 0).sub(xv);
  const d = v3.length(), max = a * dt * (v3.dot(x) > 0 ? 1.6 : 1);   // bremsen darf er stärker, sonst schösse er übers Ziel
  if (d > max) v3.multiplyScalar(max / d);
  xv.add(v3); x.addScaledVector(xv, dt);
}

export class Uebergang {
  constructor(innen, oberBasis) {
    this.k = [];
    const da = new Set(), nimm = o => {
      if (!o || da.has(o.name) || !KNOCHEN.test(o.name)) return;
      da.add(o.name);
      const spur = () => ({ x: new T.Vector3(), xv: new T.Vector3(), v: new T.Vector3() });
      this.k.push({ o, unten: UNTEN.test(o.name), wurzel: WURZEL.test(o.name), q: new T.Quaternion(), r: spur(), p: ORT.test(o.name) ? { alt: new T.Vector3(), ...spur() } : null });
    };
    nimm(oberBasis);
    innen.traverse(o => { if (o.isBone || /^Griff_/.test(o.name)) nimm(o); });
    this.an = false;
    this.unruhe = { o: 0, u: 0 };      // 1 = gerade wechseln die Clips, 0 = es läuft einer allein
    this.eile = { o: 0, u: 0 };        // 1 = rasch übernehmen (Hieb, Landung), 0 = gemächlich (Gang, Stand)
  }
  // Clips wechseln (Gewichte ändern sich um w je s, oder ein Clip springt in der Zeit)
  wechsel(teil, w, dt) { this.unruhe[teil] = Math.max(klemm(w / 2, 0, 1), this.unruhe[teil] - dt / 0.1); }
  neu() { this.an = false; }

  // gegen: Gier der Hülle gegen den Blick (Drehen im Stand)
  bild(dt, gegen = 0) {
    if (dt > 0.12) this.an = false;    // Hänger: nichts nachholen
    G.setFromAxisAngle(Y, gegen); Gi.copy(G).invert();
    const erst = !this.an, steht = dt < 1e-5; this.an = true;
    for (const k of this.k) {
      const teil = k.unten ? 'u' : 'o', u = this.unruhe[teil], eil = this.eile[teil], ks = HOLEN.k[0] + (HOLEN.k[1] - HOLEN.k[0]) * eil, o = k.o, r = k.r, p = k.p;
      const ziel = q1.copy(o.quaternion); if (k.wurzel) ziel.premultiply(G);
      if (erst) { k.q.copy(ziel); r.x.set(0, 0, 0); r.xv.set(0, 0, 0); r.v.set(0, 0, 0); }
      else if (!steht) {
        // e = wo der Knochen mit seinem Schwung jetzt wäre, gegen das neue Ziel
        const e = dreh(v1.copy(r.v).multiplyScalar(dt), q2).multiply(k.q).multiply(q3.copy(ziel).invert());
        const s = vek(q3.copy(ziel).multiply(k.q.invert()), v2);            // Schritt des Ziels in diesem Bild
        k.q.copy(ziel);
        const ev = vek(e, v1), l = ev.length(), grenze = DREH.ruhig * Math.pow(DREH.wechsel / DREH.ruhig, u) * dt * dt;
        // Mehr als die Grenze: der Überschuss wird Abstand, das Tempo folgt dem Ziel nur um die Grenze
        if (l > grenze) { const a = grenze / l; r.v.addScaledVector(ev, -a / dt); vek(dreh(ev.multiplyScalar(1 - a), q2).premultiply(dreh(r.x, q3)), r.x); } else r.v.copy(s).divideScalar(dt);
        abbauen(r.x, r.xv, dt, HOLEN.dreh[0] + (HOLEN.dreh[1] - HOLEN.dreh[0]) * eil, ks);
      }
      if (r.x.lengthSq() > 1e-8) { ziel.premultiply(dreh(r.x, q2)); if (k.wurzel) ziel.premultiply(Gi); o.quaternion.copy(ziel); }
      if (!p) continue;
      const ort = v2.copy(o.position); if (k.wurzel) ort.applyQuaternion(G);
      if (erst) { p.alt.copy(ort); p.x.set(0, 0, 0); p.xv.set(0, 0, 0); p.v.set(0, 0, 0); }
      else if (!steht) {
        const s = v1.copy(ort).sub(p.alt), ex = p.v.x * dt - s.x, ey = p.v.y * dt - s.y, ez = p.v.z * dt - s.z, l = Math.hypot(ex, ey, ez);
        p.alt.copy(ort);
        const grenze = WEG.ruhig * Math.pow(WEG.wechsel / WEG.ruhig, u) * dt * dt;
        if (l > grenze) { const a = grenze / l, b = 1 - a; p.v.x -= ex * a / dt; p.v.y -= ey * a / dt; p.v.z -= ez * a / dt; p.x.x += ex * b; p.x.y += ey * b; p.x.z += ez * b; } else p.v.copy(s).divideScalar(dt);
        abbauen(p.x, p.xv, dt, HOLEN.weg[0] + (HOLEN.weg[1] - HOLEN.weg[0]) * eil, ks);
      }
      if (p.x.lengthSq() > 1e-8) { ort.copy(o.position); v3.copy(p.x); if (k.wurzel) v3.applyQuaternion(Gi); o.position.copy(ort.add(v3)); }
    }
  }
}
