// Bausteine neben dem Volumen-Feuer (übernommen aus der Zauber-Ansicht; Boden je Teilchen statt fest bei 0): Funken (Streifen), Rauch- und Staubballen (weiche Billboards), Brandflecken am Boden,
// Blitz (verästelt, flackert neu), Trümmer, Lichter. Alles in festen Pools, damit im Kampf nichts neu kompiliert wird.
import * as T from 'drei';
import { rauschTextur, UMGEBUNG } from './feuer.js?v=n0.117';

// Feste Puffer statt neuer Attribute je Bild (ein neuer Puffer kostet auf der GPU jedes Mal Speicher und Zeit); wächst nur bei Bedarf
function puffer(g, name, daten, n, mindest) {
  const idx = name === 'index';
  let a = idx ? g.index : g.getAttribute(name);
  if (!a || a.array.length < daten.length) {
    const cap = Math.max(mindest, Math.ceil(daten.length * 1.5));
    a = new T.BufferAttribute(idx ? new Uint32Array(cap) : new Float32Array(cap), n); a.setUsage(T.DynamicDrawUsage);
    if (idx) g.setIndex(a); else g.setAttribute(name, a);
  }
  a.array.set(daten); a.needsUpdate = true;
}

const { Fn, float, vec2, vec3, vec4, uniform, uv, texture3D, attribute, length, smoothstep, mix, clamp, pow, abs, max, min, exp, fract, sin, cos, dot, atan, select, floor, cameraPosition, positionWorld } = T.TSL;

// ---------- Zufall mit Saat (gleiche Bilder bei jedem Lauf) ----------
let SAAT = 1;
export const saat = (s) => { SAAT = s >>> 0 || 1; };
export const zuf = () => { SAAT = (SAAT + 0x6D2B79F5) >>> 0; let t = SAAT; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const zw = (a, b) => a + (b - a) * zuf();

const vormult = (m) => {
  m.transparent = true; m.depthWrite = false; m.toneMapped = false;
  m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
  return m;
};

// Ebene mit Instanz-Daten (je Instanz vec4 'dat' und vec3 'farbe')
function instanzEbene(n) {
  const g = new T.PlaneGeometry(1, 1);
  const dat = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); dat.setUsage(T.DynamicDrawUsage);
  const farbe = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); farbe.setUsage(T.DynamicDrawUsage);
  g.setAttribute('dat', dat); g.setAttribute('farbe', farbe);
  return { g, dat, farbe };
}

// ---------- Funken: helle Streifen in Flugrichtung, Schwerkraft, prallen am Boden ab ----------
export const FUNKEN_DECK = uniform(0);
// Farbe der Glut, die Rauchballen von unten anleuchtet (Schwarzes Feuer: dunkles Karmesin)
export const BALLEN_GLUT = uniform(new T.Color(0.38, 0.03, 0.025));
// Brandfleck je Element: heiße und weißglühende Stufe der Glut, Untergrund (Ruß innen, versengter Rand, Ascheflocken)
const LINF = (r, g, b) => uniform(new T.Color().setRGB(r, g, b));
export const FLECK_HEISS = LINF(1.0, 0.3, 0.06), FLECK_WEISS = LINF(1.0, 0.66, 0.34);
export const FLECK_RUSS = LINF(0.011, 0.009, 0.008), FLECK_RAND = LINF(0.085, 0.055, 0.032), FLECK_ASCHE = LINF(0.3, 0.29, 0.27);
// E1: verkohltes Laub im Brandfleck (0 = aus, 1 = an; nur Feuer), Größe der Laub-Zellen in Fleck-Einheiten
export const FLECK_LAUB = uniform(0), FLECK_LAUB_ZELLEN = uniform(7);
export class Funken {
  // o.deck / o.hell (Uniforms): eigener Deck-Wert und Helligkeit, z. B. Erdkrumen und Strohfasern (immer deckend, gedämpft)
  constructor(szene, n = 900, o = {}) {
    this.n = n; this.liste = [];
    const DECK = o.deck ?? FUNKEN_DECK, HELL = o.hell ?? float(1);
    this.kuehl = o.kuehl ?? true;   // false: Farbe bleibt (Wassertropfen), sonst kühlt der Funke ins Rote ab und wird bräunlich
    // o.nah (m): Teilchen näher als das an der Kamera blenden aus (ein Tropfen, der auf die Kamera zufliegt, wird sonst ein großer weißer Stab)
    const NAH = o.nah ? smoothstep(o.nah * 0.4, o.nah, length(positionWorld.sub(cameraPosition))) : null;
    const { g, dat, farbe } = instanzEbene(n); this.dat = dat; this.farbe = farbe;
    // vormultipliziert: bei FUNKEN_DECK 0 rein additiv (Nacht), bei 1 deckend in eigener Farbe (heller Tag)
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
    m.toneMapped = false; m.side = T.DoubleSide; // Lage-Basis (Flug, quer, zur Kamera) ist linkshändig: Vorderseite zeigt weg
    const d = attribute('dat', 'vec4'), f = attribute('farbe', 'vec3');
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2);
      const quer = pow(clamp(float(1).sub(abs(p.y)), 0, 1), 2.2);
      const laengs = smoothstep(-1.0, 0.6, p.x).mul(float(1).sub(smoothstep(0.75, 1.0, p.x)));
      const k0 = quer.mul(laengs).mul(d.x), k = NAH ? k0.mul(NAH) : k0;
      const ton = f.div(max(f.x, max(f.y, f.z)).max(1e-3));
      const deck = mix(ton.mul(0.95), vec3(1.0, 0.96, 0.86), pow(quer, 8.0).mul(0.6));
      const kd = clamp(k.mul(1.6), 0, 1).mul(DECK);
      return vec4(mix(f.mul(k), deck.mul(HELL).mul(kd), DECK), kd);
    })();
    this.mesh = new T.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 30;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._a = new T.Vector3(); this._b = new T.Vector3(); this._c = new T.Vector3(); this._k = new T.Vector3();
  }
  // o: p, v, leben, farbe [r,g,b] (HDR), breite, schwer (g-Faktor), luft (Bremsen), auftrieb, ziel (Sog-Punkt), sog
  setzen(o) {
    if (this.liste.length >= this.n) this.liste.shift();
    this.liste.push({ p: o.p.clone(), v: o.v.clone(), t: 0, leben: o.leben ?? 0.8, farbe: o.farbe ?? [6, 2.4, 0.6], breite: o.breite ?? 0.025,
      schwer: o.schwer ?? 1, luft: o.luft ?? 1.2, auftrieb: o.auftrieb ?? 0, ziel: o.ziel ?? null, sog: o.sog ?? 0, streck: o.streck ?? 0.045, flacker: zuf() * 9, boden: o.boden ?? -1e9 });
  }
  schritt(dt, kam) {
    const L = this.liste;
    for (const s of L) {
      s.t += dt;
      if (s.ziel) { const r = this._a.copy(s.ziel).sub(s.p); const d = Math.max(0.15, r.length()); s.v.addScaledVector(r.normalize(), s.sog * dt / Math.sqrt(d)); if (d < 0.25) s.t = s.leben; }
      s.v.y -= 9.8 * s.schwer * dt; s.v.y += s.auftrieb * dt;
      s.v.multiplyScalar(Math.exp(-s.luft * dt));
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < s.boden + 0.01 && s.v.y < 0) { s.p.y = s.boden + 0.01; s.v.y *= -0.32; s.v.x *= 0.6; s.v.z *= 0.6; }
    }
    this.liste = L.filter(s => s.t < s.leben);
    const kp = kam.position; let i = 0;
    for (const s of this.liste) {
      const u = s.t / s.leben;
      const sp = s.v.length();
      const lang = Math.max(s.breite * 2.5, sp * s.streck);
      const x = this._a.copy(s.v).divideScalar(Math.max(sp, 1e-4));
      const zu = this._c.copy(kp).sub(s.p).normalize();
      const y = this._b.crossVectors(x, zu).normalize().multiplyScalar(s.breite * (1 - u * 0.5));
      const mitte = this._k.copy(s.p).addScaledVector(x, -lang * 0.4);
      x.multiplyScalar(lang);
      this._m.makeBasis(x, y, zu).setPosition(mitte);
      this.mesh.setMatrixAt(i, this._m);
      const hell = (1 - u) * (1 - u) * (0.75 + 0.25 * Math.sin(s.t * 40 + s.flacker));
      const k = this.kuehl ? 1 - u * 0.6 : 1;   // kühlt ab: wird röter (Wasser nicht)
      this.dat.setXYZW(i, hell, 0, 0, 0);
      this.farbe.setXYZ(i, s.farbe[0], s.farbe[1] * k, s.farbe[2] * k * k);
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true; this.dat.needsUpdate = true; this.farbe.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Rauch und Staub: weiche, gewölbte Ballen, oben heller, unten von Glut angeleuchtet ----------
export class Ballen {
  constructor(szene, n = 260) {
    this.n = n; this.liste = [];
    const TEX = rauschTextur();
    const { g, dat, farbe } = instanzEbene(n); this.dat = dat; this.farbe = farbe;
    // Bodenhöhe je Ballen: unten weich ausblenden, sonst schneidet der Boden eine harte gerade Kante (Rückmeldung 10.12.)
    this.boden = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.boden.setUsage(T.DynamicDrawUsage); g.setAttribute('boden', this.boden);
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
    const d = attribute('dat', 'vec4'), f = attribute('farbe', 'vec3'), bo = attribute('boden', 'float');
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2);
      const r = length(p);
      const n1 = texture3D(TEX, vec3(uv().mul(0.45).add(d.y), d.y.mul(0.31).add(d.w.mul(0.05)))).g;
      const n2 = texture3D(TEX, vec3(uv().mul(1.1).add(d.y.mul(1.7)), d.w.mul(0.12).add(d.y))).r;
      const rand = r.add(n1.sub(0.5).mul(0.85)).add(n2.sub(0.5).mul(0.35));
      // Rand der Ebene immer 0: das Rauschen darf die Maske nicht bis an die Kante ziehen (sonst gerade, eckige Ränder)
      const maske = float(1).sub(smoothstep(0.35, 0.95, rand)).mul(float(1).sub(smoothstep(0.72, 1.0, r)));
      const a = maske.mul(d.x).mul(mix(0.75, 1.0, n1)).mul(smoothstep(bo, bo.add(0.45), positionWorld.y));
      // Licht von oben: Wölbung aus der Lage im Ballen
      const licht = mix(0.6, 1.18, smoothstep(-0.9, 0.9, p.y.add(n2.sub(0.5).mul(0.6))));
      const glut = BALLEN_GLUT.mul(d.z).mul(smoothstep(0.4, -0.8, p.y)).mul(n1.add(0.4)).mul(2.2);
      return vec4(f.mul(UMGEBUNG).mul(licht).mul(a).add(glut.mul(a)), a);
    })();
    this.mesh = new T.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 25;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._r = new T.Quaternion(); this._s = new T.Vector3(); this._z = new T.Vector3(0, 0, 1); this._a = new T.Vector3();
  }
  // o: p, v, groesse [anfang, ende], leben, deck, farbe [r,g,b] (linear), glut, auftrieb, luft, ziel+sog (Sog in einen Punkt), drall
  setzen(o) {
    if (this.liste.length >= this.n) this.liste.shift();
    this.liste.push({ p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), t: -(o.warte ?? 0), leben: o.leben ?? 2, g0: o.groesse?.[0] ?? 0.4, g1: o.groesse?.[1] ?? 1.2,
      deck: o.deck ?? 0.7, farbe: o.farbe ?? [0.12, 0.11, 0.1], glut: o.glut ?? 0, glutAb: o.glutAb ?? 3, auftrieb: o.auftrieb ?? 0.6, luft: o.luft ?? 1.5,
      ziel: o.ziel ?? null, sog: o.sog ?? 0, drall: o.drall ?? 0, roll: zuf() * 6.28, rollV: zw(-0.6, 0.6), saat: zuf() * 9, ein: o.ein ?? 0.12, achse: o.achse ?? null, boden: o.boden ?? -1e9 });
  }
  schritt(dt, kam) {
    for (const s of this.liste) {
      s.t += dt; if (s.t < 0) continue;
      if (s.ziel) {
        const r = this._a.copy(s.ziel).sub(s.p); const d = Math.max(0.2, r.length()); r.normalize();
        s.v.addScaledVector(r, s.sog * dt / Math.sqrt(d));
        if (s.drall) { const tang = new T.Vector3(-r.z, 0, r.x); s.v.addScaledVector(tang, s.drall * dt / d); }
        if (d < 0.35) s.t = Math.max(s.t, s.leben - 0.08);
      }
      s.v.y += s.auftrieb * dt; s.v.multiplyScalar(Math.exp(-s.luft * dt));
      s.p.addScaledVector(s.v, dt); s.roll += s.rollV * dt;
      if (s.p.y < s.boden + 0.05) s.p.y = s.boden + 0.05;
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    let i = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue;
      const u = s.t / s.leben;
      const gr = s.g0 + (s.g1 - s.g0) * (1 - Math.pow(1 - u, 2.2));
      const deck = s.deck * Math.min(1, s.t / s.ein) * Math.pow(1 - u, 1.4);
      this._r.setFromAxisAngle(this._z, s.roll);
      this._q.copy(kam.quaternion).multiply(this._r);
      this._m.compose(s.p, this._q, this._s.set(gr * 2, gr * 2, 1));
      this.mesh.setMatrixAt(i, this._m);
      this.dat.setXYZW(i, deck, s.saat, s.glut * Math.exp(-s.t * s.glutAb), s.t);
      this.farbe.setXYZ(i, s.farbe[0], s.farbe[1], s.farbe[2]);
      this.boden.setX(i, Math.max(s.boden, -1e4));
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true; this.dat.needsUpdate = true; this.farbe.needsUpdate = true; this.boden.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Brandflecken am Boden (Scheibe oder Ring), mit nachglühender Glut ----------
export class Flecken {
  constructor(szene, n = 8) {
    const TEX = rauschTextur();
    this.liste = [];
    for (let i = 0; i < n; i++) {
      const U = { deck: uniform(0), glut: uniform(0), saat: uniform(i * 3.7), ring: uniform(0), innen: uniform(0.7), farbeG: uniform(new T.Color('#ff5a14')), zeit: uniform(0) };
      const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
      m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
      m.colorNode = Fn(() => {
        const p = uv().sub(0.5).mul(2); const r = length(p);
        const n1 = texture3D(TEX, vec3(p.mul(0.35).add(U.saat), U.saat.mul(0.2))).g;
        const n2 = texture3D(TEX, vec3(p.mul(0.9).add(U.saat), 0.3)).r;
        const rr = r.add(n1.sub(0.5).mul(0.5)).add(n2.sub(0.5).mul(0.25));
        const scheibe = float(1).sub(smoothstep(0.35, 0.95, rr));
        const band = smoothstep(U.innen.sub(0.25), U.innen, rr).mul(float(1).sub(smoothstep(0.92, 1.0, rr)));
        const form = mix(scheibe, band, U.ring);
        const a0 = clamp(form.mul(1.25), 0, 1).mul(U.deck).mul(mix(0.75, 1.0, n2));
        // Ruß in der Mitte, versengter brauner Rand, helle Ascheflocken
        const aussen = smoothstep(0.35, 0.92, rr);
        const ruß = mix(vec3(FLECK_RUSS), vec3(FLECK_RAND), clamp(aussen.mul(0.8).add(n2.mul(0.25)), 0, 1));
        const flocke = smoothstep(0.74, 0.9, texture3D(TEX, vec3(p.mul(3.1).add(U.saat), 0.7)).b).mul(float(1).sub(aussen)).mul(0.55);
        let grund = mix(ruß, vec3(FLECK_ASCHE), flocke);
        // E1: verkohlte Blätter, vor allem im äußeren Teil; ein Teil des Blattrands glüht nach und kühlt mit der Glut ab
        const zp = p.mul(FLECK_LAUB_ZELLEN).add(U.saat.mul(7.3)), zelle = floor(zp);
        const h1 = fract(sin(dot(zelle, vec2(127.1, 311.7))).mul(43758.55)), h2 = fract(sin(dot(zelle, vec2(269.5, 183.3))).mul(43758.55)), h3 = fract(sin(dot(zelle, vec2(419.2, 371.9))).mul(43758.55));
        const lp = fract(zp).sub(0.5).sub(vec2(h2.sub(0.5).mul(0.3), h3.sub(0.5).mul(0.3))), wi = h1.mul(6.283);
        const lx = lp.x.mul(cos(wi)).add(lp.y.mul(sin(wi))), ly = lp.y.mul(cos(wi)).sub(lp.x.mul(sin(wi)));
        const L = mix(0.26, 0.42, h2), lu = lx.div(L);
        const bd = abs(ly.add(lu.mul(lu).mul(0.05))).sub(L.mul(0.36).mul(max(float(1).sub(lu.mul(lu)), 0)));
        const da = h3.greaterThan(0.5).select(float(1), float(0)).mul(smoothstep(0.25, 0.6, rr)).mul(float(1).sub(smoothstep(0.86, 1.0, rr))).mul(FLECK_LAUB).mul(float(1).sub(U.ring));
        const blatt = float(1).sub(smoothstep(-0.008, 0.008, bd)).mul(da);
        const ader = float(1).sub(smoothstep(0.0, 0.012, abs(ly))).mul(blatt).mul(float(1).sub(smoothstep(0.6, 1.0, abs(lu))));
        const blattRand = float(1).sub(smoothstep(0.0, 0.022, abs(bd))).mul(da).mul(smoothstep(1.05, 0.7, abs(lu))).mul(smoothstep(-0.1, 0.5, lu.mul(h1.greaterThan(0.5).select(float(1), float(-1)))));
        grund = mix(grund, mix(vec3(0.02, 0.014, 0.01), vec3(0.06, 0.035, 0.018), ader), blatt.mul(0.92));
        // Glut in feinen Rissen (zwei Maßstäbe), flackert und kühlt vom Rand her ab
        const v1 = texture3D(TEX, vec3(p.mul(1.25).add(U.saat), 0.55)).r, v2 = texture3D(TEX, vec3(p.mul(2.7).add(U.saat.mul(1.3)), 0.15)).g;
        const riss = max(pow(float(1).sub(abs(v1.sub(0.5)).mul(2)), 14.0), pow(float(1).sub(abs(v2.sub(0.5)).mul(2)), 20.0).mul(0.7));
        const fl = texture3D(TEX, vec3(p.mul(1.6).add(U.saat), U.zeit.mul(0.15))).a;
        const hitze = riss.mul(U.glut).mul(form).mul(float(0.55).add(fl.mul(0.9))).mul(float(1).sub(aussen.mul(0.55))).add(band.mul(U.ring).mul(U.glut).mul(0.35))
          .add(blattRand.mul(min(U.glut.mul(0.6), 0.6)).mul(float(0.4).add(fl.mul(0.9))));
        // Farbe nach Temperatur: kühl karmesin, heiß rotorange, ganz heiß gelblich
        const hc = mix(mix(vec3(U.farbeG), vec3(FLECK_HEISS), smoothstep(0.6, 1.6, hitze)), vec3(FLECK_WEISS), smoothstep(1.9, 3.0, hitze));
        const g = hc.mul(hitze).mul(3.2);
        const a = max(a0, blatt.mul(U.deck).mul(0.9));
        return vec4(grund.mul(a).add(g), a);
      })();
      const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), m);
      mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.01; mesh.visible = false; mesh.renderOrder = 2;
      mesh.frustumCulled = false;   // wie Risse (erde.js): sonst baut das Vorwärmen unter der Welt den Shader nicht
      szene.add(mesh);
      this.liste.push({ mesh, U, frei: true, t: 0 });
    }
  }
  // o: p, radius, ring (0/1), innen, deck, glut, dauer, glutDauer, farbe
  setzen(o) {
    let f = this.liste.find(x => x.frei) || this.liste.reduce((a, b) => (a.t > b.t ? a : b));
    f.frei = false; f.t = 0; f.o = { radius: 1, ring: 0, innen: 0.7, deck: 0.85, glut: 1, dauer: 12, glutDauer: 4, wachsen: 0.12, ...o };
    f.mesh.position.set(o.p.x, o.p.y + 0.02 + this.liste.indexOf(f) * 0.0006, o.p.z); f.mesh.visible = true;
    f.U.ring.value = f.o.ring; f.U.innen.value = f.o.innen; f.U.farbeG.value.set(f.o.farbe ?? '#ff5a14');
    return f;
  }
  schritt(dt) {
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt; const o = f.o;
      const w = Math.min(1, f.t / o.wachsen);
      const r = (typeof o.radius === 'function' ? o.radius(f.t) : o.radius) * (0.4 + 0.6 * w);
      f.mesh.scale.set(r, r, 1);
      f.U.deck.value = o.deck * Math.min(1, f.t / 0.06) * (1 - smooth01((f.t - o.dauer * 0.7) / (o.dauer * 0.3)));
      f.U.glut.value = o.glut * Math.exp(-f.t / o.glutDauer * 2.2);
      f.U.zeit.value = f.t;
      if (f.t > o.dauer) { f.frei = true; f.mesh.visible = false; }
    }
  }
  leeren() { for (const f of this.liste) { f.frei = true; f.mesh.visible = false; } }
}
const smooth01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// ---------- Blitz: verästelter Pfad, Kern additiv weiß, Hülle farbig deckend (liest sich auch vor hellem Himmel) ----------
export class Blitze {
  constructor(szene, n = 6) {
    this.liste = [];
    this.szene = szene;
    const kernM = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    kernM.toneMapped = false; kernM.blending = T.AdditiveBlending; kernM.side = T.DoubleSide;
    const huelleM = vormult(new T.MeshBasicNodeMaterial({ fog: false })); huelleM.side = T.DoubleSide;
    const q = attribute('quer', 'float'), st = attribute('staerke', 'float');
    this.U = { kern: uniform(new T.Color(6, 8, 7)), huelle: uniform(new T.Color('#16c98a')), hell: uniform(1), mitte: uniform(new T.Color(1, 1, 1)), deck: uniform(0.85), weich: uniform(5) };   // deck/weich: Deckkraft und Abfall der Hülle (E.blitzHuelleDeck/-Weich)   // mitte: Hüllen-Mitte (je Element)
    kernM.colorNode = Fn(() => { const k = pow(clamp(float(1).sub(abs(q)), 0, 1), 3.5).mul(st); return vec4(vec3(this.U.kern).mul(k), k); })();
    huelleM.colorNode = Fn(() => {
      const x = abs(q); const k = exp(x.mul(x).mul(this.U.weich.negate())).mul(st);
      const a = k.mul(this.U.deck).min(1);
      const c = mix(vec3(this.U.huelle), vec3(this.U.mitte), exp(x.mul(x).mul(-60.0)).mul(0.8));
      return vec4(c.mul(a).mul(1.25), a);
    })();
    this.kernM = kernM; this.huelleM = huelleM;
    for (let i = 0; i < n; i++) {
      const mk = (mat, ro) => { const g = new T.BufferGeometry(); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = ro; m.visible = false; szene.add(m); return m; };
      this.liste.push({ kern: mk(kernM, 41), huelle: mk(huelleM, 40), frei: true });
    }
    this._v = new T.Vector3(); this._w = new T.Vector3(); this._z = new T.Vector3();
  }
  // verästelter Pfad: Mittelpunkt-Verschiebung, Äste zweigen ab
  pfad(a, b, tiefe = 6, wild = 0.2, aeste = true, breite = 1) {
    let pts = [a.clone(), b.clone()];
    const len = a.distanceTo(b);
    let m = len * wild;
    for (let l = 0; l < tiefe; l++) {
      const neu = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i], p1 = pts[i + 1];
        const mid = p0.clone().lerp(p1, 0.5 + zw(-0.08, 0.08));
        mid.add(new T.Vector3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).multiplyScalar(m));
        neu.push(mid, p1);
      }
      pts = neu; m *= 0.52;
    }
    const zweige = [{ pts, breite, st: 1 }];
    if (aeste) {
      const k = 2 + Math.floor(zuf() * 3);
      for (let j = 0; j < k; j++) {
        const i = 4 + Math.floor(zuf() * (pts.length - 12));
        const p = pts[i]; const dir = pts[Math.min(pts.length - 1, i + 4)].clone().sub(p).normalize();
        dir.add(new T.Vector3(zw(-1, 1), zw(-0.6, 0.5), zw(-1, 1)).multiplyScalar(0.9)).normalize();
        const ende = p.clone().addScaledVector(dir, len * zw(0.12, 0.3));
        const sub = this.pfad(p, ende, 4, 0.25, false, breite * 0.45)[0];
        sub.st = 0.55; zweige.push(sub);
      }
    }
    return zweige;
  }
  // Blitz von a nach b, flackert und schlägt bis zu 3-mal neu ein
  setzen(a, b, o = {}) {
    const f = this.liste.find(x => x.frei) || this.liste[0];
    f.frei = false; f.t = 0; f.a = a.clone(); f.b = b.clone(); f.leben = o.leben ?? 0.42; f.breite = o.breite ?? 1;
    f.neu = o.neu ?? [0, 0.07, 0.16, 0.26]; f.ni = 0; f.zweige = null; f.wild = o.wild ?? 0.2;
    f.kern.visible = f.huelle.visible = true;
    return f;
  }
  schritt(dt, kam) {
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt;
      if (f.ni < f.neu.length && f.t >= f.neu[f.ni]) { f.zweige = this.pfad(f.a, f.b, 6, f.wild, true, f.breite); f.ni++; f.blitz = 1; }
      if (f.t > f.leben) { f.frei = true; f.kern.visible = f.huelle.visible = false; continue; }
      // Flackern: kurz nach jedem Neueinschlag hell, dazwischen fast aus
      const seit = f.t - f.neu[Math.max(0, f.ni - 1)];
      const hell = Math.max(0.12, Math.exp(-seit * 22)) * (1 - smooth01((f.t - f.leben * 0.7) / (f.leben * 0.3)));
      // Erster Einschlag noch nicht da (neu beginnt später als 0): unsichtbar warten
      if (!f.zweige) { f.kern.visible = f.huelle.visible = false; continue; }
      f.kern.visible = f.huelle.visible = true;
      this.bauen(f, kam, hell);
    }
  }
  bauen(f, kam, hell) {
    const P = [], Q = [], S = [], I = [];
    const PH = [], QH = [], SH = [], IH = [];
    const kp = kam.position;
    for (const z of f.zweige || []) {
      const pts = z.pts;
      for (const [P_, Q_, S_, I_, w] of [[P, Q, S, I, 0.05 * z.breite], [PH, QH, SH, IH, 0.26 * z.breite]]) {
        const basis = P_.length / 3;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const d = this._v.copy(pts[Math.min(pts.length - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
          const zu = this._w.copy(kp).sub(p).normalize();
          const quer = this._z.crossVectors(d, zu).normalize();
          const u = i / (pts.length - 1);
          const breite = w * (z.st < 1 ? (1 - u * 0.8) : (0.75 + 0.25 * Math.sin(u * 20)));
          P_.push(p.x + quer.x * breite, p.y + quer.y * breite, p.z + quer.z * breite, p.x - quer.x * breite, p.y - quer.y * breite, p.z - quer.z * breite);
          Q_.push(1, -1);
          const s = z.st * hell * (z.st < 1 ? (1 - u) : 1);
          S_.push(s, s);
          if (i < pts.length - 1) { const k = basis + i * 2; I_.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        }
      }
    }
    const setze = (m, P_, Q_, S_, I_) => {
      const g = m.geometry;
      puffer(g, 'position', P_, 3, 900); puffer(g, 'quer', Q_, 1, 300); puffer(g, 'staerke', S_, 1, 300); puffer(g, 'index', I_, 1, 840);
      g.setDrawRange(0, I_.length);
    };
    setze(f.kern, P, Q, S, I); setze(f.huelle, PH, QH, SH, IH);
  }
  leeren() { for (const f of this.liste) { f.frei = true; f.kern.visible = f.huelle.visible = false; } }
}

// ---------- Trümmer: dunkle Brocken (Schlund-Sog) ----------
export class Truemmer {
  constructor(szene, n = 60) {
    this.n = n; this.liste = [];
    const g = new T.IcosahedronGeometry(1, 0);
    const m = new T.MeshStandardMaterial({ color: '#4a463f', roughness: 0.95, flatShading: true });
    this.mesh = new T.InstancedMesh(g, m, n); this.mesh.count = 0; this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._e = new T.Euler(); this._s = new T.Vector3(); this._a = new T.Vector3();
  }
  setzen(o) {
    if (this.liste.length >= this.n) this.liste.shift();
    this.liste.push({ p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), t: -(o.warte ?? 0), leben: o.leben ?? 3, g: o.groesse ?? 0.06, ziel: o.ziel, sog: o.sog ?? 6, drall: o.drall ?? 0,
      r: new T.Vector3(zuf() * 6, zuf() * 6, zuf() * 6), rv: new T.Vector3(zw(-6, 6), zw(-6, 6), zw(-6, 6)), schwer: o.schwer ?? 0, boden: o.boden ?? -1e9 });
  }
  schritt(dt) {
    let i = 0;
    for (const s of this.liste) {
      s.t += dt; if (s.t < 0) continue;
      if (s.ziel) {
        const r = this._a.copy(s.ziel).sub(s.p); const d = Math.max(0.2, r.length()); r.normalize();
        s.v.addScaledVector(r, s.sog * dt * Math.min(1, s.t * 1.5));
        if (s.drall) s.v.addScaledVector(new T.Vector3(-r.z, 0, r.x), s.drall * dt / d);
        s.v.y += 1.5 * dt;
        if (d < 0.5) s.t = s.leben;
      }
      s.v.y -= 9.8 * s.schwer * dt;
      s.v.multiplyScalar(Math.exp(-1.0 * dt));
      s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.rv, dt);
      if (s.p.y < s.boden + s.g) { s.p.y = s.boden + s.g; s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; }
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    for (const s of this.liste) {
      if (s.t < 0) continue;
      this._q.setFromEuler(this._e.set(s.r.x, s.r.y, s.r.z));
      const k = s.ziel ? Math.min(1, Math.max(0.2, this._a.copy(s.ziel).sub(s.p).length() / 1.5)) : 1;
      this._m.compose(s.p, this._q, this._s.set(s.g * k, s.g * 0.7 * k, s.g * 0.9 * k));
      this.mesh.setMatrixAt(i++, this._m);
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Schlund-Ringe: flache Leuchtbänder mit Lücken, kreisen um die Kugel ----------
export function ringMaterial(farbe, luecken, anteil) {
  const U = { farbe: uniform(new T.Color(farbe)), hell: uniform(1), drehung: uniform(0), deck: uniform(0) };
  const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.DoubleSide;
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2);
    const r = length(p);
    const w = atan(p.y, p.x).add(U.drehung);
    const seg = fract(w.div(6.2831853).mul(luecken));
    const offen = smoothstep(0.0, 0.03, seg).mul(float(1).sub(smoothstep(anteil - 0.03, anteil, seg)));
    const band = smoothstep(0.86, 0.9, r).mul(float(1).sub(smoothstep(0.96, 1.0, r)));
    const glanz = exp(abs(r.sub(0.93)).mul(-60)).mul(0.6);
    const a = band.mul(offen).mul(U.deck);
    const c = vec3(U.farbe).mul(U.hell).mul(float(1).add(glanz.mul(2)));
    return vec4(c.mul(a), a.mul(0.9));
  })();
  return { m, U };
}

// ---------- Schweif an der Klinge: Band aus den letzten Klingenlagen ----------
// art 'glut' (kurz, heiße Spitze), 'sichel' (gezeichnete Sichel mit Farbstufen), 'rauch' (schwarzer Rauch mit Karmesin-Kante)
export class Schweif {
  constructor(szene, art, o = {}) {
    this.art = art; this.leben = o.leben ?? 0.12; this.proben = [];
    // nach: s Nachlauf, wenn der Schweif ausgeht: das Band folgt der Klinge noch kurz und blendet dabei aus (kein harter Abriss)
    this.nach = o.nach ?? 0; this.aus = null; this.warAn = false;
    const TEX = rauschTextur();
    const g = new T.BufferGeometry();
    this.mesh = new T.Mesh(g, this.material(art, TEX, o)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 35; this.mesh.visible = false;
    szene.add(this.mesh);
    this.zeit = uniform(0);
  }
  material(art, TEX, o) {
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.DoubleSide;
    const al = attribute('alter', 'float'), kr = attribute('kraft', 'float');
    // dichte: Rauschmaß längs (x) und quer (y) für lange Bänder (große Sicheln), glut: heiße Kante in glutFarbe,
    // enden: weicher Anfang und weiches Ende entlang des Bandes (Anteil der Länge); 0/0/0 = normaler Schweif wie bisher
    const U = this.U = { deck: uniform(1), farbe: uniform(new T.Color(o.farbe ?? '#c21a2a')), zeit: uniform(0), dichte: uniform(new T.Vector2(1, 1)), glut: uniform(0), glutFarbe: uniform(new T.Color(0, 0, 0)), enden: uniform(0), glatt: uniform(0), tagDeck: uniform(0), grund: uniform(new T.Color().setRGB(0.01, 0.006, 0.008)) };   // grund: Rauch-Grundfarbe (E.schweifGrund)
    if (art === 'glut') {
      m.colorNode = Fn(() => {
        const v = uv().y, u = al;
        const k = smoothstep(0.35, 1.0, v).mul(pow(float(1).sub(u), 2.0));
        const kern = smoothstep(0.82, 1.0, v).mul(float(1).sub(u));
        const c = mix(vec3(1.0, 0.42, 0.12), vec3(1.6, 1.3, 1.0), kern).mul(1.2);
        const a = k.mul(0.75).mul(U.deck);
        return vec4(c.mul(a), a.mul(0.85));
      })();
    } else if (art === 'sichel') {
      m.toneMapped = false;
      m.colorNode = Fn(() => {
        const v = uv().y, u = al;
        // Sichel: je älter, desto schmaler (nur noch Spitze)
        // Sichel: vorn voll, zum Schwanz nur noch die Spitze; harte Stufen weiß / Akzent, innen ausgedünnt
        const grenze = pow(u, 0.45).mul(0.92);
        const drin = smoothstep(grenze, grenze.add(0.015), v);
        const aussen = smoothstep(0.985, 1.0, v);
        const band = v.sub(grenze).div(float(1).sub(grenze).max(0.01));
        const weiss = vec3(1.0, 0.97, 0.9), akz = vec3(U.farbe);
        const c = select(band.greaterThan(0.62), weiss, akz);
        const innen = select(band.greaterThan(0.25), float(1), float(0.0));
        const a = drin.mul(innen).mul(float(1).sub(aussen)).mul(U.deck).mul(float(1).sub(smoothstep(0.9, 1.0, u)));
        return vec4(c.mul(a), a);
      })();
    } else {
      m.colorNode = Fn(() => {
        const v = uv().y, u = al;
        // feine Rauchfäden: hohe Rauschfrequenz entlang des Bandes, frisst sich mit dem Alter von innen auf
        const lx = uv().x.mul(U.dichte.x), ly = v.mul(U.dichte.y);
        const n = texture3D(TEX, vec3(lx.mul(5.0).add(U.zeit.mul(0.4)), ly.mul(2.6), u.mul(0.9).add(U.zeit.mul(0.15)))).g;
        const n2 = texture3D(TEX, vec3(ly.mul(4.2).add(U.zeit.mul(0.2)), lx.mul(3.1), u.mul(1.6))).r;
        // glatt (Nahkampf Runde 2): 1 = sauberer Klingen-Schwung ohne Rauchfasern (fast fester Wert, frisst sich gleichmäßig von innen auf)
        const w = mix(n.mul(0.65).add(n2.mul(0.5)), float(0.8).add(n.sub(0.5).mul(0.12)), U.glatt);
        const schwelle = u.mul(0.75).add(0.38).sub(v.mul(0.3));
        const k = smoothstep(schwelle, schwelle.add(0.07), w).mul(smoothstep(0.0, 0.35, v)).mul(float(1).sub(smoothstep(0.88, 1.0, v).mul(0.7))).mul(float(1).sub(smoothstep(0.9, 1.0, u)));
        const kante = smoothstep(schwelle, schwelle.add(0.03), w).mul(float(1).sub(smoothstep(schwelle.add(0.03), schwelle.add(0.09), w)));
        // glatt: helle Schneide am äußeren Rand (jung am hellsten), Körper etwas durchsichtiger: liest sich als Klingen-Schwung, nicht als Rauch
        const rand = smoothstep(0.8, 0.97, v).mul(float(1).sub(smoothstep(0.0, 0.7, u))).mul(U.glatt);
        const c = mix(mix(vec3(U.grund), vec3(U.farbe).mul(2.4), kante.mul(float(1).sub(u)).mul(smoothstep(0.55, 1.0, v))), vec3(U.farbe).mul(2.2), rand.mul(0.85));
        const weich = select(U.enden.greaterThan(0.0), smoothstep(0.0, U.enden, uv().x).mul(smoothstep(0.0, U.enden, float(1).sub(uv().x))), float(1));
        // tagDeck (große Bänder): am Tag dichter, sonst wird der dunkle Rauch vor hellem Boden grau (Rückmeldung 10.12.)
        const tagK = smoothstep(0.3, 1.0, UMGEBUNG).mul(U.tagDeck);
        const a = max(k.mul(mix(0.92, 0.7, U.glatt).add(tagK.mul(0.25))), rand.mul(k.add(0.3)).min(1)).mul(U.deck).mul(weich).mul(kr).min(1);
        // heiße Kante (nur große Sicheln): die Fresskante glüht jung etwas heißer in glutFarbe, leuchtet ohne zu decken
        const gl = vec3(U.glutFarbe).mul(U.glut.mul(0.3)).mul(kante).mul(pow(float(1).sub(u), 2.0)).mul(smoothstep(0.3, 0.8, v)).mul(U.deck);
        return vec4(c.mul(a).add(gl.mul(weich).mul(kr)), a);
      })();
    }
    return m;
  }
  // je Bild: Lage von Klingenfuß und Spitze (Welt), an = ob gerade geschlagen wird
  probe(t, fuss, spitze, an) {
    // Lücke (Schweif war aus, z. B. zwischen zwei Hieben): neues Stück, kein Band quer über die Pause;
    // ebenso nach einem Sprung der Klinge um mehr als 1,2 m in einem Bild (Schattenschritt: sonst Striche quer über den Weg)
    const l = this.proben[this.proben.length - 1];
    if (an && fuss) { this.aus = null; this.proben.push({ t, f: fuss.clone(), s: spitze.clone(), k: 1, bruch: !!l && (t - l.t > 0.07 || l.f.distanceToSquared(fuss) > 1.44) }); }
    else if (fuss && this.nach > 0) {
      if (this.aus == null && this.warAn) this.aus = t;
      const u = this.aus == null ? 1 : (t - this.aus) / this.nach;
      if (u < 1) this.proben.push({ t, f: fuss.clone(), s: spitze.clone(), k: 1 - u * u * (3 - 2 * u), bruch: !!l && l.f.distanceToSquared(fuss) > 1.44 });
    }
    this.warAn = !!an;
    this.proben = this.proben.filter(p => t - p.t < this.leben);
    this.U.zeit.value = t;
    const R = this.proben;
    if (R.length < 2) { this.mesh.visible = false; return; }
    // glätten: Catmull-Rom zwischen den Proben (4 Teilschritte), sonst wird der Bogen eckig
    const cr = (a, b, c, d, u) => { const u2 = u * u, u3 = u2 * u; return new T.Vector3(
      0.5 * (2 * b.x + (c.x - a.x) * u + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * u2 + (3 * b.x - a.x - 3 * c.x + d.x) * u3),
      0.5 * (2 * b.y + (c.y - a.y) * u + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * u2 + (3 * b.y - a.y - 3 * c.y + d.y) * u3),
      0.5 * (2 * b.z + (c.z - a.z) * u + (2 * a.z - 5 * b.z + 4 * c.z - d.z) * u2 + (3 * b.z - a.z - 3 * c.z + d.z) * u3)); };
    const P = [];
    for (let i = 0; i < R.length - 1; i++) {
      const b = R[i], c = R[i + 1];
      // Nachbarn nicht über eine Lücke hinweg (sonst biegt sich das Stück zur Pause hin); über der Lücke selbst nur der Punkt
      const a = i > 0 && !b.bruch ? R[i - 1] : b, d = i + 2 < R.length && !R[i + 2].bruch ? R[i + 2] : c;
      if (c.bruch) { P.push({ t: b.t, f: b.f, s: b.s, k: b.k }); continue; }
      for (let k = 0; k < 4; k++) { const u = k / 4; P.push({ t: b.t + (c.t - b.t) * u, f: cr(a.f, b.f, c.f, d.f, u), s: cr(a.s, b.s, c.s, d.s, u), k: (b.k ?? 1) + ((c.k ?? 1) - (b.k ?? 1)) * u, bruch: k === 0 && b.bruch }); }
    }
    P.push(R[R.length - 1]);
    const n = P.length;
    const pos = [], alt = [], uvs = [], idx = [], kraft = [];
    // uv.x je Stück 0…1 (weiche Enden an jedem Stück, nicht nur am ganzen Band)
    const ux = new Array(n); for (let i0 = 0; i0 < n;) { let i1 = i0 + 1; while (i1 < n && !P[i1].bruch) i1++; for (let i = i0; i < i1; i++) ux[i] = i1 - i0 > 1 ? (i - i0) / (i1 - i0 - 1) : 0; i0 = i1; }
    for (let i = 0; i < n; i++) {
      const p = P[i], a = (t - p.t) / this.leben;
      pos.push(p.f.x, p.f.y, p.f.z, p.s.x, p.s.y, p.s.z); alt.push(a, a); uvs.push(ux[i], 0, ux[i], 1); kraft.push(p.k ?? 1, p.k ?? 1);
      if (i < n - 1 && !P[i + 1].bruch) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = this.mesh.geometry;
    puffer(g, 'position', pos, 3, 1800); puffer(g, 'alter', alt, 1, 600); puffer(g, 'kraft', kraft, 1, 600); puffer(g, 'uv', uvs, 2, 1200); puffer(g, 'index', idx, 1, 1800);
    g.setDrawRange(0, idx.length);
    this.mesh.visible = true;
  }
  leeren() { this.proben = []; this.mesh.visible = false; }
}

// ---------- Bildrand: dunkler Karmesin-Puls (Schwarzes Feuer) ----------
export function randPuls(kam) {
  const U = { st: uniform(0), farbe: uniform(new T.Color('#3a0208')) };
  const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.depthTest = false;
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2); const r = length(p.mul(vec2(1.0, 1.25)));
    const a = smoothstep(0.35, 1.25, r).mul(U.st).mul(0.85).add(U.st.mul(0.12));
    return vec4(vec3(U.farbe).mul(a), a);
  })();
  const me = new T.Mesh(new T.PlaneGeometry(2, 2), m); me.renderOrder = 999; me.frustumCulled = false;
  me.position.z = -0.2; me.scale.set(0.5, 0.5, 1);
  kam.add(me);
  return U;
}
