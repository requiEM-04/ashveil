// Oberfläche: Anmelden, Menü, Spiel mit HUD, Chronik. Die Regeln stehen in logik.js.
import { VERSION } from './config.js?v=0.3.0';
import * as server from './server.js?v=0.3.0';
import { Zeichner } from './zeichnen.js?v=0.3.0';
import {
  neuerLauf, schritt, info, anwenden, GEBAEUDE, BAU_REIHE, AUFGABEN, RES_NAME, ESSEN, ertragVon, nachbarBonus,
  lichtenPruefen, bauenPruefen, ausbauPruefen, abreissenPruefen, kostenNeu, kostenLichten, arbeitsplaetze, wohnplaetze, gelaendeName,
  wissenVon, MAX_STUFE, besetzung, leuteFuer, regionVon, regionStand, regionBelohnung, REGION_BONUS,
  bonusFuer, marktWare, nachbarn, brunnenUm, anzahl, SAMMELN, PREIS,
} from './logik.js?v=0.3.0';
import { besondersName } from './welt.js?v=0.3.0';
import { KNOTEN, KNOTEN_MAP, knotenText, knotenIcon, knotenKurz, knotenPreis, knotenKaufbar, knotenKaufen, effektListe, MERKMALE, angeboteErzeugen, wissensFaktor, ERFOLGE, erfolgePruefen, neueMeta, neueStat, SEKTOREN } from './meta.js?v=0.3.0';
import { sfx, lautstaerke, umgebung } from './ton.js?v=0.3.0';
import { inselRadius } from './welt.js?v=0.3.0';
import { laden, Speicher, anheben } from './speicher.js?v=0.3.0';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zahl = n => n >= 10000 ? Math.floor(n / 1000).toLocaleString('de-DE') + 'k' : Math.floor(n).toLocaleString('de-DE');
const komma = n => n.toLocaleString('de-DE', { maximumFractionDigits: Math.abs(n) < 10 ? 2 : 1, minimumFractionDigits: 0 });
const rate = n => (n >= 0 ? '+' : '−') + Math.abs(n).toLocaleString('de-DE', { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 }) + '/s';
const prozent = n => Math.round(n * 100) + ' %';
const istTouch = () => matchMedia('(pointer: coarse)').matches;
const ICON = { holz: 'holz', acker: 'nahrung', huette: 'haus', stein: 'stein', steg: 'fisch', markt: 'markt', lager: 'lager', brunnen: 'brunnen', rathaus: 'rathaus', feuer: 'feuer' };
const RES_ICON = { holz: 'holz', stein: 'stein', nahrung: 'nahrung', muenzen: 'muenze' };
const GEL_ICON = { wiese: 'wiese', wald: 'wald', fels: 'stein', wasser: 'wasser' };
const resSvg = r => `<svg class="res-${r}"><use href="#i-${RES_ICON[r]}"/></svg>`;
// Kosten als Symbol mit Zahl: grün, wenn genug da ist, rot, wenn etwas fehlt
const kostenHtml = (k, vorrat) => Object.entries(k).map(([r, v]) => {
  const art = !vorrat ? '' : vorrat[r] >= v ? ' da' : ' fehlt';
  return `<span class="kost${art}" title="${zahl(v)} ${RES_NAME[r]}${vorrat && vorrat[r] < v ? ` (es fehlen ${zahl(v - vorrat[r])})` : ''}">${resSvg(r)}${zahl(v)}</span>`;
}).join('');
const gewinnHtml = k => Object.entries(k).filter(([, v]) => v > 0).map(([r, v]) => `<span class="kost gewinn">${resSvg(r)}+${zahl(v)}</span>`).join('');

// ---------- Einstellungen (nur in diesem Browser) ----------
const STANDARD = { grafik: 'auto', zahlen: true, hinweise: true, grenzen: 'immer', groesse: 'normal', behalten: false, abrissFragen: true, kamera: true, ton: 0.5, umgebung: 0 };
let einst = { ...STANDARD };
try { einst = { ...STANDARD, ...JSON.parse(localStorage.getItem('wisp.einstellungen') || '{}') }; } catch { /* Standard */ }
function einstSpeichern() { try { localStorage.setItem('wisp.einstellungen', JSON.stringify(einst)); } catch { /* egal */ } einstAnwenden(); }
function einstAnwenden() {
  zeichner.einst = einst;
  document.documentElement.style.setProperty('--ui', { klein: 0.9, normal: 1, gross: 1.12 }[einst.groesse] || 1);
  lautstaerke(einst.ton);
}

const zeichner = new Zeichner($('welt'));
let ich = null, stand = null, speicher = null, demo = null;
let schirm = null;
let modus = null;            // { art: 'lichten' | 'bauen' | 'ausbauen' | 'abreissen', typ }
let hover = -1, markiert = -1, auswahl = -1, zeiger = null, vorschau = null;
let menueOffen = false, panel = null;   // panel: 'dorf'
const effekteListe = [];
let letzteMeldung = 0, endeGezeigt = false;

// ---------- Schirme ----------
function zeige(name) {
  schirm = name;
  for (const s of ['start', 'menue', 'spiel', 'ahnen']) $('s-' + s).hidden = s !== name;
  document.body.classList.toggle('im-spiel', name === 'spiel');
  if (name === 'spiel') {
    zeichner.setzen(stand.lauf);
    zeichner.einpassen(istTouch() ? { oben: 150, unten: 230, seite: 10 } : { oben: 150, unten: 170, seite: 60 });
    letzteMeldung = stand.lauf.logN;
    endeGezeigt = false;
    allesZu();
    bauleisteBauen();
  } else if (demo) {
    zeichner.setzen(demo);
    demoKamera();
  }
}
function allesZu() { modus = null; hover = -1; markiert = -1; auswahl = -1; menueOffen = false; panel = null; }

function demoKamera() {
  const schmal = innerWidth < 760;
  zeichner.einpassen(schmal ? { oben: 20, unten: innerHeight * 0.55, seite: 0 } : { oben: 60, unten: 60, seite: 40 });
  if (!schmal) zeichner.cam.x -= (innerWidth * 0.2) / zeichner.cam.zoom;
}

// Hintergrundinsel für Start und Menü: ein kleines Dorf, das schon läuft
function demoInsel() {
  const z = neuerLauf({ ...neueMeta(), tutorial: true, upg: { leute: 3 } }, 20261201);
  z.felder.forEach(f => { if (Math.abs(f.q) + Math.abs(f.r) + Math.abs(f.q + f.r) <= 6) f.nebel = false; });
  Object.assign(z.vorrat, { holz: 5000, stein: 5000, nahrung: 5000, muenzen: 0 });
  for (const typ of ['holz', 'acker', 'huette', 'huette', 'stein', 'steg', 'markt', 'acker', 'huette', 'brunnen', 'lager', 'holz', 'huette']) {
    const kand = z.felder.map((f, i) => i).filter(i => bauenPruefen(z, typ, i).ok).sort((a, b) => Math.hypot(z.felder[a].q, z.felder[a].r) - Math.hypot(z.felder[b].q, z.felder[b].r));
    if (kand.length) anwenden(z, { art: 'bauen', typ, feld: kand[0] });
  }
  z.felder.forEach(f => { f.baut = -9; });
  for (let k = 0; k < 40; k++) schritt(z, 5);
  return z;
}

// ---------- Anmelden ----------
let anmeldeModus = 'anmelden';
function anmeldenBauen() {
  document.querySelectorAll('.umschalter-knopf').forEach(b => b.onclick = () => {
    anmeldeModus = b.dataset.modus;
    document.querySelectorAll('.umschalter-knopf').forEach(x => { x.classList.toggle('aktiv', x === b); x.setAttribute('aria-selected', x === b); });
    $('anmelde-knopf').textContent = anmeldeModus === 'neu' ? 'Konto anlegen' : 'Anmelden';
    $('konto-hinweis').textContent = anmeldeModus === 'neu' ? 'Das neue Konto gilt auch für die Quizbude.' : 'Dein Konto aus der Quizbude funktioniert auch hier.';
    document.querySelector('[name=passwort]').autocomplete = anmeldeModus === 'neu' ? 'new-password' : 'current-password';
    $('anmelde-fehler').textContent = '';
  });
  $('anmelde-form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, name = f.name.value.trim(), passwort = f.passwort.value;
    const fehler = server.nameFehler(name, anmeldeModus === 'neu') || (passwort.length < 4 ? 'Das Passwort braucht mindestens 4 Zeichen.' : '');
    $('anmelde-fehler').textContent = fehler;
    if (fehler) return;
    if (!server.online()) { $('anmelde-fehler').textContent = 'Der Server ist gerade nicht erreichbar.'; return; }
    const knopf = $('anmelde-knopf');
    knopf.disabled = true;
    try {
      const sp = anmeldeModus === 'neu' ? await server.registrieren(name, passwort) : await server.anmelden(name, passwort);
      try { localStorage.removeItem('wisp.gast'); } catch { /* egal */ }
      f.passwort.value = '';
      await eingeloggt(sp);
    } catch (err) {
      $('anmelde-fehler').textContent = err.message;
    } finally { knopf.disabled = false; }
  };
  $('gast-los').onclick = async () => {
    try { localStorage.setItem('wisp.gast', '1'); } catch { /* egal */ }
    await eingeloggt({ id: 'gast', name: 'Gast', gast: true });
  };
}

async function eingeloggt(sp) {
  ich = sp;
  speicher = new Speicher(ich);
  stand = await laden(ich);
  zeige('menue');
  menueZeigen();
}

async function abmelden() {
  if (stand && speicher) await speicher.sichern(stand, true);
  if (ich?.gast) { try { localStorage.removeItem('wisp.gast'); } catch { /* egal */ } }
  else await server.abmelden();
  ich = null; stand = null; speicher = null;
  zeige('start');
}

// ---------- Menü ----------
const dauerText = sek => sek >= 3600 ? `${Math.floor(sek / 3600)} h ${Math.floor(sek % 3600 / 60)} min` : `${Math.floor(sek / 60)} min`;
function menueZeigen() {
  const m = stand.meta, lauf = stand.lauf, offen = lauf && !lauf.ende;
  $('wer').innerHTML = `<div><b>${esc(ich.name)}</b><small>${ich.gast ? 'Spielstand nur in diesem Browser' : 'Spielstand in der Cloud'}</small></div>
    <button class="knopf zweit" id="m-abmelden">${ich.gast ? 'Anmelden' : 'Abmelden'}</button>`;
  $('m-abmelden').onclick = abmelden;
  const erfolge = Object.keys(m.erfolge || {}).length;
  $('menue-werte').innerHTML = `<div><dt>Insel</dt><dd>${m.insel}</dd></div><div><dt>Inseln fertig</dt><dd>${m.gerettet || 0}</dd></div><div><dt>Wissen</dt><dd class="gold">${zahl(m.wissen || 0)}</dd></div><div><dt>Gespielt</dt><dd>${dauerText((m.stat?.zeit) || 0)}</dd></div>`;
  $('m-wissen').textContent = (m.wissen || 0) ? `${zahl(m.wissen)} Wissen` : '';
  $('m-erfolge-zahl').textContent = `${erfolge}/${ERFOLGE.length}`;
  $('m-neues').innerHTML = `Neu in ${esc(VERSION)}`;
  if (offen) {
    const I = info(lauf);
    $('menue-zeile').textContent = `Dein Dorf${lauf.name ? ' auf ' + lauf.name : ''} wartet: ${lauf.leute.length} Leute, ${I.gelichtet} von ${I.gesamt} Feldern erkundet.`;
  } else $('menue-zeile').textContent = m.angebote ? 'Deine Leute warten am Ufer auf die nächste Insel.' : m.inseln ? 'Eine neue Insel liegt im Nebel.' : 'Ein Lagerfeuer im Nebel. Mehr ist noch nicht da.';
  $('m-weiter').hidden = !offen;
  $('m-neu').hidden = !!offen;
  $('m-neu').textContent = m.angebote ? 'Nächste Insel wählen' : 'Neue Insel';
}
$('m-weiter').onclick = () => spielen();
$('m-neu').onclick = () => spielen();
$('m-ahnen').onclick = () => ahnenZeigen();
$('m-anleitung').onclick = () => $('d-anleitung').showModal();
$('m-erfolge').onclick = () => erfolgeZeigen();
$('m-einstellungen').onclick = () => einstellungenZeigen();
$('m-neues').onclick = () => neuesZeigen();

function spielen() {
  if (!stand.lauf || stand.lauf.ende) {
    if (stand.meta.angebote?.length) { inselnZeigen(); return; }
    stand.lauf = neuerLauf(stand.meta);
  }
  speicher.sichern(stand, true);
  zeige('spiel');
}

// ---------- Nächste Insel wählen ----------
const felderVon = r => 3 * r * (r + 1) + 1;
function inselnZeigen() {
  const m = stand.meta, d = $('d-inseln');
  d.innerHTML = `<h2>Wohin als Nächstes?</h2><p class="dialog-text">Drei Inseln liegen in Reichweite. Jede hat ihre Eigenheiten, manche bringen mehr Wissen.</p>
    <div class="insel-wahl">${m.angebote.map((a, k) => {
      const r = Math.min(8, inselRadius(a.nr) + a.merkmale.reduce((n, id) => n + (MERKMALE[id]?.radius || 0), 0));
      const f = wissensFaktor(a.merkmale);
      return `<button class="insel-karte" data-k="${k}">
        <span class="insel-kopf"><svg><use href="#i-segel"/></svg><b>${esc(a.name)}</b><small>Insel ${a.nr}</small></span>
        <span class="insel-groesse">${felderVon(r)} Felder</span>
        <span class="insel-merkmale">${a.merkmale.map(id => `<span class="merkmal-zeile"><b>${esc(MERKMALE[id].name)}</b>${esc(MERKMALE[id].text)}</span>`).join('')}</span>
        <span class="insel-wissen ${f > 1 ? 'mehr' : f < 1 ? 'weniger' : ''}"><svg><use href="#i-wissen"/></svg>Wissen ×${f.toLocaleString('de-DE', { maximumFractionDigits: 2 })}</span>
      </button>`;
    }).join('')}</div>
    <div class="knopf-reihe"><button class="knopf zweit" data-schliessen>Später</button></div>`;
  d.querySelector('[data-schliessen]').onclick = () => d.close();
  d.onclick = e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const a = m.angebote[+b.dataset.k];
    m.angebote = null;
    stand.lauf = neuerLauf(m, a.seed, a);
    d.close();
    sfx.waehlen();
    speicher.sichern(stand, true);
    zeige('spiel');
  };
  d.showModal();
}

// ---------- Chronik: Karte der Stärken ----------
let knotenWahl = null;
function ahnenZeigen() { zeige('ahnen'); ahnenBauen(); }
function ahnenBauen() {
  const m = stand.meta, hat = new Set(m.knoten || ['0,0']), S = 33;
  $('erbe-zahl').textContent = zahl(m.wissen || 0);
  const pos = k => [S * 1.5 * k.q, S * 1.7320508 * (k.r + k.q / 2)];
  const ecken = (x, y, s) => [0, 1, 2, 3, 4, 5].map(j => `${(x + s * Math.cos(j * Math.PI / 3)).toFixed(1)},${(y + s * Math.sin(j * Math.PI / 3)).toFixed(1)}`).join(' ');
  const teile = [];
  // Namen der Bereiche außen
  SEKTOREN.forEach((sk, j) => {
    const w = (j + 0.5) * Math.PI / 3, r = S * 8.6;
    teile.push(`<text class="sektor" x="${(Math.cos(w) * r).toFixed(1)}" y="${(Math.sin(w) * r * 0.98).toFixed(1)}">${esc(sk.name)}</text>`);
  });
  for (const k of KNOTEN) {
    const [x, y] = pos(k), da = hat.has(k.id), kb = !da && knotenKaufbar(m, k), preis = knotenPreis(m, k), leisten = kb && (m.wissen || 0) >= preis;
    const kl = ['knoten', da ? 'hat' : kb ? 'offen' : 'zu', leisten ? 'leistbar' : '', k.gross ? 'gross' : '', knotenWahl === k.id ? 'gewaehlt' : '', k.d === 0 ? 'mitte' : ''].join(' ');
    teile.push(`<g class="${kl}" data-k="${k.id}" tabindex="${kb || da ? 0 : -1}" role="button" aria-label="${esc(k.name)}">
      <polygon points="${ecken(x, y, S * 0.93)}"/>
      <use href="#i-${k.d === 0 ? 'feuer' : knotenIcon(k)}" x="${x - 9}" y="${y - 15}" width="18" height="18"/>
      <text x="${x}" y="${y + 15}">${k.d === 0 ? '' : esc(knotenKurz(k))}</text></g>`);
  }
  const b = S * 1.5 * 8 + S * 2 + 120, h = S * 1.7320508 * 9 + 70;
  $('ahnen-raster').innerHTML = `<svg viewBox="${-b / 2} ${-h / 2} ${b} ${h}" class="karte-svg">${teile.join('')}</svg>`;
  knotenInfo();
  $('staerken-liste').innerHTML = effektListe(m).map(([a, w]) => `<div class="wert"><span>${esc(a)}</span><b>${esc(w)}</b></div>`).join('') || '<p class="leise-text">Noch keine. Schalte Felder frei, um jede neue Insel leichter zu machen.</p>';
  $('a-insel').textContent = stand.lauf && !stand.lauf.ende ? 'Weiterspielen' : m.angebote ? 'Nächste Insel wählen' : 'Neue Insel';
}
function knotenInfo() {
  const m = stand.meta, box = $('knoten-info');
  const k = knotenWahl && KNOTEN_MAP.get(knotenWahl);
  if (!k) { box.innerHTML = '<h3>Wähle ein Feld</h3><p class="leise-text">Golden umrandete Felder kannst du freischalten. Weiter außen wirken sie stärker, die Ecken sind besonders.</p>'; return; }
  const hat = (m.knoten || []).includes(k.id), kb = knotenKaufbar(m, k), preis = knotenPreis(m, k);
  const sk = SEKTOREN.find(x => x.id === k.sektor);
  box.innerHTML = `<p class="knoten-bereich">${sk ? esc(sk.name) : 'Mitte'}${k.gross ? ' · besonderes Feld' : ''}</p><h3>${esc(k.name)}</h3>
    <p class="knoten-wirkung">${k.d === 0 ? 'Hier beginnt alles.' : esc(knotenText(k))}</p>
    ${hat ? '<p class="knoten-status gruen">Freigeschaltet</p>' : kb ? `<button class="knopf ${(m.wissen || 0) >= preis ? 'haupt' : 'zweit'} breit" id="knoten-kauf" ${(m.wissen || 0) >= preis ? '' : 'disabled'}>Freischalten · ${preis} Wissen</button>${(m.wissen || 0) < preis ? `<p class="kosten">Es fehlen ${preis - (m.wissen || 0)} Wissen.</p>` : ''}` : '<p class="knoten-status">Erst ein Nachbarfeld freischalten.</p>'}`;
  const b = $('knoten-kauf');
  if (b) b.onclick = () => {
    try { stand.meta = knotenKaufen(stand.meta, k.id); sfx.ausbauen(); speicher.sichern(stand, true); ahnenBauen(); } catch (err) { b.textContent = err.message; }
  };
}
$('ahnen-raster').onclick = e => {
  const g = e.target.closest('[data-k]');
  if (!g) return;
  knotenWahl = g.dataset.k; sfx.klick();
  ahnenBauen();
};
$('ahnen-raster').onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-k]')) { e.preventDefault(); e.target.closest('[data-k]').dispatchEvent(new MouseEvent('click', { bubbles: true })); } };
$('a-zurueck').onclick = () => { zeige('menue'); menueZeigen(); };
$('a-insel').onclick = () => spielen();

// ---------- Dialoge ----------
function fragen(text, ja = 'Ja', gefahr = false) {
  return new Promise(res => {
    const d = $('d-frage');
    let antwort = false;
    $('frage-text').textContent = text;
    $('frage-ja').textContent = ja;
    $('frage-ja').className = 'knopf ' + (gefahr ? 'gefahr-voll' : 'haupt');
    d.onclick = e => { const b = e.target.closest('[data-antwort]'); if (b) { antwort = b.dataset.antwort === 'ja'; d.close(); } };
    d.onclose = () => res(antwort);
    d.showModal();
  });
}
document.querySelectorAll('[data-schliessen]').forEach(b => b.onclick = () => b.closest('dialog').close());
const offeneDialoge = () => [...document.querySelectorAll('dialog')].filter(d => d.open);
const dialogOffen = () => offeneDialoge().length > 0;

$('d-pause').onclick = async e => {
  const a = e.target.closest('[data-aktion]')?.dataset.aktion;
  if (!a) return;
  const d = $('d-pause');
  if (a === 'weiter') d.close();
  if (a === 'anleitung') $('d-anleitung').showModal();
  if (a === 'einstellungen') einstellungenZeigen();
  if (a === 'menue') { d.close(); await speicher.sichern(stand, true); zeige('menue'); menueZeigen(); }
};

async function weiterziehenFragen() {
  const z = stand.lauf;
  if (!z.gerettet) return;
  const w = wissenVon(z);
  if (await fragen(`Die ganze Insel ist erkundet. Deine Leute ziehen weiter zur nächsten Insel, du bekommst ${w.summe} Wissen für die Chronik.`, 'Weiterziehen')) anwenden(z, { art: 'weiterziehen' });
}
async function aufgebenFragen() {
  const z = stand.lauf;
  if (!z || z.ende) return;
  if (await fragen('Diese Insel aufgeben und neu anfangen? Gebäude und Vorräte sind dann weg, Wissen gibt es dafür keins.', 'Aufgeben', true)) { anwenden(z, { art: 'aufgeben' }); $('d-einstellungen').close(); }
}

// Zählt die Insel in die Gesamtstatistik
function statistikAddieren(z) {
  const st = stand.meta.stat = { ...neueStat(), ...(stand.meta.stat || {}) };
  st.erkundet += z.stats.gelichtet || 0; st.gebaut += z.stats.gebaut || 0; st.ausgebaut += z.stats.ausgebaut || 0;
  st.regionen += z.stats.regionen || 0; st.verdient += Math.round(z.stats.verdient || 0); st.funde += z.stats.funde || 0;
  st.spitze = Math.max(st.spitze || 0, z.stats.spitze || 0);
}

function endeZeigen(z) {
  endeGezeigt = true;
  const m = stand.meta, I = info(z), weiter = z.ende === 'weiter';
  const w = weiter ? wissenVon(z) : null;
  if (!z.ausgewertet) {
    z.ausgewertet = true;
    statistikAddieren(z);
    m.inseln++;
    if (weiter) { m.wissen = (m.wissen || 0) + z.wissen; m.gerettet = (m.gerettet || 0) + 1; m.insel++; m.angebote = angeboteErzeugen(m); }
    erfolgeMelden(erfolgePruefen(m, z));
    speicher.sichern(stand, true);
  }
  $('d-ende').innerHTML = `<div class="ende-kopf"><h2>${weiter ? 'Die Insel ist erkundet' : 'Insel aufgegeben'}</h2><p>${weiter ? 'Kein Nebel mehr. Deine Leute packen und ziehen weiter.' : 'Ein neuer Anfang auf einer neuen Insel.'}</p></div>
    <dl class="ende-werte">
      <div><dt>Erkundet</dt><dd>${I.gelichtet}/${I.gesamt}</dd></div>
      <div><dt>Meiste Leute</dt><dd>${z.stats.spitze}</dd></div>
      <div><dt>Regionen</dt><dd>${z.stats.regionen || 0}/${z.regionen?.length || 0}</dd></div>
      <div><dt>Spielzeit</dt><dd>${dauerText(z.t)}</dd></div>
    </dl>
    ${w ? `<div class="wissen-rechnung">${w.teile.map(([n, v, r]) => `<div class="wert"><span>${esc(n)} <small>${esc(r)}</small></span><b>+${v}</b></div>`).join('')}${w.faktor !== 1 ? `<div class="wert"><span>Merkmale der Insel</span><b>×${w.faktor.toLocaleString('de-DE', { maximumFractionDigits: 2 })}</b></div>` : ''}</div>
    <div class="ende-erbe"><b>+${z.wissen}</b><span>Wissen für die Chronik</span></div>` : ''}
    <div class="knopf-stapel">
      ${w ? '<button class="knopf haupt breit" data-e="ahnen">Zur Chronik</button><button class="knopf zweit breit" data-e="neu">Nächste Insel wählen</button>' : '<button class="knopf haupt breit" data-e="neu">Neue Insel</button>'}
    </div>`;
  const d = $('d-ende');
  d.onclick = e => {
    const b = e.target.closest('[data-e]');
    if (!b) return;
    d.close();
    stand.lauf = null;
    if (b.dataset.e === 'ahnen') ahnenZeigen(); else spielen();
  };
  d.oncancel = e => e.preventDefault();
  if (weiter) sfx.erfolg();
  setTimeout(() => d.showModal(), 600);
}

// ---------- Erfolge und Statistik ----------
function erfolgeMelden(neu) {
  for (const e of neu) { meldung(`Erfolg: ${e.name} · +${e.wissen} Wissen`, 'erfolg'); sfx.erfolg(); }
  if (neu.length) speicher?.sichern(stand);
}
function erfolgeZeigen() {
  const m = stand.meta, st = { ...neueStat(), ...(m.stat || {}) }, z = stand.lauf && !stand.lauf.ende ? stand.lauf : null;
  const jetzt = k => (z ? (k === 'spitze' ? 0 : Math.round(z.stats[k === 'erkundet' ? 'gelichtet' : k] || 0)) : 0);
  const werte = [
    ['Spielzeit', dauerText(st.zeit)], ['Inseln ganz erkundet', m.gerettet || 0], ['Felder erkundet', zahl(st.erkundet + jetzt('erkundet'))],
    ['Gebäude gebaut', zahl(st.gebaut + jetzt('gebaut'))], ['Ausbauten', zahl(st.ausgebaut + jetzt('ausgebaut'))], ['Regionen erschlossen', zahl(st.regionen + jetzt('regionen'))],
    ['Münzen verdient', zahl(st.verdient + jetzt('verdient'))], ['Funde im Nebel', zahl(st.funde + jetzt('funde'))], ['Meiste Leute', Math.max(st.spitze, z?.stats.spitze || 0)],
  ];
  const d = $('d-erfolge'), hat = m.erfolge || {};
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Erfolge und Statistik</h2>
    <dl class="statistik">${werte.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(String(b))}</dd></div>`).join('')}</dl>
    <h3 class="unter-titel">Erfolge <small>${Object.keys(hat).length}/${ERFOLGE.length}</small></h3>
    <ul class="erfolge">${ERFOLGE.map(e => `<li class="${hat[e.id] ? 'an' : ''}"><svg><use href="#i-${hat[e.id] ? 'pokal' : 'wissen'}"/></svg><div><b>${esc(e.name)}</b><small>${esc(e.text)}</small></div><span>+${e.wissen}</span></li>`).join('')}</ul>`;
  d.querySelector('[data-schliessen]').onclick = () => d.close();
  d.showModal();
}

// ---------- Einstellungen ----------
function einstellungenZeigen() {
  const d = $('d-einstellungen');
  const seg = (id, opts) => `<div class="segment" data-e="${id}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(einst[id]) === String(v) ? 'an' : ''}">${t}</button>`).join('')}</div>`;
  const zeile = (t, u, ctl) => `<div class="einst-zeile"><div><b>${t}</b><small>${u}</small></div>${ctl}</div>`;
  const imSpiel = schirm === 'spiel' && stand?.lauf && !stand.lauf.ende;
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Einstellungen</h2>
    <div class="einst-gruppe"><h4>Ton</h4>
      ${zeile('Geräusche', 'Bauen, Erkunden, Münzen', seg('ton', [[0, 'Aus'], [0.25, 'Leise'], [0.5, 'Mittel'], [0.85, 'Laut']]))}
      ${zeile('Umgebung', 'Wind und knisterndes Feuer', seg('umgebung', [[0, 'Aus'], [0.5, 'Leise'], [1, 'Mittel']]))}</div>
    <div class="einst-gruppe"><h4>Anzeige</h4>
      ${zeile('Grafik', 'Niedrig spart Akku auf schwachen Geräten', seg('grafik', [['hoch', 'Hoch'], ['mittel', 'Mittel'], ['niedrig', 'Niedrig'], ['auto', 'Auto']]))}
      ${zeile('Oberfläche', 'Größe von Leisten und Karten', seg('groesse', [['klein', 'Klein'], ['normal', 'Normal'], ['gross', 'Groß']]))}
      ${zeile('Ertragszahlen', 'Kleine Zahlen über den Gebäuden', seg('zahlen', [[true, 'An'], [false, 'Aus']]))}
      ${zeile('Hinweise auf der Karte', '„Lager voll“, „niemand da“', seg('hinweise', [[true, 'An'], [false, 'Aus']]))}
      ${zeile('Regionsgrenzen', 'Gestrichelte Linien zwischen Regionen', seg('grenzen', [['immer', 'Immer'], ['erkunden', 'Beim Erkunden'], ['aus', 'Aus']]))}</div>
    <div class="einst-gruppe"><h4>Steuerung</h4>
      ${zeile('Werkzeug nach dem Benutzen', 'Behalten heißt: mehrmals hintereinander bauen', seg('behalten', [[false, 'Abwählen'], [true, 'Behalten']]))}
      ${zeile('Vor dem Abreißen fragen', '', seg('abrissFragen', [[true, 'Ja'], [false, 'Nein']]))}
      ${zeile('Kamera beim Erkunden', 'Gleitet mit, wenn die Insel wächst', seg('kamera', [[true, 'Mitführen'], [false, 'Stehen lassen']]))}</div>
    <div class="einst-gruppe"><h4>Spiel</h4><div class="einst-knoepfe">
      <button class="knopf zweit" id="e-anleitung">So geht's</button><button class="knopf zweit" id="e-neues">Neu in ${esc(VERSION)}</button>
      ${imSpiel ? '<button class="knopf zweit gefahr" id="e-aufgeben">Insel aufgeben</button>' : ''}</div></div>
    <div class="einst-gruppe"><h4>Konto</h4>
      <div class="einst-zeile"><div><b>${ich ? esc(ich.name) : 'Nicht angemeldet'}</b><small>${ich?.gast ? 'Nur in diesem Browser gespeichert' : ich ? 'Spielstand in der Cloud, auf allen Geräten' : ''}</small></div>
      <div class="einst-knoepfe"><button class="knopf zweit" id="e-sichern">Jetzt speichern</button><button class="knopf zweit" id="e-export">Als Datei sichern</button><button class="knopf zweit" id="e-import">Datei laden</button></div></div>
      <input type="file" id="e-datei" accept="application/json,.json" hidden></div>`;
  d.querySelector('[data-schliessen]').onclick = () => d.close();
  d.querySelectorAll('.segment').forEach(sg => sg.onclick = e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const id = sg.dataset.e, v = b.dataset.v;
    einst[id] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
    sg.querySelectorAll('button').forEach(x => x.classList.toggle('an', x === b));
    einstSpeichern();
    if (id === 'umgebung') umgebung(einst.umgebung);
    sfx.klick();
  });
  $('e-anleitung').onclick = () => $('d-anleitung').showModal();
  $('e-neues').onclick = () => neuesZeigen();
  if ($('e-aufgeben')) $('e-aufgeben').onclick = aufgebenFragen;
  $('e-sichern').onclick = async () => { if (!stand) return; await speicher.sichern(stand, true); $('e-sichern').textContent = 'Gespeichert'; };
  $('e-export').onclick = () => {
    if (!stand) return;
    const blob = new Blob([JSON.stringify(stand)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `wisp-spielstand-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('e-import').onclick = () => $('e-datei').click();
  $('e-datei').onchange = async e => {
    const f = e.target.files[0];
    if (!f || !stand) return;
    try {
      const neu = anheben(JSON.parse(await f.text()));
      if (!neu?.meta) throw new Error();
      if (!await fragen('Diesen Spielstand laden? Der jetzige wird dabei ersetzt.', 'Laden')) return;
      stand = neu; await speicher.sichern(stand, true); d.close(); zeige('menue'); menueZeigen();
    } catch { meldung('Die Datei ist kein Spielstand.', 'warnung'); }
  };
  d.showModal();
}

// ---------- Neu in dieser Version ----------
const NEUES = [
  ['Münzen und Markt', 'Erkunden kostet jetzt Münzen. Sie kommen vom Lagerfeuer, als Steuern aus Hütten und vom neuen Markt, der volle Lager verkauft.'],
  ['Regionen', 'Jede Insel besteht aus benannten Gebieten. Ganz erkundet bringen sie +25 % für alle Gebäude darin, dazu eine Belohnung. Jede Region hat ein besonderes Feld, auf dem ein Gebäude doppelt bringt.'],
  ['Neue Gebäude', 'Markt, Brunnen und Rathaus. Die Laterne und der Schrein sind weg.'],
  ['Werkzeuge', 'Unten: Erkunden, Bauen, Ausbauen, Abreißen und eine Dorf-Übersicht. Abreißen gibt einen Teil der Kosten zurück.'],
  ['Klarere Karte', 'Ertragszahlen über den Gebäuden, Hinweise wie „Lager voll“, beim Bauen steht der Bonus auf jedem Feld. Kosten sind grün, wenn genug da ist.'],
  ['Weiterziehen statt Neubeginn', 'Eine Insel endet, wenn sie ganz erkundet ist. Dann gibt es Wissen und du wählst die nächste Insel aus drei Angeboten.'],
  ['Chronik', 'Wissen gibst du auf einer Karte aus Feldern aus. Jedes freigeschaltete Feld öffnet seine Nachbarn.'],
  ['Erfolge, Statistik, Einstellungen', 'Mit Ton, Grafikstufe, Oberflächengröße und Spielstand als Datei.'],
  ['Tasten', 'Esc und die Zurück-Taste der Maus schließen Schritt für Schritt, sonst öffnet Esc das Menü.'],
];
function neuesZeigen() {
  const d = $('d-neues');
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Neu in ${esc(VERSION)}</h2>
    <ul class="neues-liste">${NEUES.map(([t, x]) => `<li><b>${esc(t)}</b><span>${esc(x)}</span></li>`).join('')}</ul>
    <div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Schön</button></div>`;
  d.querySelectorAll('[data-schliessen]').forEach(b => b.onclick = () => d.close());
  d.showModal();
  try { localStorage.setItem('wisp.gesehen', VERSION); } catch { /* egal */ }
}

// ---------- Werkzeuge unten ----------
function gebaeudeFrei(z) { return BAU_REIHE.filter(t => z.frei.includes(t)); }
const ausbauFrei = z => z.aufgabe >= AUFGABEN.length - 1;
const WERKZEUGE = [
  { id: 'lichten', name: 'Erkunden', icon: 'erkunden', taste: '1', titel: 'Ein Feld am Rand aus dem Nebel holen', da: () => true },
  { id: 'menue', name: 'Bauen', icon: 'bauen', taste: '2', titel: 'Gebäude bauen (B)', da: z => gebaeudeFrei(z).length > 0 },
  { id: 'ausbauen', name: 'Ausbauen', icon: 'ausbauen', taste: '3', titel: 'Ein Gebäude ausbauen', da: z => ausbauFrei(z) },
  { id: 'abreissen', name: 'Abreißen', icon: 'abreissen', taste: '4', titel: 'Ein Gebäude abreißen, ein Teil der Kosten kommt zurück', da: z => z.felder.some(f => f.bau && f.bau !== 'feuer') },
  { id: 'dorf', name: 'Dorf', icon: 'dorf', taste: '5', titel: 'Übersicht über Leute, Einnahmen und Regionen', da: () => true },
];
const AUF_TEXT = { wiese: 'Wiese', wald: 'Wald', fels: 'Fels', wasser: 'Wasser' };
let leisteSchluessel = '';
function bauleisteBauen() {
  const z = stand.lauf;
  leisteSchluessel = '';
  $('baumenue').innerHTML = `<div class="baumenue-kopf"><h3>Bauen</h3><span class="leise-text">Beim Platzieren steht der Bonus auf jedem Feld</span><button class="schliessen" data-zu aria-label="Schließen">×</button></div>
    <div class="baumenue-raster">${gebaeudeFrei(z).map((t, k) => {
      const g = GEBAEUDE[t];
      return `<button class="bau-karte" data-typ="${t}"><span class="taste">${k + 1}</span>
        <span class="bau-bild"><svg><use href="#i-${ICON[t]}"/></svg></span>
        <span class="bau-text"><b>${esc(g.name)}</b>
          <span class="bau-auf">${g.auf.map(a => `<span class="gel gel-${a}"><svg><use href="#i-${GEL_ICON[a]}"/></svg>${AUF_TEXT[a]}</span>`).join('')}</span>
          <span class="was">${kurzText(t)}</span></span>
        <span class="bau-kosten"></span></button>`;
    }).join('')}</div>`;
  bauleisteFrei = z.frei.length;
}
// Was ein Gebäude bringt, in wenigen Worten mit Symbolen
function kurzText(t) {
  const r = (x) => `<svg class="mini res-${x}"><use href="#i-${RES_ICON[x]}"/></svg>`;
  const gel = (x) => `<svg class="mini"><use href="#i-${GEL_ICON[x]}"/></svg>`;
  return {
    holz: `${r('holz')} Holz · +25 % je ${gel('wald')} Wald daneben`,
    acker: `${r('nahrung')} Nahrung · +50 % mit ${gel('wasser')} Wasser daneben`,
    huette: `3 Betten · Bewohner zahlen ${r('muenzen')} Steuern`,
    stein: `${r('stein')} Stein · +25 % je ${gel('stein')} Fels daneben`,
    steg: `${r('nahrung')} Nahrung aus dem Wasser`,
    markt: `verkauft Volles für ${r('muenzen')} Münzen`,
    lager: 'Mehr Platz für Holz, Stein, Nahrung',
    brunnen: 'Äcker daneben +30 %, Hütten +1 Bett',
    rathaus: 'Alle Gebäude +10 %',
  }[t];
}
let bauleisteFrei = 0;
$('bauleiste').onclick = e => {
  const b = e.target.closest('[data-w]');
  if (!b) return;
  werkzeugKnopf(b.dataset.w);
  sfx.klick();
  hudZeit = 0;
};
function werkzeugKnopf(w) {
  const z = stand.lauf;
  const def = WERKZEUGE.find(x => x.id === w);
  if (!def || !def.da(z)) return;
  if (w === 'menue') { menueOffen = !menueOffen; if (menueOffen) { modus = null; panel = null; } return; }
  if (w === 'dorf') { panel = panel === 'dorf' ? null : 'dorf'; menueOffen = false; modus = null; auswahl = -1; return; }
  menueOffen = false; panel = null;
  werkzeugWaehlen(w);
}
$('baumenue').onclick = e => {
  if (e.target.closest('[data-zu]')) { menueOffen = false; hudZeit = 0; return; }
  const b = e.target.closest('[data-typ]');
  if (b) { werkzeugWaehlen(b.dataset.typ); menueOffen = false; sfx.waehlen(); }
  hudZeit = 0;
};
function werkzeugWaehlen(id) {
  const neu = ['lichten', 'ausbauen', 'abreissen'].includes(id) ? { art: id } : { art: 'bauen', typ: id };
  modus = modus && modus.art === neu.art && modus.typ === neu.typ ? null : neu;
  auswahl = -1; markiert = -1;
}

// ---------- Zurück: Esc und die Zurück-Taste der Maus ----------
function zurueck(vonEsc = false) {
  const offen = offeneDialoge();
  if (offen.length) {
    const d = offen[offen.length - 1];
    if (d.id !== 'd-ende') d.close();
    return;
  }
  if (schirm === 'spiel') {
    if (menueOffen || modus || auswahl >= 0 || markiert >= 0 || panel) { menueOffen = false; modus = null; auswahl = -1; markiert = -1; panel = null; hudZeit = 0; return; }
    $('d-pause').showModal();
    return;
  }
  if (schirm === 'ahnen') { zeige('menue'); menueZeigen(); return; }
  if (vonEsc && schirm === 'menue') $('d-anleitung').open && $('d-anleitung').close();
}
let letztesZurueck = 0;
function mausZurueck(e) {
  if (e.button !== 3) return;
  e.preventDefault();
  if (e.type !== 'mouseup') return;
  letztesZurueck = performance.now();
  zurueck();
}
addEventListener('mousedown', mausZurueck);
addEventListener('mouseup', mausZurueck);
// Falls der Browser die Zurück-Taste trotzdem als „Seite zurück“ nimmt: abfangen und im Spiel bleiben
try {
  history.pushState({ wisp: 1 }, '');
  addEventListener('popstate', () => {
    history.pushState({ wisp: 1 }, '');
    if (performance.now() - letztesZurueck > 400) zurueck();
  });
} catch { /* ohne History-API geht es auch */ }

// ---------- Eingabe auf der Insel ----------
const canvas = $('welt');
const zeigerListe = new Map();
let zug = null, pinch = null;
canvas.addEventListener('contextmenu', e => { e.preventDefault(); modus = null; markiert = -1; });
canvas.addEventListener('pointerdown', e => {
  if (e.button === 2 || e.button === 3 || e.button === 4) return;
  canvas.setPointerCapture(e.pointerId);
  zeigerListe.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (zeigerListe.size === 2) {
    const [a, b] = [...zeigerListe.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
    zug = null;
  } else zug = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, gezogen: false };
});
canvas.addEventListener('pointermove', e => {
  if (zeigerListe.has(e.pointerId)) zeigerListe.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (schirm !== 'spiel') return;
  if (pinch && zeigerListe.size === 2) {
    const [a, b] = [...zeigerListe.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    zeichner.zoomen(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch.d = d;
    return;
  }
  if (zug) {
    if (!zug.gezogen && Math.hypot(e.clientX - zug.sx, e.clientY - zug.sy) > 7) zug.gezogen = true;
    if (zug.gezogen) { zeichner.schieben(e.clientX - zug.x, e.clientY - zug.y); zug.x = e.clientX; zug.y = e.clientY; }
  }
  if (e.pointerType === 'mouse') { zeiger = { x: e.clientX, y: e.clientY }; hover = zeichner.feldUnter(e.clientX, e.clientY); }
});
canvas.addEventListener('pointerup', e => {
  zeigerListe.delete(e.pointerId);
  if (zeigerListe.size < 2) pinch = null;
  if (schirm !== 'spiel' || !zug) return;
  const geklickt = !zug.gezogen;
  zug = null;
  if (geklickt) tippen(e);
});
canvas.addEventListener('pointercancel', e => { zeigerListe.delete(e.pointerId); zug = null; pinch = null; });
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = -1; zeiger = null; } });
canvas.addEventListener('wheel', e => {
  if (schirm !== 'spiel') return;
  e.preventDefault();
  zeichner.zoomen(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
}, { passive: false });

const pruefenFuer = (z, m, i) => m.art === 'lichten' ? lichtenPruefen(z, i) : m.art === 'bauen' ? bauenPruefen(z, m.typ, i) : m.art === 'ausbauen' ? ausbauPruefen(z, i) : abreissenPruefen(z, i);

async function tippen(e) {
  const z = stand.lauf;
  if (!z || z.ende) return;
  if (menueOffen) { menueOffen = false; return; }
  const i = zeichner.feldUnter(e.clientX, e.clientY);
  zeiger = { x: e.clientX, y: e.clientY };
  const touch = e.pointerType !== 'mouse';
  if (touch) hover = i;
  if (i < 0) { markiert = -1; auswahl = -1; return; }
  if (modus) {
    // Am Handy erst antippen (Vorschau), dann ein zweites Mal zum Ausführen
    if (touch && markiert !== i) { markiert = i; return; }
    const m = modus;
    let r;
    if (m.art === 'abreissen') {
      const p = abreissenPruefen(z, i);
      if (!p.ok) { meldung(p.grund, 'warnung'); markiert = -1; return; }
      const name = GEBAEUDE[z.felder[i].bau].name;
      const zurueckText = Object.entries(p.zurueck).filter(([, v]) => v > 0).map(([rr, v]) => `${zahl(v)} ${RES_NAME[rr]}`).join(', ');
      if (einst.abrissFragen && !await fragen(`${name} abreißen? ${zurueckText ? `Du bekommst ${zurueckText} zurück.` : 'Es kommt nichts zurück.'}`, 'Abreißen', true)) { markiert = -1; return; }
      r = anwenden(z, { art: 'abreissen', feld: i });
    } else r = anwenden(z, m.art === 'bauen' ? { art: 'bauen', typ: m.typ, feld: i } : { art: m.art, feld: i });
    if (r.ok) {
      effekteListe.push({ i, t0: performance.now() / 1000 });
      if (m.art === 'lichten' && einst.kamera) zeichner.nachfuehren();
      ({ lichten: sfx.erkunden, bauen: sfx.bauen, ausbauen: sfx.ausbauen, abreissen: sfx.abriss })[m.art]?.();
      // Nach jeder Aktion ist das Werkzeug wieder abgewählt (mit Umschalt oder der Einstellung „Behalten“ bleibt es aktiv)
      if (!e.shiftKey && !einst.behalten) modus = null;
      else if (modus && !pruefenFuer(z, modus, i).ok && modus.art !== 'lichten' && modus.art !== 'bauen') { /* bleibt */ }
      speicher.sichern(stand);
    } else { meldung(r.grund, 'warnung'); sfx.fehler(); }
    markiert = -1;
    return;
  }
  // Ohne Werkzeug: Gebäude anklicken zeigt Details
  auswahl = z.felder[i].bau ? (auswahl === i ? -1 : i) : -1;
  if (auswahl >= 0) panel = null;
  markiert = -1;
}

addEventListener('keydown', e => {
  if (e.key === 'Escape' && schirm === 'ahnen') { zurueck(true); return; }
  if (schirm !== 'spiel' || e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (dialogOffen()) return;   // Dialoge schließen sich mit Esc von selbst
  const z = stand.lauf;
  const n = parseInt(e.key, 10);
  if (menueOffen && n >= 1 && n <= 9) { const t = gebaeudeFrei(z)[n - 1]; if (t) { werkzeugWaehlen(t); menueOffen = false; e.preventDefault(); } return; }
  const w = WERKZEUGE.find(x => x.taste === e.key);
  if (w) { werkzeugKnopf(w.id); e.preventDefault(); return; }
  if (e.key === 'b' || e.key === 'B') { werkzeugKnopf('menue'); e.preventDefault(); return; }
  if (e.key === 'd' || e.key === 'D') { werkzeugKnopf('dorf'); e.preventDefault(); return; }
  if (e.key === 'Escape') { zurueck(true); e.preventDefault(); }
});
$('k-menue').onclick = () => $('d-pause').showModal();
addEventListener('resize', () => { if (schirm !== 'spiel') demoKamera(); });

// ---------- HUD ----------
let hudZeit = 0;
function raten(z, I) {
  const r = { holz: 0, stein: 0, nahrung: 0, muenzen: 0 }, B = besetzung(z), quelle = { steuer: 0, markt: 0, feuer: 0 };
  const hunger = z.vorrat.nahrung <= 0;
  for (const i of I.bauten) {
    const f = z.felder[i];
    for (const [k, v] of Object.entries(ertragVon(z, i, I, leuteFuer(z, i, B)))) {
      const w = v * (hunger && k !== 'nahrung' && f.bau !== 'acker' && f.bau !== 'steg' ? 0.5 : 1);
      r[k] += w;
      if (k === 'muenzen') quelle[f.bau === 'huette' ? 'steuer' : f.bau === 'markt' ? 'markt' : 'feuer'] += w;
    }
  }
  const frei = z.leute.filter(p => p.job == null).length;
  if (z.vorrat.holz < I.grenze.holz) r.holz += frei * SAMMELN;
  const gegessen = z.leute.length * ESSEN;
  const erzeugt = r.nahrung;
  r.nahrung -= gegessen;
  return { r, B, quelle, frei, gegessen, erzeugt };
}

function hudAktualisieren(z, jetzt) {
  if (jetzt - hudZeit < 0.12) return;
  hudZeit = jetzt;
  const I = info(z), R = raten(z, I), { r, B } = R;
  const chip = (id, wert, unter, art) => {
    const c = $(id);
    c.querySelector('b').textContent = wert;
    const s = c.querySelector('small');
    s.textContent = unter; s.className = art || (unter.startsWith('+') ? 'plus' : unter.startsWith('−') ? 'minus' : '');
  };
  // Leute: wie viele, und ob Arbeit oder Leute fehlen
  const plaetze = I.bauten.reduce((s, i) => s + arbeitsplaetze(z.felder[i]), 0);
  const besetzt = z.leute.length - R.frei, offen = Math.max(0, plaetze - besetzt);
  chip('v-leute', `${z.leute.length}/${I.wohnen}`, R.frei ? `${R.frei} ohne Arbeit` : offen ? `${offen} Plätze offen` : '', R.frei ? 'minus' : offen ? 'gold' : '');
  const li = `<h4>Leute</h4>
    <div class="zeile"><span>Leute / Betten</span><b>${z.leute.length} / ${I.wohnen}</b></div>
    <div class="zeile"><span>Arbeitsplätze</span><b>${besetzt} / ${plaetze} besetzt</b></div>
    <div class="zeile"><span>Ohne Arbeit</span><b>${R.frei}</b></div>
    <div class="zeile"><span>Nahrung</span><b>${rate(R.erzeugt)} / ${rate(-R.gegessen)}</b></div>
    <p>${leuteHinweis(z, I, R, offen)}</p>`;
  const lk = $('leute-info');
  if (lk._html !== li) { lk.innerHTML = li; lk._html = li; }
  for (const res of ['holz', 'stein', 'nahrung']) {
    const voll = z.vorrat[res] >= I.grenze[res] - 0.01;
    chip('v-' + res, `${zahl(z.vorrat[res])}/${zahl(I.grenze[res])}`, voll ? 'voll' : Math.abs(r[res]) < 0.005 ? '' : rate(r[res]), voll ? 'gold' : '');
    const c = $('v-' + res);
    c.classList.toggle('voll', voll);
    c.classList.toggle('knapp', res === 'nahrung' && z.vorrat.nahrung < 1);
    c.querySelector('.fuell i').style.width = Math.min(100, z.vorrat[res] / Math.max(1, I.grenze[res]) * 100).toFixed(1) + '%';
  }
  chip('v-muenzen', zahl(z.vorrat.muenzen), Math.abs(r.muenzen) < 0.005 ? '' : rate(r.muenzen));

  // Werkzeugleiste
  if (bauleisteFrei !== z.frei.length) bauleisteBauen();
  const aufgabe = AUFGABEN[z.aufgabe];
  const schl = WERKZEUGE.map(w => w.da(z) ? 1 : 0).join('');
  if (schl !== leisteSchluessel) {
    leisteSchluessel = schl;
    $('bauleiste').innerHTML = WERKZEUGE.filter(w => w.da(z)).map(w => `<button class="bau-knopf" data-w="${w.id}" title="${esc(w.titel)} (Taste ${w.taste})"><span class="taste">${w.taste}</span><svg><use href="#i-${w.icon}"/></svg><span class="name">${w.name}</span><span class="preis"></span></button>`).join('');
  }
  const knopf = id => document.querySelector(`.bau-knopf[data-w=${id}]`);
  const lk2 = { muenzen: kostenLichten(z) };
  const lknopf = knopf('lichten');
  if (lknopf) {
    const lp = lknopf.querySelector('.preis'), lh = kostenHtml(lk2, z.vorrat);
    if (lp._html !== lh) { lp.innerHTML = lh; lp._html = lh; }
    lknopf.classList.toggle('aktiv', modus?.art === 'lichten');
    lknopf.classList.toggle('arm', z.vorrat.muenzen < lk2.muenzen);
    lknopf.classList.toggle('zeigen', aufgabe?.id === 'lichten' && !modus);
  }
  const bauAufgabe = aufgabe && GEBAEUDE[aufgabe.id] ? aufgabe.id : null;
  const bk = knopf('menue');
  if (bk) {
    bk.classList.toggle('aktiv', menueOffen || modus?.art === 'bauen');
    bk.classList.toggle('zeigen', !!bauAufgabe && !menueOffen && modus?.typ !== bauAufgabe);
    const gw = bk.querySelector('.preis'), gwt = modus?.art === 'bauen' ? GEBAEUDE[modus.typ].name : '';
    if (gw.textContent !== gwt) gw.textContent = gwt;
  }
  knopf('ausbauen')?.classList.toggle('aktiv', modus?.art === 'ausbauen');
  knopf('ausbauen')?.classList.toggle('zeigen', aufgabe?.id === 'ausbau' && !modus && auswahl < 0);
  knopf('abreissen')?.classList.toggle('aktiv', modus?.art === 'abreissen');
  knopf('dorf')?.classList.toggle('aktiv', panel === 'dorf');
  $('baumenue').hidden = !menueOffen;
  if (menueOffen) document.querySelectorAll('.bau-karte').forEach(b => {
    const t = b.dataset.typ, k = kostenNeu(z, t), el = b.querySelector('.bau-kosten'), h = kostenHtml(k, z.vorrat);
    if (el._html !== h) { el.innerHTML = h; el._html = h; }
    b.classList.toggle('arm', !Object.entries(k).every(([rr, v]) => z.vorrat[rr] >= v));
    b.classList.toggle('zeigen', bauAufgabe === t);
  });
  // Hinweis, solange ein Werkzeug aktiv ist
  const hw = $('werkzeug-hinweis');
  const ht = !modus ? '' : (modus.art === 'lichten' ? 'Erkunden: Klicke auf ein umrandetes Nebelfeld'
    : modus.art === 'bauen' ? `${GEBAEUDE[modus.typ].name}: Klicke auf ein umrandetes Feld, die Zahl zeigt den Bonus`
      : modus.art === 'ausbauen' ? 'Ausbauen: Klicke auf ein Gebäude' : 'Abreißen: Klicke auf ein Gebäude') + (istTouch() ? '' : ' · Esc bricht ab');
  if (hw.textContent !== ht) hw.textContent = ht;
  hw.hidden = !modus;
  hw.classList.toggle('gefahr', modus?.art === 'abreissen');

  // Aufgabe
  const ak = $('aufgabe');
  if (aufgabe) {
    const f = aufgabe.fortschritt ? aufgabe.fortschritt(z) : null;
    const html = `<span class="schritt">Aufgabe ${z.aufgabe + 1}/${AUFGABEN.length}</span><h3>${esc(aufgabe.titel)}</h3><p>${esc(aufgabe.text)}</p>${f ? `<div class="balken"><i style="width:${f[0] / f[1] * 100}%"></i></div>` : ''}<div class="belohnung"><span>Belohnung</span>${gewinnHtml(aufgabe.belohnung)}</div>`;
    if (ak._html !== html) { ak.innerHTML = html; ak._html = html; }
    ak.hidden = false;
  } else ak.hidden = true;
  if (!stand.meta.tutorial && z.aufgabe >= AUFGABEN.length) { stand.meta.tutorial = true; speicher.sichern(stand); }

  // Ziel: Erkunden, Regionen, Weiterziehen
  const anteil = I.gelichtet / I.gesamt;
  const regs = z.regionen || [], fertig = regs.filter(x => x.erschlossen).length;
  const zielHtml = `<h3>${z.name ? esc(z.name) : 'Insel ' + z.insel}${z.name ? `<small>Insel ${z.insel}</small>` : ''}</h3>
    ${z.merkmale?.length ? `<div class="merkmale">${z.merkmale.map(id => `<span class="merkmal" title="${esc(MERKMALE[id]?.text || '')}">${esc(MERKMALE[id]?.name || id)}</span>`).join('')}</div>` : ''}
    <div class="ziel-zeile"><span>Erkundet</span><b>${I.gelichtet}/${I.gesamt}</b><div class="balken"><i style="width:${(anteil * 100).toFixed(1)}%"></i></div></div>
    ${regs.length ? `<div class="ziel-zeile"><span>Regionen</span><b>${fertig}/${regs.length}</b><div class="punkte">${regs.map(x => `<i class="${x.erschlossen ? 'an' : ''}" title="${esc(x.name)}"></i>`).join('')}</div></div>` : ''}
    ${z.gerettet ? `<button class="knopf haupt breit" id="weiter-knopf">Weiterziehen · +${wissenVon(z).summe} Wissen</button>` : '<p class="ziel-text">Ist alles erkundet, ziehen deine Leute weiter und du bekommst Wissen.</p>'}`;
  const ziel = $('ziel');
  if (ziel._html !== zielHtml) { ziel.innerHTML = zielHtml; ziel._html = zielHtml; if ($('weiter-knopf')) $('weiter-knopf').onclick = weiterziehenFragen; }
  ziel.classList.toggle('bereit', z.gerettet);
  // Meldungen
  for (const m of z.log) {
    if (m.n <= letzteMeldung) continue;
    letzteMeldung = m.n;
    if (m.art !== 'leise') meldung(m.text, m.art);
    if (m.art === 'gut' && /erschlossen|Fund|Aufgabe/.test(m.text)) sfx.muenzen();
  }
  const hu = document.querySelector('.hud-unten');
  if (hu) document.documentElement.style.setProperty('--unten', hu.offsetHeight + 'px');
  feldInfo(z, I, B);
  gebaeudeKarte(z, I, B, R);
  dorfKarte(z, I, R, plaetze, besetzt);
}

// Warum gerade nichts vorangeht, in einem Satz
function leuteHinweis(z, I, R, offen) {
  if (z.vorrat.nahrung < 1 && R.erzeugt < R.gegessen) return 'Es fehlt Nahrung. Baue Äcker oder Fischerstege.';
  if (R.frei > 0) {
    const voll = ['holz', 'stein', 'nahrung'].filter(x => z.vorrat[x] >= I.grenze[x] - 0.01);
    return `${R.frei} haben keine Arbeit und sammeln Brennholz. Baue etwas mit Arbeitsplätzen.`;
  }
  const voll = ['holz', 'stein', 'nahrung'].filter(x => z.vorrat[x] >= I.grenze[x] - 0.01);
  if (voll.length) return `Das Lager für ${voll.map(x => RES_NAME[x]).join(' und ')} ist voll. Der Überschuss geht billig weg; ein Markt bringt den vollen Preis, ein Lager schafft Platz.`;
  if (offen > 0) {
    if (z.leute.length >= I.wohnen) return `${offen} Arbeitsplätze sind frei, aber alle Betten belegt. Baue eine Hütte, dann kommen mehr Leute.`;
    if (R.erzeugt <= R.gegessen) return `${offen} Arbeitsplätze sind frei. Neue Leute kommen erst, wenn mehr Nahrung da ist.`;
    return `${offen} Arbeitsplätze sind frei. Neue Leute sind unterwegs.`;
  }
  return 'Alle haben Arbeit.';
}

function meldung(text, art = 'info') {
  if (!text) return;
  const ul = $('meldungen');
  const li = document.createElement('li');
  li.className = art; li.textContent = text;
  ul.append(li);
  while (ul.children.length > 4) ul.firstElementChild.remove();
  setTimeout(() => { li.classList.add('weg'); setTimeout(() => li.remove(), 700); }, art === 'warnung' ? 4000 : 5500);
}

const nameVon = was => GEBAEUDE[was]?.name || gelaendeName(was);

// Info zum Feld unter dem Zeiger, mit Vorschau je nach Werkzeug
function feldInfo(z, I, B) {
  const box = $('feld-info');
  const i = hover >= 0 ? hover : markiert;
  vorschau = null;
  if (i >= 0 && modus) vorschau = pruefenFuer(z, modus, i);
  if (i < 0 || dialogOffen() || (!modus && i === auswahl)) { box.hidden = true; return; }
  const f = z.felder[i], reg = regionVon(z, i), zeilen = [];
  let titel;
  if (f.nebel) {
    titel = 'Nebel';
    zeilen.push(f.fund ? 'Hier glitzert etwas.' : 'Was darunter liegt, zeigt sich beim Erkunden.');
  } else {
    titel = f.bau ? `${GEBAEUDE[f.bau].name}${f.bau !== 'feuer' ? ' · Stufe ' + f.stufe : ''}` : gelaendeName(f.typ);
    if (f.besonders) zeilen.push(`<span class="gold">${esc(besondersName(f.typ))}: Ein Gebäude hier bringt doppelt.</span>`);
    if (f.bau && !modus) {
      const n = B.arb.get(i) || 0, pl = arbeitsplaetze(f);
      if (pl) zeilen.push(`${n} von ${pl} arbeiten hier`);
      zeilen.push('Klicken für Details');
    } else if (!f.bau && !modus) zeilen.push(f.typ === 'wiese' ? 'Platz für Acker, Hütte, Markt, Lager, Brunnen' : f.typ === 'wald' ? 'Platz für Holzfäller oder Lager' : f.typ === 'fels' ? 'Platz für Steinbruch, Markt, Lager' : 'Platz für einen Fischersteg');
  }
  if (reg) {
    const st = regionStand(z, reg.id);
    zeilen.push(`<span class="region-zeile"><svg><use href="#i-region"/></svg>${esc(reg.name)} · ${reg.erschlossen ? `erschlossen, +${prozent(REGION_BONUS)}` : `${st.licht}/${st.alle} erkundet`}</span>`);
  }
  let extra = '';
  if (vorschau && modus) {
    const touchHinweis = istTouch() && markiert === i ? '<br>Nochmal tippen zum Bestätigen' : '';
    if (modus.art === 'lichten') {
      extra = vorschau.ok ? `<div class="zauber"><span class="zeile-kosten">Erkunden ${kostenHtml(vorschau.kosten, z.vorrat)}</span>${touchHinweis}</div>`
        : `<div class="zauber nein">${esc(vorschau.grund || '')}${vorschau.kosten ? `<span class="zeile-kosten">${kostenHtml(vorschau.kosten, z.vorrat)}</span>` : ''}</div>`;
    } else if (modus.art === 'bauen') {
      if (vorschau.ok) {
        const b = bonusFuer(z, modus.typ, i), teile = b.teile.map(t => `+${prozent(t.bonus)} ${t.n}× ${nameVon(t.was)}`);
        if (b.besonders) teile.push('×2 besonderes Feld');
        if (b.region) teile.push(`+${prozent(b.region)} Region`);
        if (b.betten) teile.push(`+${b.betten} Bett durch Brunnen`);
        extra = `<div class="zauber"><span class="zeile-kosten">${esc(GEBAEUDE[modus.typ].name)} ${kostenHtml(vorschau.kosten, z.vorrat)}</span>${teile.length ? `<br>${esc(teile.join(' · '))}` : GEBAEUDE[modus.typ].nachbar ? '<br>Ohne Nachbar-Bonus' : ''}${touchHinweis}</div>`;
      } else extra = `<div class="zauber nein">${esc(vorschau.grund || '')}${vorschau.kosten ? `<span class="zeile-kosten">${kostenHtml(vorschau.kosten, z.vorrat)}</span>` : ''}</div>`;
    } else if (modus.art === 'ausbauen') {
      if (f.bau) {
        const vn = ausbauVorschau(z, i).slice(0, 2).map(([l, a, b]) => `${l} ${a} → ${b}`).join(' · ');
        extra = `<div class="zauber${vorschau.ok ? '' : ' nein'}">${vorschau.ok ? `Auf Stufe ${f.stufe + 1}` : esc(vorschau.grund || '')}${vn ? `<br>${esc(vn)}` : ''}${vorschau.kosten ? `<span class="zeile-kosten">${kostenHtml(vorschau.kosten, z.vorrat)}</span>` : ''}${touchHinweis}</div>`;
      } else extra = '<div class="zauber nein">Hier steht kein Gebäude.</div>';
    } else if (modus.art === 'abreissen') {
      extra = vorschau.ok ? `<div class="zauber nein">Abreißen, zurück: <span class="zeile-kosten">${gewinnHtml(vorschau.zurueck) || 'nichts'}</span>${touchHinweis}</div>` : `<div class="zauber nein">${esc(vorschau.grund || 'Hier steht kein Gebäude.')}</div>`;
    }
  }
  box.innerHTML = `<div class="titel">${esc(titel)}</div>${zeilen.map(t => `<div class="zeile">${t}</div>`).join('')}${extra}`;
  box.hidden = false;
  if (!istTouch() && zeiger) {
    const b = box.offsetWidth, h = box.offsetHeight;
    let x = zeiger.x + 22, y = zeiger.y + 22;
    if (x + b > innerWidth - 10) x = zeiger.x - b - 16;
    if (y + h > innerHeight - 140) y = zeiger.y - h - 16;
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
}

// Was ein Ausbau ändert: [Bezeichnung, vorher, nachher]
function ausbauVorschau(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f.bau], out = [];
  if (!g || f.stufe >= MAX_STUFE) return out;
  const werte = () => {
    const I = info(z);
    const w = {};
    if (g.prod || g.handel) {
      const e = ertragVon(z, i, I, f.bau === 'huette' ? 1 : g.arbeit ? 1 : 1);
      const r = Object.keys(e).find(k => e[k] > 0);
      if (r) w.ertrag = [r, e[r]];
    }
    w.arbeit = arbeitsplaetze(f); w.betten = wohnplaetze(z, i);
    if (g.lager) w.lager = g.lager * f.stufe * (f.besonders ? 2 : 1) * z.eff.lager;
    if (g.global) w.global = g.global * f.stufe * (f.besonders ? 2 : 1);
    if (f.bau === 'brunnen') w.brunnen = 0.3 * f.stufe * (f.besonders ? 2 : 1);
    return w;
  };
  const a = werte(); f.stufe++; const b = werte(); f.stufe--;
  if (a.ertrag && b.ertrag && b.ertrag[1] > a.ertrag[1] + 1e-9) {
    const je = g.arbeit ? ' je Arbeiter' : f.bau === 'huette' ? ' je Bewohner' : '';
    out.push([`${RES_NAME[a.ertrag[0]]}${je}`, komma(a.ertrag[1]), komma(b.ertrag[1]) + '/s']);
  }
  if (b.arbeit > a.arbeit) out.push(['Arbeitsplätze', a.arbeit, b.arbeit]);
  if (b.betten > a.betten) out.push(['Betten', a.betten, b.betten]);
  if (b.lager > a.lager) out.push(['Speicher', '+' + zahl(a.lager), '+' + zahl(b.lager)]);
  if (b.global > a.global) out.push(['Alle Gebäude', '+' + prozent(a.global), '+' + prozent(b.global)]);
  if (b.brunnen > a.brunnen) out.push(['Äcker daneben', '+' + prozent(a.brunnen), '+' + prozent(b.brunnen)]);
  return out;
}

// Kleines Hex-Bild: das Gebäude in der Mitte, drumherum die Nachbarn; was hilft, ist golden umrandet
function nachbarBild(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f.bau], s = 15;
  const pos = (q, r) => [s * 1.5 * q, s * 1.7320508 * (r + q / 2)];
  const ecken = (x, y) => [0, 1, 2, 3, 4, 5].map(k => `${(x + s * 0.94 * Math.cos(k * Math.PI / 3)).toFixed(1)},${(y + s * 0.94 * Math.sin(k * Math.PI / 3)).toFixed(1)}`).join(' ');
  const FB = { wiese: '#7F9670', wald: '#5A7458', fels: '#827C70', wasser: '#557880', nebel: '#3B444A' };
  const teile = [];
  const m = new Map(z.felder.map((h, j) => [h.q + ',' + h.r, j]));
  for (const [dq, dr] of [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]) {
    const j = m.get((f.q + dq) + ',' + (f.r + dr));
    const [x, y] = pos(dq, dr);
    if (j === undefined) { teile.push(`<polygon points="${ecken(x, y)}" fill="none" stroke="rgba(255,255,255,.08)" stroke-dasharray="2 2"/>`); continue; }
    const h = z.felder[j];
    const hilft = !h.nebel && Object.keys(g.nachbar || {}).some(w => h.typ === w || h.bau === w) || (f.bau === 'huette' && h.bau === 'brunnen' && !h.nebel);
    teile.push(`<polygon points="${ecken(x, y)}" fill="${h.nebel ? FB.nebel : h.bau === 'acker' ? '#A38F60' : FB[h.typ]}" stroke="${hilft ? '#EBC77E' : 'rgba(0,0,0,.35)'}" stroke-width="${hilft ? 2 : 1}"/>`);
    if (h.bau && !h.nebel) teile.push(`<use href="#i-${ICON[h.bau]}" x="${x - 6}" y="${y - 6}" width="12" height="12" fill="rgba(20,24,26,.75)"/>`);
  }
  teile.push(`<polygon points="${ecken(0, 0)}" fill="#2A3134" stroke="#F5DBA6" stroke-width="2"/><use href="#i-${ICON[f.bau]}" x="-7" y="-7" width="14" height="14" fill="#EBC77E"/>`);
  return `<svg class="nachbar-bild" viewBox="-40 -40 80 80" aria-hidden="true">${teile.join('')}</svg>`;
}

// Detailkarte für ein angeklicktes Gebäude
function gebaeudeKarte(z, I, B, R) {
  const k = $('gebaeude-karte');
  if (auswahl < 0 || !z.felder[auswahl]?.bau || modus || panel) { k.hidden = true; k._html = ''; return; }
  const i = auswahl, f = z.felder[i], g = GEBAEUDE[f.bau], n = B.arb.get(i) || 0, pl = arbeitsplaetze(f), reg = regionVon(z, i);
  const fak = {};
  const e = ertragVon(z, i, I, leuteFuer(z, i, B), fak);
  const teile = [];
  // Großer Ertrag oben
  const pos = Object.entries(e).filter(([, v]) => v > 0), neg = Object.entries(e).filter(([, v]) => v < 0);
  if (g.prod || g.handel) {
    teile.push(`<div class="gk-ertrag">${pos.length ? pos.map(([r, v]) => `<div class="gross">${resSvg(r)}<b>${rate(v)}</b></div>`).join('') : `<div class="gross null">${resSvg(Object.keys(g.prod || { muenzen: 1 })[0])}<b>±0/s</b></div>`}
      ${neg.length ? `<div class="klein">verkauft ${neg.map(([r, v]) => `${resSvg(r)} ${komma(-v)}/s`).join(' ')}</div>` : ''}</div>`);
  }
  // Warum steht es still?
  let warum = '';
  const ware = marktWare(z, I);
  if (g.arbeit && !n) {
    if (g.handel && !ware) warum = 'Kein Lager ist halb voll, es gibt gerade nichts zu verkaufen.';
    else if (R.frei === 0) warum = z.leute.length >= I.wohnen ? `Alle ${z.leute.length} Leute arbeiten schon woanders. Baue eine Hütte, dann kommen mehr.` : 'Alle arbeiten schon woanders. Neue Leute kommen, solange Betten und Nahrung da sind.';
    else warum = 'Gleich kommt jemand.';
  } else if (f.bau === 'huette' && !(B.bew.get(i) || 0)) warum = 'Noch niemand eingezogen. Neue Leute kommen, solange Nahrung da ist.';
  if (!warum && g.prod && Object.keys(g.prod).some(r => PREIS[r] && z.vorrat[r] >= I.grenze[r] - 0.01)) teile.push('<p class="gk-warum leise">Das Lager ist voll: Der Überschuss wird für 30 % des Marktpreises verkauft. Ein Markt zahlt mehr, ein Lager schafft Platz.</p>');
  if (warum) teile.push(`<p class="gk-warum">${esc(warum)}</p>`);
  // Arbeiter und Bewohner als Köpfe
  const koepfe = (anz, max, namen) => `<div class="koepfe">${Array.from({ length: max }, (_, j) => `<svg class="${j < anz ? 'an' : ''}"><use href="#i-person"/></svg>`).join('')}</div>${namen.length ? `<p class="namen">${esc(namen.join(', '))}</p>` : ''}`;
  if (pl) teile.push(`<div class="gk-abschnitt"><h4>Arbeiter <b>${n}/${pl}</b></h4>${koepfe(n, pl, z.leute.filter(p => p.job === i).map(p => p.name))}</div>`);
  if (g.wohnen) {
    const bew = z.leute.filter(p => p.heim === i).map(p => p.name), max = wohnplaetze(z, i);
    teile.push(`<div class="gk-abschnitt"><h4>Bewohner <b>${bew.length}/${max}</b></h4>${koepfe(bew.length, max, bew)}${f.bau === 'huette' && brunnenUm(z, i) ? `<p class="namen gruen">+${brunnenUm(z, i)} Bett durch Brunnen daneben</p>` : ''}</div>`);
  }
  if (g.lager) teile.push(`<div class="wert"><span>Speicher</span><b>+${zahl(g.lager * f.stufe * (f.besonders ? 2 : 1) * z.eff.lager)}</b></div>`);
  if (g.global) teile.push(`<div class="wert"><span>Alle Gebäude</span><b>+${prozent(g.global * f.stufe * (f.besonders ? 2 : 1))}</b></div>`);
  if (f.bau === 'brunnen') teile.push(`<div class="wert"><span>Äcker daneben</span><b>+${prozent(0.3 * f.stufe * (f.besonders ? 2 : 1))}</b></div><div class="wert"><span>Hütten daneben</span><b>+1 Bett</b></div>`);
  // Nachbarn und Boni
  if (g.nachbar || f.bau === 'huette') {
    const nb = nachbarBonus(z, i);
    const liste = nb.teile.map(t => `<li><b>+${prozent(t.bonus)}</b> ${t.n}× ${esc(nameVon(t.was))}</li>`);
    const moegl = Object.entries(g.nachbar || {}).map(([w, b]) => `+${prozent(b)} je ${nameVon(w)}`).join(', ');
    teile.push(`<div class="gk-abschnitt gk-nachbarn">${nachbarBild(z, i)}<div><h4>Nachbarn</h4><ul>${liste.join('') || '<li class="leise">noch kein Bonus</li>'}</ul>${moegl ? `<p class="namen">${esc(moegl)}</p>` : ''}</div></div>`);
  }
  const boni = [];
  if (fak.besonders) boni.push(`×2 ${besondersName(f.typ)}`);
  if (fak.region) boni.push(`+${prozent(fak.region)} Region`);
  if (fak.stufe) boni.push(`+${prozent(fak.stufe)} Stufe`);
  if (fak.global) boni.push(`+${prozent(fak.global)} Rathaus`);
  if (boni.length && (g.prod || g.handel)) teile.push(`<div class="boni">${boni.map(b => `<span>${esc(b)}</span>`).join('')}</div>`);
  // Ausbau
  const p = ausbauPruefen(z, i);
  let ausbau = '';
  if (f.stufe < MAX_STUFE) {
    const vn = ausbauVorschau(z, i);
    ausbau = `<div class="gk-ausbau"><h4>Ausbau auf Stufe ${f.stufe + 1}</h4>
      ${vn.length ? `<ul class="vorher-nachher">${vn.map(([l, a, b]) => `<li><span>${esc(l)}</span><s>${esc(String(a))}</s><b>${esc(String(b))}</b></li>`).join('')}</ul>` : ''}
      <button class="knopf ${p.ok ? 'haupt' : 'zweit'} breit" id="ausbau-knopf" ${p.ok ? '' : 'disabled'}><span>Ausbauen</span>${p.kosten ? `<span class="knopf-kosten">${kostenHtml(p.kosten, z.vorrat)}</span>` : ''}</button>
      ${!p.ok && p.grund && !p.kosten ? `<p class="kosten">${esc(p.grund)}</p>` : ''}</div>`;
  } else ausbau = '<p class="kosten">Ganz ausgebaut.</p>';
  const ab = abreissenPruefen(z, i);
  const html = `<button class="schliessen" aria-label="Schließen">×</button>
    <div class="gk-kopf"><div class="gk-bild"><svg><use href="#i-${ICON[f.bau]}"/></svg></div>
      <div><h3>${esc(g.name)}</h3><p class="gk-ort"><svg><use href="#i-${GEL_ICON[f.typ]}"/></svg>${esc(gelaendeName(f.typ))}${reg ? ` · ${esc(reg.name)}` : ''}</p></div></div>
    <div class="gk-stufe"><span>Stufe ${f.stufe}</span><div class="pips">${Array.from({ length: MAX_STUFE }, (_, j) => `<i class="${j < f.stufe ? 'an' : ''}"></i>`).join('')}</div></div>
    <p class="text">${esc(g.text)}</p>
    ${teile.join('')}
    ${ausbau}
    ${ab.ok ? `<button class="knopf leise gefahr breit klein" id="abriss-knopf">Abreißen <span class="knopf-kosten">${gewinnHtml(ab.zurueck)}</span></button>` : ''}`;
  if (k._html !== html) {
    k.innerHTML = html; k._html = html;
    k.querySelector('.schliessen').onclick = () => { auswahl = -1; };
    const b = $('ausbau-knopf');
    if (b) b.onclick = () => { const r = anwenden(z, { art: 'ausbauen', feld: i }); if (r.ok) { effekteListe.push({ i, t0: performance.now() / 1000 }); sfx.ausbauen(); speicher.sichern(stand); } else { meldung(r.grund, 'warnung'); sfx.fehler(); } };
    const a = $('abriss-knopf');
    if (a) a.onclick = async () => {
      const pr = abreissenPruefen(z, i);
      const zt = Object.entries(pr.zurueck || {}).filter(([, v]) => v > 0).map(([rr, v]) => `${zahl(v)} ${RES_NAME[rr]}`).join(', ');
      if (einst.abrissFragen && !await fragen(`${g.name} abreißen? ${zt ? `Du bekommst ${zt} zurück.` : 'Es kommt nichts zurück.'}`, 'Abreißen', true)) return;
      const r = anwenden(z, { art: 'abreissen', feld: i });
      if (r.ok) { effekteListe.push({ i, t0: performance.now() / 1000 }); sfx.abriss(); auswahl = -1; speicher.sichern(stand); }
    };
  }
  k.hidden = false;
}

// Übersicht über das ganze Dorf
function dorfKarte(z, I, R, plaetze, besetzt) {
  const k = $('dorf-karte');
  if (panel !== 'dorf' || modus) { k.hidden = true; k._html = ''; return; }
  const regs = z.regionen || [];
  const kosten = kostenLichten(z), fehlt = kosten - z.vorrat.muenzen, dauer = fehlt > 0 && R.r.muenzen > 0 ? Math.ceil(fehlt / R.r.muenzen) : 0;
  const gebaeude = BAU_REIHE.filter(t => anzahl(z, t)).map(t => `<span class="gb"><svg><use href="#i-${ICON[t]}"/></svg>${anzahl(z, t)}</span>`).join('');
  const html = `<button class="schliessen" aria-label="Schließen">×</button>
    <h3>Dorf</h3>
    <div class="dorf-block"><h4>Leute</h4>
      <div class="wert"><span>Leute / Betten</span><b>${z.leute.length} / ${I.wohnen}</b></div>
      <div class="wert"><span>Arbeitsplätze besetzt</span><b>${besetzt} / ${plaetze}</b></div>
      <div class="wert"><span>Ohne Arbeit</span><b>${R.frei}</b></div>
      <p class="gk-warum leise">${esc(leuteHinweis(z, I, R, Math.max(0, plaetze - besetzt)))}</p></div>
    <div class="dorf-block"><h4>Münzen</h4>
      <div class="wert"><span>Lagerfeuer</span><b>${rate(R.quelle.feuer)}</b></div>
      <div class="wert"><span>Steuern aus Hütten</span><b>${rate(R.quelle.steuer)}</b></div>
      <div class="wert"><span>Markt${marktWare(z, I) ? ` (verkauft ${RES_NAME[marktWare(z, I)]})` : ''}</span><b>${rate(R.quelle.markt)}</b></div>
      <div class="wert"><span>Nächstes Feld erkunden</span><b>${kostenHtml({ muenzen: kosten }, z.vorrat)}${dauer ? ` <small>in ~${dauer < 90 ? dauer + ' s' : Math.round(dauer / 60) + ' min'}</small>` : ''}</b></div></div>
    <div class="dorf-block"><h4>Nahrung</h4>
      <div class="wert"><span>Ernte und Fang</span><b>${rate(R.erzeugt)}</b></div>
      <div class="wert"><span>Gegessen</span><b>${rate(-R.gegessen)}</b></div></div>
    ${gebaeude ? `<div class="dorf-block"><h4>Gebäude</h4><div class="gebaeude-liste">${gebaeude}</div></div>` : ''}
    ${regs.length ? `<div class="dorf-block"><h4>Regionen</h4><ul class="regionen">${regs.map(reg => {
      const st = regionStand(z, reg.id);
      return `<li class="${reg.erschlossen ? 'fertig' : ''}"><div class="reg-kopf"><b>${esc(reg.name)}</b><span>${reg.erschlossen ? `<svg><use href="#i-haken"/></svg>+${prozent(REGION_BONUS)}` : `${st.licht}/${st.alle}`}</span></div><div class="balken"><i style="width:${(st.licht / st.alle * 100).toFixed(1)}%"></i></div>${reg.erschlossen ? '' : `<div class="reg-lohn">Ganz erkundet: +${prozent(REGION_BONUS)} für Gebäude dort und ${gewinnHtml(regionBelohnung(z, reg.id))}</div>`}</li>`;
    }).join('')}</ul></div>` : ''}`;
  if (k._html !== html) { k.innerHTML = html; k._html = html; k.querySelector('.schliessen').onclick = () => { panel = null; }; }
  k.hidden = false;
}

// Wohin die aktuelle Aufgabe zeigt (kleine Pfeile über der Insel)
function aufgabeZiele(z) {
  const a = AUFGABEN[z.aufgabe];
  if (!a || modus) return [];
  if (a.id === 'lichten') return z.felder.map((f, i) => i).filter(i => lichtenPruefen(z, i).ok || (z.felder[i].nebel && lichtenPruefen(z, i).grund?.startsWith('Dafür'))).slice(0, 6);
  return [];
}

// ---------- Hauptschleife ----------
let alt = performance.now(), erfolgZeit = 0;
function schleife(jetztMs) {
  const dt = Math.min(0.25, (jetztMs - alt) / 1000);
  alt = jetztMs;
  const jetzt = jetztMs / 1000;
  while (effekteListe.length && jetzt - effekteListe[0].t0 > 1) effekteListe.shift();
  if (schirm === 'spiel' && stand?.lauf) {
    const z = stand.lauf;
    if (!z.ende) {
      schritt(z, dt);
      const st = stand.meta.stat = stand.meta.stat || neueStat();
      st.zeit = (st.zeit || 0) + dt;
      if (jetzt - erfolgZeit > 2) { erfolgZeit = jetzt; erfolgeMelden(erfolgePruefen(stand.meta, z)); }
    }
    hudAktualisieren(z, jetzt);
    if (z.ende && !endeGezeigt) endeZeigen(z);
    const gueltig = modus ? (i => pruefenFuer(z, modus, i).ok) : null;
    zeichner.zeichnen(z, jetzt, {
      hover: hover >= 0 ? hover : markiert, markiert: auswahl, vorschau, effekte: effekteListe,
      modus: modus ? { ...modus, gueltig } : null, ziele: aufgabeZiele(z), zeigeRegionen: panel === 'dorf',
      pops: einst.zahlen, abzeichen: einst.hinweise, grenzen: einst.grenzen,
    });
  } else if (demo) {
    schritt(demo, dt);
    zeichner.zeichnen(demo, jetzt, { pops: false, abzeichen: false, grenzen: 'aus' });
  }
  requestAnimationFrame(schleife);
}

// Regelmäßig sichern, und beim Verlassen der Seite sofort
setInterval(() => { if (schirm === 'spiel' && stand && speicher) speicher.sichern(stand); }, 5000);
const sofort = () => { if (stand && speicher) speicher.sichern(stand, true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) sofort(); });
addEventListener('pagehide', sofort);

// ---------- Start ----------
async function starten() {
  einstAnwenden();
  // Ton erst nach dem ersten Klick (Regel der Browser)
  addEventListener('pointerdown', () => { if (einst.umgebung) umgebung(einst.umgebung); }, { once: true });
  anmeldenBauen();
  demo = demoInsel();
  zeichner.setzen(demo);
  demoKamera();
  requestAnimationFrame(schleife);
  if (!server.online()) $('offline-hinweis').hidden = false;
  let sp = null;
  try { sp = await server.sitzungHolen(); } catch { /* ohne Sitzung weiter */ }
  let gast = false;
  try { gast = localStorage.getItem('wisp.gast') === '1'; } catch { /* egal */ }
  if (sp) await eingeloggt(sp);
  else if (gast) await eingeloggt({ id: 'gast', name: 'Gast', gast: true });
  else zeige('start');
}
window.wisp = { get stand() { return stand; }, get zeichner() { return zeichner; }, version: VERSION, PREIS };
starten();
