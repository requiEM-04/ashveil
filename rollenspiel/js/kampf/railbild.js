// Railgun-Strahl (Ulti des Schützen, Rückmeldung 10.12.: „richtig krasser Beam mit Nacheffekt“; Regie-Blatt effekte/railgun/regie.md).
// Weißglühender Kern in gestreckten Glutlagen, Flammen platzen rund um die Bahn auf. Der Kern zieht sich zum Faden zusammen, die
// Lagen rollen sich ein, kühlen ab und reißen als schwarzer Rauch auf, Glutkörner hängen als Ionenspur in der Luft. An jedem
// durchschlagenen Gegner ein Austritt (heller Kern, Flammen, Funken nach hinten, Ruß). Farben nur aus dem Element-Blatt.
// Welt-Zeit: im Einfrieren steht alles, es entsteht nichts Neues.
// Rückmeldung 10.12.: beim Zielen eine Laserlinie (railZiel), beim Schuss wird sie zum Strahl, und der Strahl ist genau so breit
// wie die Trefferfläche (breite = RAIL.breite, halbe Breite in m). Die Linie zeigt die echte Bahn: waagerecht ab der Mündung, wie
// die Trefferprüfung (klassen.js railSchuss). Zwei feine Kantenlinien zeigen beim Zielen schon, wie breit der Strahl wird.
// Einbau (zauberbild.js): import { RAILBILD } …; Object.assign(Zauberbild.prototype, …, RAILBILD);
// Konstruktor: this._railPools(szene); bereit(): this._railLeeren(). Öffentlich (gespiegelt, spiegel.js): railStrahl, railZiel.
import * as T from 'drei';
import { blatt, vormult as vormultRoh } from './bilderbuch.js?v=n0.122';
import { rauschTextur } from './feuer.js?v=n0.122';
import { zuf, zw } from './teilchen.js?v=n0.122';

const { Fn, float, vec2, vec3, vec4, floor, fract, texture, dFdx, dFdy, uniform, uv, texture3D, attribute, smoothstep, mix, abs, exp, sin, cos, clamp, max, pow, length, atan } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };

const vormult = m => { vormultRoh(m); m.toneMapped = false; m.side = T.DoubleSide; return m; };

const N = 64;          // Punkte je Band
// Druckringe (Rückmeldung 10.12., von hinten lesbar): quer zur Bahn, Radius = halbe Trefferbreite, je einer, wenn die Front
// vorbeikommt. Abstände wachsen nach hinten (2,5 m × 1,35^k), damit sie von der Schulterkamera gleichmäßig wirken.
const RINGE = Array.from({ length: 10 }, (_, k) => 2.5 * Math.pow(1.35, k));
const RING_GEO = new T.RingGeometry(0.72, 1, 56, 1);
const Z_ACHSE = new T.Vector3(0, 0, 1);
const DAUER = 2.8;     // s Nacheffekt
const FRONT = 420;     // m/s läuft der Strahl die Bahn entlang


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
  // achse: gerade Bänder richten sich alle gleich aus (sonst verdreht sich ein Band, das man fast von hinten sieht)
  bauen(P, weg, breite, kam, achse = null) {
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], p = P[i];
      if (achse) this._t.copy(achse); else this._t.copy(b).sub(a); this._z.copy(kam).sub(p); this._s.crossVectors(this._t, this._z);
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

// Der Strahl ist ein einziges Band aus dem gerechneten Klingen-Nachlauf (schwung.webp), um die Achse gespiegelt: in der Mitte der
// weißglühende Kern, darum gestreckte Glutlagen in voller Trefferbreite. Danach rollen sie sich ein, kühlen von Orange auf Karmesin
// ab und reißen als schwarzer Rauch auf. Alles hängt am Alter der Stelle (Zeit, seit die Front vorbeikam), nichts wird umgeschaltet.
class Railstrahl {
  constructor(szene, TEX) {
    const U = this.U = {
      zeit: uniform(0), dicht: uniform(0), kraft: uniform(1), mass: uniform(2.4), saat: uniform(0), deck: uniform(1), rand: uniform(0.66),
      p1: uniform(new T.Color()), p2: uniform(new T.Color()), p3: uniform(new T.Color()), p4: uniform(new T.Color()), russ: uniform(new T.Color()),
    };
    const w = attribute('weg', 'float'), { t: BILD } = blatt('schwung');
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
    m.colorNode = Fn(() => {
      // an der Mündung spitz: hier statt über die Bandbreite, sonst knickt das Bild an jeder Dreieckskante
      const s = uv().y.sub(0.5).mul(2), q = abs(s).div(pow(smoothstep(-0.05, 1.8, w), 0.6).mul(0.92).add(0.08)).toVar(), t = max(U.zeit.sub(w.div(FRONT)), 0).toVar(), u = uv().x;
      // Lagen schießen erst nach vorn und bleiben dann stehen; obere und untere Hälfte versetzt, sonst sieht man den Spiegel
      const lauf = w.div(U.mass).sub(float(1).sub(exp(t.mul(-7))).mul(2.2)).add(U.saat).add(smoothstep(-0.02, 0.02, s).mul(0.43));
      const st = clamp(pow(t.div(DAUER * 0.75), 0.8).mul(3), 0, 2.999), zeile = floor(st), v = clamp(float(0.985).sub(q.mul(0.93)), 0.006, 0.994), lage = vec2(lauf, v.negate().div(3));
      const b = texture(BILD, vec2(lauf, zeile.add(1).sub(v).div(3))).grad(dFdx(lage), dFdy(lage)).toVar(), f = fract(st);
      const rauch = mix(b.x, b.z, f).toVar(), faden = mix(b.y, b.w, f).toVar(); faden.mulAssign(faden.mul(1.5));
      const innen = float(1).sub(smoothstep(U.rand.sub(0.10), U.rand.add(0.02), q));
      // Kern: am Anfang so dick wie ein Arm, zieht sich zum Faden zusammen
      const kd = mix(0.05, 0.27, exp(t.mul(-5))), kern = exp(q.div(kd).pow(2).negate()).mul(exp(t.mul(-2.5)));
      const mantel = innen.mul(rauch.mul(0.85).add(0.2)).mul(exp(t.mul(-6.5))), saum = exp(pow(q.sub(U.rand.sub(0.06)).mul(30), 2).negate()).mul(rauch).mul(exp(t.mul(-7))).mul(smoothstep(1.5, 5, w));
      const h = kern.mul(1.9).add(mantel.mul(0.55)).add(saum.mul(0.8)).add(faden.mul(exp(t.mul(-2.4)).mul(1.1))).mul(U.kraft).toVar(); h.mulAssign(smoothstep(0.02, 0.3, h));
      const farbe = mix(mix(vec3(U.p1), vec3(U.p2), smoothstep(0.08, 0.4, h)), mix(vec3(U.p3), vec3(U.p4), smoothstep(0.9, 1.5, h)), smoothstep(0.35, 0.95, h));
      // Rauch: kommt, wenn die Hitze geht, und frisst sich auf
      const grenze = pow(clamp(t.div(DAUER), 0, 1), 1.1).mul(0.95), rest = smoothstep(grenze, grenze.add(0.42), rauch).mul(float(1).sub(smoothstep(0.3, 0.95, q))).mul(smoothstep(0.05, 0.4, t)).mul(float(1).sub(smoothstep(0.35, 0.95, t.div(DAUER))));
      const enden = smoothstep(0, 0.004, u).mul(float(1).sub(smoothstep(0.86, 1, u))).mul(smoothstep(0, 0.012, U.zeit.sub(w.div(FRONT)))).mul(U.deck);
      const a = max(rest.mul(0.85), clamp(h, 0, 1).mul(mix(0.35, 0.9, U.dicht))).mul(enden);   // dicht (E.railDicht, Blut): deckender, dunkler Körper statt weiß glühend
      return vec4(farbe.mul(h).mul(mix(float(1.5).add(smoothstep(0.8, 1.8, h).mul(1.6)), 0.6, U.dicht)).mul(enden).add(vec3(U.russ).mul(a)), a);
    })();
    this.band = new Band(szene, m);
    // Druckring: heller, unruhiger Rand mit schwachem Innenhauch, kühlt zu dunklem Ring ab (deckt dann etwas, liest sich am Tag)
    this.ringe = RINGE.map(() => {
      const R = { a: uniform(0), h: uniform(1) };
      const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
      m.colorNode = Fn(() => {
        const p = uv().mul(2).sub(1), r = length(p), wk = atan(p.y, p.x);
        const n = texture3D(TEX, vec3(cos(wk).mul(0.7).add(U.saat), sin(wk).mul(0.7), R.h.mul(0.6).add(U.saat.mul(0.3)))).r;
        const riss = smoothstep(0.25, 0.7, n), k = exp(pow(r.sub(0.9).sub(n.sub(0.5).mul(0.1)).mul(26), 2).negate()).mul(riss).add(smoothstep(0.7, 0.9, r).mul(float(1).sub(smoothstep(0.9, 0.98, r))).mul(riss).mul(0.22));
        // satte Farbe (nicht weiß): liest sich auch vor hellem Himmel
        const c = mix(vec3(U.p1), mix(vec3(U.p2), vec3(U.p3), 0.5), smoothstep(0.15, 0.8, R.h)), a = k.mul(R.a);
        return vec4(c.mul(R.h.mul(1.6).add(0.1)).mul(a), a.mul(mix(0.6, 0.85, U.dicht)));
      })();
      const mesh = new T.Mesh(RING_GEO, m); mesh.frustumCulled = false; mesh.renderOrder = 36; mesh.visible = false; szene.add(mesh);
      return { R, mesh };
    });
    this.frei = true; this.seit = 0;
  }
  aus() { this.frei = true; this.band.mesh.visible = false; for (const r of this.ringe) r.mesh.visible = false; }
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
      Z.kern.bauen(Z.P, Z.W, dick(0.016 * (1 + 0.5 * l), 0.035), kam, d);
      // Kanten erst ab 1,5 m vor der Mündung, damit sie nicht neben dem Helden durchs Bild laufen
      for (const [band, sg] of [[Z.links, 1], [Z.rechts, -1]]) {
        for (let i = 0; i < NZ; i++) { const s0 = 1.5 + Math.pow(i / (NZ - 1), 1.6) * (Lg - 1.5); Z.Q[i].copy(a).addScaledVector(d, s0).addScaledVector(quer, sg); }
        band.bauen(Z.Q, Z.W, i => Math.max(0.025, kamV.copy(Z.Q[i]).sub(kam).length() * 0.012), kam, d);
      }
    });
    return h;
  },

  // Strahl von a nach b, l Ladung 0…1, treffer: Punkte der durchschlagenen Gegner (Rumpf), breite: halbe Trefferbreite (m).
  // Der Strahl geht aus dem Ziel-Laser auf: eine Front läuft die Bahn entlang und weitet den Faden auf die volle Trefferbreite
  // (an der Mündung auf 1 m schmaler, damit er den Helden nicht verdeckt). Welt-Zeit.
  railStrahl(a, b, l = 1, { treffer = [], breite = 0.6 } = {}) {
    const E = this.element, L = this.railstrahlen, R = L.find(x => x.frei) || L.reduce((x, y) => (x.seit < y.seit ? x : y));
    R.frei = false; R.seit = this.uhr;
    const U = R.U, M = E.paletteMarke, feuer = E.art === 'feuer';
    U.p1.value.set(M[1]); U.p2.value.set(M[2]); U.p3.value.set(M[3]); U.p4.value.set(E.railKern ?? M[4] ?? M[3]);
    U.russ.value.setRGB(...(E.railRauch ?? E.rauchT)); U.dicht.value = E.railDicht ?? 0; U.saat.value = zuf(); U.zeit.value = 0;
    const A = a.clone(), d = b.clone().sub(a), Lg = Math.max(1, d.length()); d.normalize();
    const st = 0.6 + 0.4 * l, B = 2 * breite / 0.64, sp = breite * 0.4; U.kraft.value = 0.75 + 0.25 * l; U.mass.value = B * 2.2;
    const oben = v3(0, 1, 0), quer = v3(-d.z, 0, d.x).normalize(), hoch = quer.clone().cross(d);
    // Punkte dichter an der Mündung (dort sind sie im Bild groß)
    const W = Array.from({ length: N }, (_, i) => Math.pow(i / (N - 1), 1.5) * Lg), P = W.map(x => A.clone().addScaledVector(d, x)), ph = zuf() * 6.28;
    if (!this.gefroren) {
      // Ionenspur: Glutkörner entlang der Bahn, hängen und sinken langsam
      for (let i = 0, n = Math.round(Math.min(220, Lg * 3.5) * st); i < n; i++) {
        const s = Math.pow(zuf(), 1.3) * Lg, p = A.clone().addScaledVector(d, s).add(v3(zw(-sp, sp), zw(-sp, sp), zw(-sp, sp)));
        this.funken.setzen({ p, v: v3(zw(-0.25, 0.25), zw(-0.15, 0.35), zw(-0.25, 0.25)).addScaledVector(d, zw(0, 1.5)), leben: zw(1.1, 2.7), farbe: zuf() < 0.5 ? E.glut : E.funken, breite: zw(0.014, 0.03), schwer: 0.08, luft: 1.6 });
      }
      // Körper: Flammen und Ruß platzen rund um die Bahn auf (von hinten sieht man das Band nur schmal, die Ballen geben ihm Dicke)
      for (let i = 0; i < 20; i++) {
        const s = 1.4 + Math.pow((i + zuf()) / 20, 1.7) * Math.min(Lg - 1.4, 30), w = zuf() * 6.28, r = quer.clone().multiplyScalar(Math.cos(w)).addScaledVector(hoch, Math.sin(w)), g = 1 + s * 0.02, p = A.clone().addScaledVector(d, s).addScaledVector(r, breite * 0.35);
        if (feuer) this.feuerballen.setzen({ p, v: r.clone().multiplyScalar(zw(0.8, 2)).addScaledVector(d, zw(2, 6)), groesse: [0.12 * g, breite * zw(0.55, 0.85) * g], leben: zw(0.3, 0.55), kraft: 1.1, von: 0.06, luft: 4, auftrieb: 0.8, warte: s / FRONT });
        if (i % 2 && E.art !== 'blitz') this.ballen.setzen({ p, v: r.clone().multiplyScalar(zw(0.3, 0.9)).add(v3(0, 0.3, 0)), groesse: [0.15, breite * zw(0.7, 1.1) * g], leben: zw(1, 1.8), deck: 0.6, farbe: E.rauchT, glut: 0.8, auftrieb: 0.35, luft: 2.4, warte: s / FRONT + zw(0.08, 0.2) });
      }
      // Austritt an jedem durchschlagenen Gegner, wenn die Front ihn erreicht
      for (const t0 of treffer) this.bei(Math.max(0, t0.clone().sub(A).dot(d)) / FRONT, () => {
        if (this.gefroren) return;
        const t = t0;
        this._kern?.(t.clone(), 1.4);
        this.funkenRegen(t.clone(), Math.round(26 * st), { richtung: d, buendel: 0.7, v0: 5, v1: 14, l0: 0.2, l1: 0.6, breite: 0.024, schwer: 0.5, glutAnteil: 0.4 });
        for (let i = 0; i < 6; i++) {
          const o = { p: t.clone().addScaledVector(d, zw(0.2, 0.6)), v: d.clone().multiplyScalar(zw(1.5, 3.5)).add(v3(zw(-0.6, 0.6), zw(0, 0.8), zw(-0.6, 0.6))), luft: 2.4 };
          if (feuer && i % 2) this.feuerballen.setzen({ ...o, groesse: [0.2, zw(0.5, 0.8) * st], leben: zw(0.35, 0.6), kraft: 1.2, von: 0.05, auftrieb: 1 });
          else this.ballen.setzen({ ...o, leben: zw(0.6, 1.1), groesse: [0.15, zw(0.5, 0.8) * st], deck: 0.85, farbe: E.rauchT, glut: 1.4, glutAb: 3, auftrieb: 0.5 });
        }
      });
    }
    const Lv = this.licht(E.lichtHell ?? E.licht, 16), Lh = this.licht(E.licht, 10);
    const ringQ = new T.Quaternion().setFromUnitVectors(Z_ACHSE, d);
    R.ringe.forEach((g, k) => { g.mesh.visible = false; g.s = RINGE[k] < Lg - 2 ? RINGE[k] : -1; g.mesh.position.copy(A).addScaledVector(d, Math.max(0, g.s)); g.mesh.quaternion.copy(ringQ); });
    this.lauf((e, dt) => {
      const t = e.t, kam = this.kam?.position; if (!kam) return;
      U.zeit.value = t + 0.008; U.deck.value = 1 - glatt((t - DAUER + 0.4) / 0.4);
      // der Kanal steigt und schwingt als Ganzes leicht aus (weiche Wellen, kein Zittern je Punkt)
      const f = 1 - Math.exp(-t * 0.9);
      for (let i = 0; i < N; i++) { const s = W[i], k = f * glatt(s / 2); P[i].copy(A).addScaledVector(d, s).addScaledVector(oben, k * (0.28 + 0.12 * Math.sin(s * 0.55 + ph))).addScaledVector(quer, k * 0.16 * Math.sin(s * 0.38 + ph * 2.3)); }
      R.band.bauen(P, W, i => B * (1 + 0.55 * f), kam, d);
      // Druckringe: entstehen mit der Front, weiten sich nur um 12 % und verglühen in 0,6 s
      for (const g of R.ringe) {
        if (g.s < 0) continue;
        const al = t - g.s / FRONT;
        if (al < 0 || al > 0.6) { g.mesh.visible = false; continue; }
        g.mesh.visible = true; g.mesh.scale.setScalar(breite * (1.05 + 0.3 * glatt(al / 0.6)));
        g.R.h.value = Math.exp(-al * 6) * (0.7 + 0.3 * l); g.R.a.value = glatt(al / 0.03) * (1 - glatt(al / 0.6));
      }
      // Licht vorn auf der Bahn, nicht am Helden
      Lv.setzen(A.clone().addScaledVector(d, Math.min(Lg * 0.5, 9)), 40 * st * Math.exp(-t * 6) * this.nachtF());
      Lh.setzen(A.clone().addScaledVector(d, Math.min(Lg * 0.3, 5)).add(v3(0, 0.3, 0)), 6 * st * Math.exp(-t * 1.6) * this.nachtF());
      if (t > DAUER) { R.aus(); Lv.aus(); Lh.aus(); return false; }
    }, true);
  },
};
