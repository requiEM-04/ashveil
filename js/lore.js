// Das Niemandsland: Karte mit anklickbaren Orten, dazu die Geschichten der Rubriken.
import { WELT_TEXT, OBER, UNTER, UNTER_VON } from './welt.js?v=2.3.0';
import { $, esc } from './oberflaeche.js?v=2.3.0';
import { VERSION } from './config.js?v=2.3.0';

// Lage der Orte auf der Karte in Prozent
const ORTE = [
  { id: 'niemandsland', x: 60, y: 20, name: 'Das Niemandsland', klein: 'seit 1054' },
  { id: 'kirche', x: 28, y: 45, ober: true },
  { id: 'kalifat', x: 66, y: 55, ober: true },
  { id: 'freistaat', x: 46, y: 61, ober: true },
  { id: 'haeretiker', x: 39, y: 20, ober: true },
  { id: 'marsch', x: 19, y: 31, name: 'Die Marschstraße', klein: 'Erster Akt' },
  { id: 'mauer', x: 40, y: 47, name: 'Die Mauer', klein: 'Zweiter Akt' },
  { id: 'riss', x: 40, y: 33, name: 'Der Schlund', klein: 'Dritter Akt' },
  { id: 'blutsteine', x: 56, y: 38, name: 'Blutsteine', klein: 'worum alle kämpfen' },
];
// Zeitleiste für den Text zum Niemandsland
const CHRONIK = [
  ['um 1044', 'Bischof Aurelian träumt von einer Kirche ohne Dach. Gestalten aus Licht, die sich Engel nennen, erscheinen ihm.'],
  ['danach', 'Die Bewahrten wachsen. Aus Tieropfern werden Opfer von Gefangenen, aus Wundern Prüfungen.'],
  ['1054', 'Die Christenheit bricht auseinander. Aurelian wird exkommuniziert, im letzten Ritual öffnet sich der Schlund.'],
  ['1054', 'Der Erzengel Michael zerschlägt die Idole und versiegelt den Schlund. Die Wunde bleibt.'],
  ['seither', 'Dämonenblut sickert in die Erde und wächst als Blutsteine nach. Um den Schlund entsteht das Niemandsland.'],
  ['heute', 'Kirche, Kalifat, Freistaat und Häretiker kämpfen um die Blutsteine. Die Irrlichter tanzen noch.'],
];
const TEXTE = {
  niemandsland: { titel: 'Das Niemandsland', text: WELT_TEXT },
  marsch: { titel: 'Die Marschstraße', jahr: 'Erster Akt', text: 'Ein Knüppeldamm aus Baumstämmen, gesäumt von Holzkreuzen, auf dem seit zweihundert Jahren Truppen in den Nebel ziehen. Im Großen Nordischen Krieg erfroren in einem einzigen Winter ganze Regimenter auf solchen Straßen, und die Toten blieben am Wegrand stehen, weil der Boden zu hart war, um sie zu begraben. Hier stehen sie immer noch. Wer vorbeimarschiert, sollte nicht zurückgrüßen.' },
  mauer: { titel: 'Die Mauer', jahr: 'Zweiter Akt', text: '1721 zog man quer durch die Provence eine Mauer aus Trockenstein, zwei Meter hoch und viele Kilometer lang, um die Pest aus Marseille aufzuhalten. Wer sie überstieg, wurde erschossen. Die Pest kam trotzdem darüber. Ein Stück dieser Mauer steht jetzt im Niemandsland, ist an keinem Tag gleich lang und trägt rote Kreuze, von denen keiner sagen will, ob es Farbe ist. Wer hinüber will, muss an denen vorbei, die sie bewachen, und an denen, die man dahinter eingemauert hat.' },
  riss: { titel: 'Der Schlund', jahr: 'Dritter Akt', text: 'Tief unter einem Heiligtum in den Karpaten liegt eine Karsthöhle, die auf keiner Karte steht. Hier haben Aurelians Anhänger ihre Idole aufgestellt, hier brach 1054 der Boden auf. Michael hat den Schlund versiegelt, aber nicht ausgelöscht: Die Höhle bleibt eine Wunde zwischen der Welt und der Verdammnis. Aus der Spalte steigt Nebel, und darin tanzen die Irrlichter am hellsten. Wer das Niemandsland durchquert hat, endet hier.' },
  blutsteine: { titel: 'Blutsteine', text: 'Rote Kristalle, die dort aus dem Schlamm wachsen, wo das Dämonenblut aus dem Schlund in die Erde gesickert ist und wo viele gestorben sind. Sie sind warm, wenn man sie anfasst, und sie flüstern, wenn man sie lange genug trägt. Wer sie trägt, wird stärker und übersteht Wunden, die ihn hätten töten müssen, doch das Blut bindet ihn an die Hölle. Jede Bande will sie haben: Mit Blutsteinen bezahlt man Hauptleute, seltene Waffen und die Händler, die sich ins Niemandsland trauen.' },
};

let gewaehlt = 'niemandsland';
export function weltZeigen() {
  const marken = $('welt-marken');
  marken.innerHTML = ORTE.map(o => {
    const name = o.ober ? OBER[o.id].name : o.name, klein = o.ober ? (OBER[o.id].jahr ? 'seit ' + OBER[o.id].jahr : '') : o.klein;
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
      <h3>${esc(o.name)}</h3>${o.jahr ? `<span class="jahr">seit ${o.jahr}</span>` : ''}
      <p class="erzaehlung">${esc(o.text)}</p>
      <div class="regel"><b>${esc(o.regel.name)}</b><p>${esc(o.regel.text)}</p></div>
      <h4>Ihre Banden</h4>
      <div class="unter-liste">${UNTER_VON[gewaehlt].map(u => `<div class="regel mit-bild" style="--akzent:${UNTER[u].akzent}"><img class="unter-bild" src="bilder/banner/${u}.webp?v=${VERSION}" alt="" onerror="this.remove()"><b>${esc(UNTER[u].name)}</b><p>${esc(UNTER[u].text)}</p></div>`).join('')}</div>`;
  } else {
    const t = TEXTE[gewaehlt];
    box.style.removeProperty('--rubrik');
    box.innerHTML = `<h3>${esc(t.titel)}</h3>${t.jahr ? `<span class="jahr">${esc(t.jahr)}</span>` : ''}<p class="erzaehlung">${esc(t.text)}</p>
      ${gewaehlt === 'niemandsland' ? `<h4>Chronik</h4><ol class="chronik">${CHRONIK.map(([j, t]) => `<li><b>${esc(j)}</b><span>${esc(t)}</span></li>`).join('')}</ol>` : ''}
      <p class="hinweis">Tipp auf einen Ort der Karte, um mehr zu lesen.</p>`;
  }
  box.scrollTop = 0;
}
