// Zu mehreren unterwegs: Fällt ein Gegner, bekommt jeder auf der Insel dasselbe wie allein, egal wer ihn getroffen hat. Wer selbst Schaden
// gemacht hat, hatte einen Teil der Erfahrung schon (waffen.beiSchaden), hier kommt der Rest und seine Beute (beutel.js, k.dienste.beute).
// Große Gegner: jeder bekommt die Erfahrung für den Sieg, Beute verteilt beutel.js schon an alle. Allein ändert sich nichts.
// Wie viel mehr Gegner zu mehreren aushalten, steht in gegner.js (MEHR_LEBEN) und in den Werten der großen Gegner (mehrSpieler).
const ANKUNFT = 4, SIEG = 500;   // s nach dem Ankommen zählt nichts (Gefallene von vorher), Erfahrung für einen großen Gegner ohne eigene Angabe

export function gemeinsam(k) {
  const { gegner, waffen, zustand } = k; if (k.test || !gegner) return {};
  const lag = new Map(), schon = new Map(), eigene = new Set(), B = () => k.boss; let da = 0, bossLag = false, bossIch = false;
  const liegt = g => g.aktiv && g.zustand === 'tot', andere = () => (k.mitspieler?.anzahl || 0) > 0;
  const vorher = waffen.beiSchaden;
  waffen.beiSchaden = (ziel, n, folge) => {
    vorher?.(ziel, n, folge);
    if (ziel.gruppe === gegner) { schon.set(ziel, (schon.get(ziel) || 0) + (folge?.xp || 0)); if (folge?.besiegt) eigene.add(ziel); }
    else if (folge?.besiegt && B() && ziel.gruppe === B()) bossIch = true;
  };
  return {
    schritt(dt) {
      da += dt;
      for (const g of gegner.liste) {
        const t = liegt(g); if (t === lag.get(g)) continue;
        const war = lag.has(g); lag.set(g, t); if (!t) { schon.delete(g); eigene.delete(g); continue; }
        if (!war || da < ANKUNFT || !andere() || zustand.tot) continue;
        const rest = Math.round(g.w.leben + g.w.xp - (schon.get(g) || 0)); if (rest > 0) zustand.erfahrung(rest);
        if (!eigene.has(g)) { k.dienste.beute?.(g); k.dienste.gefallen?.(g); }
      }
      const tot = !!B()?.besiegt; if (tot === bossLag) return; bossLag = tot;
      if (tot && da > ANKUNFT && andere() && !bossIch) zustand.erfahrung([B(), B().gf, B().traeger, B().maske, B().koloss].map(x => x?.W?.xp).find(Boolean) || SIEG);
      if (!tot) bossIch = false;
    },
    pruef: { gemeinsam: { schon, eigene, lag } },
  };
}
