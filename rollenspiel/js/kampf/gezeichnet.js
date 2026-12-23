// Gezeichnete Zauber-Effekte im Leucht-Stil: harte Farbstufen (dunkler Rand → Farbe → heller Kern), versetzter dunkler
// Außenrand, ausgefranste Ränder, Form auf Zweiern (12 Bilder/s), Bewegung flüssig. Farben der Nachtgotik:
// Feuer = Karmesin → Glutorange → Gold → weißer Kern, Irrlicht = Schwarzgrün → Teal → Weiß, Schlund = Schwarz mit Karmesin.
// TSL-Knotenmaterialien (WebGPU, Rückfall WebGL 2). Gleiche Teile laufen als InstancedMesh mit Werten je Instanz.
import * as T from 'drei';

const { Fn, uv, float, vec2, vec3, vec4, uniform, attribute, abs, pow, smoothstep, clamp, mix, max, sin, cos, sqrt, atan, length, fwidth, mx_noise_float } = T.TSL;

// Farbwelten: [Schatten, Rand, Körper, Mitte, Kern]
const PAL = {
  feuer: ['#0e4a46', '#9e1c26', '#e0662a', '#ffa53a', '#fff3d0'],   // Rand in der Gegenfarbe (Teal), wie im Stilblatt
  irr: ['#02130e', '#0d5a4a', '#25b096', '#98f2da', '#f4fffb'],
  rauch: ['#1b1917', '#3b3733', '#5f5a54', '#837d75', '#a49e95'],
  schlund: ['#000000', '#2b0306', '#9e1c26', '#e0662a', '#ffcf8a'],
};
const ARTEN = ['feuer', 'irr', 'rauch', 'schlund'];
const lin = hex => { const c = new T.Color(hex); return vec3(c.r, c.g, c.b); };

// Farbe k (0..4) der Farbwelt art (0..3, als Zahl je Instanz)
function palette(art, k) {
  let c = lin(PAL[ARTEN[0]][k]);
  for (let i = 1; i < ARTEN.length; i++) c = mix(c, lin(PAL[ARTEN[i]][k]), clamp(float(1).sub(abs(art.sub(i))), 0, 1));
  return c;
}
// Harte Stufen aus einem Feld G (> 0 innen), Go = dasselbe Feld leicht versetzt (dunkler Außenrand)
function stufen(G, Go, art, s = [0.05, 0.2, 0.46, 0.76]) {
  const aa = fwidth(G).mul(0.85).add(1e-4), aao = fwidth(Go).mul(0.85).add(1e-4);
  const st = (x, g, a) => smoothstep(float(x).sub(a), float(x).add(a), g);
  const b1 = st(s[0], G, aa), b2 = st(s[1], G, aa), b3 = st(s[2], G, aa), b4 = st(s[3], G, aa);
  const rim = st(s[0], Go, aao).mul(float(1).sub(b1));
  const c = mix(mix(mix(mix(palette(art, 0), palette(art, 1), b1), palette(art, 2), b2), palette(art, 3), b3), palette(art, 4), b4);
  return { c, a: max(b1, rim.mul(0.55)) };
}

// Gemeinsame Zeit, auf Zweiern gezeichnet
const ZEIT = uniform(0);

// ---------- Flamme (Fuß unten, dreht sich nur um die Hochachse) ----------
function flammenMaterial() {
  const iA = attribute('iA', 'vec4');   // saat, kraft, deckung, art
  const saat = iA.x, kraft = iA.y, deck = iA.z, art = iA.w;
  const ZUNGEN = [[-0.42, -0.10, 1.05, 0.10, 0.72, 0.55], [0.05, 0.02, 0.83, 0.55, 1.0, 0.7], [0.45, 0.12, 1.21, 0.85, 0.8, 0.52], [-0.12, -0.04, 0.97, 0.3, 0.62, 0.45]];
  const tropfen = (dx, dy, r, hoch) => {
    const hd = clamp(dy.div(hoch), -0.5, 1.2);
    const wd = r.mul(sqrt(smoothstep(-0.13, 0.26, hd))).mul(pow(clamp(float(1).sub(hd), 0, 1), 0.95)).add(1e-5);
    return pow(clamp(float(1).sub(abs(dx).div(wd)), 0, 1), 0.75).mul(smoothstep(-0.13, -0.08, hd));
  };
  const feld = p => {
    const t = ZEIT.add(saat.mul(3.1));
    const H = clamp(kraft.mul(0.72), 0.2, 0.84), y = p.y, hg = clamp(y.div(H), 0, 1.5), B = float(0.2);
    const welle = sin(y.mul(6.5).add(t.mul(2.0)).add(saat)).mul(0.6).add(sin(y.mul(11.0).sub(t.mul(3.1)).add(saat.mul(1.7))).mul(0.4)).mul(0.045).mul(pow(hg, 1.3));
    const x = p.x.sub(welle).sub(mx_noise_float(vec3(p.x.mul(7.0), y.mul(4.0).sub(t.mul(2.6)), saat.add(t.mul(0.4)))).mul(0.018).mul(hg.add(0.2)));
    let F = tropfen(x, y, B, H.mul(0.5)).mul(float(1.12).sub(hg.mul(0.9)));
    ZUNGEN.forEach(([ox, ne, takt, ph, hk, bk], k) => {
      const phi = t.mul(takt).add(ph).add(saat.mul(0.13 * (k + 1))).fract();
      const Hk = H.mul(hk).mul(phi.mul(0.45).add(0.55)), hz = clamp(y.div(Hk), 0, 1.5);
      const xz = x.sub(B.mul(ox)).sub(float(ne).mul(hz).mul(hz).mul(0.35)).sub(sin(hz.mul(4.2).sub(t.mul(2.4 + k * 0.37)).add(ph * 6.3)).mul(0.035).mul(hz));
      F = max(F, tropfen(xz, y, B.mul(bk), Hk).mul(float(0.72).sub(hz.mul(0.62))));
      const leben = float(1).sub(phi), r = B.mul(bk).mul(0.34).mul(pow(leben, 0.9));
      const yd = H.mul(hk).mul(0.82).add(phi.mul(H).mul(0.2)), xd = B.mul(ox).add(ne * 0.3).add(sin(phi.mul(5.0).add(ph * 4.0)).mul(0.03));
      F = max(F, tropfen(x.sub(xd), y.sub(yd), r, r.mul(2.8)).mul(leben.mul(0.55).add(0.12)).mul(smoothstep(0.3, 0.45, leben)));
    });
    const n = mx_noise_float(vec3(x.mul(9.0), y.mul(5.0).sub(t.mul(3.0)), saat.mul(2.0).add(t.mul(0.25)))).mul(0.5).add(0.5);
    const G = F.sub(n.mul(hg.mul(0.18).add(0.04)));
    return G.mul(float(1).sub(smoothstep(0.84, 0.95, y))).mul(float(1).sub(smoothstep(0.24, 0.29, abs(p.x)))).mul(smoothstep(0.0, 0.03, y)).mul(kraft.mul(0.2).add(0.8));
  };
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false });
  m.colorNode = Fn(() => {
    const q = uv(), p = vec2(q.x.sub(0.5).mul(0.6), q.y);
    const s = stufen(feld(p), feld(p.sub(vec2(0.009, -0.012))), art);
    return vec4(s.c, s.a.mul(deck));
  })();
  m.toneMapped = false;
  return m;
}

// ---------- Scheibe (Kugel aus dem Blick gesehen): Feuerkern, Irrlicht, Rauchballen mit Licht oben links ----------
function scheibenMaterial() {
  const iA = attribute('iA', 'vec4');   // saat, deckung, art, hitze (0 = nur Rand, 1 = heißer Kern)
  const saat = iA.x, deck = iA.y, art = iA.z, hitze = iA.w;
  const feld = q => {
    const p = q.mul(2).sub(1), r = length(p), w = atan(p.y, p.x);
    const t = ZEIT.add(saat.mul(5.0));
    const rand = mx_noise_float(vec3(cos(w).mul(2.2).add(saat), sin(w).mul(2.2), t.mul(1.6))).mul(0.16)
      .add(mx_noise_float(vec3(p.x.mul(5.0), p.y.mul(5.0), t.mul(2.3).add(saat))).mul(0.06));
    const rauch = clamp(float(1).sub(abs(art.sub(2))), 0, 1);
    const licht = p.x.mul(-0.28).add(p.y.mul(0.32)).mul(rauch);       // Rauch: oben links heller
    const G = float(0.92).sub(r).add(rand).mul(mix(float(0.95), float(1.25), hitze)).add(licht);
    return G.mul(float(1).sub(smoothstep(0.86, 0.98, r)));
  };
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false });
  m.colorNode = Fn(() => {
    const q = uv();
    const s = stufen(feld(q), feld(q.sub(vec2(0.018, -0.024))), art);
    return vec4(s.c, s.a.mul(deck));
  })();
  m.toneMapped = false;
  return m;
}

// ---------- Bodenring: Band mit Zungen nach außen ----------
function ringMaterial() {
  const iA = attribute('iA', 'vec4');   // saat, deckung, dicke (Anteil des Radius), art
  const saat = iA.x, deck = iA.y, dicke = iA.z, art = iA.w;
  const feld = q => {
    const p = q.mul(2).sub(1), r = length(p), w = atan(p.y, p.x);
    const t = ZEIT.add(saat.mul(4.0));
    const zunge = mx_noise_float(vec3(cos(w).mul(4.0).add(saat), sin(w).mul(4.0), t.mul(1.8))).mul(0.5).add(0.5);
    const d = r.sub(0.78);
    // nach außen ausfransen (Zungen), nach innen glatt
    const breit = dicke.mul(mix(float(1), zunge.mul(2.2).add(0.4), smoothstep(-0.01, 0.02, d)));
    const G = float(1).sub(abs(d).div(breit.add(1e-3))).mul(0.95).add(zunge.mul(0.08));
    return G.mul(float(1).sub(smoothstep(0.93, 0.99, r)));
  };
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.colorNode = Fn(() => {
    const q = uv();
    const s = stufen(feld(q), feld(q.sub(vec2(0.006, -0.008))), art);
    return vec4(s.c, s.a.mul(deck));
  })();
  m.toneMapped = false;
  return m;
}

// ---------- Blitz-Band (Irrlicht-Kette): quer gestuft, Kern weiß ----------
function bandMaterial() {
  const deck = attribute('deck', 'float');
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false });
  m.colorNode = Fn(() => {
    const q = uv();
    const n = mx_noise_float(vec3(q.x.mul(14.0), ZEIT.mul(3.0), 0.5)).mul(0.12);
    const G = float(1).sub(abs(q.y.sub(0.5)).mul(2)).add(n);
    const s = stufen(G, G.sub(0.08), float(1), [0.06, 0.24, 0.5, 0.74]);
    return vec4(s.c, s.a.mul(deck));
  })();
  m.toneMapped = false;
  return m;
}

// ---------- Schlund: schwarze Kugel mit Karmesin-Korona, grüner Riss wie ein Auge ----------
function schlundMaterial(U) {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false });
  const feld = q => {
    const p = q.mul(2).sub(1), r = length(p), w = atan(p.y, p.x);
    const t = ZEIT;
    const kern = float(0.42).mul(U.groesse);
    const z = mx_noise_float(vec3(cos(w).mul(3.0), sin(w).mul(3.0), t.mul(1.3))).mul(0.5).add(0.5);
    const z2 = mx_noise_float(vec3(cos(w).mul(7.0), sin(w).mul(7.0), t.mul(2.1).add(4.0))).mul(0.5).add(0.5);
    const spitze = kern.add(float(0.1).add(z.mul(0.34)).add(z2.mul(0.12)).mul(U.korona));
    // Korona: von der Kugelkante nach außen gestuft, heiß an der Kante
    const G = spitze.sub(r).div(spitze.sub(kern).add(1e-3)).mul(smoothstep(kern.sub(0.01), kern.add(0.01), r));
    return { G: G.mul(float(1).sub(smoothstep(0.9, 0.99, r))), r, kern, p };
  };
  m.colorNode = Fn(() => {
    const q = uv();
    const a = feld(q), b = feld(q.sub(vec2(0.01, -0.013)));
    const s = stufen(a.G, b.G, float(3), [0.04, 0.22, 0.55, 0.85]);
    // Kugel: schwarz; Riss: grüne Lidform, öffnet sich mit U.offen
    const innen = float(1).sub(smoothstep(a.kern.sub(0.012), a.kern, a.r));
    const ry = a.p.y.div(a.kern.mul(0.92)), breite = a.kern.mul(0.2).mul(U.offen).mul(clamp(float(1).sub(ry.mul(ry)), 0, 1));
    const riss = float(1).sub(abs(a.p.x).div(breite.add(1e-4))).mul(innen);
    const rs = stufen(riss, riss.sub(0.05), float(1), [0.02, 0.2, 0.5, 0.8]);
    const c = mix(mix(s.c, vec3(0.0, 0.0, 0.0), innen), rs.c, rs.a.mul(innen));
    return vec4(c, max(s.a, innen).mul(U.deck));
  })();
  m.toneMapped = false;
  return m;
}
function reifMaterial(U, farbe, luecken) {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false });
  const c = lin(farbe);
  m.colorNode = Fn(() => {
    const q = uv();
    const strich = q.x.mul(luecken).fract();
    const a = smoothstep(0.08, 0.12, strich).mul(float(1).sub(smoothstep(0.62, 0.66, strich)));
    return vec4(c, a.mul(U.deck));
  })();
  m.toneMapped = false;
  return m;
}

// ---------- Sammlung gleicher Teile ----------
class Schar {
  constructor(szene, material, geo, max, billboard) {
    this.max = max;
    this.billboard = billboard;   // 'y' (nur Hochachse), 'voll' (zur Kamera) oder 'boden'
    this.daten = new Float32Array(max * 4);
    this.attr = new T.InstancedBufferAttribute(this.daten, 4);
    this.attr.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('iA', this.attr);
    this.netz = new T.InstancedMesh(geo, material, max);
    this.netz.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.netz.count = 0;
    this.netz.frustumCulled = false;
    this.netz.renderOrder = 30;
    szene.add(this.netz);
    this.liste = [];
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._s = new T.Vector3(); this._y = new T.Vector3(0, 1, 0);
  }
  neu(e) { if (this.liste.length >= this.max) this.liste.shift(); this.liste.push(e); return e; }
  // warte: erst nach so vielen Sekunden sichtbar (für Flammen, die einer Welle folgen)
  bild(dt, kamera) {
    for (const e of this.liste) {
      if (e.warte > 0) { e.warte -= dt; continue; }
      e.t += dt; e.u = Math.min(1, e.t / e.dauer); e.schritt(e, dt);
    }
    this.liste = this.liste.filter(e => (e.u ?? 0) < 1 && !e.weg);
    const zeigen = this.liste.filter(e => !(e.warte > 0));
    const n = zeigen.length;
    this.netz.count = n;
    for (let i = 0; i < n; i++) {
      const e = zeigen[i];
      if (this.billboard === 'y') this._q.setFromAxisAngle(this._y, Math.atan2(kamera.position.x - e.p.x, kamera.position.z - e.p.z));
      else if (this.billboard === 'voll') this._q.copy(kamera.quaternion);
      else this._q.identity();
      this._m.compose(e.p, this._q, this._s.set(e.sx, e.sy, e.sz ?? e.sx));
      this.netz.setMatrixAt(i, this._m);
      this.daten.set(e.werte, i * 4);
      // Scheiben dicht vor der Kamera blenden aus, damit Rauch oder ein Feuerkern nie das ganze Bild zudeckt
      if (this.billboard === 'voll') {
        const nah = (kamera.position.distanceTo(e.p) - e.sx * 0.5 - 0.4) / 1.6;
        this.daten[i * 4 + 1] *= Math.max(0, Math.min(1, nah));
      }
    }
    this.netz.instanceMatrix.needsUpdate = true;
    this.attr.needsUpdate = true;
  }
}

const ART = { feuer: 0, irr: 1, rauch: 2, schlund: 3 };
const kurve = (u, ein, aus) => Math.min(1, u / Math.max(1e-3, ein)) * Math.min(1, (1 - u) / Math.max(1e-3, aus));

export class Gezeichnet {
  constructor(szene, kamera) {
    this.szene = szene; this.kamera = kamera;
    const flGeo = new T.PlaneGeometry(1, 1); flGeo.translate(0, 0.5, 0);
    this.flammen = new Schar(szene, flammenMaterial(), flGeo, 220, 'y');
    this.scheiben = new Schar(szene, scheibenMaterial(), new T.PlaneGeometry(1, 1), 320, 'voll');
    const rGeo = new T.PlaneGeometry(2, 2); rGeo.rotateX(-Math.PI / 2);
    this.ringe = new Schar(szene, ringMaterial(), rGeo, 40, 'boden');
    this.band = bandMaterial();
    this.baender = [];
    this.uhr = 0;
    this.saat = 1;
  }
  _saat() { this.saat = (this.saat * 16807) % 2147483647; return (this.saat % 1000) / 1000; }

  // Flamme: steigt und wächst, verlischt am Ende. hoehe in m (Breite = 0,6 × Höhe).
  flamme(p, { hoehe = 1.2, dauer = 0.9, art = 'feuer', steigen = 0, ein = 0.18, aus = 0.35, folgen = null, warte = 0 } = {}) {
    const saat = this._saat() * 50;
    return this.flammen.neu({ p: p.clone(), t: 0, u: 0, warte, dauer, sx: hoehe * 0.6, sy: hoehe, werte: [saat, 0, 1, ART[art]], schritt: (e, dt) => {
      if (folgen) e.p.copy(folgen());
      e.p.y += steigen * dt;
      const k = kurve(e.u, ein, aus);
      e.werte[1] = 0.35 + 0.65 * k; e.werte[2] = Math.min(1, (1 - e.u) / 0.25);
      e.sx = hoehe * 0.6 * (0.6 + 0.4 * k); e.sy = hoehe * (0.6 + 0.4 * k);
    } });
  }

  // Scheibe: Feuerkern, Irrlicht-Kugel oder Rauchballen. v = Flugbahn (m/s) mit Bremsen, wachsen (Faktor bis zum Ende)
  // dauer Infinity: bleibt, bis man e.weg setzt; e.gr ändert die Größe von außen
  scheibe(p, { groesse = 0.5, dauer = 0.4, art = 'feuer', v = null, bremsen = 3, auftrieb = 0, wachsen = 1, hitze = 1, folgen = null, warte = 0 } = {}) {
    const saat = this._saat() * 50;
    const vv = v ? v.clone() : null;
    return this.scheiben.neu({ p: p.clone(), t: 0, u: 0, warte, dauer, gr: groesse, sx: groesse, sy: groesse, werte: [saat, 1, ART[art], hitze], schritt: (e, dt) => {
      if (folgen) e.p.copy(folgen());
      if (vv) { vv.multiplyScalar(Math.max(0, 1 - bremsen * dt)); vv.y += auftrieb * dt; e.p.addScaledVector(vv, dt); }
      const g = e.gr * (1 + (wachsen - 1) * Math.pow(e.u, 0.6));
      e.sx = e.sy = g;
      e.werte[1] = Math.min(1, (1 - e.u) / 0.3);
    } });
  }
  // Rauchballen: Haufen grauer, gezeichneter Kugeln, die bremsen und aufsteigen
  rauch(p, { n = 6, groesse = 0.7, tempo = 2, dauer = 1.3 } = {}) {
    for (let i = 0; i < n; i++) {
      const w = Math.random() * Math.PI * 2;
      const v = new T.Vector3(Math.cos(w), 0.4 + Math.random() * 0.6, Math.sin(w)).multiplyScalar(tempo * (0.5 + Math.random() * 0.7));
      this.scheibe(p.clone().add(new T.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.3, (Math.random() - 0.5) * 0.4)),
        { groesse: groesse * (0.6 + Math.random() * 0.6), dauer: dauer * (0.7 + Math.random() * 0.5), art: 'rauch', v, bremsen: 2.6, auftrieb: 1.2, wachsen: 1.8, hitze: 0 });
    }
  }

  // Bodenring, der von bis auf bis wächst (Radius in m)
  ring(p, { von = 0.3, bis = 3, dauer = 0.5, art = 'feuer', dicke = 0.14, folgen = null, warte = 0 } = {}) {
    const saat = this._saat() * 50;
    return this.ringe.neu({ p: p.clone().setY(p.y + 0.04), t: 0, u: 0, warte, dauer, sx: von, sy: 1, sz: von, werte: [saat, 1, dicke, ART[art]], schritt: (e, dt) => {
      if (folgen) e.p.copy(folgen()).setY(e.p.y);
      const r = von + (bis - von) * (1 - Math.pow(1 - e.u, 2.4));
      e.sx = e.sz = r / 0.78;          // Band liegt bei 78 % der Fläche
      e.werte[1] = Math.min(1, (1 - e.u) / 0.45);
      e.werte[2] = dicke * (1 - 0.4 * e.u);
    } });
  }

  // Blitz-Band durch Punkte (Zacken neu auf Zweiern), breite in m
  blitz(punkte, { dauer = 0.32, breite = 0.22, zacken = 0.35 } = {}) {
    const segs = [];
    for (let i = 0; i < punkte.length - 1; i++) {
      const a = punkte[i], b = punkte[i + 1], n = Math.max(3, Math.round(a.distanceTo(b) / 0.55));
      for (let k = (i ? 1 : 0); k <= n; k++) segs.push({ basis: a.clone().lerp(b, k / n), ende: k === 0 || k === n });
    }
    const N = segs.length;
    const pos = new Float32Array(N * 2 * 3), uvs = new Float32Array(N * 2 * 2), deck = new Float32Array(N * 2);
    const idx = [];
    for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let i = 0; i < N; i++) { uvs[i * 4] = uvs[i * 4 + 2] = i / (N - 1); uvs[i * 4 + 1] = 0; uvs[i * 4 + 3] = 1; }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    geo.setAttribute('deck', new T.BufferAttribute(deck, 1));
    geo.setIndex(idx);
    const netz = new T.Mesh(geo, this.band); netz.frustumCulled = false; netz.renderOrder = 31;
    this.szene.add(netz);
    const b = { netz, segs, t: 0, dauer, breite, zacken, schlag: -1, versatz: segs.map(() => new T.Vector3()) };
    this.baender.push(b);
    return b;
  }
  _band(b, dt) {
    b.t += dt;
    const u = Math.min(1, b.t / b.dauer);
    const schlag = Math.floor(b.t * 12);
    if (schlag !== b.schlag) {      // neue Zacken auf Zweiern
      b.schlag = schlag;
      b.segs.forEach((s, i) => b.versatz[i].set(...[0, 0, 0].map(() => s.ende ? 0 : (Math.random() - 0.5) * 2 * b.zacken)));
    }
    const pos = b.netz.geometry.attributes.position.array, deck = b.netz.geometry.attributes.deck.array;
    const kam = this.kamera.position, N = b.segs.length;
    const d = new T.Vector3(), s = new T.Vector3(), zu = new T.Vector3();
    const p = i => b.segs[i].basis.clone().add(b.versatz[i]);
    for (let i = 0; i < N; i++) {
      const a = p(Math.max(0, i - 1)), c = p(Math.min(N - 1, i + 1)), m = p(i);
      d.subVectors(c, a).normalize(); zu.subVectors(kam, m).normalize();
      s.crossVectors(d, zu).normalize();
      const w = b.breite * (1 - 0.5 * u) * (0.7 + 0.3 * Math.sin(i * 1.7 + schlag));
      pos.set([m.x - s.x * w, m.y - s.y * w, m.z - s.z * w, m.x + s.x * w, m.y + s.y * w, m.z + s.z * w], i * 6);
      const f = Math.min(1, (1 - u) / 0.5) * (u < 0.15 ? 1 : (Math.floor(b.t * 24) % 3 ? 1 : 0.55));   // kurzes Flackern
      deck[i * 2] = deck[i * 2 + 1] = f;
    }
    b.netz.geometry.attributes.position.needsUpdate = true;
    b.netz.geometry.attributes.deck.needsUpdate = true;
    if (u >= 1) { this.szene.remove(b.netz); b.netz.geometry.dispose(); b.weg = true; }
  }

  // Schlund (Ulti): Kugel mit Korona und zwei schrägen Reifen. Rückgabe zum Steuern (groesse, korona, offen, deck).
  schlund(p) {
    const U = { groesse: uniform(0), korona: uniform(0), offen: uniform(0), deck: uniform(1) };
    const g = new T.Group(); g.position.copy(p);
    const flaeche = new T.Mesh(new T.PlaneGeometry(1, 1), schlundMaterial(U)); flaeche.renderOrder = 32; flaeche.frustumCulled = false;
    const reifA = new T.Mesh(new T.TorusGeometry(1, 0.035, 6, 96), reifMaterial(U, '#2fb39a', 36));
    const reifB = new T.Mesh(new T.TorusGeometry(1.25, 0.03, 6, 96), reifMaterial(U, '#9e1c26', 7));
    reifA.rotation.set(1.1, 0.3, 0); reifB.rotation.set(-0.9, -0.5, 0.4);
    reifA.renderOrder = reifB.renderOrder = 33;
    g.add(flaeche, reifA, reifB);
    this.szene.add(g);
    const S = { g, U, flaeche, reifA, reifB, r: 1, weg: () => { this.szene.remove(g); g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); S.ist = false; }, ist: true };
    this.schlunde = (this.schlunde || []).concat(S);
    return S;
  }

  bild(dt) {
    this.uhr += dt;
    ZEIT.value = Math.floor(this.uhr * 12) / 12;
    const k = this.kamera;
    this.flammen.bild(dt, k); this.scheiben.bild(dt, k); this.ringe.bild(dt, k);
    for (const b of this.baender) this._band(b, dt);
    this.baender = this.baender.filter(b => !b.weg);
    for (const S of this.schlunde || []) {
      if (!S.ist) continue;
      S.flaeche.quaternion.copy(k.quaternion);
      const s = S.r * 2 * (0.4 + S.U.groesse.value * 0.6 + S.U.korona.value * 0.9);
      S.flaeche.scale.setScalar(s);
      const rs = S.r * (0.6 + S.U.groesse.value * 0.7);
      S.reifA.scale.setScalar(rs * 1.05); S.reifB.scale.setScalar(rs * 1.1);
      S.reifA.rotation.z += dt * 1.4; S.reifB.rotation.z -= dt * 0.9;
    }
    this.schlunde = (this.schlunde || []).filter(S => S.ist);
  }
}
