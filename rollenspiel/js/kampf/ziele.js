// Alles, was Waffen treffen können, unter einer Schnittstelle: Übungspuppen und Gegner.
// Jedes Ziel hat p (Fußpunkt), rumpf und kopf (Weltpunkte) und gehört zu einer Gruppe mit stoss() und schaden().
export class Ziele {
  constructor(...gruppen) {
    this.gruppen = gruppen;
    const self = this;
    // Collider-Handle → { puppe, teil }; mit Trefferpunkt entscheidet die Höhe über Kopf oder Rumpf
    this.handles = {
      has(h) { return self.gruppen.some(g => g.handles.has(h)); },
      get(h, punkt = null) {
        for (const g of self.gruppen) {
          const i = g.handles.get(h);
          if (!i) continue;
          if (i.puppe.tot) return null;
          if (punkt && i.puppe.kopfAb != null && !i.fest) return { puppe: i.puppe, teil: punkt.y > i.puppe.p.y + i.puppe.kopfAb ? 'kopf' : 'rumpf' };
          return i;
        }
        return null;
      },
    };
  }
  get liste() { return this.gruppen.flatMap(g => g.liste.filter(z => !z.tot)); }
  // auch die toten (Zustände aufräumen): Gruppen mit eigenem alle (Mitspieler: liste ist leer, solange einer tot ist)
  get alle() { return this.gruppen.flatMap(g => g.alle ?? g.liste); }

  // Nächste Ziele in einem Bogen vor p: Abstand bis reichweite, Winkel bis halb (rad)
  imBogen(p, blick, reichweite, halb = 1.0) {
    const fx = Math.sin(blick), fz = Math.cos(blick);
    const treffer = [];
    for (const z of this.liste) {
      const dx = z.p.x - p.x, dz = z.p.z - p.z, d = Math.hypot(dx, dz);
      if (d > reichweite + (z.radius ?? 0.3) || Math.abs(z.p.y - p.y) > 1.5) continue;
      const w = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / Math.max(0.01, d))));
      if (w <= halb || d < 0.6) treffer.push({ puppe: z, d });
    }
    return treffer.sort((a, b) => a.d - b.d);
  }
  stoss(z, richtung, wucht, leuchten = 1) { z.gruppe.stoss(z, richtung, wucht, leuchten); }
  // Verlangsamen (Fluch): nur Gegner, die sich bewegen; faktor auf Lauf und Bewegung
  langsam(z, dauer, faktor = 0.5) { z.gruppe.langsam?.(z, dauer, faktor); }
  // Zug (Sog): Verschiebung in m für dieses Bild, nur bei beweglichen Zielen
  zug(z, v) { z.gruppe.zug?.(z, v); }
  // Schwarzwasser: Schub um m Meter, hochwerfen, durchnässt (langsamer); nur Gegner, Puppen wackeln über stoss
  schub(z, r, m) { z.gruppe.schub?.(z, r, m); }
  hoch(z, m) { z.gruppe.hoch?.(z, m); }
  halten(z, s) { z.gruppe.halten?.(z, s); }
  nass(z, dauer, faktor) { z.gruppe.nass?.(z, dauer, faktor); }
  // Grabeserde: einsinken um tief m in dauer s (0 = heraus); nur Gegner
  versenken(z, tief, dauer) { z.gruppe.versenken?.(z, tief, dauer); }
  schaden(z, n, info) { return z.gruppe.schaden?.(z, n, info) ?? null; }
  // Betäubung (Dunkle Blitze): nur Gegner, die sich bewegen
  betaeuben(z, s, boss) { z.gruppe.betaeuben?.(z, s, boss); }
}
