// Bilder auf dem Handy (handy.js): kleiner auspacken, nach dem Hochladen freigeben.
// 1. Alles, was über three geladen wird (GLTFLoader, TextureLoader), kommt höchstens in der Kantenlänge der Sparstufe in den Speicher,
//    nie mehr als zwei Bilder zugleich: das volle Bild steht nur für einen Augenblick.
// 2. Liegt ein Bild auf der Grafikkarte, wird das ausgepackte Bild geschlossen (sonst steht jedes Bild doppelt im Speicher). Zurück bleibt
//    ein Stumpf mit der Größe und der gepackten Datei; braucht three das Bild nach einem Inselwechsel noch einmal, wird es neu ausgepackt.
// 3. Safari rechnet beim Auspacken (createImageBitmap) die Farbe mal Deckung, auch mit premultiplyAlpha: 'none'. Wo die Deckung 0 ist, bleibt
//    Schwarz: Die Bodenmasken verloren Schlamm und Gras (alles lag unter Laub), Blätter und Gräser bekamen dunkle Ränder. Darum gehen die
//    Masken als Bild-Element auf die Grafikkarte, und ausgeschnittene Bilder bekommen unter den Löchern die Farbe der Umgebung zurück.
import * as T from 'drei';

const H = globalThis.HANDY, AN = !!H?.an;
// Karten mit Messwerten (Bodenmaske, Bewuchs) dürfen nicht kleiner werden; Sammelbilder mit vielen Teilen behalten die doppelte Kante
const kanteVon = url => /maske|_bewuchs/.test(url) ? Infinity : /laub(_k)?\.webp|bewuchs\.webp/.test(url) && !/boden\//.test(url) ? H.werte.bild * 2 : /boden\//.test(url) ? H.werte.boden : H.werte.bild;

// Werte in allen vier Kanälen (Bodenmaske) oder Ausschnitte mit Löchern (Blätter, Gräser, ferne Bäume)
const artVon = url => /_maske\.png/.test(url) ? 'werte' : /(^|\/)(laub(_k)?|bewuchs|baeume_fern)\.webp/.test(url) && !/boden\//.test(url) ? 'ausschnitt' : '';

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

// Bild-Element: die Grafikkarte bekommt die Werte unverändert
async function alsElement(blob) {
  const b = new Image(), url = URL.createObjectURL(blob);
  b.src = url;
  try { await b.decode(); } finally { URL.revokeObjectURL(url); }
  b.close = () => { b.removeAttribute('src'); };
  return b;
}
// Löcher füllen: Farbe der nächsten sichtbaren Stelle, erst grob gemittelt, dann von grob nach fein weitergegeben. Als ImageData geht sie
// unverändert auf die Grafikkarte; die kleinen Bildstufen mitteln dann Blattfarbe statt Schwarz
const SICHTBAR = 16;
function loecherFuellen(b) {
  const c = document.createElement('canvas'), w = c.width = b.width, h = c.height = b.height, g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(b, 0, 0); b.close();
  const bild = g.getImageData(0, 0, w, h), d = bild.data, stufen = [];
  c.width = c.height = 0;
  for (let q = d, bw = w, bh = h; bw > 1 || bh > 1;) {
    const nw = (bw + 1) >> 1, nh = (bh + 1) >> 1, n = new Float32Array(nw * nh * 4), erste = q === d;   // je Feld: Farbe × Gewicht, Gewicht
    for (let y = 0, i = 0; y < bh; y++) for (let x = 0; x < bw; x++, i += 4) {
      const a = q[i + 3]; if (erste ? a < SICHTBAR : a === 0) continue;
      const j = ((y >> 1) * nw + (x >> 1)) * 4, f = erste ? a : 1;
      n[j] += q[i] * f; n[j + 1] += q[i + 1] * f; n[j + 2] += q[i + 2] * f; n[j + 3] += a;
    }
    stufen.push([n, nw, nh]); q = n; bw = nw; bh = nh;
  }
  for (let k = stufen.length - 1; k >= 0; k--) {
    const [n, nw, nh] = k ? stufen[k - 1] : [d, w, h], [o, ow] = stufen[k];
    for (let y = 0, i = 0; y < nh; y++) for (let x = 0; x < nw; x++, i += 4) {
      if (k ? n[i + 3] > 0 : n[i + 3] >= SICHTBAR) continue;
      const j = ((y >> 1) * ow + (x >> 1)) * 4, g = o[j + 3]; if (!g) continue;
      if (k) { n[i] = o[j]; n[i + 1] = o[j + 1]; n[i + 2] = o[j + 2]; n[i + 3] = g; } else { n[i] = o[j] / g; n[i + 1] = o[j + 1] / g; n[i + 2] = o[j + 2] / g; }
    }
  }
  return bild;
}

const HERKUNFT = new WeakMap();   // ausgepacktes Bild → { blob, kante, wahl, art }
async function auspacken(blob, kante, wahl = {}, art = '') {
  return anDerReihe(async () => {
    if (art === 'werte') { const b = await alsElement(blob); HERKUNFT.set(b, { blob, kante, wahl, art }); return b; }
    const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...wahl }, m = kante < Infinity ? await masse(blob).catch(() => null) : null;
    const f = m ? kante / Math.max(...m) : 1;
    let b;
    if (f < 1) b = await createImageBitmap(blob, { ...o, resizeWidth: Math.max(1, Math.round(m[0] * f)), resizeHeight: Math.max(1, Math.round(m[1] * f)), resizeQuality: 'medium' });
    else b = await createImageBitmap(blob, o);
    if (art === 'ausschnitt') b = loecherFuellen(b);
    HERKUNFT.set(b, { blob, kante, wahl, art });
    return b;
  });
}
/** Bilddatei holen und in höchstens kante Bildpunkten Kantenlänge auspacken */
export async function bildHolen(url, kante = kanteVon(url), wahl) {
  const r = await fetch(url); if (!r.ok) throw new Error(url.replace(/.*\//, '') + ' ' + r.status);
  return auspacken(await r.blob(), kante, wahl, artVon(url));
}
/** Schon ausgepacktes Bild noch einmal kleiner auspacken (Gegner und Leute kleiner als der Held); das große wird geschlossen */
export async function bildKleiner(bild, kante) {
  const h = HERKUNFT.get(bild) || (bild.stumpf && bild.herkunft); if (!h) return null;
  const neu = await auspacken(h.blob, kante, h.wahl, h.art);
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
    auspacken(h.blob, h.kante, wahl, h.art).then(b => { t.source.data?.close?.(); t.source.data = b; t.needsUpdate = true; }).catch(e => console.warn('Bild fehlt:', e.message)).finally(() => { t._packtAus = false; });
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
    if (h && t.flipY && b instanceof ImageBitmap) {   // ausgepackte Bilder dreht die Grafikkarte nicht um: gleich umgedreht auspacken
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
      b.close?.();
    }
    if (oben.size) planen();
  }
}
