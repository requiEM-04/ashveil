// Dauerhafter Fortschritt: Erbe sammeln und im Ahnenhain ausgeben. Gilt für alle künftigen Inseln.

export const AHNEN = [
  { id: 'kraft', name: 'Tiefer Brunnen', basis: 6, max: 10, text: n => `Kraftspeicher ${60 + 20 * n} → ${80 + 20 * n}` },
  { id: 'glaube', name: 'Lauter Chor', basis: 8, max: 10, text: n => `Glaube +${12 * n} % → +${12 * (n + 1)} %` },
  { id: 'ernte', name: 'Fruchtbarer Boden', basis: 6, max: 8, text: n => `Nahrung +${15 * n} % → +${15 * (n + 1)} %` },
  { id: 'leute', name: 'Mehr Siedler', basis: 10, max: 3, text: n => `Start mit ${3 + n} → ${4 + n} Leuten` },
  { id: 'guenstig', name: 'Leichte Hand', basis: 9, max: 5, text: n => `Zauber ${Math.round((1 - Math.pow(0.92, n)) * 100)} % → ${Math.round((1 - Math.pow(0.92, n + 1)) * 100)} % günstiger` },
  { id: 'laterne', name: 'Hellere Laternen', basis: 14, max: 2, text: n => `Laternen schützen ${1 + n} → ${2 + n} Felder weit` },
  { id: 'sicht', name: 'Weiter Blick', basis: 15, max: 2, text: n => `Beim Start ${n} → ${n + 1} Ring mehr sichtbar` },
  { id: 'regen', name: 'Regenruf', basis: 12, max: 1, text: () => 'Schaltet den Zauber Regen frei' },
];

export const neueMeta = () => ({ v: 1, erbe: 0, stufe: 1, inseln: 0, siege: 0, besteStufe: 0, upg: {}, tipps: {} });

export const kostenVon = (def, stand) => Math.round(def.basis * Math.pow(stand + 1, 1.5));

export function effekte(meta) {
  const u = meta?.upg || {};
  return {
    kraftMax: 60 + 20 * (u.kraft || 0),
    glaube: 1 + 0.12 * (u.glaube || 0),
    ernte: 1 + 0.15 * (u.ernte || 0),
    leute: u.leute || 0,
    guenstig: Math.pow(0.92, u.guenstig || 0),
    laterne: 1 + (u.laterne || 0),
    sicht: u.sicht || 0,
    regen: (u.regen || 0) > 0,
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
