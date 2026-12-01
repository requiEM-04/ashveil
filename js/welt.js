// Erzeugt eine flache Hex-Insel: Gelände, ein paar Funde im Nebel, das Lagerfeuer in der Mitte.
import { spirale, abstand, zufallVon, NACHBARN } from './hex.js?v=0.2.1';

export const GELAENDE = {
  wiese: { name: 'Wiese' },
  wald: { name: 'Wald' },
  fels: { name: 'Fels' },
  wasser: { name: 'Wasser' },
};

export const inselRadius = nr => Math.min(7, 4 + nr);   // Insel 1: Radius 5

export function inselErzeugen(seed, nr, sicht, fundFaktor = 1) {
  const R = inselRadius(nr);
  const zf = zufallVon(seed);
  // Zwei weiche Felder (Feuchte, Fels) entscheiden das Gelände, dazu etwas Zufall
  const flecken = Array.from({ length: 10 }, () => ({
    q: Math.round((zf() * 2 - 1) * R), r: Math.round((zf() * 2 - 1) * R), s: 1.2 + zf() * 2, art: zf(),
  }));
  const felder = spirale(R).map(([q, r]) => {
    let nass = 0, hart = 0;
    for (const f of flecken) {
      const x = abstand(q, r, f.q, f.r) / f.s, w = Math.exp(-x * x);
      if (f.art < 0.3) nass += w; else if (f.art < 0.6) hart += w;
    }
    const z = zf();
    let typ = 'wiese';
    if (nass > 0.8 + z * 0.25) typ = 'wasser';
    else if (hart > 0.45 + z * 0.3) typ = 'fels';
    else if (z < 0.42) typ = 'wald';
    const d = abstand(q, r, 0, 0);
    return { q, r, typ, nebel: d > sicht, bau: null, stufe: 0, fund: null };
  });
  const ix = new Map(felder.map((f, i) => [f.q + ',' + f.r, i]));
  const an = (q, r) => felder[ix.get(q + ',' + r)];

  // Mitte: das Lagerfeuer. Erster Ring: von allem etwas, damit der Anfang immer klappt
  Object.assign(an(0, 0), { typ: 'wiese', bau: 'feuer', stufe: 1 });
  const ring = ['wald', 'wiese', 'wasser', 'wiese', 'fels', 'wiese'];
  const dreh = Math.floor(zf() * 6);
  NACHBARN.forEach(([dq, dr], k) => Object.assign(an(dq, dr), { typ: ring[(k + dreh) % 6] }));

  // Von jedem Gelände genug, in kleinen Gruppen
  const mindest = { fels: 0.12, wasser: 0.12, wald: 0.22 };
  for (const [typ, anteil] of Object.entries(mindest)) {
    let n = felder.filter(f => f.typ === typ).length, sicherung = 0;
    while (n < anteil * felder.length && sicherung++ < 200) {
      const f = felder[Math.floor(zf() * felder.length)];
      if (abstand(f.q, f.r, 0, 0) < 2 || f.typ !== 'wiese') continue;
      f.typ = typ; n++;
      for (const [dq, dr] of NACHBARN) {
        const g = an(f.q + dq, f.r + dr);
        if (g && g.typ === 'wiese' && abstand(g.q, g.r, 0, 0) >= 2 && zf() < 0.45) { g.typ = typ; n++; }
      }
    }
  }

  // Funde im Nebel: Vorräte, die beim Lichten zum Vorschein kommen
  const arten = [['holz', 30], ['stein', 15], ['nahrung', 25], ['licht', 20]];
  for (const f of felder) {
    const d = abstand(f.q, f.r, 0, 0);
    if (d >= 2 && zf() < 0.09 * fundFaktor) {
      const [res, basis] = arten[Math.floor(zf() * arten.length)];
      f.fund = { [res]: Math.round(basis * (1 + d * 0.6) * fundFaktor) };
    }
  }
  return felder;
}
