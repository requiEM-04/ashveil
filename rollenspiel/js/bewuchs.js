// Dichter Bodenbewuchs der Elbfurt: Gras, Farn, Kraut, Brennnesseln, Brombeeren, Laub, Steine und Zweige rund um die Kamera.
// Wo was wächst, steht in inselN_bewuchs.webp (0,5 m; R Gras, G Waldboden, B Steine/Kraut, daneben R Stroh, G kurzes Gras; Werkzeug bewuchs_karte.py rechnet Wege,
// Hänge, Wasser und die echte Lage aller Bauten ein). Die Karte wird in Felder geteilt; je Feld liegen die Plätze fest (Zufall aus dem
// Ort, für alle Mitspieler gleich), gezeichnet werden nur Felder im Umkreis und im Sichtfeld.
// Jede Pflanze hat einen Rang 0 … 1: Mit dem Abstand sinkt die Dichte, und Pflanzen mit hohem Rang schrumpfen weich in den Boden
// (Shader), darum springt beim Laufen nichts auf. Je Art zwei Netze (nah, fern), ein Zeichenaufruf je Netz.
// Kein Schattenwurf (nur Empfang), keine Kollision. Wind und Ausweichen vor dem Helden rechnet der Eckpunkt-Shader.
import * as T from 'drei';
import { SICHT } from './sicht.js?v=n0.132';
import { RUHE } from './ruhe.js?v=n0.132';
import * as HIMMEL from './himmel.js?v=n0.132';
import { REGIONEN, regionVon, datei } from './regionen.js?v=n0.132';
import { bildHolen } from './handy_bilder.js?v=n0.132';

const ORDNER = new URL('../../modelle/elbfurt/', import.meta.url).href;
const FELD = 4;                                   // Kantenlänge eines Feldes in m
// Umkreis in m, Grenze nah/fern, Mengen-Faktor, gross: auf „leicht“ weniger, dafür größere Büschel (deckt gleich viel Boden), ohne: Arten weglassen (je Art ein Zeichenaufruf)
const STUFEN = { leicht: { R: 25, nah: 0, menge: 0.62, gross: 1.4, ohne: ['laub_b', 'farn_b', 'zweige', 'kraut'] }, mittel: { R: 32, nah: 9, menge: 1, gross: 1.1 }, hoch: { R: 46, nah: 15, menge: 1.3, gross: 1.05 } };
const klemm = x => Math.max(0, Math.min(1, x)), stufig = (a, b, x) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// je Art: d Plätze je m², gr Größe von … bis, wo(g, w, s, n1, n2, h, k) Anteil 0 … 1 (g Gras, w Waldboden, s Steine, n weiches Rauschen −1 … 1, h Stroh, k kurzes Gras)
const ARTEN = {
  gras_a:    { d: 12, gr: [0.75, 1.35], wo: (g, w, s, a) => g * 1.25 * (0.85 + 0.3 * a) },
  gras_b:    { d: 3.6, gr: [0.75, 1.25], wo: (g, w, s, a, b) => stufig(0.3, 0.8, g) * stufig(-0.25, 0.7, b) },
  gras_k:    { d: 8.5, gr: [0.7, 1.4], wo: (g, w, s, a, b, h, k) => k * (1 - 0.6 * g) },
  stroh:     { d: 1.6, gr: [0.7, 1.3], lose: true, wo: (g, w, s, a, b, h) => h },
  laub_a:    { d: 1.15, gr: [0.8, 1.3], lose: true, wo: (g, w, s, a) => w * (0.75 + 0.4 * a) + s * 0.08 },
  laub_b:    { d: 0.85, gr: [0.8, 1.3], lose: true, wo: (g, w, s, a) => w * (0.75 - 0.4 * a) + s * 0.05 + g * 0.08 },
  farn_a:    { d: 0.62, gr: [0.7, 1.4], wo: (g, w, s, a, b) => stufig(0.2, 0.6, w) * stufig(-0.5, 0.35, a) },
  farn_b:    { d: 0.42, gr: [0.7, 1.3], wo: (g, w, s, a, b) => stufig(0.2, 0.65, w) * stufig(-0.2, 0.6, -a) + stufig(0.4, 0.9, g) * 0.06 },
  kraut:     { d: 0.8, gr: [0.7, 1.5], wo: (g, w, s, a, b) => stufig(0.12, 0.5, g) * 0.45 * stufig(-0.4, 0.8, -b) + stufig(0.3, 0.7, s) * 0.3 },
  nessel:    { d: 0.7, gr: [0.75, 1.3], wo: (g, w, s, a, b) => stufig(0.35, 0.75, s) * stufig(0.12, 0.45, g) * stufig(-0.5, 0.4, b) },
  brombeere: { d: 0.12, gr: [0.7, 1.25], wo: (g, w, s, a, b) => stufig(0.25, 0.7, w) * stufig(0, 0.8, b) + stufig(0.4, 0.8, s) * stufig(0.1, 0.4, g) * 0.6 },
  steine:    { d: 0.55, gr: [0.6, 1.7], lose: true, wo: (g, w, s) => stufig(0.12, 0.8, s) },
  zweige:    { d: 0.4, gr: [0.7, 1.4], lose: true, wo: (g, w, s) => w * 0.8 + s * 0.08 },
};
// Färbung je Insel: zwei Töne (Faktoren auf die Atlas-Farbe), dazwischen mischt weiches Rauschen; trocken: Zuschlag für hohes dürres Gras

// kleiner Zufall aus ganzen Zahlen (gleich auf jedem Gerät) und weiches Rauschen auf einem 1er-Gitter
const wuerfel = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function weich(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return ((wuerfel(i, j, s) * (1 - u) + wuerfel(i + 1, j, s) * u) * (1 - v) + (wuerfel(i, j + 1, s) * (1 - u) + wuerfel(i + 1, j + 1, s) * u) * v) * 2 - 1;
}

export class Bewuchs {
  // hoehe(x, z): Boden; maske: { x0, z0, raster } der Insel (die Bewuchs-Karte hat dieselbe Lage)
  constructor(gruppe, { insel, hoehe, maske, stufe = 'mittel', farben = null, kahl = null }) {
    Object.assign(this, { insel: String(insel), hoehe, maske, stufe, kahl });   // kahl: [[x, z, r]] hier wächst nichts
    this.S = STUFEN[stufe] || STUFEN.mittel;
    this.gruppe = new T.Group(); this.gruppe.name = 'bewuchs'; this.gruppe.userData.bewuchs = this; gruppe.add(this.gruppe);
    this.felder = new Map(); this.netze = {};
    this.letzt = new T.Vector3(1e9, 0, 0); this.stand = -1;
    const { uniform } = T.TSL;
    this.U = { zeit: uniform(0), held: uniform(new T.Vector3(1e6, 0, 0)), wind: uniform(1), R: uniform(this.S.R), voll: uniform(Math.max(4, this.S.R * 0.22)), a: uniform(new T.Vector3(1, 1, 1)), b: uniform(new T.Vector3(1, 1, 1)), lose: uniform(new T.Vector3(1, 1, 1)) };
    const F = farben || regionVon(this.insel).gras[this.insel] || REGIONEN[0].gras[1]; this.U.a.value.set(...F.a).multiplyScalar(0.7); this.U.b.value.set(...F.b).multiplyScalar(0.7); if (F.lose) this.U.lose.value.set(...F.lose); this.duenn = F.dichte ?? 1;   // im Winter steht weniger
  }

  async laden(loader) {
    const [gltf, bild, karte] = await Promise.all([
      loader.loadAsync(ORDNER + 'bewuchs.glb'),
      globalThis.HANDY?.an ? bildHolen(ORDNER + 'bewuchs.webp') : fetch(ORDNER + 'bewuchs.webp').then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })),
      fetch(datei(this.insel, 'insel' + this.insel + '_bewuchs.webp')).then(r => { if (!r.ok) throw new Error('Bewuchs-Karte ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })),
    ]);
    const c = new OffscreenCanvas(karte.width, karte.height), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(karte, 0, 0); this.K = x.getImageData(0, 0, karte.width, karte.height); karte.close?.();
    const t = new T.Texture(bild); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = this.stufe === 'leicht' ? 1 : 4; t.name = 'bewuchs'; t.needsUpdate = true;
    const gruen = this.material(t, false), lose = this.material(t, true);
    for (const [name, A] of Object.entries(ARTEN)) {
      if (this.S.ohne?.includes(name)) continue;
      const nah = gltf.scene.getObjectByName(name), fern = gltf.scene.getObjectByName(name + '_fern'), mat = A.lose ? lose : gruen;
      if (!nah) continue;
      const flaeche = r => Math.PI * r * r, M = A.d * this.S.menge, R = this.reichweite(A);
      const nahAb = fern ? this.S.nah : 1e9, o = { A, nahAb, R, listen: [] };
      if (nahAb > 0) o.nah = this.netz(nah.geometry, mat, Math.ceil(flaeche(Math.min(nahAb + FELD, R)) * M * 0.8) + 40, name);
      if (fern && nahAb < R) o.fern = this.netz(fern.geometry, mat, Math.ceil(flaeche(R) * M * 0.42) + 60, name + '_fern');
      this.netze[name] = o;
    }
    this.bereit = true;
    return this;
  }
  reichweite(A) { return A.lose ? this.S.R * 0.62 : this.S.R; }   // Laub, Steine und Zweige nur nah, dahinter reicht die Bodentextur

  netz(geo, mat, n, name) {
    const g = new T.InstancedBufferGeometry();
    g.index = geo.index; for (const k of ['position', 'normal', 'uv', 'color']) g.setAttribute(k, geo.attributes[k]);
    const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    a.setUsage(T.DynamicDrawUsage); b.setUsage(T.DynamicDrawUsage);
    g.setAttribute('platz', a); g.setAttribute('art', b); g.instanceCount = 0;
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    const m = new T.Mesh(g, mat); m.name = 'bewuchs_' + name; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.n = n;
    this.gruppe.add(m);
    return m;
  }

  // platz: x, y, z, Größe · art: Drehung, Rang, Steigung in x und z
  material(tex, lose) {
    const { attribute, positionGeometry, normalGeometry, texture, uv, vec3, vec4, float, sin, cos, mix, smoothstep, clamp, normalize, length, max, fract, cameraPosition, varying, transformNormalToView } = T.TSL;
    const U = this.U, m = new T.MeshStandardNodeMaterial({ name: 'bewuchs' + (lose ? '_lose' : ''), side: T.DoubleSide, roughness: lose ? 0.88 : 0.72, metalness: 0 });
    const a = attribute('platz', 'vec4'), b = attribute('art', 'vec4'), F = attribute('color', 'vec4'), P = positionGeometry, N = normalGeometry;
    const ab = length(cameraPosition.xz.sub(a.xz)), R = lose ? U.R.mul(0.62) : U.R;
    const dichte = float(1).sub(clamp(ab.sub(U.voll).div(R.sub(U.voll)), 0, 1)).pow(1.35);
    const gr = a.w.mul(smoothstep(0, 0.16, dichte.mul(1.16).sub(b.y))).mul(smoothstep(0.35, 1.1, length(cameraPosition.sub(a.xyz))));
    const c = cos(b.x), s = sin(b.x);
    let p = vec3(P.x.mul(c).add(P.z.mul(s)), P.y, P.z.mul(c).sub(P.x.mul(s))).mul(gr);
    if (!lose) {
      const boee = sin(a.x.mul(0.33).add(a.z.mul(0.21)).sub(U.zeit.mul(1.25))).mul(0.5).add(sin(a.x.mul(-0.12).add(a.z.mul(0.17)).sub(U.zeit.mul(0.57))).mul(0.5));
      const flattern = sin(U.zeit.mul(4.3).add(F.b.mul(6.283)).add(a.x.mul(2.1))).mul(0.22);
      const w = boee.mul(0.55).add(0.45).add(flattern).mul(F.g).mul(P.y.mul(gr).mul(0.34)).mul(U.wind);
      p = p.add(vec3(w.mul(0.86), w.abs().mul(-0.22), w.mul(0.5)));
      // vor dem Helden zur Seite und nach unten weichen
      const weg = a.xz.add(p.xz).sub(U.held.xz), nahe = float(1).sub(smoothstep(0.16, 0.72, length(weg))).mul(float(1).sub(smoothstep(0.7, 1.4, U.held.y.sub(a.y).abs()))).mul(F.g.mul(0.8).add(0.2));
      const zur = weg.div(max(length(weg), 0.05)).mul(nahe).mul(0.3).mul(clamp(p.y.mul(3), 0, 1));
      p = vec3(p.x.add(zur.x), p.y.mul(float(1).sub(nahe.mul(0.62))), p.z.add(zur.y));
    }
    p = vec3(p.x, p.y.add(b.z.mul(p.x)).add(b.w.mul(p.z)), p.z);   // Fuß folgt der Neigung des Bodens
    m.positionNode = a.xyz.add(p);
    const n = vec3(N.x.mul(c).add(N.z.mul(s)), N.y, N.z.mul(c).sub(N.x.mul(s))), grund = normalize(vec3(b.z.negate(), 1, b.w.negate()));
    m.normalNode = transformNormalToView(normalize(varying(mix(n, grund, lose ? 0.15 : 0.4))));
    const f = texture(tex, uv());
    // Töne: große Flächen wechseln zwischen zwei Farben der Insel, dazu jede Pflanze etwas heller oder dunkler
    const flaeche = sin(a.x.mul(0.19).add(sin(a.z.mul(0.13)).mul(1.7))).mul(sin(a.z.mul(0.23).add(sin(a.x.mul(0.11)).mul(1.9)))).mul(0.5).add(0.5);
    const eigen = fract(b.y.mul(17.13).add(b.x)).mul(0.36).add(0.8);
    const ton = lose ? U.lose.mul(eigen) : mix(U.a, U.b, clamp(flaeche.add(fract(b.y.mul(7.7)).mul(0.5)).sub(0.25), 0, 1)).mul(eigen);
    // Fuß dunkel (die Pflanze verdeckt sich selbst), in der Ferne schwächer, damit die Fläche zum Boden passt
    const licht = mix(F.r, float(0.86), smoothstep(8, 28, ab).mul(0.6));
    const grau = f.r.mul(0.25).add(f.g.mul(0.65)).add(f.b.mul(0.1));   // etwas entsättigt: Spätherbst, Nachtgotik
    m.colorNode = vec4(mix(vec3(grau), f.rgb, 0.78).mul(varying(ton.mul(licht))), f.a);
    m.alphaTestNode = varying(mix(float(0.45), float(0.16), smoothstep(3, 24, ab)));
    m.alphaTest = 0.4;
    if (!lose && HIMMEL.laubLicht) { m.map = tex; HIMMEL.laubLicht(m, { durch: 0.35 }); }
    return m;
  }

  // Plätze eines Feldes, je Art nach Rang geordnet: so lässt sich in der Ferne einfach der Anfang der Liste nehmen
  feld(i, j) {
    const k = i + '|' + j; let f = this.felder.get(k);
    if (f) return f;
    const x0 = i * FELD, z0 = j * FELD, { K, maske: M } = this;
    f = { x: x0 + FELD / 2, z: z0 + FELD / 2, y: this.hoehe(x0 + FELD / 2, z0 + FELD / 2), arten: null };
    const karte = (x, z) => { const u = Math.round((x - M.x0) / M.raster), v = Math.round((z - M.z0) / M.raster); return u < 0 || v < 0 || u >= K.width / 2 || v >= K.height ? -1 : (v * K.width + u) * 4; };
    const h4 = K.width / 2 * 4;   // rechte Hälfte der Karte
    let nr = 0;
    for (const [name, o] of Object.entries(this.netze)) {
      nr++;
      const A = o.A, n = A.d * this.S.menge * this.duenn * FELD * FELD, s = Math.max(1, Math.ceil(Math.sqrt(n))), an = n / (s * s), liste = [];
      for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) {
        const wx = i * 64 + u, wz = j * 64 + v, rang = wuerfel(wx, wz, nr * 7 + 1);
        if (wuerfel(wx, wz, nr * 7 + 2) > an) continue;
        const x = x0 + (u + wuerfel(wx, wz, nr * 7 + 3)) / s * FELD, z = z0 + (v + wuerfel(wx, wz, nr * 7 + 4)) / s * FELD, q = karte(x, z);
        if (q < 0 || this.kahl?.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r)) continue;
        const w = A.wo(K.data[q] / 255, K.data[q + 1] / 255, K.data[q + 2] / 255, weich(x * 0.16, z * 0.16, 5), weich(x * 0.31 + 40, z * 0.31, 6), K.data[q + h4] / 255, K.data[q + h4 + 1] / 255);
        const los = wuerfel(wx, wz, nr * 7 + 5);
        if (los > w) continue;
        const y = this.hoehe(x, z), sx = (this.hoehe(x + 0.3, z) - this.hoehe(x - 0.3, z)) / 0.6, sz = (this.hoehe(x, z + 0.3) - this.hoehe(x, z - 0.3)) / 0.6;
        // Am Rand einer Fläche kleiner, in der Mitte groß: weiche Übergänge ohne Kante
        const g = (A.gr[0] + (A.gr[1] - A.gr[0]) * wuerfel(wx, wz, nr * 7 + 6)) * (0.62 + 0.38 * klemm((w - los) * 2.5)) * (A.lose ? 1 : this.S.gross);
        liste.push([rang, x, y - 0.012, z, g, wuerfel(wx, wz, nr * 7) * 6.283, sx, sz]);
      }
      if (!liste.length) continue;
      liste.sort((p, q) => p[0] - q[0]);
      const a = new Float32Array(liste.length * 4), b = new Float32Array(liste.length * 4);
      liste.forEach((p, e) => { a.set([p[1], p[2], p[3], p[4]], e * 4); b.set([p[5], p[0], p[6], p[7]], e * 4); });
      (f.arten ||= {})[name] = { a, b, n: liste.length };
    }
    this.felder.set(k, f);
    return f;
  }

  // Wind und Held: je Bild
  schritt(dt, held) {
    this.U.zeit.value += dt; this.U.wind.value = RUHE.wackelF < 0.1 ? 0.25 : 1;
    if (held) this.U.held.value.copy(held);
  }
  // Verteilen: je Bild mit der Kamera kp aufgerufen, rechnet nur nach 1 m Weg oder einem Blickwechsel (SICHT.stand)
  bild(kp, sofort = false) {
    if (!this.bereit) return;
    if (!sofort && this.stand === SICHT.stand && this.letzt.distanceToSquared(kp) < 1) return;
    this.letzt.copy(kp); this.stand = SICHT.stand;
    const R = this.S.R, i0 = Math.floor((kp.x - R) / FELD), i1 = Math.floor((kp.x + R) / FELD), j0 = Math.floor((kp.z - R) / FELD), j1 = Math.floor((kp.z + R) / FELD), nahe = [];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const dx = Math.max(0, Math.abs((i + 0.5) * FELD - kp.x) - FELD / 2), dz = Math.max(0, Math.abs((j + 0.5) * FELD - kp.z) - FELD / 2), d = Math.hypot(dx, dz);
      if (d > R) continue;
      const f = this.feld(i, j);
      if (f.arten && SICHT.sieht(f.x, f.y + 0.3, f.z, FELD * 0.75)) nahe.push([d, f]);
    }
    nahe.sort((a, b) => a[0] - b[0]);
    const voll = this.U.voll.value;
    for (const o of Object.values(this.netze)) { o.i = 0; o.k = 0; }
    for (const [d, f] of nahe) for (const [name, L] of Object.entries(f.arten)) {
      const o = this.netze[name]; if (d > o.R) continue;
      const fern = o.fern && (d > o.nahAb || !o.nah), m = fern ? o.fern : o.nah, p = fern ? 'k' : 'i';
      const dichte = Math.pow(1 - klemm((d - voll) / (o.R - voll)), 1.35) * 1.16;
      let n = L.n; if (dichte < 1) { let u = 0, v = L.n; while (u < v) { const w = (u + v) >> 1; if (L.b[w * 4 + 1] < dichte) u = w + 1; else v = w; } n = u; }
      n = Math.min(n, m.userData.n - o[p]); if (n <= 0) continue;
      const A = m.geometry.attributes;
      A.platz.array.set(n === L.n ? L.a : L.a.subarray(0, n * 4), o[p] * 4); A.art.array.set(n === L.n ? L.b : L.b.subarray(0, n * 4), o[p] * 4); o[p] += n;
    }
    for (const o of Object.values(this.netze)) for (const [m, n] of [[o.nah, o.i], [o.fern, o.k]]) {
      if (!m) continue;
      m.geometry.instanceCount = n; m.visible = n > 0;
      for (const k of ['platz', 'art']) { const A = m.geometry.attributes[k]; A.clearUpdateRanges(); if (n) { A.addUpdateRange(0, n * 4); A.needsUpdate = true; } }
    }
    if (this.felder.size > 1600) for (const [k, f] of this.felder) if (Math.abs(f.x - kp.x) > R * 2.5 || Math.abs(f.z - kp.z) > R * 2.5) this.felder.delete(k);
  }
  // Mengen für Prüfungen: { art: [nah, fern] }
  get zahlen() { return Object.fromEntries(Object.entries(this.netze).map(([k, o]) => [k, [o.i || 0, o.k || 0]])); }
}
