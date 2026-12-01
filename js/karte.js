// Erzeugt eine Insel aus unregelmäßigen Regionen (Voronoi-Zellen mit natürlich gewellten Grenzen).
// Alles hängt nur vom Seed ab: Gespeichert wird der Seed, die Karte entsteht beim Laden neu.
import { zufallVon, hash } from './hex.js?v=0.6.0';

export const GELAENDE = {
  wiese: { name: 'Wiese' },
  wald: { name: 'Wald' },
  fels: { name: 'Fels' },
  see: { name: 'See' },
};
const NAMEN = {
  wiese: ['Heuwiesen', 'Kleeau', 'Blumenau', 'Weite Wiese', 'Grasland', 'Sanfte Weide', 'Hasenfeld', 'Lerchenau', 'Sonnenhang', 'Mühlenwiese', 'Rainfeld', 'Distelgrund'],
  wald: ['Moosgrund', 'Tannenhain', 'Dunkelforst', 'Farnwald', 'Birkenhain', 'Eulenwald', 'Buchenhang', 'Fuchsbau', 'Harzwald', 'Pilzgrund'],
  fels: ['Grauer Hang', 'Steinfeld', 'Schieferkamm', 'Geröllhalde', 'Kieselgrat', 'Felsenrund', 'Adlerklippe', 'Granitbuckel'],
  see: ['Spiegelsee', 'Schilfufer', 'Nebelsee', 'Krötenteich', 'Weidenufer', 'Stiller Grund', 'Otternbucht', 'Seerosenteich'],
};
// Besondere Orte: ein bestimmtes Gebäude bringt dort doppelt, die Ruine birgt einen Fund
export const ORTE = {
  quelle: { name: 'Klare Quelle', typ: 'wiese', bau: 'acker', text: 'Äcker hier bringen doppelt so viel.' },
  eiche: { name: 'Uralte Eiche', typ: 'wald', bau: 'holz', text: 'Holzfäller hier bringen doppelt so viel.' },
  ader: { name: 'Erzader', typ: 'fels', bau: 'stein', text: 'Steinbrüche hier bringen doppelt so viel.' },
  fischgrund: { name: 'Fischgründe', typ: 'see', bau: 'fischer', text: 'Fischer hier fangen doppelt so viel.' },
  ruine: { name: 'Alte Ruine', typ: null, bau: null, text: 'Beim Erkunden findet man hier Vorräte.' },
};

export const regionenAnzahl = nr => Math.min(24, 10 + 3 * nr);   // Insel 1: 13 Regionen

const abst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Voronoi-Zelle von Punkt i als konvexes Polygon; jede Kante weiß, zu welchem Nachbarpunkt sie gehört
function zelle(i, punkte, gross) {
  let poly = [[-gross, -gross, -1], [gross, -gross, -1], [gross, gross, -1], [-gross, gross, -1]];
  const [px, py] = punkte[i];
  for (let j = 0; j < punkte.length; j++) {
    if (j === i) continue;
    const [qx, qy] = punkte[j], nx = qx - px, ny = qy - py, mx = (px + qx) / 2, my = (py + qy) / 2;
    const d = v => (v[0] - mx) * nx + (v[1] - my) * ny;
    if (poly.every(v => d(v) <= 0)) continue;
    const neu = [];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length], da = d(a), db = d(b);
      if (da <= 0) neu.push(a);
      if ((da <= 0) !== (db <= 0)) {
        const t = da / (da - db), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        neu.push([x, y, da <= 0 ? j : a[2]]);
      }
    }
    poly = neu;
    if (poly.length < 3) break;
  }
  return poly;
}

function schwerpunkt(poly) {
  let a = 0, cx = 0, cy = 0;
  for (let k = 0; k < poly.length; k++) {
    const [x0, y0] = poly[k], [x1, y1] = poly[(k + 1) % poly.length], f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  a /= 2;
  return { x: cx / (6 * a), y: cy / (6 * a), flaeche: Math.abs(a) };
}

// Gewellte Linie zwischen zwei Punkten; gleiche Kante ergibt immer die gleiche Linie
function welle(a, b, tiefe, staerke, zf) {
  if (tiefe === 0) return [a];
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const s = (zf() - 0.5) * staerke;
  const m = [mx - dy * s, my + dx * s];
  return [...welle(a, m, tiefe - 1, staerke * 0.62, zf), ...welle(m, b, tiefe - 1, staerke * 0.62, zf)];
}

export function punktInPoly(x, y, poly) {
  let drin = false;
  for (let k = 0, j = poly.length - 1; k < poly.length; j = k++) {
    const [xi, yi] = poly[k], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}

// opts: { extra: zusätzliche Regionen, mix: { gelaende: Gewicht }, freunde, raeuber, ruinen }
export function karteErzeugen(seed, nr = 1, opts = {}) {
  const zf = zufallVon(seed);
  const N = regionenAnzahl(nr) + (opts.extra || 0);
  const R = 400 * Math.sqrt(N / 13);
  // Punkte für das Land: gut verteilt in einer leicht unregelmäßigen Scheibe
  const phase = zf() * 6.28, land = [];
  let minD = R * Math.sqrt(Math.PI / N) * 0.9, versuche = 0;
  while (land.length < N) {
    if (++versuche % 4000 === 0) minD *= 0.92;
    const a = zf() * Math.PI * 2, r = R * 0.86 * Math.sqrt(zf()) * (1 + 0.12 * Math.sin(3 * a + phase));
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    if (land.every(q => abst(p, q) >= minD)) land.push(p);
  }
  // Meer drumherum: zwei Ringe, damit die Küste natürlich wirkt
  const meer = [];
  const M = Math.round(N * 1.5);
  for (let k = 0; k < M; k++) {
    const a = (k + zf() * 0.6) / M * Math.PI * 2, r = R * (1.12 + zf() * 0.22);
    meer.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; meer.push([Math.cos(a) * R * 2.4, Math.sin(a) * R * 2.4]); }
  // Zwei Runden Glätten (Punkte in die Mitte ihrer Zelle schieben)
  for (let runde = 0; runde < 2; runde++) {
    const alle = [...land, ...meer];
    for (let i = 0; i < N; i++) { const c = schwerpunkt(zelle(i, alle, R * 4)); land[i] = [c.x, c.y]; }
  }
  const alle = [...land, ...meer];
  const zellen = land.map((_, i) => zelle(i, alle, R * 4));

  // Kanten mit Wellen; jede Kante wird nur einmal berechnet
  const kantenCache = new Map();
  const linie = (i, j, a, b) => {
    const kuste = j >= N;
    const key = kuste ? `${i}~${j}` : `${Math.min(i, j)}-${Math.max(i, j)}`;
    let e = kantenCache.get(key);
    if (!e) {
      const zfk = zufallVon((hash(Math.min(i, j), Math.max(i, j), seed % 9973) * 4294967296) >>> 0);
      const [s, t] = kuste || i < j ? [a, b] : [b, a];
      const pts = welle(s, t, kuste ? 4 : 3, kuste ? 0.42 : 0.3, zfk);
      e = { von: s, pts };
      kantenCache.set(key, e);
    }
    // Richtung passend zur Zelle
    if (abst(e.von, a) < 1e-6 || (!kuste && abst(e.von, a) < abst(e.von, b))) return e.pts;
    return [a, ...e.pts.slice(1).reverse()];
  };

  const regionen = zellen.map((poly, i) => {
    const c = schwerpunkt(poly);
    const umriss = [];
    const nachbarn = new Set(), kueste = [];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length], j = a[2];
      if (j >= 0 && j < N) nachbarn.add(j);
      else kueste.push(k);
      umriss.push(...linie(i, j < 0 ? N + 999 : j, a, b));
    }
    // Innenradius grob: kleinster Abstand der Mitte zu einer Kante
    let rin = Infinity;
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((c.x - a[0]) * dx + (c.y - a[1]) * dy) / (dx * dx + dy * dy)));
      rin = Math.min(rin, Math.hypot(c.x - a[0] - dx * t, c.y - a[1] - dy * t));
    }
    return { id: i, x: c.x, y: c.y, flaeche: c.flaeche, poly: poly.map(p => [p[0], p[1]]), umriss, nachbarn: [...nachbarn], kueste: kueste.length > 0, rin };
  });

  // Start: die Region nahe der Mitte
  const start = regionen.reduce((b, r) => (Math.hypot(r.x, r.y) < Math.hypot(b.x, b.y) ? r : b)).id;
  // Abstand im Nachbarschafts-Graph
  const tiefe = regionen.map(() => Infinity);
  tiefe[start] = 0;
  const schlange = [start];
  while (schlange.length) { const i = schlange.shift(); for (const j of regionen[i].nachbarn) if (tiefe[j] === Infinity) { tiefe[j] = tiefe[i] + 1; schlange.push(j); } }

  // Gelände
  const mix = { wiese: 0.42, wald: 0.26, fels: 0.16, see: 0.16, ...(opts.mix || {}) };
  const summe = Object.values(mix).reduce((a, b) => a + b, 0);
  const wuerfeln = () => { let x = zf() * summe; for (const [t, w] of Object.entries(mix)) { x -= w; if (x < 0) return t; } return 'wiese'; };
  for (const r of regionen) r.typ = wuerfeln();
  regionen[start].typ = 'wiese';
  // Rund um den Start: mindestens ein Wald und ein Fels oder See
  const nb = [...regionen[start].nachbarn].sort(() => zf() - 0.5);
  if (!nb.some(j => regionen[j].typ === 'wald') && nb[0] != null) regionen[nb[0]].typ = 'wald';
  if (!nb.some(j => regionen[j].typ === 'fels' || regionen[j].typ === 'see') && nb[1] != null) regionen[nb[1]].typ = zf() < 0.5 ? 'fels' : 'see';
  if (!nb.some(j => regionen[j].typ === 'wiese') && nb[2] != null) regionen[nb[2]].typ = 'wiese';
  // Von jedem etwas
  for (const t of ['wald', 'fels', 'see']) if (!regionen.some(r => r.typ === t)) { const r = regionen.filter(x => x.id !== start && x.typ === 'wiese')[0]; if (r) r.typ = t; }

  // Größe: Bauplätze nach Fläche
  const flaechen = regionen.map(r => r.flaeche).sort((a, b) => a - b);
  for (const r of regionen) {
    const rang = flaechen.indexOf(r.flaeche) / regionen.length;
    r.groesse = r.typ === 'see' ? 2 : rang > 0.66 ? 4 : rang > 0.25 ? 3 : 2;
    r.reich = r.typ !== 'see' && r.id !== start && zf() < 0.18;
  }
  regionen[start].groesse = 4;

  // Namen
  const benutzt = new Set();
  for (const r of regionen) {
    if (r.id === start) { r.name = 'Lichtung'; continue; }
    const liste = NAMEN[r.typ].filter(n => !benutzt.has(n));
    r.name = liste.length ? liste[Math.floor(zf() * liste.length)] : NAMEN[r.typ][0] + ' ' + (r.id + 1);
    benutzt.add(r.name);
  }

  // Besondere Orte
  const frei = regionen.filter(r => r.id !== start);
  const anzOrte = Math.max(2, Math.round(N / 4)) + (opts.ruinen || 0);
  for (let k = 0; k < anzOrte && frei.length; k++) {
    const r = frei.splice(Math.floor(zf() * frei.length), 1)[0];
    const passend = Object.entries(ORTE).find(([, o]) => o.typ === r.typ);
    r.ort = zf() < 0.3 || k >= anzOrte - (opts.ruinen || 0) || !passend ? (r.typ === 'see' ? passend?.[0] || null : 'ruine') : passend[0];
  }

  // Lager im Nebel: freundliche Siedler und Räuber, nicht direkt am Start
  const lager = [];
  const kandidaten = regionen.filter(r => tiefe[r.id] >= 2 && r.typ !== 'see' && !r.ort);
  const nimm = (min) => { const k = kandidaten.filter(r => tiefe[r.id] >= min && !lager.includes(r.id)); if (!k.length) return null; const r = k[Math.floor(zf() * k.length)]; lager.push(r.id); return r; };
  const wuensche = [{ holz: 25 }, { nahrung: 30 }, { muenzen: 25 }, { stein: 15 }, { holz: 20, nahrung: 15 }];
  for (let k = 0; k < (opts.freunde ?? 2); k++) {
    const r = nimm(2);
    if (r) r.lager = { art: 'freunde', leute: 3 + Math.floor(zf() * 3), wunsch: { ...wuensche[Math.floor(zf() * wuensche.length)] } };
  }
  for (let k = 0; k < (opts.raeuber ?? 1); k++) {
    const r = nimm(3) || nimm(2);
    if (r) r.lager = { art: 'raeuber' };
  }

  // Bauplätze im Inneren und Deko-Punkte
  for (const r of regionen) {
    const rr = Math.max(18, r.rin * 0.5), start0 = zf() * Math.PI * 2;
    r.plaetze = Array.from({ length: r.groesse }, (_, k) => {
      const a = start0 + k / r.groesse * Math.PI * 2;
      return [r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * 0.8 + 8];
    });
    r.deko = [];
    const anz = r.typ === 'wald' ? 26 : r.typ === 'fels' ? 10 : r.typ === 'see' ? 6 : 12;
    for (let k = 0, v = 0; k < anz && v < 400; v++) {
      const x = r.x + (zf() - 0.5) * r.rin * 3, y = r.y + (zf() - 0.5) * r.rin * 3;
      if (!punktInPoly(x, y, r.poly)) continue;
      // Abstand zu Rand, Plätzen und Namensschild
      let nah = false;
      for (let e = 0; e < r.poly.length && !nah; e++) {
        const a = r.poly[e], b = r.poly[(e + 1) % r.poly.length], dx = b[0] - a[0], dy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
        if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < 16) nah = true;
      }
      if (nah || r.plaetze.some(p => Math.hypot(p[0] - x, p[1] - y) < 26) || (Math.abs(x - r.x) < 50 && Math.abs(y - r.y - r.rin * 0.7) < 22)) continue;
      r.deko.push([x, y, zf()]);
      k++;
    }
  }
  return { seed, nr, N, R, start, regionen, tiefe };
}
