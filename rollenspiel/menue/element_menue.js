// Aussehen je Element für das Heldenbild im Hauptmenü: dieselbe Rechnung wie js/element56.js, dort als Knoten für den Zeichner des Spiels,
// hier als GLSL für das klassische three des Menüs. Adern glimmen schwach mit dem Atem, Verderbnis zeigt nur das Spiel.
import { ART56, werteVon } from '../js/element56_daten.js?v=n0.131';

const KOPF = `
uniform vec3 elFarbe, elHell, elMal, elDazu, elTot; uniform float elWuchs, elRuhe, elKraft, elSchritt, elRand, elRau, elMetall, elFront, elAbkling, elStahl;
vec3 elLicht; float elRauh, elMet;`;
const STOFF = `
  { vec3 w = texture2D(emissiveMap, vEmissiveMapUv).rgb; float k = smoothstep(w.g - elRand, w.g + elRand, elWuchs) * (1. - step(.985, w.g)), kf = k * w.b;
    float alt = mix(exp(-max(elWuchs - w.g, 0.) * elAbkling), 1., 1. - step(.03, w.g)), front = k * (1. - k) * 4. * smoothstep(.6, .95, w.b) * elFront, st = elRuhe + elKraft * .75;
    float licht = (pow(w.r * k * alt, mix(1.7, 1.15, st)) + front) * st;
    vec3 b = diffuseColor.rgb * mix(elStahl, 1., k); diffuseColor.rgb = mix(b, b * elMal + elDazu, kf); elRauh = kf; elMet = 1. - kf * elMetall;
    elLicht = mix(elFarbe, elHell, smoothstep(.45, 1.5, licht)) * licht * 1.7 * (gl_FrontFacing ? 1. : .12); }`;
const HAUT = `
  { vec3 a = texture2D(emissiveMap, vEmissiveMapUv).rgb; float s = elSchritt / 7., q = elKraft;
    float spitze = (1. - smoothstep(s * .11, s * .24 + .012, a.b - a.g * .035)) * smoothstep(.10, .25, s), dunkel = clamp(a.g * .60 + a.r * .30, 0., .85) * max(s * .60 + .06, q * .80);
    vec3 fleisch = elFarbe * vec3(.95, .55, .60) + vec3(.07, .006, .003); diffuseColor.rgb = mix(diffuseColor.rgb * (1. - dunkel), diffuseColor.rgb * .10 + elTot, spitze * .93); elRauh = 0.; elMet = 1.;
    elLicht = mix(elFarbe, elHell, smoothstep(.45, 1., a.r) * min(q, 1.)) * pow(a.r, 1.6) * q * 2. + fleisch * pow(a.g, 1.35) * q * 1.15 + elFarbe * a.r * spitze * s * .10; }`;

/** Werkstoffe und Netze einer geladenen Figur oder Waffe vorbereiten; szene bleibt danach auf jede Stufe stellbar (elementStellen) */
export function elementVorbereiten(szene) {
  if (szene.userData.el56) return;
  const werte = szene.userData.el56 = [];
  szene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      const a = ART56[m.userData.el]; if (!a || !m.emissiveMap || werte.some(w => w.m === m)) continue;
      const waffe = m.userData.art === 'waffe', u = {
        elFarbe: a.farbe, elHell: a.hell, elMal: a.mal, elDazu: a.dazu, elTot: a.tot, elWuchs: 0, elRuhe: 0, elKraft: 0, elSchritt: 0, elRand: a.rand, elRau: a.rau, elMetall: a.metall, elFront: a.front,
        elAbkling: waffe ? 0 : 6, elStahl: waffe ? 1.9 : 1 };
      for (const k in u) u[k] = { value: u[k] };
      werte.push({ m, u });
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, u);
        s.fragmentShader = s.fragmentShader.replace('void main() {', KOPF + '\nvoid main() {')
          .replace('#include <map_fragment>', '#include <map_fragment>' + (m.userData.art === 'haut' ? HAUT : STOFF))
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, elRau, elRauh);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= elMet;')
          .replace('#include <emissivemap_fragment>', '  totalEmissiveRadiance = elLicht;');
      };
      m.customProgramCacheKey = () => 'el56-' + (m.userData.art === 'haut' ? 'haut' : 'stoff'); m.needsUpdate = true;
    }
  });
}
/** Schritt 0..7 (auch dazwischen) zeigen */
export function elementStellen(szene, schritt) {
  const z = werteVon(schritt); szene.userData.schritt56 = z;
  for (const { u } of szene.userData.el56 || []) { u.elWuchs.value = z.wuchs; u.elRuhe.value = z.ruhe; u.elSchritt.value = z.schritt; }
  szene.traverse(o => { const s = o.isMesh && o.geometry.userData.stufen; if (s) o.geometry.setDrawRange(0, s[z.schritt]); });
}
/** Adern, 0..1 (je Bild) */
export function elementGlimmen(szene, kraft) {
  const a = szene.userData.schritt56?.ader || 0;
  for (const { u } of szene.userData.el56 || []) u.elKraft.value = kraft * a;
}
