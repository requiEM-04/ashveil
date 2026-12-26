// Überzüge der Fjord-Figuren: Eispanzer, Schulterpelz, Fellkappe (modelle/fjord/ueberzug.glb) und das Gerät der Gegner (Harpune, Kettenglied, Mauerring).
// Ein Überzug ist ein eigenes Netz mit den Knochen der Figur. Er hängt an deren Skelett und macht jede Bewegung mit, die Figur selbst bleibt, wie sie ist.
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.132';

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
// Farben einer Figur entsättigen und tönen, ohne ihre gemalten Bilder zu ändern. regeln: { Kleidung: [grau 0…1, r, g, b, hell], Haut: …, Haar: … }
// hell (freiwillig): Weißes Leinen (Haube, Kragen) nimmt die Farbe nicht an und wird um diesen Faktor dunkler
export const WACHROCK = { Kleidung: [0.9, 6.4, 0.95, 0.85, 0.16] };   // roter Rock der Rabenwächterin, im Kampf und im Gespräch
// Mikkel trägt den Rock der Wache über Harnisch und Leder: nur der grüne Stoff der Stadtwache wird rot (sechster Wert)
export const WACHROCK_STOFF = { Kleidung: [0.85, 6.2, 0.85, 0.78, null, true] };
export function einfaerben(held, regeln) {
  const { vec3, vec4, mix, luminance, smoothstep, materialColor } = T.TSL, fertig = new Set();
  held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) {
    const n = Object.keys(regeln).find(k => m.name?.startsWith(k)); if (!n || fertig.has(m)) continue; fertig.add(m);
    const [grau, r, g, b, hell, stoff] = regeln[n], c = vec4(m.colorNode || materialColor).toVar(), l = luminance(c.rgb), ton = mix(c.rgb, vec3(l), grau).mul(vec3(r, g, b)), gruen = stoff ? smoothstep(0.15, 0.45, c.g.sub(c.r).div(l.max(0.004))) : null;
    m.colorNode = vec4(stoff ? mix(c.rgb, ton, gruen) : hell == null ? ton : mix(ton, vec3(l.mul(hell)), smoothstep(0.10, 0.22, l)), c.a); m.needsUpdate = true;
  } });
}
// Kopie eines festen Teils mit Schatten, Ursprung bei null
export function teilHolen(besitzer, name) {
  const v = besitzer.fjord?.[name]; if (!v) return null; const k = v.clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); k.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return k;
}
