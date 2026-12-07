// Das Niemandsland: die Weltkarte als Block mit anklickbaren Orten, darunter die Zeitleiste der Chronik
// in fester Abfolge, rechts die Tafel mit dem Text. Karte und Texte werden erst beim ersten Öffnen geladen.
import { WELT_TEXT, OBER, UNTER, UNTER_VON } from './welt.js?v=2.13.3';
import { $, esc } from './oberflaeche.js?v=2.13.3';
import { VERSION } from './config.js?v=2.13.3';

const BASIS = 'modelle/weltkarte';
// Was im Feldzug vorkommt: die drei Akte und die Blutsteine
const TEXTE = {
  marsch: { titel: 'Die Marschstraße', jahr: 'Erster Akt', text: 'Ein Knüppeldamm aus Baumstämmen, gesäumt von Holzkreuzen, auf dem seit zweihundert Jahren Truppen in den Nebel ziehen. Im Großen Nordischen Krieg erfroren in einem einzigen Winter ganze Regimenter auf solchen Straßen, und die Toten blieben am Wegrand stehen, weil der Boden zu hart war, um sie zu begraben. Hier stehen sie immer noch. Wer vorbeimarschiert, sollte nicht zurückgrüßen.' },
  mauer: { titel: 'Die Mauer', jahr: 'Zweiter Akt', text: '1721 zog man quer durch die Provence eine Mauer aus Trockenstein, zwei Meter hoch und viele Kilometer lang, um die Pest aus Marseille aufzuhalten. Wer sie überstieg, wurde erschossen. Die Pest kam trotzdem darüber. Ein Stück dieser Mauer steht jetzt im Niemandsland, ist an keinem Tag gleich lang und trägt rote Kreuze, von denen keiner sagen will, ob es Farbe ist. Wer hinüber will, muss an denen vorbei, die sie bewachen, und an denen, die man dahinter eingemauert hat.' },
  riss: { titel: 'Der Schlund', jahr: 'Dritter Akt', text: 'Tief unter einem Heiligtum in den Karpaten liegt eine Karsthöhle, die auf keiner Karte steht. Hier haben Aurelians Anhänger ihre Idole aufgestellt, hier brach 1054 der Boden auf. Michael hat den Schlund versiegelt, aber nicht ausgelöscht: Die Höhle bleibt eine Wunde zwischen der Welt und der Verdammnis. Aus der Spalte steigt Nebel, und darin tanzen die Irrlichter am hellsten. Wer das Niemandsland durchquert hat, endet hier.' },
  blutsteine: { titel: 'Blutsteine', text: 'Rote Kristalle, die dort aus dem Schlamm wachsen, wo das Dämonenblut aus dem Schlund in die Erde gesickert ist und wo viele gestorben sind. Sie sind warm, wenn man sie anfasst, und sie flüstern, wenn man sie lange genug trägt. Wer sie trägt, wird stärker und übersteht Wunden, die ihn hätten töten müssen, doch das Blut bindet ihn an die Hölle. Jede Bande will sie haben: Mit Blutsteinen bezahlt man Hauptleute, seltene Waffen und die Händler, die sich ins Niemandsland trauen.' },
};


const MACHT_ID = { macht_kirche: 'kirche', macht_kaliphat: 'kalifat', macht_freistaat: 'freistaat', macht_haeretiker: 'haeretiker' };
const AKT_ORT = { marsch: 'marschstrasse', mauer: 'siechenmauer', riss: 'schlund' };
const ARTEN = { stadt: 'Stadt', schlacht: 'Schlacht', gefecht: 'Gefecht', burg: 'Burg', turm: 'Turm', ort: 'Ort', wald: 'Wald', region: 'Gebiet', schlund: 'Schlund', ebene: 'Im Feldzug', enklave: 'Enklave', pass: 'Pass', macht: 'Sitz einer Macht' };
// Die Gegenwart der Chronik: so steht die Welt, wenn kein Eintrag gewählt ist
const HEUTE = 1927;
const KURZ = { K: 'Kirche', I: 'Kaliphat', F: 'Freistaat', H: 'Häretiker' };
const VORLAEUFIG = '<p class="welt-hinweis">Lage vorläufig: Der Ort ist bekannt, wo genau er liegt, steht noch nicht fest.</p>';

let karte = null, laden = null, daten = null, nach = {}, eintraege = [], aktuell = null;
// Was gerade auf der Tafel steht, für das Neuladen der Seite: { art: 'welt'|'macht'|'akt'|'ort'|'eintrag', id }
let ansicht = { art: 'welt' };
// Grenzen sind beim Öffnen aus; nur wer sie einschaltet, bekommt sie nach dem Neuladen wieder
const grenzenAn = () => $('w-grenzen')?.getAttribute('aria-pressed') === 'true';
export const weltOrt = () => ({ ...ansicht, grenzenAn: grenzenAn() });

// Beim Öffnen: Karte einmal laden, danach nur weiterzeichnen. ort (optional): dorthin, wo man vor dem Neuladen war
export async function weltZeigen(ort = null) {
  if (karte) { karte.weiter(); if (ort) ortHerstellen(ort); return; }
  if (laden) return laden.then(() => { if (ort && karte) ortHerstellen(ort); });
  $('w-laden').hidden = false; $('w-laden').textContent = 'Die Karte wird geladen …';
  laden = (async () => {
    try {
      const [zeit, texte, { kartenblock }] = await Promise.all([
        fetch(`${BASIS}/zeitleiste.json?v=${VERSION}`).then(r => r.json()),
        fetch(`${BASIS}/lore_texte.json?v=${VERSION}`).then(r => r.json()),
        import('./kartenblock.js?v=2.13.3'),
      ]);
      daten = { zeit, texte };
      karte = await kartenblock($('w-karte'), { basis: BASIS, ebene: $('w-schilder'), jahr: HEUTE, grenzen: false });
      nach = Object.fromEntries(karte.marken.map(m => [m.id, m]));
      eintraege = [...zeit.eintraege].sort((a, b) => a.sortierung - b.sortierung);
      aufbauen();
      $('w-laden').hidden = true;
      if (ort) ortHerstellen(ort);
      if ($('s-welt').hidden) karte.pause();
    } catch (e) {
      console.error(e); laden = null;
      $('w-laden').textContent = 'Die Karte konnte nicht geladen werden. Versuch es gleich noch einmal.';
    }
  })();
  return laden;
}
export function weltVerlassen() { karte?.pause(); }
function ortHerstellen(o) {
  if (o.grenzenAn === true && !grenzenAn()) $('w-grenzen').click();
  if (o.art === 'eintrag' && eintraege[o.id]) zeigeEintrag(o.id);
  else if (o.art === 'ort' && nach[o.id]) { karte.fliegeZu(o.id); zeigeOrt(o.id); }
  else if (o.art === 'macht' && MACHT_ID[o.id]) zeigeMacht(o.id);
  else if (o.art === 'akt' && TEXTE[o.id]) zeigeAkt(o.id);
}
// Im Hintergrund vorladen, damit die Karte beim Öffnen gleich da ist (nicht bei gespartem Datenvolumen)
let vorgeladen = false;
export function weltVorladen() {
  if (vorgeladen || karte || navigator.connection?.saveData) return;
  vorgeladen = true;
  fetch(`${BASIS}/weltkarte_block.glb`, { priority: 'low' }).catch(() => { vorgeladen = false; });
}

// Jahr der Karte: Grenzen und Orte dieses Jahres, die Legende zieht mit
function jahrSetzen(j) {
  karte.setzeJahr(j);
  const L = $('w-legende');
  if (!karte.maechte) { L.hidden = true; return; }
  L.hidden = !grenzenAn();
  $('w-legende-jahr').textContent = `Grenzen um ${karte.jahr}`;
  $('w-legende-zeilen').innerHTML = Object.entries(karte.maechte).map(([k, m]) => `<span class="f"><i style="background:${m.farbe}"></i><span class="lang">${esc(m.name)}</span><span class="kurz">${esc(KURZ[k] || m.name)}</span></span>`).join('')
    + '<span class="f"><i class="schraff"></i>Ausdehnung vorläufig</span>';
}
const zuSehen = m => !m || ((m.von == null || karte.jahr >= m.von) && (m.bis == null || karte.jahr < m.bis));
// Eine Macht hat je nach Jahr verschiedene Sitze (Bagdad, Kairo, Istanbul): die Marke, die gerade zu sehen ist
function sichtbar(id) {
  if (zuSehen(nach[id])) return id;
  return karte.marken.find(m => m.text_id === id && zuSehen(m))?.id || id;
}

const fett = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function absaetze(liste) {
  let html = '', inListe = false;
  for (const z of liste) {
    const punkt = z.startsWith('- ');
    if (punkt && !inListe) { html += '<ul>'; inListe = true; }
    if (!punkt && inListe) { html += '</ul>'; inListe = false; }
    html += punkt ? `<li>${fett(z.slice(2))}</li>` : `<p>${fett(z)}</p>`;
  }
  return html + (inListe ? '</ul>' : '');
}
const verweis = (id, name) => `<a class="welt-verweis" data-ort="${id}">${esc(name || nach[id]?.name || id)}</a>`;
function tafel(ueber, titel, html, farbe = null) {
  const box = $('welt-text');
  if (farbe) box.style.setProperty('--rubrik', farbe); else box.style.removeProperty('--rubrik');
  box.innerHTML = `<header class="welt-kopf"><span class="welt-ueber">${esc(ueber)}</span><h3>${esc(titel)}</h3></header>${html}`;
  box.scrollTop = 0;
}

function zeigeWelt() {
  ansicht = { art: 'welt' };
  aktivEintrag(null); karte.markiere([]); jahrSetzen(HEUTE);
  const t = daten.texte;
  tafel('Chronik', 'Weltgeschichte',
    t.welt.map(w => `<h4>${esc(w.titel)}</h4>${absaetze(w.text)}`).join('') +
    `<h4>Die vier Mächte</h4>${absaetze(t.maechte_einleitung)}<p class="welt-liste">${Object.keys(MACHT_ID).map(id => verweis(id)).join('')}</p>` +
    `<h4>Im Feldzug</h4><p class="erzaehlung">${esc(WELT_TEXT)}</p><p class="welt-liste">${Object.keys(AKT_ORT).map(k => `<a class="welt-verweis" data-akt="${k}">${esc(TEXTE[k].jahr)}: ${esc(TEXTE[k].titel)}</a>`).join('')}<a class="welt-verweis" data-akt="blutsteine">Blutsteine</a></p>` +
    `<p class="welt-quelle">${esc(t.quelle)}</p>`);
}
function zeigeMacht(id) {
  ansicht = { art: 'macht', id };
  const o = OBER[MACHT_ID[id]], t = daten.texte.maechte[id];
  tafel('Macht', t?.titel || o.name,
    `<img class="welt-banner" src="bilder/banner/${MACHT_ID[id]}.webp?v=${VERSION}" alt="" onerror="this.remove()">` +
    (t ? absaetze(t.text) : `<p class="erzaehlung">${esc(o.text)}</p>`) +
    `<h4>Im Spiel</h4><div class="regel"><b>${esc(o.regel.name)}</b><p>${esc(o.regel.text)}</p></div>
    <div class="unter-liste">${UNTER_VON[MACHT_ID[id]].map(u => `<div class="regel mit-bild" style="--akzent:${UNTER[u].akzent}"><img class="unter-bild" src="bilder/banner/${u}.webp?v=${VERSION}" alt="" onerror="this.remove()"><b>${esc(UNTER[u].name)}</b><p>${esc(UNTER[u].text)}</p></div>`).join('')}</div>`, o.farbe);
}
function zeigeAkt(k) {
  ansicht = { art: 'akt', id: k };
  const t = TEXTE[k], ort = AKT_ORT[k];
  aktivEintrag(null);
  if (ort) { karte.markiere([ort]); karte.fliegeZu(ort, ort === 'schlund' ? 40 : 46); }
  tafel(t.jahr ? `Im Feldzug · ${t.jahr}` : 'Im Feldzug', t.titel, `<p class="erzaehlung">${esc(t.text)}</p>`);
}
function zeigeOrt(id) {
  const m = nach[id]; if (!m) return;
  ansicht = { art: 'ort', id };
  aktivEintrag(null); karte.markiere([id]);
  if (MACHT_ID[m.text_id || id]) { zeigeMacht(m.text_id || id); ansicht = { art: 'ort', id }; return; }
  if (m.art === 'ebene') { const k = Object.keys(AKT_ORT).find(x => AKT_ORT[x] === id); if (k) zeigeAkt(k); ansicht = { art: 'ort', id }; return; }
  const dazu = eintraege.filter(e => e.orte.includes(id)), art = ARTEN[m.art] || m.art;
  const akt = id === 'schlund' ? `<h4>Im Feldzug · ${esc(TEXTE.riss.jahr)}</h4><p class="erzaehlung">${esc(TEXTE.riss.text)}</p>` : '';
  const zeit = m.jahr || (m.von && m.bis ? `${m.von}–${m.bis}` : m.von ? `ab ${m.von}` : '');
  tafel(zeit ? `${art} · ${zeit}` : art, m.name,
    (m.vorschlag ? VORLAEUFIG : '') +
    (dazu.length ? dazu.map(e => `<h4><span class="jahr">${esc(e.jahr)}</span> ${esc(e.titel)}</h4>${absaetze(e.text)}`).join('') : '<p class="welt-hinweis">Zu diesem Ort gibt es noch keine eigene Geschichte. Sie kommt mit den nächsten Kapiteln.</p>') + akt);
}
function zeigeEintrag(i) {
  const e = eintraege[i]; if (!e) return;
  ansicht = { art: 'eintrag', id: i };
  aktivEintrag(i); jahrSetzen(Math.floor(e.sortierung));
  karte.markiere(e.orte); karte.zeige(e.orte);
  const offen = e.orte_offen?.length ? `<p class="welt-liste welt-offen"><span>Lage noch offen</span>${e.orte_offen.map(o => `<span class="ort-offen">${esc(o)}</span>`).join('')}</p>` : '';
  tafel(`${e.kapitel} · ${e.jahr}`, e.titel,
    (e.orte.some(o => nach[o]?.vorschlag) ? VORLAEUFIG : '') + absaetze(e.text) +
    `<p class="welt-liste"><span>Orte</span>${e.orte.filter(o => nach[o]).map(o => verweis(o)).join('')}</p>` + offen);
}
function aktivEintrag(i) {
  aktuell = i;
  const strahl = $('w-strahl');
  strahl.querySelectorAll('.eintrag').forEach(b => b.classList.toggle('aktiv', Number(b.dataset.i) === i));
  if (i !== null) strahl.querySelector(`.eintrag[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
}

function aufbauen() {
  // Zeitleiste in fester Abfolge, nach Kapiteln
  const strahl = $('w-strahl');
  let kap = null, reihe = null, html = '';
  eintraege.forEach((e, i) => {
    if (e.kapitel !== kap) { if (kap !== null) html += '</div></div>'; kap = e.kapitel; html += `<div class="kapitel"><div class="kapitel-name">${esc(kap)}</div><div class="reihe">`; }
    html += `<button class="eintrag" data-i="${i}"><span class="jahr">${esc(e.jahr)}</span><span class="titel">${esc(e.titel)}</span></button>`;
  });
  strahl.innerHTML = html + (kap !== null ? '</div></div>' : '');
  strahl.querySelectorAll('.eintrag').forEach(b => b.onclick = () => zeigeEintrag(+b.dataset.i));
  $('w-frueher').onclick = () => zeigeEintrag(aktuell === null ? 0 : Math.max(0, aktuell - 1));
  $('w-spaeter').onclick = () => zeigeEintrag(aktuell === null ? 0 : Math.min(eintraege.length - 1, aktuell + 1));
  karte.beiKlick = id => zeigeOrt(id);
  $('welt-text').onclick = ev => {
    const a = ev.target.closest('.welt-verweis'); if (!a) return;
    if (a.dataset.akt) { if (AKT_ORT[a.dataset.akt]) zeigeAkt(a.dataset.akt); else ansicht = { art: 'akt', id: a.dataset.akt }, tafel('Im Feldzug', TEXTE[a.dataset.akt].titel, `<p class="erzaehlung">${esc(TEXTE[a.dataset.akt].text)}</p>`); return; }
    const id = sichtbar(a.dataset.ort);
    karte.fliegeZu(id); zeigeOrt(id);
  };
  $('w-ausrichten').onclick = () => { karte.gesamt(); };
  $('w-geschichte').onclick = () => { karte.gesamt(); zeigeWelt(); };
  $('w-grenzen').hidden = !karte.maechte;
  $('w-grenzen').onclick = () => {
    const b = $('w-grenzen'), an = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', an); karte.grenzen(an); $('w-legende').hidden = !an;
  };
  document.querySelectorAll('#s-welt [data-ebene]').forEach(b => b.onclick = () => {
    const an = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', an); karte.ebene(b.dataset.ebene, an);
  });
  // Pfeiltasten blättern durch die Zeitleiste
  addEventListener('keydown', e => {
    if ($('s-welt').hidden || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); $('w-spaeter').click(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); $('w-frueher').click(); }
    if (e.key === '0') { e.preventDefault(); $('w-ausrichten').click(); }
  });
  zeigeWelt();
}
