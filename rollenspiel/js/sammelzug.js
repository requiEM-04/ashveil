// Feste Bauteile auf Stufe „leicht“: alle Formen mit demselben Werkstoff in einem Netz (BatchedMesh), also ein Zeichenaufruf je Stoff
// statt einem je Teil und Detailstufe. Die Plätze stehen fest; der Verteiler (elbfurt.js lagerLod) schaltet je Platz nur die
// Detailstufe um oder ihn ganz weg. Schatten wirft hier nichts (auf „leicht“ macht das schattenwurf.js).
import * as T from 'drei';
import { durchsicht } from './durchsicht.js?v=n0.121';

const _m = new T.Matrix4(), _t = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), Y = new T.Vector3(0, 1, 0);

// Nur Formen mit gleichen Eckendaten passen in ein Netz
const bauart = g => (g.index ? 'i' : 'o') + Object.keys(g.attributes).sort().map(k => { const a = g.attributes[k]; return k + a.itemSize + (a.normalized ? 'n' : '') + a.array.constructor.name; }).join();

export class Sammelzug {
  constructor(gruppe) { this.gruppe = gruppe; this.zuege = new Map(); }
  static passt(netze) { return netze.every(n => !Array.isArray(n.mat) && !n.mat.transparent && !Object.keys(n.geo.morphAttributes).length); }
  // eine Detailstufe einer Art an allen Plätzen; zurück kommt der Schalter: stufe.zeigen(platz, an)
  dazu(netze, plaetze) {
    const stufe = { netze: netze.map(n => ({ geometry: n.geo, userData: { m: n.m } })), nummern: plaetze.map(() => []), zeigen(i, an) { for (const [Z, id] of this.nummern[i]) { Z.netz.setVisibleAt(id, an); Z.zahl += an ? 1 : -1; } } };
    for (const n of netze) {
      const k = n.mat.uuid + bauart(n.geo);
      let Z = this.zuege.get(k);
      if (!Z) this.zuege.set(k, Z = { mat: n.mat, formen: new Map(), plaetze: 0, ecken: 0, kanten: 0, warten: [], netz: null, zahl: 0 });
      if (!Z.formen.has(n.geo)) { Z.formen.set(n.geo, -1); Z.ecken += n.geo.attributes.position.count; Z.kanten += n.geo.index?.count || 0; }
      Z.plaetze += plaetze.length; Z.warten.push({ n, plaetze, stufe });
    }
    return stufe;
  }
  bauen() {
    for (const Z of this.zuege.values()) {
      const b = Z.netz = new T.BatchedMesh(Z.plaetze, Z.ecken, Math.max(1, Z.kanten), Z.mat);
      b.name = 'zug_' + Z.mat.name; b.frustumCulled = b.perObjectFrustumCulled = b.sortObjects = false; b.castShadow = false; b.receiveShadow = true;
      durchsicht(Z.mat);
      for (const g of Z.formen.keys()) Z.formen.set(g, b.addGeometry(g));
      for (const { n, plaetze, stufe } of Z.warten) plaetze.forEach((t, i) => {
        const id = b.addInstance(Z.formen.get(n.geo));
        b.setMatrixAt(id, _t.multiplyMatrices(_m.compose(_p.set(t.x, t.y, t.z), _q.setFromAxisAngle(Y, t.dreh), _s.setScalar(t.gr)), n.m)); b.setVisibleAt(id, false);
        stufe.nummern[i].push([Z, id]);
      });
      Z.warten = null; this.gruppe.add(b);
    }
  }
  // leere Netze aus (alle = vor dem ersten Bild: an lassen, damit das Vorwärmen ihre Shader übersetzt)
  leereAus(alle) { for (const Z of this.zuege.values()) Z.netz.visible = alle || Z.zahl > 0; }
}
