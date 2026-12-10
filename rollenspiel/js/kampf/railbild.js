// Railgun-Strahl (Ulti des Schützen, Effekte-Thread 10.12., Rückmeldung: „richtig krasser Beam mit Nacheffekt“; Regie-Blatt
// effekte/railgun/regie.md). Ein dicker Strahl: heißer Kern (hellste Stufe aus paletteMarke) mit Karmesin-Mantel, zwei Wendel drehen
// sich um ihn. Danach zieht sich der Kern zu einem glühenden Faden zusammen und kühlt ab, die Wendel weiten sich und verblassen,
// Glutkörner hängen als Ionenspur in der Luft, und ein schwarzes Rauchband mit dunkelroter Fresskante steigt aus dem Kanal und
// reißt auf. An jedem durchschlagenen Gegner ein Austritt (heller Kern, Funken nach hinten, Ruß). Farben nur aus dem Element-Blatt.
// Welt-Zeit: im Einfrieren steht alles, es entsteht nichts Neues.
// Einbau (zauberbild.js): import { RAILBILD } …; Object.assign(Zauberbild.prototype, …, RAILBILD);
// Konstruktor: this._railPools(szene); bereit(): this._railLeeren(). Öffentlich (gespiegelt, spiegel.js): railStrahl.
import * as T from 'drei';
import { rauschTextur } from './feuer.js?v=n0.60';
import { zuf, zw } from './teilchen.js?v=n0.60';

const { Fn, float, vec3, vec4, uniform, uv, texture3D, attribute, smoothstep, mix, abs, exp, sin, cos, clamp, max } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };

const N = 64;          // Punkte je Band
const DAUER = 3.6;     // s Nacheffekt
const VOLL = 0.35;     // s steht der Strahl voll da

const vormult = (m) => {
  m.transparent = true; m.depthWrite = false; m.toneMapped = false; m.side = T.DoubleSide;
  m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
  return m;
};

// Band zur Kamera hin durch Punkte; Attribute: uv (x längs 0…1, y quer), weg (m ab der Mündung)
class Band {
  constructor(szene, farbe) {
    const g = this.g = new T.BufferGeometry();
    this.pos = new T.BufferAttribute(new Float32Array(N * 6), 3); this.pos.setUsage(T.DynamicDrawUsage);
    this.uvs = new T.BufferAttribute(new Float32Array(N * 4), 2);
    this.weg = new T.BufferAttribute(new Float32Array(N * 2), 1);
    const idx = []; for (let i = 0; i < N - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setIndex(idx); g.setAttribute('position', this.pos); g.setAttribute('uv', this.uvs); g.setAttribute('weg', this.weg);
    for (let i = 0; i < N; i++) { this.uvs.setXY(i * 2, i / (N - 1), 0); this.uvs.setXY(i * 2 + 1, i / (N - 1), 1); }
    // bis bereit(): bei -480 m sichtbar, damit der Shader mit gebaut wird
    for (let i = 0; i < 4; i++) this.pos.setXYZ(i, (i >> 1) * 0.2, -480, (i & 1) * 0.2);
    g.setDrawRange(0, 6);
    this.mesh = new T.Mesh(g, farbe); this.mesh.frustumCulled = false; this.mesh.renderOrder = 36; szene.add(this.mesh);
    this._t = v3(); this._z = v3(); this._s = v3();
  }
  // P: Punkte (Vector3), weg: m je Punkt, breite(i): Breite je Punkt, kam: Kamera-Position
  bauen(P, weg, breite, kam) {
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], p = P[i];
      this._t.copy(b).sub(a); this._z.copy(kam).sub(p); this._s.crossVectors(this._t, this._z);
      if (this._s.lengthSq() < 1e-8) this._s.crossVectors(this._t, T.Object3D.DEFAULT_UP);
      this._s.normalize().multiplyScalar(breite(i) * 0.5);
      this.pos.setXYZ(i * 2, p.x - this._s.x, p.y - this._s.y, p.z - this._s.z);
      this.pos.setXYZ(i * 2 + 1, p.x + this._s.x, p.y + this._s.y, p.z + this._s.z);
      this.weg.setX(i * 2, weg[i]); this.weg.setX(i * 2 + 1, weg[i]);
    }
    this.pos.needsUpdate = this.weg.needsUpdate = true;
    this.g.setDrawRange(0, (n - 1) * 6); this.mesh.visible = true;
  }
}

class Railstrahl {
  constructor(szene, TEX) {
    const U = this.U = {
      zeit: uniform(0), alter: uniform(0), rg: uniform(new T.Color()), blitz: uniform(0), hitze: uniform(1), spir: uniform(1), spirR: uniform(0.3), laenge: uniform(60), saat: uniform(0), deck: uniform(1), rauchAlter: uniform(0),
      p0: uniform(new T.Color()), p1: uniform(new T.Color()), p2: uniform(new T.Color()), p3: uniform(new T.Color()), russ: uniform(new T.Color()), rand: uniform(new T.Color()),
    };
    const w = attribute('weg', 'float');
    const ramp = H => {
      const c0 = mix(vec3(U.russ), vec3(U.p0), smoothstep(0.04, 0.2, H)), c1 = mix(c0, vec3(U.p1), smoothstep(0.2, 0.45, H));
      const c2 = mix(c1, vec3(U.p2), smoothstep(0.5, 0.75, H)); return mix(c2, vec3(U.p3), smoothstep(0.8, 0.97, H));
    };
    // Kern: schmaler heißer Faden in einem weichen Mantel, flackert längs; zwei Wendel als Sinus quer über das Band
    const mk = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
    mk.colorNode = Fn(() => {
      const v = uv().y, q = abs(v.sub(0.5)).mul(2), u = uv().x;
      const n = texture3D(TEX, vec3(w.mul(0.09).sub(U.zeit.mul(2.2)), v.mul(0.4).add(U.saat), U.zeit.mul(0.7))).r;
      const kb = mix(0.3, 0.07, smoothstep(0.0, 0.35, U.alter));
      const qk = q.div(kb), kern = exp(qk.mul(qk).negate());
      const qm = q.div(mix(0.75, 0.35, U.alter)), mantel = exp(qm.mul(qm).negate());
      const H = clamp(kern.mul(n.mul(0.4).add(0.8)).add(mantel.mul(0.32)).mul(U.hitze), 0, 1);
      const hell = float(1).add(smoothstep(0.55, 1.0, H).mul(2.4)).add(U.blitz.mul(4.0).mul(kern));
      // Wendel: Phase längs (m) und Zeit, vorn hell, hinten schwach
      let sp = float(0);
      for (const s of [0, Math.PI]) {
        const ph = w.mul(3.1).sub(U.zeit.mul(26)).add(s);
        const y = sin(ph).mul(U.spirR).add(0.5).add(sin(w.mul(0.7).add(U.zeit.mul(3.0)).add(s)).mul(0.03));
        const lin = float(1).sub(smoothstep(0.0, 0.024, abs(v.sub(y))));
        sp = sp.add(lin.mul(mix(0.35, 1.0, cos(ph).mul(0.5).add(0.5))));
      }
      const spC = vec3(U.p1).mul(1.8).add(vec3(U.p2).mul(0.4)).mul(sp).mul(U.spir);
      const enden = smoothstep(0.0, 0.004, u).mul(float(1).sub(smoothstep(0.82, 1.0, u)));
      const a = max(kern, mantel.mul(0.55)).mul(smoothstep(0.02, 0.12, H)).mul(enden).mul(U.deck);
      return vec4(ramp(H).mul(hell).mul(a).add(spC.mul(enden).mul(U.deck)), a.mul(0.35));
    })();
    // Rauch: schwarz mit dunkelroter Fresskante, reißt mit dem Alter von innen auf; innen anfangs noch Glut
    const mr = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
    mr.colorNode = Fn(() => {
      const v = uv().y, q = abs(v.sub(0.5)).mul(2), u = uv().x, al = U.rauchAlter;
      const n = texture3D(TEX, vec3(w.mul(0.07).add(U.saat), v.mul(0.8).sub(U.zeit.mul(0.06)), U.zeit.mul(0.12))).g.mul(0.65)
        .add(texture3D(TEX, vec3(w.mul(0.18), v.mul(1.4), al.mul(1.4).add(U.saat))).r.mul(0.5));
      const schwelle = al.mul(0.55).add(0.28).add(q.mul(0.38));
      const k = smoothstep(schwelle, schwelle.add(0.08), n);
      const kante = smoothstep(schwelle, schwelle.add(0.04), n).mul(float(1).sub(smoothstep(schwelle.add(0.05), schwelle.add(0.16), n)));
      const glut = vec3(U.rg).mul(exp(al.mul(-2.5)).mul(2.2)).mul(k).mul(float(1).sub(q));   // Glimmen im Rauch (E.railRauch, sonst Marke)
      const enden = smoothstep(0.0, 0.03, u).mul(float(1).sub(smoothstep(0.85, 1.0, u)));
      const a = k.mul(0.88).mul(enden).mul(float(1).sub(smoothstep(0.8, 1.0, al))).mul(U.deck);
      const c = vec3(U.russ).mul(a).add(vec3(U.rand).mul(kante).mul(float(1).sub(al)).mul(enden).mul(U.deck)).add(glut.mul(a));
      return vec4(c, a);
    })();
    this.kern = new Band(szene, mk); this.rauch = new Band(szene, mr); this.rauch.mesh.renderOrder = 35;
    this.frei = true; this.seit = 0;
  }
  aus() { this.frei = true; this.kern.mesh.visible = false; this.rauch.mesh.visible = false; }
}

export const RAILBILD = {
  _railPools(szene) {
    const TEX = rauschTextur();
    this.railstrahlen = Array.from({ length: 2 }, () => new Railstrahl(szene, TEX));
  },
  _railLeeren() { for (const r of this.railstrahlen) r.aus(); },

  // Strahl von a nach b, l Ladung 0…1, treffer: Punkte der durchschlagenen Gegner (Rumpf). Welt-Zeit.
  railStrahl(a, b, l = 1, { treffer = [] } = {}) {
    const E = this.element, L = this.railstrahlen, R = L.find(x => x.frei) || L.reduce((x, y) => (x.seit < y.seit ? x : y));
    R.frei = false; R.seit = this.uhr;
    const U = R.U, M = E.paletteMarke;
    U.p0.value.set(M[0]); U.p1.value.set(M[1]); U.p2.value.set(M[2]); U.p3.value.set(M[3]); if (E.railRauch) U.rg.value.setRGB(...E.railRauch); else U.rg.value.set(M[1]);
    U.russ.value.setRGB(...E.rauchT); U.rand.value.setRGB(E.glut[0] * 0.35, E.glut[1] * 0.35, E.glut[2] * 0.35);
    U.saat.value = zuf() * 9; U.zeit.value = zw(0, 20);
    const A = a.clone(), d = b.clone().sub(a), Lg = Math.max(1, d.length()); d.normalize();
    const st = 0.6 + 0.4 * l, breit = 1.4 * st;
    // Rauchband: Punkte bekommen je eine Drift (steigen, wehen seitlich, Wellen längs)
    const quer = v3(-d.z, 0, d.x).normalize();
    const D = Array.from({ length: N }, (_, i) => ({ s: (i / (N - 1)) * Lg, hoch: zw(0.25, 0.7), seit: zw(-0.35, 0.35), ph: zuf() * 6.28 }));
    const P = D.map(x => A.clone().addScaledVector(d, x.s)), W = D.map(x => x.s);
    const Pk = D.map(x => A.clone().addScaledVector(d, x.s));
    // Ionenspur: Glutkörner entlang der Bahn, hängen und sinken langsam
    if (!this.gefroren) {
      for (let i = 0, n = Math.round(Math.min(220, Lg * 3.5) * st); i < n; i++) {
        const s = Math.pow(zuf(), 1.3) * Lg, p = A.clone().addScaledVector(d, s).add(v3(zw(-0.12, 0.12), zw(-0.12, 0.12), zw(-0.12, 0.12)));
        this.funken.setzen({ p, v: v3(zw(-0.25, 0.25), zw(-0.15, 0.35), zw(-0.25, 0.25)).addScaledVector(d, zw(0, 1.5)), leben: zw(0.8, 2.0), farbe: zuf() < 0.5 ? E.glut : E.funken, breite: zw(0.01, 0.02), schwer: 0.08, luft: 1.6 });
      }
      // Austritt an jedem durchschlagenen Gegner
      for (const t of treffer) {
        this._kern?.(t.clone(), 1.4);
        this.funkenRegen(t.clone(), Math.round(26 * st), { richtung: d, buendel: 0.7, v0: 5, v1: 14, l0: 0.2, l1: 0.6, breite: 0.024, schwer: 0.5, glutAnteil: 0.4 });
        for (let i = 0; i < 6; i++) this.ballen.setzen({ p: t.clone().addScaledVector(d, zw(0.2, 0.6)), v: d.clone().multiplyScalar(zw(1.5, 3.5)).add(v3(zw(-0.6, 0.6), zw(0, 0.8), zw(-0.6, 0.6))), leben: zw(0.6, 1.1), groesse: [0.15, zw(0.5, 0.8) * st], deck: 0.85, farbe: E.rauchT, glut: 2.2, glutAb: 3, auftrieb: 0.5, luft: 2.4, ein: 0.03 });
      }
    }
    const Lv = this.licht(E.lichtHell ?? E.licht, 16), Lh = this.licht(E.licht, 10);
    this.lauf((e, dt) => {
      const t = e.t, kam = this.kam?.position; if (!kam) return;
      if (dt > 0) U.zeit.value += dt;
      // Kern: voll, dann Nacheffekt (zusammenziehen, abkühlen)
      const nach = klemm((t - VOLL) / (DAUER - VOLL), 0, 1);
      U.alter.value = glatt(klemm((t - VOLL) / 0.5, 0, 1));
      U.blitz.value = 1 - glatt(t / 0.08);
      U.hitze.value = (t < VOLL ? 1 : Math.exp(-(t - VOLL) * 1.4)) * (0.75 + 0.25 * l);
      U.spir.value = (t < VOLL ? 1 : Math.exp(-(t - VOLL) * 3.2)) * st; U.spirR.value = 0.16 + 0.12 * glatt(t / 0.6);
      U.rauchAlter.value = glatt(klemm((t - 0.1) / (DAUER - 0.3), 0, 1)) * 0.95 + 0.05 * nach;
      U.deck.value = 1 - glatt((t - DAUER + 0.3) / 0.3);
      R.kern.bauen(Pk, W, () => breit * (1 + 0.5 * U.alter.value), kam);
      // Rauch: steigt, weht, wird breiter (Drift nach der Zeit, kein Zufall je Bild)
      const f = 1 - Math.exp(-t * 0.9);
      for (let i = 0; i < N; i++) { const x = D[i]; P[i].copy(A).addScaledVector(d, x.s).addScaledVector(quer, x.seit * f + 0.12 * Math.sin(x.ph + t * 1.3) * f).add(v3(0, x.hoch * f + 0.08 * Math.sin(x.ph * 1.7 + t) * f, 0)); }
      R.rauch.bauen(P, W, () => (0.35 + 1.4 * glatt(t / 2)) * st, kam);
      // Licht vorn auf der Bahn, nicht am Helden
      Lv.setzen(A.clone().addScaledVector(d, Math.min(Lg * 0.5, 9)), 40 * st * Math.exp(-t * 6) * this.nachtF());
      Lh.setzen(A.clone().addScaledVector(d, Math.min(Lg * 0.3, 5)).add(v3(0, 0.3, 0)), 6 * st * U.hitze.value * this.nachtF());
      if (t > DAUER) { R.aus(); Lv.aus(); Lh.aus(); return false; }
    }, true);
  },
};
