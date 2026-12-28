// Licht auf den Figuren der Heldenbühne (groß im Bild): Haut lässt Licht ein Stück um die Rundung laufen, rot weiter als blau, sonst wirkt sie wie Gips.
// Haar bekommt weiche Strähnenränder über die Kantenglättung statt Treppen.
import * as THREE from '../../vendor/drei.js?v=2.13.1';
const HAUT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(/reflectedLight\.directDiffuse \+= irradiance \* diffuseBRDF/,
  'vec3 rundum = saturate((dot(geometryNormal, directLight.direction) + vec3(.34, .13, .06)) / vec3(1.34, 1.13, 1.06)) * directLight.color * .84;\n\treflectedLight.directDiffuse += rundum * diffuseBRDF');
export function figurLicht(m) {
  if (m.userData.figurLicht) return; m.userData.figurLicht = 1;
  if (m.alphaTest) { m.alphaToCoverage = true; return; }
  if (!/^Haut56/.test(m.name)) return;
  const eigen = k => Object.prototype.hasOwnProperty.call(m, k), alt = eigen('onBeforeCompile') ? m.onBeforeCompile : null, name = eigen('customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => { alt?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', HAUT); };
  m.customProgramCacheKey = () => name + '-haut'; m.needsUpdate = true;
}
