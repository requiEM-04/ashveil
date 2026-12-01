// Erzeugt eine flache Hex-Insel aus Regionen: jede Region hat einen Namen, ein Gelände-Thema
// und ein besonderes Feld. In der Mitte die Lichtung mit dem Lagerfeuer, im Nebel ein paar Funde.
import { spirale, abstand, zufallVon, NACHBARN, hash } from './hex.js?v=0.3.0';

export const GELAENDE = {
  wiese: { name: 'Wiese' },
  wald: { name: 'Wald' },
  fels: { name: 'Fels' },
  wasser: { name: 'Wasser' },
};

// Themen der Regionen: welches Gelände wie oft vorkommt, und mögliche Namen
export const THEMEN = {
  lichtung: { name: 'Lichtung', mix: {} },
  hain: { mix: { wald: 0.46, wiese: 0.46, fels: 0.08 }, namen: ['Moosgrund', 'Tannenhain', 'Dunkelforst', 'Farnwald', 'Birkenhain', 'Eulenwald'] },
  wiesen: { mix: { wiese: 0.78, wald: 0.1, wasser: 0.12 }, namen: ['Weite Wiese', 'Kleeau', 'Heuwiesen', 'Blumenau', 'Grasland', 'Sanfte Weide'] },
  see: { mix: { wasser: 0.36, wiese: 0.52, wald: 0.12 }, namen: ['Spiegelsee', 'Schilfufer', 'Nebelsee', 'Weidenufer', 'Krötenteich', 'Stiller Grund'] },
  hang: { mix: { fels: 0.4, wiese: 0.48, wald: 0.12 }, namen: ['Grauer Hang', 'Steinfeld', 'Schieferkamm', 'Geröllhalde', 'Kieselgrat', 'Felsenrund'] },
};

// Besondere Felder: ein Gebäude darauf bringt doppelt so viel
export const BESONDERS = {
  wald: { id: 'eiche', name: 'Uralte Eiche' },
  wiese: { id: 'erde', name: 'Schwarze Erde' },
  fels: { id: 'ader', name: 'Erzader' },
  wasser: { id: 'quelle', name: 'Klare Quelle' },
};
export const besondersName = typ => BESONDERS[typ]?.name || 'Besonderes Feld';

export const inselRadius = nr => Math.min(7, 4 + nr);   // Insel 1: Radius 5

// opts: { radius: zusätzliche Ringe, mix: { gelaende: zusätzlicher Anteil } } aus den Merkmalen der Insel
export function inselErzeugen(seed, nr, sicht, fundFaktor = 1, opts = {}) {
  const R = Math.min(8, inselRadius(nr) + (opts.radius || 0));
  const zf = zufallVon(seed);
  const felder = spirale(R).map(([q, r]) => ({ q, r, typ: 'wiese', nebel: abstand(q, r, 0, 0) > sicht, bau: null, stufe: 0, fund: null, reg: 0 }));
  const ix = new Map(felder.map((f, i) => [f.q + ',' + f.r, i]));
  const an = (q, r) => felder[ix.get(q + ',' + r)];

  // Regionen: Lichtung in der Mitte, außen ein Ring aus Regionen um Saatpunkte
  const anzahlReg = R <= 5 ? 6 : R === 6 ? 7 : 8;
  const start = zf() * Math.PI * 2;
  const saat = Array.from({ length: anzahlReg }, (_, k) => {
    const w = start + (k + (zf() - 0.5) * 0.5) / anzahlReg * Math.PI * 2, d = R * (0.55 + zf() * 0.2);
    const x = Math.cos(w) * d, y = Math.sin(w) * d;
    // Kartesisch (flache Oberkante) → axial
    const q = Math.round(x / 1.5), r = Math.round(y / 1.7320508 - q / 2);
    return { q, r };
  });
  // Themen: jedes einmal, dann zufällig
  const themenListe = ['hain', 'wiesen', 'see', 'hang'];
  for (let k = themenListe.length - 1; k > 0; k--) { const j = Math.floor(zf() * (k + 1)); [themenListe[k], themenListe[j]] = [themenListe[j], themenListe[k]]; }
  // Weitere Regionen sind meist Wiesenland, damit genug Platz für Hütten und Äcker bleibt
  while (themenListe.length < anzahlReg) themenListe.push(zf() < 0.5 ? 'wiesen' : ['hain', 'see', 'hang'][Math.floor(zf() * 3)]);
  const benutzt = new Set();
  const regionen = [{ id: 0, name: 'Lichtung', thema: 'lichtung', erschlossen: false }];
  saat.forEach((s, k) => {
    const thema = themenListe[k], namen = THEMEN[thema].namen.filter(n => !benutzt.has(n));
    const name = namen[Math.floor(zf() * namen.length)];
    benutzt.add(name);
    regionen.push({ id: k + 1, name, thema, erschlossen: false });
  });
  for (const f of felder) {
    if (abstand(f.q, f.r, 0, 0) <= 1) { f.reg = 0; continue; }
    let best = 1, bd = Infinity;
    saat.forEach((s, k) => {
      const d = abstand(f.q, f.r, s.q, s.r) + hash(f.q * 3 + k, f.r * 5 - k, seed % 997) * 1.3;
      if (d < bd) { bd = d; best = k + 1; }
    });
    f.reg = best;
  }

  // Gelände je Region nach Thema würfeln, dann glätten, damit Gruppen entstehen
  const wuerfeln = basis => {
    const mix = { ...basis };
    for (const [t, w] of Object.entries(opts.mix || {})) mix[t] = (mix[t] || 0) + w;
    const summe = Object.values(mix).reduce((a, b) => a + b, 0);
    let x = zf() * summe;
    for (const [t, w] of Object.entries(mix)) { x -= w; if (x < 0) return t; }
    return 'wiese';
  };
  for (const f of felder) if (f.reg) f.typ = wuerfeln(THEMEN[regionen[f.reg].thema].mix);
  for (let runde = 0; runde < 2; runde++) {
    for (const f of felder) {
      if (!f.reg || zf() > 0.5) continue;
      const zaehl = {};
      for (const [dq, dr] of NACHBARN) { const g = an(f.q + dq, f.r + dr); if (g && g.reg === f.reg) zaehl[g.typ] = (zaehl[g.typ] || 0) + 1; }
      const [top, n] = Object.entries(zaehl).sort((a, b) => b[1] - a[1])[0] || [];
      if (n >= 3) f.typ = top;
    }
  }

  // Mitte: das Lagerfeuer. Erster Ring: von allem etwas, damit der Anfang immer klappt
  Object.assign(an(0, 0), { typ: 'wiese', bau: 'feuer', stufe: 1 });
  const ring = ['wald', 'wiese', 'wasser', 'wiese', 'fels', 'wiese'];
  const dreh = Math.floor(zf() * 6);
  NACHBARN.forEach(([dq, dr], k) => Object.assign(an(dq, dr), { typ: ring[(k + dreh) % 6] }));

  // Von jedem Gelände genug
  const mindest = { fels: 0.08, wasser: 0.08, wald: 0.14 };
  for (const [typ, anteil] of Object.entries(mindest)) {
    let n = felder.filter(f => f.typ === typ).length, sicherung = 0;
    while (n < anteil * felder.length && sicherung++ < 300) {
      const f = felder[Math.floor(zf() * felder.length)];
      if (!f.reg || f.typ !== 'wiese') continue;
      f.typ = typ; n++;
    }
  }

  // Je Region ein besonderes Feld, möglichst innen und auf dem häufigsten Gelände
  for (const reg of regionen) {
    if (!reg.id) continue;
    const eigene = felder.filter(f => f.reg === reg.id);
    reg.groesse = eigene.length;
    const innen = eigene.filter(f => NACHBARN.every(([dq, dr]) => { const g = an(f.q + dq, f.r + dr); return g && g.reg === reg.id; }));
    const zaehl = {};
    for (const f of eigene) zaehl[f.typ] = (zaehl[f.typ] || 0) + 1;
    const haupt = Object.entries(zaehl).sort((a, b) => b[1] - a[1])[0][0];
    const kand = (innen.length ? innen : eigene).filter(f => f.typ === haupt);
    const f = (kand.length ? kand : eigene)[Math.floor(zf() * (kand.length || eigene.length))];
    f.besonders = BESONDERS[f.typ].id;
  }
  regionen[0].groesse = felder.filter(f => f.reg === 0).length;

  // Funde im Nebel: Vorräte, die beim Lichten zum Vorschein kommen
  const arten = [['holz', 30], ['stein', 15], ['nahrung', 25], ['licht', 20]];
  for (const f of felder) {
    const d = abstand(f.q, f.r, 0, 0);
    if (d >= 2 && !f.besonders && zf() < 0.09 * fundFaktor) {
      const [res, basis] = arten[Math.floor(zf() * arten.length)];
      f.fund = { [res]: Math.round(basis * (1 + d * 0.6) * fundFaktor) };
    }
  }
  return { felder, regionen };
}
