// Backen: viele Einzelteile zu wenigen Meshes zusammenfassen (Farbe pro Ecke), damit die Grafikkarte
// pro Figur nur noch 2–3 Zeichenaufrufe braucht.
import * as T from './drei.js';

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

function sammler() { return { pos: [], farbe: [], idx: [], gew: [] }; }
function anhaengen(s, geo, matrix, farbe, skin) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, v = new T.Vector3();
  const si = skin && skin.abb && g.attributes.skinIndex, sw = skin && skin.abb && g.attributes.skinWeight;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(matrix);
    s.pos.push(v.x, v.y, v.z);
    s.farbe.push(farbe.r, farbe.g, farbe.b);
    if (skin) {
      if (si) {
        for (let k = 0; k < 4; k++) {
          const comp = ['getX', 'getY', 'getZ', 'getW'][k];
          s.idx.push(skin.abb[si[comp](i)] ?? 0); s.gew.push(sw[comp](i));
        }
      } else { s.idx.push(skin.knochen, 0, 0, 0); s.gew.push(1, 0, 0, 0); }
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
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Figur in Ruhepose (Wurzel ohne Transformation!) backen.
export function figurBacken(wurzel, skelett) {
  wurzel.updateMatrixWorld(true);
  const knochen = skelett.bones, inv = skelett.boneInverses;
  const nr = new Map(knochen.map((b, i) => [b, i]));
  const S = { matt: sammler(), metall: sammler(), glut: sammler() };
  const weg = [];
  wurzel.traverse(o => {
    if (!o.isMesh) return;
    weg.push(o);
    if (!sichtbar(o, wurzel) || !o.material) return;
    const a = art(o.material), f = farbeVon(o.material);
    if (o.isSkinnedMesh) {
      const abb = o.skeleton.bones.map(b => nr.get(b) ?? 0);
      anhaengen(S[a], o.geometry, o.bindMatrix, f, { abb });
    } else {
      let b = o.parent; while (b && !b.isBone) b = b.parent;
      anhaengen(S[a], o.geometry, o.matrixWorld, f, { knochen: b ? nr.get(b) ?? 0 : 0 });
    }
  });
  for (const o of weg) o.removeFromParent();
  const sk = new T.Skeleton(knochen, inv);
  const M = backMaterialien();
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
