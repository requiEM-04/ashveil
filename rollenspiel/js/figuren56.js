// Figuren 5.6: je Klasse eine eigene, fertige Figur (Haut, Kleidung, Haar) und ihre eigene Waffe, dazu Gegner und Leute aus demselben Bau.
// Skelett und Clips bleiben die des Helden, gewechselt werden nur die Netze (Held.kleiden). Fehlt eine Datei, bleibt die alte Figur stehen.
import * as T from 'drei';
import { figurDurchsicht } from './durchsicht.js?v=n0.135';
import { bildKleiner } from './handy_bilder.js?v=n0.135';
import { bilderKlein } from './modelle.js?v=n0.135';
import { elementBinden, elementSchritt, elementAblegen } from './element56.js?v=n0.135';
import { ELEMENT56, schrittVon } from './element56_daten.js?v=n0.135';

const FIGUREN = '../modelle/figuren56/', WAFFEN = '../modelle/waffen/';
// groesse: Anteil der Heldengröße; waffen: Waffe im Spiel -> Modell dieser Klasse.
// Je Element liegt eine eigene Fassung daneben: <datei>_<element>.glb und <waffe>_<element>56.glb (element56.js). Fehlt sie, gilt die Figur ohne Element.
export const FIGUR56 = {
  krieger: { datei: 'krieger', groesse: 1, waffen: { schwert: 'schwert56' } },
  schurke: { datei: 'schurkin', groesse: 0.94, waffen: { schwert: 'saebel56' } },
  schuetze: { datei: 'schuetze', groesse: 1, waffen: { muskete: 'muskete56' } },
  magier: { datei: 'magier', groesse: 1, waffen: { buch: 'buch56' } },
};

const KLINGE = 0.55;   // blanker Stahl spiegelt den hellen Himmel und stand als weißer Strich im Bild

// Licht auf bewegtem Stoff: Wo ein Kragen oder Umhang zwischen Arm und Rumpf hängt, drehen die Knochen die Normalen stärker als den Stoff.
// Hebt der Held den Arm, zeigen sie dort von der sichtbaren Fläche weg, und der Stoff wirkte braun, glatt und verschmiert.
// Darum wird eine Normale, die zu weit von der echten Fläche (aus den Nachbar-Bildpunkten) abweicht, zu ihr und zum Blick zurückgeholt.
// Der Blick ist dabei, weil die Fläche allein ihre Dreieckskanten zeigte. Heiler Stoff bleibt unverändert.
// Hängt am Namen des Werkstoffs statt an normalNode: Leute und Gegner sind Klone, und clone() nimmt eigene Knoten nicht mit.
const STOFF = 'Kleidung56', STOFF_MIN = 0.45;
let stoffNormale = null;
function stoffLicht() {
  if (stoffNormale) return stoffNormale;
  const { materialNormal, positionView, positionViewDirection, dot, float, max, normalize, cross, dFdx, dFdy } = T.TSL;
  const flaeche = normalize(cross(dFdx(positionView), dFdy(positionView)));
  const fehlt = max(float(0), float(STOFF_MIN).sub(dot(materialNormal, flaeche)));
  return stoffNormale = normalize(materialNormal.add(normalize(flaeche.add(positionViewDirection)).mul(fehlt)));
}
const normaleSonst = T.MeshStandardNodeMaterial.prototype.setupNormal;
T.MeshStandardNodeMaterial.prototype.setupNormal = function (builder) {
  return this.name === STOFF && this.normalMap && !this.normalNode ? stoffLicht() : normaleSonst.call(this, builder);
};
// eigener Schlüssel, sonst teilt sich der Stoff das fertige Programm mit gleich gebauten Werkstoffen wie der Haut
for (const art of [T.MeshStandardMaterial, T.MeshStandardNodeMaterial]) {
  const schluessel = art.prototype.customProgramCacheKey;
  art.prototype.customProgramCacheKey = function () { return schluessel.call(this) + (this.name === STOFF ? '|stoff' : ''); };
}

const lager = new Map();
const holen = (loader, url) => { if (!lager.has(url)) lager.set(url, loader.loadAsync(url).catch(e => { lager.delete(url); console.warn('Figur 5.6 fehlt:', url, e); return null; })); return lager.get(url); };

// Haar und Bart sind Strähnen mit ausgestanzten Rändern. In den kleinen Bildstufen der Textur mittelt sich die Deckung unter die Grenze,
// auf ein paar Meter fiele der Bart weg. Darum eigene Stufen: jede so angehoben, dass gleich viel Fläche deckt wie im vollen Bild.
function haarStufen(m) {
  const t = m.map, bild = t?.image;
  if (!m.alphaTest || !bild?.width || t.isDataTexture) return;
  try {
    const c = document.createElement('canvas'); let b = c.width = bild.width, h = c.height = bild.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bild, 0, 0);
    let d = g.getImageData(0, 0, b, h).data;
    const grenze = m.alphaTest * 255, stufen = [];
    let deckt = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > grenze) deckt++;
    deckt /= b * h;
    stufen.push({ data: new Uint8Array(d.buffer.slice(0)), width: b, height: h });
    while (b > 1 || h > 1) {
      const B = Math.max(1, b >> 1), H = Math.max(1, h >> 1), n = new Uint8Array(B * H * 4), zahl = new Uint32Array(256);
      for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) for (let k = 0; k < 4; k++) {
        const x2 = Math.min(b - 1, 2 * x + 1), y2 = Math.min(h - 1, 2 * y + 1);
        n[(y * B + x) * 4 + k] = (d[(2 * y * b + 2 * x) * 4 + k] + d[(2 * y * b + x2) * 4 + k] + d[(y2 * b + 2 * x) * 4 + k] + d[(y2 * b + x2) * 4 + k] + 2) >> 2;
      }
      d = n; b = B; h = H;
      for (let i = 3; i < n.length; i += 4) zahl[n[i]]++;
      let a = 255, summe = zahl[255]; while (a > 1 && summe < deckt * B * H) summe += zahl[--a];   // Deckkraft, ab der gleich viel Fläche deckt
      const f = Math.min(4, Math.max(1, grenze / a)), aus = n.slice();
      if (f > 1) for (let i = 3; i < aus.length; i += 4) aus[i] = Math.min(255, aus[i] * f);
      stufen.push({ data: aus, width: B, height: H });
    }
    const neu = new T.DataTexture(stufen[0].data, bild.width, bild.height, T.RGBAFormat);
    neu.mipmaps = stufen; neu.generateMipmaps = false; neu.colorSpace = t.colorSpace; neu.flipY = false;
    neu.wrapS = t.wrapS; neu.wrapT = t.wrapT; neu.channel = t.channel; neu.magFilter = T.LinearFilter; neu.minFilter = T.LinearMipmapLinearFilter; neu.anisotropy = LEICHT ? 1 : 4; neu.needsUpdate = true;
    m.map = neu; t.dispose(); c.width = c.height = 0;
  } catch (e) { console.warn('Haarstufen:', e); }
}

// Stufe „leicht“: kleinere Bilder für Kleidung, Haut und Waffen. Bei 810 Bildzeilen ist der Held rund 400 Punkte hoch, die vollen 2048 sieht
// dort niemand, sie kosten nur Grafikspeicher (je Figur bis 70 MB). Haare behalten ihre Bilder (eigene Stufen, siehe oben).
let LEICHT = false;
const BILDER = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
export const figurenStufe = stufe => { LEICHT = stufe === 'leicht'; bilderKlein(LEICHT); };
async function verkleinern(szene, kante) {
  const bilder = new Map();
  szene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!m.alphaTest) for (const k of BILDER) if (m[k]?.image?.width) bilder.set(m[k], m[k].image); });
  await Promise.all([...bilder].map(async ([t, bild]) => {
    const f = kante(bild.width) / bild.width;
    if (f >= 1) return;
    try {
      const klein = HANDY?.an ? await bildKleiner(bild, Math.round(Math.max(bild.width, bild.height) * f)) : await createImageBitmap(bild, { resizeWidth: Math.round(bild.width * f), resizeHeight: Math.round(bild.height * f), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      if (klein) { t.image = klein; t.needsUpdate = true; }
    } catch (e) { /* bleibt groß */ }
  }));
}
// auf dem Handy kommen die Bilder schon klein an (handy_bilder.js), Gegner und Leute noch eine Stufe kleiner
const HANDY = globalThis.HANDY;
const HELD_KANTE = w => Math.min(w, 1024), GEGNER_KANTE = w => HANDY?.an ? Math.min(w, HANDY.werte.gegner) : Math.min(w, w > 1024 ? 768 : w > 768 ? 512 : w);   // 768: die kleine Fassung eines großen Bildes

// Große Gegner mit eigenem Modell (riese.js, glockenleib.js): auf „leicht“ höchstens 1024 je Bild (der Siegelkoloss kostete sonst 90 MB)
export const grosserKleiner = szene => LEICHT ? verkleinern(szene, HELD_KANTE) : null;

/** Figur aus modelle/figuren56/ auf einen Helden oder Klon setzen; false, wenn die Datei fehlt */
export async function figurAnziehen(loader, held, datei, groesse = 1, kante = GEGNER_KANTE) {
  const g = await holen(loader, FIGUREN + datei + '.glb');
  if (!g) return false;
  if (LEICHT) await (g.klein ??= verkleinern(g.scene, kante));
  if (!g.haarFertig) { g.haarFertig = true; g.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { haarStufen(m); figurDurchsicht(m); } }); }
  held.kleiden(g);
  held.skala56 ??= held.skala;
  held.skala = held.skala56 * groesse;
  held.breiteSetzen(1);
  return true;
}

// Dateien einer Klasse im Element (ohne Element: die Grundfigur)
const figurDatei = (klasse, element) => (FIGUR56[klasse] || FIGUR56.krieger).datei + (ELEMENT56[element] ? '_' + ELEMENT56[element] : '');
const waffenDatei = (modell, element) => WAFFEN + (ELEMENT56[element] ? modell.replace(/56$/, '_' + ELEMENT56[element] + '56') : modell) + '.glb';
// Im Speicher bleibt nur, was jemand trägt: Von den 24 Figuren sind höchstens vier zugleich zu sehen. Schwache Verweise, sonst hielte
// die Liste nach einem Inselwechsel den alten Helden samt Welt fest
const traeger = new Set();
function ablegen(held, neu) {
  const alt = held.dateien56 || []; held.dateien56 = neu;
  if (!alt.length) traeger.add(new WeakRef(held));
  for (const r of traeger) if (!r.deref()) traeger.delete(r);
  for (const url of alt) {
    if ([...traeger].some(r => r.deref()?.dateien56?.includes(url))) continue;
    const g = lager.get(url); lager.delete(url);
    g?.then(d => d?.scene.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [].concat(o.material)) { for (const k of BILDER) m[k]?.dispose(); m.dispose(); } }));
  }
}

/** Liegt die Figur dieser Klasse vor? Dann braucht der alte Körper keine Kleidung: sie würde vor dem ersten Bild wieder ausgezogen. */
export const figurDa = async (loader, klasse, element) => !!(await holen(loader, FIGUREN + figurDatei(klasse, element) + '.glb') || await holen(loader, FIGUREN + figurDatei(klasse) + '.glb'));

/** Figur und Waffe einer Klasse im Element anziehen, so weit gewachsen, wie es die Stufe verlangt. Mehrfach hintereinander gerufen gilt der letzte Aufruf. */
export async function klasseAnziehen(loader, held, klasse, element = held.element56, stufe = held.stufe56) {
  const f = FIGUR56[klasse];
  if (!f) return false;
  held.stufe56 = stufe; held.lader56 = loader;
  const datei = figurDatei(klasse, element);
  if (held.tracht56 === datei) { elementSchritt(held, schrittVon(stufe)); return false; }
  held.tracht56 = datei; held.klasse56 = klasse; held.element56 = element;
  const urls = [FIGUREN + datei + '.glb', ...Object.values(f.waffen).map(m => waffenDatei(m, element))];
  const da = (await Promise.all(urls.map(u => holen(loader, u))))[0];
  if (held.tracht56 !== datei) return false;
  const neu = await figurAnziehen(loader, held, da ? datei : f.datei, f.groesse, HELD_KANTE);
  if (held.tracht56 !== datei) return false;
  held.haende(klasse);
  elementAblegen(held); elementBinden(held, false); elementSchritt(held, schrittVon(held.stufe56), true);
  await waffenAnziehen(loader, held);
  if (held.tracht56 === datei) ablegen(held, urls);
  return neu;
}

/** Element und Stufe eines angezogenen Helden (Aufstieg, anderes Element). Gleiches Element: ohne Laden und ohne neuen Shader, das Neue wächst heran */
export const elementStufe = (held, element, stufe) => held.klasse56 ? klasseAnziehen(held.lader56, held, held.klasse56, element, stufe) : (held.element56 = element, held.stufe56 = stufe, false);

/** Waffen der angezogenen Klasse; auch später rufen, wenn der Held seine Waffen erst danach bekommt */
export async function waffenAnziehen(loader, held) {
  const tracht = held.tracht56;
  for (const [name, m] of Object.entries(FIGUR56[held.klasse56]?.waffen || {})) {
    const g = held.waffen[name] && (await holen(loader, waffenDatei(m, held.element56)) || await holen(loader, WAFFEN + m + '.glb'));
    if (!g || held.tracht56 !== tracht) continue;
    if (LEICHT && ELEMENT56[held.element56]) await (g.klein ??= verkleinern(g.scene, w => Math.min(w, 512)));
    if (held.tracht56 === tracht) waffeTauschen(held, name, g.scene);
  }
  held.waffenVor(); elementBinden(held);
}

/** Sichtbares Modell einer Waffe ersetzen; der Knoten selbst (Halter, Umhängen, Größe) bleibt derselbe */
export function waffeTauschen(held, name, szene) {
  const w = held.waffen[name];
  if (!w) return;
  const neu = szene.clone(true);
  neu.traverse(o => { if (o.isMesh) { figurDurchsicht(o.material); o.castShadow = true; o.receiveShadow = true; if (/^(schwert|saebel)56/.test(o.material.name)) o.material.color.setScalar(KLINGE); } });
  // Das Buch hängt geschlossen am Gürtel: dort liegt es in einer Hülle, die Lage und Größe trägt. Das offene Buch in der Hand bleibt.
  let ziel = w.obj;
  if (name === 'buch') { if (w.halter.parent?.name !== 'Hips' || !w.obj.children[0]) return; ziel = w.obj.children[0]; }
  ziel.clear();
  ziel.add(...neu.children);
}
