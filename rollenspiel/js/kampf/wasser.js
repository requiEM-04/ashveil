// Schwarzwasser: Wasser als Körper. Stränge (Peitsche, Strom, Säule), Wellen (Bogen oder Ring), Strudel und Nässe (über die
// Szenentiefe auf den Boden gelegt), Kugeln (wabernde Flutkugel), Spritzer (gerechnete Bildfolgen: Krone und Aufschlag).
// Fast schwarzes, durchscheinendes Wasser: Himmel spiegelt sich nach Fresnel, Mond oder Sonne glitzert auf den Wellen,
// Schaum ist ein echtes Netz (schaum.webp), das mit der Menge zuwächst und beim Vergehen zu Fäden zerfällt.
// Feste Pools, Shader beim Start gebaut. Farben je Sorte (wasserFarben), Zeit über schritt(dt) (Welt-Zeit).
import * as T from 'drei';
import { UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.128';
import { zuf } from './teilchen.js?v=n0.128';
import { JETZT } from './elementfarben.js?v=n0.128';
import { blatt, bildFolge, vormult, szenePunkt, szeneNormale, tafel, kameraHoch, clip } from './bilderbuch.js?v=n0.128';
import { vornMaske } from '../durchsicht.js?v=n0.128';
const { Fn, uniform, float, vec2, vec3, vec4, uv, texture, attribute, varying, select, normalize, cross, reflect, dot, pow, max, mix, smoothstep, clamp, length, atan, log, sin, abs,
  normalWorld, positionWorld, cameraPosition, positionLocal, normalLocal, positionView } = T.TSL;

const farbe = h => uniform(new T.Color(h));
// Herzschlag (Blut): zwei Schläge je Einheit, der zweite schwächer. Einmal je Bild gerechnet: x in der Mitte einer Lache, y am Rand (etwas später)
const herzschlag = x => { const f = x - Math.floor(x), a = (f - 0.1) / 0.05, b = (f - 0.34) / 0.07; return Math.exp(-a * a) + 0.6 * Math.exp(-b * b); };
const SCHLAG = uniform(new T.Vector2());
export const WASSER = {
  lichtDir: uniform(new T.Vector3(-5.5, 10, 2.5).normalize()), zeit: uniform(0),
  kaltSt: uniform(0.12),   // Stärke des Streulichts im dünnen Wasser (Kämme, Ränder); nachts stärker
};
// Zwei Flüssigkeiten nebeneinander, damit im Mehrspieler Wasser und Blut zugleich stimmen: 0 = Schwarzwasser (glasig, Himmel spiegelt),
// 1 = Blut (dickflüssig und deckend, Rückmeldung 10.12.). licht = Glanzpunkt, kalt = Streulicht im dünnen Wasser
const SORTEN = [0, 1].map(() => ({ tief: farbe('#020507'), mitte: farbe('#142530'), gischt: farbe('#c6d0d5'), himmel: farbe('#1a232c'), himmelTag: farbe('#56626a'), licht: farbe('#cfe0ee'), kalt: farbe('#a8c4e0') }));
export function wasserFarben(nr, o = {}) { for (const k in SORTEN[nr]) if (o[k]) SORTEN[nr][k].value.set(o[k]); }
const LEUCHT = [farbe('#18a3b8'), farbe('#c2101c')];   // Licht aus der Tiefe an den Fangarmen: Schwarzwasser, Blut
// Farben einer Oberfläche: b = Sorte (Uniform je Körper oder Wert je Instanz), dicht 0..1
const sorte = (b, eigen) => { if (eigen) return eigen; const F = { dicht: b }; for (const k in SORTEN[0]) F[k] = mix(SORTEN[0][k], SORTEN[1][k], b); return F; };
// Eigene Flüssigkeit eines Gegners (faules Wasser): Farben und Dichte, fest für einen Satz Körper → new Wasser(szene, { eigen: wasserSorte({…}, 0.4) })
export const wasserSorte = (o, dicht = 0) => { const F = { dicht: uniform(dicht) }; for (const k in SORTEN[0]) F[k] = farbe(o[k] ?? SORTEN[0][k].value); return F; };
let EIGEN = null;
const blutJetzt = () => (JETZT.E.blut ? 1 : 0);

const ZWEIPI = 6.283185;
const TAG = clamp(UMGEBUNG.sub(0.3).div(0.7), 0, 1), HELL = mix(float(0.24), float(1.0), TAG);   // Mondlicht bis Mittag

// Oberfläche: q = Lage auf dem Schaumnetz (läuft mit der Strömung), menge = Schaum 0..1, dicke = Wasserkörper 0..1 (dünn scheint durch).
// Sorte (Wasser oder Blut) aus U.blut oder o.sorte
// Ergebnis vormultipliziert: Spiegelung und Glitzern liegen auch auf dünnem Wasser voll auf
function oberflaeche(N0, q, menge, dicke, U, o = {}) {
  const { t: S } = blatt('schaum'), F = o.sorte ?? sorte(U.blut, U.eigen);
  const V = normalize(cameraPosition.sub(o.ort ?? positionWorld)).toVar();
  // Normale immer zur Kamera drehen: faceDirection ist hinter der Nachbearbeitung (WebGL-Ziel) nicht verlässlich
  const N1 = normalize(select(dot(N0, V).lessThan(0), N0.negate(), N0)).toVar();
  const a = texture(S, q).toVar(), b = texture(S, q.mul(2.3).add(vec2(0.37, WASSER.zeit.mul(0.05)))).toVar();
  const w = vec2(a.y, a.z).sub(0.5).add(vec2(b.y, b.z).sub(0.5).mul(0.6)).mul(o.wellig ?? 1.7).mul(float(1).sub(F.dicht.mul(0.45)));
  const tx = normalize(cross(vec3(0.13, 1, 0.21), N1)), ty = cross(N1, tx);
  const N = normalize(N1.add(tx.mul(w.x)).add(ty.mul(w.y))).toVar();
  const ndv = clamp(dot(N, V), 0, 1), fres = pow(float(1).sub(ndv), 5).mul(0.9).add(0.035);
  const R = reflect(V.negate(), N), rl = max(dot(R, WASSER.lichtDir), 0);
  const himmel = mix(F.himmel.mul(2.2), F.himmelTag.mul(1.5), TAG), hoch = smoothstep(-0.2, 0.75, R.y);
  const matt = float(1).sub(F.dicht.mul(0.5));
  const refl = himmel.mul(hoch.mul(0.85).add(0.15)).mul(fres).mul(matt);
  const glanz = F.licht.mul(pow(rl, 140).mul(3.2).add(pow(rl, 14).mul(0.16))).mul(mix(float(0.55), float(1.1), TAG)).mul(matt);
  const seite = dot(N, WASSER.lichtDir).mul(0.5).add(0.5);
  // dünnes Wasser am Kamm lässt Licht durch, dickes ist fast schwarz
  const duenn = float(1).sub(dicke), durch = F.kalt.mul(WASSER.kaltSt.mul(0.1).add(0.13)).mul(duenn.mul(duenn).mul(0.85).add(0.12)).mul(seite).mul(mix(float(0.62), float(1.3), TAG)).mul(float(1).sub(F.dicht.mul(0.6)));
  const koerper = mix(F.tief, F.mitte, duenn.mul(0.7).add(seite.mul(0.3))).mul(HELL.mul(0.8).add(0.2)).mul(mix(float(1), seite.mul(1.3).add(0.2), F.dicht)).add(durch);
  let weich = float(1), kontakt = float(0);
  if (!o.boden) {   // Berührung mit Boden oder Figur: weich auslaufen, dort sammelt sich Schaum
    const abst = szeneTiefe().sub(positionView.z.negate());
    weich = smoothstep(0.0, 0.12, abst); kontakt = float(1).sub(smoothstep(0.05, 0.5, abst));
  }
  const m = clamp(menge.add(kontakt.mul(0.35)).mul(U?.gischt ?? 1).mul(float(1).sub(F.dicht.mul(0.55))), 0, 1.15);
  const netz = a.x.mul(0.72).add(b.x.mul(0.28)).toVar(), g = smoothstep(float(1).sub(m), float(1.42).sub(m), netz).toVar();
  const schaum = F.gischt.mul(HELL).mul(seite.mul(0.75).add(0.3)).mul(b.x.mul(0.55).add(0.55)).mul(g.mul(0.5).add(0.5));
  const deck = mix(mix(float(0.5), float(0.95), dicke), float(1), F.dicht);
  const farbe = koerper.mul(deck).add(refl).add(glanz).mul(float(1).sub(g.mul(0.92))).add(schaum.mul(g));
  return { farbe, deck: max(deck, g), netz, g, weich, a, b };
}

function material(seite) {
  const m = vormult(new T.MeshBasicNodeMaterial({ side: seite }));
  return m;
}
function uniforms() {
  return { eigen: EIGEN, blut: uniform(0), alpha: uniform(1), gischt: uniform(1), kante: uniform(0), fluss: uniform(1), von: uniform(0), bis: uniform(1), saat: uniform(0), laenge: uniform(4), enden: uniform(1), wackel: uniform(1), tiefe: uniform(1), kopf: uniform(0.75), schaum: uniform(0.5), hoehe: uniform(1), dick: uniform(0.1), mitte: uniform(new T.Vector3()), radius: uniform(1) };
}
const standard = (U) => { U.blut.value = blutJetzt(); U.alpha.value = 1; U.gischt.value = 1; U.kante.value = 0; U.fluss.value = 1; U.von.value = 0; U.bis.value = 1; U.saat.value = zuf() * 7; U.enden.value = 1; U.wackel.value = 1; U.tiefe.value = 1; U.kopf.value = 0.75; U.schaum.value = 0.5; };
// glattes Rauschen um den Ring (ganze Zahlen, damit es sich schließt), etwa −1..1
const ringRausch = (w, t, s) => (Math.sin(3 * w + s + t * 0.9) + 0.7 * Math.sin(7 * w - t * 1.7 + s * 2.3) + 0.5 * Math.sin(13 * w + t * 2.6 + s * 3.1) + 0.35 * Math.sin(29 * w - t * 3.9 + s * 1.3)) / 1.7;

// ---------- Strang: Röhre entlang einer Kurve (Peitsche, Strom, Säule) ----------
class Strang {
  constructor(szene, S = 64, R = 10) {
    this.S = S; this.R = R; const n = (S + 1) * (R + 1);
    const g = new T.BufferGeometry();
    this.pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    this.nor = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    const uvs = new Float32Array(n * 2), idx = [];
    for (let i = 0; i <= S; i++) for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; uvs[k * 2] = i / S; uvs[k * 2 + 1] = j / R; }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', new T.BufferAttribute(uvs, 2)); g.setIndex(idx);
    const U = this.U = uniforms(); const m = material(T.FrontSide);
    m.colorNode = Fn(() => {
      const u = uv().x, v = uv().y, lauf = u.mul(U.laenge);
      // Netz läuft längs mit; quer einmal herum (Umfang), damit Schlieren in Strömungsrichtung liegen
      const q = vec2(lauf.mul(0.22).sub(WASSER.zeit.mul(U.fluss).mul(0.3)).add(U.saat), v);
      const kopf = float(1).sub(smoothstep(0.0, 0.16, U.bis.sub(u)));
      const s = oberflaeche(normalWorld, q, kopf.mul(U.kopf).mul(0.7).add(U.kante.mul(0.8)).add(U.schaum.mul(0.3)), clamp(U.dick.mul(9), 0.35, 1), U);
      // Enden reißen im Netz auf statt weich auszublenden
      const r = s.netz.sub(0.5).mul(0.22), ende = smoothstep(U.von, U.von.add(0.05), u.add(r)).mul(float(1).sub(smoothstep(U.bis.sub(0.05), U.bis, u.sub(r))));
      const da = smoothstep(float(1).sub(U.alpha.mul(1.35)), float(1.35).sub(U.alpha.mul(1.35)), s.netz).mul(ende).mul(s.weich);
      return vec4(s.farbe, s.deck).mul(da);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 22; szene.add(this.mesh);
    this._v = new T.Vector3(); this._n = new T.Vector3();
  }
  // pts: Liste von Vector3, radius: Zahl oder fn(u)
  form(pts, radius) {
    this.U.dick.value = typeof radius === 'function' ? radius(0.5) : radius;
    const S = this.S, R = this.R, kurve = new T.CatmullRomCurve3(pts, false, 'centripetal');
    const z = WASSER.zeit.value + this.U.saat.value, fr = kurve.computeFrenetFrames(S, false), P = this.pos.array, N = this.nor.array, v = this._v, n = this._n;
    for (let i = 0; i <= S; i++) {
      const u = i / S, c = kurve.getPointAt(u), knoten = 1 + 0.22 * Math.sin(u * 31 - z * 9) * Math.sin(u * 13 + z * 5), r = (typeof radius === 'function' ? radius(u) : radius) * knoten;
      for (let j = 0; j <= R; j++) {
        const w = (j / R) * ZWEIPI, k = (i * (R + 1) + j) * 3;
        n.copy(fr.normals[i]).multiplyScalar(Math.cos(w)).addScaledVector(fr.binormals[i], Math.sin(w));
        v.copy(c).addScaledVector(n, r);
        P[k] = v.x; P[k + 1] = v.y; P[k + 2] = v.z; N[k] = n.x; N[k + 1] = n.y; N[k + 2] = n.z;
      }
    }
    this.pos.needsUpdate = true; this.nor.needsUpdate = true; this.U.laenge.value = kurve.getLength(); if (!this.frei) this.mesh.visible = true;
  }
}

// ---------- Welle: gekrümmtes Blatt mit Kamm und überschlagender Lippe (Bogen oder voller Ring) ----------
class Welle {
  constructor(szene, NA = 112, NP = 14) {
    this.NA = NA; this.NP = NP; const n = (NA + 1) * (NP + 1);
    const g = new T.BufferGeometry();
    this.pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    const uvs = new Float32Array(n * 2), idx = [];
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NP; j++) { const k = i * (NP + 1) + j; uvs[k * 2] = i / NA; uvs[k * 2 + 1] = j / NP; }
    // Zeilenweise und in beiden Reihenfolgen: Rücken zuerst (Lippe liegt vorn) oder Lippe zuerst (Welle läuft weg), sonst
    // überdecken sich Kamm und Rücken spaltenweise wie Kammzähne
    for (const vor of [true, false]) for (let q = 0; q < NP; q++) for (let i = 0; i < NA; i++) { const a = i * (NP + 1) + (vor ? q : NP - 1 - q), b = a + NP + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uvs, 2)); g.setIndex(idx);
    this.g = g;
    const U = this.U = uniforms(); const m = material(T.DoubleSide);
    m.colorNode = Fn(() => {
      const u = uv().x, v = uv().y;
      // Netz zieht an der Wand hoch (gestreckt) und läuft über den Kamm
      const q = vec2(u.mul(U.laenge).mul(0.17).add(U.saat), v.mul(U.hoehe).mul(0.055).sub(WASSER.zeit.mul(U.fluss).mul(0.09)));
      const oben = v.sub(0.66).mul(U.hoehe).add(0.9).div(1.3);                          // Kamm liegt bei v 0,66: Schaum ab 0,9 m darunter
      const kamm = smoothstep(0.0, 1.0, oben), fuss = float(1).sub(smoothstep(0.0, 0.2, v));
      const s = oberflaeche(normalWorld, q, kamm.mul(0.72).add(fuss.mul(0.35)).add(U.kante.mul(0.4)).add(U.schaum.mul(0.22)), float(1).sub(kamm.mul(0.8)).sub(v.mul(0.2)), U, { wellig: 1.9 });
      const enden = smoothstep(kamm.mul(0.1), kamm.mul(0.1).add(0.16), u.add(s.netz.sub(0.5).mul(0.16))).mul(float(1).sub(smoothstep(float(0.84).sub(kamm.mul(0.1)), float(1).sub(kamm.mul(0.1)), u.sub(s.netz.sub(0.5).mul(0.16)))));
      // Lippe zerreißt zu Fäden, beim Vergehen löst sich die ganze Welle im Netz auf
      const lippe = float(1).sub(smoothstep(0.0, 0.3, v.sub(0.72).mul(3.2).sub(s.netz.mul(0.85))));
      const da = smoothstep(float(1).sub(U.alpha.mul(1.35)), float(1.35).sub(U.alpha.mul(1.35)), s.netz);
      return vec4(s.farbe, s.deck).mul(mix(1.0, enden, U.enden)).mul(lippe).mul(da).mul(s.weich);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 23; szene.add(this.mesh);
    this.prof = new T.SplineCurve([new T.Vector2(), new T.Vector2(), new T.Vector2(), new T.Vector2(), new T.Vector2()]);
    this._p = new T.Vector2();
  }
  // m: Mitte am Boden, richtung: Winkel um Y (0 = +Z), breite: halber Öffnungswinkel (Math.PI = Ring), r: Abstand des Kamms, h: Höhe, kipp: Überschlag 0..1,
  // seite: 1 = Welle läuft von m weg, -1 = läuft auf m zu (Lippe zeigt nach innen)
  form({ m, richtung = 0, breite = Math.PI, r, h, kipp = 0.6, dicke = 1, seite = 1 }) {
    const NA = this.NA, NP = this.NP, P = this.pos.array, pr = this.prof.points, ring = breite >= Math.PI - 1e-3, z = WASSER.zeit.value, sa = this.U.saat.value * 5, zacken = 0.26 / (1 + 0.35 * Math.max(0, h - 1));
    pr[0].set(-1.3 * h * dicke, 0); pr[1].set(-0.6 * h * dicke, 0.42 * h); pr[2].set(-0.06 * h, 0.94 * h); pr[3].set(0.32 * h * kipp, h * (1 - 0.02 * kipp)); pr[4].set(0.6 * h * kipp, h * (1 - 0.45 * kipp));
    for (let i = 0; i <= NA; i++) {
      const u = i / NA, w = richtung + (u - 0.5) * 2 * breite, sx = Math.sin(w), sz = Math.cos(w);
      // Kamm mit Zungen und Lücken, die Front eilt stellenweise vor
      const n1 = ringRausch(w, z, sa), n2 = ringRausch(w, z * 0.7, sa + 2.4), hk = (ring ? 1 : 0.12 + 0.88 * Math.sin(u * Math.PI) ** 0.42) * (1 + zacken * n1), vorn = 0.22 * Math.min(h, 1.8) * n2 * seite;
      // läuft eine Wand auf den Helden zu, kippen alle Kämme in dieselbe Richtung (sonst laufen sie oben zu einer Glocke zusammen)
      const lx = seite < 0 && !ring ? sx * 0.25 + Math.sin(richtung) * 0.75 : sx, lz = seite < 0 && !ring ? sz * 0.25 + Math.cos(richtung) * 0.75 : sz;
      for (let j = 0; j <= NP; j++) {
        this.prof.getPoint(j / NP, this._p); const k = (i * (NP + 1) + j) * 3;
        const x = Math.max((seite < 0 ? -0.7 : -0.98) * r, this._p.x * hk * seite + vorn), y = this._p.y * hk;
        P[k] = m.x + sx * r + lx * x; P[k + 1] = Math.max(0.01, y); P[k + 2] = m.z + sz * r + lz * x;
      }
    }
    this.g.setDrawRange(ring || seite < 0 ? 0 : NA * NP * 6, NA * NP * 6);
    this.pos.needsUpdate = true; this.g.computeVertexNormals(); this.U.laenge.value = Math.max(1, 2 * breite * r); this.U.hoehe.value = Math.max(0.3, h * 1.7); this.U.enden.value = ring ? 0 : 1; if (!this.frei) this.mesh.visible = true;
  }
}

// ---------- Strudel: liegt über die Szenentiefe auf dem Boden, Schaumarme ziehen nach innen, Mitte dunkel wie ein Trichter ----------
const KASTEN = new T.BoxGeometry(2, 1.4, 2);
class Strudel {
  constructor(szene) {
    const U = this.U = uniforms(), m = material(T.BackSide), flaeche = varying(positionWorld); m.depthTest = false;
    m.colorNode = Fn(() => {
      const wp = szenePunkt(flaeche, szeneTiefe()).toVar(), lp = wp.sub(U.mitte), p = lp.xz.div(U.radius), r = length(p).toVar();
      const boden = smoothstep(0.35, 0.65, szeneNormale(wp).y).mul(float(1).sub(smoothstep(0.2, 0.6, abs(lp.y))));
      // Spirale ohne Naht: das Netz wird mit dem Winkel verdreht, zwei versetzte Lagen lösen sich ab
      const dreh = log(r.add(0.08)).mul(-1.5), lage = t => { const w = dreh.add(t), s = sin(w), c = sin(w.add(1.5708)); return vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c))).mul(U.radius).mul(0.2).add(U.saat); };
      const N0 = normalize(vec3(p.x.mul(-0.45).mul(U.tiefe), 1, p.y.mul(-0.45).mul(U.tiefe)));
      const arme = sin(atan(p.y, p.x).mul(3).add(log(r.add(0.05)).mul(5)).add(WASSER.zeit.mul(U.fluss).mul(5))).mul(0.5).add(0.5);
      const menge = arme.mul(0.32).mul(U.schaum).add(smoothstep(0.7, 0.98, r).mul(0.35)).add(U.kante.mul(0.5)).add(float(1).sub(smoothstep(0, 0.12, r)).mul(0.3));
      const s = oberflaeche(N0, lage(WASSER.zeit.mul(U.fluss).mul(1.6)), menge, float(1), U, { boden: true, ort: wp });
      const rand = float(1).sub(smoothstep(0.78, 1.0, r.add(s.netz.sub(0.5).mul(0.3))));
      const trichter = mix(float(1), mix(float(0.3), float(1), smoothstep(0.0, 0.6, r)), U.tiefe);
      return vec4(s.farbe.mul(trichter), s.deck).mul(rand).mul(boden).mul(U.alpha);
    })();
    this.mesh = new T.Mesh(KASTEN, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; szene.add(this.mesh);
  }
  form({ m, r }) { r = Math.max(0.01, r); this.mesh.position.copy(m); this.mesh.scale.set(r, 1, r); this.U.mitte.value.copy(m); this.U.radius.value = r; if (!this.frei) this.mesh.visible = true; }
}

// ---------- Nässe: nasser, spiegelnder Boden mit Schaumnetz, das langsam zerfällt. Alle Flecken in einem Aufruf ----------
// ring 1: Schaum hängt an der Front (innen dünnt er aus), sonst bedeckt er die Scheibe
class Naesse {
  constructor(szene, n = 14) {
    this.n = n; this.liste = [];
    const g = new T.InstancedBufferGeometry(); g.index = KASTEN.index; g.setAttribute('position', KASTEN.getAttribute('position'));
    const attr = (name) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.ort = attr('ort'); this.dat = attr('dat'); g.instanceCount = 0;
    const m = material(T.BackSide); m.depthTest = false;
    const ort = attribute('ort', 'vec4'), dat = attribute('dat', 'vec4'), welt = ort.xyz.add(positionLocal.mul(vec3(ort.w, 1, ort.w))), flaeche = varying(welt), o = varying(ort), d = varying(dat);
    m.vertexNode = clip(welt);
    m.colorNode = Fn(() => {
      // d: nass, Schaum, Ring, Saat (negativ = Blut)
      const F = sorte(select(d.w.lessThan(0), float(1), float(0)));
      const wp = szenePunkt(flaeche, szeneTiefe()).toVar(), lp = wp.sub(o.xyz), r = length(lp.xz).div(o.w).toVar();
      const boden = smoothstep(0.35, 0.65, szeneNormale(wp).y).mul(float(1).sub(smoothstep(0.2, 0.6, abs(lp.y))));
      const { t: S } = blatt('schaum'), gross = texture(S, lp.xz.mul(0.09).add(d.w)).w;
      const band = smoothstep(0.35, 0.95, r).mul(float(1).sub(smoothstep(0.96, 1.0, r)));
      const menge = d.y.mul(mix(float(1).sub(r.mul(0.35)), band, d.z)), nass = d.x.mul(mix(float(1), band.mul(0.75).add(0.25), d.z.mul(F.dicht)));
      const s = oberflaeche(vec3(0, 1, 0), lp.xz.mul(0.21).add(d.w), menge, float(0.75), null, { boden: true, ort: wp, wellig: 0.5, sorte: F });
      const form = float(1).sub(smoothstep(0.72, 1.0, r.add(gross.sub(0.5).mul(0.7)).add(s.netz.sub(0.5).mul(0.12)))).mul(boden);
      // nasser Boden bleibt sichtbar (nur dunkler), dicke Lachen decken; Schaum liegt voll auf
      const da = form.mul(max(nass.mul(mix(float(0.62), float(1), F.dicht)), s.g));
      // Blutlachen bleiben am Boden dunkel (nur der Rand wird heller), feine Adern darin pochen von der Mitte nach außen
      const blut = select(d.w.lessThan(0), float(1), float(0)), ader = smoothstep(0.5, 0.72, s.netz).mul(smoothstep(1.0, 0.55, r)), schlag = mix(SCHLAG.x, SCHLAG.y, r);
      const rot = vec3(LEUCHT[1]).mul(ader).mul(schlag.mul(0.55).add(0.03)).mul(blut).mul(d.x);
      return vec4(s.farbe.mul(mix(float(1), smoothstep(0.5, 1.0, r).mul(0.25).add(0.3), F.dicht)).add(rot), s.deck).mul(da);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; szene.add(this.mesh);
  }
  // o: p, radius (Zahl oder fn(t)), dauer, nass 0..1, schaum 0..1, schaumDauer, ring, wachsen (s)
  setzen(o) {
    if (this.liste.length >= this.n) this.liste.splice(this.liste.reduce((b, f, i, L) => (f.t / f.dauer > L[b].t / L[b].dauer ? i : b), 0), 1);
    this.liste.push({ t: 0, radius: 1, dauer: 10, nass: 0.9, schaum: 0.4, schaumDauer: 2.5, ring: 0, wachsen: 0.25, saat: (0.01 + zuf() * 5) * (blutJetzt() ? -1 : 1), ...o, p: o.p.clone() });
  }
  schritt(dt) {
    let i = 0;
    for (const f of this.liste) {
      f.t += dt; const u = Math.min(1, f.t / f.wachsen), r = typeof f.radius === 'function' ? f.radius(f.t) : f.radius * (0.45 + 0.55 * (1 - (1 - u) * (1 - u)));
      const weg = Math.min(1, Math.max(0, (f.t - f.dauer * 0.6) / (f.dauer * 0.4)));
      this.ort.setXYZW(i, f.p.x, f.p.y, f.p.z, Math.max(0.05, r));
      this.dat.setXYZW(i++, f.nass * Math.min(1, f.t / 0.12) * (1 - weg), f.schaum * Math.exp(-f.t / f.schaumDauer * 1.6), f.ring, f.saat);
    }
    this.liste = this.liste.filter(f => f.t < f.dauer);
    this.mesh.geometry.instanceCount = i; this.mesh.visible = i > 0; this.ort.needsUpdate = true; this.dat.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }
}

// ---------- Spritzer: gerechnete Bildfolgen. krone steht aufrecht auf dem Boden, schlag zerspritzt nach allen Seiten ----------
class Spritzer {
  constructor(szene, art, n) {
    this.n = n; this.liste = []; const krone = this.krone = art === 'krone', eigen = EIGEN, bilder = krone ? 64 : 32;
    const g = new T.InstancedBufferGeometry(); g.index = new T.PlaneGeometry(1, 1).index; const E = new T.PlaneGeometry(1, 1); g.setAttribute('position', E.getAttribute('position')); g.setAttribute('uv', E.getAttribute('uv'));
    const attr = (name) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.ort = attr('ort'); this.dat = attr('dat'); g.instanceCount = 0;
    const m = material(T.DoubleSide), ort = attribute('ort', 'vec4'), dat = attribute('dat', 'vec4'), d = varying(dat);
    // Kronen laufen nur bis Bild 53: danach ist die Folge so dünn, dass die Bildverdichtung als Raster durchkommt; sie blenden vorher aus
    // d: Deckung, Fortschritt 0..1 (+ 2 = Blut), Breite/Höhe (Vorzeichen spiegelt), Neigung (krone) oder Drehung (schlag)
    const p = positionLocal.xy, hoch = krone ? normalize(vec3(0, 1, 0).add(kameraHoch().mul(0.25))) : kameraHoch();
    const c = sin(dat.w.add(1.5708)), s = sin(dat.w), pd = krone ? vec2(p.x, p.y.add(0.5)) : vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c)));
    const welt = tafel(ort.xyz, hoch, pd, vec2(ort.w.mul(abs(dat.z)), ort.w), float(krone ? 0.15 : 0.1)), vw = varying(welt);
    m.vertexNode = clip(welt);
    m.colorNode = Fn(() => {
      const blut = select(d.y.greaterThan(1.5), float(1), float(0)), F = sorte(blut, eigen), lauf = d.y.sub(blut.mul(2));
      const f = vec2(select(d.z.lessThan(0), float(1).sub(uv().x), uv().x), uv().y);
      const b = krone ? bildFolge('krone', f, lauf.mul(53)) : bildFolge('spritzer', f, lauf.mul(bilder - 1), { ab: select(sin(d.w.mul(17)).greaterThan(0), float(32), float(0)), n: 32 });
      const zu = length(vw.sub(cameraPosition)), nah = smoothstep(0.5, 1.8, zu), weich = krone ? float(1) : smoothstep(0, 0.35, szeneTiefe().sub(positionView.z.negate()).add(0.15));
      const duenn = smoothstep(0.03, 0.42, b.x), dick = clamp(b.y.mul(0.8), 0, 1);
      // Gischt hell im Licht, der Wasserkörper darin dunkel und durchscheinend
      const farbe = F.gischt.mul(HELL).mul(b.z).mul(mix(float(0.95), float(0.62), dick)).add(mix(F.tief, F.mitte, 0.6).mul(HELL).mul(b.x))
        .add(F.licht.mul(b.w).mul(HELL).mul(1.6).mul(float(1).sub(F.dicht.mul(0.6)))).add(F.kalt.mul(WASSER.kaltSt).mul(b.z).mul(0.06));
      // frei fliegende Gischt (Deckung + 2) hat keinen geraden Fuß
      const frei = select(d.x.greaterThan(1.5), float(1), float(0)), fuss = mix(float(1), smoothstep(0.02, 0.4, uv().y), frei);
      const k = d.x.sub(frei.mul(2)).mul(nah).mul(weich).mul(duenn).mul(fuss);
      return vec4(farbe, b.x.mul(mix(float(0.86), float(1), F.dicht))).mul(k);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = krone ? 22.5 : 24; szene.add(this.mesh);   // Kronen vor den Wellen: der Kamm verdeckt ihren Fuß
  }
  // o: p, groesse (Höhe m), breit (Breite / Höhe), dauer, deck, v, fall, held, warte, ab (Startbild 0..1)
  setzen(o) {
    if (this.liste.length >= this.n) this.liste.shift();
    this.liste.push({ blut: blutJetzt(), t: -(o.warte ?? 0), g: o.groesse ?? 1.5, breit: (o.breit ?? 1) * (zuf() < 0.5 ? -1 : 1), dauer: o.dauer ?? (this.krone ? 1 : 0.55), deck: o.deck ?? 1, frei: o.frei ? 2 : 0, v: (o.v ?? new T.Vector3()).clone(), fall: o.fall ?? 0, held: !!o.held, ab: o.ab ?? 0, dreh: this.krone ? 0 : (zuf() - 0.5) * (o.dreh ?? 1.2), wuchs: o.wuchs ?? 0, p: o.p.clone() });
  }
  schritt(welt, held) {
    let i = 0;
    for (const f of this.liste) {
      const dt = f.held ? held : welt; f.t += dt; if (f.t < 0) continue;
      f.v.y -= f.fall * dt; f.p.addScaledVector(f.v, dt); const u = Math.min(1, f.t / f.dauer);
      this.ort.setXYZW(i, f.p.x, f.p.y, f.p.z, f.g * (1 + f.wuchs * u));
      this.dat.setXYZW(i++, f.frei + f.deck * (1 - Math.max(0, (u - 0.5) / 0.5) ** (this.krone ? 1.6 : 1.3)), f.blut * 2 + f.ab + (1 - f.ab) * u, f.breit, f.dreh);
    }
    this.liste = this.liste.filter(f => f.t < f.dauer);
    this.mesh.geometry.instanceCount = i; this.mesh.visible = i > 0; this.ort.needsUpdate = true; this.dat.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }
}

// ---------- Kugel: wabernde Wasserkugel (Flutkugel, Tropfen im Großen) ----------
class Kugel {
  constructor(szene) {
    const g = new T.IcosahedronGeometry(1, 4);
    const U = this.U = uniforms(); const m = material(T.FrontSide);
    m.positionNode = Fn(() => {
      const p = positionLocal, t = WASSER.zeit.mul(3);
      const w = sin(p.x.mul(5).add(t)).mul(sin(p.y.mul(4).sub(t.mul(0.8)))).mul(sin(p.z.mul(4.5).add(t.mul(0.9)))).mul(0.06)
        .add(sin(p.y.mul(9).add(t.mul(1.7))).mul(0.02));
      return p.add(normalLocal.mul(w.mul(U.wackel)));
    })();
    m.colorNode = Fn(() => {
      const p = positionLocal, q = vec2(p.x.add(p.y.mul(0.3)).mul(0.2).add(U.saat), p.y.add(p.z.mul(0.4)).mul(0.2).sub(WASSER.zeit.mul(U.fluss).mul(0.12)));
      const s = oberflaeche(normalWorld, q, U.kante.mul(0.9).add(U.schaum.mul(0.24)), float(0.8), U, { boden: true, wellig: 1.5 });
      return vec4(s.farbe, s.deck).mul(U.alpha);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 24; szene.add(this.mesh);
  }
  form({ p, r }) { this.mesh.position.copy(p); this.mesh.scale.setScalar(Math.max(0.005, r)); if (!this.frei) this.mesh.visible = true; }
}

// ---------- Fangarme: aus dem schwarzen Wasser schnellen Arme, schlagen zu und sinken zurück ----------
// Alle Arme in einem Aufruf, die Form rechnet der Eckpunkt aus zwei Kreisbögen (Fuß und Spitze krümmen sich verschieden). Saugnäpfe und
// ein Lichtpuls, der vom Fuß zur Spitze läuft, leuchten kalt aus der Tiefe. Aus Blut sind es gerade, gedrehte Lanzen (blutbild._lanze). Dichte Körper, darum schreiben sie Tiefe (kein Durcheinander).
const ARME = 16, KNICK = 0.52;
const armBogen = (w0, k, s) => { const c = Math.abs(k) < 0.02 ? 0.02 : k; return [(Math.cos(w0) - Math.cos(w0 + c * s)) / c, (Math.sin(w0 + c * s) - Math.sin(w0)) / c]; };
class Arme {
  constructor(szene, n = ARME) {
    this.n = n; const e = globalThis.HANDY?.an ? new T.PlaneGeometry(1, 1, 22, 7) : new T.PlaneGeometry(1, 1, 30, 9), g = new T.InstancedBufferGeometry();
    g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
    const attr = name => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.a = attr('ort'); this.b = attr('bogen'); this.c = attr('art'); g.instanceCount = 0;
    // ort: Fuß, Richtung (Winkel um Y); bogen: Länge, Dicke am Fuß, Neigung am Fuß, Krümmung unten; art: Krümmung oben, Phase, Sorte (1 = Blut), Auflösung 0..1
    const O = attribute('ort', 'vec4'), B = attribute('bogen', 'vec4'), A = attribute('art', 'vec4'), v = uv().x, w = uv().y.mul(ZWEIPI), t = WASSER.zeit;
    const cos = x => sin(x.add(1.5708)), fest = k => select(abs(k).lessThan(0.02), float(0.02), k), bogen = (w0, k0, s) => { const k = fest(k0); return vec2(cos(w0).sub(cos(w0.add(k.mul(s)))), sin(w0.add(k.mul(s))).sub(sin(w0))).div(k); };
    const s1 = v.min(KNICK), s2 = max(v.sub(KNICK), 0), wm = B.z.add(fest(B.w).mul(KNICK)), wv = B.z.add(fest(B.w).mul(s1)).add(fest(A.x).mul(s2));
    const eben = bogen(B.z, B.w, s1).add(bogen(wm, A.x, s2)).mul(B.x), vor = vec3(sin(O.w), 0, cos(O.w)), quer = vec3(cos(O.w), 0, sin(O.w).negate());
    const schl = sin(v.mul(6).sub(t.mul(5)).add(A.y)).mul(v).mul(v).mul(B.x).mul(0.07).mul(float(1).sub(A.z.mul(0.85)));
    const mitte = O.xyz.add(vor.mul(eben.x)).add(vec3(0, 1, 0).mul(eben.y)).add(quer.mul(schl));
    const n1 = vor.mul(cos(wv)).sub(vec3(0, 1, 0).mul(sin(wv))), nor = n1.mul(cos(w)).add(quer.mul(sin(w)));
    const dick = B.y.mul(pow(max(float(1).sub(v.mul(0.985)), 0.001), 0.72)).mul(float(1).add(sin(v.mul(38).sub(t.mul(7)).add(A.y)).mul(0.05)).add(smoothstep(0.12, 0, v).mul(0.5)).add(sin(w.mul(3).add(v.mul(9)).add(A.y)).mul(0.2).mul(A.z)));   // Blut: gedrehte Grate wie eine Lanze
    const welt = mitte.add(nor.mul(dick)), vw = varying(welt), vn = varying(nor), vA = varying(A), vv = varying(v), vL = varying(B.x);
    const m = material(T.DoubleSide); m.depthWrite = true; m.vertexNode = clip(welt); const vorn = vornMaske(vw); if (vorn) m.maskNode = vorn;   // Handy: Arme zwischen Kamera und Held verdecken ihn nicht
    m.colorNode = Fn(() => {
      const F = sorte(vA.z), um = uv().y.mul(ZWEIPI), q = vec2(vv.mul(vL).mul(0.3).sub(t.mul(0.22)).add(vA.y), uv().y);
      const s = oberflaeche(normalize(vn), q, smoothstep(0.16, 0, vv).mul(0.8).add(0.06), float(0.92), null, { boden: true, ort: vw, wellig: 1.1, sorte: F });
      // Saugnäpfe: zwei Reihen auf der Innenseite, zur Spitze hin kleiner
      const innen = abs(um.sub(3.14159)).sub(3.14159).abs(), reihe = pow(vv, 0.75).mul(21), a = reihe.fract().sub(0.5).mul(2), d = length(vec2(a.mul(1.15), innen.sub(0.42).mul(3.4)));
      const napf = smoothstep(0.95, 0.7, d), loch = smoothstep(0.6, 0.35, d), ring = napf.mul(float(1).sub(loch.mul(0.75))).mul(smoothstep(0.02, 0.1, vv)).mul(smoothstep(1, 0.9, vv)).mul(float(1).sub(vA.z));
      const puls = pow(sin(vv.mul(5).sub(t.mul(6)).add(vA.y)).mul(0.5).add(0.5), 3), licht = mix(vec3(LEUCHT[0]), vec3(LEUCHT[1]), vA.z);
      const rand = pow(float(1).sub(abs(dot(normalize(vn), normalize(cameraPosition.sub(vw))))), 3);
      const schein = licht.mul(ring.mul(puls.mul(0.55).add(0.04)).add(rand.mul(smoothstep(1, 0.6, vv)).mul(puls.mul(0.3).add(0.05))));
      // Auflösen: das Netz frisst sich von der Spitze zum Fuß durch, der Arm zerfällt zu Wasser
      const da = smoothstep(vA.w.mul(1.5).sub(0.25), vA.w.mul(1.5), s.netz.add(float(1).sub(vv).mul(0.35)).add(0.001));
      T.TSL.Discard(da.lessThan(0.3));
      return vec4(s.farbe.mul(float(1).sub(napf.mul(0.5).mul(float(1).sub(vA.z)))).mul(mix(float(1), float(0.6), vA.z)).add(schein), 1);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; szene.add(this.mesh);
    this.arme = Array.from({ length: n }, () => ({ frei: true, p: new T.Vector3(), az: 0, L: 1, r: 0.1, w0: 0, k1: 0, k2: 0, ph: 0, blut: 0, weg: 0 }));
  }
  nimm() { const x = this.arme.find(a => a.frei); if (x) { x.frei = false; x.L = 0.01; x.weg = 0; x.ph = zuf() * 6.28; x.blut = blutJetzt(); } return x ?? null; }
  gib(x) { if (x) x.frei = true; }
  // Punkt auf dem Arm bei v (0 Fuß, 1 Spitze), ohne das seitliche Schlängeln
  punkt(x, v, ziel = new T.Vector3()) {
    const [a, b] = armBogen(x.w0, x.k1, Math.min(v, KNICK)), [c, d] = v > KNICK ? armBogen(x.w0 + x.k1 * KNICK, x.k2, v - KNICK) : [0, 0], h = (a + c) * x.L;
    return ziel.set(x.p.x + Math.sin(x.az) * h, x.p.y + (b + d) * x.L, x.p.z + Math.cos(x.az) * h);
  }
  schritt() {
    let i = 0;
    for (const x of this.arme) { if (x.frei) continue; this.a.setXYZW(i, x.p.x, x.p.y, x.p.z, x.az); this.b.setXYZW(i, Math.max(0.01, x.L), x.r, x.w0, x.k1); this.c.setXYZW(i++, x.k2, x.ph, x.blut, x.weg); }
    this.mesh.geometry.instanceCount = i; this.mesh.visible = i > 0; if (i) this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
  leeren() { for (const x of this.arme) x.frei = true; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }
}

export class Wasser {
  constructor(szene, o = {}) {
    EIGEN = o.eigen ?? null;
    this.straenge = Array.from({ length: o.straenge ?? 10 }, () => new Strang(szene));
    this.wellen = Array.from({ length: o.wellen ?? 4 }, () => new Welle(szene));
    this.strudel = Array.from({ length: o.strudel ?? 2 }, () => new Strudel(szene));
    this.kugeln = Array.from({ length: o.kugeln ?? 4 }, () => new Kugel(szene));
    for (const L of [this.straenge, this.wellen, this.strudel, this.kugeln]) for (const k of L) k.frei = true;
    this.naesse = new Naesse(szene, o.naesse ?? 14); this.kronen = new Spritzer(szene, 'krone', o.kronen ?? 64); this.schlaege = new Spritzer(szene, 'schlag', o.schlaege ?? 110);
    EIGEN = null; if (o.arme) this.arme = new Arme(szene, o.arme);
  }
  // sichtbar erst mit dem ersten form(), sonst blitzt die alte Form des letzten Einsatzes auf
  nimm(art) { const L = this[art]; const k = L.find(x => x.frei) || L[0]; k.frei = false; k.mesh.visible = false; standard(k.U); return k; }
  gib(k) { if (!k) return; k.frei = true; k.mesh.visible = false; }
  // dt Welt-Zeit, held Held-Zeit (läuft im Einfrieren weiter)
  schritt(dt, held = dt) { WASSER.zeit.value += dt; const z = WASSER.zeit.value * 1.05; SCHLAG.value.set(herzschlag(z), herzschlag(z - 0.2)); this.naesse.schritt(dt); this.kronen.schritt(dt, held); this.schlaege.schritt(dt, held); this.arme?.schritt(); }
  leeren() { for (const L of [this.straenge, this.wellen, this.strudel, this.kugeln]) for (const k of L) this.gib(k); this.naesse.leeren(); this.kronen.leeren(); this.schlaege.leeren(); this.arme?.leeren(); }
  // einmal zeichnen lassen, damit alle Shader vor dem ersten Einsatz gebaut sind
  vorwaermen() {
    const s = this.nimm('straenge'); s.form([new T.Vector3(0, -40, 0), new T.Vector3(0, -39, 0), new T.Vector3(0, -38, 0)], 0.1);
    const w = this.nimm('wellen'); w.form({ m: new T.Vector3(0, -40, 0), r: 1, h: 0.5 });
    const d = this.nimm('strudel'); d.form({ m: new T.Vector3(0, -40, 0), r: 1 });
    const k = this.nimm('kugeln'); k.form({ p: new T.Vector3(0, -40, 0), r: 0.3 });
    const tief = new T.Vector3(0, -40, 0); this.naesse.setzen({ p: tief, dauer: 0.01 }); this.kronen.setzen({ p: tief, dauer: 0.01 }); this.schlaege.setzen({ p: tief, dauer: 0.01 }); const arm = this.arme?.nimm(); arm?.p.copy(tief); this.schritt(0);
    return () => { this.arme?.gib(arm); this.gib(s); this.gib(w); this.gib(d); this.gib(k); };
  }
}
