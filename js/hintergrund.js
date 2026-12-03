// Arbeit im Hintergrund: viele kleine Aufgaben, jeweils dann, wenn der Browser gerade nichts zu tun hat.
// Nicht während man zieht oder klickt und nicht, wenn die Seite verborgen ist. Jede Aufgabe nur einmal (per Schlüssel).
const schlange = [], erledigt = new Set();
let geplant = false, laeuft = false, gedrueckt = false;
addEventListener('pointerdown', () => { gedrueckt = true; }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { gedrueckt = false; planen(); }, true);
document.addEventListener('visibilitychange', () => planen());

const leerlauf = typeof requestIdleCallback === 'function'
  ? f => requestIdleCallback(f, { timeout: 2000 })
  : f => setTimeout(() => f({ timeRemaining: () => 12, didTimeout: false }), 60);

// schluessel: einmalig je Aufgabe; arbeit: Funktion (darf ein Promise liefern); vorn: eilt (kommt vor alles, was nicht eilt,
// in der Reihenfolge des Anmeldens)
export function spaeter(schluessel, arbeit, vorn = false) {
  if (erledigt.has(schluessel)) return;
  const i = schlange.findIndex(a => a.schluessel === schluessel);
  if (i >= 0) { if (!vorn || schlange[i].vorn) return; schlange.splice(i, 1); }
  const a = { schluessel, arbeit, vorn };
  if (vorn) { let k = 0; while (k < schlange.length && schlange[k].vorn) k++; schlange.splice(k, 0, a); } else schlange.push(a);
  planen();
}
export const istErledigt = schluessel => erledigt.has(schluessel);

function planen() {
  if (geplant || laeuft || !schlange.length) return;
  geplant = true;
  leerlauf(async frist => {
    geplant = false;
    if (document.hidden || gedrueckt) { if (!document.hidden) setTimeout(planen, 250); return; }
    // Genug Luft in diesem Bild? Sonst im nächsten Leerlauf (kommt lange keiner, dann trotzdem)
    if (frist.timeRemaining() < 6 && !frist.didTimeout) { planen(); return; }
    const a = schlange.shift();
    erledigt.add(a.schluessel);
    laeuft = true;
    try { await a.arbeit(); } catch (e) { console.warn('[Wisp] Hintergrund', a.schluessel, e); }
    laeuft = false;
    planen();
  });
}
