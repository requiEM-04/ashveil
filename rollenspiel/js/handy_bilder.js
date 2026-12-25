// Bilder auf dem Handy (handy.js): kleiner auspacken, nach dem Hochladen freigeben.
// 1. Alles, was über three geladen wird (GLTFLoader, TextureLoader), kommt höchstens in der Kantenlänge der Sparstufe in den Speicher,
//    nie mehr als zwei Bilder zugleich: das volle Bild steht nur für einen Augenblick.
// 2. Liegt ein Bild auf der Grafikkarte, wird das ausgepackte Bild geschlossen (sonst steht jedes Bild doppelt im Speicher). Zurück bleibt
//    ein Stumpf mit der Größe und der gepackten Datei; braucht three das Bild nach einem Inselwechsel noch einmal, wird es neu ausgepackt.
import * as T from 'drei';

const H = globalThis.HANDY, AN = !!H?.an;
// Karten mit Messwerten (Bodenmaske, Bewuchs) dürfen nicht kleiner werden; Sammelbilder mit vielen Teilen behalten die doppelte Kante
const kanteVon = url => /maske|_bewuchs/.test(url) ? Infinity : /laub(_k)?\.webp|bewuchs\.webp/.test(url) && !/boden\//.test(url) ? H.werte.bild * 2 : /boden\//.test(url) ? H.werte.boden : H.werte.bild;

// Breite und Höhe aus dem Dateikopf (WebP, PNG, JPEG), ohne auszupacken
async function masse(blob) {
  const d = new DataView(await blob.slice(0, 65536).arrayBuffer()), n = d.byteLength;
  if (n > 30 && d.getUint32(0) === 0x52494646 && d.getUint32(8) === 0x57454250) {
    const art = d.getUint32(12), u24 = i => d.getUint8(i) | d.getUint8(i + 1) << 8 | d.getUint8(i + 2) << 16;
    if (art === 0x56503858) return [u24(24) + 1, u24(27) + 1];
    if (art === 0x5650384c) { const b = d.getUint32(21, true); return [(b & 16383) + 1, (b >>> 14 & 16383) + 1]; }
    return [d.getUint16(26, true) & 16383, d.getUint16(28, true) & 16383];
  }
  if (n > 24 && d.getUint32(0) === 0x89504e47) return [d.getUint32(16), d.getUint32(20)];
  if (n > 4 && d.getUint16(0) === 0xffd8) for (let i = 2; i + 9 < n;) {
    const m = d.getUint8(i + 1);
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [d.getUint16(i + 7), d.getUint16(i + 5)];
    i += 2 + d.getUint16(i + 2);
  }
  return null;
}

// höchstens zwei Bilder zugleich auspacken
let laeuft = 0; const wartet = [];
async function anDerReihe(f) {
  if (laeuft >= 2) await new Promise(r => wartet.push(r));
  laeuft++;
  try { return await f(); } finally { laeuft--; wartet.shift()?.(); }
}

const HERKUNFT = new WeakMap();   // ausgepacktes Bild → { blob, kante, wahl }
async function auspacken(blob, kante, wahl = {}) {
  return anDerReihe(async () => {
    const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...wahl }, m = kante < Infinity ? await masse(blob).catch(() => null) : null;
    const f = m ? kante / Math.max(...m) : 1;
    let b;
    if (f < 1) b = await createImageBitmap(blob, { ...o, resizeWidth: Math.max(1, Math.round(m[0] * f)), resizeHeight: Math.max(1, Math.round(m[1] * f)), resizeQuality: 'medium' });
    else b = await createImageBitmap(blob, o);
    HERKUNFT.set(b, { blob, kante, wahl });
    return b;
  });
}
/** Bilddatei holen und in höchstens kante Bildpunkten Kantenlänge auspacken */
export async function bildHolen(url, kante = kanteVon(url), wahl) {
  const r = await fetch(url); if (!r.ok) throw new Error(url.replace(/.*\//, '') + ' ' + r.status);
  return auspacken(await r.blob(), kante, wahl);
}
/** Schon ausgepacktes Bild noch einmal kleiner auspacken (Gegner und Leute kleiner als der Held); das große wird geschlossen */
export async function bildKleiner(bild, kante) {
  const h = HERKUNFT.get(bild) || (bild.stumpf && bild.herkunft); if (!h) return null;
  const neu = await auspacken(h.blob, kante, h.wahl);
  bild.close?.();
  return neu;
}

if (AN) {
  T.ImageBitmapLoader.prototype.load = function (url, ja, _, nein) {
    url = this.manager.resolveURL((this.path || '') + url);
    this.manager.itemStart(url);
    return bildHolen(url, undefined, this.options.imageOrientation ? { imageOrientation: this.options.imageOrientation } : undefined)
      .then(b => { ja?.(b); return b; }, e => { this.manager.itemError(url); nein?.(e); })
      .finally(() => this.manager.itemEnd(url));
  };
  T.TextureLoader.prototype.load = function (url, ja, _, nein) {
    const t = new T.Texture();
    url = this.manager.resolveURL((this.path || '') + url);
    this.manager.itemStart(url);
    bildHolen(url).then(b => { t.image = b; t.needsUpdate = true; ja?.(t); }, e => { this.manager.itemError(url); nein ? nein(e) : console.warn('Bild fehlt:', e.message); })
      .finally(() => this.manager.itemEnd(url));
    return t;
  };
}

// Nach dem Hochladen freigeben. r: Renderer (three r187); fehlt die innere Stelle nach einem Update von three, bleibt alles wie vorher
export function bilderFreigeben(r) {
  const X = r._textures;
  if (!AN || typeof X?.updateTexture !== 'function') return;
  const alt = X.updateTexture, oben = new Map();   // Quelle → Zeitpunkt des Hochladens
  const neuAuspacken = (t, h, wahl) => {
    if (t._packtAus) return; t._packtAus = true;
    auspacken(h.blob, h.kante, wahl).then(b => { t.source.data?.close?.(); t.source.data = b; t.needsUpdate = true; }).catch(e => console.warn('Bild fehlt:', e.message)).finally(() => { t._packtAus = false; });
  };
  X.updateTexture = function (t, o) {
    const b = t.source?.data, D = this.get(t);
    if (!b || (D.initialized === true && D.version === t.version)) return alt.call(this, t, o);
    if (b.stumpf) {   // Bild ist schon freigegeben, three will es aber neu (nach einem Inselwechsel): kurz leer, dann wieder da
      neuAuspacken(t, b.herkunft, b.herkunft.wahl);
      t.version = 0;
      return alt.call(this, t, o);
    }
    const h = HERKUNFT.get(b);
    if (h && t.flipY) {   // ausgepackte Bilder dreht die Grafikkarte nicht um: gleich umgedreht auspacken
      t.flipY = false; neuAuspacken(t, h, { ...h.wahl, imageOrientation: 'flipY' });
      t.version = 0;
      return alt.call(this, t, o);
    }
    const e = alt.call(this, t, o);
    if (h) { oben.set(t.source, performance.now()); planen(); }
    return e;
  };
  let geplant = false;
  const planen = () => { if (!geplant) { geplant = true; setTimeout(fegen, 700); } };
  function fegen() {
    geplant = false;
    const jetzt = performance.now();
    for (const [q, t] of oben) {
      if (jetzt - t < 500) continue;
      oben.delete(q);
      const b = q.data, h = b && HERKUNFT.get(b); if (!h) continue;
      q.data = { width: b.width, height: b.height, stumpf: true, herkunft: h };
      b.close();
    }
    if (oben.size) planen();
  }
}
