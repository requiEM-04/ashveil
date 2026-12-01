// Dauerhafter Fortschritt: Erbe sammeln und im Ahnenhain ausgeben. Gilt für alle künftigen Inseln.

const pct = (f, n) => Math.round((1 - Math.pow(f, n)) * 100);

export const AHNEN = [
  { id: 'fleiss', name: 'Fleißige Hände', basis: 5, max: 10, text: n => `Alle Gebäude +${15 * n} % → +${15 * (n + 1)} %` },
  { id: 'ernte', name: 'Fruchtbarer Boden', basis: 5, max: 6, text: n => `Nahrung +${20 * n} % → +${20 * (n + 1)} %` },
  { id: 'licht', name: 'Helle Seele', basis: 6, max: 6, text: n => `Lichten ${pct(0.92, n)} % → ${pct(0.92, n + 1)} % günstiger` },
  { id: 'bau', name: 'Geschickte Baumeister', basis: 8, max: 6, text: n => `Bauen ${pct(0.94, n)} % → ${pct(0.94, n + 1)} % günstiger` },
  { id: 'lager', name: 'Große Speicher', basis: 6, max: 5, text: n => `Speicher +${25 * n} % → +${25 * (n + 1)} %` },
  { id: 'start', name: 'Vorrat der Ahnen', basis: 4, max: 5, text: n => `Start mit +${20 * n} → +${20 * (n + 1)} Holz und Nahrung` },
  { id: 'leute', name: 'Mehr Siedler', basis: 8, max: 4, text: n => `Start mit ${2 + n} → ${3 + n} Leuten` },
  { id: 'funde', name: 'Glückliche Hand', basis: 10, max: 4, text: n => `Funde im Nebel +${30 * n} % → +${30 * (n + 1)} %` },
];

export const neueMeta = () => ({ v: 2, erbe: 0, insel: 1, inseln: 0, gerettet: 0, upg: {}, tutorial: false, tipps: {} });

export const kostenVon = (def, stand) => Math.round(def.basis * Math.pow(stand + 1, 1.5));

export function effekte(meta) {
  const u = meta?.upg || {};
  return {
    prod: 1 + 0.15 * (u.fleiss || 0),
    ernte: 1 + 0.2 * (u.ernte || 0),
    licht: Math.pow(0.92, u.licht || 0),
    bau: Math.pow(0.94, u.bau || 0),
    lager: 1 + 0.25 * (u.lager || 0),
    start: 20 * (u.start || 0),
    leute: u.leute || 0,
    funde: 1 + 0.3 * (u.funde || 0),
  };
}

// Gibt die neue Meta zurück oder wirft einen lesbaren Fehler
export function kaufen(meta, id) {
  const def = AHNEN.find(a => a.id === id);
  if (!def) throw new Error('Unbekannte Verbesserung');
  const stand = meta.upg[id] || 0;
  if (stand >= def.max) throw new Error('Schon ganz ausgebaut.');
  const k = kostenVon(def, stand);
  if (meta.erbe < k) throw new Error('Dafür reicht dein Erbe noch nicht.');
  return { ...meta, erbe: meta.erbe - k, upg: { ...meta.upg, [id]: stand + 1 } };
}
