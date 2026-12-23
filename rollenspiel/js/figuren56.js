// Figuren 5.6: je Klasse eine eigene, fertige Figur (Haut, Kleidung, Haar) und ihre eigene Waffe, dazu Gegner und Leute aus demselben Bau.
// Skelett und Clips bleiben die des Helden, gewechselt werden nur die Netze (Held.kleiden). Fehlt eine Datei, bleibt die alte Figur stehen.
import * as T from 'drei';
import { figurDurchsicht } from './durchsicht.js?v=n0.118';

const FIGUREN = '../modelle/figuren56/', WAFFEN = '../modelle/waffen/';
// groesse: Anteil der Heldengröße; waffen: Waffe im Spiel -> Modell dieser Klasse
export const FIGUR56 = {
  krieger: { datei: 'krieger', groesse: 1, waffen: { schwert: 'schwert56' } },
  schurke: { datei: 'schurkin', groesse: 0.94, waffen: { schwert: 'saebel56' } },
  schuetze: { datei: 'schuetze', groesse: 1, waffen: { muskete: 'muskete56' } },
  magier: { datei: 'magier', groesse: 1, waffen: { buch: 'buch56' } },
};

const KLINGE = 0.55;   // blanker Stahl spiegelt den hellen Himmel und stand als weißer Strich im Bild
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
    m.map = neu; t.dispose();
  } catch (e) { console.warn('Haarstufen:', e); }
}

// Stufe „leicht“: kleinere Bilder für Kleidung, Haut und Waffen. Bei 810 Bildzeilen ist der Held rund 400 Punkte hoch, die vollen 2048 sieht
// dort niemand, sie kosten nur Grafikspeicher (je Figur bis 70 MB). Haare behalten ihre Bilder (eigene Stufen, siehe oben).
let LEICHT = false;
export const figurenStufe = stufe => { LEICHT = stufe === 'leicht'; };
async function verkleinern(szene, kante) {
  const bilder = new Map();
  szene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!m.alphaTest) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k]?.image?.width) bilder.set(m[k], m[k].image); });
  await Promise.all([...bilder].map(async ([t, bild]) => {
    const f = kante(bild.width) / bild.width;
    if (f >= 1) return;
    try {
      const klein = await createImageBitmap(bild, { resizeWidth: Math.round(bild.width * f), resizeHeight: Math.round(bild.height * f), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      t.image = klein; t.needsUpdate = true;
    } catch (e) { /* bleibt groß */ }
  }));
}
const HELD_KANTE = w => Math.min(w, 1024), GEGNER_KANTE = w => Math.min(w, w > 1024 ? 768 : 512);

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

/** Liegt die Figur dieser Klasse vor? Dann braucht der alte Körper keine Kleidung: sie würde vor dem ersten Bild wieder ausgezogen. */
export const figurDa = async (loader, klasse) => !!await holen(loader, FIGUREN + (FIGUR56[klasse] || FIGUR56.krieger).datei + '.glb');

/** Figur und Waffe einer Klasse anziehen. Mehrfach hintereinander gerufen gilt der letzte Aufruf. */
export async function klasseAnziehen(loader, held, klasse) {
  const f = FIGUR56[klasse];
  if (!f || held.klasse56 === klasse) return false;
  held.klasse56 = klasse;
  await Promise.all([holen(loader, FIGUREN + f.datei + '.glb'), ...Object.values(f.waffen).map(m => holen(loader, WAFFEN + m + '.glb'))]);
  if (held.klasse56 !== klasse) return false;
  const neu = await figurAnziehen(loader, held, f.datei, f.groesse, HELD_KANTE);
  await waffenAnziehen(loader, held);
  return neu;
}

/** Waffen der angezogenen Klasse; auch später rufen, wenn der Held seine Waffen erst danach bekommt */
export async function waffenAnziehen(loader, held) {
  const klasse = held.klasse56;
  for (const [name, m] of Object.entries(FIGUR56[klasse]?.waffen || {})) {
    const g = held.waffen[name] && await holen(loader, WAFFEN + m + '.glb');
    if (g && held.klasse56 === klasse) waffeTauschen(held, name, g.scene);
  }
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
