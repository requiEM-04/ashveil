// Schatten der festen Teile auf Stufe „leicht“: alle Häuser, Mauern, Zelte, Kisten einer Insel in wenigen Netzen, die nur Schatten werfen
// (Ebene SCHATTEN_EBENE, die Kamera zeichnet sie nicht). Einzeln wären es 20 bis 40 Zeichenaufrufe je Schattenbild, so sind es 2 bis 8;
// darum standen die Teile auf „leicht“ früher ganz ohne Schatten im Gras und die Sonne schien durch Dächer.
import * as T from 'drei';
import { SCHATTEN_EBENE } from './grafik.js?v=n0.134';
import { LUFT } from './himmel.js?v=n0.134';

const KACHEL = 48;          // Kantenlänge einer Kachel in m; der Schattenbereich der Sonne ist 64 m breit
const VOLL_BIS = 900;       // bis so viele Dreiecke wirft die volle Form, darüber die grobe Stufe
const KLEIN = 0.35;         // Teile unter dieser Höhe (Pflaster, Bretter, Laub) werfen nichts
const OHNE = /glas|glut|flamme|ritual|schein/;

const _v = new T.Vector3(), _m = new T.Matrix4(), _t = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), Y = new T.Vector3(0, 1, 0);

const dreiecke = netze => netze.reduce((n, z) => n + (z.geo.index ? z.geo.index.count : z.geo.attributes.position.count) / 3, 0);

// Nur Orte, gleiche Ecken zusammengefasst (im Modell sind sie wegen Normalen und Bildkoordinaten mehrfach da)
function form(netze) {
  const orte = [], einfach = [], doppelt = [], schon = new Map();
  let oben = -Infinity, unten = Infinity;
  for (const { geo, mat, m } of netze) {
    const stoff = Array.isArray(mat) ? mat[0] : mat;
    if (stoff.transparent || OHNE.test(stoff.name)) continue;
    const pos = geo.attributes.position, ix = geo.index, ziel = stoff.side === T.DoubleSide ? doppelt : einfach, neu = new Int32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(m);
      const k = Math.round(_v.x * 500) + ',' + Math.round(_v.y * 500) + ',' + Math.round(_v.z * 500);
      let n = schon.get(k);
      if (n === undefined) { n = orte.length / 3; schon.set(k, n); orte.push(_v.x, _v.y, _v.z); if (_v.y > oben) oben = _v.y; if (_v.y < unten) unten = _v.y; }
      neu[i] = n;
    }
    const n = ix ? ix.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      const a = neu[ix ? ix.getX(i) : i], b = neu[ix ? ix.getX(i + 1) : i + 1], c = neu[ix ? ix.getX(i + 2) : i + 2];
      if (a !== b && b !== c && a !== c) ziel.push(a, b, c);
    }
  }
  // Dreiecke am Fuß: nur sie werfen auch von der Sonnenseite. Weiter oben bliebe sonst kein Licht, das durch Kirchenfenster in den Hof fällt
  const fuss = []; for (let i = 0; i < einfach.length; i += 3) if (Math.min(...[0, 1, 2].map(j => orte[einfach[i + j] * 3 + 1])) < unten + FUSS) fuss.push(einfach[i], einfach[i + 1], einfach[i + 2]);
  return { orte, einfach, doppelt, fuss, hoch: oben - unten };
}

// Ein schlichter Stoff je Seitigkeit für alle Inseln (die Farbe sieht niemand)
let STOFF = null;
// Die Karte hält sonst nur die Rückseiten der Mauern (gegen Schattenflimmern). Am Fuß einer Mauer lag die Rückseite damit fast auf dem Boden, und
// durch die Zugabe gegen Flimmern schien dort ein goldener Streifen Sonne in Räume und Gänge. Darum dazu die Sonnenseiten, eine Handbreit vom
// Licht weg geschoben: Entlang des Lichts ändert das den Umriss nicht, und beleuchtete Flächen liegen nicht in ihrem eigenen Schatten
const TIEFER = 0.22, FUSS = 2.6;
let VORN = null;
const vorn = () => { if (!VORN) { VORN = new T.MeshBasicNodeMaterial({ side: T.FrontSide, shadowSide: T.FrontSide, name: 'schattenwurf_vorn' }); VORN.castShadowPositionNode = T.TSL.positionLocal.sub(LUFT.gestirn.mul(TIEFER)); } return VORN; };
const stoffe = () => STOFF ||= [T.FrontSide, T.DoubleSide].map(side => new T.MeshBasicMaterial({ side, name: 'schattenwurf' }));

export class Schattenwurf {
  constructor() { this.kacheln = new Map(); }
  // netze: [{ geo, mat, m }] der wurf-Form (oder null), der vollen und der groben Stufe; plaetze: [{ x, y, z, dreh, gr }]
  dazu(plaetze, { wurf = null, voll, grob = null }) {
    const f = form(wurf || (grob && dreiecke(voll) > VOLL_BIS ? grob : voll));
    if (!f.orte.length || f.hoch < KLEIN) return;
    for (const t of plaetze) this._setzen(f, _m.compose(_p.set(t.x, t.y, t.z), _q.setFromAxisAngle(Y, t.dreh || 0), _s.setScalar(t.gr ?? 1)));
  }
  // Einzelnes Objekt, das schon an seinem Platz steht (Truhen)
  objekt(o) {
    const netze = [];
    o.updateWorldMatrix(true, true);
    _t.copy(o.matrixWorld);
    const inv = _t.clone().invert();
    o.traverse(n => { if (n.isMesh && n.visible) netze.push({ geo: n.geometry, mat: n.material, m: inv.clone().multiply(n.matrixWorld) }); });
    const f = form(netze);
    if (f.orte.length) this._setzen(f, _t);
  }
  _setzen(f, m) {
    const ort = Math.floor(m.elements[12] / KACHEL) + ',' + Math.floor(m.elements[14] / KACHEL);
    const spiegel = m.determinant() < 0;
    [f.einfach, f.doppelt, f.fuss].forEach((ecken, seite) => {
      if (!ecken.length) return;
      const k = ort + ',' + seite;
      let K = this.kacheln.get(k);
      if (!K) this.kacheln.set(k, K = { seite, orte: [], ecken: [] });
      const ab = K.orte.length / 3, neu = new Map();
      for (let i = 0; i < ecken.length; i++) {
        const e = ecken[spiegel ? i - i % 3 + 2 - i % 3 : i];
        let n = neu.get(e);
        if (n === undefined) { n = ab + neu.size; neu.set(e, n); _v.fromArray(f.orte, e * 3).applyMatrix4(m); K.orte.push(_v.x, _v.y, _v.z); }
        K.ecken.push(n);
      }
    });
  }
  bauen(gruppe) {
    let n = 0;
    for (const K of this.kacheln.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(K.orte, 3));
      g.setIndex(K.ecken);
      g.computeBoundingSphere();
      const netz = new T.Mesh(g, K.seite === 2 ? vorn() : stoffe()[K.seite]);
      netz.name = 'schattenwurf'; netz.castShadow = true; netz.receiveShadow = false; netz.layers.set(SCHATTEN_EBENE);
      netz.matrixAutoUpdate = false;
      gruppe.add(netz); n += K.ecken.length / 3;
    }
    const info = { netze: this.kacheln.size, dreiecke: n };
    this.kacheln.clear();
    return info;
  }
}
