// Ein Durchgang des Spiels: alles, was start.js für eine Insel aufbaut. Beim Inselwechsel ohne Neuladen der Seite (Wunsch 15.12.:
// Vollbild bleibt, schneller) baut start.js den Durchgang ab und den nächsten auf. Was der Durchgang an Fenster und Seite hängt,
// merkt sich dieses Modul und löst es beim Abbau wieder:
// - Lauscher an window, document und Elementen (addEventListener)
// - wiederkehrende Zeitgeber (setInterval)
// - Elemente, die er in die Seite gesetzt hat (Anzeigen, Leisten, Tafeln); Text in festen Elementen setzt der nächste Durchgang neu
// - Klassen am body
// - Verweise, die Module selbst halten (beimAbbau): sonst bliebe die alte Insel samt Gegnern und Figuren im Speicher
// Was über alle Durchgänge bleiben soll (Zähler fürs Profil, die einmal starten), läuft in dauerhaft(() => …).
// Was vor dem ersten Durchgang geladen wird (Module mit Lauschern beim Import, der Renderer), bleibt ohnehin.

import './fassung.js?v=n0.132';

const ET = EventTarget.prototype, anhaengen = ET.addEventListener;
let aktiv = null, still = 0;

const verfolgt = t => t === window || t === document || (typeof Node !== 'undefined' && t instanceof Node);
// Gemerkt wird nur, was der Spiel-Code selbst anhängt (rollenspiel/js im Aufrufstapel). Bibliotheken aus vendor/ (supabase.js mit
// seinen Zeitgebern und Lauschern, three.js) leben über alle Durchgänge, ebenso Code von außen (Prüfungen).
const eigen = () => {
  const s = (new Error().stack || '').split('\n').filter(z => !z.includes('/durchgang.js')).join('\n');
  return s.includes('/rollenspiel/js/') && !s.includes('/vendor/');
};
const merken = () => aktiv && !still && eigen();
ET.addEventListener = function (typ, f, o) {
  const ziel = this ?? window;   // „addEventListener(…)“ ohne window davor: this ist hier undefined, gemeint ist das Fenster
  if (f && aktiv && verfolgt(ziel) && merken()) aktiv.lauscher.push([ziel, typ, f, typeof o === 'boolean' ? o : !!o?.capture]);
  return anhaengen.call(ziel, typ, f, o);
};

// Nur wiederkehrende Zeitgeber: einmalige laufen kurz aus (manche Wartestellen hängen sonst für immer, auch in Teilen, die bleiben)
const sI = window.setInterval, cI = window.clearInterval;
window.setInterval = function (f, ms, ...a) {
  const id = sI(f, ms, ...a);
  if (merken()) aktiv.takte.add(id);
  return id;
};
window.clearInterval = function (id) { aktiv?.takte.delete(id); return cI(id); };

let beobachter = null, klassenAnfang = null;

export const DURCHGANG = {
  nummer: 0,
  get aktiv() { return !!aktiv; },
  beginnen() {
    if (aktiv) this.abbauen();
    if (klassenAnfang === null) klassenAnfang = document.body.className;
    aktiv = { lauscher: [], takte: new Set(), knoten: [], enden: [] };
    this.nummer++;
    const D = aktiv;
    beobachter = new MutationObserver(liste => { for (const m of liste) for (const n of m.addedNodes) if (n.nodeType === 1) D.knoten.push(n); });
    beobachter.observe(document.body, { childList: true, subtree: true });
  },
  // f läuft beim Abbau dieses Durchgangs
  beimAbbau(f) { aktiv?.enden.push(f); },
  // Alles lösen, was der Durchgang angehängt hat. Zurück kommt die Zahl der gelösten Dinge (für Prüfungen).
  abbauen() {
    const D = aktiv; if (!D) return null;
    for (const m of beobachter.takeRecords()) for (const n of m.addedNodes) if (n.nodeType === 1) D.knoten.push(n);
    beobachter.disconnect(); beobachter = null;
    aktiv = null;
    for (const [t, typ, f, c] of D.lauscher) t.removeEventListener(typ, f, c);
    for (const id of D.takte) cI(id);
    for (const f of D.enden) try { f(); } catch (e) { console.warn('Abbau', e); }
    // nur die äußersten neuen Elemente entfernen (ihre Kinder gehen mit)
    const neu = new Set(D.knoten);
    let weg = 0;
    for (const n of D.knoten) {
      if (!n.isConnected) continue;
      let p = n.parentNode, innen = false;
      while (p) { if (neu.has(p)) { innen = true; break; } p = p.parentNode; }
      if (!innen) { n.remove(); weg++; }
    }
    document.body.className = klassenAnfang;
    return { lauscher: D.lauscher.length, takte: D.takte.size, elemente: weg };
  },
  // f läuft ohne Merken: was es anhängt, bleibt über alle Durchgänge
  dauerhaft(f) { still++; try { return f(); } finally { still--; } },
};
