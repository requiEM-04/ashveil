// Das Niemandsland: Karte mit anklickbaren Orten, dazu die Geschichten der Rubriken.
import { WELT_TEXT, OBER, UNTER, UNTER_VON } from './welt.js?v=2.0.0';
import { $, esc } from './oberflaeche.js?v=2.0.0';

// Lage der Orte auf der Karte in Prozent
const ORTE = [
  { id: 'niemandsland', x: 66, y: 33, name: 'Das Niemandsland', klein: 'seit 1709' },
  { id: 'trommel', x: 28, y: 13, ober: true },
  { id: 'lazarus', x: 17, y: 48, ober: true },
  { id: 'hallgrund', x: 80, y: 58, ober: true },
  { id: 'atem', x: 86, y: 10, ober: true },
  { id: 'marsch', x: 11, y: 30, name: 'Die Marschstraße', klein: 'Erster Akt' },
  { id: 'mauer', x: 41, y: 63, name: 'Die Mauer', klein: 'Zweiter Akt' },
  { id: 'riss', x: 54, y: 82, name: 'Der Riss', klein: 'Dritter Akt' },
  { id: 'blutsteine', x: 31, y: 41, name: 'Blutsteine', klein: 'worum alle kämpfen' },
];
const TEXTE = {
  niemandsland: { titel: 'Das Niemandsland', text: WELT_TEXT },
  marsch: { titel: 'Die Marschstraße', jahr: 'Erster Akt', text: 'Ein Weg aus Knüppeldamm und Kreuzen, auf dem seit zweihundert Jahren Truppen in den Nebel ziehen. Wer ihm folgt, kommt an Gräbern vorbei, die niemand ausgehoben hat, und an Lagern, deren Feuer noch brennen, obwohl seit Jahren keiner mehr Holz nachlegt.' },
  mauer: { titel: 'Die Mauer', jahr: 'Zweiter Akt', text: 'Eine Mauer, die mitten durchs Niemandsland läuft und an keinem Tag gleich lang ist. Auf ihr kleben rote Streifen, von denen keiner sagen will, ob es Farbe ist. Wer über sie hinüber will, muss an denen vorbei, die sie bewachen, und an denen, die dahinter eingemauert sind.' },
  riss: { titel: 'Der Riss', jahr: 'Dritter Akt', text: 'Hier ist die Erde 1709 aufgegangen, und sie hat sich nie wieder geschlossen. Aus der Spalte steigt Nebel, und in diesem Nebel tanzen die Irrlichter am hellsten. Unten soll ein Blutstein liegen, so groß wie eine Kirche. Gesehen hat ihn keiner, der davon erzählen konnte.' },
  blutsteine: { titel: 'Blutsteine', text: 'Rote Kristalle, die dort aus dem Schlamm wachsen, wo viele gestorben sind. Sie sind warm, wenn man sie anfasst, und sie flüstern, wenn man sie lange genug trägt. Jede Bande will sie haben: Mit Blutsteinen bezahlt man Hauptleute, seltene Waffen und die Händler, die niemand gern sieht.' },
};

let gewaehlt = 'niemandsland';
export function weltZeigen() {
  const marken = $('welt-marken');
  marken.innerHTML = ORTE.map(o => {
    const name = o.ober ? OBER[o.id].name : o.name, klein = o.ober ? String(OBER[o.id].jahr) : o.klein;
    return `<button class="marke" data-ort="${o.id}" style="left:${o.x}%;top:${o.y}%">${esc(name)}<small>${esc(klein)}</small></button>`;
  }).join('');
  marken.querySelectorAll('.marke').forEach(b => b.onclick = () => { gewaehlt = b.dataset.ort; textZeigen(); });
  textZeigen();
}
function textZeigen() {
  document.querySelectorAll('.marke').forEach(b => b.classList.toggle('aktiv', b.dataset.ort === gewaehlt));
  const box = $('welt-text');
  if (OBER[gewaehlt]) {
    const o = OBER[gewaehlt];
    box.style.setProperty('--rubrik', o.farbe);
    box.innerHTML = `<h3>${esc(o.name)}</h3><span class="jahr">seit ${o.jahr}</span>
      <p class="erzaehlung">${esc(o.text)}</p>
      <div class="regel"><b>${esc(o.regel.name)}</b><p>${esc(o.regel.text)}</p></div>
      <h4>Ihre Banden</h4>
      <div class="unter-liste">${UNTER_VON[gewaehlt].map(u => `<div class="regel" style="--akzent:${UNTER[u].akzent}"><b>${esc(UNTER[u].name)}</b><p>${esc(UNTER[u].text)}</p></div>`).join('')}</div>`;
  } else {
    const t = TEXTE[gewaehlt];
    box.style.removeProperty('--rubrik');
    box.innerHTML = `<h3>${esc(t.titel)}</h3>${t.jahr ? `<span class="jahr">${esc(t.jahr)}</span>` : ''}<p class="erzaehlung">${esc(t.text)}</p>
      <p class="hinweis">Tipp auf einen Ort der Karte, um mehr zu lesen.</p>`;
  }
  box.scrollTop = 0;
}
