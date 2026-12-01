// Oberfläche: Anmelden, Menü, das Inselreich mit Regionskarte und Runden, Chronik. Die Regeln stehen in regeln.js.
import { VERSION } from './config.js?v=0.5.0';
import * as server from './server.js?v=0.5.0';
import { Zeichner } from './zeichnen.js?v=0.5.0';
import {
  neuerLauf, anwenden, rundeBeenden, info, karteVon, reg, BAUTEN, BAU_REIHE, AUFGABEN, RES_NAME, WAREN, SAISON, saison, jahr,
  erkundenPruefen, besiedelnPruefen, verhandelnPruefen, vertreibenPruefen, bauenPruefen, ausbauPruefen, kostenBau, kostenErkunden, kostenBesiedeln,
  ertragVon, arbeiterVerteilen, arbeitsplaetze, betten, maxAktionen, wissenVon, rueckgabe, handelnPruefen, PREISE, HANDEL_MENGE, handelMax, MAX_STUFE, geschuetzt, STEUER,
  EREIGNISSE, AUFTRAEGE, bezahlbar,
} from './regeln.js?v=0.5.0';
import { GELAENDE, ORTE, regionenAnzahl } from './karte.js?v=0.5.0';
import { KNOTEN, KNOTEN_MAP, knotenText, knotenIcon, knotenKurz, knotenPreis, knotenKaufbar, knotenKaufen, effektListe, MERKMALE, angeboteErzeugen, wissensFaktor, ERFOLGE, erfolgePruefen, neueMeta, neueStat, SEKTOREN } from './meta.js?v=0.5.0';
import { laden, Speicher, anheben } from './speicher.js?v=0.5.0';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zahl = n => n >= 10000 ? Math.floor(n / 1000).toLocaleString('de-DE') + 'k' : Math.floor(n).toLocaleString('de-DE');
const komma = n => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const vz = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + komma(Math.abs(Math.round(n * 10) / 10));
const prozent = n => Math.round(n * 100) + ' %';
const istTouch = () => matchMedia('(pointer: coarse)').matches;
const ICON = { feuer: 'feuer', huette: 'haus', acker: 'nahrung', fischer: 'fisch', holz: 'holz', stein: 'stein', markt: 'markt', lager: 'lager', brunnen: 'brunnen', wachturm: 'wachturm', rathaus: 'rathaus' };
const RES_ICON = { holz: 'holz', stein: 'stein', nahrung: 'nahrung', muenzen: 'muenze' };
const GEL_ICON = { wiese: 'wiese', wald: 'wald', fels: 'stein', see: 'wasser' };
const SAISON_ICON = ['fruehling', 'sommer', 'herbst', 'winter'];
const resSvg = r => `<svg class="res-${r}"><use href="#i-${RES_ICON[r]}"/></svg>`;
// Kosten als Symbol mit Zahl: grün, wenn genug da ist, rot, wenn etwas fehlt
const kostenHtml = (k, vorrat) => Object.entries(k).map(([r, v]) => {
  const art = !vorrat ? '' : (vorrat[r] || 0) >= v ? ' da' : ' fehlt';
  return `<span class="kost${art}" title="${zahl(v)} ${RES_NAME[r]}${vorrat && vorrat[r] < v ? ` (es fehlen ${zahl(v - vorrat[r])})` : ''}">${resSvg(r)}${zahl(v)}</span>`;
}).join('');
const gewinnHtml = k => Object.entries(k).filter(([, v]) => v > 0).map(([r, v]) => `<span class="kost gewinn">${resSvg(r)}+${zahl(v)}</span>`).join('');

// ---------- Einstellungen (nur in diesem Browser) ----------
const STANDARD = { grafik: 'auto', groesse: 'normal', zahlen: true, schilder: true, rundeWarnen: true, abrissFragen: true };
let einst = { ...STANDARD };
try { einst = { ...STANDARD, ...JSON.parse(localStorage.getItem('wisp.einstellungen') || '{}') }; } catch { /* Standard */ }
function einstSpeichern() { try { localStorage.setItem('wisp.einstellungen', JSON.stringify(einst)); } catch { /* egal */ } einstAnwenden(); }
function einstAnwenden() {
  zeichner.einst = einst;
  document.documentElement.style.setProperty('--ui', { klein: 0.9, normal: 1, gross: 1.12 }[einst.groesse] || 1);
}

const zeichner = new Zeichner($('welt'));
let ich = null, stand = null, speicher = null, demo = null;
let schirm = null;
let hover = -1, auswahl = -1, zeiger = null, panel = null;   // panel: 'dorf' | 'markt'
let pops = [], letzteMeldung = 0, endeGezeigt = false, version = 0;
const geaendert = () => { version++; hudZeit = 0; };

// ---------- Schirme ----------
function zeige(name) {
  schirm = name;
  for (const s of ['start', 'menue', 'spiel', 'ahnen']) $('s-' + s).hidden = s !== name;
  document.body.classList.toggle('im-spiel', name === 'spiel');
  if (name === 'spiel') {
    zeichner.setzen(stand.lauf);
    zeichner.einpassen(istTouch() ? { oben: 140, unten: 250, seite: 10 } : { oben: 130, unten: 170, seite: 60 });
    letzteMeldung = stand.lauf.logN;
    endeGezeigt = false;
    hover = -1; auswahl = -1; panel = null; pops = []; rueckStapel = [];
    geaendert();
  } else if (demo) {
    zeichner.setzen(demo);
    demoKamera();
  }
}

function demoKamera() {
  const schmal = innerWidth < 760;
  zeichner.einpassen(schmal ? { oben: 20, unten: innerHeight * 0.5, seite: 0 } : { oben: 60, unten: 60, seite: 40 });
  if (!schmal) zeichner.cam.x -= (innerWidth * 0.22) / zeichner.cam.zoom;
}

// Hintergrundinsel für Start und Menü: ein kleines Reich, das schon lebt
function demoInsel() {
  const z = neuerLauf({ ...neueMeta(), tutorial: true }, 20261201);
  const k = karteVon(z);
  Object.assign(z.vorrat, { nahrung: 900, holz: 900, stein: 900, muenzen: 900 });
  z.leute = 30;
  for (let runde = 0; runde < 6; runde++) {
    z.aktionen = 20;
    for (let i = 0; i < z.regionen.length; i++) { anwenden(z, { art: 'erkunden', region: i }); }
    for (let i = 0; i < z.regionen.length; i++) if (k.tiefe[i] <= 2 && !z.regionen[i].lager) anwenden(z, { art: 'besiedeln', region: i });
  }
  z.aktionen = 60;
  const plan = { wiese: ['acker', 'huette', 'markt', 'brunnen'], wald: ['holz', 'huette', 'holz'], fels: ['stein', 'huette', 'wachturm'], see: ['fischer', 'fischer'] };
  z.regionen.forEach((r, i) => { if (r.besitz === 'eigen') for (const t of plan[k.regionen[i].typ]) anwenden(z, { art: 'bauen', region: i, typ: t }); });
  z.aufgabe = AUFGABEN.length;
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
  $('menue-werte').innerHTML = `<div><dt>Insel</dt><dd>${m.insel}</dd></div><div><dt>Vereint</dt><dd>${m.gerettet || 0}</dd></div><div><dt>Wissen</dt><dd class="gold">${zahl(m.wissen || 0)}</dd></div><div><dt>Gespielt</dt><dd>${dauerText((m.stat?.zeit) || 0)}</dd></div>`;
  $('m-wissen').textContent = (m.wissen || 0) ? `${zahl(m.wissen)} Wissen` : '';
  $('m-erfolge-zahl').textContent = `${erfolge}/${ERFOLGE.length}`;
  $('m-neues').innerHTML = `Neu in ${esc(VERSION)}`;
  if (offen) {
    const eigen = lauf.regionen.filter(r => r.besitz === 'eigen').length;
    $('menue-zeile').textContent = `Dein Reich${lauf.name ? ' auf ' + lauf.name : ''} wartet: Runde ${lauf.runde}, ${eigen} von ${lauf.regionen.length} Regionen, ${lauf.leute} Leute.`;
  } else $('menue-zeile').textContent = m.angebote ? 'Deine Leute warten am Ufer auf die nächste Insel.' : 'Eine Insel aus Regionen im Nebel. Runde für Runde erkundest, besiedelst und baust du, bis die ganze Insel vereint ist.';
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
function inselnZeigen() {
  const m = stand.meta, d = $('d-inseln');
  d.innerHTML = `<h2>Wohin als Nächstes?</h2><p class="dialog-text">Drei Inseln liegen in Reichweite. Jede hat ihre Eigenheiten, manche bringen mehr Wissen.</p>
    <div class="insel-wahl">${m.angebote.map((a, k) => {
      const anz = regionenAnzahl(a.nr) + a.merkmale.reduce((n, id) => n + (MERKMALE[id]?.extra || 0), 0);
      const f = wissensFaktor(a.merkmale);
      return `<button class="insel-karte" data-k="${k}">
        <span class="insel-kopf"><svg><use href="#i-segel"/></svg><b>${esc(a.name)}</b><small>Insel ${a.nr}</small></span>
        <span class="insel-groesse">${anz} Regionen</span>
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
    try { stand.meta = knotenKaufen(stand.meta, k.id); speicher.sichern(stand, true); ahnenBauen(); } catch (err) { b.textContent = err.message; }
  };
}
$('ahnen-raster').onclick = e => {
  const g = e.target.closest('[data-k]');
  if (!g) return;
  knotenWahl = g.dataset.k;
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
  if (await fragen(`Die ganze Insel ist vereint. Deine Leute ziehen weiter zur nächsten Insel, du bekommst ${w.summe} Wissen für die Chronik.`, 'Weiterziehen')) { anwenden(z, { art: 'weiterziehen' }); geaendert(); }
}
async function aufgebenFragen() {
  const z = stand.lauf;
  if (!z || z.ende) return;
  if (await fragen('Diese Insel aufgeben und neu anfangen? Alles hier ist dann weg, Wissen gibt es dafür keins.', 'Aufgeben', true)) { anwenden(z, { art: 'aufgeben' }); $('d-einstellungen').close(); geaendert(); }
}

// Zählt die Insel in die Gesamtstatistik
function statistikAddieren(z) {
  const st = stand.meta.stat = { ...neueStat(), ...(stand.meta.stat || {}) };
  for (const k of ['erkundet', 'besiedelt', 'gebaut', 'ausgebaut', 'freunde', 'vertrieben', 'funde']) st[k] += z.stats[k] || 0;
  st.verdient += Math.round(z.stats.verdient || 0); st.runden += z.runde - 1;
  st.spitze = Math.max(st.spitze || 0, z.stats.spitze || 0);
}

function endeZeigen(z) {
  endeGezeigt = true;
  const m = stand.meta, weiter = z.ende === 'weiter';
  const w = weiter ? wissenVon(z) : null;
  if (!z.ausgewertet) {
    z.ausgewertet = true;
    statistikAddieren(z);
    m.inseln = (m.inseln || 0) + 1;
    if (weiter) { m.wissen = (m.wissen || 0) + z.wissen; m.gerettet = (m.gerettet || 0) + 1; m.insel++; m.angebote = angeboteErzeugen(m); }
    erfolgeMelden(erfolgePruefen(m, z));
    speicher.sichern(stand, true);
  }
  $('d-ende').innerHTML = `<div class="ende-kopf"><h2>${weiter ? 'Die Insel ist vereint' : 'Insel aufgegeben'}</h2><p>${weiter ? `In ${z.runde - 1} Runden. Deine Leute packen und ziehen weiter.` : 'Ein neuer Anfang auf einer neuen Insel.'}</p></div>
    <dl class="ende-werte">
      <div><dt>Runden</dt><dd>${z.runde - 1}</dd></div>
      <div><dt>Meiste Leute</dt><dd>${z.stats.spitze}</dd></div>
      <div><dt>Siedler gewonnen</dt><dd>${z.stats.freunde}</dd></div>
      <div><dt>Räuber vertrieben</dt><dd>${z.stats.vertrieben}</dd></div>
    </dl>
    ${w ? `<div class="wissen-rechnung">${w.teile.map(([n, v, r]) => `<div class="wert"><span>${esc(n)} <small>${esc(r)}</small></span><b>+${v}</b></div>`).join('')}
      <div class="wert"><span>Tempo <small>je weniger Runden, desto mehr</small></span><b>×${w.tempo.toLocaleString('de-DE', { maximumFractionDigits: 2 })}</b></div>
      ${w.faktor !== 1 ? `<div class="wert"><span>Merkmale der Insel</span><b>×${w.faktor.toLocaleString('de-DE', { maximumFractionDigits: 2 })}</b></div>` : ''}</div>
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
  setTimeout(() => d.showModal(), 500);
}

// ---------- Erfolge und Statistik ----------
function erfolgeMelden(neu) {
  for (const e of neu) meldung(`Erfolg: ${e.name} · +${e.wissen} Wissen`, 'erfolg');
  if (neu.length) speicher?.sichern(stand);
}
function erfolgeZeigen() {
  const m = stand.meta, st = { ...neueStat(), ...(m.stat || {}) }, z = stand.lauf && !stand.lauf.ende ? stand.lauf : null;
  const jetzt = k => (z ? Math.round(z.stats[k] || 0) : 0);
  const werte = [
    ['Spielzeit', dauerText(st.zeit)], ['Inseln vereint', m.gerettet || 0], ['Runden gespielt', zahl(st.runden + (z ? z.runde - 1 : 0))],
    ['Regionen erkundet', zahl(st.erkundet + jetzt('erkundet'))], ['Regionen besiedelt', zahl(st.besiedelt + jetzt('besiedelt'))], ['Gebäude gebaut', zahl(st.gebaut + jetzt('gebaut'))],
    ['Siedler gewonnen', zahl(st.freunde + jetzt('freunde'))], ['Räuber vertrieben', zahl(st.vertrieben + jetzt('vertrieben'))], ['Meiste Leute', Math.max(st.spitze, z?.stats.spitze || 0)],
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
    <div class="einst-gruppe"><h4>Anzeige</h4>
      ${zeile('Grafik', 'Niedrig spart Akku auf schwachen Geräten', seg('grafik', [['hoch', 'Hoch'], ['mittel', 'Mittel'], ['niedrig', 'Niedrig'], ['auto', 'Auto']]))}
      ${zeile('Oberfläche', 'Größe von Leisten und Karten', seg('groesse', [['klein', 'Klein'], ['normal', 'Normal'], ['gross', 'Groß']]))}
      ${zeile('Ertragszahlen', 'Zahlen über den Gebäuden am Rundenende', seg('zahlen', [[true, 'An'], [false, 'Aus']]))}
      ${zeile('Namensschilder', 'Namen der Regionen auf der Karte', seg('schilder', [[true, 'An'], [false, 'Aus']]))}</div>
    <div class="einst-gruppe"><h4>Steuerung</h4>
      ${zeile('Warnen bei übrigen Aktionen', 'Nachfragen, wenn du eine Runde mit ungenutzten Aktionen beendest', seg('rundeWarnen', [[true, 'Ja'], [false, 'Nein']]))}
      ${zeile('Vor dem Abreißen fragen', '', seg('abrissFragen', [[true, 'Ja'], [false, 'Nein']]))}</div>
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
  ['Ein neues Spiel', 'Will-o\'-the-Wisp ist jetzt ein rundenbasiertes Inselreich. Alle Spielstände beginnen von vorn.'],
  ['Regionen statt Felder', 'Die Insel besteht aus unregelmäßigen Regionen mit Wiese, Wald, Fels oder See. Jede hat Bauplätze und manchmal einen besonderen Ort.'],
  ['Runden und Aktionen', 'Jede Runde hast du drei Aktionen: erkunden, besiedeln, bauen, ausbauen, verhandeln, vertreiben. Vor dem Rundenende siehst du genau, was passieren wird.'],
  ['Jahreszeiten', 'Sommer und Herbst bringen viel Ernte, im Winter wächst kaum etwas und Hütten brauchen Holz.'],
  ['Siedler und Räuber', 'Im Nebel leben Siedler, die sich dir für ein Geschenk anschließen, und Räuber, die plündern, bis ein Wachturm in der Nähe steht.'],
  ['Markt', 'Bringt Münzen und lässt dich kaufen und verkaufen, ohne eine Aktion.'],
  ['Wissen und Chronik', 'Ist die Insel vereint, gibt es Wissen, mehr je schneller du warst. Die Chronik-Karte, Inselwahl und Erfolge bleiben.'],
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

// ---------- Zurück: Esc und die Zurück-Taste der Maus ----------
function zurueck() {
  const offen = offeneDialoge();
  if (offen.length) { const d = offen[offen.length - 1]; if (d.id !== 'd-ende') d.close(); return; }
  if (schirm === 'spiel') {
    if (auswahl >= 0 || panel) { auswahl = -1; panel = null; geaendert(); return; }
    $('d-pause').showModal();
    return;
  }
  if (schirm === 'ahnen') { zeige('menue'); menueZeigen(); }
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
try {
  history.pushState({ wisp: 1 }, '');
  addEventListener('popstate', () => { history.pushState({ wisp: 1 }, ''); if (performance.now() - letztesZurueck > 400) zurueck(); });
} catch { /* ohne History-API geht es auch */ }

// ---------- Eingabe auf der Karte ----------
const canvas = $('welt');
const zeigerListe = new Map();
let zug = null, pinch = null;
canvas.addEventListener('contextmenu', e => { e.preventDefault(); auswahl = -1; geaendert(); });
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  zeigerListe.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (zeigerListe.size === 2) { const [a, b] = [...zeigerListe.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; zug = null; }
  else zug = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, gezogen: false };
});
canvas.addEventListener('pointermove', e => {
  if (zeigerListe.has(e.pointerId)) zeigerListe.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (schirm !== 'spiel') return;
  if (pinch && zeigerListe.size === 2) {
    const [a, b] = [...zeigerListe.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    zeichner.zoomen(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d; return;
  }
  if (zug) {
    if (!zug.gezogen && Math.hypot(e.clientX - zug.sx, e.clientY - zug.sy) > 7) zug.gezogen = true;
    if (zug.gezogen) { zeichner.schieben(e.clientX - zug.x, e.clientY - zug.y); zug.x = e.clientX; zug.y = e.clientY; }
  }
  if (e.pointerType === 'mouse') { zeiger = { x: e.clientX, y: e.clientY }; hover = zeichner.regionUnter(e.clientX, e.clientY); }
});
canvas.addEventListener('pointerup', e => {
  zeigerListe.delete(e.pointerId);
  if (zeigerListe.size < 2) pinch = null;
  if (schirm !== 'spiel' || !zug) return;
  const geklickt = !zug.gezogen;
  zug = null;
  if (geklickt) {
    const i = zeichner.regionUnter(e.clientX, e.clientY);
    auswahl = i === auswahl ? -1 : i;
    if (auswahl >= 0) panel = null;
    geaendert();
  }
});
canvas.addEventListener('pointercancel', e => { zeigerListe.delete(e.pointerId); zug = null; pinch = null; });
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = -1; zeiger = null; } });
canvas.addEventListener('wheel', e => { if (schirm !== 'spiel') return; e.preventDefault(); zeichner.zoomen(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });

addEventListener('keydown', e => {
  if (e.key === 'Escape' && schirm === 'ahnen') { zurueck(); return; }
  if (schirm === 'spiel' && (e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !dialogOffen()) { rueckgaengig(); e.preventDefault(); return; }
  if (schirm !== 'spiel' || e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (dialogOffen()) return;
  if (e.key === ' ' || e.key === 'Enter') { if (e.target.closest('button') && e.key === 'Enter') return; e.preventDefault(); rundeKlick(); return; }
  if (e.key === 'Escape') { zurueck(); e.preventDefault(); return; }
  if (e.key === 'd' || e.key === 'D') { panelUmschalten('dorf'); return; }
  if (e.key === 'z' || e.key === 'Z') { rueckgaengig(); e.preventDefault(); return; }
  if (e.key === 'Tab') {
    e.preventDefault();
    const z = stand.lauf, eigen = z.regionen.map((r, i) => i).filter(i => z.regionen[i].besitz === 'eigen');
    if (!eigen.length) return;
    const k = eigen.indexOf(auswahl), n = eigen[(k + (e.shiftKey ? eigen.length - 1 : 1)) % eigen.length];
    auswahl = n; panel = null; zeichner.zeigeRegion(n); geaendert(); return;
  }
  const pfeil = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
  if (pfeil) { zeichner.schieben(pfeil[0], pfeil[1]); e.preventDefault(); return; }
  if (e.key === 'm' || e.key === 'M') { panelUmschalten('markt'); return; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 9) { const b = document.querySelector(`#region-karte [data-taste="${n}"]:not([disabled])`); if (b) { b.click(); e.preventDefault(); } }
});
$('k-menue').onclick = () => $('d-pause').showModal();
$('k-dorf').onclick = () => panelUmschalten('dorf');
$('k-markt').onclick = () => panelUmschalten('markt');
$('k-runde').onclick = () => rundeKlick();
function panelUmschalten(p) {
  if (p === 'markt' && !handelMax(stand.lauf)) return;
  panel = panel === p ? null : p;
  if (panel) auswahl = -1;
  geaendert();
}
addEventListener('resize', () => { if (schirm !== 'spiel') demoKamera(); });

// ---------- Aktionen aus der Oberfläche ----------
let rueckStapel = [];
function tun(a) {
  const z = stand.lauf;
  const vorher = structuredClone(z);
  const r = anwenden(z, a);
  if (!r.ok) { meldung(r.grund, 'warnung'); return r; }
  // Erkunden und Ereignisse zeigen Neues oder würfeln: die lassen sich nicht zurücknehmen
  if (a.art === 'erkunden' || a.art === 'ereignis') rueckStapel = [];
  else { rueckStapel.push(vorher); if (rueckStapel.length > 30) rueckStapel.shift(); }
  if (a.art === 'erkunden') { const k = karteVon(z); if (!zeichner.selbstBewegt) zeichner.einpassen(zeichner.rand, true, true); pops.push({ i: a.region, res: 'muenzen', v: -r.kosten.muenzen, t0: performance.now() / 1000 }); void k; }
  geaendert();
  speicher.sichern(stand);
  return r;
}

function rueckgaengig() {
  if (!rueckStapel.length || !stand?.lauf || stand.lauf.ende) return;
  stand.lauf = rueckStapel.pop();
  letzteMeldung = stand.lauf.logN;
  meldung('Letzte Aktion zurückgenommen.', 'leise');
  geaendert();
  speicher.sichern(stand);
}
$('k-zurueck').onclick = () => rueckgaengig();

let rundeLaeuft = false;
async function rundeKlick() {
  const z = stand.lauf;
  if (!z || z.ende || rundeLaeuft) return;
  if (einst.rundeWarnen && z.aktionen > 0 && z.runde > 1) {
    rundeLaeuft = true;
    const ja = await fragen(`Du hast noch ${z.aktionen} ${z.aktionen > 1 ? 'Aktionen' : 'Aktion'} übrig. Trotzdem die Runde beenden?`, 'Runde beenden');
    rundeLaeuft = false;
    if (!ja) return;
  }
  const b = rundeBeenden(z);
  rueckStapel = [];
  saisonBanner(z);
  // Ertrag als aufsteigende Zahlen
  const t0 = performance.now() / 1000, sammel = new Map();
  for (const p of b.posten) { const k = p.i + ':' + p.p + ':' + p.res; sammel.set(k, { ...p, v: (sammel.get(k)?.v || 0) + p.v }); }
  let n = 0;
  if (einst.zahlen) for (const p of sammel.values()) pops.push({ ...p, t0: t0 + (n++ % 12) * 0.06 });
  const k = karteVon(z);
  if (einst.zahlen && b.steuer) pops.push({ i: k.start, p: 0, res: 'muenzen', v: b.steuer, t0: t0 + 0.3, dx: 18 });
  for (const ev of b.ereignisse) if (ev.art === 'raub') pops.push({ i: ev.j, res: 'nahrung', v: -ev.raub.nahrung, t0 });
  rundenToast(b);
  geaendert();
  speicher.sichern(stand);
}
let bannerZeit = null;
function saisonBanner(z) {
  const el = $('saison-banner'), sz = saison(z), si = (z.runde - 1) % 4;
  el.innerHTML = `<svg><use href="#i-${SAISON_ICON[si]}"/></svg><b>${esc(sz.name)}</b><span>Runde ${z.runde} · Jahr ${jahr(z)}</span>`;
  el.dataset.saison = si;
  el.hidden = false; el.classList.remove('weg'); void el.offsetWidth; el.classList.add('zeigen');
  clearTimeout(bannerZeit);
  bannerZeit = setTimeout(() => { el.classList.add('weg'); setTimeout(() => { el.hidden = true; el.classList.remove('zeigen', 'weg'); }, 600); }, 1500);
}
function rundenToast(b) {
  const d = b.diff, teile = [];
  for (const r of ['nahrung', 'holz', 'stein', 'muenzen']) if (Math.round(d[r])) teile.push(`${vz(d[r])} ${RES_NAME[r]}`);
  if (d.leute) teile.push(`${vz(d.leute)} Leute`);
  meldung(`${b.saison} vorbei: ${teile.join(', ') || 'keine Änderung'}`, 'runde');
}

// ---------- HUD ----------
let hudZeit = 0, vorschauCache = { v: -1, b: null };
function vorschau(z) {
  if (vorschauCache.v !== version || vorschauCache.z !== z) vorschauCache = { v: version, z, b: rundeBeenden(z, true) };
  return vorschauCache.b;
}
function hudAktualisieren(z, jetzt) {
  if (jetzt - hudZeit < 0.15) return;
  hudZeit = jetzt;
  const I = info(z), vs = vorschau(z), sz = saison(z), si = (z.runde - 1) % 4;
  const chip = (id, wert, unter, art) => {
    const c = $(id);
    c.querySelector('b') && (c.querySelector('b').textContent = wert);
    const s = c.querySelector('small');
    s.textContent = unter; s.className = art || (unter.startsWith('+') ? 'plus' : unter.startsWith('−') ? 'minus' : '');
  };
  // Runde und Jahreszeit
  const rc = $('v-runde');
  rc.querySelector('use').setAttribute('href', '#i-' + SAISON_ICON[si]);
  rc.dataset.saison = si;
  chip('v-runde', `${sz.name}`, `Runde ${z.runde}`, 'neutral');
  rc.title = `Runde ${z.runde}, Jahr ${jahr(z)}`;
  // Aktionen als Punkte
  const max = maxAktionen(z), pips = Array.from({ length: max }, (_, k) => `<i class="${k < z.aktionen ? 'an' : ''}"></i>`).join('');
  const ac = $('v-aktionen');
  if (ac._pips !== pips) { ac.querySelector('.pips').innerHTML = pips; ac._pips = pips; }
  ac.querySelector('small').textContent = z.aktionen ? `${z.aktionen} ${z.aktionen > 1 ? 'Aktionen' : 'Aktion'}` : 'keine mehr';
  ac.classList.toggle('leer', !z.aktionen);
  // Leute
  const { frei } = arbeiterVerteilen(z);
  chip('v-leute', `${z.leute}/${I.betten}`, frei ? `${frei} frei` : I.plaetze > z.leute ? `${I.plaetze - z.leute} Plätze offen` : 'alle arbeiten', frei ? 'minus' : 'gold');
  const li = `<h4>Leute</h4>
    <div class="zeile"><span>Leute / Betten</span><b>${z.leute} / ${I.betten}</b></div>
    <div class="zeile"><span>Arbeitsplätze</span><b>${Math.min(z.leute, I.plaetze)} / ${I.plaetze} besetzt</b></div>
    <div class="zeile"><span>Essen pro Runde</span><b>${z.leute} Nahrung</b></div>
    <div class="zeile"><span>Steuern pro Runde</span><b>${komma(z.leute * STEUER)} Münzen</b></div>
    <p>${frei ? `${frei} ohne Arbeit sammeln Brennholz.` : ''} ${z.leute >= I.betten ? 'Alle Betten belegt: Baue Hütten, damit mehr Leute kommen.' : 'Neue Leute kommen, wenn nach dem Essen Nahrung übrig bleibt.'}</p>`;
  const lk = $('leute-info');
  if (lk._html !== li) { lk.innerHTML = li; lk._html = li; }
  for (const res of WAREN) {
    const c = $('v-' + res), voll = z.vorrat[res] >= I.grenze[res] - 0.01, d = vs.diff[res];
    chip('v-' + res, `${zahl(z.vorrat[res])}/${zahl(I.grenze[res])}`, Math.round(d) ? `${vz(d)} je Runde` : voll ? 'voll' : '', voll && d >= 0 ? 'gold' : '');
    c.classList.toggle('voll', voll);
    c.classList.toggle('knapp', res === 'nahrung' && z.vorrat.nahrung + d < 0);
    c.querySelector('.fuell i').style.width = Math.min(100, z.vorrat[res] / Math.max(1, I.grenze[res]) * 100).toFixed(1) + '%';
  }
  chip('v-muenzen', zahl(z.vorrat.muenzen), Math.round(vs.diff.muenzen) ? `${vz(vs.diff.muenzen)} je Runde` : '');
  // Aufgabe
  const aufgabe = AUFGABEN[z.aufgabe], ak = $('aufgabe');
  if (aufgabe) {
    const html = `<span class="schritt">Aufgabe ${z.aufgabe + 1}/${AUFGABEN.length}</span><h3>${esc(aufgabe.titel)}</h3><p>${esc(aufgabe.text)}</p><div class="belohnung"><span>Belohnung</span>${gewinnHtml(aufgabe.belohnung)}</div>`;
    if (ak._html !== html) { ak.innerHTML = html; ak._html = html; }
    ak.hidden = false;
  } else ak.hidden = true;
  if (!stand.meta.tutorial && z.aufgabe >= AUFGABEN.length) { stand.meta.tutorial = true; speicher.sichern(stand); }
  // Rundenleiste mit Vorschau
  const naechste = SAISON[si === 3 ? 0 : si + 1];
  const zeilen = [];
  for (const r of ['nahrung', 'holz', 'stein', 'muenzen']) { const d = vs.diff[r]; if (Math.round(d)) zeilen.push(`<span class="${d < 0 ? 'minus' : 'plus'}">${resSvg(r)}${vz(d)}</span>`); }
  if (vs.diff.leute) zeilen.push(`<span class="${vs.diff.leute < 0 ? 'minus' : 'plus'}"><svg><use href="#i-leute"/></svg>${vz(vs.diff.leute)}</span>`);
  const warn = [];
  for (const [r, v] of Object.entries(vs.verloren)) warn.push(`${v} ${RES_NAME[r]} passen nicht ins Lager`);
  if (vs.weg) warn.push(`${vs.weg} ${vs.weg > 1 ? 'Leute ziehen' : 'Person zieht'} fort (${vs.kalt ? 'zu kalt' : 'Hunger'})`);
  for (const ev of vs.ereignisse) if (ev.art === 'raub') warn.push(`Räuber plündern ${reg(z, ev.j).name}`);
  if (si === 2) warn.push('Danach kommt der Winter: kaum Ernte, Hütten brauchen Holz');
  const rinfo = `<div class="runden-kopf"><b>${esc(sz.name)}</b><span>${esc(sz.text)}</span><span class="danach">danach ${esc(naechste.name)}</span></div>
    <div class="runden-vorschau">${zeilen.join('') || '<span class="leise">keine Änderung</span>'}</div>
    ${warn.length ? `<div class="runden-warnung">${warn.map(esc).join(' · ')}</div>` : ''}`;
  const ri = $('runden-info');
  if (ri._html !== rinfo) { ri.innerHTML = rinfo; ri._html = rinfo; }
  $('k-runde').classList.toggle('bereit', z.aktionen === 0);
  $('k-runde').querySelector('span').textContent = z.aktionen ? 'Runde beenden' : 'Runde beenden';
  $('k-markt').hidden = !handelMax(z);
  $('k-zurueck').disabled = !rueckStapel.length;
  ereignisKarte(z);
  $('k-dorf').classList.toggle('aktiv', panel === 'dorf');
  $('k-markt').classList.toggle('aktiv', panel === 'markt');
  // Ziel
  const eigen = z.regionen.filter(r => r.besitz === 'eigen').length, w = wissenVon(z);
  const zielHtml = `<h3>${z.name ? esc(z.name) : 'Insel ' + z.insel}${z.name ? `<small>Insel ${z.insel}</small>` : ''}</h3>
    ${z.merkmale?.length ? `<div class="merkmale">${z.merkmale.map(id => `<span class="merkmal" title="${esc(MERKMALE[id]?.text || '')}">${esc(MERKMALE[id]?.name || id)}</span>`).join('')}</div>` : ''}
    <div class="ziel-zeile"><span>Vereint</span><b>${eigen}/${z.regionen.length} Regionen</b><div class="punkte">${z.regionen.map(r => `<i class="${r.besitz === 'eigen' ? 'an' : r.besitz === 'bekannt' ? 'halb' : ''}"></i>`).join('')}</div></div>
    ${(z.auftraege || []).length ? `<ul class="auftraege">${z.auftraege.map(a => { const d = AUFTRAEGE.find(x => x.id === a.id); return d ? `<li class="${a.stand}"><svg><use href="#i-${a.stand === 'erfuellt' ? 'haken' : 'wissen'}"/></svg><span>${esc(d.text)}</span><b>+${d.wissen}</b></li>` : ''; }).join('')}</ul>` : ''}
    ${z.gerettet ? `<button class="knopf haupt breit" id="weiter-knopf">Weiterziehen · +${w.summe} Wissen</button>` : `<p class="ziel-text">Tempo-Bonus für Wissen: ×${w.tempo.toLocaleString('de-DE', { maximumFractionDigits: 2 })}. Je schneller die Insel vereint ist, desto mehr.</p>`}`;
  const ziel = $('ziel');
  if (ziel._html !== zielHtml) { ziel.innerHTML = zielHtml; ziel._html = zielHtml; if ($('weiter-knopf')) $('weiter-knopf').onclick = weiterziehenFragen; }
  ziel.classList.toggle('bereit', z.gerettet);
  // Meldungen
  for (const m of z.log) {
    if (m.n <= letzteMeldung) continue;
    letzteMeldung = m.n;
    if (m.art !== 'leise') meldung(m.text, m.art);
  }
  regionKarte(z, I);
  dorfKarte(z, I, vs);
  marktKarte(z, I);
  feldInfo(z);
  const hu = document.querySelector('.hud-unten');
  if (hu) document.documentElement.style.setProperty('--unten', hu.offsetHeight + 'px');
}

function meldung(text, art = 'info') {
  if (!text) return;
  const ul = $('meldungen');
  const li = document.createElement('li');
  li.className = art; li.textContent = text;
  ul.append(li);
  while (ul.children.length > 4) ul.firstElementChild.remove();
  setTimeout(() => { li.classList.add('weg'); setTimeout(() => li.remove(), 700); }, art === 'warnung' ? 5000 : 6000);
}

// Ereignis zu Beginn der Runde: eine Karte oben mit Wahlmöglichkeiten
function ereignisKarte(z) {
  const k = $('ereignis');
  const e = z.ereignis && EREIGNISSE.find(x => x.id === z.ereignis.id);
  if (!e) { k.hidden = true; k._html = ''; return; }
  const html = `<span class="schritt">Ereignis</span><h3>${esc(e.titel)}</h3><p>${esc(e.text)}</p>
    <div class="ereignis-wahl">${e.wahl.map((w, n) => { const ok = !w.kosten || bezahlbar(z, w.kosten); return `<button class="knopf ${n === 0 ? 'haupt' : 'zweit'}" data-w="${n}" ${ok ? '' : 'disabled'}><span>${esc(w.text)}</span>${w.kosten ? `<span class="knopf-kosten">${kostenHtml(w.kosten, z.vorrat)}</span>` : ''}</button>`; }).join('')}</div>
    <p class="leise-text">Entscheidest du nicht, gilt beim Rundenende die letzte Möglichkeit.</p>`;
  if (k._html !== html) {
    k.innerHTML = html; k._html = html;
    k.querySelectorAll('[data-w]').forEach(b => b.onclick = () => tun({ art: 'ereignis', wahl: +b.dataset.w }));
  }
  k.hidden = false;
}

// Kleiner Hinweis neben dem Zeiger
function feldInfo(z) {
  const box = $('feld-info');
  if (hover < 0 || hover === auswahl || dialogOffen() || istTouch()) { box.hidden = true; return; }
  const r = reg(z, hover), R = z.regionen[hover];
  const titel = R.besitz === 'nebel' ? 'Nebel' : r.name;
  let zeile = R.besitz === 'nebel' ? (erkundenPruefen(z, hover).ok ? 'Klicken zum Erkunden' : 'Unerkundet') : `${GELAENDE[r.typ].name} · ${r.groesse} Bauplätze`;
  if (R.besitz === 'bekannt') zeile += R.lager ? (R.lager.art === 'raeuber' ? ' · Räuber' : ` · ${R.lager.leute} Siedler`) : ' · frei';
  if (R.besitz !== 'nebel' && R.ort) zeile += ` · ${ORTE[R.ort].name}`;
  const html = `<div class="titel">${esc(titel)}</div><div class="zeile">${esc(zeile)}</div>`;
  if (box._html !== html) { box.innerHTML = html; box._html = html; }
  box.hidden = false;
  if (zeiger) {
    const b = box.offsetWidth, h = box.offsetHeight;
    let x = zeiger.x + 20, y = zeiger.y + 20;
    if (x + b > innerWidth - 10) x = zeiger.x - b - 14;
    if (y + h > innerHeight - 150) y = zeiger.y - h - 14;
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
}

// ---------- Regionskarte rechts ----------
const knopfAktion = (taste, titel, kosten, z, p, extra = '') => `<button class="aktion-knopf ${p.ok ? 'kann' : ''}" data-taste="${taste}" ${extra} ${p.ok ? '' : 'disabled'}>
  <span class="taste">${taste}</span><span class="at"><b>${esc(titel)}</b>${p.ok || !p.grund ? '' : `<small class="grund">${esc(p.grund)}</small>`}</span>
  <span class="ak">${kosten ? kostenHtml(kosten, z.vorrat) : ''}<span class="eine-aktion" title="kostet eine Aktion"><svg><use href="#i-aktion"/></svg>1</span></span></button>`;
function regionKarte(z, I) {
  const k = $('region-karte');
  if (auswahl < 0 || panel) { k.hidden = true; k._html = ''; return; }
  const i = auswahl, r = reg(z, i), R = z.regionen[i];
  const status = R.besitz === 'eigen' ? 'Dein Land' : R.besitz === 'bekannt' ? 'Erkundet' : 'Im Nebel';
  const teile = [];
  let taste = 1;
  if (R.besitz === 'nebel') {
    teile.push('<p class="text">Was dort liegt, zeigt sich beim Erkunden: Gelände, besondere Orte, vielleicht Siedler oder Räuber.</p>');
    const p = erkundenPruefen(z, i);
    teile.push(`<div class="aktionen">${knopfAktion(taste++, 'Erkunden', p.kosten || kostenErkunden(z), z, p, `data-a="erkunden"`)}</div>`);
  } else {
    if (R.ort) teile.push(`<p class="ort-zeile"><svg><use href="#i-wissen"/></svg><b>${esc(ORTE[R.ort].name)}</b> ${esc(ORTE[R.ort].text)}</p>`);
    if (r.reich) teile.push('<p class="ort-zeile gruen"><svg><use href="#i-fruehling"/></svg><b>Reicher Boden</b> Alles hier bringt 25 % mehr.</p>');
  }
  if (R.besitz === 'bekannt') {
    const akt = [];
    if (R.lager?.art === 'freunde') {
      teile.push(`<p class="lager-text"><svg><use href="#i-zelt"/></svg>Hier leben <b>${R.lager.leute} Siedler</b>. Sie schließen sich dir an, wenn du ihnen ${Object.entries(R.lager.wunsch).map(([res, v]) => `${v} ${RES_NAME[res]}`).join(' und ')} bringst, samt ihrem Land und eigenen Betten.</p>`);
      const p = verhandelnPruefen(z, i);
      akt.push(knopfAktion(taste++, 'Verhandeln', R.lager.wunsch, z, p, 'data-a="verhandeln"'));
    } else if (R.lager?.art === 'raeuber') {
      teile.push(`<p class="lager-text rot"><svg><use href="#i-fahne"/></svg><span>Eine <b>Räuberbande</b> (Stärke ${R.lager.staerke || 1} von 4) plündert in ${R.lager.naechster ?? 3} ${(R.lager.naechster ?? 3) === 1 ? 'Runde' : 'Runden'} eine Region daneben, die kein Wachturm schützt. Jedes Jahr wird sie stärker. Ein Wachturm höchstens zwei Regionen weit erlaubt es, sie zu vertreiben.</span></p>`);
      const p = vertreibenPruefen(z, i);
      akt.push(knopfAktion(taste++, 'Vertreiben', p.kosten, z, p, 'data-a="vertreiben"'));
    } else {
      teile.push(`<p class="text">${GELAENDE[r.typ].name} mit ${r.groesse} Bauplätzen. Hier geht: ${BAU_REIHE.filter(t => BAUTEN[t].auf.includes(r.typ)).map(t => BAUTEN[t].name).join(', ')}.</p>`);
      const p = besiedelnPruefen(z, i);
      akt.push(knopfAktion(taste++, 'Besiedeln', p.kosten || kostenBesiedeln(z), z, p, 'data-a="besiedeln"'));
    }
    teile.push(`<div class="aktionen">${akt.join('')}</div>`);
  }
  if (R.besitz === 'eigen') {
    const { soll } = arbeiterVerteilen(z), sz = saison(z);
    const zeilen = R.bauten.map((b, p) => {
      if (!b) return '';
      const g = BAUTEN[b.typ], arb = soll.get(i + ':' + p) || 0, pl = arbeitsplaetze(b);
      const e = ertragVon(z, i, b, arb);
      const ertrag = Object.entries(e).map(([res, v]) => `<span class="ertrag">${resSvg(res)}+${komma(v)}</span>`).join('');
      const mehr = [];
      if (pl) mehr.push(`${arb}/${pl} arbeiten`);
      if (g.betten) mehr.push(`${betten(z, i, b)} Betten`);
      if (g.lager) mehr.push(`+${Math.round(g.lager * b.stufe * z.eff.lager)} Lager`);
      if (b.typ === 'rathaus') mehr.push(`+${Math.min(3, b.stufe)} Aktion`);
      if (b.typ === 'brunnen') mehr.push(`Äcker +${prozent(0.3 * b.stufe)}`);
      if (b.typ === 'wachturm') mehr.push('schützt vor Räubern');
      if (b.typ === 'markt') mehr.push(`${BAUTEN.markt.handel * b.stufe} Handel je Runde`);
      const ap = ausbauPruefen(z, i, p);
      const fest = g.fest;
      return `<div class="bau-zeile"><span class="bz-bild"><svg><use href="#i-${ICON[b.typ]}"/></svg></span>
        <span class="bz-text"><b>${esc(g.name)}${fest ? '' : ` <small>Stufe ${b.stufe}</small>`}</b><small>${mehr.join(' · ')}</small></span>
        <span class="bz-ertrag">${ertrag}${g.art === 'acker' && sz.acker !== 1 ? `<small>${esc(sz.name)} ×${komma(sz.acker)}</small>` : ''}</span>
        ${fest ? '' : `<span class="bz-knoepfe">
          <button class="mini-knopf" data-taste="${taste++}" data-a="ausbauen" data-p="${p}" ${ap.ok ? '' : 'disabled'} title="${esc(ap.ok ? 'Ausbauen' : ap.grund || '')}"><svg><use href="#i-ausbauen"/></svg>${ap.kosten ? kostenHtml(ap.kosten, z.vorrat) : ''}</button>
          <button class="mini-knopf leise" data-a="abreissen" data-p="${p}" title="Abreißen: ${esc(Object.entries(rueckgabe(z, b)).map(([res, v]) => `${v} ${RES_NAME[res]}`).join(', ') || 'nichts')} zurück"><svg><use href="#i-abreissen"/></svg></button></span>`}
      </div>`;
    }).join('');
    const freiePl = R.bauten.filter(b => !b).length;
    teile.push(`<div class="gk-abschnitt"><h4>Gebäude <b>${R.bauten.length - freiePl}/${R.bauten.length} Plätze</b></h4>${zeilen || '<p class="leise-text">Noch nichts gebaut.</p>'}</div>`);
    if (R.mitgebracht) teile.push(`<p class="leise-text">Die Siedler von hier haben ${R.mitgebracht} Betten mitgebracht.</p>`);
    if (freiePl) {
      const opts = BAU_REIHE.filter(t => BAUTEN[t].auf.includes(r.typ)).map(t => {
        const g = BAUTEN[t], p = bauenPruefen(z, i, t), kosten = p.kosten || kostenBau(z, t);
        let was = '';
        if (g.prod) { const e = ertragVon(z, i, { typ: t, stufe: 1 }, 1); was = Object.entries(e).map(([res, v]) => `${resSvg(res)}+${komma(v)} je Arbeiter`).join(' '); }
        else if (g.betten) was = `${g.betten} Betten`;
        else if (g.lager) was = `+${g.lager} Lager`;
        else if (t === 'brunnen') was = 'Äcker hier +30 %';
        else if (t === 'wachturm') was = geschuetzt(z, i) ? 'schützt vor Räubern' : 'schützt vor Räubern';
        else if (t === 'rathaus') was = '+1 Aktion pro Runde';
        return `<button class="bau-option ${p.ok ? 'kann' : ''}" data-taste="${taste++}" data-a="bauen" data-typ="${t}" ${p.ok ? '' : 'disabled'} title="${esc(p.ok ? g.text : (p.grund || g.text))}">
          <span class="taste">${taste - 1}</span><span class="bo-bild"><svg><use href="#i-${ICON[t]}"/></svg></span>
          <span class="bo-text"><b>${esc(g.name)}</b><small>${was}</small></span><span class="bo-kosten">${kostenHtml(kosten, z.vorrat)}</span></button>`;
      }).join('');
      teile.push(`<div class="gk-abschnitt"><h4>Bauen <b><svg class="mini"><use href="#i-aktion"/></svg>1 Aktion</b></h4><div class="bau-optionen">${opts}</div></div>`);
    }
  }
  const html = `<button class="schliessen" aria-label="Schließen">×</button>
    <div class="gk-kopf"><div class="gk-bild gel-${r.typ}"><svg><use href="#i-${R.besitz === 'nebel' ? 'erkunden' : GEL_ICON[r.typ]}"/></svg></div>
      <div><h3>${esc(R.besitz === 'nebel' ? 'Nebel' : r.name)}</h3><p class="gk-ort">${R.besitz === 'nebel' ? '' : `${GELAENDE[r.typ].name} · ${r.groesse} Bauplätze · `}<span class="status status-${R.besitz}">${status}</span></p></div></div>
    ${teile.join('')}`;
  if (k._html !== html) {
    k.innerHTML = html; k._html = html;
    k.querySelector('.schliessen').onclick = () => { auswahl = -1; geaendert(); };
    k.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'abreissen') {
        const p = +b.dataset.p, bb = z.regionen[i].bauten[p], zt = Object.entries(rueckgabe(z, bb)).map(([res, v]) => `${v} ${RES_NAME[res]}`).join(', ');
        if (einst.abrissFragen && !await fragen(`${BAUTEN[bb.typ].name} abreißen? ${zt ? `Du bekommst ${zt} zurück.` : ''} Das kostet keine Aktion.`, 'Abreißen', true)) return;
        tun({ art: 'abreissen', region: i, platz: p });
        return;
      }
      tun({ art: a, region: i, typ: b.dataset.typ, platz: b.dataset.p != null ? +b.dataset.p : undefined });
    });
  }
  k.hidden = false;
}

// ---------- Dorf-Übersicht ----------
function dorfKarte(z, I, vs) {
  const k = $('dorf-karte');
  if (panel !== 'dorf') { k.hidden = true; k._html = ''; return; }
  const si = (z.runde - 1) % 4, eigen = z.regionen.filter(r => r.besitz === 'eigen').length, bekannt = z.regionen.filter(r => r.besitz === 'bekannt').length;
  const g = vs.gewinn;
  const zahlen = {};
  for (const r of z.regionen) if (r.besitz === 'eigen') for (const b of r.bauten) if (b) zahlen[b.typ] = (zahlen[b.typ] || 0) + 1;
  const html = `<button class="schliessen" aria-label="Schließen">×</button><h3>Dorf</h3>
    <div class="dorf-block"><h4>Leute</h4>
      <div class="wert"><span>Leute / Betten</span><b>${z.leute} / ${I.betten}</b></div>
      <div class="wert"><span>Arbeitsplätze</span><b>${I.plaetze}</b></div>
      <div class="wert"><span>Ohne Arbeit (sammeln Holz)</span><b>${vs.frei}</b></div></div>
    <div class="dorf-block"><h4>Nächste Runde</h4>
      <div class="wert"><span>Ernte und Fang</span><b>${vz(g.nahrung)} Nahrung</b></div>
      <div class="wert"><span>Essen</span><b>${vz(-z.leute)} Nahrung</b></div>
      <div class="wert"><span>Holz${vs.heizen ? ' (davon Heizen)' : ''}</span><b>${vz(g.holz)}${vs.heizen ? ` / −${vs.heizen}` : ''}</b></div>
      <div class="wert"><span>Stein</span><b>${vz(g.stein)}</b></div>
      <div class="wert"><span>Münzen (davon Steuern)</span><b>${vz(g.muenzen)} / ${vz(vs.steuer)}</b></div>
      <div class="wert"><span>Leute</span><b>${vz(vs.diff.leute)}</b></div></div>
    <div class="dorf-block"><h4>Jahreszeiten</h4><div class="saisons">${SAISON.map((s, k2) => `<div class="${k2 === si ? 'jetzt' : ''}"><svg><use href="#i-${SAISON_ICON[k2]}"/></svg><b>${esc(s.name)}</b><small>Äcker ×${komma(s.acker)}</small></div>`).join('')}</div></div>
    <div class="dorf-block"><h4>Land</h4>
      <div class="wert"><span>Dein Land</span><b>${eigen} Regionen</b></div>
      <div class="wert"><span>Erkundet, noch frei</span><b>${bekannt}</b></div>
      <div class="wert"><span>Im Nebel</span><b>${z.regionen.length - eigen - bekannt}</b></div>
      <div class="wert"><span>Lager je Ware</span><b>${I.grenze.holz}</b></div></div>
    ${Object.keys(zahlen).length ? `<div class="dorf-block"><h4>Gebäude</h4><div class="gebaeude-liste">${Object.entries(zahlen).map(([t, n]) => `<span class="gb"><svg><use href="#i-${ICON[t]}"/></svg>${n}</span>`).join('')}</div></div>` : ''}`;
  if (k._html !== html) { k.innerHTML = html; k._html = html; k.querySelector('.schliessen').onclick = () => { panel = null; geaendert(); }; }
  k.hidden = false;
}

// ---------- Markt ----------
function marktKarte(z, I) {
  const k = $('markt-karte');
  if (panel !== 'markt' || !handelMax(z)) { k.hidden = true; k._html = ''; return; }
  const html = `<button class="schliessen" aria-label="Schließen">×</button><h3>Markt</h3>
    <p class="text">Kaufen und Verkaufen kostet keine Aktion. Pro Runde sind ${handelMax(z)} Geschäfte möglich, noch <b>${z.handelRest}</b>.</p>
    <div class="handel">${WAREN.map(w => {
      const pv = handelnPruefen(z, w, 'verkaufen'), pk = handelnPruefen(z, w, 'kaufen');
      return `<div class="handel-zeile"><span class="hw">${resSvg(w)}<b>${RES_NAME[w]}</b><small>${zahl(z.vorrat[w])}/${zahl(I.grenze[w])}</small></span>
        <button class="knopf zweit" data-h="${w}" data-r="verkaufen" ${pv.ok ? '' : 'disabled'} title="${esc(pv.grund || '')}">${HANDEL_MENGE} verkaufen <span class="kost gewinn">${resSvg('muenzen')}+${PREISE[w].verkaufen}</span></button>
        <button class="knopf zweit" data-h="${w}" data-r="kaufen" ${pk.ok ? '' : 'disabled'} title="${esc(pk.grund || '')}">${HANDEL_MENGE} kaufen <span class="kost">${resSvg('muenzen')}−${PREISE[w].kaufen}</span></button></div>`;
    }).join('')}</div>`;
  if (k._html !== html) {
    k.innerHTML = html; k._html = html;
    k.querySelector('.schliessen').onclick = () => { panel = null; geaendert(); };
    k.querySelectorAll('[data-h]').forEach(b => b.onclick = () => tun({ art: 'handeln', ware: b.dataset.h, richtung: b.dataset.r }));
  }
  k.hidden = false;
}

// Wohin die Aufgabe zeigt und was gerade geht
function aufgabeZiele(z) {
  const a = AUFGABEN[z.aufgabe];
  if (!a) return [];
  const k = karteVon(z);
  if (['acker', 'huette', 'markt', 'rathaus'].includes(a.id) && auswahl < 0) return [k.start];
  if (a.id === 'besiedeln' && auswahl < 0) return z.regionen.map((r, i) => i).filter(i => besiedelnPruefen(z, i).ok || (z.regionen[i].besitz === 'bekannt' && reg(z, i).typ === 'wald')).slice(0, 2);
  if (a.id === 'holz' && auswahl < 0) return z.regionen.map((r, i) => i).filter(i => z.regionen[i].besitz === 'eigen' && reg(z, i).typ === 'wald').slice(0, 1);
  if (a.id === 'erkunden' && auswahl < 0) return z.regionen.map((r, i) => i).filter(i => erkundenPruefen(z, i).ok).slice(0, 2);
  return [];
}
function moeglich(z) {
  const m = new Map();
  if (!z.aktionen) return m;
  z.regionen.forEach((r, i) => {
    if (r.besitz === 'nebel' && erkundenPruefen(z, i).ok) m.set(i, 'erkunden');
    else if (r.besitz === 'bekannt') { if (besiedelnPruefen(z, i).ok) m.set(i, 'besiedeln'); else if (verhandelnPruefen(z, i).ok) m.set(i, 'verhandeln'); else if (vertreibenPruefen(z, i).ok) m.set(i, 'vertreiben'); }
  });
  return m;
}

// ---------- Hauptschleife ----------
let alt = performance.now(), erfolgZeit = 0, moeglichCache = { v: -1, m: null };
function schleife(jetztMs) {
  const dt = Math.min(0.25, (jetztMs - alt) / 1000);
  alt = jetztMs;
  const jetzt = jetztMs / 1000;
  pops = pops.filter(p => jetzt - p.t0 < 2.4);
  if (schirm === 'spiel' && stand?.lauf) {
    const z = stand.lauf;
    if (!z.ende) {
      const st = stand.meta.stat = stand.meta.stat || neueStat();
      st.zeit = (st.zeit || 0) + dt;
      if (jetzt - erfolgZeit > 2) { erfolgZeit = jetzt; erfolgeMelden(erfolgePruefen(stand.meta, z)); }
    }
    hudAktualisieren(z, jetzt);
    if (z.ende && !endeGezeigt) endeZeigen(z);
    if (moeglichCache.v !== version) moeglichCache = { v: version, m: moeglich(z), ziele: aufgabeZiele(z) };
    zeichner.zeichnen(z, jetzt, { hover, auswahl, moeglich: moeglichCache.m, ziele: moeglichCache.ziele, pops, schilder: einst.schilder });
  } else if (demo) {
    zeichner.zeichnen(demo, jetzt, { schilder: false });
  }
  requestAnimationFrame(schleife);
}

setInterval(() => { if (schirm === 'spiel' && stand && speicher) speicher.sichern(stand); }, 10000);
const sofort = () => { if (stand && speicher) speicher.sichern(stand, true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) sofort(); });
addEventListener('pagehide', sofort);

// ---------- Start ----------
async function starten() {
  einstAnwenden();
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
window.wisp = { get stand() { return stand; }, get zeichner() { return zeichner; }, version: VERSION, tun, rundeKlick };
starten();
