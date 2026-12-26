// Stufenaufstieg sichtbar machen (Rückmeldung 16.12.: „zu unbemerkbar“): goldene Glutfäden steigen um den Helden auf, zwei Ströme
// aus Funken winden sich an ihm hoch, eine Welle läuft über den Boden, dazu ein eigener Ton (aufstieg, selbst erzeugt) und die
// Tafel „Stufe N“. Die Fäden kommen aus dem gerechneten Klingen-Nachlauf (bilderbuch.js), hochkant und zur Kamera gedreht.
import * as T from 'drei';
import { blatt, vormult } from './bilderbuch.js?v=n0.132';

const { Fn, uniform, uv, float, vec2, vec3, vec4, sin, abs, exp, smoothstep, mix, pow, texture } = T.TSL;
const zw = (a, b) => a + Math.random() * (b - a);

export const AUFSTIEG = { dauer: 1.6, hoehe: 3.4, breite: 2.6, radius: 0.6, funken: 90 };
let MAT = null;
function material() {
  if (MAT) return MAT;
  const u = { t: uniform(0), staerke: uniform(0) }, { t: BILD } = blatt('schwung');
  const m = vormult(new T.MeshBasicNodeMaterial({ fog: false, toneMapped: false })); m.side = T.DoubleSide;
  m.colorNode = Fn(() => {
    const h = uv().y, s = uv().x.sub(0.5).mul(2).add(sin(h.mul(5).sub(u.t.mul(6))).mul(0.07).mul(h.add(0.3)));
    // zwei Lagen Fäden, die verschieden schnell nach oben ziehen (Zeile 1 des Bilds: frisch gezogen, Zeile 2: schon verwirbelt)
    const q = abs(s).mul(0.7).add(0.27), n1 = texture(BILD, vec2(h.mul(0.3).sub(u.t.mul(0.55)).add(smoothstep(-0.02, 0.02, s).mul(0.37)), q.div(3)));
    const n2 = texture(BILD, vec2(h.mul(0.42).sub(u.t.mul(0.85)).add(0.6), q.add(1).div(3)));
    const saum = exp(s.mul(s).mul(-5.5)), hoch = smoothstep(0, 0.05, h).mul(pow(float(1).sub(h), 1.35));
    const faden = n1.y.mul(0.9).add(n2.y).mul(1.5).add(n2.x.mul(0.16)), k = faden.mul(saum).mul(hoch).mul(u.staerke);
    const farbe = mix(vec3(1.0, 0.3, 0.05), vec3(1.0, 0.62, 0.22), smoothstep(0.05, 0.6, h.mul(0.5).add(k)));
    return vec4(farbe.mul(k).mul(2.3), k.mul(0.45).min(0.8));
  })();
  m.u = u;
  return (MAT = m);
}

export class Aufstieg {
  constructor(szene, effekte) {
    this.szene = szene; this.effekte = effekte;
    this.mat = material();
    const geo = new T.PlaneGeometry(AUFSTIEG.breite, AUFSTIEG.hoehe); geo.translate(0, AUFSTIEG.hoehe / 2, 0);
    this.saeule = new T.Mesh(geo, this.mat);
    this.saeule.renderOrder = 26; this.saeule.frustumCulled = false; this.saeule.visible = false;
    szene.add(this.saeule);
    this.t = -1; this.funkenUhr = 0;
  }
  // beim Laden einmal sichtbar (unter dem Boden, ohne Stärke), damit der Shader nicht erst beim ersten Aufstieg entsteht
  vorwaermen(p) { this.saeule.position.copy(p); this.mat.u.staerke.value = 0; this.saeule.visible = true; }
  vorwaermenEnde() { if (this.t < 0) this.saeule.visible = false; }

  // folgen: Fuß-Punkt eines Mitspielers (Funktion), wenn nicht der eigene Held aufsteigt
  los(p, folgen = null) {
    this.t = 0; this.funkenUhr = 0; this.folgen = folgen;
    this.saeule.position.copy(p); this.saeule.visible = true;
    const e = this.effekte, boden = p.clone().setY(p.y + 0.05);
    // zwei Wellen laufen über den Boden, erst ab Schulterbreite (sonst malen sie auf Beine und Umhang)
    const welle = (farbe, R, dauer) => e.zeichen.setzen({ art: 'welle', p: boden, farbe, r: 0.95, dauer, fn: (h, u) => { h.r = 0.95 + (R - 0.95) * (1 - (1 - u) ** 2.6); h.kraft = Math.min(1, u * 12) * (1 - u) ** 1.2; } });
    welle('#c8862a', 2.8, 0.8); setTimeout(() => welle('#b8481a', 2.0, 0.7), 130);
    e.bilder?.blitzLicht(p.clone().setY(p.y + 1.2), '#ffb45a', 9, 3, 5);   // goldenes Licht auf Held und Boden, kein Lichtball vor der Brust
  }

  bild(dt, p) {
    if (this.t < 0) return;
    this.t += dt;
    const t = this.t, D = AUFSTIEG.dauer;
    if (t >= D) { this.t = -1; this.saeule.visible = false; this.mat.u.staerke.value = 0; return; }
    p = this.folgen?.() || p; if (p) this.saeule.position.copy(p);
    // schnell auf, kurz stehen, langsam aus; dabei weitet sich die Säule ein wenig
    const auf = Math.min(1, t / 0.12), aus = 1 - Math.max(0, (t - 0.45) / (D - 0.45));
    this.mat.u.staerke.value = auf * aus * aus * aus;
    this.mat.u.t.value = t;
    const s = 0.7 + 0.35 * Math.min(1, t / 0.5), kam = this.effekte.bilder?.kam?.position;
    this.saeule.scale.set(s, 0.55 + 0.45 * auf + 0.12 * t, s);
    if (kam) this.saeule.rotation.y = Math.atan2(kam.x - this.saeule.position.x, kam.z - this.saeule.position.z);
    // zwei Ströme Funken winden sich hoch und lösen sich oben auf
    this.funkenUhr -= dt;
    while (t < 0.95 && this.funkenUhr <= 0) { this.funkenUhr += 0.95 / AUFSTIEG.funken; this.funke(this.saeule.position, t); }
  }

  funke(p, t) {
    const F = this.effekte.bilder?.funken; if (!F) return;
    this.seite = -(this.seite ?? 1);
    const w = t * 8.5 + (this.seite > 0 ? 0 : Math.PI) + zw(-0.12, 0.12), r = AUFSTIEG.radius * (1 - 0.25 * t), c = Math.cos(w), n = Math.sin(w);
    F.setzen({ p: new T.Vector3(p.x + c * r, p.y + 0.1 + t * 2.1 + zw(-0.08, 0.08), p.z + n * r), v: new T.Vector3(-n * 1.6 + c * 0.2, zw(0.9, 1.9), c * 1.6 + n * 0.2),
      leben: zw(0.6, 1.3), farbe: Math.random() < 0.6 ? [4.4, 2.3, 0.7] : [4.6, 1.2, 0.25], breite: zw(0.012, 0.024), schwer: -0.06, luft: 1.5, auftrieb: 0.4, streck: 0.05 });
  }
}
