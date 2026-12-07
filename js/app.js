// Einstieg: Anmelden, Menü, Schirme wechseln, Spielstand, Einstellungen. Feldzug in lager.js, Gefecht in kampfui.js.
import { VERSION } from './config.js?v=2.13.3';
import * as server from './server.js?v=2.13.3';
import { Buehne, teileGespeichert, portraet } from './zeichnen.js?v=2.13.3';
import { UNTER } from './welt.js?v=2.13.3';
import { gefechtAuswerten } from './feldzug.js?v=2.13.3';
import { laden, Speicher } from './speicher.js?v=2.13.3';
import { $, esc, frage, toast, dialogAuf, blut, auftraegeHtml, zahl } from './oberflaeche.js?v=2.13.3';
import { rufGeben, rufVon, rufBedarf, titelVon, belohnung, meilenstein, MAX_STUFE } from './ruf.js?v=2.13.3';
import * as Lager from './lager.js?v=2.13.3';
import * as Kampf from './kampfui.js?v=2.13.3';
import { weltZeigen, weltVerlassen, weltVorladen, weltOrt } from './lore.js?v=2.13.3';
import { hinweiseZuruecksetzen } from './hilfe.js?v=2.13.3';
import { spaeter } from './hintergrund.js?v=2.13.3';
import { DESIGNS, STANDARD_DESIGN, design as wuerfelDesign, Wuerfelbrett, vorschauBilder } from './wuerfel.js?v=2.13.3';
import { regelnZeigen } from './regelbuch.js?v=2.13.3';
import { klangEinstellen, probe as klangProbe } from './klang.js?v=2.13.3';
import { rufZeichen, RAENGE } from './rufzeichen.js?v=2.13.3';
import { statVon, statGefecht, wuerfelWerteHtml, bilanzHtml, heldenHtml, bandenHtml, verlaufHtml, seitHtml } from './profil.js?v=2.13.3';

// Kein Kontextmenü im Spiel (außer in Eingabefeldern)
addEventListener('contextmenu', e => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); });

// ---------- Einstellungen ----------
const STANDARD = { groesse: 'normal', tempo: 'normal', wuerfel: true, wuerfelDesign: STANDARD_DESIGN, hinweise: true, toene: true, lautstaerke: 0.5, wackeln: true };
let einst = { ...STANDARD };
try { einst = { ...STANDARD, ...JSON.parse(localStorage.getItem('wisp.einstellungen') || '{}') }; } catch { /* Standard */ }
function einstSpeichern() { try { localStorage.setItem('wisp.einstellungen', JSON.stringify(einst)); } catch { /* egal */ } einstAnwenden(); wirkungAnwenden(); }
function einstAnwenden() { document.documentElement.style.setProperty('--ui', { klein: 0.92, normal: 1, gross: 1.1 }[einst.groesse] || 1); }
einstAnwenden();

const buehne = new Buehne($('welt'));
// Effekt-Töne und Treffer-Wucht aus den Einstellungen
function wirkungAnwenden() { klangEinstellen({ toene: einst.toene, lautstaerke: einst.lautstaerke }); buehne.wackelnAn = einst.wackeln !== false; }
wirkungAnwenden();
let ich = null, stand = null, speicher = null, schirm = null;

const ctx = {
  buehne,
  get stand() { return stand; },
  get einst() { return einst; },
  einstSetzen(k, w) { einst[k] = w; einstSpeichern(); },
  schirm: () => schirm,
  speichern: (jetzt = false) => { if (speicher && stand) speicher.sichern(stand, jetzt); },
  zeige: name => zeige(name),
  pause: () => pauseZeigen(),
  gefechtBeginnen(uids) {
    const z = stand.feldzug, g = Kampf.neuesGefecht(z, uids);
    z.phase = 'gefecht';
    zeige('gefecht');
    Kampf.starten(g, { onEnde: gefechtEnde });
    z.gefecht = Kampf.sichern(); ctx.speichern(true);
  },
  gefechtFortsetzen() {
    const z = stand.feldzug;
    let g = null;
    try { g = Kampf.fortsetzen(z.gefecht); } catch (e) { console.warn('[Wisp] Gefecht nicht lesbar', e); }
    if (!g) { z.gefecht = null; z.phase = 'vorbereiten'; ctx.speichern(true); Lager.lagerZeigen(); return; }
    zeige('gefecht');
    Kampf.starten(g, { onEnde: gefechtEnde });
  },
  // Während man in der Vorbereitung wählt: Gelände und Figuren des Gefechts schon im Hintergrund bauen
  gefechtVorwaermen(uids) {
    const z = stand?.feldzug; if (!z?.knoten?.gegner || !uids.length) return;
    spaeter('gefecht|' + z.knoten.seed + '|' + uids.join(','), () => {
      if (stand?.feldzug !== z || z.phase !== 'vorbereiten') return;
      const g = Kampf.neuesGefecht(z, uids);
      buehne.vorwaermen(g.figuren.filter(f => f.c >= 0).map(f => ({ id: f.id, ausr: f.ausr, unter: f.unter, team: f.team })), g.felder);
    }, true);
  },
  gefechtGesichert() {
    const z = stand?.feldzug; if (!z || z.phase !== 'gefecht') return;
    z.gefecht = Kampf.sichern(); ctx.speichern();
  },
};
Lager.init(ctx);
Kampf.init(ctx);
if (new URLSearchParams(location.search).has('test')) window.wisp = { ctx, Kampf, Lager };

function gefechtEnde(g) {
  const z = stand.feldzug;
  const bericht = gefechtAuswerten(z, g);
  bericht.aufstiege = rufGeben(stand.meta, z, bericht.rufXp || 0);
  bericht.ruf = { ...rufVon(stand.meta) };
  z.gefecht = null;
  stand.meta.gefechte++;
  if (bericht.sieg) stand.meta.gewonnen++;
  try { statGefecht(stand.meta, z, g, bericht); } catch (e) { console.warn('[Wisp] Statistik', e); }
  ctx.speichern(true);
  Kampf.beenden();
  Lager.lagerZeigen();
  Lager.ergebnisZeigen(bericht);
}

// ---------- Schirme ----------
const SCHIRME = ['start', 'menue', 'welt', 'neu', 'lager', 'karte', 'gefecht'];
function zeige(name) {
  schirm = name;
  if (name !== 'start' && name !== 'menue') falleSetzen();
  for (const s of SCHIRME) $('s-' + s).hidden = s !== name;
  // Anmelden und Menü liegen auf dem Kartentisch (CSS), das 3D-Feld läuft nur im Gefecht
  const deck = name === 'start' || name === 'menue', dreiD = name === 'gefecht';
  document.body.classList.toggle('deck', deck);
  document.body.classList.toggle('gefecht', name === 'gefecht');
  $('welt').style.visibility = dreiD ? '' : 'hidden';
  document.querySelector('.ueber').style.visibility = dreiD ? '' : 'hidden';
  if (deck) document.documentElement.style.removeProperty('--rubrik');
  if (name === 'menue') menueMalen(); else if (name === 'start') einpassen();
  if (name !== 'welt') weltVerlassen();
  // Im Menü schon vorbereiten, was als Nächstes kommt: das Lager des laufenden Feldzugs, die Bilder der Ausrüstung,
  // und nach kurzer Ruhe die große Weltkarte
  if (name === 'menue') { Lager.vorladen(); setTimeout(() => { if (schirm === 'menue') weltVorladen(); }, 2500); }
  buehne.kino(false);
  if (!dreiD && Kampf.aktiv()) Kampf.beenden();
  randSetzen();
}
function randSetzen() {
  const b = innerWidth, h = innerHeight, schmal = b < 760;
  if (schirm === 'gefecht') buehne.setzeRand(schmal ? { oben: 70, unten: 150, links: 6, rechts: 6 } : b >= 1100 ? { oben: 74, unten: 118, links: 330, rechts: 24 } : { oben: 74, unten: 130, links: 20, rechts: 20 });
  else buehne.setzeRand(schmal ? { oben: h * 0.5, unten: 10, links: 6, rechts: 6 } : { oben: 30, unten: 30, links: b * 0.44, rechts: 20 });
  Kampf.hud();
}
addEventListener('resize', randSetzen);

// ---------- Hauptschleife ----------
function schleife(ms) {
  if (schirm === 'gefecht') Kampf.tick(ms / 1000);
  requestAnimationFrame(schleife);
}
requestAnimationFrame(schleife);

// ---------- Anmelden ----------
let anmeldeModus = 'anmelden';
document.querySelectorAll('.umschalter-knopf').forEach(b => b.onclick = () => {
  anmeldeModus = b.dataset.modus;
  document.querySelectorAll('.umschalter-knopf').forEach(x => { x.classList.toggle('aktiv', x === b); x.setAttribute('aria-selected', x === b); });
  $('anmelde-knopf').textContent = anmeldeModus === 'neu' ? 'Konto anlegen' : 'Anmelden';
  $('anmelde-form').passwort.autocomplete = anmeldeModus === 'neu' ? 'new-password' : 'current-password';
  $('anmelde-fehler').textContent = '';
});
$('anmelde-form').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), pw = f.passwort.value, fehler = $('anmelde-fehler');
  const nf = server.nameFehler(name, anmeldeModus === 'neu');
  if (nf) { fehler.textContent = nf; return; }
  if (pw.length < 4) { fehler.textContent = 'Das Passwort braucht mindestens 4 Zeichen.'; return; }
  const k = $('anmelde-knopf'); k.disabled = true; fehler.textContent = '';
  try {
    const sp = anmeldeModus === 'neu' ? await server.registrieren(name, pw) : await server.anmelden(name, pw);
    await eingeloggt(sp);
  } catch (err) { fehler.textContent = err.message; }
  finally { k.disabled = false; }
};
$('gast-los').onclick = () => eingeloggt({ id: 'gast', name: 'Gast', gast: true });
async function eingeloggt(sp, ort = null) {
  ich = sp;
  stand = await laden(ich);
  speicher = new Speicher(ich);
  // Gespeicherte Bilder der Ausrüstung kurz abwarten, dann muss das Lager nichts nachrendern
  if (ort) await Promise.race([teileGespeichert, new Promise(r => setTimeout(r, 600))]);
  if (ort && ortHerstellen(ort)) return;
  zeige('menue');
}

// ---------- Neu laden: dorthin zurück, wo man war ----------
// Gemerkt wird je Tab (sessionStorage): Neu laden landet an derselben Stelle, ein neuer Tab im Menü.
// Beim Verlassen der Seite wird der Spielstand sofort gesichert (im Browser, die Cloud folgt).
const ORT = 'wisp.ort';
function ortMerken() {
  if (!ich || !schirm || schirm === 'start') return;
  const ort = { schirm, gast: !!ich.gast, id: ich.id, zeit: Date.now() };
  try {
    if (schirm === 'lager') ort.lager = Lager.lagerOrt();
    else if (schirm === 'neu') ort.neu = Lager.neuOrt();
    else if (schirm === 'welt') ort.welt = weltOrt();
    else if (schirm === 'gefecht') ort.ansicht = { ...buehne.ansichtSoll };
    sessionStorage.setItem(ORT, JSON.stringify(ort));
  } catch { /* gesperrt: dann eben ins Menü */ }
}
function ortLesen() {
  try { const o = JSON.parse(sessionStorage.getItem(ORT)); return o && Date.now() - o.zeit < 12 * 3600e3 ? o : null; } catch { return null; }
}
function ortVergessen() { try { sessionStorage.removeItem(ORT); } catch { /* egal */ } }
// Liefert false, wenn es den Ort nicht mehr gibt (dann ins Menü)
function ortHerstellen(o) {
  if (o.id !== ich.id) return false;
  const z = stand.feldzug;
  switch (o.schirm) {
    case 'lager': case 'gefecht':
      if (!z) return false;
      Lager.lagerHerstellen(o.lager || {});
      if (schirm === 'gefecht' && o.ansicht) buehne.ansichtSetzen(o.ansicht);
      return true;
    case 'karte':
      if (!z || z.phase !== 'lager') { if (z) { Lager.lagerZeigen(); return true; } return false; }
      Lager.karteZeigen(); return true;
    case 'welt': zeige('welt'); weltZeigen(o.welt); return true;
    case 'neu': Lager.neuStarten(o.neu); return true;
    default: return false;
  }
}
// cloud: auch gleich in die Cloud (beim Verlassen der Seite); beim bloßen Tab-Wechsel nur im Browser, die Cloud wie üblich
function seiteVerlassen(cloud) {
  if (!ich || !stand) return;
  if (schirm === 'gefecht') ctx.gefechtGesichert();
  if (speicher) speicher.sichern(stand, cloud);
  ortMerken();
}
addEventListener('pagehide', () => seiteVerlassen(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) seiteVerlassen(false); });

// ---------- Menü ----------
const LAGE = { lager: 'im Lager', vorbereiten: 'vor dem Gefecht', gefecht: 'mitten im Gefecht', haendler: 'beim Händler', lazarett: 'im Lazarett', ereignis: 'unterwegs', ende: 'am Ende' };
function roemisch(n) {
  let s = '';
  for (const [w, z] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= w) { s += z; n -= w; }
  return s;
}
// "heute gespielt", "gestern gespielt", "vor 3 Tagen gespielt"; ohne Zeitstempel nichts
function vorWann(iso) {
  const t = Date.parse(iso || '');
  if (!t || t < 1e12) return '';
  const tage = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  return tage <= 0 ? 'heute gespielt' : tage === 1 ? 'gestern gespielt' : tage < 30 ? `vor ${tage} Tagen gespielt` : '';
}
function menueMalen() {
  const z = stand?.feldzug;
  $('m-weiter').hidden = !z;
  $('m-erster').hidden = !!z;   // ohne Spielstand: die Karte "Feldzug beginnen" statt Weiterspielen
  $('m-neu').hidden = !z;       // ... und "Neuer Feldzug" fällt aus der Liste, weil die Karte dasselbe tut
  if (z) {
    const u = UNTER[z.unter], lage = LAGE[z.phase] || 'unterwegs', zuletzt = vorWann(stand.gespeichert), n = z.bande?.length || 0;
    $('m-weiter').style.setProperty('--banner', `url("${new URL(`bilder/banner/${z.unter}.webp`, document.baseURI).href}")`);  // absolut, sonst löst die Variable relativ zu css/ auf
    $('m-weiter-auge').innerHTML = 'Laufender Feldzug' + (zuletzt ? `<span class="wk-zuletzt"> · ${zuletzt}</span>` : '');
    $('m-weiter-text').innerHTML = `<em>${esc(u.name)}</em><span>Akt ${roemisch(z.akt)} · ${lage} · ${n} in der Bande</span>`;
    $('m-weiter-akte').innerHTML = [1, 2, 3].map(a => `<i class="${a < z.akt ? 'da' : a === z.akt ? 'jetzt' : ''}"></i>`).join('');
    $('m-weiter').setAttribute('aria-label', `Weiterspielen: ${u.name}, Akt ${z.akt}, ${lage}, ${n} in der Bande`);
  }
  rufPlakette();
  einpassen();
  setTimeout(() => waehle(z ? $('m-weiter') : $('m-erster')), 50);
}
// Menü und Anmeldung sollen auf normalen Bildschirmen nie scrollen: vorher nachrechnen, ob alles passt.
// Erst wird es enger, dann notfalls etwas kleiner. Auf Handys darf es scrollen.
function einpassen() {
  for (const s of [$('s-menue'), $('s-start')]) {
    if (s.hidden) continue;
    const sp = s.querySelector('.deck-spalte');
    s.classList.remove('dicht', 'dichter'); sp.style.zoom = ''; sp.style.minHeight = '';
    if (innerWidth <= 760 || s.scrollHeight <= s.clientHeight + 1) continue;
    s.classList.add('dicht');
    if (s.scrollHeight <= s.clientHeight + 1) continue;
    s.classList.add('dichter');
    if (s.scrollHeight <= s.clientHeight + 1) continue;
    const f = Math.max(0.7, s.clientHeight / s.scrollHeight);
    sp.style.zoom = f.toFixed(3); sp.style.minHeight = (100 / f).toFixed(2) + '%';
    if (s.scrollHeight > s.clientHeight + 1) sp.style.minHeight = '';
  }
}
addEventListener('resize', einpassen);
document.fonts?.ready.then(einpassen);
$('m-weiter').onclick = () => Lager.lagerZeigen();
$('m-neu').onclick = async () => {
  if (stand.feldzug && !await frage('Dein laufender Feldzug geht dabei verloren. Trotzdem neu anfangen?', 'Neu anfangen', true)) return;
  stand.feldzug = null; ctx.speichern(true);
  Lager.neuStarten();
};
$('m-erster').onclick = () => $('m-neu').click();
$('m-welt').onclick = () => { zeige('welt'); weltZeigen(); };
$('m-anleitung').onclick = () => anleitungZeigen();
$('m-einstellungen2').onclick = () => einstellungenZeigen();
// Ein einziger Auswahlzustand: .an folgt Maus und Tastatur, und die Maus setzt auch den Fokus,
// damit Enter immer den Punkt öffnet, der leuchtet.
const befehle = () => [...document.querySelectorAll('#s-menue .befehl')].filter(b => !b.hidden);
function waehle(b) {
  if (!b || schirm !== 'menue') return;
  for (const x of document.querySelectorAll('#s-menue .befehl')) x.classList.toggle('an', x === b);
  if (document.activeElement !== b) b.focus({ preventScroll: true });
}
document.querySelectorAll('#s-menue .befehl').forEach(b => {
  b.addEventListener('mouseenter', () => waehle(b));
  b.addEventListener('focus', () => waehle(b));
});
// Nichts lässt sich per Doppelklick oder Ziehen markieren, außer in Eingabefeldern
addEventListener('selectstart', e => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); });
// Die Tab-Taste springt nicht durch Knöpfe und Felder. Nur in Formularen mit Eingabefeldern,
// etwa beim Anmelden, darf sie von Feld zu Feld gehen.
addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const form = e.target.closest?.('form');
  if (form && form.querySelector('input, textarea, select')) return;
  e.preventDefault();
}, true);
// Pfeiltasten oder W/S wählen, Enter oder Leertaste öffnen, N/K/R springen direkt zu den Punkten
const KUERZEL = { n: 'm-neu', k: 'm-welt', r: 'm-anleitung', p: 'm-ruf' };
addEventListener('keydown', e => {
  if (schirm !== 'menue' || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 's') {
    const liste = befehle(), i = liste.indexOf(document.activeElement), runter = k === 'ArrowDown' || k === 's';
    e.preventDefault();
    waehle(liste[(i + (runter ? 1 : -1) + liste.length) % liste.length]);
    return;
  }
  if (k === 'Enter' || k === ' ') {
    const b = document.activeElement?.closest?.('#s-menue .befehl') || befehle().find(x => x.classList.contains('an'));
    if (b) { e.preventDefault(); b.click(); }
    return;
  }
  let b = $(KUERZEL[e.key.toLowerCase()]);
  if (b?.hidden && b.id === 'm-neu') b = $('m-erster');
  if (b && !b.hidden) { e.preventDefault(); waehle(b); b.click(); }
});
$('m-ruf').onclick = () => profilZeigen();
function rufPlakette() {
  const r = rufVon(stand.meta), bedarf = rufBedarf(r.stufe), oben = r.stufe >= MAX_STUFE;
  const anteil = oben ? 100 : Math.round(r.xp / bedarf * 100);
  const naechst = titelAb(r.stufe);
  $('m-ruf').innerHTML = rufSiegelHtml(r.stufe)
    + `<span class="ruf-wer">${esc(ich?.gast ? 'Gast' : ich?.name || '')}<span>Profil ansehen</span></span>`
    + `<b>${esc(titelVon(r.stufe))}<small>Ruf-Stufe ${r.stufe}</small></b>`
    + `<span class="ruf-balken"><i style="width:${anteil}%"></i></span>`
    + `<span class="ruf-rest"><span>${oben ? 'Die höchste Stufe' : `noch ${bedarf - r.xp} Ruf bis Stufe ${r.stufe + 1}`}</span>${naechst ? `<span>${esc(titelVon(naechst))} ab Stufe ${naechst}</span>` : ''}</span>`;
}
// Das Abzeichen der Ruf-Stufe (Plakette im Menü, Profil)
const rufSiegelHtml = stufe => `<span class="ruf-siegel">${rufZeichen(stufe)}</span>`;
// Ab welcher Stufe der nächste Titel kommt (oder null)
function titelAb(stufe) {
  for (let s = stufe + 1; s <= MAX_STUFE; s++) if (titelVon(s) !== titelVon(stufe)) return s;
  return null;
}
// Version und "Neu in dieser Version" auf dem Deckblatt
document.querySelectorAll('[data-version]').forEach(x => x.textContent = 'Version ' + VERSION);
document.querySelectorAll('[data-neues]').forEach(k => k.onclick = () => neuesZeigen());
function rufZeigen(zurueck = null) {
  const r = rufVon(stand.meta), d = $('d-ruf'), z = stand.feldzug, bedarf = rufBedarf(r.stufe), oben = r.stufe >= MAX_STUFE;
  const anteil = oben ? 1 : r.xp / bedarf, fortschritt = (r.stufe - 1 + anteil) / (MAX_STUFE - 1);
  const stufen = [];
  for (let s = 1; s <= MAX_STUFE; s++) {
    const b = belohnung(s), gross = meilenstein(s), cls = ['rp-stufe', gross ? 'gross' : '', r.stufe >= s ? 'erreicht' : '', r.stufe + 1 === s ? 'naechste' : '', r.stufe === s ? 'jetzt' : ''].join(' ');
    stufen.push(`<div class="${cls}" style="left:${(s - 1) / (MAX_STUFE - 1) * 100}%"><span class="rp-punkt">${gross ? rufZeichen(s, { mitZahl: false }) : s}</span>${gross ? `<span class="rp-zahl">${s}</span>` : ''}${s > 1 ? `<span class="rp-lohn">${blut(b.blut)}</span>` : ''}${b.titel ? `<span class="rp-titel">${esc(b.titel)}</span>` : ''}</div>`);
  }
  // Die sieben Ränge: geschafft, jetzt, noch vor dir
  const raenge = RAENGE.map(x => {
    const zustand = r.stufe > x.bis ? 'erreicht' : r.stufe >= x.ab ? 'jetzt' : 'kommt';
    return `<div class="rr-rang ${zustand}">${rufZeichen(x.ab, { mitZahl: false })}<b>${esc(x.titel)}</b><small>${x.ab === x.bis ? `Stufe ${x.ab}` : `Stufe ${x.ab} bis ${x.bis}`}</small></div>`;
  }).join('');
  // nächster Meilenstein
  let ms = r.stufe + 1; while (ms <= MAX_STUFE && !meilenstein(ms)) ms++;
  const naechste = !oben ? belohnung(r.stufe + 1) : null, msB = ms <= MAX_STUFE ? belohnung(ms) : null;
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button>
    <div class="ruf-kopf"><span class="ruf-siegel">${rufZeichen(r.stufe)}</span><div class="ruf-kopf-text"><small>Dein Ruf</small><h2>${esc(titelVon(r.stufe))}</h2>
      <p>Ruf-Stufe ${r.stufe}${!oben ? ` · noch ${bedarf - r.xp} Ruf bis Stufe ${r.stufe + 1}` : ', die höchste'}</p>
      <span class="ruf-balken"><i style="width:${Math.round(anteil * 100)}%"></i></span>
      <p class="hinweis">Insgesamt ${zahl(r.gesamt || 0)} Ruf gesammelt</p></div></div>
    <div class="ruf-raenge">${raenge}</div>
    <div class="ruf-ziele">
      ${naechste ? `<div class="ruf-ziel"><small>Nächste Stufe</small><b>Stufe ${r.stufe + 1}</b><span>${blut(naechste.blut)}${naechste.titel ? ` und der Rang ${esc(naechste.titel)}` : ''}</span></div>` : ''}
      ${msB && ms !== r.stufe + 1 ? `<div class="ruf-ziel gross">${rufZeichen(ms, { mitZahl: false })}<div><small>Nächster Rang</small><b>${esc(msB.titel || '')}</b><span>ab Stufe ${ms}, dazu ${blut(msB.blut)}</span></div></div>` : ''}
      ${stand.meta.vorrat ? `<div class="ruf-ziel"><small>Im Vorrat</small><b>${blut(stand.meta.vorrat)}</b><span>kommen mit dem nächsten Feldzug</span></div>` : ''}
    </div>
    <h3 class="ruf-h">Alle Stufen</h3>
    <div class="ruf-pfad"><div class="ruf-spur"><span class="rp-linie"><i style="width:${fortschritt * 100}%"></i></span>${stufen.join('')}</div></div>
    <p class="hinweis" style="margin-top:6px">Ruf gibt es in jedem Gefecht: für Siege, Punkte und Gebiet, für jeden niedergestreckten Gegner und für erfüllte Aufträge. Jede Stufe bringt einen Blutstein, jede fünfte drei und einen neuen Rang mit eigenem Abzeichen.</p>
    ${z?.auftraege ? `<h3 style="margin-top:16px">Aufträge im ${z.akt}. Akt</h3>${auftraegeHtml(z)}` : ''}
    <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Schließen</button></div>`;
  d.onclose = () => { if (zurueck) zurueck(); };
  dialogAuf(d);
  const pfad = d.querySelector('.ruf-pfad'), jetzt = d.querySelector('.rp-stufe.jetzt');
  if (pfad && jetzt) pfad.scrollLeft = jetzt.offsetLeft - pfad.clientWidth / 2 + 40;
}
// Abmelden: sofort zur Anmeldeseite (Reiter „Anmelden“, Passwort leer), Speichern und Abmelden laufen danach
async function abmelden() {
  const sp = speicher, st = stand, gast = ich?.gast;
  ich = null; stand = null; speicher = null;
  ortVergessen();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  document.querySelector('.umschalter-knopf[data-modus="anmelden"]')?.click();
  const f = $('anmelde-form'); if (f) { f.passwort.value = ''; $('anmelde-fehler').textContent = ''; }
  zeige('start');
  try { if (sp && st) await Promise.race([sp.sichern(st, true), new Promise(r => setTimeout(r, 5000))]); } catch { /* lokal ist gesichert */ }
  if (!gast) await server.abmelden();
}
$('w-zurueck').onclick = () => zeige('menue');

// ---------- Pause ----------
function pauseZeigen() {
  const d = $('d-pause');
  d.querySelectorAll('[data-aktion]').forEach(b => b.onclick = () => {
    const a = b.dataset.aktion;
    d.close();
    if (a === 'anleitung') anleitungZeigen();
    if (a === 'einstellungen') einstellungenZeigen();
    if (a === 'menue') { ctx.gefechtGesichert(); ctx.speichern(true); zeige('menue'); }
    if (a === 'aufgeben') aufgeben();
  });
  d.querySelector('[data-aktion="aufgeben"]').hidden = !stand?.feldzug;
  dialogAuf(d);
}
$('g-menue').onclick = () => pauseZeigen();
// Esc: im Feldzug und im Kampf das Pausenmenü, sonst die Einstellungen (offene Fenster schließt Esc von selbst)
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (schirm === 'start') return;
  e.preventDefault();
  if (schirm === 'lager' && Lager.amWagen()) Lager.zumPlatz();
  else if (['lager', 'karte', 'gefecht'].includes(schirm)) pauseZeigen(); else einstellungenZeigen();
});
// Zurück-Taste des Browsers und der Maus: erst Fenster schließen, dann einen Schritt im Spiel zurück
function zurueck() {
  const offen = [...document.querySelectorAll('dialog[open]')].pop();
  if (offen) { const ev = new Event('cancel', { cancelable: true }); offen.dispatchEvent(ev); if (!ev.defaultPrevented) offen.close(); return true; }
  if (schirm === 'gefecht') { pauseZeigen(); return true; }
  if (schirm === 'neu') { $('n-zurueck').click(); return true; }
  if (schirm === 'lager' && Lager.amWagen()) { Lager.zumPlatz(); return true; }
  if (schirm === 'welt' || schirm === 'lager') { zeige('menue'); return true; }
  if (schirm === 'karte') { Lager.lagerZeigen(); return true; }
  return false; // im Hauptmenü darf man die Seite verlassen
}
history.replaceState({ wisp: 'basis' }, '');
function falleSetzen() { if (history.state?.wisp !== 'falle') history.pushState({ wisp: 'falle' }, ''); }
addEventListener('popstate', () => { if (zurueck()) falleSetzen(); });

// ---------- Einstellungen ----------
let hinweiseFrisch = false; // nach „Von vorn“ zeigt das Fenster, dass es geklappt hat
function einstellungenZeigen() {
  const d = $('d-einstellungen');
  d.onclose = () => { hinweiseFrisch = false; };
  const seg = (key, werte) => `<span class="segment">${werte.map(([w, t]) => `<button data-k="${key}" data-w="${w}" class="${String(einst[key]) === String(w) ? 'an' : ''}">${t}</button>`).join('')}</span>`;
  const zeile = (titel, info, rechts) => `<div class="einst-zeile"><span class="einst-name">${titel}${info ? `<small>${info}</small>` : ''}</span>${rechts}</div>`;
  const gruppe = (titel, inhalt) => `<section class="einst-gruppe"><h3>${titel}</h3>${inhalt}</section>`;
  const m = stand?.meta;
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Einstellungen</h2>
    ${gruppe('Darstellung',
      zeile('Schriftgröße', 'Für alle Texte im Spiel', seg('groesse', [['klein', 'Klein'], ['normal', 'Normal'], ['gross', 'Groß']])))}
    ${gruppe('Gefecht',
      zeile('Tempo', 'Wie schnell Figuren laufen und Würfe ablaufen', seg('tempo', [['normal', 'Normal'], ['schnell', 'Schnell']])) +
      zeile('Würfel zeigen', 'Jeden Wurf mit seinen Würfeln einblenden', seg('wuerfel', [['true', 'An'], ['false', 'Aus']])) +
      zeile('Wucht bei Treffern', 'Kurzes Wackeln und ein Schwarz-Weiß-Bild bei harten Treffern', seg('wackeln', [['true', 'An'], ['false', 'Aus']])) +
      zeile('Deine Würfel', `${esc(wuerfelDesign(einst.wuerfelDesign).name)}. Acht Designs, alle frei wählbar.`, '<button class="knopf klein" id="e-wuerfel">Auswählen</button>') +
      zeile('Hinweise', 'Kurze Tipps, was gerade zu tun ist', seg('hinweise', [['true', 'An'], ['false', 'Aus']])) +
      zeile('Hinweise von vorn', hinweiseFrisch ? 'Erledigt: Sie kommen beim nächsten Gefecht wieder.' : 'Alle Tipps beim nächsten Gefecht noch einmal zeigen', `<button class="knopf klein" id="e-hinweise" ${hinweiseFrisch ? 'disabled' : ''}>${hinweiseFrisch ? 'Zurückgesetzt' : 'Von vorn'}</button>`))}
    ${gruppe('Klang',
      zeile('Effekt-Töne', 'Hiebe, Schüsse, Würfel. Musik gibt es keine.', seg('toene', [['true', 'An'], ['false', 'Aus']])) +
      zeile('Lautstärke', '', `<span class="einst-regler${einst.toene === false ? ' aus' : ''}"><input type="range" id="e-laut" min="0" max="100" step="5" value="${Math.round((einst.lautstaerke ?? 0.5) * 100)}" aria-label="Lautstärke"><output id="e-laut-wert">${Math.round((einst.lautstaerke ?? 0.5) * 100)} %</output></span>`))}
    ${ich ? gruppe('Konto',
      zeile(esc(ich.gast ? 'Als Gast unterwegs' : `Angemeldet als ${ich.name}`), ich.gast ? 'Mit einem Konto bleibt dein Spielstand auch auf anderen Geräten.' : '', `<button class="knopf klein" id="e-abmelden">${ich.gast ? 'Anmelden' : 'Abmelden'}</button>`) +
      (m ? zeile('Dein Profil', m.gefechte ? `${m.gewonnen} von ${m.gefechte} Gefechten gewonnen. Ruf, Würfel und alle Zahlen` : 'Ruf, Würfel und deine Zahlen aus allen Feldzügen', '<button class="knopf klein" id="e-profil">Ansehen</button>') : '')) : ''}
    ${gruppe('Spiel', zeile(`Version ${esc(VERSION)}`, 'Alle Änderungen der letzten Versionen', '<button class="knopf klein" id="e-neues">Was ist neu?</button>'))}
    <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Fertig</button></div>`;
  if ($('e-abmelden')) $('e-abmelden').onclick = () => { d.close(); abmelden(); };
  $('e-neues').onclick = () => { d.close(); neuesZeigen(); };
  if ($('e-profil')) $('e-profil').onclick = () => { d.close(); profilZeigen(einstellungenZeigen); };
  $('e-wuerfel').onclick = () => { d.close(); wuerfelWahlZeigen(einstellungenZeigen); };
  $('e-hinweise').onclick = () => { hinweiseZuruecksetzen(); einst.hinweise = true; einstSpeichern(); hinweiseFrisch = true; einstellungenZeigen(); };
  const laut = $('e-laut');
  laut.oninput = () => { einst.lautstaerke = laut.value / 100; $('e-laut-wert').textContent = laut.value + ' %'; wirkungAnwenden(); };
  laut.onchange = () => { einstSpeichern(); klangProbe(); };
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k, w = b.dataset.w;
    einst[k] = w === 'true' ? true : w === 'false' ? false : w;
    einstSpeichern(); einstellungenZeigen();
    if (k === 'toene' && einst.toene) klangProbe();
  });
  dialogAuf(d);
}
// Drei Würfel, die zwei höchsten zählen: so ist auch das Ausdunkeln zu sehen
function probewurf(brett, id) {
  const w = [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6)), i = [0, 1, 2].sort((a, b) => w[a] - w[b]);
  brett?.werfen({ werte: w, behalten: [i[1], i[2]], design: id, krit: w[i[1]] === 6 && w[i[2]] === 6, patzer: w[i[1]] === 1 && w[i[2]] === 1 });
}
// Würfel wählen: oben ein Probewurf mit dem gewählten Design, darunter alle acht zur Wahl
let wahlBrett = null;
function wuerfelWahlZeigen(zurueck = null) {
  const d = $('d-wuerfel'), akt = () => wuerfelDesign(einst.wuerfelDesign);
  if (!d.dataset.gebaut) {
    d.dataset.gebaut = '1';
    d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Deine Würfel</h2>
      <p class="wd-text">Alle Würfel stehen dir frei. Dein Satz rollt bei jedem Wurf im Gefecht.</p>
      <div class="wd-buehne"><div class="wurf-brett"><canvas></canvas><div class="wurf-zahlen"></div></div>
        <div class="wd-info"><b id="wd-name"></b><span id="wd-beschr"></span><button class="knopf klein" id="wd-werfen">Noch einmal werfen</button></div></div>
      <div class="wd-raster">${DESIGNS.map(x => `<button class="wd-karte" data-id="${x.id}"><span class="wd-bild"></span><b>${esc(x.name)}</b></button>`).join('')}</div>
      <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Fertig</button></div>`;
    try { wahlBrett = new Wuerfelbrett(d.querySelector('canvas'), d.querySelector('.wurf-zahlen')); } catch { d.querySelector('.wd-buehne .wurf-brett').hidden = true; }
  }
  const werfen = () => probewurf(wahlBrett, akt().id);
  const malen = () => {
    const x = akt();
    $('wd-name').textContent = x.name; $('wd-beschr').textContent = x.text; d.querySelector('.wd-info').style.setProperty('--akzent', x.akzent);
    d.querySelectorAll('.wd-karte').forEach(k => k.classList.toggle('an', k.dataset.id === x.id));
  };
  d.querySelectorAll('.wd-karte').forEach(k => k.onclick = () => { einst.wuerfelDesign = k.dataset.id; einstSpeichern(); malen(); werfen(); });
  $('wd-werfen').onclick = werfen;
  d.onclose = () => { wahlBrett?.ruhen(); if (zurueck) zurueck(); };
  malen(); dialogAuf(d);
  requestAnimationFrame(() => {
    werfen();
    // Vorschaubilder erst nach dem Öffnen erzeugen, das Fenster ist sofort da
    setTimeout(() => {
      const bilder = vorschauBilder();
      d.querySelectorAll('.wd-karte').forEach(k => { const b = k.querySelector('.wd-bild'); if (bilder[k.dataset.id] && !b.firstChild) b.innerHTML = `<img src="${bilder[k.dataset.id]}" alt="">`; });
    }, 60);
  });
}
// ---------- Profil ----------
// Wer man ist (Name, Ruf), die eigenen Würfel mit ihrer Bilanz, dann alle Zahlen aus den Feldzügen
let profilBrett = null;
function profilZeigen(zurueck = null) {
  if (!stand) return;
  const d = $('d-profil'), meta = stand.meta, s = statVon(meta), r = rufVon(meta), bedarf = rufBedarf(r.stufe), oben = r.stufe >= MAX_STUFE;
  const anteil = oben ? 100 : Math.round(r.xp / bedarf * 100), x = wuerfelDesign(einst.wuerfelDesign);
  if (profilBrett) { profilBrett.ruhen(); profilBrett.weg?.(); profilBrett = null; }
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button>
    <header class="pf-kopf">
      <button class="pf-siegel" id="pf-ruf" title="Ruf und Belohnungen">${rufSiegelHtml(r.stufe)}</button>
      <div class="pf-wer"><small>${ich?.gast ? 'Als Gast unterwegs' : 'Dein Profil'}</small><h2>${esc(ich?.gast ? 'Gast' : ich?.name || 'Du')}</h2>
        <span class="pf-titel">${esc(titelVon(r.stufe))} · Ruf-Stufe ${r.stufe}</span>
        <span class="ruf-balken"><i style="width:${anteil}%"></i></span>
        <span class="pf-rest">${oben ? 'Die höchste Stufe' : `noch ${bedarf - r.xp} Ruf bis Stufe ${r.stufe + 1}`}<button class="textknopf" id="pf-ruf2">Ruf und Belohnungen</button></span></div>
    </header>
    <div class="pf-raster">
      <div class="pf-spalte"><section class="pf-block pf-wuerfel" style="--akzent:${x.akzent}">
        <h3>Deine Würfel<span>${esc(x.name)}</span></h3>
        <div class="wurf-brett"><canvas></canvas><div class="wurf-zahlen"></div></div>
        <div class="pf-wknoepfe"><button class="knopf klein" id="pf-werfen">Werfen</button><button class="knopf klein leise" id="pf-wechseln">Würfel wechseln</button></div>
        ${wuerfelWerteHtml(s)}
      </section>
      <section class="pf-block"><h3>Letzte Gefechte<span>neueste rechts</span></h3>${verlaufHtml(s)}</section></div>
      <section class="pf-block pf-bilanz"><h3>Bilanz</h3>${bilanzHtml(meta, s)}${heldenHtml(s)}</section>
    </div>
    <section class="pf-block pf-bandenliste"><h3>Banden<span>${Object.keys(meta.rubriken || {}).length} mit Feldzug-Sieg</span></h3>${bandenHtml(meta, s)}</section>
    <p class="hinweis pf-seit">${seitHtml(s)}</p>
    <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Schließen</button></div>`;
  try { profilBrett = new Wuerfelbrett(d.querySelector('canvas'), d.querySelector('.wurf-zahlen')); } catch { d.querySelector('.pf-wuerfel .wurf-brett').hidden = true; $('pf-werfen').hidden = true; }
  const weiter = f => () => { d.onclose = null; d.close(); f(); };
  $('pf-werfen').onclick = () => probewurf(profilBrett, x.id);
  $('pf-wechseln').onclick = weiter(() => wuerfelWahlZeigen(() => profilZeigen(zurueck)));
  $('pf-ruf').onclick = $('pf-ruf2').onclick = weiter(() => rufZeigen(() => profilZeigen(zurueck)));
  d.onclose = () => { profilBrett?.ruhen(); if (zurueck) zurueck(); };
  dialogAuf(d);
  const held = d.querySelector('canvas[data-held]');
  if (held && s.held) portraet(held, s.held.id, s.held.ausr, s.held.unter, 'a', true);
  requestAnimationFrame(() => probewurf(profilBrett, x.id));
}
// Feldzug aufgeben: nur aus dem Pausenmenü, mit Rückfrage
async function aufgeben() {
  if (!stand?.feldzug) return;
  if (!await frage('Den Feldzug wirklich aufgeben? Die Bande und alles, was sie trägt, ist dann weg.', 'Aufgeben', true)) { pauseZeigen(); return; }
  stand.meta.feldzuege++; stand.feldzug = null; ctx.speichern(true); zeige('menue');
}

// ---------- Neu in dieser Version ----------
// Patchnotes: neueste Version zuerst. Ohne Datum: ältere Stände.
const PATCHNOTES = [
  { version: '2.13.3', datum: '07.12.2026', punkte: [
    ['Weiche Figuren', 'Kleidung, Körper und Helme sind jetzt weich schattiert statt kantig. Gelände und Requisiten bleiben, wie sie sind.'],
    ['Fahne über der Schulter', 'Die Fahnenstange des Reliquienträgers sitzt jetzt hinter der linken Schulter und wächst von vorn nicht mehr aus dem Kopf.'],
  ] },
  { version: '2.13.2', datum: '07.12.2026', punkte: [
    ['Die Karte auf dem Handy', 'Im Niemandsland passt die Karte jetzt hochkant und quer aufs Handy: hochkant die Karte oben und der Text darunter, quer der Text daneben, die Zeitleiste schmal am Rand. Ein Finger dreht die Karte, zwei Finger zoomen. Die Namen bleiben im Bild und liegen nicht mehr übereinander.'],
    ['Neue Startseite', 'Die Startseite zeigt jetzt das neue Spiel. Dieses Spiel liegt weiter unter klassik.html, die Karte des Niemandslands auch einzeln unter karte.html.'],
  ] },
  { version: '2.13.1', datum: '07.12.2026', punkte: [
    ['Neue Körper für alle', 'Alle Figuren stehen jetzt auf den neuen Körpern aus Blender, mit eigener Kleidung, Waffen und Griffen. Die alten Platzhalter-Figuren sind raus, im Gefecht, im Lager, beim Anwerben und auf den Bildern.'],
    ['Würfel ohne Ton', 'Die Würfel klappern nicht mehr. Die übrigen Effekt-Töne bleiben.'],
  ] },
  { version: '2.13.0', datum: '07.12.2026', punkte: [
    ['Elf neue Figuren', 'Jede Seite hat jetzt alle acht Klassen. Kirche: Ordenskundschafter (Fährte deckt Verborgene auf) und Exorzist (Austreibung). Kalifat: Grenzreiter (Schneller Überfall, danach löst er sich ohne Hieb), Gelehrter der Weisheit (Zeichenkreis schwächt Gegner) und Schreinhüter (Reliquie aufstellen stärkt Verbündete). Freistaat: Aufklärer (Aufnahme markiert ein Ziel), Feldarzt (Blutkonserve heilt 6) und Der Veränderte (Übermenschlich, ohne Aktion). Häretiker: Nachtgänger der Kluftmark (beginnt verborgen), Heilerin der Bewahrten (Falsche Heilung) und Bluttrinker (Marionette: ein gefallener Leib steht für zwei Runden auf seiner Seite auf). Die Namen sind vorläufig.'],
    ['Häretiker mit Heilerin', 'Die Häretiker haben zum ersten Mal einen Heiler. Ihre Wunden schließen sich schwarz.'],
    ['Zonen im Gefecht', 'Zeichenkreis und Reliquie stehen zwei Runden auf dem Feld und sind dort zu sehen. Wer in der eigenen Zone steht, hat mehr Willen.'],
    ['Gegner mit neuen Figuren', 'Gegnerbanden ziehen ihre Durchbruch- und Hilfsfiguren jetzt aus allen passenden Klassen und bringen so auch die neuen Figuren mit.'],
    ['Ausgeglichen nachgerechnet', 'Alle zwölf Banden liegen weiter zwischen knapp 40 und gut 60 % Siegen. Der Nachtmahr bekommt dafür 1 Leben mehr.'],
  ] },
  { version: '2.12.0', datum: '07.12.2026', punkte: [
    ['Wege und Talente', 'Jede Klasse hat zwei Wege mit je drei Talenten, zusammen 54. Der Feldherr befiehlt weiter, der Vorkämpfer reißt seine Leute mit, das Bollwerk baut Barrikaden, der Scharfschütze trifft weiter und kritischer, der Blutweg zahlt billiger mit Leben. Gelernte Talente stehen auf der Klassenkarte und im Gefecht bei der Figur.'],
    ['Neuer Aufstieg', 'Auf Stufe 2 wählst du einen Weg und bekommst sofort sein erstes Talent. Stufe 3 und 5 bringen wie bisher eine neue Fähigkeit und Kraft. Auf Stufe 4 und 6 nimmst du das nächste Talent oder +1 auf einen Wert.'],
    ['Erste Figur nach Klasse', 'Ein neuer Feldzug beginnt wie eine Charaktererschaffung: Rubrik, Bande, dann die Klasse. Das Spiel zeigt, wer sie in deiner Bande ist, was sie kann und welche Wege ihr offenstehen.'],
    ['Gegner mit Talenten', 'Erfahrene Gegnerbanden gehen ebenfalls einen Weg und nutzen ihre Talente.'],
    ['Alte Spielstände', 'Wer in einem laufenden Feldzug schon Stufe 2 oder mehr hat, darf seinen Weg jetzt nachträglich im Lager wählen. Offene Aufstiege von früher bleiben gültig.'],
  ] },
  { version: '2.11.1', datum: '07.12.2026', punkte: [
    ['Das Spiel heißt jetzt Ashveil', 'Der Arbeitstitel hat ausgedient. Titel, Schriftzug im Menü und Seitentitel tragen den neuen Namen. Ein eigenes Logo folgt.'],
  ] },
  { version: '2.11.0', datum: '07.12.2026', punkte: [
    ['Acht Klassen statt fünf Rollen', 'Jede Figur ist jetzt Anführer, Krieger, Berserker, Schurke, Schütze, Heiler, Magier oder Hexer. Bei Kirche und Kalifat heißt der Hexer Reliquienträger. Die Klasse steht überall, im Lager, beim Anwerben und im Gefecht.'],
    ['Kraft statt einmal pro Kampf', 'Fähigkeiten kosten jetzt Kraft, und die reicht für das ganze Gefecht. Jede Figur hat ihre eigene Fähigkeit und eine weitere ihrer Klasse, auf Stufe 3 und 5 kommt je eine dazu. Die Kraft kommt aus der Seite: Kerze, Siegel, Phiole oder Blutstropfen, jede mit einer kleinen eigenen Regel.'],
    ['Was jede Klasse ausmacht', 'Krieger halten fest, wer sich losreißt. Berserker sammeln Wut und schlagen damit härter zu. Schurken greifen aus dem Hinterhalt an. Schützen zielen besser, wenn sie stehen bleiben, und markieren Ziele. Heiler lösen beim Heilen auch Brand oder Blutung. Anführer stärken den Willen ihrer Leute. Hexer zahlen notfalls mit Blut, doch zu viel Verderbnis macht sie zum Gefäß.'],
    ['Neue Fähigkeiten', 'Unter anderem Vorrücken, Lebendes Banner, Herausfordern, Unbeugsam, Ansturm, Wirbelhieb, Verbergen, Schattenschritt, Feuer frei, Schutzwort, Choral, Strahl, Barriere, Fluch, Entfesselter Schlag und Pakt. Jede hat ihr eigenes Bild im Gefecht.'],
    ['Fähigkeiten wählen', 'Nach F (oder dem Knopf) stehen alle Fähigkeiten mit ihrem Preis unten in einer Leiste, mit den Tasten 1 bis 9 geht es schneller. Links in der Tafel siehst du Kraft, Wut und Verderbnis der Figur.'],
    ['Bande mit Klassen', 'Höchstens zwei derselben Klasse und ein Anführer je Bande. Die Leiste beim Anwerben zeigt, welche Klassen dir noch fehlen. Im Kreuzzug dürfen Schützen jetzt Langwaffen tragen. Standhaft der Kirche hängt jetzt an einem Heiler, Magier oder Reliquienträger.'],
    ['Gegner mit Klassen', 'Die Gegner nutzen alle Fähigkeiten und ihre Kraft, und spätere Banden kommen mit höherer Stufe. Sie stellen sich wieder ausgewogen auf (Front, Fernkampf, Durchbruch, Hilfe) und tragen keine Rüstung, die ihre Kraft kostet. Ihre Züge sind schneller berechnet als vorher.'],
    ['Ausgeglichen nachgerechnet', 'Über tausende Probegefechte liegen alle zwölf Banden jetzt zwischen 40 und 60 % Siegen. Dafür: Der Gezielte Schuss der Klasse macht +1 Schaden (der Musketier der Gemeinde bleibt bei +2), Kultist und Höllengefäß zahlen für ihre Fähigkeit 1 Kraft, der Besessene geht mit 2 Wut ins Gefecht, und der Hinterhalt durch einen Verbündeten neben dem Ziel gilt nur im Nahkampf (verborgen auch beim Schuss).'],
  ] },
  { version: '2.10.0', datum: '07.12.2026', punkte: [
    ['Bericht als Tafel der Bande', 'Nach dem Gefecht bekommt jede Figur ihre eigene Karte: Bild, Erfahrung mit Balken bis zur nächsten Stufe, und wer am Boden lag, zeigt seine zwei Würfel, die Summe auf der Skala und einen Stempel wie Verwundet oder Narbe.'],
    ['Woher jede Zahl kommt', 'Ruf steht als farbiger Balken da, aufgeteilt nach Sieg, niedergestreckten Gegnern, Punkten und Aufträgen. Taler sind als Posten aufgelistet, Erfahrung nach ihren Gründen, und die Würfelregel für Verwundungen steht gleich darunter.'],
    ['Blutstein als eigener Moment', 'Ein neuer Blutstein erscheint groß und frei als glühender Kristall, mit Herkunft und Vorrat. Beim Nehmen fliegt er oben in deinen Vorrat.'],
  ] },
  { version: '2.9.0', datum: '07.12.2026', punkte: [
    ['Zauber in Schichten', 'Fähigkeiten sehen jetzt nach echter Magie aus: Unter dem Wirkenden dreht sich ein Runenkreis, die Hand lädt sich auf, dann folgt der Zauber selbst. Der Schwefelstrahl brennt sich als Strahl ins Feld und reißt dort eine Feuersäule auf, Reizgas fliegt als Geschoss und platzt zur Giftfontäne, der Schwarze Atem legt eine Geisteraura mit Schädel um den Wirkenden, die Brandgranate wird zur Feuersäule mit Druckwelle.'],
    ['Blut, Segen und Donner', 'Blutschuld trifft als Blutgeschoss, Blut spritzt aus dem Opfer und fließt als Strom zum geheilten Verbündeten. Segen steigt als Lichtsäule auf und lässt Verbündete in der Nähe leuchten, die Donnerpredigt rollt als Schockwelle übers Feld, die Mauer aus Glauben legt eine goldene Aura um den Wirkenden, Heilungen steigen als Licht auf.'],
    ['Zauber-Töne', 'Aufladen, Strahl, Feuersäule, Geschoss, Einschlag, Gift, Aura, Segen und Donner haben eigene Töne, alle im Spiel erzeugt. Sie hören auf den Klang-Regler in den Einstellungen.'],
    ['Wundsalbe mit Bild', 'Die Wundsalbe hatte beim Händler kein eigenes Bild und zeigte stattdessen ein großes weißes Truhen-Zeichen. Sie ist jetzt eine offene Blechdose, und Ersatz-Zeichen bleiben künftig klein.'],
  ] },
  { version: '2.8.0', datum: '07.12.2026', punkte: [
    ['Treffer mit Wucht', 'Im Nahkampf holt die Figur aus, hält kurz in der Ausholbewegung und schlägt genau in dem Moment zu, in dem der Würfel steht. Die Klinge zieht eine helle Spur, das Ziel blitzt auf, Funken und Blut fliegen in Schlagrichtung, und der Getroffene wird ein Stück zurückgestoßen.'],
    ['Wackeln und Einschlag-Bild', 'Harte Treffer lassen das Bild kurz stocken und wackeln, kritische Treffer zeigen einen Augenblick lang ein Schwarz-Weiß-Bild. Wer das nicht mag: Einstellungen › Gefecht › Wucht bei Treffern.'],
    ['Effekt-Töne', 'Hiebe, Schüsse, Einschläge, Stürze, Explosionen und Würfel sind jetzt zu hören, alles im Spiel selbst erzeugt. Lautstärke und Aus-Schalter unter Einstellungen › Klang. Musik gibt es keine, und das Gefecht im Menü bleibt still.'],
    ['Feuer und Dunst im Bogen', 'Gaswerfer, Flammenwerfer und Gießkelle schießen ihre Ladung jetzt in einem Bogen, mit Funken und Rauch beim Aufschlag.'],
    ['Daneben', 'Geht ein Hieb daneben, tritt das Ziel sichtbar zur Seite, und man hört den Luftzug.'],
  ] },
  { version: '2.7.9', datum: '07.12.2026', punkte: [
    ['Weltkarte aufgeräumt', 'Der Bedienhinweis unter der Karte ist weg. Unten rechts auf der Karte sitzt jetzt der Knopf „Ausrichten“ (oder Taste 0), der Drehung, Neigung und Zoom wieder auf den Anfang stellt.'],
    ['Grenzen erst aus', 'Die Grenzen der Mächte sind beim Öffnen ausgeblendet und kommen erst mit dem Knopf „Grenzen“, dann auch mit ihrer Legende.'],
  ] },
  { version: '2.7.8', datum: '03.12.2026', punkte: [
    ['Mäntel, Umhänge und Kapuzen', 'Die neuen Figuren (noch im Testbetrieb) tragen jetzt richtig geschnittene Mäntel mit Stehkragen, Knopfreihen und Gürtel, lang oder bis unters Knie, dazu Umhänge mit Messingspangen und Kapuzen aus Sackleinen oder Leder. Sie liegen am Körper an und bewegen sich mit, statt kastig abzustehen.'],
  ] },
  { version: '2.7.7', datum: '03.12.2026', punkte: [
    ['Regeln neu', 'Die Regeln haben jetzt links Reiter für jedes Thema: Runde und Zug, Würfelproben, Nahkampf, Fernkampf, Schaden, Gelände, Siegen, Nach dem Kampf, Lager, Banden und Steuerung.'],
    ['Beispielkämpfe', 'Bei den meisten Themen läuft ein kleiner Kampf auf dem Hexfeld ab, langsam und Schritt für Schritt, mit echten Würfeln und der ganzen Rechnung daneben. Anhalten, zurückspringen oder schneller laufen lassen geht jederzeit.'],
    ['Zum Ausprobieren', 'Bei den Würfelproben stellst du Wert und Bonus- oder Strafwürfel ein und siehst sofort die Chance. Beim Wurf nach dem Kampf kannst du selbst würfeln, was aus einem Verwundeten wird.'],
  ] },
  { version: '2.7.6', datum: '03.12.2026', punkte: [
    ['Kleidung für die neuen Körper', 'Die neuen Figuren (noch im Testbetrieb) tragen jetzt echte Kleidung: Leinenhemd oder Bluse, Wollhose, Stiefel oder Halbschuhe, Weste oder Mieder, Gehrock mit farbigem Kragen und Aufschlägen, für die Frauen auch einen langen Rock. Alles in den Farben der Bande und mit Stoff, Leder und Messingknöpfen.'],
  ] },
  { version: '2.7.5', datum: '03.12.2026', punkte: [
    ['Stoff, Leder und Metall', 'Alle Figuren haben jetzt echte Oberflächen: gewalkte Wolle mit abgetragenen Stellen, grobes Leinen, genarbtes Leder, Kratzer und Rost auf Eisen, Patina auf Messing, Maserung im Holz, Poren in der Haut und Strähnen im Haar. Die Farben der Banden bleiben, wie sie sind.'],
    ['Besondere Stoffe', 'Mäntel sind aus Fischgratwolle, Hosen aus Cord, Kapuzen und der Bußgänger aus Sackleinen, die Bärenfellmütze aus Fell. Die Muster bleiben beim Laufen am Körper.'],
  ] },
  { version: '2.7.4', datum: '03.12.2026', punkte: [
    ['Neues Lager', 'Feuerstelle, Sitzstämme, Kisten, Fässer, Zelte und der Wagen des Händlers sind neu gebaut, mit echter Holzmaserung, Rinde, Segeltuch und abblätternder Farbe. Die Flammen flackern, das Glas der Laternen ist durchsichtig.'],
    ['Laternenpfahl', 'Vor dem Händlerwagen steht jetzt ein Laternenpfahl und leuchtet auf den Laden.'],
  ] },
  { version: '2.7.3', datum: '03.12.2026', punkte: [
    ['Neue Ruf-Abzeichen', 'Statt des roten Siegels trägt jeder Rang jetzt ein eigenes Abzeichen: Rekrut in Eisen, Landsknecht in Bronze, Feldwebel in Messing, Fähnrich in Silber, Hauptmann in Gold, Oberst in Blutgold und der Irrlichtjäger mit leuchtendem Irrlicht. Die Kerben zeigen, wie weit du im Rang bist.'],
    ['Ruf-Fenster aufgeräumt', 'Oben dein Abzeichen und der Fortschritt, darunter alle sieben Ränge auf einen Blick, dann der nächste Rang und die Leiter aller Stufen mit den Abzeichen an jedem Meilenstein.'],
    ['Aufstieg mit Auftritt', 'Wer einen neuen Rang erreicht, sieht sein neues Abzeichen nach dem Gefecht groß und mit Glanz.'],
  ] },
  { version: '2.7.2', datum: '03.12.2026', punkte: [
    ['Dein Profil', 'Ein Klick auf deinen Ruf unten im Menü (oder die Taste P) öffnet dein Profil: Ruf-Stufe, deine Würfel mit Probewurf, wie oft welche Augenzahl fiel, Schnitt, Doppel-Sechs und Doppel-Eins.'],
    ['Zahlen aus allen Feldzügen', 'Gefechte und Siegquote, längste Siegesserie, niedergestreckte Gegner, Schaden, Gefallene, Beute, Aufträge und Endgegner. Dazu deine beste Klinge mit Porträt und die letzten 16 Gefechte auf einen Blick.'],
    ['Alle zwölf Banden', 'Im Profil siehst du, welche Banden du schon geführt hast und mit welchen du einen Feldzug gewonnen hast. Auch über Einstellungen und Konto zu erreichen.'],
  ] },
  { version: '2.7.1', datum: '03.12.2026', punkte: [
    ['Neue Figuren: alle Items', 'Auch Schrotflinte, Donnerbüchse, Nietbüchse, Gaswerfer, Flammenwerfer, Dampfhammer, Gießkelle, Weihrauchfass, Flammenschwert, Fackel, Trommelstock, die beiden Schilde, Buch, Laterne und Klemmbrett kommen jetzt aus Blender, mit leuchtender Glut und Glas.'],
    ['Linke Hand', 'Die neuen Figuren greifen mit der linken Hand richtig zu: Die Laterne hängt aus der Faust, Buch und Klemmbrett werden am Rand gehalten.'],
  ] },
  { version: '2.7.0', datum: '03.12.2026', punkte: [
    ['Würfel in 3D', 'Jeder Wurf rollt jetzt mit echten Würfeln über ein kleines Brett: Sie fliegen herein, springen auf, kippen aus und bleiben liegen. Würfel, die nicht zählen, zittern kurz, werden dunkel und sinken weg, die zählenden heben sich und leuchten auf. Erst dann erscheinen Summe und Ergebnis.'],
    ['Acht Würfel zur Wahl', 'Irrlicht, Blutstein, Kristall, Bernstein, Knochen, Schmiedeeisen, Glut und Eis: Glas mit leuchtenden Augen, facettierter Bernstein, glühende Risse, Funkenflug, Reif und Irrlichter. Alle stehen frei, zu finden in den Einstellungen unter „Deine Würfel“, mit Probewurf.'],
    ['Neue Figuren im Lager', 'Die neuen Figuren (noch als Vorschau) haben eigene Haltungen am Feuer: Sie wärmen sich die Hände, sitzen auf dem Stamm, halten Wache oder lehnen sich zurück. Verwundete sitzen zusammengesunken auf einem Stamm, Gewehre stehen aufrecht in der Hand.'],
  ] },
  { version: '2.6.1', datum: '03.12.2026', punkte: [
    ['Neue Figuren: Waffen', 'Die neuen Figuren (noch als Vorschau) tragen jetzt 20 Waffen, die in Blender nach historischen Vorbildern gebaut sind, mit echten Oberflächen: Holzmaserung, Leder mit Nähten, angelaufenes Eisen und Messing mit Patina.'],
    ['Lagerplatz', 'Die Namensschilder am Feuer sind wieder gut lesbar.'],
  ] },
  { version: '2.6.0', datum: '03.12.2026', punkte: [
    ['Lagerplatz', 'Das Lager ist jetzt ein Platz am Feuer: Deine Kämpfer stehen dort mit genau der Ausrüstung, die sie tragen. Freie Plätze zeigen ein Plus, ein Klick darauf führt zum Anwerben.'],
    ['Händlerwagen', 'Neben dem Feuer steht der Wagen des Händlers. Fährst du mit der Maus darüber, leuchtet sein Umriss grün, ein Klick öffnet den Laden. Ein Klick auf einen Kämpfer zeigt gleich seine Ausrüstung. Esc oder „Lagerplatz“ führt zurück ans Feuer.'],
    ['Sechs Plätze', 'Eine Bande hat jetzt sechs Plätze am Feuer, so viele, wie in ein Gefecht ziehen. Wer schon mehr Leute hat, behält sie.'],
    ['Neue Figuren: Stielwaffen', 'Bei den neuen Figuren (noch als Vorschau) hängen Axt, Beil, Keule und Streitkolben in Ruhe locker in der Hand, statt wie ein Schwert gehalten zu werden.'],
  ] },
  { version: '2.5.9', datum: '03.12.2026', punkte: [
    ['Neue Figuren: Hüte sitzen', 'Bei den neuen, lebensechten Figuren (noch als Vorschau) wird jeder Hut, Helm, jede Kapuze und Maske am Kopf vermessen und passend verkleinert: Hüte sitzen an der Stirn statt obenauf, Topfhelme und Masken umschließen Nase und Kinn, dunkle Augenhöhlen liegen auf den Augen.'],
    ['Neue Figuren: Griffe', 'Die Hand greift dünne Griffe (Dolch, Beil, Streitkolben) und dicke (Axt, Spitzhacke) jeweils mit eigener Fingerhaltung, Stielwaffen bleiben auch in Ruhe in der Faust. Pistolen werden einhändig in Duellhaltung gehalten, gezielt und abgefeuert.'],
    ['Neue Figuren: Frau am Platz', 'Die neue Frauenfigur stand bisher einen Schritt neben ihrem Platz. Jetzt steht sie, wo sie hingehört.'],
  ] },
  { version: '2.5.8', datum: '03.12.2026', punkte: [
    ['Neu laden, gleiche Stelle', 'Lädst du die Seite neu, bist du wieder dort, wo du warst: im Lager mit demselben Kämpfer und Reiter, auf der Weltkarte beim selben Eintrag, beim neuen Feldzug im selben Schritt, in der Vorbereitung mit derselben Auswahl und im Gefecht mit derselben Ansicht. Ein neuer Tab beginnt weiter im Menü.'],
    ['Als Gast weiter', 'Wer als Gast spielt, muss nach dem Neuladen nicht mehr erst „Als Gast“ wählen.'],
    ['Alles gesichert', 'Beim Verlassen oder Neuladen der Seite wird der Spielstand sofort gesichert, auch mitten im Gefecht.'],
  ] },
  { version: '2.5.7', datum: '03.12.2026', punkte: [
    ['Weniger Ruckeln', 'Was als Nächstes gebraucht wird, lädt jetzt im Hintergrund, solange gerade nichts passiert: im Menü schon das Lager mit Bande, Porträts und den Bildern der Ausrüstung, in der Vorbereitung schon das Schlachtfeld und die Figuren. Lager und Gefecht gehen dadurch ohne Hänger auf.'],
    ['Anprobe ohne Sprung', 'Fährst du im Laden über ein Teil, wechselt nur das Teil: Die Figur bleibt in ihrer Haltung und an ihrer Stelle, statt neu aufzutauchen. Das Anpassen der Ausrüstung an den Körper ist dafür um ein Vielfaches schneller geworden.'],
    ['Bilder bleiben gespeichert', 'Porträts und Ausrüstungsbilder werden nur einmal gemalt und bleiben im Browser, auch nach dem Neuladen. Fehlt eines noch, blendet es kurz danach weich ein, statt alles anzuhalten.'],
    ['Mündungsfeuer leuchtet wieder', 'Schüsse, Explosionen und Brände werfen wieder ihr kurzes Licht aufs Feld. Beim Aufbau des Schlachtfelds ging es bisher verloren.'],
  ] },
  { version: '2.5.6', datum: '03.12.2026', punkte: [
    ['Was jetzt?', 'Über den Aktionen steht jetzt immer, was als Nächstes zu tun ist, passend zur Lage: ob noch ein Gegner in Reichweite ist, ob gelaufen oder angegriffen wurde und was noch geht. Zwei Marken zeigen, ob Laufen und Aktion der Figur schon erledigt sind.'],
    ['Wer ist noch dran?', 'Bist du am Zug und hast noch keine Figur gewählt, pulsiert unter jeder Figur, die in dieser Runde noch handeln kann, ein grüner Ring.'],
    ['Angriffe sichtbar', 'Fährst du über einen Gegner, den du angreifen kannst, zeigt eine Linie den Angriff: rot mit Spitze für den Nahkampf, orange gestrichelt mit Fadenkreuz für den Schuss. Mit „Nahkampf“ oder „Schießen“ gewählt, siehst du die Linien zu allen möglichen Zielen.'],
    ['Reichweite beim Schießen', 'Mit „Schießen“ gewählt, sind die Felder in Reichweite hell. Gegner, die nah genug, aber verdeckt sind, haben einen grauen Rand.'],
    ['Der passende Knopf', 'Geht für die Figur nichts mehr außer Deckung oder Zug beenden, leuchtet der passende Knopf.'],
  ] },
  { version: '2.5.5', datum: '03.12.2026', punkte: [
    ['Die Chronik bis 1927', 'Die Zeitleiste unter der Karte reicht jetzt von der ersten bis zur elften Wacht, 79 Einträge in fester Reihenfolge. Die sechste Wacht folgt noch.'],
    ['Grenzen der Mächte', 'Die Karte färbt die Gebiete von Kirche, Kaliphat, Freistaat und Häretikern für das Jahr des gewählten Eintrags. Schraffiert ist, was nur ungefähr feststeht. Der Knopf „Grenzen“ blendet die Färbung aus.'],
    ['Orte kommen und gehen', 'Städte, Sitze und Enklaven erscheinen erst in dem Jahr, in dem es sie gibt. Der Sitz des Kaliphats wandert von Bagdad über Kairo nach Istanbul.'],
    ['Lage noch offen', 'Orte aus der Chronik, deren Lage noch nicht feststeht, stehen unter dem Text, aber noch nicht auf der Karte.'],
  ] },
  { version: '2.5.4', datum: '03.12.2026', punkte: [
    ['Neue Körper, weiter im Probelauf', 'Die neuen Grundkörper mit feineren Händen liegen jetzt im Spiel, sind aber noch nicht eingeschaltet. Sichtbar ändert sich nichts, die bisherigen Figuren bleiben, bis die neuen fertig angezogen sind.'],
    ['Echte Bewegungen', 'Für die neuen Körper: ein ausgeholter Schwerthieb, ein Faustschlag mit geschlossenen Fäusten, Anlegen mit dem Kolben an der Schulter vor jedem Schuss und eine Geste mit einer Hand für Zauber und Hilfsmittel.'],
    ['Fallen, wo Platz ist', 'Neue Körper stürzen nach hinten oder nach vorn auf die Knie, je nachdem, wo hinter oder vor ihnen Platz ist. Wer ein Gewehr trägt, fällt mit dem Gewehr.'],
  ] },
  { version: '2.5.3', datum: '03.12.2026', punkte: [
    ['Die Welt als Block', 'Im Niemandsland liegt jetzt eine echte 3D-Karte von Iberien bis Indien, wie ein Stück Erde aus dem Boden geschnitten. Ziehen dreht sie, das Mausrad zoomt, ein Klick auf einen Ort fliegt leicht heran.'],
    ['Die Chronik', 'Unter der Karte läuft die Zeitleiste vom ersten Riss bis zur dritten Wacht in fester Reihenfolge. Jeder Eintrag zeigt seine Orte auf der Karte und erzählt rechts, was dort geschah. Mit den Pfeiltasten blätterst du weiter.'],
    ['Mächte und Feldzug', 'Ein Klick auf eine der vier Mächte zeigt ihre Geschichte, ihre Regel im Spiel und ihre Banden. Siechenmauer und Marschstraße lassen sich ein- und ausblenden.'],
    ['Vorläufige Orte', 'Orte, deren genaue Lage noch nicht feststeht, haben einen gestrichelten Rahmen und einen Hinweis in der Tafel.'],
    ['Schnell da', 'Die Karte lädt im Hintergrund, während du im Menü bist, und zeichnet nur, solange du sie ansiehst.'],
  ] },
  { version: '2.5.2', datum: '03.12.2026', punkte: [
    ['Ziehen, das einrastet', 'Ziehst du ein Teil aus dem Inventar, hängt es groß am Mauszeiger. Der passende Platz an der Figur leuchtet auf, und sobald du über die Figur oder den Platz fährst, rastet das Teil dort ein. Loslassen legt es an.'],
    ['Kein Flackern mehr', 'Der Platz hinter dem gezogenen Teil springt nicht mehr über den ganzen Bildschirm. Wer daneben loslässt, sieht das Teil zurück an seinen Platz fliegen.'],
    ['Zurück ins Inventar und verkaufen', 'Getragene Teile ziehst du genauso zurück ins Inventar, und auf „Zum Verkaufen hierher ziehen“ werden Teile aus dem Inventar verkauft. Ein einfacher Klick wählt weiter aus.'],
  ] },
  { version: '2.5.1', datum: '03.12.2026', punkte: [
    ['Aufgeräumte Einstellungen', 'Die Einstellungen sind in Darstellung, Gefecht, Konto und Spiel gegliedert. Unter jedem Punkt steht kurz, was er bewirkt.'],
    ['Aufgeben im Pausenmenü', '„Feldzug aufgeben“ steht jetzt im Pausenmenü (Esc) ganz unten und fragt vorher nach. In den Einstellungen gibt es den Knopf nicht mehr.'],
  ] },
  { version: '2.5.0', datum: '03.12.2026', punkte: [
    ['Klein anfangen', 'Ein neuer Feldzug beginnt mit 150 Talern. Jeder Taler zählt, und die ersten Gegner sind nur zwei, drei Leute statt gleich eines vollen Trupps.'],
    ['Gegner wachsen mit', 'Die gegnerischen Banden werden über die drei Akte mit deiner eigenen größer und besser ausgerüstet. Hat deine Bande gerade schwere Verluste, kommen auch schwächere Gegner, damit du wieder herauskommst.'],
    ['Auch der Endgegner blutet', 'Verlierst du gegen einen Endgegner, verliert auch er einen Mann. Beim nächsten Versuch stellt er sich mit derselben, kleineren Bande.'],
    ['16 neue Teile', 'Vom Knüppel für 5 Taler bis zur Elefantenbüchse für 85: neue Waffen, Rüstungen, ein Visierhelm, eine Pavese und Wundsalbe. Jedes Teil hat eigene Vor- und Nachteile, manche gibt es nur bei bestimmten Mächten.'],
    ['Preise passen zum Startgeld', 'Sold, Beute und Heilen sind an das kleinere Startgeld angepasst. Der Freistaat bekommt 10 Taler je niedergestreckten Gegner, die Recuperatoren 30 Taler je Sieg, Abgreifen bringt 10.'],
    ['Laufende Feldzüge', 'Ein Feldzug, der schon läuft, behält sein Geld und seine Bande. Die neuen Preise und Gegner gelten ab jetzt auch dort.'],
  ] },
  { version: '2.4.7', datum: '03.12.2026', punkte: [
    ['Richtige Zeit im Menü', 'Unter dem Titel steht jetzt „seit 1054“, das Jahr, in dem der Schlund aufbrach und das Niemandsland entstand.'],
  ] },
  { version: '2.4.6', datum: '03.12.2026', punkte: [
    ['Neue Körper vorbereitet', 'Im Hintergrund liegt jetzt alles bereit, um später neue, feinere Grundkörper mit eigenen Bewegungen einzusetzen. Sichtbar ändert sich noch nichts: Die bisherigen Figuren bleiben, bis die neuen fertig sind.'],
    ['Sauber umfallen', 'Neue Körper fallen später so, dass sie nicht in Mauern, Sandsäcken oder anderen Figuren liegen.'],
    ['Kleinere Figurendateien', 'Eine ungenutzte Bewegung ist aus den Figurendateien raus, das Laden geht ein Stück schneller.'],
  ] },
  { version: '2.4.5', datum: '03.12.2026', punkte: [
    ['Händler auf einen Blick', 'Die Waren sind nach Platz gruppiert, jede Gruppe sagt in einem Satz, wofür sie gut ist, und innerhalb geht es vom günstigsten zum teuersten. Eigenschaften stehen als Marken da: grün ist ein Vorteil, rot ein Nachteil. Fahr über eine Marke, dann erklärt sie sich.'],
    ['Passt das zu meinem Kämpfer?', 'Unter jedem Namen steht, ob der Platz frei ist oder was sich gegenüber dem jetzigen Teil ändert. Ein Klick auf einen leeren Platz an der Figur zeigt beim Händler gleich die passenden Teile.'],
    ['Kategorien mit Symbolen', 'Die Kategorien im Laden haben jetzt Symbole und stehen in zwei ruhigen Reihen.'],
    ['Inventar füllt die Spalte', 'Das Inventar hat so viele Fächer, wie in die Spalte passen, statt nach drei Reihen aufzuhören.'],
    ['Keine Empfehlung mehr', '„Empfohlene Ausrüstung kaufen“ ist weg. Du stellst selbst zusammen, was deine Leute tragen.'],
    ['Anwerben mit Auftritt', 'Die Rekruten zeigen Bild, Rolle, Werte und Fähigkeit wie ein Steckbrief. Wer neu dazukommt, tritt kurz groß aus dem Nebel.'],
    ['Schatten ohne Kante', 'Der Schatten der Figur im Lager läuft jetzt hinter dem Text weiter, statt abgeschnitten zu werden. Die Tafel hat leicht verzierte Ecken.'],
    ['Figuren im Gefecht erkennen', 'Fährst du ohne gewählte Aktion über eine Figur, zeigt eine Karte Kopfbild, Name, Rolle, Seite und Leben. Bei deinen eigenen steht, ob du mit ihnen ziehen kannst.'],
  ] },
  { version: '2.4.4', datum: '03.12.2026', punkte: [
    ['Kein Scrollen mehr', 'Menü und Lager passen jetzt ins Fenster, auch mit laufendem Feldzug und ohne Vollbild. Reicht der Platz nicht, rückt das Menü enger zusammen. Nur auf kleinen Handys darf es noch scrollen.'],
  ] },
  { version: '2.4.3', datum: '03.12.2026', punkte: [
    ['Der Schlund lebt', 'Auf „Feldzug beginnen“ atmet jetzt das Licht im Schlund, ein Schleier steigt auf, und Funken schweben nach oben, wie im Hintergrund.'],
    ['Figur drehen', 'Ziehst du eine Figur im Lager, dreht sie sich genau mit der Maus mit und bleibt danach so stehen, statt zurückzuschwenken.'],
  ] },
  { version: '2.4.2', datum: '03.12.2026', punkte: [
    ['Patchnotes', 'Version und Patchnotes stehen jetzt unten links, unter deiner Ruf-Stufe. Jede Version hat ihren eigenen Abschnitt.'],
    ['Abmelden', 'Nach dem Abmelden landest du sofort wieder auf der Anmeldeseite, mit leerem Passwortfeld.'],
    ['Menü mit W und S', 'Im Hauptmenü wählst du mit W und S oder den Pfeiltasten und öffnest mit Enter oder der Leertaste. Die Tastenhilfe unten rechts ist weg.'],
    ['Fenster schließen per Klick daneben', 'Einstellungen, Patchnotes, Regeln, Ruf, Kauf und Pause schließen sich, wenn du daneben klickst. Fenster mit wichtigen Entscheidungen bleiben offen.'],
    ['Nichts mehr markierbar', 'Ein Doppelklick markiert keine Texte oder Knöpfe mehr, auch nicht in Fenstern.'],
    ['Luftigere Weltkarte', 'Die Orte um den Schlund liegen weiter auseinander, und ihre Schilder zeigen nach außen.'],
  ] },
  { version: '2.4.1', datum: '03.12.2026', punkte: [
    ['Klarere Weltkarte', 'Auf der Karte des Niemandslands sind die vier Mächte die größten Schilder, die Orte sind Punkte mit kleinem Schild daneben, und nichts liegt mehr übereinander, auch auf dem Handy nicht.'],
    ['Ruhigere Fenster', 'Fenster öffnen sich ohne vorausgewählten Knopf, und die Tab-Taste springt nicht mehr durch die Knöpfe. Meldungen erscheinen auch über offenen Fenstern, und „Von vorn“ bei den Hinweisen zeigt, dass es geklappt hat.'],
  ] },
  { version: '2.4.0', datum: '03.12.2026', punkte: [
    ['Ein ruhiges Hauptmenü', 'Hinter dem Menü liegt jetzt die Karte des Niemandslands, und das Licht des Schlunds leuchtet durch den Nebel. Weiterspielen zeigt das Banner deiner Bande, Akt und Lage. Mit W, N, K und R springst du direkt zu den Menüpunkten.'],
    ['Eckige Oberfläche', 'Tafeln, Knöpfe und Felder haben keine runden Ecken mehr. Statt harter Rahmen tragen sie feine Lichtkanten.'],
    ['Gefecht übersichtlicher', 'Figuren lassen sich am ganzen Körper anwählen, die gewählte trägt einen hellen Ring und einen Pfeil. Die Karte lässt sich drehen, schieben und zoomen. Ein Klick auf ein Feld erklärt Gelände, Deckung und Gas, jeder Knopf sagt, was er tut, und links stehen alle Züge der Figur mit Würfeln und Schaden.'],
    ['Rennen neu', 'Rennen reicht doppelt so weit wie Laufen, ist aber der ganze Zug. Wer aus dem Nahkampf wegrennt, kassiert keinen Hieb.'],
    ['Hinweise im ersten Gefecht', 'Im ersten Gefecht erklären kurze Hinweise Aufstellung, Auftrag, Gelände und Angriff. In den Einstellungen lassen sie sich ab- und wieder anschalten.'],
    ['Ausgeglichener', 'Das Kalifat heilt mit Heilkunst 3 statt 2 Leben, die Grenzritter lösen sich ohne Hieb aus dem Nahkampf, die Häuser der Weisheit haben 1 Leben mehr, und das Collegium Ballisticum ist nicht mehr langsamer. Die Fäulnis der Legion des Beelzebub wirkt eine Aktivierung statt zwei, der Schwefelwerfer der Legion des Baphomet legt normalen Dunst, und der Zirkelmagister reicht 4 statt 5 Felder.'],
    ['Frontlinie auf dem Gelände', 'Rand und Farbe der Gebiete liegen auf dem Boden, auf Hügeln und an Gräben steht nichts mehr ab.'],
  ] },
  { version: '2.3.0', datum: '02.12.2026', punkte: [
    ['Vier neue Rubriken', 'Die Kirche, das Kalifat, der Freistaat der Wissenschaft und die Häretiker und Dämonen ersetzen die bisherigen Rubriken. Jede hat drei Banden, eigene Kämpfer, eigene Ausrüstung und eine neue Geschichte um den Schlund in den Karpaten. Alle Spielstände beginnen von vorn.'],
    ['Anprobe', 'Beim Waffenhändler trägt dein Kämpfer ein Teil schon, sobald du mit der Maus darüberfährst, und oben steht, was es ändert. Beim Anwerben stellst du die Ausrüstung je Platz zusammen, siehst sie an der Figur und bezahlst alles auf einmal.'],
    ['Blutsteine sind selten', 'Ein Feldzug beginnt ohne Blutsteine. Es gibt sie für Ruf-Stufen, erfüllte Aufträge, Elite und Endgegner, und jeder kommt mit seinem eigenen Moment.'],
    ['Ruf als Pfad', 'Die Ruf-Stufen liegen jetzt auf einem Pfad mit Meilensteinen, und oben steht, was als Nächstes kommt.'],
    ['Anwerben mit Überblick', 'Beim Anwerben siehst du, welche Rollen deine Bande schon hat und welche noch fehlen. Der erste Kämpfer kommt ohne Ausrüstungsvorschlag, die kaufst du im Lager.'],
    ['Figuren', 'Gasmasken sitzen jetzt am Gesicht, mit Augengläsern, Filter und Riemen. Mäntel und Umhänge liegen am Körper an, Klemmbretter und Bücher stecken unter dem Arm, Spitzhacken und Äxte hängen in Ruhe nach unten, und Ruß sitzt auf der Haut.'],
  ] },
  { version: '2.0 bis 2.2', datum: '', punkte: [
    ['Zurück und Esc', 'Die Zurück-Taste des Browsers und der Maus geht jetzt einen Schritt im Spiel zurück oder schließt das offene Fenster. Esc öffnet die Einstellungen, im Feldzug und im Kampf das Pausenmenü.'],
    ['Figuren nachgebessert', 'Kreuzriemen liegen eng am Körper, Narben und Nähte sitzen auf der Haut statt in der Luft, und die Kittel fallen sauber vor die Beine.'],
    ['Frontlinie', 'Normale Gefechte drehen sich jetzt um die Front: drei Abschnitte, und wer am Rundenende an der Front stärker ist, schiebt sie vor. Das Gebiet ist eingefärbt, die Grenze sieht man auf dem Feld. Wer bis in die gegnerische Aufstellung kommt, bricht durch und gewinnt.'],
    ['Ruf und Meilensteine', 'Im Hauptmenü steht jetzt deine Ruf-Stufe. Ruf gibt es für jedes Gefecht, jede Stufe bringt Blutsteine, jede fünfte einen Titel.'],
    ['Aufträge', 'Jeder Akt bringt drei Aufträge, etwa einen Durchbruch oder ein Gefecht ohne Verluste. Erfüllte Aufträge bringen Blutsteine und Ruf.'],
    ['Kisten statt Blutsteine', 'Bei der Bergung liegen jetzt Nachschubkisten im Schlamm, die Taler bringen. Feldzeichen gibt es als eigene Orte auf der Karte.'],
    ['Schießen und Springen', 'Schützen legen jetzt an und feuern aus der Laufmündung, mit Pulverdampf und Einschlag. Über Grabenwände und Sandsäcke wird gesprungen statt hindurchgelaufen.'],
    ['Banner und Geschichten', 'Jede Rubrik hat ein Banner, und ihre Geschichten erzählen jetzt von echten Ereignissen: Leuthen, die Pestmauer, die Beresina, der Bergarbeiterstreik von 1889 und Ypern. Im Niemandsland gibt es eine Chronik.'],
    ['Ruhige Oberfläche', 'Texte lassen sich nicht mehr markieren, und das Rechtsklick-Menü bleibt im Spiel aus.'],
    ['Ein neues Spiel', 'Will-o\'-the-Wisp ist jetzt ein rundenbasiertes Bandenspiel im Niemandsland zwischen 1700 und 1930. Alte Spielstände beginnen von vorn.'],
    ['Vier Rubriken, zwölf Banden', 'Das Regiment der Stillen Trommel, die Feldscher von St. Lazarus, Hallgrund & Söhne und der Gelbe Atem, jede mit drei Banden, eigener Geschichte und eigenen Regeln.'],
    ['Zug um Zug', 'Beide Seiten aktivieren abwechselnd je eine Figur: laufen und eine Aktion. Geworfen wird mit 2W6, die Trefferchance steht vor jedem Angriff da.'],
    ['Feldzug mit Lager', 'Drei Akte über die Karte des Niemandslands, dazwischen Lager, Händler, Lazarett und Ereignisse. Gefallene bleiben gefallen, Verwundete tragen Narben.'],
    ['Ausrüstung', 'Waffen, Rüstungen, Helme und Hilfsmittel kaufst du im Lager, und man sieht sie an den Figuren.'],
  ] },
];
function neuesZeigen() {
  const d = $('d-neues');
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Patchnotes</h2>
    ${PATCHNOTES.map((p, i) => `<details class="patch-version"${i === 0 ? ' open' : ''}><summary><b>${esc(p.version)}</b>${p.datum ? `<span>${esc(p.datum)}</span>` : ''}${p.version === VERSION ? '<em>Aktuell</em>' : ''}</summary>
      <ul class="neues-liste">${p.punkte.map(([t, x]) => `<li><b>${esc(t)}</b><span>${esc(x)}</span></li>`).join('')}</ul></details>`).join('')}
    <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Schön</button></div>`;
  dialogAuf(d);
}

// ---------- Anleitung ----------
// Regeln: Reiter mit Abschnitten und Beispielkämpfen (regelbuch.js). Der zuletzt offene Reiter bleibt, solange die Seite offen ist.
let regelReiter = null;
function anleitungZeigen() {
  regelnZeigen($('d-anleitung'), { design: () => einst.wuerfelDesign || STANDARD_DESIGN, start: regelReiter, merken: id => { regelReiter = id; } });
}

// ---------- Neue Version: Stand sichern und neu laden ----------
let neueVersion = null;
async function versionPruefen() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const v = (await r.json()).version;
    if (v && v !== VERSION) neueVersion = v;
  } catch { /* offline: später nochmal */ }
}
setInterval(versionPruefen, 60000);
setInterval(async () => {
  if (!neueVersion || document.querySelector('dialog[open]')) return;
  // Mitten in einer Aktion warten; zwischen zwei Zügen und auf allen anderen Schirmen ist es sicher
  if (schirm === 'gefecht' && !Kampf.ruhig()) return;
  if (schirm === 'gefecht') ctx.gefechtGesichert();
  if (speicher && stand) await speicher.sichern(stand, true);
  toast(`Neue Version ${neueVersion}. Das Spiel lädt kurz neu.`);
  setTimeout(() => location.reload(), 1200);
  neueVersion = null;
}, 2000);

// ---------- Start ----------
(async () => {
  if (!server.online()) { $('offline-hinweis').hidden = false; $('konto-hinweis').hidden = true; $('anmelde-form').hidden = true; $('anmelde-oder').hidden = true; document.querySelector('.umschalter').hidden = true; }
  let sp = null;
  try { sp = await server.sitzungHolen(); } catch { /* offline */ }
  const ort = ortLesen();
  // Als Gast unterwegs gewesen: gleich weiter als Gast
  if (!sp && ort?.gast) sp = { id: 'gast', name: 'Gast', gast: true };
  if (sp) await eingeloggt(sp, ort && !!ort.gast === !!sp.gast ? ort : null);
  else zeige('start');
})();
