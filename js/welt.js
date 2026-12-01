// Erzeugt eine Insel: Höhen, Gelände, Startdorf in der Mitte, Nebel rundherum.
import { spirale, abstand, zufallVon, NACHBARN } from './hex.js?v=0.1.1';

export const GELAENDE = {
  wiese: { name: 'Wiese' },
  wald: { name: 'Wald' },
  acker: { name: 'Acker' },
  fels: { name: 'Fels' },
  wasser: { name: 'Wasser' },
  moor: { name: 'Moor' },
};

export const inselRadius = stufe => Math.min(6, 4 + Math.floor((stufe - 1) / 2));

export function inselErzeugen(seed, stufe, sicht) {
  const R = inselRadius(stufe);
  const zf = zufallVon(seed);
  // Weiche Hügel und Senken ergeben das Höhenfeld
  const huegel = Array.from({ length: 6 }, () => ({
    q: (zf() * 2 - 1) * R, r: (zf() * 2 - 1) * R, s: 1.3 + zf() * 2.2, a: zf() < 0.4 ? -1.1 : 1,
  }));
  const felder = spirale(R).map(([q, r]) => {
    const d = abstand(q, r, 0, 0);
    let h = 1.15;
    for (const b of huegel) {
      const x = abstand(q, r, Math.round(b.q), Math.round(b.r)) / b.s;
      h += b.a * Math.exp(-x * x) * 1.5;
    }
    h += (zf() - 0.5) * 0.7 - (d / R) * 0.35;
    let typ, hoehe = 0;
    if (h < 0.45) typ = 'wasser';
    else if (h < 0.75) typ = 'moor';
    else {
      hoehe = h < 1.35 ? 0 : h < 1.85 ? 1 : h < 2.35 ? 2 : 3;
      typ = hoehe === 3 || (hoehe === 2 && zf() < 0.3) ? 'fels' : zf() < 0.46 ? 'wald' : 'wiese';
    }
    return { q, r, typ, h: hoehe, nebel: d > sicht, bau: null, holz: typ === 'wald' ? 28 + Math.round(zf() * 18) : 0, schutz: 0, baut: -9 };
  });
  const ix = new Map(felder.map((f, i) => [f.q + ',' + f.r, i]));
  const an = (q, r) => felder[ix.get(q + ',' + r)];

  // Startdorf: Herd in der Mitte, rundherum ein brauchbarer Ring
  Object.assign(an(0, 0), { typ: 'wiese', h: 1, bau: 'herd', holz: 0 });
  const ring = ['wiese', 'wald', 'wiese', 'wasser', 'wald', 'wiese'];
  const dreh = Math.floor(zf() * 6);
  NACHBARN.forEach(([dq, dr], k) => {
    const typ = ring[(k + dreh) % 6];
    Object.assign(an(dq, dr), { typ, h: typ === 'wasser' ? 0 : 1, bau: null, holz: typ === 'wald' ? 40 : 0 });
  });
  // Die erste Hütte auf der ersten Wiese im Ring
  const erste = NACHBARN.map(([dq, dr]) => an(dq, dr)).find(f => f.typ === 'wiese');
  erste.bau = 'huette';
  // Etwas Fels und Wald im zweiten Ring, damit Stein und Holz erreichbar sind
  const ring2 = felder.filter(f => abstand(f.q, f.r, 0, 0) === 2);
  const fels = ring2[Math.floor(zf() * ring2.length)];
  Object.assign(fels, { typ: 'fels', h: 2, holz: 0 });
  const rest = ring2.filter(f => f !== fels && f.typ !== 'wald');
  if (rest.length) {
    const w = rest[Math.floor(zf() * rest.length)];
    Object.assign(w, { typ: 'wald', h: Math.max(1, w.h), holz: 36 });
  }
  return felder;
}
