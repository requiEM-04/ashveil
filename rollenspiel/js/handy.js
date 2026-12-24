// Handy und Tablet (24.12.): erkennt Geräte, die mit dem Finger bedient werden, und hält fest, wie sparsam das Spiel dort lädt.
// Klassisches Skript im Kopf der Seite, damit <html class="handy"> steht, bevor das erste Bild kommt. Erzwingen: ?handy, abschalten: ?handy=aus.
//
// Warum eine eigene Sparstufe: Das iPhone meldet nur „Apple GPU“ und lud deshalb „mittel“, gut 1,1 GB Bilder auf der Grafikkarte und
// noch einmal 0,7 GB ausgepackt im Speicher. iOS beendet eine Seite schon weit darunter, ohne Fehlermeldung: das Ladebild verschwand
// und das Menü stand wieder da. Auf dem Handy gilt darum immer „leicht“ mit kleineren Bildern (handy_bilder.js) und WebGL 2.
//
// Beendet das Handy die Seite trotzdem, merkt das der nächste Start am liegen gebliebenen Ladezettel (localStorage): Meldung mit dem
// letzten Ladeschritt, und der nächste Versuch lädt eine Stufe kleiner.
(() => {
  const q = new URLSearchParams(location.search), wahl = q.get('handy');
  let grob = false;
  try { grob = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0; } catch (e) { /* alter Browser */ }
  // Browser in Apps melden den Finger nicht immer: Telefone auch am Namen erkennen, das iPad gibt sich als Mac mit Fingern aus
  grob ||= /iPhone|iPod|Android.+Mobile/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  const an = wahl != null ? wahl !== 'aus' : grob;
  const ZETTEL = 'ashveil.handy.zettel', SPAR = 'ashveil.handy.spar';
  const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const schreib = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };

  // spar 0 … 2: jede Stufe halbiert ungefähr den Bildspeicher. bild: größte Kante für Kleidung, Haut, Waffen, Werkstoffe; gegner: für Gegner und
  // Leute; boden: Bodenkacheln; blatt: Anteil der Zauberbilder; karte: Anteil der Bildkarten ferner Leute; leinwand: Bildpunkte je CSS-Punkt
  const STUFEN = [
    { bild: 512, gegner: 384, boden: 512, blatt: 0.75, karte: 0.6, leinwand: 1.5 },
    { bild: 384, gegner: 256, boden: 256, blatt: 0.5, karte: 0.5, leinwand: 1.25 },
    { bild: 256, gegner: 192, boden: 256, blatt: 0.5, karte: 0.4, leinwand: 1 },
  ];
  let spar = Math.max(0, Math.min(2, parseInt(q.get('spar') ?? lies(SPAR), 10) || 0));

  const H = window.HANDY = {
    an, get spar() { return spar; }, get werte() { return STUFEN[spar]; },
    absturz: null,
    // Technik-Zeile für Bildschirmfotos: Version, Gerät, Browser, Sparstufe
    technik() {
      const u = navigator.userAgent, v = (document.querySelector('script[src*="handy.js"]')?.src.match(/v=([^&]+)/) || [])[1] || '?';
      const ios = u.match(/(?:iPhone )?OS (\d+[_\d]*) like Mac/), and = u.match(/Android (\d+)/), saf = u.match(/Version\/([\d.]+)/);
      const app = /CriOS/.test(u) ? 'Chrome' : /FxiOS/.test(u) ? 'Firefox' : /EdgiOS/.test(u) ? 'Edge' : saf ? 'Safari ' + saf[1] : /iPhone|iPad/.test(u) ? 'App-Browser' : /Chrome\/(\d+)/.test(u) ? 'Chrome ' + RegExp.$1 : 'Browser';
      return [v, ios ? 'iOS ' + ios[1].replace(/_/g, '.') : and ? 'Android ' + and[1] : navigator.platform, app, innerWidth + '×' + innerHeight, 'Sparstufe ' + spar].join(' · ');
    },
    schritt(text) { if (an) zettel({ art: 'laden', schritt: text }); },
    // geladen: die ersten 20 s im Spiel zählen noch mit (dort kommen die letzten Bilder auf die Grafikkarte)
    fertig() { if (!an) return; zettel({ art: 'spiel', schritt: 'erste Bilder' }); clearTimeout(uhr); uhr = setTimeout(weg, 20000); },
    weg() { weg(); },
    sparsamer() { spar = Math.min(2, spar + 1); schreib(SPAR, String(spar)); return spar; },
  };
  if (!an) return;
  document.documentElement.classList.add('handy');

  let blatt = null, uhr = 0;
  const zettel = z => { blatt = { t0: blatt?.t0 || Date.now(), ...z, t: Date.now() }; schreib(ZETTEL, JSON.stringify(blatt)); };
  function weg() { blatt = null; clearTimeout(uhr); schreib(ZETTEL, null); }

  // Liegt noch ein Zettel vom letzten Mal, hat das Handy die Seite mitten im Laden beendet
  try {
    const z = JSON.parse(lies(ZETTEL) || 'null');
    if (z && Date.now() - z.t < 15 * 60e3) {
      H.absturz = { schritt: z.schritt, sekunden: Math.max(1, Math.round((z.t - z.t0) / 1000)), art: z.art, letzte: spar >= 2 };
      H.sparsamer();
    }
  } catch (e) { /* unlesbar */ }
  schreib(ZETTEL, null);
  // Geordnet gegangen (Link, Neuladen, anderer Tab): kein Absturz. Im Hintergrund räumt iOS Seiten von selbst weg, das zählt auch nicht
  addEventListener('pagehide', () => schreib(ZETTEL, null));
  document.addEventListener('visibilitychange', () => { if (document.hidden) schreib(ZETTEL, null); else if (blatt) zettel(blatt); });

  // ---------- Meldung (Menü und Ladebild) ----------
  // knoepfe: [[Text, Funktion], …]
  H.melden = (titel, text, knoepfe = []) => {
    document.getElementById('handyMeldung')?.remove();
    const m = document.createElement('div'); m.id = 'handyMeldung'; m.setAttribute('role', 'alertdialog');
    const kopf = document.createElement('h2'), p = document.createElement('p'), t = document.createElement('small'), r = document.createElement('div');
    kopf.textContent = titel; p.textContent = text; t.textContent = H.technik();
    for (const [name, f] of knoepfe) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => { m.remove(); f?.(); }; r.append(b); }
    m.append(kopf, p, t, r); document.body.append(m);
    return m;
  };
  // Browser ohne Import-Karten (iOS vor 16.4) kann das Spiel nicht laden, das Menü schon: gleich sagen statt endlos laden
  H.zuAlt = typeof HTMLScriptElement.supports === 'function' ? !HTMLScriptElement.supports('importmap') : true;
  addEventListener('DOMContentLoaded', () => {
    const A = H.absturz; if (!A || q.has('direkt')) return;
    H.melden('Das Laden wurde abgebrochen',
      `Dein Handy hat das Spiel beim Schritt „${A.schritt}“ nach ${A.sekunden} s beendet, meist reicht dann der Speicher nicht. ` +
      (A.letzte ? 'Es lief schon die kleinste Stufe. Schließ andere Tabs und Apps und versuch es noch einmal. Ein Bildschirmfoto hiervon hilft beim Beheben.' : 'Der nächste Versuch lädt kleinere Bilder.'),
      [['Nochmal versuchen', () => document.querySelector('#hauptmenue [data-spiel]')?.click()], ['Schließen']]);
  });

  // Doppeltipp und zwei Finger zoomen die Seite nicht; Safari achtet dafür nicht auf user-scalable
  for (const typ of ['gesturestart', 'gesturechange']) document.addEventListener(typ, e => e.preventDefault(), { passive: false });
})();
