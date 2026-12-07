// Oberflächen-Kacheln für die Figuren: Webstoff, Leder, Kratzer und Rost, Maserung, Poren, Strähnen.
// Nahtlose Graustufen, 128 heißt neutral: Farbe = Bandenfarbe × 2 × Wert, Rauheit genauso. Die Bandenfarbe bleibt.
// Alle Kacheln liegen untereinander in einer Datei (je erst Farbe, dann Rauheit, 256 × 256), gepackt mit
// werkzeuge/kacheln_packen.py. Im Spiel werden sie zu einer Textur mit einer Ebene je Kachel.
import * as T from '../vendor/drei.js?v=2.11.0';

export const KACHELN = ['wolle', 'leinen', 'leder', 'eisen', 'messing', 'holz', 'knochen', 'haut', 'haar', 'fischgrat', 'sackleinen', 'cord', 'fell'];
const NR = new Map(KACHELN.map((k, i) => [k, i]));
// Rolle (ruestung.js) → Kachel. Augen und Glas bleiben glatt.
const NACH_ROLLE = {
  stoff: 'wolle', akzent: 'wolle', dunkel: 'wolle', stoff2: 'leinen', fleck: 'leinen', russ: 'leinen', leder: 'leder',
  eisen: 'eisen', eisenDunkel: 'eisen', messing: 'messing', ring: 'messing', holz: 'holz', knochen: 'knochen',
  haut: 'haut', leiche: 'haut', haar: 'haar', haarGrau: 'haar',
};
export const STOFFE = new Set(['stoff', 'stoff2', 'akzent', 'dunkel', 'fleck', 'russ']);
// Ebene der Kachel für ein Teil oder −1 (keine)
export function kachelEbene(kachel, rolle) {
  const k = kachel || NACH_ROLLE[rolle];
  return k && NR.has(k) ? NR.get(k) : -1;
}
// Gemeinsame Uniforms aller Figurenmaterialien. Stärke 0, bis die Kacheln geladen sind.
export const KACHEL = { tex: { value: null }, staerke: { value: 0 } };
export const KACHEL_STAERKE = 1;
// Eine Kachel deckt etwa ein Viertel der Figurhöhe
export const KACHEL_TEIL = 0.25;

const GROESSE = 256;
let laden = null;
export function kachelnLaden() {
  if (laden) return laden;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return (laden = Promise.resolve(false));
  laden = new Promise(ok => {
    const bild = new Image();
    bild.decoding = 'async';
    bild.onload = () => {
      try {
        const n = KACHELN.length, flaeche = GROESSE * GROESSE;
        if (bild.width !== GROESSE || bild.height !== GROESSE * 2 * n) throw new Error('Kacheln: falsches Format');
        const c = document.createElement('canvas'); c.width = bild.width; c.height = bild.height;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(bild, 0, 0);
        const px = ctx.getImageData(0, 0, c.width, c.height).data;
        // RG je Ebene: R = Farbe, G = Rauheit
        const daten = new Uint8Array(flaeche * n * 2);
        for (let k = 0; k < n; k++) {
          const farbe = (k * 2) * flaeche * 4, rauh = (k * 2 + 1) * flaeche * 4, ziel = k * flaeche * 2;
          for (let i = 0; i < flaeche; i++) { daten[ziel + i * 2] = px[farbe + i * 4]; daten[ziel + i * 2 + 1] = px[rauh + i * 4]; }
        }
        const tex = new T.DataArrayTexture(daten, GROESSE, GROESSE, n);
        tex.format = T.RGFormat; tex.type = T.UnsignedByteType;
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter;
        tex.generateMipmaps = true; tex.anisotropy = 4;
        tex.needsUpdate = true;
        KACHEL.tex.value = tex; KACHEL.staerke.value = KACHEL_STAERKE;
        ok(true);
      } catch (e) { console.warn(e?.message || e); ok(false); }
    };
    bild.onerror = () => { console.warn('Kacheln fehlen'); ok(false); };
    bild.src = new URL('../modelle/kacheln/kacheln.jpg', import.meta.url).href;
  });
  return laden;
}

// Shader-Teile: Würfelprojektion auf die Ruhelage (bleibt beim Laufen am Körper), gemischt nach der Flächennormale.
// vKachel.xyz ist schon in Kachelmaß (eine Einheit = eine Kachel), vKachel.w die Ebene (−1: keine)
export const KACHEL_VERT_KOPF = `
attribute vec4 aKachel; varying vec4 vKachel;`;
export const KACHEL_VERT = `
 vKachel = aKachel;`;
export const KACHEL_FRAG_KOPF = `
uniform sampler2DArray uKacheln; uniform float uKachelStaerke;
varying vec4 vKachel;
vec2 kachelWert() {
  vec3 p = vKachel.xyz;
  vec3 n = normalize(cross(dFdx(p), dFdy(p)) + 1e-6);
  vec3 w = pow(abs(n), vec3(4.0)); w /= max(w.x + w.y + w.z, 1e-4);
  float l = max(floor(vKachel.w + 0.5), 0.0);
  return texture(uKacheln, vec3(p.zy, l)).rg * w.x + texture(uKacheln, vec3(p.xz, l)).rg * w.y + texture(uKacheln, vec3(p.xy, l)).rg * w.z;
}`;
// Nach color_fragment, vor den Flecken
export const KACHEL_FARBE = `
  vec2 kachelW = mix(vec2(0.5), kachelWert(), uKachelStaerke * step(-0.5, vKachel.w));
  diffuseColor.rgb *= 2.0 * kachelW.x;`;
// Nach roughnessmap_fragment
export const KACHEL_RAUH = `
  roughnessFactor = clamp(roughnessFactor * 2.0 * kachelW.y, 0.05, 1.0);`;
