// Feldzug-Oberfläche: neuer Feldzug, Lager, Karte, Händler, Lazarett, Ereignisse, Vorbereitung und Ergebnis.
import { CHARAKTERE, OBER, OBER_REIHE, UNTER, UNTER_VON, AUSRUESTUNG, PLAETZE, MAX_BANDE, MAX_IM_KAMPF, MIN_IM_KAMPF, ERFAHRUNG, START, listeVon, kostenVon, darfTragen, ausruestungsWert } from './welt.js?v=2.13.1';
import * as F from './feldzug.js?v=2.13.1';
import { werteVon, KARTEN } from './regeln.js?v=2.13.1';
import { textPruefen } from './filter.js?v=2.13.1';
import { portraet, Vitrine, teilBild, bandenBild, portraetsVorbereiten, vorlagenVorbereiten, teileVorbereiten } from './zeichnen.js?v=2.13.1';
import { spaeter } from './hintergrund.js?v=2.13.1';
import { Lagerplatz } from './lagerplatz.js?v=2.13.1';
import { Blutstein } from './blutstein.js?v=2.13.1';
import { SiegSzene, aufstiegFarben, vitrineAufstieg } from './siegszene.js?v=2.13.1';
import * as klang from './klang.js?v=2.13.1';
import { $, esc, icon, titel, zahl, taler, blut, preis, kasse, werteHtml, klasseHtml, itemText, itemMarken, platzName, frage, toast, dialogAuf, auftraegeHtml } from './oberflaeche.js?v=2.13.1';
import { titelVon, rufBedarf, MAX_STUFE } from './ruf.js?v=2.13.1';
import { rufZeichen } from './rufzeichen.js?v=2.13.1';
import { QUELLE, KLASSEN_REIHE, klassenDaten, klassenName, klassenIcon, faehigkeitenVon, grundtechnikVon, kraftVon, zuSchwer, ruestErlaubt, wegeVon, talentId, lebenAusStufe } from './klassen.js?v=2.13.1';
import { kostenText } from './hilfe.js?v=2.13.1';

let ctx = null;
export function init(c) { ctx = c; }
const z = () => ctx.stand.feldzug;
const sichern = (jetzt = false) => ctx.speichern(jetzt);

// ---------- Neuer Feldzug ----------
let neu = { schritt: 0, ober: null, unter: null, kaempfer: null };
// o (optional): Stand nach dem Neuladen der Seite, { schritt, ober, unter, kaempfer }
export function neuStarten(o = null) {
  neu = { schritt: 0, ober: null, unter: null, kaempfer: null };
  if (o && OBER[o.ober]) {
    neu.ober = o.ober; neu.schritt = 1;
    if (UNTER[o.unter] && UNTER_VON[o.ober].includes(o.unter) && o.schritt >= 2) { neu.unter = o.unter; neu.schritt = 2; neu.kaempfer = o.kaempfer || null; }
    if (o.schritt === 0) neu.schritt = 0;
  }
  ctx.zeige('neu'); neuZeigen();
}
export const neuOrt = () => ({ ...neu });
$('n-zurueck').onclick = () => { if (neu.schritt > 0) { neu.schritt--; neuZeigen(); } else ctx.zeige('menue'); };

function neuZeigen() {
  document.querySelectorAll('#n-schritte li').forEach((li, i) => li.classList.toggle('an', i === neu.schritt));
  const fl = $('neu-flaeche');
  fl.scrollTop = 0;
  if (neu.schritt === 0) {
    fl.innerHTML = `<div class="neu-kopf mitte"><h2>Wem folgst du ins Niemandsland?</h2><p>Jede Rubrik hat ihre eigene Geschichte und eine Regel, die für alle ihre Banden gilt.</p></div>
      <div class="banner-raster">${OBER_REIHE.map(o => `<button class="banner-karte" data-o="${o}" style="--farbe:${OBER[o].farbe}">
        <div class="banner-bild" data-banner="${o}">${OBER[o].jahr ? `<span class="banner-jahr">${OBER[o].jahr}</span>` : ''}</div>
        <div class="banner-text"><h3>${esc(OBER[o].name)}</h3>
        <p class="erzaehlung">${esc(OBER[o].text)}</p>
        <div class="regel"><b>${esc(OBER[o].regel.name)}</b><p>${esc(OBER[o].regel.text)}</p></div></div></button>`).join('')}</div>`;
    fl.querySelectorAll('.banner-karte').forEach(b => b.onclick = () => { neu.ober = b.dataset.o; neu.schritt = 1; neuZeigen(); });
    for (const o of OBER_REIHE) bannerSetzen(fl.querySelector(`[data-banner="${o}"]`), `bilder/banner/${o}.webp`, UNTER_VON[o][0], OBER[o].farbe);
  } else if (neu.schritt === 1) {
    const o = OBER[neu.ober];
    fl.innerHTML = `<div class="neu-kopf mitte"><h2>${esc(o.name)}</h2><p>Welcher Bande schließt du dich an? Sie bestimmt, wen du anwerben kannst und welche Sonderregel gilt.</p></div>
      <div class="banner-raster drei">${UNTER_VON[neu.ober].map(u => {
        const x = UNTER[u], tausch = Object.entries(x.tausch || {}).map(([, id]) => CHARAKTERE[id].name);
        return `<button class="banner-karte" data-u="${u}" style="--farbe:${x.akzent}">
          <div class="banner-bild" data-banner="${u}"></div>
          <div class="banner-text"><h3>${esc(x.name)}</h3><p class="erzaehlung">${esc(x.text)}</p>
          <div class="regel" style="--rubrik:${o.farbe}"><b>${esc(x.regel.name)}</b><p>${esc(x.regel.text)}</p></div>
          ${tausch.length ? `<p class="hinweis">Eigene Kämpfer: ${tausch.map(esc).join(', ')}</p>` : ''}</div></button>`;
      }).join('')}</div>`;
    fl.querySelectorAll('.banner-karte').forEach(b => b.onclick = () => { neu.unter = b.dataset.u; neu.schritt = 2; neuZeigen(); });
    for (const u of UNTER_VON[neu.ober]) bannerSetzen(fl.querySelector(`[data-banner="${u}"]`), `bilder/banner/${u}.webp`, u, UNTER[u].akzent);
  } else {
    // Wie eine Charaktererschaffung: zuerst die Klasse, die Bande sagt, wer sie bei ihr ist
    const reihe = id => KLASSEN_REIHE.indexOf(CHARAKTERE[id].klasse);
    const liste = [...listeVon(neu.unter)].sort((a, b) => reihe(a) - reihe(b));
    neu.kaempfer = neu.kaempfer && liste.includes(neu.kaempfer) ? neu.kaempfer : (liste.find(id => CHARAKTERE[id].klasse === 'krieger') || liste[0]);
    fl.innerHTML = `<div class="neu-kopf"><h2>Wähle deine Klasse</h2><p>Deine erste Figur bekommst du umsonst. Jede Klasse kämpft anders, und jede Bande hat dafür ihre eigenen Leute. Dazu hast du ${START.taler} Taler für weitere Leute und Ausrüstung, die du gleich danach im Lager kaufst.</p></div>
      <div class="rekrut-buehne"><div class="rb-bild"><span id="n-vitrine-platz"></span><span class="hinweis rb-dreh">Zum Drehen ziehen</span></div><div class="rb-text" id="n-text"></div></div>
      <div class="rb-auswahl" id="n-auswahl">${liste.map(id => { const d = CHARAKTERE[id]; return `<button class="marke-k klasse-wahl" data-id="${id}"><canvas data-id="${id}" width="48" height="48"></canvas><b>${icon(klassenIcon(d.klasse, d.ober))}${esc(klassenName(d.klasse, d.ober))}</b><span>${esc(d.name)}</span></button>`; }).join('')}</div>
      <div class="knopf-reihe"><button class="knopf haupt" id="n-los"></button></div>`;
    // Eine Leinwand für alle Besuche dieses Schritts (WebGL-Kontexte sind knapp)
    if (!neuVitrine) { const c = document.createElement('canvas'); c.setAttribute('aria-label', 'Der gewählte Kämpfer'); neuVitrine = new Vitrine(c); neuVitrine.start(); }
    $('n-vitrine-platz').replaceWith(neuVitrine.c);
    fl.querySelectorAll('#n-auswahl canvas').forEach(c => portraet(c, c.dataset.id, CHARAKTERE[c.dataset.id].start, neu.unter, 'a', true));
    const waehlen = id => {
      neu.kaempfer = id;
      const d = CHARAKTERE[id], w = werteVon({ id, ausr: d.start }, neu.unter);
      fl.querySelectorAll('#n-auswahl .marke-k').forEach(b => b.classList.toggle('an', b.dataset.id === id));
      neuVitrine.zeige(id, d.start, neu.unter);
      const emp = Object.values(d.empfohlen || {}).filter(i => darfTragen(i, OBER_VON(neu.unter), neu.unter, d.klasse));
      $('n-text').innerHTML = `<h3>${esc(klassenName(d.klasse, d.ober))}</h3><p class="kk-aufgabe">${esc(klassenDaten(d.klasse, d.ober).aufgabe)}</p>
        <p class="hinweis">In deiner Bande: <b>${esc(d.name)}</b></p>
        <p class="lebenstext">${esc(d.text)}</p>
        ${werteHtml(w)}
        ${klassenHtml(d, 1, d.start)}
        ${d.klasse === 'anfuehrer' ? '<p class="hinweis">Ein Anführer kostet sonst Blutsteine. Als erster Kämpfer ist er umsonst.</p>' : ''}`;
      $('n-los').textContent = `Mit ${d.name} losziehen`;
    };
    fl.querySelectorAll('#n-auswahl .marke-k').forEach(b => b.onclick = () => waehlen(b.dataset.id));
    waehlen(neu.kaempfer);
    $('n-los').onclick = () => {
      const zz = F.neuerFeldzug(neu.unter, neu.kaempfer);
      ctx.stand.feldzug = zz; ctx.stand.meta.letzteUnter = neu.unter;
      // Blutsteine aus Ruf-Stufen, die nach dem letzten Feldzug kamen
      const vorrat = ctx.stand.meta.vorrat || 0;
      if (vorrat) { zz.blut += vorrat; ctx.stand.meta.vorrat = 0; zz.meldungen.push({ titel: 'Aus dem Vorrat', text: `${vorrat} Blutsteine aus deinem Ruf liegen schon im Lager.` }); }
      sichern(true);
      lagerZeigen();
    };
  }
}
let neuVitrine = null;
// Banner: echte Illustration, wenn vorhanden, sonst eine gerenderte Gruppe der Bande
function bannerSetzen(el, pfad, unter, farbe) {
  if (!el) return;
  const bild = new Image();
  bild.onload = () => { el.style.backgroundImage = `url("${pfad}")`; el.classList.add('da'); };
  const malen = () => {
    const ids = [...listeVon(unter)];
    bandenBild(ids, unter, farbe, id => CHARAKTERE[id].empfohlen || {}).then(url => { if (el.isConnected) { el.style.backgroundImage = `url("${url}")`; el.classList.add('da'); } });
  };
  bild.onerror = malen;
  // Gemalte Banner gibt es nur für die Rubriken; Banden bekommen ihr Gruppenbild
  if (BANNER_DA.some(b => pfad.endsWith('/' + b + '.webp'))) bild.src = pfad + '?v=' + VERSION_BANNER; else malen();
}
const BANNER_DA = ['kirche', 'kalifat', 'freistaat', 'haeretiker', 'katholisch', 'orthodox', 'protestanten', 'grenzritter', 'weisheit', 'waqf', 'corpus', 'ballisticum', 'recuperatoren', 'beelzebub', 'lilith', 'baphomet'], VERSION_BANNER = 3;
const OBER_VON = u => UNTER[u].ober;
function kaempferKarte(id, unter) {
  const d = CHARAKTERE[id], w = werteVon({ id, ausr: d.start }, unter);
  return `<button class="wahl" data-id="${id}" style="--farbe:${OBER[d.ober].farbe}">
    <canvas class="portraet" data-id="${id}" width="200" height="250"></canvas>
    <div><h3>${esc(d.name)}</h3>${klasseHtml(d.klasse, d.ober)}</div>
    ${werteHtml(w)}
    ${klassenHtml(d, 1, d.start, true)}
    <p>${esc(d.text)}</p></button>`;
}

// ---------- Lager ----------
let sel = null, reiter = 'laden', filter = 'alle', invWahl = null, vitrine = null, kasseAlt = null, werteAlt = new Map();
// modus 'platz': die Bande am Feuer mit dem Händlerwagen; 'wagen': Händler, Anwerben und Ausrüstung darüber
let modus = 'platz', platz = null;
const LINKS = ['nah', 'zweit', 'hilfs'], RECHTS = ['kopf', 'ruestung', 'fern'];
const PLATZ_ZEICHEN = { nah: 'nah', fern: 'fern', ruestung: 'ruest', kopf: 'hauptmann', zweit: 'waechter', hilfs: 'hilfs' };
// Ein Fach mit dem gerenderten Teil (oder einem leeren Platzhalter)
function fach(id, klasse = '', platz = null) {
  if (!id) return `<span class="fach leer ${klasse}">${platz ? icon(PLATZ_ZEICHEN[platz]) : ''}</span>`;
  const url = teilBild(id);
  return `<span class="fach ${klasse}">${url ? `<img src="${url}" alt="">` : icon('truhe')}</span>`;
}
const jetzigerKaempfer = () => z()?.bande.find(x => x.uid === sel) || null;

// Wo man im Lager gerade ist (für das Neuladen der Seite) und dorthin zurück
export function lagerOrt() {
  return { sel, reiter, filter, modus, vorbereiten: !!$('d-vorbereiten')?.open, dabei: dabei ? [...dabei] : null, scroll: $('l-handel')?.scrollTop || 0 };
}
export function lagerHerstellen(o = {}) {
  const zz = z(); if (!zz) { ctx.zeige('menue'); return; }
  if (zz.bande.some(m => m.uid === o.sel)) sel = o.sel;
  if (o.reiter === 'laden' || o.reiter === 'anwerben') reiter = o.reiter;
  if (typeof o.filter === 'string' && (o.filter === 'alle' || PLAETZE.includes(o.filter))) filter = o.filter;
  lagerZeigen();
  if (ctx.schirm() !== 'lager') return;
  if (o.modus === 'wagen') wagenAuf();
  if (o.scroll) requestAnimationFrame(() => { $('l-handel').scrollTop = o.scroll; });
  if (o.vorbereiten && zz.phase === 'vorbereiten' && !document.querySelector('dialog[open]')) vorbereiten(o.dabei);
}
export function lagerZeigen() {
  const zz = z();
  if (!zz) { ctx.zeige('menue'); return; }
  ctx.zeige('lager');
  if (zz.phase === 'ende') { endeZeigen(); return; }
  if (zz.phase === 'gefecht' && zz.gefecht) { ctx.gefechtFortsetzen(); return; }
  if (!zz.bande.some(m => m.uid === sel)) sel = zz.bande[0]?.uid ?? null;
  vitrineAnlegen();
  kasseAlt = null; invWahl = null;
  modusSetzen('platz');
  lagerMalen();
  for (const m of zz.meldungen.splice(0)) bericht(m.titel, m.text);
  if (['haendler', 'lazarett', 'ereignis'].includes(zz.phase)) knotenDialog();
}
// ---------- Lagerplatz und Wagen ----------
function platzAnlegen() {
  if (platz) return;
  platz = new Lagerplatz($('l-platz-bild'), $('l-platz-ui'), {
    wagen: () => { reiter = 'laden'; wagenAuf(); },
    plus: () => { reiter = 'anwerben'; wagenAuf(); },
    figur: uid => { sel = uid; invWahl = null; wagenAuf(); },
  });
  platz.start();
}
function platzMalen() {
  const zz = z(); if (!zz) return;
  platzAnlegen();
  platz.setzen({
    liste: zz.bande.map(m => {
      const d = CHARAKTERE[m.id], auf = zz.aufstiege.some(a => a.uid === m.uid);
      return { uid: m.uid, id: m.id, ausr: m.ausr, wund: !!m.verwundet, schild: `<b>${esc(m.name)}</b><span>${esc(klassenName(d.klasse, d.ober))}, Stufe ${m.stufe}</span>${m.verwundet ? '<span class="marker wund">verwundet</span>' : auf ? '<span class="marker stufe">Aufstieg</span>' : ''}` };
    }),
    unter: zz.unter, farbe: UNTER[zz.unter].akzent || OBER[zz.ober].farbe,
    frei: Math.max(0, MAX_BANDE - zz.bande.length),
    plusHtml: () => `${icon('plus')}<small>Anwerben</small>`,
    wagenHtml: '<b>Laden öffnen</b><span>Waffen, Rüstung und Kram</span>',
  });
  $('l-platz-hinweis').textContent = zz.bande.length < MAX_BANDE
    ? 'Der Wagen ist der Händler. Ein Klick auf einen Kämpfer zeigt seine Ausrüstung, ein Plus wirbt jemanden an.'
    : 'Der Wagen ist der Händler. Ein Klick auf einen Kämpfer zeigt seine Ausrüstung.';
}
function modusSetzen(m) {
  modus = m;
  $('s-lager').classList.toggle('am-wagen', m === 'wagen');
  if (m === 'platz') { platzMalen(); platz.ruhen(false); } else platz?.ruhen(true);
}
// Händler, Anwerben oder Ausrüstung über dem Lagerplatz öffnen
function wagenAuf() {
  if (!z()) return;
  modusSetzen('wagen');
  invWahl = null;
  lagerMalen();
  $('l-handel').scrollTop = 0;
}
export const amWagen = () => modus === 'wagen' && ctx.schirm() === 'lager';
export function zumPlatz() { anprobeEnde(true); modusSetzen('platz'); }
$('l-zum-platz').onclick = () => zumPlatz();
function vitrineAnlegen() {
  if (vitrine) return;
  // Die Figur steht in der Mitte der Puppe, ihr Schatten darf unter den Text laufen
  vitrine = new Vitrine($('l-vitrine'), () => { const c = $('l-vitrine').getBoundingClientRect(), p = $('l-puppe').getBoundingClientRect(); return { x: p.left - c.left, b: p.width }; });
  vitrine.start();
}
// Im Hintergrund vorbereiten, was das Lager gleich braucht: Figuren, Porträts, Bilder der Ausrüstung, die Vitrine
export function vorladen() {
  const zz = z();
  if (!zz?.bande?.length) { teileVorbereiten(Object.keys(AUSRUESTUNG)); return; }
  const m0 = jetzigerKaempfer() || zz.bande[0];
  spaeter('lager-vitrine', () => { vitrineAnlegen(); vitrine.vorwaermen(m0.id, m0.ausr, zz.unter); });
  spaeter('lagerplatz', () => { platzMalen(); platz.vorwaermen(); });
  vorlagenVorbereiten(zz.bande.map(m => ({ id: m.id, ausr: m.ausr, unter: zz.unter })));
  portraetsVorbereiten([
    ...zz.bande.map(m => [m.id, m.ausr, zz.unter, 'a', true]),
    ...F.anwerbenListe(zz).map(id => [id, CHARAKTERE[id].start, zz.unter, 'a', true]),
    ...zz.bande.map(m => [m.id, m.ausr, zz.unter, 'a', false]),
  ]);
  // Was man gerade trägt und in der Truhe hat zuerst, dann der ganze Laden
  teileVorbereiten([...new Set([...zz.bande.flatMap(m => Object.values(m.ausr || {})), ...zz.truhe, ...Object.keys(AUSRUESTUNG)])].filter(Boolean));
}
function lagerMalen() {
  const zz = z(), u = UNTER[zz.unter];
  document.documentElement.style.setProperty('--rubrik', OBER[zz.ober].farbe);
  $('l-titel').textContent = u.name;
  $('l-unter').textContent = `Akt ${zz.akt}: ${F.AKT_NAME[zz.akt]}. ${OBER[zz.ober].name}`;
  kasseMalen();
  $('l-weiter').innerHTML = zz.phase === 'vorbereiten' ? `${icon('gefecht')}Zum Gefecht` : `${icon('karte')}Weiterziehen`;
  bandeMalen(); puppeMalen(); infoMalen(); inventarMalen(); handelMalen();
}

// Kasse mit laufendem Zähler
function kasseMalen() {
  const zz = z(), box = $('l-kasse');
  if (!box.querySelector('#k-taler')) box.innerHTML = `<span class="icon-text taler" title="Taler">${icon('taler')}<span class="zahl" id="k-taler"></span></span><span class="icon-text blut" title="Blutsteine">${icon('blut')}<span class="zahl" id="k-blut"></span></span>`;
  const neu = { taler: zz.taler, blut: zz.blut };
  for (const k of ['taler', 'blut']) {
    const el = $('k-' + k), von = kasseAlt ? kasseAlt[k] : neu[k], bis = neu[k];
    if (von === bis) { el.textContent = zahl(bis); continue; }
    zaehlen(el, von, bis);
    const r = el.getBoundingClientRect(), d = document.createElement('div');
    d.className = 'geld-minus' + (bis > von ? ' geld-plus' : '');
    d.textContent = (bis > von ? '+' : '−') + zahl(Math.abs(bis - von));
    d.style.left = r.left + 'px'; d.style.top = (r.bottom + 2) + 'px';
    document.body.appendChild(d); setTimeout(() => d.remove(), 1200);
  }
  kasseAlt = neu;
}
function zaehlen(el, von, bis) {
  const t0 = performance.now(), dauer = 650;
  el.classList.add(bis < von ? 'zaehlt' : 'steigt');
  const schritt = t => {
    const p = Math.max(0, Math.min(1, (t - t0) / dauer)), e = 1 - (1 - p) ** 3;
    el.textContent = zahl(Math.round(von + (bis - von) * e));
    if (p < 1) requestAnimationFrame(schritt); else el.classList.remove('zaehlt', 'steigt');
  };
  requestAnimationFrame(schritt);
}
// Kurzer Bericht unten rechts
function bericht(titel, text = '') {
  const box = $('l-bericht'), el = document.createElement('div');
  el.className = 'bericht-zettel'; el.innerHTML = `<b>${esc(titel)}</b>${text ? `<span>${esc(text)}</span>` : ''}`;
  box.appendChild(el); setTimeout(() => el.remove(), 4300);
  while (box.children.length > 3) box.firstChild.remove();
}
// Ein Teil fliegt von a nach b
function fliegen(von, nach, bildUrl) {
  if (!von || !nach || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const a = von.getBoundingClientRect(), b = nach.getBoundingClientRect();
  const el = document.createElement(bildUrl ? 'img' : 'div'); el.className = 'flieger'; if (bildUrl) el.src = bildUrl;
  document.body.appendChild(el);
  const ax = a.left + a.width / 2 - 32, ay = a.top + a.height / 2 - 32, bx = b.left + b.width / 2 - 32, by = b.top + b.height / 2 - 32;
  const mx = (ax + bx) / 2, my = Math.min(ay, by) - 70;
  const anim = el.animate([
    { transform: `translate(${ax}px, ${ay}px) scale(.9)`, opacity: 0.2 },
    { transform: `translate(${mx}px, ${my}px) scale(1.25)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${bx}px, ${by}px) scale(.85)`, opacity: 1 },
  ], { duration: 620, easing: 'cubic-bezier(.4,.1,.3,1)' });
  return anim.finished.then(() => { el.remove(); nach.classList.remove('puls'); void nach.offsetWidth; nach.classList.add('puls'); });
}

// Bande als Leiste unten
function bandeMalen(neuUid = null) {
  const zz = z(), box = $('l-bande');
  box.innerHTML = zz.bande.map(m => {
    const d = CHARAKTERE[m.id], w = werteVon(m, zz.unter), auf = zz.aufstiege.some(a => a.uid === m.uid);
    return `<button class="marke-k${m.uid === sel ? ' an' : ''}${m.uid === neuUid ? ' neu' : ''}" data-uid="${m.uid}" title="${esc(m.name)}">
      <canvas data-uid="${m.uid}" width="48" height="48"></canvas><b>${esc(m.name)}</b><span>${esc(klassenName(d.klasse, d.ober))}, Stufe ${m.stufe}, ${w.leben} Leben</span>
      ${m.verwundet ? '<span class="marker wund">verwundet</span>' : auf ? '<span class="marker stufe">Aufstieg</span>' : ''}</button>`;
  }).join('') + (zz.bande.length < MAX_BANDE ? `<button class="marke-k plus" id="l-plus"><span class="rund">+</span><b>Anwerben</b><span>${zz.bande.length} von ${MAX_BANDE}</span></button>` : '');
  box.querySelectorAll('.marke-k[data-uid]').forEach(b => b.onclick = () => { sel = +b.dataset.uid; invWahl = null; bandeMalen(); puppeMalen(); infoMalen(); inventarMalen(); handelMalen(); });
  box.querySelectorAll('canvas').forEach(c => { const m = zz.bande.find(x => x.uid === +c.dataset.uid); portraet(c, m.id, m.ausr, zz.unter, 'a', true); });
  if ($('l-plus')) $('l-plus').onclick = () => { reiter = 'anwerben'; handelMalen(); };
}

// Figur mit Plätzen
function puppeMalen() {
  const zz = z(), m = jetzigerKaempfer();
  const links = document.querySelector('#l-puppe .plaetze-links'), rechts = document.querySelector('#l-puppe .plaetze-rechts');
  if (!m) { links.innerHTML = rechts.innerHTML = ''; return; }
  vitrine.zeige(m.id, m.ausr, zz.unter);
  const wahlItem = invWahl != null ? zz.truhe[invWahl] : null, wahlPlatz = wahlItem && AUSRUESTUNG[wahlItem].platz;
  const platz = p => {
    const it = m.ausr[p], i = it && AUSRUESTUNG[it];
    const ziel = wahlPlatz === p && F.passtZusammen(m, p, wahlItem) && !AUSRUESTUNG[it]?.fest;
    return `<button class="platz${ziel ? ' ziel' : ''}${it ? '' : ' frei'}" data-platz="${p}" title="${esc(i ? `${i.name}: ${itemText(it)}${i.fest ? '' : ' (antippen zum Ablegen)'}` : `${platzName(p)}: noch leer. Antippen zeigt beim Händler, was hier passt.`)}">${fach(it, '', p)}<small>${esc(i ? i.name : platzName(p))}</small></button>`;
  };
  links.innerHTML = LINKS.map(platz).join(''); rechts.innerHTML = RECHTS.map(platz).join('');
  document.querySelectorAll('#l-puppe .platz').forEach(b => {
    const p = b.dataset.platz;
    b.onclick = () => {
      if (invWahl != null && AUSRUESTUNG[zz.truhe[invWahl]]?.platz === p) { anlegenAusInventar(invWahl, b); return; }
      if (m.ausr[p] && !AUSRUESTUNG[m.ausr[p]]?.fest) { ablegenMitFlug(p, b); return; }
      // Leerer Platz: der Händler zeigt gleich, was hier hineinpasst
      if (!m.ausr[p]) { reiter = 'laden'; filter = p; handelMalen(); $('l-handel').scrollTop = 0; $('l-handel').classList.remove('aufleuchten'); void $('l-handel').offsetWidth; $('l-handel').classList.add('aufleuchten'); }
    };
    if (m.ausr[p] && !AUSRUESTUNG[m.ausr[p]]?.fest) b.onpointerdown = e => ziehenStart(e, 'platz', p, b);
  });
}

// ---------- Ziehen mit der Maus ----------
// Das Teil hängt als Bild am Zeiger. Passende Ziele leuchten auf, über einem Platz rastet das Bild ein,
// beim Loslassen wird angelegt, abgelegt oder verkauft. Daneben losgelassen fliegt es zurück.
let zug = null, klickSperre = false;
function ziehenStart(e, art, wert, quelle) {
  if (e.button !== 0 || e.pointerType === 'touch') return;
  const zz = z(), it = art === 'inv' ? zz.truhe[wert] : jetzigerKaempfer()?.ausr[wert];
  if (it) zug = { art, wert, it, quelle, x0: e.clientX, y0: e.clientY, aktiv: false, ziel: null };
}
function zugBeginnen() {
  const zz = z(), m = jetzigerKaempfer(), x = AUSRUESTUNG[zug.it];
  const f = zug.quelle.querySelector('.fach'), r = f.getBoundingClientRect();
  zug.groesse = Math.max(56, Math.min(84, r.width));
  zug.bild = f.cloneNode(true); zug.bild.classList.remove('an', 'neu'); zug.bild.querySelector('.anzahl')?.remove();
  zug.bild.classList.add('zieh-bild'); Object.assign(zug.bild.style, { width: zug.groesse + 'px', height: zug.groesse + 'px' });
  document.body.appendChild(zug.bild);
  zug.quelle.classList.add('wird-gezogen'); document.body.classList.add('zieht');
  // Mögliche Ziele zeigen
  zug.ziele = [];
  if (zug.art === 'inv') {
    const platz = document.querySelector(`#l-puppe .platz[data-platz="${x.platz}"]`);
    zug.passt = !!m && darfTragen(zug.it, zz.ober, zz.unter, CHARAKTERE[m.id].klasse) && F.passtZusammen(m, x.platz, zug.it) && !AUSRUESTUNG[m.ausr[x.platz]]?.fest;
    if (platz) { zug.platzEl = platz; platz.classList.add(zug.passt ? 'ziel-moeglich' : 'ziel-nein'); zug.ziele.push(platz); }
    $('l-verkauf').classList.add('ziel-moeglich'); zug.ziele.push($('l-verkauf'));
  } else {
    $('l-inventar').closest('.inventar').classList.add('ziel-moeglich'); zug.ziele.push($('l-inventar').closest('.inventar'));
  }
  zug.aktiv = true;
}
function zugZiel(x, y) {
  const el = document.elementFromPoint(x, y); if (!el) return null;
  if (zug.art === 'inv') {
    if (el.closest('#l-verkauf')) return $('l-verkauf');
    // Auf den passenden Platz oder irgendwo auf die Figur: das Teil kommt an seinen Platz
    if (zug.platzEl && (el.closest('.platz') === zug.platzEl || (el.closest('.figur-tafel') && !el.closest('.platz')))) return zug.platzEl;
    return null;
  }
  return el.closest('.inventar');
}
function zugBewegen(x, y) {
  const ziel = zugZiel(x, y);
  if (ziel !== zug.ziel) { zug.ziel?.classList.remove('zieh-ueber'); ziel?.classList.add('zieh-ueber'); zug.ziel = ziel; }
  const g = zug.groesse;
  // Über einem Platz rastet das Bild in dessen Fach ein, sonst hängt es mittig am Zeiger
  const fachZiel = ziel?.classList.contains('platz') ? ziel.querySelector('.fach').getBoundingClientRect() : null;
  zug.bild.classList.toggle('rastet', !!fachZiel);
  const px = fachZiel ? fachZiel.left + fachZiel.width / 2 : x, py = fachZiel ? fachZiel.top + fachZiel.height / 2 : y;
  zug.bild.style.transform = `translate(${px - g / 2}px, ${py - g / 2}px)${fachZiel ? ` scale(${(fachZiel.width / g).toFixed(3)})` : ' scale(1.08) rotate(-4deg)'}`;
}
function zugAufraeumen(z0) {
  for (const el of z0.ziele || []) el.classList.remove('ziel-moeglich', 'ziel-nein', 'zieh-ueber');
  z0.quelle.classList.remove('wird-gezogen'); document.body.classList.remove('zieht');
}
async function zugEnde(z0) {
  const von = z0.bild.getBoundingClientRect();
  zugAufraeumen(z0);
  klickSperre = true; setTimeout(() => { klickSperre = false; }, 0);
  if (!z0.ziel) {
    // Daneben: zurück an den Ausgangsplatz
    const r = z0.quelle.querySelector('.fach')?.getBoundingClientRect() || von, g = z0.groesse;
    z0.bild.classList.add('zurueck'); z0.bild.style.transform = `translate(${r.left + r.width / 2 - g / 2}px, ${r.top + r.height / 2 - g / 2}px) scale(${(r.width / g).toFixed(3)})`;
    setTimeout(() => z0.bild.remove(), 200);
    return;
  }
  z0.bild.remove();
  if (z0.art === 'inv' && z0.ziel.id === 'l-verkauf') verkaufenMitFlug(z0.wert, von);
  else if (z0.art === 'inv') anlegenAusInventar(z0.wert, z0.ziel, von);
  else ablegenMitFlug(z0.wert, z0.quelle, von);
}
addEventListener('pointermove', e => {
  if (!zug) return;
  if (!zug.aktiv) { if (Math.hypot(e.clientX - zug.x0, e.clientY - zug.y0) < 6) return; zugBeginnen(); }
  zugBewegen(e.clientX, e.clientY);
});
addEventListener('pointerup', () => { if (!zug) return; const z0 = zug; zug = null; if (z0.aktiv) zugEnde(z0); });
addEventListener('pointercancel', () => { if (!zug) return; const z0 = zug; zug = null; if (z0.aktiv) { zugAufraeumen(z0); z0.bild.remove(); } });
addEventListener('click', e => { if (klickSperre) { klickSperre = false; e.stopPropagation(); e.preventDefault(); } }, true);
// Bilder im Lager nicht vom Browser ziehen lassen (das ergab nur ein kleines Geisterbild)
$('s-lager').addEventListener('dragstart', e => e.preventDefault());

function infoMalen() {
  const zz = z(), m = jetzigerKaempfer(), box = $('l-info');
  if (!m) { box.innerHTML = '<p class="leer">Niemand mehr da. Wirb neue Leute an.</p>'; return; }
  const d = CHARAKTERE[m.id], w = werteVon(m, zz.unter), basis = werteVon({ id: m.id, ausr: {} }, zz.unter);
  const naechste = ERFAHRUNG[m.stufe - 1], vorige = ERFAHRUNG[m.stufe - 2] || 0, auf = zz.aufstiege.find(a => a.uid === m.uid);
  const narben = Object.entries(m.narben).filter(([, v]) => v).map(([k, v]) => `${v} ${({ nah: 'Nahkampf', fern: 'Fernkampf', bew: 'Bewegung', leben: 'Leben', wille: 'Wille' })[k] || k}`);
  const spitz = m.name !== d.name;
  box.innerHTML = `<div><div class="name-zeile"><h3 id="l-name">${esc(m.name)}</h3><button class="textknopf" id="l-umbenennen" title="Spitznamen geben">${spitz ? 'Ändern' : 'Spitzname'}</button></div>${klasseHtml(d.klasse, d.ober)}${spitz ? ` <span class="hinweis">eigentlich ${esc(d.name)}</span>` : ''}</div>
    ${werteHtml(w, basis)}
    <div><div class="erfahrung"><i style="width:${naechste ? Math.min(100, (m.xp - vorige) / (naechste - vorige) * 100) : 100}%"></i></div>
      <p class="hinweis" style="margin-top:4px">Stufe ${m.stufe}, ${m.xp} Erfahrung${naechste ? `, nächste Stufe bei ${naechste}` : ''}. ${m.kaempfe} Kämpfe, ${m.nieder} niedergestreckt.</p></div>
    ${m.verwundet ? '<p class="narben">Verwundet. Kämpft erst wieder, wenn er geheilt ist oder ein Gefecht aussetzt.</p>' : ''}
    ${narben.length ? `<p class="narben">Narben: ${narben.join(', ')}</p>` : ''}
    ${auf ? aufstiegHtml(zz, m, auf) : ''}
    ${klassenHtml(d, m.stufe, m.ausr, false, m.talente || [], m.weg)}
    <p class="lebenstext">${esc(d.text)}</p>
    <div class="knopf-zeile">
      ${m.verwundet ? `<button class="knopf" id="l-heilen">Heilen (${F.HEILEN_KOSTEN} Taler)</button>` : ''}
      ${zz.bande.length > 1 ? '<button class="knopf leise gefahr" id="l-entlassen">Entlassen</button>' : ''}
    </div>`;
  // Werte, die sich geändert haben, kurz aufleuchten lassen
  const alt = werteAlt.get(m.uid);
  if (alt) box.querySelectorAll('.werte dd').forEach((dd, i) => { const k = ['bew', 'nah', 'fern', 'ruest', 'leben', 'wille'][i]; if (alt[k] !== w[k]) dd.classList.add('puls-wert'); });
  werteAlt.set(m.uid, w);
  $('l-umbenennen').onclick = () => {
    const kopf = $('l-name').parentElement;
    kopf.innerHTML = `<form class="name-form" id="l-name-form"><input name="n" maxlength="22" value="${esc(m.name)}" aria-label="Spitzname" autocomplete="off"><button class="knopf klein haupt">Speichern</button><button type="button" class="knopf klein leise" id="l-name-ab">Abbrechen</button></form><p class="fehler" id="l-name-fehler"></p>`;
    const form = $('l-name-form'), feld = form.n;
    feld.focus(); feld.select();
    $('l-name-ab').onclick = () => infoMalen();
    form.onsubmit = e => {
      e.preventDefault();
      const n = feld.value.trim();
      if (n && textPruefen(n) !== 'ok') { $('l-name-fehler').textContent = 'Den Namen nehmen wir lieber nicht.'; return; }
      const r = F.umbenennen(zz, m.uid, n);
      if (!r.ok) { $('l-name-fehler').textContent = r.grund; return; }
      sichern(); bericht(n ? 'Neuer Spitzname' : 'Spitzname entfernt', n ? `${d.name} heißt jetzt ${m.name}.` : `Er heißt wieder ${d.name}.`);
      bandeMalen(); infoMalen();
    };
  };
  box.querySelectorAll('[data-auf]').forEach(b => b.onclick = () => {
    const name = F.aufstiegName(zz, m, auf, b.dataset.auf), weg = auf?.art === 'weg';
    if (!F.aufsteigen(zz, m.uid, b.dataset.auf)) return;
    sichern(); bericht(weg ? 'Weg gewählt' : 'Aufstieg', weg ? `${m.name} geht den Weg ${name}.` : `${m.name}: ${name}`); lagerMalen();
    // Derselbe Moment wie beim Aufstieg, kürzer: Säule in der Vitrine, Glocke
    if (!ruhig()) { klang.aufstieg({ klein: true }); vitrineAufstieg(vitrine, aufstiegFarben(UNTER[zz.unter]?.akzent || OBER[zz.ober]?.farbe)); }
  });
  if ($('l-heilen')) $('l-heilen').onclick = () => { const r = F.heilen(zz, m.uid); if (!r.ok) { toast(r.grund, true); return; } sichern(); bericht('Geheilt', `${m.name} ist wieder einsatzbereit.`); lagerMalen(); };
  if ($('l-entlassen')) $('l-entlassen').onclick = async () => {
    if (!await frage(`${m.name} entlassen? Die Ausrüstung kommt ins Inventar, Geld gibt es keins zurück.`, 'Entlassen', true)) return;
    F.entlassen(zz, m.uid); sel = zz.bande[0]?.uid ?? null; sichern(); bericht('Entlassen', `${m.name} geht in den Nebel.`); lagerMalen();
  };
}

// Inventar: gleiche Teile zusammengefasst
const INV_SPALTEN = 4, INV_LUECKE = 6;
function invPlaetze(box, belegt) {
  const b = box.clientWidth - 4, h = box.clientHeight - 4;
  if (b <= 0 || h <= 0) return Math.max(12, Math.ceil(belegt / INV_SPALTEN) * INV_SPALTEN);
  const zelle = (b - INV_LUECKE * (INV_SPALTEN - 1)) / INV_SPALTEN;
  const reihen = Math.max(3, Math.floor((h + INV_LUECKE) / (zelle + INV_LUECKE)));
  return Math.max(reihen * INV_SPALTEN, Math.ceil(belegt / INV_SPALTEN) * INV_SPALTEN);
}
// Ändert sich die Höhe der Spalte (Fenstergröße, Auswahl darunter), kommen passend Fächer dazu oder weg
let invHoehe = 0;
new ResizeObserver(() => { const box = $('l-inventar'); if (box.offsetParent === null || !ctx?.stand?.feldzug || box.clientHeight === invHoehe) return; invHoehe = box.clientHeight; inventarMalen(); }).observe($('l-inventar'));
function inventarMalen(neuIdx = null) {
  const zz = z(), box = $('l-inventar'), gruppen = new Map();
  zz.truhe.forEach((it, i) => { if (!gruppen.has(it)) gruppen.set(it, []); gruppen.get(it).push(i); });
  $('l-inv-zahl').textContent = zz.truhe.length ? `${zz.truhe.length} ${zz.truhe.length === 1 ? 'Teil' : 'Teile'}` : '';
  const neuId = neuIdx != null ? zz.truhe[neuIdx] : null;
  let html = [...gruppen].map(([it, idx]) => `<button class="fach-knopf" data-inv="${idx[0]}" title="${esc(AUSRUESTUNG[it].name + ': ' + itemText(it))}" style="background:none;border:0;padding:0;cursor:pointer">${fach(it, (invWahl != null && zz.truhe[invWahl] === it ? 'an ' : '') + (it === neuId ? 'neu' : ''))}${idx.length > 1 ? '' : ''}</button>`).join('');
  // Leere Fächer füllen die ganze Spalte: vorher ausrechnen, wie viele Reihen hineinpassen
  const fuellen = Math.max(0, invPlaetze(box, gruppen.size) - gruppen.size);
  html += '<span class="fach leer"></span>'.repeat(fuellen);
  box.innerHTML = html;
  [...gruppen].forEach(([it, idx], n) => { if (idx.length > 1) { const f = box.children[n].querySelector('.fach'); f.insertAdjacentHTML('beforeend', `<span class="anzahl">${idx.length}×</span>`); } });
  box.querySelectorAll('[data-inv]').forEach(b => {
    b.onclick = () => { const i = +b.dataset.inv; invWahl = invWahl != null && zz.truhe[invWahl] === zz.truhe[i] ? null : i; inventarMalen(); puppeMalen(); };
    b.onpointerdown = e => ziehenStart(e, 'inv', +b.dataset.inv, b);
  });
  // Auswahl unter dem Raster
  const wahl = $('l-inv-wahl'), it = invWahl != null ? zz.truhe[invWahl] : null, m = jetzigerKaempfer();
  if (!it) { wahl.hidden = true; }
  else {
    const x = AUSRUESTUNG[it], passt = m && darfTragen(it, zz.ober, zz.unter, CHARAKTERE[m.id].klasse) && F.passtZusammen(m, x.platz, it) && !AUSRUESTUNG[m.ausr[x.platz]]?.fest;
    wahl.hidden = false;
    wahl.innerHTML = `<b>${esc(x.name)}</b><small class="hinweis">${esc(platzName(x.platz))}</small>${itemMarken(it)}
      <div class="knopf-zeile">${m ? `<button class="knopf klein haupt" id="inv-anlegen" ${passt ? '' : 'disabled'}>${passt ? `${esc(m.name)} geben` : 'Passt nicht'}</button>` : ''}<button class="knopf klein leise" id="inv-verkaufen">Verkaufen +${F.verkaufsWert(it).taler}</button></div>`;
    if ($('inv-anlegen')) $('inv-anlegen').onclick = () => anlegenAusInventar(invWahl, document.querySelector(`#l-puppe .platz[data-platz="${x.platz}"]`));
    $('inv-verkaufen').onclick = () => verkaufenMitFlug(invWahl);
  }
}
async function anlegenAusInventar(index, zielEl, vonRect = null) {
  const zz = z(), m = jetzigerKaempfer(), it = zz.truhe[index];
  if (!m || !it) return;
  const quelle = document.querySelector(`#l-inventar [data-inv="${index}"]`) || $('l-inventar');
  const alt = m.ausr[AUSRUESTUNG[it].platz];
  const r = F.anlegen(zz, m.uid, it, index);
  if (!r.ok) { toast(r.grund, true); return; }
  invWahl = null; sichern();
  const von = vonRect || quelle.getBoundingClientRect();
  const geist = document.createElement('div'); Object.assign(geist.style, { position: 'fixed', left: von.left + 'px', top: von.top + 'px', width: von.width + 'px', height: von.height + 'px' }); document.body.appendChild(geist);
  lagerMalen();
  await fliegen(geist, document.querySelector(`#l-puppe .platz[data-platz="${AUSRUESTUNG[it].platz}"] .fach`) || zielEl, teilBild(it));
  geist.remove();
  bericht(`${AUSRUESTUNG[it].name} angelegt`, `${m.name} trägt es jetzt.${alt ? ` ${AUSRUESTUNG[alt].name} liegt im Inventar.` : ''}`);
}
async function ablegenMitFlug(platz, vonEl, vonRect = null) {
  const zz = z(), m = jetzigerKaempfer(), it = m?.ausr[platz];
  if (!it) return;
  const von = vonRect || (vonEl?.querySelector('.fach') || vonEl).getBoundingClientRect();
  if (!F.ablegen(zz, m.uid, platz)) return;
  sichern();
  const geist = document.createElement('div'); Object.assign(geist.style, { position: 'fixed', left: von.left + 'px', top: von.top + 'px', width: von.width + 'px', height: von.height + 'px' }); document.body.appendChild(geist);
  lagerMalen(); inventarMalen(zz.truhe.length - 1);
  await fliegen(geist, document.querySelector(`#l-inventar [data-inv="${zz.truhe.indexOf(it)}"]`) || $('l-inventar'), teilBild(it));
  geist.remove();
  bericht(`${AUSRUESTUNG[it].name} abgelegt`, 'Es liegt jetzt im Inventar.');
}
async function verkaufenMitFlug(index, vonRect = null) {
  const zz = z(), it = zz.truhe[index]; if (!it) return;
  const wert = F.verkaufsWert(it).taler, quelle = document.querySelector(`#l-inventar [data-inv="${index}"]`);
  const von = vonRect || (quelle ? quelle.getBoundingClientRect() : null);
  F.verkaufen(zz, index); invWahl = null; sichern();
  const geist = document.createElement('div'); if (von) { Object.assign(geist.style, { position: 'fixed', left: von.left + 'px', top: von.top + 'px', width: von.width + 'px', height: von.height + 'px' }); document.body.appendChild(geist); }
  lagerMalen();
  if (von) await fliegen(geist, $('k-taler'), teilBild(it));
  geist.remove();
  bericht(`${AUSRUESTUNG[it].name} verkauft`, `Für ${wert} Taler.`);
}

// Händler und Anwerben
$('l-reiter').querySelectorAll('button').forEach(b => b.onclick = () => { reiter = b.dataset.reiter; handelMalen(); });
const FILTER = [['alle', 'Alles', 'alles'], ['nah', 'Nahkampf', 'nah'], ['fern', 'Fernkampf', 'fern'], ['ruestung', 'Rüstung', 'ruest'], ['kopf', 'Kopf', 'hauptmann'], ['zweit', 'Zweite Hand', 'waechter'], ['hilfs', 'Hilfsmittel', 'hilfs']];
const GRUPPE_TEXT = { nah: 'Für den Hieb, wenn der Gegner direkt daneben steht.', fern: 'Zum Schießen auf Abstand. Braucht freie Sicht.', ruestung: 'Fängt Schaden ab. Schwere Rüstung macht langsamer.', kopf: 'Helme schützen, Hüte stärken den Willen.', zweit: 'Für die freie Hand, wenn die Waffe nicht zweihändig ist.', hilfs: 'Einmal pro Kampf, kostet die Aktion.' };
// Was ändert sich für den gewählten Kämpfer, wenn er dieses Teil trägt?
function wareVergleich(m, i) {
  if (!m) return '';
  const alt = m.ausr[i.platz] && AUSRUESTUNG[m.ausr[i.platz]];
  if (m.ausr[i.platz] === i.id) return `<small class="ware-stand traegt">trägt er schon</small>`;
  if (alt?.fest) return `<small class="ware-stand">Platz fest belegt</small>`;
  if (!alt) return `<small class="ware-stand frei">Platz frei</small>`;
  const d = [];
  if (i.platz === 'nah' || i.platz === 'fern') { const v = (i.schaden ?? 2) - (alt.schaden ?? 2); if (v) d.push(`${v > 0 ? '+' : ''}${v} Schaden`); }
  for (const [k, n] of [['ruest', 'Rüstung'], ['wille', 'Wille'], ['bew', 'Bewegung']]) { const v = (i[k] || 0) - (alt[k] || 0); if (v && i.platz !== 'nah' && i.platz !== 'fern') d.push(`${v > 0 ? '+' : ''}${v} ${n}`); }
  const besser = d.length && d.every(x => x.startsWith('+')), schlechter = d.length && d.every(x => x.startsWith('-'));
  return `<small class="ware-stand${besser ? ' besser' : schlechter ? ' schlechter' : ''}">statt ${esc(alt.name)}${d.length ? ': ' + d.join(', ') : ''}</small>`;
}
function wareHtml(i, zz, m) {
  const arm = zz.taler < i.taler;
  return `<button class="ware${arm ? ' gesperrt' : ''}" data-ware="${i.id}" title="${esc(i.name)}: ${esc(itemText(i.id))}">${fach(i.id)}
    <span class="ware-kopf"><b>${esc(i.name)}</b>${wareVergleich(m, i)}</span><span class="preis">${taler(i.taler)}</span>
    ${itemMarken(i.id)}${arm ? '<span class="grund">Zu wenig Taler</span>' : ''}</button>`;
}
function handelMalen() {
  const zz = z(), m = jetzigerKaempfer(), box = $('l-handel'), fl = $('l-filter');
  $('l-reiter').querySelectorAll('button').forEach(b => b.classList.toggle('aktiv', b.dataset.reiter === reiter));
  if (reiter === 'laden') {
    fl.hidden = false;
    const alle = F.ladenListe(zz), anz = k => k === 'alle' ? alle.length : alle.filter(i => i.platz === k).length;
    fl.innerHTML = FILTER.filter(([k]) => anz(k)).map(([k, t, ic]) => `<button data-f="${k}" class="${filter === k ? 'an' : ''}" title="${esc(t)}: ${anz(k)} Teile">${icon(ic)}<small>${esc(t)}</small></button>`).join('');
    fl.querySelectorAll('button').forEach(b => b.onclick = () => { filter = b.dataset.f; handelMalen(); box.scrollTop = 0; });
    // Nach Platz gruppiert, in jeder Gruppe vom günstigsten zum teuersten
    const plaetze = filter === 'alle' ? ['nah', 'fern', 'ruestung', 'kopf', 'zweit', 'hilfs'] : [filter];
    box.innerHTML = plaetze.map(p => {
      const teile = alle.filter(i => i.platz === p).sort((a, b) => a.taler - b.taler || a.name.localeCompare(b.name));
      if (!teile.length) return '';
      const [, t, ic] = FILTER.find(([k]) => k === p);
      return `<div class="ware-gruppe"><h4>${icon(ic)}${esc(t)}<span>${esc(GRUPPE_TEXT[p])}</span></h4>${teile.map(i => wareHtml(i, zz, m)).join('')}</div>`;
    }).join('') || '<p class="leer">Hier gibt es dafür nichts.</p>';
    box.querySelectorAll('[data-ware]').forEach(b => {
      b.onclick = () => { anprobeEnde(true); if (!b.classList.contains('gesperrt')) kaufDialog(b.dataset.ware, b); };
      // Anprobe: mit der Maus über einer Ware trägt der Kämpfer sie schon
      b.onmouseenter = b.onfocus = () => anprobe(b.dataset.ware);
      b.onmouseleave = b.onblur = () => anprobeEnde();
    });
  } else {
    fl.hidden = true;
    // Wer ist schon da? Je Klasse die Zahl in der Bande (höchstens 2 derselben, 1 Anführer)
    const anzahl = kl => zz.bande.filter(x => CHARAKTERE[x.id].klasse === kl).length;
    const da = KLASSEN_REIHE.filter(kl => listeVon(zz.unter).some(id => CHARAKTERE[id].klasse === kl));
    const leiste = `<div class="rollen-leiste">${da.map(kl => `<span class="${anzahl(kl) ? 'da' : 'fehlt'}" title="${esc(klassenName(kl, zz.ober))}: ${esc(klassenDaten(kl, zz.ober).aufgabe)}">${icon(klassenIcon(kl, zz.ober))}<b>${anzahl(kl) || '–'}</b><small>${esc(klassenName(kl, zz.ober))}</small></span>`).join('')}</div>
      <p class="handel-hinweis">Deine Bande: ${zz.bande.length} von ${MAX_BANDE}, höchstens ${F.KLASSE_MAX} derselben Klasse und ein Anführer. Wer neu dazukommt, bringt keine Ausrüstung mit. Im Fenster danach kannst du ihn gleich ausstatten.</p>`;
    box.innerHTML = leiste + listeVon(zz.unter).map(id => {
      const d = CHARAKTERE[id], k = kostenVon(id, zz.unter);
      let grund = '';
      if (zz.bande.length >= MAX_BANDE) grund = 'Bande voll';
      else if (F.werbeGrenze(zz, id)) grund = d.klasse === 'anfuehrer' ? 'Schon ein Anführer da' : `Schon ${F.KLASSE_MAX} ${klassenName(d.klasse, d.ober)}`;
      else if (zz.blut < k.blut) grund = `Braucht ${k.blut} Blutsteine`;
      else if (zz.taler < k.taler) grund = 'Zu wenig Taler';
      const schon = anzahl(d.klasse), marke = schon ? `<span class="rolle-marke">schon ${schon}× in der Bande</span>` : `<span class="rolle-marke neu">fehlt noch</span>`;
      return `<button class="ware rekrut${grund ? ' gesperrt' : ''}" data-werben="${id}" style="--farbe:${OBER[d.ober].farbe}"><canvas data-id="${id}" width="96" height="96"></canvas>
        <span class="ware-kopf"><b>${esc(d.name)}</b><span class="rekrut-rolle">${icon(klassenIcon(d.klasse, d.ober))}${esc(klassenName(d.klasse, d.ober))}${marke}</span></span><span class="preis">${preis(k)}</span>
        <span class="rekrut-werte">${werteHtml(werteVon({ id, ausr: d.start }, zz.unter))}</span>
        <span class="rekrut-faehig" title="${esc(klassenDaten(d.klasse, d.ober).kern.text)}">${icon(QUELLE[d.ober].icon)}<b>${kraftVon(d, 1, {})} Kraft</b> · ${faehigkeitenVon(d).filter(x => x.stufe <= 1).map(x => esc(x.name)).join(', ')}</span>
        ${grund ? `<span class="grund">${esc(grund)}</span>` : ''}</button>`;
    }).join('');
    box.querySelectorAll('canvas').forEach(c => portraet(c, c.dataset.id, CHARAKTERE[c.dataset.id].start, zz.unter, 'a', true));
    box.querySelectorAll('[data-werben]').forEach(b => b.onclick = () => { if (!b.classList.contains('gesperrt')) werbeDialog(b.dataset.werben, b); });
  }
}
// ---------- Anprobe ----------
let anprobeTimer = 0, anprobeId = null;
function anprobeWerte(m, id) {
  const i = AUSRUESTUNG[id], ausr = { ...m.ausr, [i.platz]: id };
  if (!F.passtZusammen(m, i.platz, id)) delete ausr.zweit;
  return ausr;
}
function anprobe(id) {
  clearTimeout(anprobeTimer);
  anprobeTimer = setTimeout(() => {
    const zz = z(), m = jetzigerKaempfer(), i = AUSRUESTUNG[id], tafel = $('l-anprobe');
    if (!m || !i || AUSRUESTUNG[m.ausr[i.platz]]?.fest || m.ausr[i.platz] === id) return;
    anprobeId = id;
    const ausr = anprobeWerte(m, id), vorher = werteVon(m, zz.unter), nachher = werteVon({ ...m, ausr }, zz.unter);
    const namen = { ruest: 'Rüstung', wille: 'Wille', bew: 'Bewegung', nah: 'Nahkampf', fern: 'Fernkampf' };
    const diff = Object.keys(namen).filter(k => nachher[k] !== vorher[k]).map(k => { const v = nachher[k] - vorher[k]; return `<span class="${v > 0 ? 'besser' : 'schlechter'}">${v > 0 ? '+' : ''}${v} ${namen[k]}</span>`; });
    const alt = AUSRUESTUNG[m.ausr[i.platz]];
    if ((i.platz === 'nah' || i.platz === 'fern')) { const v = (i.schaden || 0) - (alt?.schaden || 0); if (v) diff.push(`<span class="${v > 0 ? 'besser' : 'schlechter'}">${v > 0 ? '+' : ''}${v} Schaden</span>`); }
    tafel.innerHTML = `<b>Anprobe: ${esc(i.name)}</b>${alt ? `<small>statt ${esc(alt.name)}</small>` : ''}${diff.length ? `<span class="anprobe-diff">${diff.join('')}</span>` : ''}`;
    tafel.hidden = false;
    vitrine.zeige(m.id, ausr, zz.unter);
  }, 160);
}
function anprobeEnde(sofort = false) {
  clearTimeout(anprobeTimer);
  const zuruecksetzen = () => {
    if (!anprobeId) return;
    anprobeId = null; $('l-anprobe').hidden = true;
    const m = jetzigerKaempfer(); if (m) vitrine.zeige(m.id, m.ausr, z().unter);
  };
  if (sofort) zuruecksetzen(); else anprobeTimer = setTimeout(zuruecksetzen, 220);
}
// Kaufen: anlegen oder ins Inventar
function kaufDialog(id, quelle) {
  const zz = z(), m = jetzigerKaempfer(), i = AUSRUESTUNG[id], d = $('d-kauf');
  const alt = m && m.ausr[i.platz] ? AUSRUESTUNG[m.ausr[i.platz]] : null;
  const passt = m && F.passtZusammen(m, i.platz, id) && !alt?.fest && m.ausr[i.platz] !== id;
  let vergleich = '';
  if (m) {
    const vorher = werteVon(m, zz.unter), nachher = werteVon({ ...m, ausr: { ...m.ausr, [i.platz]: id } }, zz.unter);
    const diff = ['ruest', 'wille', 'bew'].filter(k => nachher[k] !== vorher[k]).map(k => { const v = nachher[k] - vorher[k]; return `<span class="${v > 0 ? 'besser' : 'schlechter'}">${v > 0 ? '+' : ''}${v} ${({ ruest: 'Rüstung', wille: 'Wille', bew: 'Bewegung' })[k]}</span>`; });
    if ((i.platz === 'nah' || i.platz === 'fern') && alt) { const v = (i.schaden || 2) - (alt.schaden || 2); if (v) diff.push(`<span class="${v > 0 ? 'besser' : 'schlechter'}">${v > 0 ? '+' : ''}${v} Schaden</span>`); }
    vergleich = `<div class="kauf-vergleich"><span>${esc(m.name)} trägt an dieser Stelle: <b>${alt ? esc(alt.name) : 'nichts'}</b></span>${diff.length ? `<span>Mit dem neuen Teil: ${diff.join(', ')}</span>` : ''}${alt?.fest ? '<span class="schlechter">Dieser Platz ist fest belegt.</span>' : ''}${m && !F.passtZusammen(m, i.platz, id) ? '<span class="schlechter">Mit einer Zweihandwaffe bleibt keine Hand frei.</span>' : ''}</div>`;
  }
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button>
    <div class="kauf-kopf gross">${fach(id)}<div><h2>${esc(i.name)}</h2><span class="hinweis">${esc(platzName(i.platz))}</span><div style="margin-top:4px">${preis(i)}</div></div></div>
    <div style="margin-top:12px">${itemMarken(id)}</div>${vergleich}
    <div class="wahl-knoepfe">
      ${m ? `<button class="knopf haupt" id="kauf-anlegen" ${passt ? '' : 'disabled'}>Kaufen und ${esc(m.name)} geben</button>` : ''}
      <button class="knopf" id="kauf-inventar">Kaufen, ins Inventar</button>
      <button class="knopf leise" data-schliessen>Abbrechen</button>
    </div>`;
  const quellRect = quelle.querySelector('.fach')?.getBoundingClientRect();
  const geist = () => { const g = document.createElement('div'); if (quellRect) Object.assign(g.style, { position: 'fixed', left: quellRect.left + 'px', top: quellRect.top + 'px', width: quellRect.width + 'px', height: quellRect.height + 'px' }); document.body.appendChild(g); return g; };
  if ($('kauf-anlegen')) $('kauf-anlegen').onclick = async () => {
    const r = F.anlegen(zz, m.uid, id);
    if (!r.ok) { toast(r.grund, true); return; }
    d.close(); sichern();
    const g = geist(); lagerMalen();
    await fliegen(g, document.querySelector(`#l-puppe .platz[data-platz="${i.platz}"] .fach`), teilBild(id)); g.remove();
    bericht(`${i.name} gekauft und angelegt`, `${m.name} trägt es jetzt.${alt ? ` ${alt.name} liegt im Inventar.` : ''} ${i.taler} Taler bezahlt.`);
  };
  $('kauf-inventar').onclick = async () => {
    const r = F.kaufen(zz, id);
    if (!r.ok) { toast(r.grund, true); return; }
    d.close(); sichern();
    const g = geist(); lagerMalen(); inventarMalen(zz.truhe.length - 1);
    await fliegen(g, document.querySelector(`#l-inventar [data-inv="${zz.truhe.indexOf(id)}"] .fach`) || $('l-inventar'), teilBild(id)); g.remove();
    bericht(`${i.name} gekauft`, `Liegt im Inventar. ${i.taler} Taler bezahlt.`);
  };
  dialogAuf(d);
}
// Auftritt: wer neu angeworben ist, tritt kurz groß aus dem Nebel, mit Name, Rolle und Fähigkeit
function auftritt(m, unter) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const d = CHARAKTERE[m.id], el = document.createElement('div');
  el.className = 'auftritt'; el.style.setProperty('--farbe', OBER[d.ober].farbe);
  el.innerHTML = `<div class="auftritt-buehne"><span class="auftritt-licht"></span><canvas width="320" height="400"></canvas></div>
    <div class="auftritt-text"><span class="auftritt-auge">Neu in der Bande</span><h2>${esc(m.name)}</h2><span class="auftritt-linie"></span>${klasseHtml(d.klasse, d.ober)}
    <p><b>${esc(titel(d.faehigkeit.name))}</b> ${esc(d.faehigkeit.text)}</p><span class="hinweis">Klicken zum Weitermachen</span></div>`;
  document.body.append(el);
  portraet(el.querySelector('canvas'), m.id, m.ausr, unter, 'a', false);
  return new Promise(res => {
    let zu = false;
    const weg = () => { if (zu) return; zu = true; el.classList.add('geht'); setTimeout(() => { el.remove(); res(); }, 420); };
    el.addEventListener('pointerdown', weg); setTimeout(weg, 3600);
    addEventListener('keydown', weg, { once: true });
  });
}
// Anwerben mit Ausstattung: die neue Figur steht im Bild, Ausrüstung je Platz wählen und anprobieren, alles zusammen bezahlen
let werbeVitrine = null;
function werbeDialog(id, quelle) {
  const zz = z(), d = $('d-werben'), c = CHARAKTERE[id], k = kostenVon(id, zz.unter);
  const fest = Object.fromEntries(Object.entries(c.start || {}).filter(([, it]) => AUSRUESTUNG[it]?.fest));
  const emp = Object.fromEntries(Object.entries(c.empfohlen || {}).filter(([, it]) => darfTragen(it, zz.ober, zz.unter, c.klasse) && !AUSRUESTUNG[it]?.fest));
  const angebot = F.ladenListe(zz).concat(F.ladenListe(zz, true));
  const reihen = ['nah', 'fern', 'zweit', 'ruestung', 'kopf', 'hilfs'];
  let wahl = {};
  const ausrVon = w => ({ ...w, ...fest });
  const summe = () => Object.values(wahl).reduce((s2, it) => ({ taler: s2.taler + AUSRUESTUNG[it].taler, blut: s2.blut + (AUSRUESTUNG[it].blut || 0) }), { taler: 0, blut: 0 });
  const zeigen = w => werbeVitrine?.zeige(id, ausrVon(w), zz.unter);
  const malen = () => {
    const rollen = d.querySelector('.wb-reihen')?.scrollTop || 0;
    const s2 = summe(), gesT = k.taler + s2.taler, gesB = (k.blut || 0) + s2.blut, reicht = zz.taler >= gesT && zz.blut >= gesB;
    const zeile = platz => {
      if (fest[platz]) return `<div class="wb-reihe"><span class="wb-platz">${esc(platzName(platz))}</span><div class="wb-teile"><span class="wb-teil fest" title="Gehört fest dazu">${fach(fest[platz])}<small>${esc(AUSRUESTUNG[fest[platz]].name)}</small></span></div></div>`;
      const teile = angebot.filter(i => i.platz === platz);
      if (!teile.length) return '';
      return `<div class="wb-reihe"><span class="wb-platz">${esc(platzName(platz))}</span><div class="wb-teile">
        <button class="wb-teil${!wahl[platz] ? ' an' : ''}" data-p="${platz}" data-i="">${fach(null)}<small>nichts</small></button>
        ${teile.map(i => `<button class="wb-teil${wahl[platz] === i.id ? ' an' : ''}" data-p="${platz}" data-i="${i.id}" title="${esc(i.name)}: ${esc(itemText(i.id))}">${fach(i.id)}<small>${esc(i.name)}</small><em>${i.blut ? blut(i.blut) : taler(i.taler)}</em></button>`).join('')}
      </div></div>`;
    };
    d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button>
      <div class="wb-raster">
        <div class="wb-bild"><span id="wb-vitrine"></span><span class="hinweis rb-dreh">Zum Drehen ziehen</span></div>
        <div class="wb-rechts">
          <div class="wb-kopf"><h2>${esc(c.name)}</h2>${klasseHtml(c.klasse, c.ober)}
          ${werteHtml(werteVon({ id, ausr: ausrVon(wahl) }, zz.unter), werteVon({ id, ausr: fest }, zz.unter))}
          ${klassenHtml(c, 1, ausrVon(wahl))}
          <p class="lebenstext">${esc(c.text)}</p>
          <p class="hinweis wb-anleitung">Wähle unten Ausrüstung, oder wirb ihn ohne an und rüste später beim Händler aus. Fahr über ein Teil, dann trägt er es zur Probe.</p></div>
          <div class="wb-reihen">${reihen.map(zeile).join('')}</div>
          <div class="wb-fuss">
          <div class="wb-summe">
            <div><span>Anwerben</span><b>${preis(k)}</b></div>
            <div><span>Ausrüstung</span><b>${s2.taler || s2.blut ? preis(s2) : '–'}</b></div>
            <div class="wb-ges"><span>Zusammen</span><b>${preis({ taler: gesT, blut: gesB })}</b></div>
            <div><span>Du hast</span><b>${preis({ taler: zz.taler, blut: zz.blut })}</b></div>
          </div>
          <div class="wahl-knoepfe">
            <button class="knopf haupt" id="wb-los" ${reicht ? '' : 'disabled'}>${Object.keys(wahl).length ? 'Anwerben und ausrüsten' : 'Anwerben'}</button>
            <button class="knopf leise" data-schliessen>Abbrechen</button>
          </div>
          ${reicht ? '' : '<p class="fehler">Dafür reicht das Geld nicht. Lass ein Teil weg.</p>'}
          </div>
        </div>
      </div>`;
    d.querySelector('.wb-reihen').scrollTop = rollen;
    if (!werbeVitrine) { const cv = document.createElement('canvas'); cv.setAttribute('aria-label', 'Der neue Kämpfer'); werbeVitrine = new Vitrine(cv); werbeVitrine.start(); }
    $('wb-vitrine').replaceWith(werbeVitrine.c);
    zeigen(wahl);
    d.querySelectorAll('.wb-teil[data-p]').forEach(b => {
      const vorschau = () => { const w = { ...wahl }; if (b.dataset.i) w[b.dataset.p] = b.dataset.i; else delete w[b.dataset.p]; zeigen(w); };
      b.onmouseenter = b.onfocus = vorschau;
      b.onmouseleave = b.onblur = () => zeigen(wahl);
      b.onclick = () => {
        if (b.dataset.i) wahl[b.dataset.p] = b.dataset.i; else delete wahl[b.dataset.p];
        // Zweihänder lassen keine zweite Hand frei
        const zweihand = [wahl.nah, wahl.fern].some(x => AUSRUESTUNG[x]?.zweihand);
        if (zweihand && b.dataset.p !== 'zweit' && AUSRUESTUNG[wahl.zweit]?.hand) delete wahl.zweit;
        if (b.dataset.p === 'zweit' && zweihand && AUSRUESTUNG[b.dataset.i]?.hand) { delete wahl.nah; if (AUSRUESTUNG[wahl.fern]?.zweihand) delete wahl.fern; }
        malen();
      };
    });
    $('wb-los').onclick = async () => {
      const r = F.anwerben(zz, id);
      if (!r.ok) { toast(r.grund, true); return; }
      const gekauft = [];
      for (const it of Object.values(wahl)) if (F.anlegen(zz, r.m.uid, it).ok) gekauft.push(AUSRUESTUNG[it].name);
      d.close(); sel = r.m.uid; sichern();
      bandeMalen(r.m.uid); puppeMalen(); infoMalen(); inventarMalen(); handelMalen(); kasseMalen();
      await auftritt(r.m, zz.unter);
      bericht(`${r.m.name} ist dabei`, gekauft.length ? `Ausgerüstet mit ${gekauft.join(', ')}.` : 'Noch ohne Ausrüstung. Beim Waffenhändler gibt es alles.');
    };
  };
  malen();
  dialogAuf(d);
}
// Aufstieg wählen: auf Stufe 2 einen Weg, auf 4 und 6 das nächste Talent oder +1 auf einen Wert
function aufstiegHtml(zz, m, auf) {
  const d = CHARAKTERE[m.id];
  if (auf.art === 'weg') {
    const karte = w => `<button class="weg-karte" data-auf="${w.id}"><b>${esc(w.name)}</b><ol>${w.talente.map((t, i) => `<li class="${i === 0 ? 'jetzt' : ''}"><small>${i === 0 ? 'sofort' : `Stufe ${i === 1 ? 4 : 6}`}</small>${esc(t)}</li>`).join('')}</ol></button>`;
    return `<div class="regel aufstieg-wahl"><b>Stufe 2: wähle einen Weg</b><p>Der Weg bringt sofort sein erstes Talent. Auf Stufe 4 und 6 kannst du die nächsten nehmen oder einen Wert verbessern. Die Wahl gilt für immer.</p><div class="weg-wahl">${wegeVon(d).map(karte).join('')}</div></div>`;
  }
  const titelText = auf.art === 'talent' ? `Stufe ${auf.stufe}: nächstes Talent oder +1 auf einen Wert` : 'Aufstieg: wähle eine Verbesserung';
  return `<div class="regel aufstieg-wahl"><b>${titelText}</b><div class="knopf-zeile" style="margin-top:8px">${auf.optionen.map(o => `<button class="knopf klein${o === 'talent' ? ' haupt talent-knopf' : ''}" data-auf="${o}">${esc(F.aufstiegName(zz, m, auf, o))}</button>`).join('')}</div></div>`;
}
// Klasse, Kraft, Kernmechanik und Fähigkeiten eines Kämpfers. stufe zeigt, was schon offen ist, ausr prüft die Rüstung.
// talente und weg: was die Figur schon gelernt hat (ohne Weg zeigt die Karte beide zur Auswahl ab Stufe 2).
function klassenHtml(d, stufe = 1, ausr = {}, kurz = false, talente = [], weg = null) {
  const kd = klassenDaten(d.klasse, d.ober), q = QUELLE[d.ober], kraft = kraftVon(d, stufe, ausr || {}, talente), schwer = zuSchwer(d, ausr || {});
  const liste = [...grundtechnikVon(d, talente), ...faehigkeitenVon(d, talente)];
  const wege = wegeVon(d).filter(w => !weg || w.id === weg);
  const wegHtml = !wege.length ? '' : kurz
    ? `<p class="kk-wege"><small>Wege ab Stufe 2:</small> ${wege.map(w => esc(w.name)).join(' oder ')}</p>`
    : `<div class="kk-wege">${wege.map(w => `<div class="kk-weg${weg ? ' gewaehlt' : ''}"><b>${weg ? 'Weg: ' : ''}${esc(w.name)}</b><ol>${w.talente.map((t, i) => { const hat = talente.includes(talentId(w.id, i)); return `<li class="${hat ? 'hat' : 'zu'}"><small>${hat ? 'gelernt' : i === 0 ? 'Stufe 2' : `Stufe ${i === 1 ? 4 : 6}`}</small>${esc(t)}</li>`; }).join('')}</ol></div>`).join(weg ? '' : '<span class="kk-oder">oder</span>')}</div>`;
  const zeile = x => `<li class="${x.stufe > stufe ? 'zu' : ''}${x.signatur ? ' sig' : ''}"><b>${esc(x.name)}</b><small>${esc(kostenText(x))}${x.signatur ? ' · eigene' : x.grund ? ' · Grundtechnik' : ''}${x.stufe > stufe ? ` · ab Stufe ${x.stufe}` : ''}</small>${kurz ? '' : `<span>${esc(x.text)}</span>`}</li>`;
  return `<div class="klassen-karte">
    <div class="kk-kopf"><span class="kk-kraft" title="${esc(`${q.kraft}: ${q.name}. ${q.regel}`)}">${icon(q.icon)}<b>${kraft}</b> Kraft je Gefecht</span><span class="kk-ruest${schwer ? ' warn' : ''}" title="Schwerere Rüstung kostet 1 Kraft">${esc(ruestErlaubt(d.klasse, d.ober))}${schwer ? ', Rüstung zu schwer: −1 Kraft' : ''}</span></div>
    <p class="kk-kern"><b>${esc(kd.kern.name)}.</b> ${esc(kd.kern.text)}</p>
    <ul class="kk-faeh">${liste.map(zeile).join('')}</ul>${wegHtml}</div>`;
}

$('l-weiter').onclick = () => {
  const zz = z();
  if (zz.phase === 'vorbereiten') { vorbereiten(); return; }
  if (zz.aufstiege.length) toast('Es wartet noch ein Aufstieg. Du kannst ihn auch später wählen.');
  karteZeigen();
};
$('l-menue').onclick = () => ctx.pause();

// ---------- Feldzugkarte ----------
let kartenWahl = null;
export function karteZeigen() {
  const zz = z();
  ctx.zeige('karte');
  $('k-titel').textContent = `Akt ${zz.akt}: ${F.AKT_NAME[zz.akt]}`;
  $('k-unter').textContent = 'Wähle den nächsten Ort. Am Ende jedes Akts wartet ein Endgegner.';
  $('k-kasse').innerHTML = kasse(zz);
  kartenWahl = F.erreichbar(zz)[0]?.id || null;
  karteMalen();
}
$('k-lager').onclick = () => lagerZeigen();
const knotenPos = kn => {
  let h = 0; for (const ch of kn.id + z().akt) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const jx = ((h % 100) / 100 - 0.5) * 4, jy = (((h >> 8) % 100) / 100 - 0.5) * 8;
  return [9 + kn.schritt * (82 / (F.SCHRITTE - 1)) + jx, kn.art === 'boss' ? 50 : 22 + kn.bahn * 28 + jy];
};
function verbunden(a, b, alle) {
  if (b.schritt !== a.schritt + 1) return false;
  const naechste = alle.filter(x => x.schritt === b.schritt);
  if (naechste.length === 1) return true;
  const nah = naechste.filter(x => Math.abs(x.bahn - a.bahn) <= 1);
  return nah.length ? nah.includes(b) : true;
}
function karteMalen() {
  const zz = z(), k = zz.karte.knoten, offen = new Set(F.erreichbar(zz).map(x => x.id)), box = $('feldzug-karte');
  const linien = [];
  for (const a of k) for (const b of k) if (verbunden(a, b, k)) {
    const [x1, y1] = knotenPos(a), [x2, y2] = knotenPos(b), gegangen = a.fertig && (b.fertig || b.id === zz.pos);
    linien.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${gegangen ? '#e8dcc0' : 'rgba(232,220,192,.45)'}" stroke-width="${gegangen ? 0.5 : 0.3}" stroke-dasharray="${gegangen ? '' : '1 1'}" vector-effect="non-scaling-stroke" style="stroke-width:${gegangen ? 3 : 2}px"/>`);
  }
  box.innerHTML = `<svg class="wege" viewBox="0 0 100 100" preserveAspectRatio="none">${linien.join('')}</svg>` + k.map(kn => {
    const [x, y] = knotenPos(kn), cls = [kn.art === 'boss' ? 'boss' : '', kn.fertig ? 'fertig' : '', kn.id === zz.pos ? 'hier' : '', offen.has(kn.id) ? 'offen' : 'zu', kn.id === kartenWahl ? 'an' : ''].join(' ');
    return `<button class="knoten ${cls}" data-id="${kn.id}" data-art="${kn.art}" style="left:${x}%;top:${y}%" title="${esc(F.KNOTEN[kn.art].name)}" aria-label="${esc(F.KNOTEN[kn.art].name)}">${icon(kn.art)}</button>`;
  }).join('');
  box.querySelectorAll('.knoten').forEach(b => {
    b.onclick = () => { kartenWahl = b.dataset.id; karteMalen(); };
    b.ondblclick = () => { if (offen.has(b.dataset.id)) ziehen(b.dataset.id); };
  });
  const kn = k.find(x => x.id === kartenWahl), info = $('knoten-info');
  if (!zz.auftraege) zz.auftraege = F.auftraegeNeu(zz);
  const auftraege = `<h3 style="margin-top:22px">Aufträge im ${zz.akt}. Akt</h3><p class="hinweis" style="margin-bottom:8px">Erfüllte Aufträge bringen Blutsteine und Ruf. Mit dem nächsten Akt kommen neue.</p>${auftraegeHtml(zz)}`;
  if (!kn) { info.innerHTML = '<p class="leer">Tipp auf einen Ort der Karte.</p>' + auftraege; return; }
  const geht = offen.has(kn.id);
  info.innerHTML = `<h3>${esc(F.KNOTEN[kn.art].name)}</h3><p>${esc(F.KNOTEN[kn.art].text)}</p>
    ${kn.fertig ? '<p class="hinweis">Hier wart ihr schon.</p>' : geht ? '' : '<p class="hinweis">Von hier aus nicht erreichbar.</p>'}
    ${geht ? `<button class="knopf haupt breit" id="k-ziehen">${kn.id === zz.pos ? 'Dorthin zurück' : 'Dorthin ziehen'}</button>` : ''}
    ${['gefecht', 'feldzeichen', 'bergung', 'elite', 'boss'].includes(kn.art) && geht ? `<p class="hinweis">Vor dem Kampf wählst du, wer mitkommt. Verwundete bleiben im Lager.</p>` : ''}${auftraege}`;
  if ($('k-ziehen')) $('k-ziehen').onclick = () => ziehen(kn.id);
}
function ziehen(id) {
  const zz = z();
  let kn;
  if (zz.pos === id && zz.knoten) {
    // Schon dort (z. B. Endgegner verloren oder Vorbereitung abgebrochen): denselben Gegner behalten
    kn = zz.karte.knoten.find(x => x.id === id);
    if (['gefecht', 'feldzeichen', 'bergung', 'elite', 'boss'].includes(zz.knoten.art)) zz.phase = 'vorbereiten';
  } else kn = F.knotenWaehlen(zz, id);
  if (!kn) return;
  sichern(true);
  if (zz.phase === 'vorbereiten') { lagerZeigen(); vorbereiten(); }
  else lagerZeigen();
}

// ---------- Händler, Lazarett, Ereignis ----------
function knotenDialog() {
  const zz = z(), d = $('d-knoten');
  d.oncancel = e => e.preventDefault();
  if (zz.phase === 'haendler') {
    const malen = () => {
      d.innerHTML = `<h2>Der Händler</h2><p class="erzaehlung">Ein Planwagen ohne Pferd, davor ein Mann ohne Schatten. Er nimmt nur Blutsteine und fragt nie, woher sie kommen.</p>
        <p style="margin-top:10px">Du hast ${kasse(zz)}</p>
        <div class="handel-inhalt" style="padding:10px 0">${zz.knoten.angebot.map(it => {
          const i = AUSRUESTUNG[it], geht = zz.blut >= i.blut && zz.taler >= i.taler;
          return `<div class="posten${geht ? '' : ' gesperrt'}"><span><b>${esc(i.name)}</b> ${preis(i)}</span><button class="knopf klein" data-kauf="${it}" ${geht ? '' : 'disabled'}>Kaufen</button><p>${esc(itemText(it))}</p></div>`;
        }).join('') || '<p class="leer">Ausverkauft.</p>'}</div>
        <p class="hinweis">Gekauftes kommt in die Truhe.</p>
        <div class="knopf-reihe"><button class="knopf haupt" id="h-weiter">Weiterziehen</button></div>`;
      d.querySelectorAll('[data-kauf]').forEach(b => b.onclick = () => { const r = F.haendlerKaufen(zz, b.dataset.kauf); if (!r.ok) toast(r.grund, true); sichern(); malen(); lagerMalen(); });
      $('h-weiter').onclick = () => { F.knotenFertig(zz); sichern(true); d.close(); lagerMalen(); };
    };
    malen();
  } else if (zz.phase === 'lazarett') {
    const vernarbt = zz.bande.filter(m => Object.values(m.narben).some(v => v));
    d.innerHTML = `<h2>Das Feldlazarett</h2><p class="erzaehlung">Ein Zelt mit rotem Kreuz, darin ein Feldscher, der nach Schnaps riecht und sehr ruhige Hände hat.</p>
      <p style="margin-top:10px">Alle Verwundeten werden geheilt.${vernarbt.length ? ' Außerdem kann er bei einem Kämpfer eine Narbe richten:' : ''}</p>
      ${vernarbt.length ? `<div class="wahl-knoepfe">${vernarbt.map(m => `<button class="knopf" data-narbe="${m.uid}">${esc(m.name)}: Narbe richten</button>`).join('')}</div>` : ''}
      <div class="knopf-reihe"><button class="knopf haupt" id="lz-weiter">${vernarbt.length ? 'Nur heilen und weiter' : 'Heilen und weiter'}</button></div>`;
    const fertig = uid => { F.lazarettNutzen(zz, uid); sichern(true); d.close(); toast('Alle Verwundungen sind geheilt.'); lagerMalen(); };
    d.querySelectorAll('[data-narbe]').forEach(b => b.onclick = () => fertig(+b.dataset.narbe));
    $('lz-weiter').onclick = () => fertig(null);
  } else if (zz.phase === 'ereignis') {
    const e = F.EREIGNISSE.find(x => x.id === zz.knoten.id);
    d.innerHTML = `<h2>${esc(e.titel)}</h2><p class="erzaehlung">${esc(e.text)}</p>
      <div class="wahl-knoepfe">${e.wahl.map((w, i) => `<button class="knopf" data-wahl="${i}">${esc(w.text)}</button>`).join('')}</div>`;
    d.querySelectorAll('[data-wahl]').forEach(b => b.onclick = () => {
      const r = F.ereignisWaehlen(zz, +b.dataset.wahl);
      if (!r) return;
      if (r.fehler) { toast(r.fehler, true); return; }
      sichern(true);
      d.innerHTML = `<h2>${esc(e.titel)}</h2><p>${esc(r.text)}</p><div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Weiter</button></div>`;
      dialogAuf(d); d.onclose = () => { d.onclose = null; lagerMalen(); };
    });
  }
  dialogAuf(d);
}

// ---------- Vor dem Gefecht ----------
let dabei = new Set();
export function vorbereiten(auswahl = null) {
  const zz = z(), d = $('d-vorbereiten'), kn = zz.knoten, geg = kn.gegner;
  const faehig = zz.bande.filter(m => !m.verwundet);
  const vorher = Array.isArray(auswahl) ? auswahl.filter(uid => faehig.some(m => m.uid === uid)).slice(0, MAX_IM_KAMPF) : null;
  dabei = new Set(vorher?.length ? vorher : faehig.slice(0, MAX_IM_KAMPF).map(m => m.uid));
  const mission = kn.art === 'feldzeichen'
    ? 'Feldzeichen: Auf dem Feld stehen drei Feldzeichen. Wer am Ende einer Runde mehr Leute an einem hat (darauf oder direkt daneben), nimmt es, und es bleibt seins, bis der Gegner es zurückholt. Jedes gehaltene Feldzeichen bringt am Rundenende einen Punkt. Nach 6 Runden gewinnt, wer mehr Punkte hat. Wer den Gegner vorher ganz auslöscht, gewinnt sofort.'
    : kn.art !== 'bergung'
    ? 'Frontlinie: Das Feld hat drei Abschnitte, links, Mitte und rechts, und in jedem verläuft eine Front. Wer am Ende einer Runde in einem Abschnitt mehr Leute an der Front hat, schiebt sie eine Reihe vor. Wer in einem Abschnitt bis in die gegnerische Aufstellung kommt, bricht durch und gewinnt sofort. Sonst gewinnt nach 6 Runden, wer mehr Gebiet hält. Wer den Gegner ganz auslöscht, gewinnt ebenfalls sofort.'
    : kn.art === 'bergung'
    ? `Bergung: Im Schlamm liegen Nachschubkisten. Wer darüberläuft, hebt sie auf. Wer am Ende die meisten trägt, gewinnt, auch wenn noch Gegner stehen. Jede geborgene Kiste bringt ${F.KISTE} Taler.`
    : '';
  const malen = () => {
    d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button>
      <h2>${esc(F.KNOTEN[kn.art].name)}: ${esc(geg.name)}</h2>
      <p class="hinweis">${esc(OBER[UNTER[geg.unter].ober].name)}. ${esc(UNTER[geg.unter].regel.name)}: ${esc(UNTER[geg.unter].regel.text)}</p>
      <p class="gegner-zeile" style="margin-top:8px">${geg.mitglieder.map(m => { const d3 = CHARAKTERE[m.id]; return `<span title="${esc(klassenName(d3.klasse, d3.ober))}${m.stufe > 1 ? `, Stufe ${m.stufe}` : ''}">${icon(klassenIcon(d3.klasse, d3.ober))} ${esc(m.name)}</span>`; }).join('')}</p>
      <p style="margin-top:12px">${esc(mission)}</p>
      ${kn.karte && KARTEN[kn.karte] ? `<p class="hinweis" style="margin-top:6px">Schlachtfeld: ${esc(KARTEN[kn.karte].name)}. ${esc(KARTEN[kn.karte].text)}</p>` : ''}
      <h3 style="margin-top:18px">Wer kommt mit? <small class="hinweis">${dabei.size} von höchstens ${MAX_IM_KAMPF}</small></h3>
      <div class="teilnehmer">${zz.bande.map(m => {
        const d2 = CHARAKTERE[m.id], an = dabei.has(m.uid);
        return `<button class="mitglied${an ? ' an' : ' weg'}" data-uid="${m.uid}" ${m.verwundet ? 'disabled title="verwundet"' : ''}><canvas data-uid="${m.uid}" width="44" height="52"></canvas><span><b>${esc(m.name)}</b><span class="zeile">${m.verwundet ? 'verwundet' : esc(klassenName(d2.klasse, d2.ober))}</span></span></button>`;
      }).join('')}</div>
      ${dabei.size < MIN_IM_KAMPF ? `<p class="fehler">Mit weniger als ${MIN_IM_KAMPF} Leuten wird es eng. Im Lager kannst du noch anwerben.</p>` : ''}
      <div class="knopf-reihe"><button class="knopf leise" data-schliessen>Zurück ins Lager</button><button class="knopf haupt" id="v-los" ${dabei.size ? '' : 'disabled'}>In den Kampf</button></div>`;
    d.querySelectorAll('.teilnehmer canvas').forEach(c => { const m = zz.bande.find(x => x.uid === +c.dataset.uid); portraet(c, m.id, m.ausr, zz.unter); });
    d.querySelectorAll('.teilnehmer .mitglied').forEach(b => b.onclick = () => {
      const uid = +b.dataset.uid;
      if (dabei.has(uid)) dabei.delete(uid); else if (dabei.size < MAX_IM_KAMPF) dabei.add(uid); else { toast(`Höchstens ${MAX_IM_KAMPF} kämpfen mit.`, true); return; }
      malen();
    });
    $('v-los').onclick = () => { d.close(); ctx.gefechtBeginnen([...dabei]); };
    dialogAuf(d);
    ctx.gefechtVorwaermen([...dabei]);
  };
  malen();
}

// ---------- Nach dem Gefecht ----------
// Wenn es Blutsteine gab: erst eine eigene kleine Szene, dann das Ergebnis
function blutQuellen(b) {
  const q = [];
  if (b.blut) q.push([b.art === 'boss' ? 'Beute vom Endgegner' : b.art === 'elite' ? 'Beute von der Elite' : 'Beute', b.blut]);
  for (const a of b.auftraege || []) q.push([`Auftrag erfüllt: ${a.name}`, a.blut]);
  for (const a of b.aufstiege || []) q.push([`Ruf-Stufe ${a.stufe}${a.titel ? `: ${a.titel}` : ''}`, a.blut]);
  return q;
}
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Ein Blutstein ist ein Moment: kein Kasten, der Stein schwebt groß über dem Lager und fliegt beim Nehmen in den Vorrat
export function blutSzene(quellen, weiter) {
  const d = $('d-blut'), n = quellen.reduce((s, [, x]) => s + x, 0), zz = z();
  const vorher = Math.max(0, (zz?.blut ?? n) - n);
  d.className = 'dialog bs-frei';
  d.innerHTML = `<div class="bs-moment">
      <div class="bs-buehne"><span class="bs-strahlen"></span><span class="bs-staub"></span><canvas class="bs-stein"></canvas></div>
      <h2 class="bs-titel">${n === 1 ? 'Ein Blutstein' : `${n} Blutsteine`}</h2>
      <div class="zier rot"><i></i><b></b><i></i></div>
      <p class="erzaehlung">${n === 1 ? 'Er ist warm, als hätte ihn eben noch jemand getragen.' : 'Sie sind warm, als hätte sie eben noch jemand getragen.'}</p>
      <ul class="bs-quellen">${quellen.map(([t, x]) => `<li><span>${esc(t)}</span><b>${icon('blut')} ${x}</b></li>`).join('')}</ul>
      <div class="bs-vorrat">Vorrat <b>${vorher}</b><span>→</span><b class="neu">${vorher + n}</b></div>
      <p class="bs-wofuer">${icon('info')}Blutsteine sind selten. Damit bezahlst du die besondere Ware am Händlerwagen.</p>
      <div class="bs-fuss"><button class="knopf bt-knopf rot" id="bs-nehmen">Nehmen</button></div>
    </div>`;
  let stein = null;
  const canvas = d.querySelector('.bs-stein');
  d.onclose = () => { d.onclose = null; stein?.weg(); stein = null; weiter?.(); };
  $('bs-nehmen').onclick = async () => {
    // Der Stein fliegt in den Vorrat oben rechts, dann schließt sich der Moment
    const ziel = $('k-blut')?.closest('.icon-text') || $('k-blut');
    if (ziel && !ruhig()) {
      const a = canvas.getBoundingClientRect(), b = ziel.getBoundingClientRect();
      const bild = document.createElement('img'); bild.className = 'bs-flug'; bild.src = stein ? stein.bildUrl() : canvas.toDataURL();
      Object.assign(bild.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
      d.appendChild(bild); d.classList.add('geht');
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      await bild.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.4}px, ${dy * 0.25 - 60}px) scale(.55)`, opacity: 1, offset: 0.4 }, { transform: `translate(${dx}px, ${dy}px) scale(.08)`, opacity: 0.6 }], { duration: 750, easing: 'cubic-bezier(.5,0,.3,1)' }).finished;
      bild.remove(); ziel.classList.remove('puls'); void ziel.offsetWidth; ziel.classList.add('puls');
    }
    d.close();
  };
  dialogAuf(d);
  requestAnimationFrame(() => {
    try { stein = new Blutstein(canvas, { menge: Math.min(3, n) }).laufen(); }
    catch (e) { console.warn('[Wisp] Blutstein ohne 3D', e); d.classList.add('ohne-3d'); }
  });
}
// Ein neuer Rang: das Abzeichen tritt groß auf
const RANG_TEXT = {
  Landsknecht: 'In den Schenken am Rand des Niemandslands kennt man jetzt deinen Namen.',
  Feldwebel: 'Wer unter dir dient, lernt, wann man stehen bleibt und wann man rennt.',
  Fähnrich: 'Dein Feldzeichen weht vorn. Die anderen richten sich danach.',
  Hauptmann: 'Banden fragen nach dir, bevor sie in den Nebel gehen.',
  Oberst: 'Über dich wird gesprochen, auch dort, wo du nie warst.',
  Irrlichtjäger: 'Du bist dem Licht gefolgt und zurückgekommen. Das schafft kaum einer.',
};
export function rangSzene(a, weiter) {
  const d = $('d-rang');
  d.innerHTML = `<div class="rang-szene">
      <div class="rs-buehne"><span class="rs-strahlen"></span><span class="rs-schein"></span>${rufZeichen(a.stufe)}<span class="rs-glanz"></span></div>
      <small>Neuer Rang</small><h2>${esc(a.titel)}</h2>
      <p class="erzaehlung">${esc(RANG_TEXT[a.titel] || '')}</p>
      <p class="hinweis">Ruf-Stufe ${a.stufe}. Dein Abzeichen siehst du im Menü und im Profil.</p>
      <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Weiter</button></div>
    </div>`;
  d.onclose = () => { d.onclose = null; weiter?.(); };
  dialogAuf(d);
}
// Der Bericht nach dem Gefecht als Tafel der Bande: jede Figur als Karte mit Bild, Erfahrung, Verwundungswurf.
// Jede Zahl zeigt, woher sie kommt.
const FOLGE = { tot: ['gefallen', 2, 3], narbe: ['Narbe', 4, 5], verwundet: ['verwundet', 6, 8], heil: ['steht wieder auf', 9, 12] };
const NARBE_TEXT = { nah: 'Nahkampf', fern: 'Fernkampf', bew: 'Bewegung', leben: 'Leben', wille: 'Wille' };
const AUGEN = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const wuerfelHtml = (n, i) => `<span class="bt-w" style="--i:${i}">${AUGEN[n].map(k => `<i style="grid-area:${1 + Math.floor(k / 3)}/${1 + k % 3}"></i>`).join('')}</span>`;
function wurfHtml(f, k) {
  if (!f.wurf) return '<div class="bt-wurf ruhig">Unverletzt bis zum Schluss</div>';
  const w = f.wurf, s = w.wuerfel[0] + w.wuerfel[1] + w.bonus, art = w.folge.split(':')[0];
  const bonus = w.bonus ? `<span class="bt-bonus">${w.bonus > 0 ? '+' : '−'} ${Math.abs(w.bonus)}</span>` : '';
  const skala = `<span class="bt-skala" title="2W6: 2–3 gefallen, 4–5 Narbe, 6–8 verwundet, 9 und mehr steht wieder auf">${Object.entries(FOLGE).map(([a, [, v, b]]) => `<span class="sk-${a}" style="flex:${b - v + 1}"></span>`).join('')}<b style="left:${(Math.max(2, Math.min(12, s)) - 1.5) / 11 * 100}%"></b></span>`;
  const was = w.folge.split(':')[1];
  return `<div class="bt-wurf" style="--k:${k}"><span class="bt-wuerfel">${wuerfelHtml(w.wuerfel[0], 0)}${wuerfelHtml(w.wuerfel[1], 1)}</span>${bonus}<span class="bt-summe">= ${s}</span>${skala}<span class="bt-folge f-${art}">${FOLGE[art][0]}${was ? ` (${NARBE_TEXT[was]})` : ''}</span></div>`;
}
function figurKarte(f, k, unter) {
  const art = f.wurf?.folge.split(':')[0], tot = art === 'tot', auf = f.stufe > f.stufeVor;
  const rolle = CHARAKTERE[f.id] ? klassenName(CHARAKTERE[f.id].klasse, CHARAKTERE[f.id].ober) : '';
  let xp = '';
  if (!tot) {
    const spanne = f.bis != null ? f.bis - f.von : 1, alt = f.bis != null ? Math.max(0, f.xpVor - f.von) / spanne : 1, neu = f.bis != null ? Math.min(1, (f.xpNach - f.von) / spanne) : 1;
    // Beim Aufstieg füllt sich der Balken ganz (die Stufe ist geschafft), sonst zeigt er alt und neu
    const bisText = f.bis == null ? 'höchste Stufe' : `${f.xpNach - f.von} von ${spanne} bis Stufe ${f.stufe + 1}`;
    xp = `<div class="bt-xp"><span class="bt-plus">+${f.xp}</span><span class="bt-balken"><i class="alt" style="width:${auf ? 0 : alt * 100}%"></i><i class="neu" style="left:${auf ? 0 : alt * 100}%;--w:${(auf ? 1 : neu - alt) * 100}%"></i></span>
      <small>${auf ? `<b>Stufe ${f.stufe} erreicht</b> · ` : ''}${bisText}</small></div>
      <div class="bt-chips">${f.xpTeile.map(([t, x]) => `<span class="bt-chip">${esc(t)} <b>+${x}</b></span>`).join('') || '<span class="bt-chip leer">keine Erfahrung</span>'}</div>`;
  }
  return `<div class="bt-karte${auf ? ' auf' : ''}${art ? ' wund f-' + art : ''}" style="--k:${k}">
      <canvas class="bt-bild" data-k="${k}"></canvas>${auf ? `<span class="bt-band">Stufe ${f.stufe}</span>` : ''}${art && art !== 'heil' ? `<span class="bt-stempel f-${art}">${FOLGE[art][0]}</span>` : ''}
      <div class="bt-inhalt"><b class="bt-name">${esc(f.name)}</b><small>${esc(rolle)} · Stufe ${f.stufe || f.stufeVor}</small>${xp}${wurfHtml(f, k)}</div>
    </div>`;
}
// Zahlen hochzählen
function hochzaehlen(root) {
  root.querySelectorAll('[data-zahl]').forEach(el => {
    const ziel = +el.dataset.zahl, vor = el.dataset.vor || '', t0 = performance.now(), dauer = 900;
    if (ruhig()) { el.textContent = vor + zahl(ziel); return; }
    const schritt = t => { const u = Math.max(0, Math.min(1, (t - t0) / dauer)), e = 1 - (1 - u) ** 3; el.textContent = vor + zahl(Math.round(ziel * e)); if (u < 1) requestAnimationFrame(schritt); };
    requestAnimationFrame(schritt);
  });
}
// Was beide Darstellungen brauchen: Titel, Figuren (auch aus älteren Berichten), Ruf, Taler, Blutsteine
function berichtDaten(bericht, zz) {
  const titel = bericht.sieg ? 'Sieg' : bericht.remis ? 'Unentschieden' : 'Niederlage';
  const satz = bericht.sieg ? 'Der Schlamm gehört euch, bis zur nächsten Nacht.' : bericht.remis ? 'Beide Seiten ziehen sich zurück und zählen ihre Toten.' : 'Ihr schleppt die Verwundeten zurück in den Nebel.';
  // Ältere Berichte (ohne Aufschlüsselung) aus den alten Feldern zusammensetzen
  const figuren = bericht.figuren?.length ? bericht.figuren : (bericht.xp || []).map(x => { const m = zz?.bande.find(b => b.uid === x.uid); const v = bericht.verwundungen.find(w => w.uid === x.uid); return { uid: x.uid, id: m?.id, name: x.name, ausr: m?.ausr || {}, xp: x.xp, xpTeile: [], xpVor: (m?.xp || 0) - x.xp, xpNach: m?.xp || 0, stufeVor: m?.stufe || 1, stufe: m?.stufe || 1, von: 0, bis: null, wurf: v ? { wuerfel: v.wuerfel, bonus: v.bonus, folge: v.folge } : null }; });
  const ruf = bericht.ruf, rufTeile = bericht.rufTeile || (bericht.rufXp ? [['Ruf aus dem Gefecht', bericht.rufXp, 'sieg']] : []);
  const blutGesamt = (bericht.blut || 0) + (bericht.auftraege || []).reduce((s, a) => s + a.blut, 0) + (bericht.aufstiege || []).reduce((s, a) => s + (a.blut || 0), 0);
  const art = bericht.sieg ? 'sieg' : bericht.remis ? 'remis' : 'niederlage';
  const kopf = `<div class="bt-kicker">Akt ${zz?.akt ?? ''} · nach dem Gefecht</div>
        <h2 class="bt-titel ${art}">${titel}</h2>
        <div class="zier${bericht.sieg ? '' : ' rot'}"><i></i><b></b><i></i></div>
        <p class="erzaehlung">${satz}</p>`;
  const lohn = `<div class="bt-lohn">
        <span class="bt-gchip taler" title="${esc((bericht.talerTeile || []).map(([t, x]) => `${t}: ${x}`).join(', '))}">${icon('taler')}<b data-zahl="${bericht.taler}">0</b>Taler</span>
        ${blutGesamt ? `<span class="bt-gchip blut">${icon('blut')}<b data-zahl="${blutGesamt}">0</b>${blutGesamt === 1 ? 'Blutstein' : 'Blutsteine'}</span>` : ''}
        ${ruf ? `<span class="bt-gchip ruf">${rufZeichen(ruf.stufe, { mitZahl: false })}<b data-zahl="${bericht.rufXp || 0}" data-vor="+">+0</b>Ruf</span>` : ''}
      </div>`;
  const nochmal = bericht.nochmal ? `<p class="bt-nochmal">Am Endgegner führt kein Weg vorbei. Ihr müsst es noch einmal versuchen.${bericht.gegnerVerlust ? ` Auch er hat Verluste: ${esc(bericht.gegnerVerlust)} ist beim nächsten Mal nicht mehr dabei.` : ''}</p>` : '';
  const rufHtml = ruf ? `<h4>Ruf · ${esc(titelVon(ruf.stufe))}, Stufe ${ruf.stufe}<span>${ruf.stufe >= MAX_STUFE ? 'höchste Stufe' : `noch ${zahl(rufBedarf(ruf.stufe) - ruf.xp)} bis Stufe ${ruf.stufe + 1}`}</span></h4>
        <div class="bt-stapel">${rufTeile.map(([t, x, a], i) => `<span class="st-${a}" style="flex:${x};--i:${i}" title="${esc(t)}"><b>+${x}</b></span>`).join('')}</div>
        <ul class="bt-legende">${rufTeile.map(([t, x, a]) => `<li><i class="st-${a}"></i>${esc(t)}<b>+${x}</b></li>`).join('')}${(bericht.aufstiege || []).map(a => `<li class="auf"><i></i>Ruf-Stufe ${a.stufe} erreicht${a.titel ? `: ${esc(a.titel)}` : ''}<b>${icon('blut')} ${a.blut}</b></li>`).join('')}</ul>` : '';
  const seite = `<h4>Taler</h4><ul class="bt-posten">${(bericht.talerTeile || [['Sold und Beute', bericht.taler]]).map(([t, x]) => `<li><span>${esc(t)}</span><i></i><b>${x}</b></li>`).join('')}</ul>
        ${(bericht.auftraege || []).map(a => `<div class="bt-auftrag"><small>Auftrag erfüllt</small><b>${esc(a.name)}</b><span>+${a.ruf} Ruf · ${icon('blut')} ${a.blut}</span></div>`).join('')}`;
  const regel = `<p class="bt-regel">${icon('info')}Wer am Boden lag, würfelt 2W6${zz?.ober === 'kalifat' ? ' (Heilkunst +2)' : ''}: 2–3 gefallen, 4–5 Narbe, 6–8 verwundet, ab 9 steht er wieder auf. Verwundete erholen sich, wenn sie ein Gefecht aussetzen.</p>`;
  return { titel, figuren, ruf, kopf, lohn, nochmal, rufHtml, seite, regel };
}
export function ergebnisZeigen(bericht) {
  const quellen = blutQuellen(bericht);
  if (quellen.length && !bericht.blutGezeigt) { bericht.blutGezeigt = true; blutSzene(quellen, () => ergebnisZeigen(bericht)); return; }
  const rang = (bericht.aufstiege || []).filter(a => a.titel).pop();
  if (rang && !bericht.rangGezeigt) { bericht.rangGezeigt = true; rangSzene(rang, () => ergebnisZeigen(bericht)); return; }
  const zz = z(), daten = berichtDaten(bericht, zz);
  // Die Szene braucht Platz und WebGL; auf schmalen Bildschirmen oder ohne 3D die Tafel mit Karten
  if (innerWidth >= 760 && innerHeight >= 560 && !bericht.ohneSzene) {
    try { return ergebnisSzene(bericht, zz, daten); }
    catch (e) { console.warn('[Wisp] Sieg-Szene ohne 3D', e); }
  }
  ergebnisKarten(bericht, zz, daten);
}
// Der Bericht als Tafel der Bande: jede Figur als Karte mit Bild, Erfahrung, Verwundungswurf (ohne 3D-Szene)
function ergebnisKarten(bericht, zz, daten) {
  const d = $('d-ergebnis'), { figuren } = daten;
  const viele = figuren.length > 3;
  d.className = `dialog bt-dialog${viele ? ' viele' : ''}`; d.onkeydown = null;
  d.innerHTML = `<div class="bt">
    <header class="bt-kopf"><div>${daten.kopf}</div>${daten.lohn}</header>
    ${daten.nochmal}
    <div class="bt-karten" style="--n:${Math.max(3, figuren.length)}">${figuren.map((f, k) => figurKarte(f, k, zz?.unter)).join('')}</div>
    ${daten.regel}
    <div class="bt-unten">
      <div class="bt-ruf">${daten.rufHtml}</div>
      <div class="bt-seite">${daten.seite}</div>
      <div class="bt-fuss"><button class="knopf bt-knopf" data-schliessen>Ins Lager <span>→</span></button></div>
    </div></div>`;
  d.onclose = () => { d.onclose = null; lagerZeigen(); };
  dialogAuf(d);
  // Bilder der Figuren und die Bewegung erst, wenn der Dialog steht
  requestAnimationFrame(() => {
    d.querySelectorAll('canvas.bt-bild').forEach(c => { const f = figuren[+c.dataset.k]; if (!f?.id) return; const r = c.getBoundingClientRect(); c.width = Math.round(r.width * 2); c.height = Math.round(r.height * 2); portraet(c, f.id, f.ausr || {}, zz?.unter, 'a', true); });
    hochzaehlen(d);
    d.classList.add('los');
    d.scrollTop = 0; // der Knopf unten bekommt den Fokus, der Bericht soll trotzdem oben beginnen
  });
}

// ---------- Sieg-Szene (2.14.0): die Bande auf ihrem Stück Schlachtfeld, Schilder an den Füßen ----------
// Was eine neue Stufe bringt: Leben, Kraft, neue Fähigkeiten und ob eine Wahl wartet
function stufenGewinn(f, zz) {
  const d = CHARAKTERE[f.id]; if (!d || !(f.stufe > f.stufeVor)) return null;
  const m = zz?.bande.find(x => x.uid === f.uid), tal = m?.talente || [], ausr = m?.ausr || f.ausr || {};
  const teile = [];
  const dl = lebenAusStufe(d.klasse, f.stufe) - lebenAusStufe(d.klasse, f.stufeVor);
  if (dl > 0) { const nach = m ? werteVon(m, zz.unter).leben : d.werte.leben + lebenAusStufe(d.klasse, f.stufe); teile.push(['Leben', nach - dl, nach]); }
  const k0 = kraftVon(d, f.stufeVor, ausr, tal), k1 = kraftVon(d, f.stufe, ausr, tal);
  if (k1 > k0) teile.push(['Kraft', k0, k1]);
  const neu = faehigkeitenVon(d, tal).filter(x => x.stufe > f.stufeVor && x.stufe <= f.stufe).map(x => x.name);
  const offen = zz?.aufstiege?.find(a => a.uid === f.uid);
  return { teile, neu, wahl: offen ? (offen.art === 'weg' ? 'Weg wählen' : 'Talent wählen') : null };
}
const anteil = (xp, von, bis) => bis == null ? 1 : Math.max(0, Math.min(1, (xp - von) / (bis - von)));
function bisText(f) { return f.bis == null ? 'höchste Stufe' : `${f.xpNach - f.von} von ${f.bis - f.von} bis Stufe ${f.stufe + 1}`; }
function schildHtml(f, k, zz) {
  const art = f.wurf?.folge.split(':')[0], tot = art === 'tot', d = CHARAKTERE[f.id];
  const rolle = d ? klassenName(d.klasse, d.ober) : '';
  const auf = f.stufe > f.stufeVor;
  const vonVor = f.stufeVor > 1 ? ERFAHRUNG[f.stufeVor - 2] : 0, bisVor = ERFAHRUNG[f.stufeVor - 1] ?? null;
  const alt = auf ? anteil(f.xpVor, vonVor, bisVor) : anteil(f.xpVor, f.von, f.bis);
  const xp = tot ? '' : `<div class="sz-xp"><span class="sz-plus">+${f.xp}</span><span class="sz-balken"><i class="neu" style="width:${alt * 100}%"></i><i class="alt" style="width:${alt * 100}%"></i></span></div>
      <small class="sz-bis">${auf ? `${f.xpVor - vonVor} von ${(bisVor ?? 0) - vonVor} bis Stufe ${f.stufeVor + 1}` : bisText(f)}</small>
      <small class="sz-woher">${f.xpTeile.map(([t, x]) => `${esc(t)} <b>+${x}</b>`).join(' · ') || 'keine Erfahrung'}</small>`;
  return `<div class="sz-schild${tot ? ' tot' : ''}${art && art !== 'heil' ? ' wund f-' + art : ''}${auf ? ' hat-auf' : ''}" data-k="${k}" style="--k:${k}">
      <b class="sz-name">${esc(f.name)}</b>
      <small class="sz-klasse">${esc(rolle)} · Stufe <i class="sz-stufe">${f.stufeVor}</i></small>
      ${xp}
      <div class="sz-gewinn"></div>
      ${f.wurf ? wurfHtml(f, k) : ''}
    </div>`;
}
function ergebnisSzene(bericht, zz, daten) {
  const d = $('d-ergebnis'), { figuren } = daten;
  d.className = 'dialog sz-dialog';
  d.innerHTML = `<div class="sz">
      <canvas class="sz-bild"></canvas>
      <div class="sz-schleier"></div>
      <div class="sz-ebene">${figuren.map((f, k) => schildHtml(f, k, zz)).join('')}</div>
      <header class="sz-kopf"><div class="sz-titelblock">${daten.kopf}</div>${daten.lohn}</header>
      ${daten.nochmal ? `<div class="sz-nochmal">${daten.nochmal}</div>` : ''}
      <div class="sz-unten">
        <div class="bt-ruf sz-ruf">${daten.rufHtml}</div>
        <div class="bt-seite">${daten.seite}<p class="sz-regel">${icon('info')}2W6 für alle, die am Boden lagen${zz?.ober === 'kalifat' ? ' (Heilkunst +2)' : ''}: 2–3 gefallen, 4–5 Narbe, 6–8 verwundet, ab 9 steht er wieder auf.</p></div>
        <div class="sz-fuss"><small class="sz-tipp">Klick überspringt</small><button class="knopf bt-knopf" data-schliessen>Ins Lager <span>→</span></button></div>
      </div>
    </div>`;
  const szene = new SiegSzene(d.querySelector('.sz-bild'));   // wirft ohne WebGL: dann die Tafel mit Karten
  const farbe = UNTER[zz?.unter]?.akzent || OBER[zz?.ober]?.farbe || '#7a2a22';
  const P = aufstiegFarben(farbe);
  szene.setzen({ figuren: figuren.map(f => { const art = f.wurf?.folge.split(':')[0]; return { id: f.id, ausr: f.ausr, tot: art === 'tot', wund: art === 'verwundet' || art === 'narbe' }; }), unter: zz?.unter, farbe });
  szene.rahmen({ fussY: 0.49, breitAnteil: 0.84, hoehePx: 0.3 });
  // Schilder an die Füße, so breit wie der Abstand der Figuren erlaubt
  const ebene = d.querySelector('.sz-ebene'), schilder = [...ebene.children];
  szene.nachBild = () => {
    const breite = Math.max(168, Math.min(272, szene.pixelAbstand() - 14));
    for (const el of schilder) { const p = szene.fussPunkt(+el.dataset.k); if (!p) continue; el.style.width = breite + 'px'; el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 0)`; }
  };
  szene.start();
  const gewinne = figuren.map(f => stufenGewinn(f, zz));

  // ---------- Ablauf: Balken füllen, Aufstiege, Würfe, Ruf. Ein Klick oder eine Taste springt ans Ende. ----------
  let vorbei = false, sprung = false; const wartende = new Set();
  const warte = ms => sprung ? Promise.resolve() : new Promise(r => { const t = setTimeout(() => { wartende.delete(fertig); r(); }, ms); const fertig = () => { clearTimeout(t); r(); }; wartende.add(fertig); });
  const ueberspringen = () => { if (sprung || vorbei) return; sprung = true; for (const f of wartende) f(); wartende.clear(); d.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch { /* endlos */ } }); };
  d.querySelector('.sz').addEventListener('pointerdown', e => { if (!e.target.closest('button')) ueberspringen(); });
  d.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !vorbei) { e.preventDefault(); ueberspringen(); } };
  const ruhigModus = ruhig();
  const schild = k => schilder[k];
  // Balken füllen: kurz vor dem Ziel langsamer (beim Aufstieg hält er den Atem an)
  const fuellen = (k, ziel, auf) => {
    const neu = schild(k).querySelector('.sz-balken .neu'); if (!neu) return Promise.resolve();
    const von = parseFloat(neu.style.width) || 0, z2 = ziel * 100;
    neu.style.width = z2 + '%';
    if (sprung || ruhigModus) return Promise.resolve();
    const a = neu.animate(auf ? [{ width: von + '%' }, { width: (von + (z2 - von) * 0.86) + '%', offset: 0.45 }, { width: z2 + '%' }] : [{ width: von + '%' }, { width: z2 + '%' }],
      { duration: auf ? 1700 : 900, easing: auf ? 'linear' : 'cubic-bezier(.2,.8,.2,1)' });
    return a.finished.catch(() => {});
  };
  const zaehlenNach = (el, von, bis, ms = 500) => {
    if (sprung || ruhigModus || von === bis) { el.textContent = bis; return; }
    const t0 = performance.now(); const schritt = t => { const u = Math.min(1, (t - t0) / ms); el.textContent = Math.round(von + (bis - von) * u); if (u < 1 && !sprung) requestAnimationFrame(schritt); else el.textContent = bis; }; requestAnimationFrame(schritt);
  };
  // Endstand einer Figur nach dem Aufstieg: neue Stufe, Balken für die neue Stufe, Gewinne, Knopf zur Wahl
  const aufstiegFertig = (k, mitMoment) => {
    const f = figuren[k], el = schild(k), g = gewinne[k]; if (!g || el.classList.contains('auf-fertig')) return;
    el.classList.add('auf-fertig');
    el.querySelector('.sz-stufe').textContent = f.stufe;
    const neu = el.querySelector('.sz-balken .neu'), alt = el.querySelector('.sz-balken .alt');
    const rest = anteil(f.xpNach, f.von, f.bis);
    if (alt) alt.style.width = '0%';
    if (neu) { neu.style.width = rest * 100 + '%'; if (mitMoment && !ruhigModus) neu.animate([{ width: '0%' }, { width: rest * 100 + '%' }], { duration: 500, delay: 900, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); }
    el.querySelector('.sz-bis').innerHTML = `<b>Stufe ${f.stufe} erreicht</b> · ${bisText(f)}`;
    const box = el.querySelector('.sz-gewinn');
    box.innerHTML = `${g.teile.map(([n, a, b], i) => `<span style="--i:${i}">${n} ${a} → <b data-bis="${b}">${a}</b></span>`).join('')}${g.neu.map((n, i) => `<span class="neu" style="--i:${g.teile.length + i}">Neu: <b>${esc(n)}</b></span>`).join('')}${g.wahl ? `<button class="knopf klein sz-wahl" data-uid="${f.uid}">${g.wahl} <span>→</span></button>` : ''}`;
    box.querySelectorAll('b[data-bis]').forEach((b, i) => { const ziel = +b.dataset.bis, start = +b.textContent; if (mitMoment) setTimeout(() => zaehlenNach(b, start, ziel), 350 + i * 220); else b.textContent = ziel; });
    box.querySelector('.sz-wahl')?.addEventListener('click', e => { e.stopPropagation(); waehlen = f.uid; d.close(); });
  };
  let waehlen = null;
  const ablauf = async () => {
    await warte(ruhigModus ? 0 : 900);
    d.classList.add('los'); hochzaehlen(d.querySelector('.sz-kopf'));
    await warte(500);
    // 1. Erfahrung füllt sich bei allen, leicht versetzt
    const aufs = [];
    if (!sprung && !ruhigModus) klang.fuellen(1.4);
    await Promise.all(figuren.map(async (f, k) => {
      if (f.wurf?.folge.startsWith('tot')) return;
      await warte(k * 140);
      const auf = !!gewinne[k];
      if (auf) aufs.push(k);
      await fuellen(k, auf ? 1 : anteil(f.xpNach, f.von, f.bis), auf);
    }));
    aufs.sort((a, b) => a - b);
    // 2. Aufstiege: einzeln mit Lichtkegel, ab drei alle zusammen
    if (aufs.length && !sprung && !ruhigModus) {
      if (aufs.length >= 3) {
        szene.fokus(null);
        await warte(250);
        aufs.forEach((k, i) => setTimeout(() => { if (!sprung) { szene.aufstieg(k, P, { gross: 0.9 }); schild(k).classList.add('auf-moment'); } }, i * 150));
        klang.aufstieg();
        await warte(380);
        aufs.forEach(k => aufstiegFertig(k, true));
        await warte(1800);
      } else for (const k of aufs) {
        szene.fokus(k); schild(k).classList.add('im-licht');
        await warte(420);  // Atem anhalten: der Balken steht voll
        if (sprung) break;
        szene.aufstieg(k, P); schild(k).classList.add('auf-moment'); klang.aufstieg();
        await warte(380);
        aufstiegFertig(k, true);
        await warte(1700);
        schild(k).classList.remove('im-licht');
      }
    }
    for (const k of aufs) aufstiegFertig(k, false);
    szene.fokus(null);
    // 3. Wer am Boden lag, würfelt
    d.classList.add('wuerfeln');
    if (!sprung && figuren.some(f => f.wurf)) { klang.wuerfel?.(0.6); await warte(1500); }
    // 4. Ruf und Taler
    d.classList.add('ruf-an');
    if ((bericht.aufstiege || []).length && !sprung && !ruhigModus) { await warte(700); klang.aufstieg({ klein: true }); d.querySelector('.sz-ruf')?.classList.add('ruf-auf'); }
    vorbei = true; d.classList.add('fertig');
  };
  const ende = () => { sprung = true; for (const f of wartende) f(); wartende.clear(); for (let k = 0; k < figuren.length; k++) if (gewinne[k]) aufstiegFertig(k, false); figuren.forEach((f, k) => { const neu = schild(k).querySelector('.sz-balken .neu'); if (neu && !gewinne[k]) neu.style.width = anteil(f.xpNach, f.von, f.bis) * 100 + '%'; }); d.classList.add('los', 'wuerfeln', 'ruf-an', 'fertig'); vorbei = true; };
  d.onclose = () => {
    d.onclose = null; d.onkeydown = null; ende(); szene.entsorgen();
    lagerZeigen();
    // „Weg wählen“ oder „Talent wählen“: gleich die Figur im Lager öffnen
    if (waehlen != null && z()?.bande.some(m => m.uid === waehlen)) { sel = waehlen; invWahl = null; wagenAuf(); }
  };
  dialogAuf(d);
  szene.beiBereit = () => { ablauf().then(() => { if (sprung) ende(); }); };
  if (szene.bereit) szene.beiBereit();
  return true;
}

// ---------- Ende des Feldzugs ----------
function endeZeigen() {
  const zz = z(), d = $('d-ergebnis'), s = zz.stat;
  d.className = 'dialog breit';
  const ruf = F.feldzugAbschliessen(ctx.stand.meta, zz);
  d.innerHTML = `<h2 class="ergebnis-titel ${zz.ende.sieg ? 'sieg' : 'niederlage'}">${zz.ende.sieg ? 'Der Riss ist durchquert' : 'Der Feldzug ist vorbei'}</h2>
    <p class="erzaehlung">${zz.ende.sieg ? `${esc(UNTER[zz.unter].name)} hat das Niemandsland durchquert. Was auf der anderen Seite liegt, erzählen sie keinem.` : 'Von der Bande ist niemand mehr übrig, der noch kämpfen könnte. Die Irrlichter tanzen weiter.'}</p>
    <div class="bericht"><ul>
      <li><span>Siege</span><span>${s.siege}</span></li><li><span>Niederlagen</span><span>${s.niederlagen}</span></li>
      <li><span>Gegner niedergestreckt</span><span>${s.nieder}</span></li><li><span>Eigene Gefallene</span><span>${s.gefallen}</span></li>
      <li><span>Ruf für den Feldzug</span><span>+${ruf.xp}</span></li>
      ${ruf.aufstiege.map(a => `<li><span class="mit-zeichen">${a.titel ? rufZeichen(a.stufe, { mitZahl: false }) : ''}Stufe ${a.stufe} erreicht${a.titel ? `: ${esc(a.titel)}` : ''}</span><span>${blut(a.blut)} in den Vorrat</span></li>`).join('')}
    </ul></div>
    <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Zum Hauptmenü</button></div>`;
  ctx.stand.feldzug = null;
  sichern(true);
  d.onclose = () => { d.onclose = null; ctx.zeige('menue'); };
  dialogAuf(d);
}
