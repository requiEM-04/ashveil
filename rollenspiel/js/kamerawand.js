// Kamera-Wände: die Sichtform der Bausatz-Teile als eigene kleine Physik-Welt nur für die Kamera.
// Die Collider der Teile sind schlichte Kästen (für Held und Gegner reicht das), die sichtbare Form ragt aber darüber hinaus:
// Brückenpfeiler über dem Wasser, Gewölbe unter den Bögen, Torbögen, Mauerkronen. Dort steckte die Kamera bis zu 6 s in der Mauer
// (Spielvideo 16.12.). Diese Welt hält die echten Dreiecke (Detailstufe 1) und stößt nur die Kamera; Held und Gegner merken nichts.
// Gebaut wird nach und nach, was in der Nähe des Helden liegt (höchstens ein paar Teile je Bild), Fernes fällt wieder weg.
import { R } from './physik.js?v=n0.135';

const NAH = 24, FERN = 34, JE_BILD = 3;

// Ecken und Dreiecke aller Netze einer Art im Rahmen des Teils (Matrix je Netz schon eingerechnet)
// ab: nur Dreiecke, die ganz über dieser Höhe liegen (m im Rahmen des Teils)
function netzDaten(netze, ab) {
  let nv = 0, ni = 0;
  for (const n of netze) { const p = n.geo.attributes.position; if (!p) continue; nv += p.count; ni += n.geo.index ? n.geo.index.count : p.count; }
  const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const n of netze) {
    const p = n.geo.attributes.position; if (!p) continue;
    const e = n.m.elements, basis = v;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      pos[v * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[v * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[v * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      v++;
    }
    const ix = n.geo.index;
    if (ix) for (let i = 0; i < ix.count; i++) idx[k++] = basis + ix.getX(i);
    else for (let i = 0; i < p.count; i++) idx[k++] = basis + i;
  }
  if (ab === undefined) return { pos, idx };
  const oben = []; for (let i = 0; i < ni; i += 3) if (pos[idx[i] * 3 + 1] > ab && pos[idx[i + 1] * 3 + 1] > ab && pos[idx[i + 2] * 3 + 1] > ab) oben.push(idx[i], idx[i + 1], idx[i + 2]);
  return { pos, idx: new Uint32Array(oben) };
}

export class KameraWaende {
  // arten: [{ liste: [{ x, y, z, dreh, gr }], netze: [{ geo, m }], r, ab }]
  constructor(arten) {
    this.welt = new R.World({ x: 0, y: 0, z: 0 });
    this.plaetze = [];
    for (const a of arten) {
      let daten = null;
      const holen = () => (daten ??= netzDaten(a.netze, a.ab));
      for (const t of a.liste) this.plaetze.push({ t, r: a.r * (t.gr || 1), holen, c: null });
    }
    this.geaendert = false;
    this.zahl = 0;
  }

  bauen(P) {
    const { pos, idx } = P.holen(), gr = P.t.gr || 1;
    const ecken = gr === 1 ? pos : pos.map(x => x * gr);
    const h = (P.t.dreh || 0) / 2;
    const desc = R.ColliderDesc.trimesh(ecken, idx).setTranslation(P.t.x, P.t.y, P.t.z).setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) });
    P.c = this.welt.createCollider(desc);
    this.zahl++;
  }

  // je Bild: Teile um den Helden bauen, ferne lösen. sofort: alles in der Nähe auf einmal (Start, Zurücksetzen)
  bild(p, sofort = false) {
    let gebaut = 0;
    for (const P of this.plaetze) {
      const d = Math.hypot(P.t.x - p.x, P.t.z - p.z) - P.r;
      if (!P.c && d < NAH && (sofort || gebaut < JE_BILD)) { this.bauen(P); gebaut++; this.geaendert = true; }
      else if (P.c && d > FERN) { this.welt.removeCollider(P.c, false); P.c = null; this.zahl--; this.geaendert = true; }
    }
    // Abfragen laufen über die Breitphase; die rückt neue Collider erst mit einem Schritt ein (ohne Körper kostet er fast nichts)
    if (this.geaendert) { this.welt.step(); this.geaendert = false; }
  }

  frei() { try { this.welt.free(); } catch (e) { /* schon frei */ } }
}
