// Stufenaufstieg sichtbar machen (Rückmeldung 16.12.: „zu unbemerkbar“, kleiner Effekt wie in Action-Rollenspielen):
// eine Lichtsäule aus Glut steigt um den Helden auf, zwei Ringe laufen über den Boden, Funken treiben nach oben, ein eigener
// Ton (aufstieg, selbst erzeugt) und die Tafel „Stufe N“. Farben der Nachtgotik: Altgold oben, Glutorange unten.
// Die Säule folgt dem Helden, solange sie steht. Ein Material für alle Durchgänge (Shader nur einmal bauen).
import * as T from 'drei';

const { uniform, uv, float, vec3, sin, smoothstep, mix, pow, fract } = T.TSL;

export const AUFSTIEG = { dauer: 1.5, hoehe: 3.2, radius: 0.55, funken: 22 };
let MAT = null;
function material() {
  if (MAT) return MAT;
  const u = { t: uniform(0), staerke: uniform(0) };
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true, fog: false, toneMapped: false });
  const v = uv().y, w = uv().x, tau = float(6.2832);
  // senkrechte Lichtfäden, leicht gewellt, die nach oben ziehen
  const faeden = sin(w.mul(tau.mul(11)).add(sin(w.mul(tau.mul(3)).add(u.t.mul(1.7))).mul(1.4))).mul(0.5).add(0.5);
  const zug = fract(v.mul(1.4).sub(u.t.mul(1.25)).add(w.mul(0.61)));
  const fluss = smoothstep(0, 0.3, zug).mul(smoothstep(1, 0.5, zug));
  const fuss = smoothstep(0, 0.06, v), spitze = pow(float(1).sub(v), 1.7);
  m.colorNode = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.86, 0.58), v).mul(1.5);
  // klar getrennte Fäden statt einer gleichmäßigen Röhre (erste Probe wirkte wie ein Glaszylinder um den Helden)
  m.opacityNode = fuss.mul(spitze).mul(pow(faeden, 3).mul(0.85).add(0.1)).mul(fluss.mul(0.7).add(0.3)).mul(u.staerke);
  m.u = u;
  return (MAT = m);
}

export class Aufstieg {
  constructor(szene, effekte) {
    this.szene = szene; this.effekte = effekte;
    this.mat = material();
    const geo = new T.CylinderGeometry(AUFSTIEG.radius, AUFSTIEG.radius * 0.7, AUFSTIEG.hoehe, 40, 1, true);
    geo.translate(0, AUFSTIEG.hoehe / 2, 0);
    this.saeule = new T.Mesh(geo, this.mat);
    this.saeule.renderOrder = 5; this.saeule.frustumCulled = false; this.saeule.visible = false;
    szene.add(this.saeule);
    this.t = -1; this.funkenUhr = 0;
  }
  // beim Laden einmal sichtbar (unter dem Boden, ohne Stärke), damit der Shader nicht erst beim ersten Aufstieg entsteht
  vorwaermen(p) { this.saeule.position.copy(p); this.mat.u.staerke.value = 0; this.saeule.visible = true; }
  vorwaermenEnde() { if (this.t < 0) this.saeule.visible = false; }

  los(p) {
    this.t = 0; this.funkenUhr = 0;
    this.saeule.position.copy(p); this.saeule.visible = true;
    const e = this.effekte, boden = p.clone().setY(p.y + 0.05);
    e.ring(boden, '#e8cf94', 1.6, 0.55);
    setTimeout(() => e.ring(boden, '#ff8a3c', 1.1, 0.45), 110);
    e.blitz(p.clone().setY(p.y + 1.1), '#ffe2a8', 2.0, 0.35);
  }

  bild(dt, p) {
    if (this.t < 0) return;
    this.t += dt;
    const t = this.t, D = AUFSTIEG.dauer;
    if (t >= D) { this.t = -1; this.saeule.visible = false; this.mat.u.staerke.value = 0; return; }
    if (p) this.saeule.position.copy(p);
    // schnell auf, kurz stehen, langsam aus; dabei weitet sich die Säule ein wenig
    const auf = Math.min(1, t / 0.12), aus = 1 - Math.max(0, (t - 0.45) / (D - 0.45));
    this.mat.u.staerke.value = auf * aus * aus * aus;
    this.mat.u.t.value = t;
    const s = 0.75 + 0.35 * Math.min(1, t / 0.5);
    this.saeule.scale.set(s, 0.6 + 0.4 * auf, s);
    // Funken treiben nach oben (erste Sekunde), schweben leicht seitlich und verglühen
    this.funkenUhr -= dt;
    while (t < 0.9 && this.funkenUhr <= 0) { this.funkenUhr += 0.9 / AUFSTIEG.funken; this.funke(this.saeule.position); }
  }

  funke(p) {
    const e = this.effekte, s = e.sprite(Math.random() < 0.6 ? '#ffd38a' : '#ff8a3c', 0.14, e.kern);
    const w = Math.random() * Math.PI * 2, r = AUFSTIEG.radius * (0.4 + Math.random() * 0.7);
    s.position.set(p.x + Math.cos(w) * r, p.y + 0.1 + Math.random() * 0.6, p.z + Math.sin(w) * r);
    const v = new T.Vector3(Math.cos(w) * 0.25, 1.6 + Math.random() * 1.6, Math.sin(w) * 0.25), groesse = 0.1 + Math.random() * 0.1;
    e._neu(s, 0.9 + Math.random() * 0.6, (x, u, dt) => {
      s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 0.6);
      s.material.opacity = u < 0.15 ? u / 0.15 : (1 - u) ** 1.3; s.scale.setScalar(groesse * (1 - u * 0.5));
    });
  }
}
