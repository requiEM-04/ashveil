// Fassung der Seite. GitHub Pages lässt den Browser die Startseite zehn Minuten lang merken. Wer kurz nach einem Update spielt, hatte so eine
// alte Startseite mit neuen Dateien (26.12.: das Menü war tot, oder das Laden brach beim Gelände ab, weil physik.js zweimal da war).
// Darum prüft das Spiel, ob beides zusammenpasst, und holt sich sonst die Startseite frisch:
//   beim Öffnen und vor dem Spielstart   fassung.json (nie aus dem Zwischenspeicher) nennt die aktuelle Fassung
//   beim Laden der Module                Dieses Modul trägt die Fassung dessen, der es anfordert. Ist es eine andere als die der Seite, ist gemischt worden
//   beim Inselwechsel und bei Fehlern    dieselbe Frage, bevor eine Meldung erscheint
// Seite, die es nicht gibt oder ohne Fassung (Prüfseiten): dann tut dieses Modul nichts.
const JETZT = globalThis.FASSUNG_STAND ||= { laedt: false };   // gilt auch dann nur einmal, wenn dieses Modul doppelt geladen ist
export const SEITE = document.querySelector('script[src*="handy.js"]')?.src.match(/[?&]v=([^&]+)/)?.[1] || null;
const MERKER = 'ashveil.fassung.neu', HOECHSTENS = 3, FENSTER = 180e3;
const warte = ms => new Promise(r => setTimeout(r, ms));
const mitFrist = (p, ms) => Promise.race([p, warte(ms).then(() => null)]);
const versuche = () => { try { return JSON.parse(sessionStorage.getItem(MERKER) || '[]').filter(t => Date.now() - t < FENSTER); } catch (e) { return []; } };
export const laedtNeu = () => JETZT.laedt;

// Welche Fassung liegt auf dem Server? null: gleiche wie die Seite, oder nicht zu erfahren (ohne Netz)
export async function neuere(frist = 1500) {
  if (!SEITE) return null;
  try {
    const d = await mitFrist(fetch(new URL('../fassung.json', import.meta.url), { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)), frist);
    return d?.fassung && d.fassung !== SEITE ? d.fassung : null;
  } catch (e) { return null; }
}

// Dieselbe Seite, aber gleich ins Spiel. Beim Spielstart nimmt einstieg.js das Hauptmenü aus der Seite, daran erkennt hier(), wohin es gehen soll
export const direktZiel = (ziel = location.href) => { const u = new URL(ziel, location.href); u.searchParams.set('direkt', ''); u.search = u.search.replace(/=(&|$)/g, '$1'); return u.href; };
const hier = () => (document.querySelector('#hauptmenue') ? location.href : direktZiel());

function hinweis() {
  const d = document.createElement('div'); d.setAttribute('role', 'status'); d.textContent = 'Es gibt eine neue Fassung. Sie wird geladen …';
  d.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;background:#0b0d0de8;color:#e8dfc9;font:20px "EB Garamond",Georgia,serif;text-align:center;user-select:none;-webkit-user-select:none';
  document.body.append(d);
}

// Startseite (und auf Wunsch alle Module) am Zwischenspeicher vorbei holen, dann neu öffnen. false: schon dreimal versucht, dann läuft es, wie es ist
export function sauberLaden(ziel = hier()) {
  if (JETZT.laedt) return true;
  const V = versuche(); if (!SEITE || V.length >= HOECHSTENS) return false;
  JETZT.laedt = true; try { sessionStorage.setItem(MERKER, JSON.stringify([...V, Date.now()])); } catch (e) { return JETZT.laedt = false; }   // ohne Speicher keine Bremse, also lieber nicht
  globalThis.HANDY?.weg(); document.getElementById('handyMeldung')?.remove(); hinweis();
  (async () => {
    const url = new URL(ziel, location.href); let da = null;
    for (const pause of [0, 1500, 3000]) {   // der Server braucht nach einem Update manchmal ein paar Sekunden
      if (pause) await warte(pause);
      da = await mitFrist(fetch(url.pathname + url.search, { cache: 'reload' }).then(r => (r.ok ? r.text() : '')).catch(() => ''), 8000);
      da = da?.match(/handy\.js\?v=([^"'&]+)/)?.[1] || null; if (da && da !== SEITE) break;
      if (da && !await neuere()) break;   // Die Startseite stimmt, also liegen alte Module unter neuen Namen
    }
    if (da === SEITE) await mitFrist(Promise.allSettled(performance.getEntriesByType('resource').filter(e => /\.(js|css)\?v=n/.test(e.name) && e.name.startsWith(location.origin)).map(e => fetch(e.name, { cache: 'reload' }))), 8000);
    if (url.href === location.href || url.hash) { history.replaceState(history.state, '', url.href); location.reload(); } else location.replace(url.href);
  })();
  return true;
}
// Vor dem Spielstart, dem Inselwechsel oder einer Fehlermeldung: true, wenn die Seite sich gerade neu lädt
export const pruefen = async (ziel, frist) => JETZT.laedt || (!!await neuere(frist) && sauberLaden(ziel));

const bestellt = new URL(import.meta.url).searchParams.get('v');
if (SEITE && bestellt && bestellt !== SEITE) {
  if (sauberLaden()) throw new Error(`Fassung ${bestellt} auf einer Seite von ${SEITE}, lade neu`);   // was dieses Modul braucht, startet so gar nicht erst
} else if (!JETZT.gefragt) { JETZT.gefragt = true; pruefen(); }
