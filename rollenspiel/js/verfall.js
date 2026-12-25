// Verderbnis am Körper: held.verfall 0 … 1 in Vierteln macht die Haut fahl und grau. Setzt folgen.js beim eigenen Helden und
// mitspieler.js bei den anderen (Wert aus dem Profil). Figuren, deren Haut den Verfall selbst malt (material.userData.verfallEigen),
// lesen nur held.verfall und bleiben hier unberührt.
import { figurDurchsicht } from './durchsicht.js?v=n0.127';

// Mitspieler derselben Klasse teilen den Werkstoff: wer verfällt, bekommt einen eigenen
const eigen = m => { const n = m.clone(); n.userData.haut = m.userData.haut || m.color.clone(); figurDurchsicht(n); return n; };

export function verfallZeigen(held, v) {
  if (!held || held.verfall === v && !v) return;
  held.verfall = v;
  held.innen.traverse(o => {   // auch bei gleichem Wert: nach einem Klassenwechsel sind es neue Netze
    if (!o.isMesh || !/^Haut/.test(o.name) || (o.userData.verfall ?? 0) === v || [].concat(o.material).some(m => m.userData.verfallEigen)) return;
    if (o.userData.verfall == null) o.material = Array.isArray(o.material) ? o.material.map(eigen) : eigen(o.material);
    o.userData.verfall = v;
    for (const m of [].concat(o.material)) { const c = m.userData.haut; m.color.setRGB(c.r * (1 - 0.46 * v), c.g * (1 - 0.32 * v), c.b * (1 - 0.14 * v)); }
  });
}
