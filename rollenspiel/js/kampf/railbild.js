// Railgun-Strahl (Ulti des Schützen, Effekte-Thread 10.12., Rückmeldung: „richtig krasser Beam mit Nacheffekt“; Regie-Blatt
// effekte/railgun/regie.md). Ein dicker Strahl: heißer Kern (hellste Stufe aus paletteMarke) mit Karmesin-Mantel, zwei Wendel drehen
// sich um ihn. Danach zieht sich der Kern zu einem glühenden Faden zusammen und kühlt ab, die Wendel weiten sich und verblassen,
// Glutkörner hängen als Ionenspur in der Luft, und ein schwarzes Rauchband mit dunkelroter Fresskante steigt aus dem Kanal und
// reißt auf. An jedem durchschlagenen Gegner ein Austritt (heller Kern, Funken nach hinten, Ruß). Farben nur aus dem Element-Blatt.
// Welt-Zeit: im Einfrieren steht alles, es entsteht nichts Neues.
// Rückmeldung 10.12.: beim Zielen eine Laserlinie (railZiel), beim Schuss wird sie zum Strahl, und der Strahl ist genau so breit
// wie die Trefferfläche (breite = RAIL.breite, halbe Breite in m). Die Linie zeigt die echte Bahn: waagerecht ab der Mündung, wie
// die Trefferprüfung (klassen.js railSchuss). Zwei feine Kantenlinien zeigen beim Zielen schon, wie breit der Strahl wird.
// Einbau (zauberbild.js): import { RAILBILD } …; Object.assign(Zauberbild.prototype, …, RAILBILD);
// Konstruktor: this._railPools(szene); bereit(): this._railLeeren(). Öffentlich (gespiegelt, spiegel.js): railStrahl, railZiel.
import * as T from 'drei';
import { rauschTextur } from './feuer.js?v=n0.117';
import { zuf, zw } from './teilchen.js?v=n0.117';

const { Fn, float, vec3, vec4, uniform, uv, texture3D, attribute, smoothstep, mix, abs, exp, sin, cos, clamp, max, pow, length, atan } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };

const N = 64;          // Punkte je Band
// Druckringe (Rückmeldung 10.12., von hinten lesbar): quer zur Bahn, Radius = halbe Trefferbreite, je einer, wenn die Front
// vorbeikommt. Abstände wachsen nach hinten (2,5 m × 1,35^k), damit sie von der Schulterkamera gleichmäßig wirken.
const RINGE = Array.from({ length: 10 }, (_, k) => 2.5 * Math.pow(1.35, k));
const RING_GEO = new T.RingGeometry(0.72, 1, 56, 1);
const Z_ACHSE = new T.Vector3(0, 0, 1);
const DAUER = 3.6;     // s Nacheffekt
const VOLL = 0.35;     // s steht der Strahl voll da

const vormult = (m) => {
  m.transparent = true; m.forceSinglePass = true; m.depthWrite = false; m.toneMapped = false; m.side = T.DoubleSide;
  m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
  return m;
};

// Band zur Kamera hin durch Punkte; Attribute: uv (x längs 0…1, y quer), weg (m ab der Mündung)
class Band {
  constructor(szene, farbe, N = 64) {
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
      zeit: uniform(0), alter: uniform(0), dicht: uniform(0), rg: uniform(new T.Color()), blitz: uniform(0), hitze: uniform(1), spir: uniform(1), spirR: uniform(0.3), laenge: uniform(60), saat: uniform(0), deck: uniform(1), rauchAlter: uniform(0),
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
      const kb = mix(0.24, 0.07, smoothstep(0.0, 0.35, U.alter));
      const qk = q.div(kb), kern = exp(qk.mul(qk).negate());
      const qm = q.div(mix(0.6, 0.3, U.alter)), mantel = exp(qm.mul(qm).negate());
      // Körper bis genau an den Bandrand (= Trefferbreite) mit heller Kante; zieht sich im Nacheffekt zum Faden zusammen
      const rk = mix(1.0, 0.35, U.alter), huelle = float(1).sub(smoothstep(rk.sub(0.08), rk, q));
      // Kante erst ab 1,5 m vor der Mündung (sonst zeichnet sie von hinten einen Drachen-Umriss um die Hände)
      const rand = smoothstep(rk.sub(0.18), rk.sub(0.06), q).mul(float(1).sub(smoothstep(rk.sub(0.06), rk, q))).mul(float(1).sub(U.alter)).mul(smoothstep(1.5, 5.0, w));
      const H = clamp(kern.mul(n.mul(0.4).add(0.8)).add(mantel.mul(0.25)).add(huelle.mul(n.mul(0.14).add(0.16))).add(rand.mul(0.42)).mul(U.hitze), 0, 1);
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
      const a = max(max(kern, mantel.mul(0.5)), max(huelle.mul(0.34), rand.mul(0.8))).mul(smoothstep(0.02, 0.12, H)).mul(enden).mul(U.deck);
      // dicht (E.railDicht, Blut): deckender, dunkler Körper statt weiß glühend (Blut-Stil: wie Wasser, nur weniger durchsichtig)
      const hd = hell.mul(mix(1.0, 0.45, U.dicht));
      return vec4(ramp(H).mul(hd).mul(a).add(spC.mul(enden).mul(U.deck)), a.mul(mix(0.35, 0.85, U.dicht)));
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
    // Druckring: heller, unruhiger Rand mit schwachem Innenhauch, kühlt zu dunklem Ring ab (deckt dann etwas, liest sich am Tag)
    this.ringe = RINGE.map(() => {
      const R = { a: uniform(0), h: uniform(1) };
      const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
      m.colorNode = Fn(() => {
        const p = uv().mul(2).sub(1), r = length(p), wk = atan(p.y, p.x);
        const n = texture3D(TEX, vec3(cos(wk).mul(0.7).add(U.saat), sin(wk).mul(0.7), R.h.mul(0.6).add(U.saat.mul(0.3)))).r;
        const kante = smoothstep(0.8, 0.94, r).mul(float(1).sub(smoothstep(0.95, 1.0, r)));
        const k = max(kante.mul(n.mul(0.7).add(0.5)), smoothstep(0.72, 0.9, r).mul(0.15));
        // satte Farbe (höchstens die dritte Stufe der Marke, nicht weiß) und deckend: liest sich auch vor hellem Himmel
        const H = clamp(k.mul(R.h.mul(0.5).add(0.3)), 0, 0.75);
        const a = k.mul(R.a);
        return vec4(ramp(H).mul(float(1).add(smoothstep(0.5, 0.75, H).mul(0.8))).mul(a), a.mul(mix(0.6, 0.85, U.dicht)));
      })();
      const mesh = new T.Mesh(RING_GEO, m); mesh.frustumCulled = false; mesh.renderOrder = 36; mesh.visible = false; szene.add(mesh);
      return { R, mesh };
    });
    this.frei = true; this.seit = 0;
  }
  aus() { this.frei = true; this.kern.mesh.visible = false; this.rauch.mesh.visible = false; for (const r of this.ringe) r.mesh.visible = false; }
}

// Ziel-Laser: heller Faden mit dunklem Saum (liest sich auch am Tag), Pulse laufen beim Laden nach vorn, immer schneller.
// Zwei Kantenlinien im Abstand der Trefferbreite. Breite je Punkt wächst mit dem Abstand zur Kamera (bleibt 1–2 px dünn, reißt nicht ab).
const NZ = 28;
class Zielstrahl {
  constructor(szene, TEX) {
    const U = this.U = { zeit: uniform(0), kraft: uniform(0), lad: uniform(0), voll: uniform(0), kante: uniform(0), saat: uniform(0),
      p0: uniform(new T.Color()), p1: uniform(new T.Color()), p2: uniform(new T.Color()), p3: uniform(new T.Color()) };
    const w = attribute('weg', 'float');
    const bau = (rand) => {
      const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
      m.colorNode = Fn(() => {
        const v = uv().y, q = abs(v.sub(0.5)).mul(2), u = uv().x;
        const n = texture3D(TEX, vec3(w.mul(0.12).sub(U.zeit.mul(1.6)), v.mul(0.3).add(U.saat), U.zeit.mul(0.5))).r;
        const enden = smoothstep(0.0, 0.006, u).mul(float(1).sub(smoothstep(0.72, 1.0, u)));
        if (rand) {   // Kante: dünn, ruhig, wird beim Laden deutlicher, blitzt bei voller Ladung auf
          const qk = q.div(0.3), k = exp(qk.mul(qk).negate());
          const a = k.mul(U.kante.mul(n.mul(0.4).add(0.8)).add(U.voll.mul(0.8))).mul(enden).mul(U.kraft);
          return vec4(vec3(U.p2).mul(1.2).add(vec3(U.p3).mul(U.voll)).mul(a), a.mul(0.6));
        }
        const qk = q.div(0.2), kern = exp(qk.mul(qk).negate());
        const qs = q.div(0.65), saum = exp(qs.mul(qs).negate());
        // Pulse: kurze helle Stücke, laufen mit der Ladung schneller nach vorn
        const ph = w.mul(0.9).sub(U.zeit.mul(mix(6.0, 40.0, U.lad)));
        const puls = pow(sin(ph).mul(0.5).add(0.5), 8).mul(U.lad.mul(0.8).add(0.1));
        const hell = float(1.3).add(puls.mul(2.5)).add(U.voll.mul(3.0)).add(n.sub(0.5).mul(0.5));
        const c = vec3(U.p3).mul(kern).add(vec3(U.p2).mul(saum.mul(0.15))).mul(hell);
        // Saum: kaum Farbe, deckt aber etwas ab (dunkler Rand um den Faden, Kontrast am Tag)
        const a = max(kern, saum.mul(0.8)).mul(enden).mul(U.kraft);
        return vec4(c.mul(enden).mul(U.kraft), a.mul(0.85));
      })();
      return m;
    };
    this.kern = new Band(szene, bau(false), NZ); this.kern.mesh.renderOrder = 37;
    const mk = bau(true);
    this.links = new Band(szene, mk, NZ); this.rechts = new Band(szene, mk, NZ);
    this.P = Array.from({ length: NZ }, () => v3()); this.Q = Array.from({ length: NZ }, () => v3()); this.W = new Array(NZ).fill(0);
    this.frei = true; this.h = null;
  }
  aus() { this.frei = true; this.h = null; for (const b of [this.kern, this.links, this.rechts]) b.mesh.visible = false; }
}

export const RAILBILD = {
  _railPools(szene) {
    const TEX = rauschTextur();
    this.railstrahlen = Array.from({ length: 2 }, () => new Railstrahl(szene, TEX));
    this.railZiele = Array.from({ length: 2 }, () => new Zielstrahl(szene, TEX));
  },
  _railLeeren() { for (const r of this.railstrahlen) r.aus(); for (const z of this.railZiele) z.aus(); },

  // Ziel-Laser von h.folgen() (Mündung) nach h.ziel.folgen() (Ende der Bahn), bis h.weg. laden > 0: lädt in laden s auf (Pulse,
  // Kanten heller, bei voll ein Aufblitzen). breite: halbe Trefferbreite (m), Abstand der Kantenlinien. Bild-Zeit (friert nicht ein).
  railZiel(h, { laden = 0, breite = 0.6 } = {}) {
    const E = this.element, L = this.railZiele, Z = L.find(x => x.frei) || L[0], U = Z.U, M = E.paletteMarke;
    Z.aus(); Z.frei = false; Z.h = h;
    U.p0.value.set(M[0]); U.p1.value.set(M[1]); U.p2.value.set(M[2]); U.p3.value.set(M[3]);
    U.saat.value = zuf() * 9; U.zeit.value = zw(0, 20);
    const pkt = q => (q?.folgen ? q.folgen() : q), d = v3(), quer = v3(), kamV = v3();
    this.lauf((e, dt) => {
      if (Z.h !== h) return false;
      if (h.weg || e.t > 20) { Z.aus(); return false; }
      const kam = this.kam?.position, a = pkt(h), b = pkt(h.ziel);
      if (!kam || !a || !b || a.y < -50 || b.y < -50) { Z.kern.mesh.visible = Z.links.mesh.visible = Z.rechts.mesh.visible = false; return; }
      U.zeit.value += dt;
      const l = laden > 0 ? Math.min(1, e.t / laden) : 0, nachVoll = laden > 0 ? e.t - laden : -1;
      U.lad.value = l; U.voll.value = nachVoll >= 0 ? Math.exp(-nachVoll * 7) : 0;
      U.kraft.value = glatt(e.t / 0.08);
      U.kante.value = 0.55 + 0.6 * l;
      d.copy(b).sub(a); const Lg = Math.max(1, d.length()); d.normalize();
      quer.set(-d.z, 0, d.x).normalize().multiplyScalar(breite);
      for (let i = 0; i < NZ; i++) { const s0 = Math.pow(i / (NZ - 1), 1.6) * Lg; Z.P[i].copy(a).addScaledVector(d, s0); Z.W[i] = s0; }
      const dick = (f, min) => i => Math.max(min, kamV.copy(Z.P[i]).sub(kam).length() * f);
      Z.kern.bauen(Z.P, Z.W, dick(0.016 * (1 + 0.5 * l), 0.035), kam);
      // Kanten erst ab 1,5 m vor der Mündung, damit sie nicht neben dem Helden durchs Bild laufen
      for (const [band, sg] of [[Z.links, 1], [Z.rechts, -1]]) {
        for (let i = 0; i < NZ; i++) { const s0 = 1.5 + Math.pow(i / (NZ - 1), 1.6) * (Lg - 1.5); Z.Q[i].copy(a).addScaledVector(d, s0).addScaledVector(quer, sg); }
        band.bauen(Z.Q, Z.W, i => Math.max(0.025, kamV.copy(Z.Q[i]).sub(kam).length() * 0.012), kam);
      }
    });
    return h;
  },

  // Strahl von a nach b, l Ladung 0…1, treffer: Punkte der durchschlagenen Gegner (Rumpf), breite: halbe Trefferbreite (m).
  // Der Strahl geht aus dem Ziel-Laser auf: eine Front läuft mit 420 m/s die Bahn entlang und weitet den Faden auf die volle
  // Trefferbreite (an der Mündung auf 1 m schmaler, damit er den Helden nicht verdeckt). Welt-Zeit.
  railStrahl(a, b, l = 1, { treffer = [], breite = 0.6 } = {}) {
    const E = this.element, L = this.railstrahlen, R = L.find(x => x.frei) || L.reduce((x, y) => (x.seit < y.seit ? x : y));
    R.frei = false; R.seit = this.uhr;
    const U = R.U, M = E.paletteMarke;
    U.p0.value.set(M[0]); U.p1.value.set(M[1]); U.p2.value.set(M[2]); U.p3.value.set(M[3]); if (E.railRauch) U.rg.value.setRGB(...E.railRauch); else U.rg.value.set(M[1]);
    U.russ.value.setRGB(...E.rauchT); U.dicht.value = E.railDicht ?? 0; U.rand.value.setRGB(E.glut[0] * 0.35, E.glut[1] * 0.35, E.glut[2] * 0.35);
    U.saat.value = zuf() * 9; U.zeit.value = zw(0, 20);
    const A = a.clone(), d = b.clone().sub(a), Lg = Math.max(1, d.length()); d.normalize();
    const st = 0.6 + 0.4 * l, B = 2 * breite, FRONT = 420, sp = breite * 0.4;
    const breiteK = (s0, t) => { const o = glatt((t * FRONT - s0) / 6), voll = B * (0.45 + 0.55 * glatt(s0 / 1.0)); return 0.05 + (voll - 0.05) * o; };
    // Rauchband: Punkte bekommen je eine Drift (steigen, wehen seitlich, Wellen längs)
    const quer = v3(-d.z, 0, d.x).normalize();
    const D = Array.from({ length: N }, (_, i) => ({ s: (i / (N - 1)) * Lg, hoch: zw(0.25, 0.7), seit: zw(-0.35, 0.35), ph: zuf() * 6.28 }));
    const P = D.map(x => A.clone().addScaledVector(d, x.s)), W = D.map(x => x.s);
    const Pk = D.map(x => A.clone().addScaledVector(d, x.s));
    // Ionenspur: Glutkörner entlang der Bahn, hängen und sinken langsam
    if (!this.gefroren) {
      for (let i = 0, n = Math.round(Math.min(220, Lg * 3.5) * st); i < n; i++) {
        const s = Math.pow(zuf(), 1.3) * Lg, p = A.clone().addScaledVector(d, s).add(v3(zw(-sp, sp), zw(-sp, sp), zw(-sp, sp)));
        this.funken.setzen({ p, v: v3(zw(-0.25, 0.25), zw(-0.15, 0.35), zw(-0.25, 0.25)).addScaledVector(d, zw(0, 1.5)), leben: zw(0.8, 2.0), farbe: zuf() < 0.5 ? E.glut : E.funken, breite: zw(0.01, 0.02), schwer: 0.08, luft: 1.6 });
      }
      // Austritt an jedem durchschlagenen Gegner, wenn die Front ihn erreicht
      for (const t0 of treffer) this.bei(Math.max(0, t0.clone().sub(A).dot(d)) / FRONT, () => {
        if (this.gefroren) return;
        const t = t0;
        this._kern?.(t.clone(), 1.4);
        this.funkenRegen(t.clone(), Math.round(26 * st), { richtung: d, buendel: 0.7, v0: 5, v1: 14, l0: 0.2, l1: 0.6, breite: 0.024, schwer: 0.5, glutAnteil: 0.4 });
        for (let i = 0; i < 6; i++) this.ballen.setzen({ p: t.clone().addScaledVector(d, zw(0.2, 0.6)), v: d.clone().multiplyScalar(zw(1.5, 3.5)).add(v3(zw(-0.6, 0.6), zw(0, 0.8), zw(-0.6, 0.6))), leben: zw(0.6, 1.1), groesse: [0.15, zw(0.5, 0.8) * st], deck: 0.85, farbe: E.rauchT, glut: 2.2, glutAb: 3, auftrieb: 0.5, luft: 2.4, ein: 0.03 });
      });
    }
    const Lv = this.licht(E.lichtHell ?? E.licht, 16), Lh = this.licht(E.licht, 10);
    const ringQ = new T.Quaternion().setFromUnitVectors(Z_ACHSE, d);
    R.ringe.forEach((g, k) => { g.mesh.visible = false; g.s = RINGE[k] < Lg - 2 ? RINGE[k] : -1; g.mesh.position.copy(A).addScaledVector(d, Math.max(0, g.s)); g.mesh.quaternion.copy(ringQ); });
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
      R.kern.bauen(Pk, W, i => breiteK(W[i], t) * (1 + 0.35 * U.alter.value), kam);
      // Druckringe: entstehen mit der Front, weiten sich nur um 12 % und verglühen in 0,9 s
      for (const g of R.ringe) {
        if (g.s < 0) continue;
        const al = t - g.s / FRONT;
        if (al < 0 || al > 0.9) { g.mesh.visible = false; continue; }
        g.mesh.visible = true; g.mesh.scale.setScalar(breite * (1 + 0.12 * glatt(al / 0.9)));
        g.R.h.value = Math.exp(-al * 4) * (0.7 + 0.3 * l); g.R.a.value = glatt(al / 0.03) * (1 - glatt(al / 0.9)) * U.deck.value;
      }
      // Rauch: steigt, weht, wird breiter (Drift nach der Zeit, kein Zufall je Bild)
      const f = 1 - Math.exp(-t * 0.9);
      for (let i = 0; i < N; i++) { const x = D[i]; P[i].copy(A).addScaledVector(d, x.s).addScaledVector(quer, x.seit * f + 0.12 * Math.sin(x.ph + t * 1.3) * f).add(v3(0, x.hoch * f + 0.08 * Math.sin(x.ph * 1.7 + t) * f, 0)); }
      R.rauch.bauen(P, W, () => (0.3 + 1.2 * glatt(t / 2)) * (B / 1.2) * st, kam);
      // Licht vorn auf der Bahn, nicht am Helden
      Lv.setzen(A.clone().addScaledVector(d, Math.min(Lg * 0.5, 9)), 40 * st * Math.exp(-t * 6) * this.nachtF());
      Lh.setzen(A.clone().addScaledVector(d, Math.min(Lg * 0.3, 5)).add(v3(0, 0.3, 0)), 6 * st * U.hitze.value * this.nachtF());
      if (t > DAUER) { R.aus(); Lv.aus(); Lh.aus(); return false; }
    }, true);
  },
};
