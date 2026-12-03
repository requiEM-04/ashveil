// Das Niemandsland: Karte mit anklickbaren Orten, dazu die Geschichten der Rubriken.
import { WELT_TEXT, OBER, UNTER, UNTER_VON } from './welt.js?v=2.4.2';
import { $, esc } from './oberflaeche.js?v=2.4.2';
import { VERSION } from './config.js?v=2.4.2';

// Lage der Orte auf der Karte in Prozent. art: macht (die vier Mächte), gebiet (Niemandsland), ort (Punkt mit Schild)
const ORTE = [
  { id: 'kirche', x: 29, y: 45, art: 'macht' },
  { id: 'kalifat', x: 65, y: 55, art: 'macht' },
  { id: 'freistaat', x: 45, y: 62, art: 'macht' },
  { id: 'haeretiker', x: 55, y: 10, art: 'macht' },
  { id: 'niemandsland', x: 55, y: 24, art: 'gebiet', name: 'Das Niemandsland', klein: 'seit 1054' },
  { id: 'riss', x: 41, y: 28, art: 'ort', seite: 'links', name: 'Der Schlund', klein: 'Dritter Akt' },
  { id: 'marsch', x: 45, y: 18, art: 'ort', seite: 'links', name: 'Die Marschstraße', klein: 'Erster Akt' },
  { id: 'mauer', x: 47, y: 35, art: 'ort', seite: 'rechts', name: 'Die Mauer', klein: 'Zweiter Akt' },
  { id: 'blutsteine', x: 34.5, y: 37, art: 'ort', seite: 'links', name: 'Blutsteine', klein: 'worum alle kämpfen' },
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

let gewaehlt = 'niemandsland', beobachter = null;
export function weltZeigen() {
  const marken = $('welt-marken');
  marken.innerHTML = ORTE.map(o => {
    const macht = o.art === 'macht', name = macht ? OBER[o.id].name : o.name, klein = macht ? (OBER[o.id].jahr ? 'seit ' + OBER[o.id].jahr : '') : o.klein;
    const farbe = macht ? ` style="--macht:${OBER[o.id].farbe}"` : '';
    return `<button class="marke ${o.art}" data-ort="${o.id}" data-x="${o.x}" data-y="${o.y}"${o.seite ? ` data-seite="${o.seite}"` : ''}${farbe}>${o.art === 'ort' ? '<i class="punkt"></i>' : ''}<span class="schild">${esc(name)}<small>${esc(klein)}</small></span></button>`;
  }).join('');
  marken.querySelectorAll('.marke').forEach(b => b.onclick = () => { gewaehlt = b.dataset.ort; textZeigen(); });
  textZeigen();
  // Schilder so legen, dass sie sich nicht überdecken, auch wenn die Karte klein ist
  beobachter?.disconnect();
  beobachter = new ResizeObserver(() => schilderLegen());
  beobachter.observe($('weltkarte'));
  schilderLegen();
}
// Mächte und das Gebiet stehen mittig auf ihrem Ort, die kleinen Orte bekommen einen Punkt und
// ihr Schild dort daneben, wo noch Platz ist (rechts, links, oben, unten, schräg).
function schilderLegen() {
  const karte = $('weltkarte'), W = karte.clientWidth, H = karte.clientHeight;
  if (!W || !H) return;
  const belegt = [], luft = Math.max(3, W * 0.006);
  const ueber = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + luft) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + luft);
  const raus = r => Math.max(0, -r.x) + Math.max(0, r.x + r.w - W) + Math.max(0, -r.y) + Math.max(0, r.y + r.h - H);
  const reihe = ['macht', 'gebiet', 'ort'];
  const marken = [...document.querySelectorAll('#welt-marken .marke')].sort((a, b) => reihe.indexOf([...a.classList].find(k => reihe.includes(k))) - reihe.indexOf([...b.classList].find(k => reihe.includes(k))));
  // Erst alle Punkte als belegt eintragen, damit kein Schild einen fremden Punkt verdeckt
  for (const m of marken) if (m.classList.contains('ort')) { const x = W * m.dataset.x / 100, y = H * m.dataset.y / 100, p = Math.max(8, W * 0.012); belegt.push({ x: x - p / 2, y: y - p / 2, w: p, h: p, punkt: m }); }
  const orte = marken.filter(m => m.classList.contains('ort')), mitteOrte = { x: W * orte.reduce((t, m) => t + +m.dataset.x, 0) / orte.length / 100, y: H * orte.reduce((t, m) => t + +m.dataset.y, 0) / orte.length / 100 };
  const winkel = d => Math.atan2(Math.sin(d), Math.cos(d));
  for (const m of marken) {
    const s = m.querySelector('.schild'), x = W * m.dataset.x / 100, y = H * m.dataset.y / 100, w = s.offsetWidth, h = s.offsetHeight;
    const ort = m.classList.contains('ort'), a = Math.max(8, W * 0.014);
    // Orte: das Schild zuerst auf die Seite, die von der Mitte der Orte weg zeigt, damit die Gruppe luftig wirkt
    const weg = Math.atan2(y - mitteOrte.y, x - mitteOrte.x);
    const seiten = [[a, -h / 2], [-w - a, -h / 2], [-w / 2, -h - a], [-w / 2, a], [a * 0.7, -h - a * 0.4], [-w - a * 0.7, -h - a * 0.4], [a * 0.7, a * 0.4], [-w - a * 0.7, a * 0.4]]
      .sort(([ax, ay], [bx, by]) => Math.abs(winkel(Math.atan2(ay + h / 2, ax + w / 2) - weg)) - Math.abs(winkel(Math.atan2(by + h / 2, bx + w / 2) - weg)));
    // Eine gewünschte Seite (aus ORTE) kommt zuerst dran
    const wunsch = { rechts: 0, links: 1, oben: 2, unten: 3 }[m.dataset.seite];
    if (wunsch !== undefined) { const basis = [[a, -h / 2], [-w - a, -h / 2], [-w / 2, -h - a], [-w / 2, a]][wunsch]; seiten.sort((p, q) => (q[0] === basis[0] && q[1] === basis[1]) - (p[0] === basis[0] && p[1] === basis[1])); }
    const versuche = ort
      ? [1, 1.8].flatMap(f => seiten.map(([dx, dy]) => [dx + (dx + w / 2) / (Math.abs(dx + w / 2) || 1) * a * (f - 1), dy + (dy + h / 2) / (Math.abs(dy + h / 2) || 1) * a * (f - 1)]))
      : [[0, 0], [0, -0.7], [0, 0.7], [0.3, 0], [-0.3, 0], [0.3, -0.7], [-0.3, 0.7], [0, -1.3], [0, 1.3]].map(([fx, fy]) => [-w / 2 + w * fx, -h / 2 + h * fy]);
    let best = null;
    for (const [dx, dy] of versuche) {
      const r = { x: x + dx, y: y + dy, w, h };
      const kosten = belegt.filter(b => b.punkt !== m).reduce((k, b) => k + ueber(r, b), 0) + raus(r) * h * 4;
      if (!best || kosten < best.kosten) best = { r, dx, dy, kosten };
      if (kosten === 0) break;
    }
    belegt.push(best.r);
    m.style.left = x + 'px'; m.style.top = y + 'px';
    s.style.transform = `translate(${best.dx.toFixed(1)}px, ${best.dy.toFixed(1)}px)`;
  }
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
