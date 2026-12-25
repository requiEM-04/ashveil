// Überzüge der Fjord-Figuren: Eispanzer, Schulterpelz, Fellkappe (modelle/fjord/ueberzug.glb) und das Gerät der Gegner (Harpune, Kettenglied, Mauerring).
// Ein Überzug ist ein eigenes Netz mit den Knochen der Figur. Er hängt an deren Skelett und macht jede Bewegung mit, die Figur selbst bleibt, wie sie ist.
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.129';

const ORDNER = new URL('../../../modelle/fjord/', import.meta.url).href;
// Alles einmal je Besitzer (Gegner einer Insel, Leute einer Insel): { eis_leib, mantel_kaempfer, …, harpune, glied, gewicht }
export function geraetLaden(besitzer, loader) {
  return besitzer.fjordGeraet ||= (async () => {
    const teile = {};
    try {
      const [a, b] = await Promise.all(['ueberzug.glb', 'sperre_spiel.glb'].map(n => loader.loadAsync(ORDNER + n).then(g => werkstoffe(g.scene, n))));
      await werkstoffeBereit(); for (const s of [a, b]) for (const o of s.children) teile[o.name] = o;
    } catch (e) { console.warn('Gerät vom Fjord fehlt', e); }
    return besitzer.fjord = teile;
  })();
}
// Überzug an eine Figur hängen. eigen: eigener Zähler für setDrawRange (der Eispanzer verliert seine Brocken einzeln)
export function ueberziehen(held, vorbild, { eigen = false } = {}) {
  let k = null; held.innen.traverse(o => { if (o.isSkinnedMesh && o.name === 'Kleidung') k ||= o; });
  const v = vorbild?.isMesh ? vorbild : vorbild?.children?.find(o => o.isMesh); if (!k || !v) return null;
  let geo = v.geometry; if (eigen) { geo = new T.BufferGeometry(); for (const [n, a] of Object.entries(v.geometry.attributes)) geo.setAttribute(n, a); geo.setIndex(v.geometry.index); }
  const n = new T.SkinnedMesh(geo, v.material); n.name = 'Ueber_' + v.name; n.userData.brocken = v.userData.brocken || vorbild.userData.brocken || null;
  n.castShadow = false; n.receiveShadow = true; n.bind(k.skeleton, k.bindMatrix.clone()); k.parent.add(n);
  n.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.6); return n;
}
// Farben einer Figur entsättigen und tönen, ohne ihre gemalten Bilder zu ändern. regeln: { Kleidung: [grau 0…1, r, g, b], Haut: …, Haar: … }
export function einfaerben(held, regeln) {
  const { vec3, vec4, mix, luminance } = T.TSL, fertig = new Set();
  held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) {
    const n = Object.keys(regeln).find(k => m.name?.startsWith(k)); if (!n || fertig.has(m) || !m.colorNode) continue; fertig.add(m);
    const [grau, r, g, b] = regeln[n], c = vec4(m.colorNode).toVar(); m.colorNode = vec4(mix(c.rgb, vec3(luminance(c.rgb)), grau).mul(vec3(r, g, b)), c.a); m.needsUpdate = true;
  } });
}
// Kopie eines festen Teils mit Schatten, Ursprung bei null
export function teilHolen(besitzer, name) {
  const v = besitzer.fjord?.[name]; if (!v) return null; const k = v.clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); k.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return k;
}
