// Wald: Eiche, Buche, Tanne, Totbaum mit zwei Detailstufen, Felsen, Totholz, Bodendecker.
// Bäume (baum_*.glb) bringen keine Bilder mit: Rinde kommt aus werkstoffe.js, alles Laub aus einem Bild (wald/laub.webp).
// Die Karte legt nur Plätze fest (gleich für beide Spieler zu zweit); hier wird geladen und je Sorte, Stufe und Netz
// ein InstancedMesh gebaut (ein Zeichenaufruf je Netz, egal wie viele Bäume). Detailstufe je Baum nach Abstand zur Kamera,
// alle 0,25 s neu verteilt. Die Kollision setzt die Karte (lichtung.js), damit sie auch ohne geladenen Bausatz stimmt.
import * as T from 'drei';
import { SICHT } from './sicht.js?v=n0.118';
import { durchsicht } from './durchsicht.js?v=n0.118';
import { laubLicht } from './himmel.js?v=n0.118';
import { werkstoffe } from './werkstoffe.js?v=n0.118';
import { SCHATTEN_EBENE } from './grafik.js?v=n0.118';

const WALD = new URL('../../modelle/wald/', import.meta.url).href;
const SORTEN = ['eiche', 'buche', 'tanne', 'tot'];

// alle Netze eines Knotens in seinem eigenen Raum (Knoten selbst ohne Lage)
function netze(knoten) {
  const out = [];
  knoten.updateMatrixWorld(true);
  const inv = knoten.matrixWorld.clone().invert();
  knoten.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)); out.push({ name: o.name, geo: g, mat: o.material }); } });
  return out;
}
// Laub- und Graskarten: beide Seiten mit der Normale aus der Datei beleuchten (Laub: aus jedem Kronenballen nach außen, Gras: nach
// oben). Sonst wird jede Rückseite schwarz.
const KARTEN = new Map();
let LAUB = null;          // Bild für alles Baumlaub
// Wind: das Laub schwankt um ein paar Zentimeter, benachbarte Zweige versetzt; die Schattenform schwankt mit
function windNode() {
  const { positionLocal: q, vec3, sin, time } = T.TSL, f = q.x.mul(0.31).add(q.z.mul(0.27)), s1 = sin(time.mul(0.9).add(f)), s2 = sin(time.mul(2.3).add(f.mul(3.1)).add(q.y.mul(0.8)));
  return q.add(vec3(s1.mul(0.07).add(s2.mul(0.035)), s2.mul(0.03), s1.mul(0.04).sub(s2.mul(0.03))));
}
function karte(alt, schwelle) {
  if (KARTEN.has(alt)) return KARTEN.get(alt);
  const { normalViewGeometry, positionView, positionWorld, varying, vec3, float, mix, smoothstep, sin } = T.TSL;
  const laub = /_laub$/.test(alt.name) && !alt.map;
  const m = new T.MeshStandardNodeMaterial({ map: laub ? LAUB : alt.map, alphaTest: schwelle, side: T.DoubleSide, roughness: alt.roughness ?? 0.85, metalness: 0, vertexColors: alt.vertexColors });
  m.normalNode = normalViewGeometry;
  m.name = alt.name;
  laubLicht(m);
  if (laub) {
    // In den kleinen Mipmap-Stufen verwischen Blätter und Lücken: die Schwelle sinkt mit dem Abstand, sonst werden ferne Kronen kahl
    m.alphaTestNode = mix(float(0.45), float(0.2), smoothstep(8, 90, positionView.z.negate()));
    // Jeder Baum in etwas anderem Ton (nach dem Ort, ohne eigene Daten je Baum): mal grüner, mal rostiger
    const p = positionWorld, w = varying(sin(p.x.mul(0.19).add(p.z.mul(0.07))).mul(sin(p.z.mul(0.17).sub(p.x.mul(0.05)).add(1.7))).mul(0.5).add(0.5));
    m.colorNode = (m.colorNode ?? T.TSL.materialColor).mul(T.TSL.vec4(mix(vec3(0.70, 0.80, 0.74), vec3(0.94, 0.78, 0.68), w), 1));
    // Tiefe in der Krone (Eckfarben: innen dunkel, Spitzen hell) stärker werten, sonst stehen ferne Tannen als gleichmäßig grüne Wand da
    m.colorNode = m.colorNode.mul(T.TSL.vec4(vec3(T.TSL.vertexColor().r.mul(1.25).add(0.12)), 1));
    m.positionNode = windNode();
  }
  KARTEN.set(alt, m);
  return m;
}
let WURF = null;          // Material aller Schattenformen
const wurfMaterial = () => WURF ||= Object.assign(new T.MeshBasicNodeMaterial({ map: LAUB, alphaTest: 0.35, side: T.DoubleSide, name: 'wald_schatten' }), { positionNode: windNode() });
const SCHWELLE = { bodendecker: 0.28 };
const material = mat => mat.alphaTest > 0 ? karte(mat, SCHWELLE[mat.name] ?? 0.4) : mat;
function instanzen(geo, mat, n, { schatten = true, empfang = true } = {}) {
  const m = new T.InstancedMesh(geo, mat, Math.max(1, n));
  m.count = 0; m.castShadow = schatten; m.receiveShadow = empfang;
  m.frustumCulled = false;   // Bäume stehen über die ganze Karte verteilt; die Hülle je Netz wäre ohnehin fast alles
  return m;
}
const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), achse = new T.Vector3(0, 1, 0);
const matrix = (x, y, z, dreh, gr, gy = gr) => m4.compose(p.set(x, y, z), q.setFromAxisAngle(achse, dreh), s.set(gr, gy, gr));

export class Wald {
  // plaetze: { baeume: [{x, y, z, sorte, dreh, gr}], felsen: [{x, y, z, r, dreh, art}], holz: [{x, y, z, dreh, gr, art}], boden: [{x, y, z, dreh, gr, art}] }
  constructor(gruppe, welt, plaetze, { stufe = 'mittel' } = {}) {
    Object.assign(this, { gruppe, welt, plaetze });
    this.nah = stufe === 'leicht' ? 26 : stufe === 'hoch' ? 70 : 40;   // bis hier volle Detailstufe
    this.schattenAb = this.nah;                                        // bis hier werfen Bäume Schatten (elbfurt.js setzt es kürzer)
    this.mal = 0; this.letzt = new T.Vector3(1e9, 0, 0);
    this.sorten = {};
  }

  async laden(loader) {
    const lade = n => loader.loadAsync(WALD + n + '.glb').then(g => { werkstoffe(g.scene, 'wald'); return g; }), P = this.plaetze;
    const laub = LAUB ? null : new T.TextureLoader().loadAsync(WALD + 'laub.webp').then(t => { t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; LAUB = t; });
    const [baeume, felsen, holz, boden] = await Promise.all([Promise.all(SORTEN.map(n => lade('baum_' + n))), lade('wald_felsen'), lade('wald_totholz'), P.boden?.length ? lade('wald_boden') : null, laub]);
    // ---------- Bäume ----------
    SORTEN.forEach((sorte, i) => {
      const liste = P.baeume.filter(b => b.sorte === sorte);
      const stufen = [0, 1].map(k => {
        const knoten = baeume[i].scene.getObjectByName(`${sorte}_LOD${k}`);
        // Laub nach allem Festen und von nah nach fern zeichnen: was dahinter liegt, fällt früh weg
        return knoten ? netze(knoten).map(n => { const m = instanzen(n.geo, material(n.mat), liste.length, { schatten: false }); durchsicht(m.material); if (/_laub$/.test(n.mat.name)) m.renderOrder = 10 + k; this.gruppe.add(m); return m; }) : [];
      });
      // Schatten wirft eine eigene einfache Form (Holz und Laub in einem Netz) auf der Schatten-Ebene, die Kamera zeichnet sie nicht mit
      const w = baeume[i].scene.getObjectByName(sorte + '_SCHATTEN');
      const wurf = w ? netze(w).map(n => { const m = instanzen(n.geo, wurfMaterial(), liste.length, { empfang: false }); m.layers.set(SCHATTEN_EBENE); this.gruppe.add(m); return m; }) : [];
      // Halbmesser der Krone (aus der vollen Stufe) für die Sichtprüfung
      let r = 6, hy = 6;
      for (const m of stufen[0]) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); r = Math.max(r, g.boundingSphere.radius + Math.hypot(g.boundingSphere.center.x, g.boundingSphere.center.z)); hy = Math.max(hy, g.boundingSphere.center.y); }
      this.sorten[sorte] = { liste, stufen, wurf, r, hy };
    });
    // ---------- Felsen, Totholz, Bodendecker: je Art ein InstancedMesh (Instanzen außer Sicht fallen weg wie bei den Bäumen) ----------
    this.teile = [];
    const teile = (gltf, liste, o = {}) => {
      const arten = {};
      for (const t of liste) (arten[t.art] ||= []).push(t);
      for (const [art, l] of Object.entries(arten)) {
        const knoten = gltf.scene.getObjectByName(art); if (!knoten) continue;
        const ms = [];
        let r = 0.5, hy = 0;
        for (const n of netze(knoten)) {
          const m = instanzen(n.geo, material(n.mat), l.length, o);
          if (!n.geo.boundingSphere) n.geo.computeBoundingSphere();
          r = Math.max(r, n.geo.boundingSphere.radius + Math.hypot(n.geo.boundingSphere.center.x, n.geo.boundingSphere.center.z)); hy = Math.max(hy, n.geo.boundingSphere.center.y);
          this.gruppe.add(m); ms.push(m);
        }
        for (const t of l) { matrix(t.x, t.y, t.z, t.dreh, t.gr, t.gy ?? t.gr); t._mat = m4.toArray(new Float32Array(16)); }
        if (ms.length) this.teile.push({ ms, l, r, hy, schatten: o.schatten !== false });
      }
    };
    teile(felsen, P.felsen);
    teile(holz, P.holz, { schatten: false });
    if (boden) teile(boden, P.boden, { schatten: false });
    this.bild(new T.Vector3(0, 0, 0), true);
    return this;
  }

  // Detailstufe je Baum nach Abstand zur Kamera, nur im Sichtfeld (sicht.js); die Schattenformen naher Bäume immer: sie werfen
  // Schatten auch von hinten ins Bild. Neu verteilt wird auch, wenn sich der Blick dreht (SICHT.stand).
  bild(kp, sofort = false) {
    if (!sofort && (this.mal += 1) % 15 && this.letzt.distanceToSquared(kp) < 25 && this.sichtStand === SICHT.stand) return;
    this.letzt.copy(kp); this.sichtStand = SICHT.stand;
    const N2 = this.nah * this.nah, W2 = this.schattenAb * this.schattenAb;
    for (const { liste, stufen, wurf, r, hy } of Object.values(this.sorten)) {
      const n = [0, 0]; let w = 0;
      for (const b of liste) {
        if (!SICHT.drin(b.x, b.y, b.z, r * b.gr)) continue;
        const d2 = (b.x - kp.x) ** 2 + (b.z - kp.z) ** 2, k = d2 < N2 ? 0 : 1, sicht = SICHT.sieht(b.x, b.y + hy * b.gr, b.z, r * b.gr);
        if (d2 >= W2 && !sicht) continue;
        if (!b._mat) { matrix(b.x, b.y, b.z, b.dreh, b.gr); b._mat = m4.toArray(new Float32Array(16)); }
        if (d2 < W2) { for (const m of wurf) m.instanceMatrix.array.set(b._mat, w * 16); w++; }
        if (!sicht) continue;
        for (const m of stufen[k]) m.instanceMatrix.array.set(b._mat, n[k] * 16);
        n[k]++;
      }
      stufen.forEach((ms, k) => { for (const m of ms) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; } });
      for (const m of wurf) { m.count = w; m.instanceMatrix.needsUpdate = true; }
    }
    // Felsen, Totholz, Bodendecker: Schattenwerfer im Schattenbereich immer, sonst nur im Sichtfeld
    const S2 = TEIL_SCHATTEN * TEIL_SCHATTEN;
    for (const { ms, l, r, hy, schatten } of this.teile || []) {
      let n = 0;
      for (const t of l) {
        if (!SICHT.drin(t.x, t.y, t.z, r * t.gr)) continue;
        if (!(schatten && (t.x - kp.x) ** 2 + (t.z - kp.z) ** 2 < S2) && !SICHT.sieht(t.x, t.y + hy * t.gr, t.z, r * t.gr)) continue;
        for (const m of ms) m.instanceMatrix.array.set(t._mat, n * 16);
        n++;
      }
      for (const m of ms) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    }
  }
}
const TEIL_SCHATTEN = 42;   // der Sonnenschatten reicht 32 m um den Helden, die Kamera steht dahinter
