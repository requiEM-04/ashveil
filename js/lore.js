// Das Niemandsland: Karte mit anklickbaren Orten, dazu die Geschichten der Rubriken.
import { WELT_TEXT, OBER, UNTER, UNTER_VON } from './welt.js?v=2.2.1';
import { $, esc } from './oberflaeche.js?v=2.2.1';
import { VERSION } from './config.js?v=2.2.1';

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
// Zeitleiste für den Text zum Niemandsland
const CHRONIK = [
  ['1709', 'Der Große Frost. In einer Januarnacht reißt zwischen den Ländern die Erde auf.'],
  ['1721', 'Die Pestmauer wird gebaut. Ein Stück von ihr verschwindet samt Maurern im Nebel.'],
  ['1757', 'Leuthen. Ein Regiment singt sich in den Nebel. Die Stille Trommel marschiert.'],
  ['1812', 'Die Große Armee zieht nach Russland. An der Beresina verliert sich das Lazarett von St. Lazarus.'],
  ['1868', 'Die Schuldhaft wird abgeschafft. Hallgrund & Söhne finden einen anderen Weg.'],
  ['1889', 'Neunzigtausend Bergleute streiken. Die Schächte von Hallgrund stechen das Niemandsland an.'],
  ['1915', 'Bei Ypern zieht die erste Gaswolke über die Gräben.'],
  ['1917', 'Gelbkreuz. Am selben Tag erscheint in Portugal die Muttergottes. Im Graufeld hört eine Kompanie ihre Stimme.'],
  ['heute', 'Die Irrlichter tanzen noch. Jemand muss ihnen folgen.'],
];
const TEXTE = {
  niemandsland: { titel: 'Das Niemandsland', text: WELT_TEXT },
  marsch: { titel: 'Die Marschstraße', jahr: 'Erster Akt', text: 'Ein Knüppeldamm aus Baumstämmen, gesäumt von Holzkreuzen, auf dem seit zweihundert Jahren Truppen in den Nebel ziehen. Im Großen Nordischen Krieg erfroren in einem einzigen Winter ganze Regimenter auf solchen Straßen, und die Toten blieben am Wegrand stehen, weil der Boden zu hart war, um sie zu begraben. Hier stehen sie immer noch. Wer vorbeimarschiert, sollte nicht zurückgrüßen.' },
  mauer: { titel: 'Die Mauer', jahr: 'Zweiter Akt', text: '1721 zog man quer durch die Provence eine Mauer aus Trockenstein, zwei Meter hoch und viele Kilometer lang, um die Pest aus Marseille aufzuhalten. Wer sie überstieg, wurde erschossen. Die Pest kam trotzdem darüber. Ein Stück dieser Mauer steht jetzt im Niemandsland, ist an keinem Tag gleich lang und trägt rote Kreuze, von denen keiner sagen will, ob es Farbe ist. Wer hinüber will, muss an denen vorbei, die sie bewachen, und an denen, die man dahinter eingemauert hat.' },
  riss: { titel: 'Der Riss', jahr: 'Dritter Akt', text: 'Hier ist die Erde in einer Januarnacht 1709 aufgegangen, als der Frost selbst die Ostsee zufrieren ließ, und sie hat sich nie wieder geschlossen. Aus der Spalte steigt Nebel, und darin tanzen die Irrlichter am hellsten. Die alten Leute sagten, Irrlichter seien die Seelen derer, die ungetauft oder unbegraben gestorben sind. Wer das Niemandsland kennt, weiß, wie viele das sein müssen. Unten soll ein Blutstein liegen, so groß wie eine Kirche. Gesehen hat ihn keiner, der noch davon erzählen konnte.' },
  blutsteine: { titel: 'Blutsteine', text: 'Rote Kristalle, die dort aus dem Schlamm wachsen, wo viele gestorben sind. Auf den Feldern von Leuthen, an der Beresina und vor Ypern stehen sie so dicht wie Korn. Sie sind warm, wenn man sie anfasst, und sie flüstern, wenn man sie lange genug trägt. Jede Bande will sie haben: Mit Blutsteinen bezahlt man Hauptleute, seltene Waffen und die Händler, die niemand gern sieht. Was die Steine flüstern, erzählt keiner. Aber jeder, der sie trägt, geht danach ein Stück weiter in den Nebel.' },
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
    box.innerHTML = `<img class="welt-banner" src="bilder/banner/${gewaehlt}.webp?v=${VERSION}" alt="" onerror="this.remove()">
      <h3>${esc(o.name)}</h3><span class="jahr">seit ${o.jahr}</span>
      <p class="erzaehlung">${esc(o.text)}</p>
      <div class="regel"><b>${esc(o.regel.name)}</b><p>${esc(o.regel.text)}</p></div>
      <h4>Ihre Banden</h4>
      <div class="unter-liste">${UNTER_VON[gewaehlt].map(u => `<div class="regel" style="--akzent:${UNTER[u].akzent}"><b>${esc(UNTER[u].name)}</b><p>${esc(UNTER[u].text)}</p></div>`).join('')}</div>`;
  } else {
    const t = TEXTE[gewaehlt];
    box.style.removeProperty('--rubrik');
    box.innerHTML = `<h3>${esc(t.titel)}</h3>${t.jahr ? `<span class="jahr">${esc(t.jahr)}</span>` : ''}<p class="erzaehlung">${esc(t.text)}</p>
      ${gewaehlt === 'niemandsland' ? `<h4>Chronik</h4><ol class="chronik">${CHRONIK.map(([j, t]) => `<li><b>${esc(j)}</b><span>${esc(t)}</span></li>`).join('')}</ol>` : ''}
      <p class="hinweis">Tipp auf einen Ort der Karte, um mehr zu lesen.</p>`;
  }
  box.scrollTop = 0;
}
