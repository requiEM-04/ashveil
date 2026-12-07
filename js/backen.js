// Backen: viele Einzelteile zu wenigen Meshes zusammenfassen (Farbe pro Ecke), damit die Grafikkarte
// pro Figur nur noch 2–3 Zeichenaufrufe braucht.
import * as T from '../vendor/drei.js?v=2.13.3';
import { KACHEL, KACHEL_TEIL, kachelEbene, kachelnLaden, KACHEL_VERT_KOPF, KACHEL_VERT, KACHEL_FRAG_KOPF, KACHEL_FARBE, KACHEL_RAUH } from './kacheln.js?v=2.13.3';

let MATS = null;
export function backMaterialien() {
  if (!MATS) MATS = {
    matt: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0, flatShading: true, side: T.DoubleSide }),
    metall: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.78, flatShading: true, side: T.DoubleSide }),
    glut: new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  };
  return MATS;
}
function art(mat) {
  if (mat.isMeshBasicMaterial) return 'glut';
  if (mat.emissive && mat.emissiveIntensity > 0.01 && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.01) return 'glut';
  return mat.metalness > 0.3 ? 'metall' : 'matt';
}
function farbeVon(mat) {
  if (art(mat) === 'glut' && mat.emissive) return mat.emissive.clone().multiplyScalar(mat.emissiveIntensity);
  return mat.color.clone();
}
function sichtbar(o, bis) { for (let p = o; p && p !== bis; p = p.parent) if (!p.visible) return false; return true; }

function sammler() { return { pos: [], nor: [], farbe: [], idx: [], gew: [] }; }
function anhaengen(s, geo, matrix, farbe, skin) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, v = new T.Vector3();
  const si = skin && skin.abb && g.attributes.skinIndex, sw = skin && skin.abb && g.attributes.skinWeight;
  // Normalen mitnehmen: so bleiben weiche Körper und Kleidung aus Blender weich schattiert, kantige Teile kantig
  const nq = g.attributes.normal, nm = new T.Matrix3().getNormalMatrix(matrix), nv = new T.Vector3(), start = s.pos.length;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(matrix);
    s.pos.push(v.x, v.y, v.z);
    if (nq) { nv.fromBufferAttribute(nq, i).applyMatrix3(nm).normalize(); s.nor.push(nv.x, nv.y, nv.z); }
    s.farbe.push(farbe.r, farbe.g, farbe.b);
    if (skin) {
      if (skin.weich) {
        const gw = skin.weich(v.x, v.y, v.z).filter(([b, w]) => w > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
        const summe = gw.reduce((x, [, w]) => x + w, 0) || 1;
        for (let k = 0; k < 4; k++) { s.idx.push(gw[k] ? (skin.nr.get(gw[k][0]) ?? 0) : 0); s.gew.push(gw[k] ? gw[k][1] / summe : 0); }
      } else if (si) {
        for (let k = 0; k < 4; k++) {
          const comp = ['getX', 'getY', 'getZ', 'getW'][k];
          s.idx.push(skin.abb[si[comp](i)] ?? 0); s.gew.push(sw[comp](i));
        }
      } else { s.idx.push(skin.knochen, 0, 0, 0); s.gew.push(1, 0, 0, 0); }
    }
  }
  if (!nq) {
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let k = start; k + 8 < s.pos.length; k += 9) {
      a.fromArray(s.pos, k); b.fromArray(s.pos, k + 3); c.fromArray(s.pos, k + 6);
      c.sub(b); b.sub(a); c.cross(b).normalize().negate();
      for (let j = 0; j < 3; j++) s.nor.push(c.x, c.y, c.z);
    }
  }
}
function geometrie(s, mitSkin) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(s.farbe, 3));
  if (mitSkin) {
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(s.idx, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(s.gew, 4));
  }
  if (s.ruhe) {
    g.setAttribute('aRuhe', new T.Float32BufferAttribute(s.ruhe, 4));
    g.setAttribute('aFleck', new T.Float32BufferAttribute(s.fleck, 4));
    g.setAttribute('aFleck2', new T.Float32BufferAttribute(s.fleck2, 2));
  }
  if (s.kachel) g.setAttribute('aKachel', new T.Float32BufferAttribute(s.kachel, 4));
  if (s.nor.length === s.pos.length) g.setAttribute('normal', new T.Float32BufferAttribute(s.nor, 3));
  else g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Schmutz pro Bildpunkt: die Figur bekommt ihre Ruhepose als Attribut mit, der Shader rechnet daraus
// Laufspuren, Spritzer, Schlamm und Abnutzung. So hängen die Flecken nicht an der (groben) Eckenzahl.
const SCHMUTZ = {
  gas: { farbe: new T.Color('#7d6c27'), schwelle: 0.22, staerke: 0.68, freq: 4.2, unten: 0.22 },
  blut: { farbe: new T.Color('#470f0c'), schwelle: 0.24, staerke: 0.86, freq: 4.8, vorne: true },
  russ: { farbe: new T.Color('#1b1917'), schwelle: 0.1, staerke: 0.7, freq: 3.6 },
  schimmel: { farbe: new T.Color('#5f6a52'), schwelle: 0.2, staerke: 0.62, freq: 5 },
};
function fleckAttribute(s, art, seed, staerke = 1) {
  const sm = SCHMUTZ[art], o = (seed % 997) * 1.37;
  s.ruhe = []; s.fleck = []; s.fleck2 = [];
  for (let i = 0; i < s.pos.length; i += 3) {
    const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2];
    const f = sm ? sm.freq : 4;
    s.ruhe.push(x * f + o, y * f + 3.1, z * f - o, y);
    let bias = 0;
    if (sm && sm.vorne) bias += Math.max(0, z) * 0.9 - 0.1 + (y > 0.55 && y < 1.35 ? 0.1 : -0.18);
    if (sm && sm.unten) bias += (0.9 - y) * sm.unten;
    s.fleck.push(sm ? sm.farbe.r : 0, sm ? sm.farbe.g : 0, sm ? sm.farbe.b : 0, sm ? sm.staerke * staerke : 0);
    s.fleck2.push(sm ? sm.schwelle : 9, bias);
  }
}
const FLECK_KOPF = `
attribute vec4 aRuhe; attribute vec4 aFleck; attribute vec2 aFleck2;
varying vec4 vRuhe; varying vec4 vFleck; varying vec2 vFleck2;` + KACHEL_VERT_KOPF;
const FLECK_FRAG_KOPF = `
varying vec4 vRuhe; varying vec4 vFleck; varying vec2 vFleck2;
float fH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fN(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fH(i), fH(i + vec3(1, 0, 0)), f.x), mix(fH(i + vec3(0, 1, 0)), fH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(fH(i + vec3(0, 0, 1)), fH(i + vec3(1, 0, 1)), f.x), mix(fH(i + vec3(0, 1, 1)), fH(i + vec3(1, 1, 1)), f.x), f.y), f.z) * 2.0 - 1.0;
}` + KACHEL_FRAG_KOPF;
const FLECK_FRAG = `
  {
    vec3 q = vRuhe.xyz;
    // Laufspuren (senkrecht gestreckt) + Spritzer
    float n = fN(vec3(q.x * 1.7, q.y * 0.32, q.z * 1.7)) * 0.62 + fN(q * 3.8 + 1.7) * 0.3 + fN(q * 9.0 - 4.0) * 0.12 + vFleck2.y;
    diffuseColor.rgb = mix(diffuseColor.rgb, vFleck.rgb, clamp((n - vFleck2.x) * 3.5, 0.0, 1.0) * vFleck.a);
    // Schlamm von unten, ausgefranst
    float h = vRuhe.w + fN(q * 1.6 + 5.0) * 0.12;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.042, 0.031, 0.019), clamp((0.5 - h) * 2.6, 0.0, 0.8));
    // Abnutzung
    diffuseColor.rgb *= 1.0 + fN(q * 2.6 + 9.0) * 0.1;
  }`;
export function fleckPatch(mat) {
  mat.userData.flecken = true;
  mat.customProgramCacheKey = () => 'wisp-flecken-kacheln';
  kachelnLaden();
  mat.onBeforeCompile = sh => {
    sh.uniforms.uKacheln = KACHEL.tex; sh.uniforms.uKachelStaerke = KACHEL.staerke;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + FLECK_KOPF)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vRuhe = aRuhe; vFleck = aFleck; vFleck2 = aFleck2;' + KACHEL_VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FLECK_FRAG_KOPF)
      .replace('#include <color_fragment>', '#include <color_fragment>' + KACHEL_FARBE + FLECK_FRAG)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + KACHEL_RAUH);
  };
  return mat;
}
// Kacheln: Ruhelage in Kachelmaß plus Ebene je Ecke
let figurNr = 0;
function kachelAttribute(s, mass, versatz) {
  s.kachel = [];
  for (let i = 0, e = 0; i < s.pos.length; i += 3, e++) s.kachel.push(s.pos[i] * mass + versatz[0], s.pos[i + 1] * mass + versatz[1], s.pos[i + 2] * mass + versatz[2], s.ebene[e] ?? -1);
}
let FIG = null;
function figurMaterialien() {
  if (!FIG) {
    const M = backMaterialien();
    // Figuren weich schattiert (mit den Normalen der Teile), Gelände und Requisiten bleiben kantig
    const weich = x => { const m = x.clone(); m.flatShading = false; return m; };
    FIG = { matt: fleckPatch(weich(M.matt)), metall: fleckPatch(weich(M.metall)), glut: M.glut };
  }
  return FIG;
}

// Figur in Ruhepose (Wurzel ohne Transformation!) backen.
export function figurBacken(wurzel, skelett, schmutz = null) {
  wurzel.updateMatrixWorld(true);
  const knochen = skelett.bones, inv = skelett.boneInverses;
  const nr = new Map(knochen.map((b, i) => [b, i]));
  const S = { matt: sammler(), metall: sammler(), glut: sammler() };
  for (const a in S) S[a].ebene = [];
  let hautOben = -Infinity;
  const weg = [];
  // Netze mit Morph-Zielen (Fingerpolster der neuen Körper) bleiben eigenständig: beim Zusammenfassen gingen die Ziele
  // und die Gewichtskanäle der Clips verloren, die Fäuste blieben dann offen
  const ungebacken = o => { if (o.morphTargetInfluences?.length) return true; for (let p = o; p && p !== wurzel; p = p.parent) if (p.userData.ungebacken) return true; return false; };
  wurzel.traverse(o => {
    if (!o.isMesh || ungebacken(o)) return;
    weg.push(o);
    if (!sichtbar(o, wurzel) || !o.material) return;
    const a = art(o.material), f = farbeVon(o.material), vorher = S[a].pos.length;
    if (o.userData.weich) {
      anhaengen(S[a], o.geometry, o.matrixWorld, f, { weich: o.userData.weich, nr });
    } else if (o.isSkinnedMesh) {
      const abb = o.skeleton.bones.map(b => nr.get(b) ?? 0);
      anhaengen(S[a], o.geometry, o.bindMatrix, f, { abb });
    } else {
      let b = o.parent; while (b && !b.isBone) b = b.parent;
      anhaengen(S[a], o.geometry, o.matrixWorld, f, { knochen: b ? nr.get(b) ?? 0 : 0 });
    }
    // Kachel des Teils: eigene (Mantel, Kapuze …) oder nach der Rolle
    const rolle = o.userData.rolle || o.material.userData.rolle, ebene = kachelEbene(o.userData.kachel || o.material.userData.kachel, rolle);
    const neu = (S[a].pos.length - vorher) / 3;
    for (let i = 0; i < neu; i++) S[a].ebene.push(ebene);
    if (rolle === 'haut') for (let i = vorher + 1; i < S[a].pos.length; i += 3) hautOben = Math.max(hautOben, S[a].pos[i]);
  });
  for (const o of weg) o.removeFromParent();
  const sd = schmutz ? schmutz.seed : 1;
  fleckAttribute(S.matt, schmutz && schmutz.art, sd); fleckAttribute(S.metall, schmutz && schmutz.art, sd + 7, 0.4);
  // Kachelmaß aus der Figurhöhe (Fußsohle bis Scheitel der Haut, Hüte zählen nicht), Versatz je Figur
  let unten = Infinity, oben = -Infinity;
  for (const a of ['matt', 'metall']) for (let i = 1; i < S[a].pos.length; i += 3) { unten = Math.min(unten, S[a].pos[i]); oben = Math.max(oben, S[a].pos[i]); }
  const hoehe = (hautOben > unten ? hautOben : oben) - unten;
  const mass = hoehe > 0.01 ? 1 / (hoehe * KACHEL_TEIL) : 1, n = ++figurNr;
  const versatz = [(n * 0.6180339) % 1, (n * 0.7548777) % 1, (n * 0.5698403) % 1];
  kachelAttribute(S.matt, mass, versatz); kachelAttribute(S.metall, mass, versatz);
  const sk = new T.Skeleton(knochen, inv);
  const M = figurMaterialien();
  const ergebnis = [];
  for (const a of ['matt', 'metall', 'glut']) {
    if (!S[a].pos.length) continue;
    const m = new T.SkinnedMesh(geometrie(S[a], true), M[a]);
    m.castShadow = a !== 'glut'; m.receiveShadow = a !== 'glut'; m.frustumCulled = false;
    wurzel.add(m); m.updateMatrixWorld(true);
    m.bind(sk, new T.Matrix4());
    ergebnis.push(m);
  }
  return ergebnis;
}

// Statische Gruppe backen: Meshes ohne Textur werden zusammengefasst, der Rest bleibt.
export function statischBacken(gruppe, auslassen = () => false) {
  gruppe.updateMatrixWorld(true);
  const basisInv = gruppe.matrixWorld.clone().invert();
  const S = { matt: sammler(), metall: sammler(), glut: sammler() };
  const weg = [];
  gruppe.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.material || Array.isArray(o.material)) return;
    if (o.material.map || o.material.transparent || auslassen(o)) return;
    if (!sichtbar(o, gruppe)) return;
    const m = basisInv.clone().multiply(o.matrixWorld);
    anhaengen(S[art(o.material)], o.geometry, m, farbeVon(o.material), null);
    weg.push(o);
  });
  for (const o of weg) o.removeFromParent();
  const M = backMaterialien();
  for (const a of ['matt', 'metall', 'glut']) {
    if (!S[a].pos.length) continue;
    const m = new T.Mesh(geometrie(S[a], false), M[a]);
    m.castShadow = a !== 'glut'; m.receiveShadow = a !== 'glut';
    gruppe.add(m);
  }
  return gruppe;
}
