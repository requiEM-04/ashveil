// Oberfläche: Anmelden, Menü, Feldzugkarte, Aufstellung mit Laden, Kampf, Kämpferbuch. Regeln in lauf.js und kampf.js.
import { VERSION } from './config.js?v=1.0.0';
import * as server from './server.js?v=1.0.0';
import { Buehne, portraet, FARBEN } from './zeichnen.js?v=1.0.0';
import { BANDEN, BANDEN_REIHE, KLASSEN, BONI, KAEMPFER, ANFUEHRER, ANFUEHRER_VON, RELIKTE, ERFOLGE, STUFE_XP } from './daten.js?v=1.0.0';
import { Kampf, boniVon, defVon, werte } from './kampf.js?v=1.0.0';
import * as L from './lauf.js?v=1.0.0';
import { laden, Speicher, anheben } from './speicher.js?v=1.0.0';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zahl = n => Math.floor(n).toLocaleString('de-DE');
const istTouch = () => matchMedia('(pointer: coarse)').matches;
const sterne = n => '★'.repeat(n);
const fText = (d, w) => d.f.text.replace('{w}', `<b>${w}</b>`);
const AKT_NAME = ['', 'Das Nebelufer', 'Die Moorpfade', 'Die Graue Feste'];
const ART = { kampf: ['Kampf', 'schwert'], elite: ['Elite', 'elite'], boss: ['Boss', 'boss'], schatz: ['Schatz', 'schatz'], rast: ['Rast', 'rast'], ereignis: ['Ereignis', 'ereignis'] };

// ---------- Einstellungen ----------
const STANDARD = { groesse: 'normal', zahlen: true, tempo: 1, verkaufenFragen: true };
let einst = { ...STANDARD };
try { einst = { ...STANDARD, ...JSON.parse(localStorage.getItem('wisp.einstellungen') || '{}') }; } catch { /* Standard */ }
function einstSpeichern() { try { localStorage.setItem('wisp.einstellungen', JSON.stringify(einst)); } catch { /* egal */ } einstAnwenden(); }
function einstAnwenden() { document.documentElement.style.setProperty('--ui', { klein: 0.9, normal: 1, gross: 1.12 }[einst.groesse] || 1); }

const buehne = new Buehne($('welt'));
let ich = null, stand = null, speicher = null, schirm = null;
let kampf = null, kampfAcc = 0, tempo = 1, kampfEndeZeit = null, demo = null, demoPause = 0;
let auswahl = null, hoverE = null, zug = null, reliktZug = null;
const lauf = () => stand?.lauf;

// ---------- Schirme ----------
function zeige(name) {
  schirm = name;
  for (const s of ['start', 'menue', 'karte', 'spiel']) $('s-' + s).hidden = s !== name;
  document.body.classList.toggle('im-spiel', name === 'spiel' || name === 'karte');
  randSetzen();
  if (name === 'spiel') { auswahl = null; hoverE = null; spielAktualisieren(); }
  if (name === 'karte') karteZeigen();
}
function randSetzen() {
  const b = innerWidth, schmal = b < 760;
  if (schirm === 'spiel') buehne.setzeRand(schmal ? { oben: 96, unten: 200, links: 6, rechts: 6 } : { oben: 70, unten: 205, links: 250, rechts: 250 });
  else if (schirm === 'karte') buehne.setzeRand({ oben: 80, unten: 40, links: b * 0.55, rechts: 20 });
  else buehne.setzeRand(schmal ? { oben: 30, unten: innerHeight * 0.5, links: 6, rechts: 6 } : { oben: 40, unten: 40, links: b * 0.42, rechts: 30 });
}
addEventListener('resize', () => randSetzen());

// ---------- Hintergrund: ein Kampf zum Zuschauen ----------
function demoKampf() {
  const alle = Object.values(KAEMPFER), seed = (Math.random() * 1e9) >>> 0;
  const team = (reihen, n) => { const out = [], belegt = new Set(); while (out.length < n) { const d = alle[Math.floor(Math.random() * alle.length)], r = reihen[d.klasse === 'waechter' || d.klasse === 'klinge' ? 0 : 1], c = Math.floor(Math.random() * 7); if (belegt.has(c + ',' + r)) continue; belegt.add(c + ',' + r); out.push({ id: d.id, stern: 1 + (Math.random() < 0.3 ? 1 : 0), c, r, items: [] }); } return out; };
  return new Kampf(team([4, 6], 6), team([3, 1], 6), seed);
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
    } catch (err) { $('anmelde-fehler').textContent = err.message; } finally { knopf.disabled = false; }
  };
  $('gast-los').onclick = async () => { try { localStorage.setItem('wisp.gast', '1'); } catch { /* egal */ } await eingeloggt({ id: 'gast', name: 'Gast', gast: true }); };
}
async function eingeloggt(sp) { ich = sp; speicher = new Speicher(ich); stand = await laden(ich); zeige('menue'); menueZeigen(); }
async function abmelden() {
  if (stand && speicher) await speicher.sichern(stand, true);
  if (ich?.gast) { try { localStorage.removeItem('wisp.gast'); } catch { /* egal */ } } else await server.abmelden();
  ich = null; stand = null; speicher = null; zeige('start');
}
const sichern = (jetzt = false) => { if (stand && speicher) speicher.sichern(stand, jetzt); };

// ---------- Menü ----------
function menueZeigen() {
  const m = stand.meta, z = lauf(), offen = z && !z.ende;
  $('wer').innerHTML = `<div><b>${esc(ich.name)}</b><small>${ich.gast ? 'Spielstand nur in diesem Browser' : 'Spielstand in der Cloud'}</small></div><button class="knopf zweit" id="m-abmelden">${ich.gast ? 'Anmelden' : 'Abmelden'}</button>`;
  $('m-abmelden').onclick = abmelden;
  $('menue-werte').innerHTML = `<div><dt>Feldzüge</dt><dd>${m.laeufe}</dd></div><div><dt>Gewonnen</dt><dd class="gold">${m.siege}</dd></div><div><dt>Kämpfe</dt><dd>${m.stat.gewonnen}/${m.stat.kaempfe}</dd></div><div><dt>Härte</dt><dd>${m.haerte}</dd></div>`;
  $('m-buch-zahl').textContent = `${Object.keys(m.buch).length}/${Object.keys(KAEMPFER).length}`;
  $('m-erfolge-zahl').textContent = `${m.erfolge.length}/${ERFOLGE.length}`;
  $('m-neues').textContent = `Neu in ${VERSION}`;
  $('menue-zeile').textContent = offen ? `${BANDEN[z.bande].name} mit ${ANFUEHRER[z.held].name}: Akt ${z.akt}, ${z.leben} ${z.leben === 1 ? 'Leben' : 'Leben'}, ${z.gold} Gold.` : 'Wirb Kämpfer an, stelle sie auf dem Schlachtfeld auf und schick deine Kriegsbande auf einen Feldzug durch den Nebel.';
  $('m-weiter').hidden = !offen;
  $('m-neu').hidden = !!offen;
}
$('m-weiter').onclick = () => weiterspielen();
$('m-neu').onclick = () => volkWaehlen();
$('m-buch').onclick = () => buchZeigen();
$('m-anleitung').onclick = () => $('d-anleitung').showModal();
$('m-erfolge').onclick = () => erfolgeZeigen();
$('m-einstellungen').onclick = () => einstellungenZeigen();
$('m-neues').onclick = () => neuesZeigen();
function weiterspielen() {
  const z = lauf();
  if (!z || z.ende) return;
  if (z.phase === 'laden') zeige('spiel');
  else { zeige('karte'); if (z.phase === 'wahl') wahlZeigen(); }
}

// ---------- Bande und Anführer wählen ----------
function volkWaehlen() {
  const m = stand.meta, d = $('d-volk');
  let bande = m.letzteBande && BANDEN[m.letzteBande] ? m.letzteBande : BANDEN_REIHE[0], held = ANFUEHRER_VON[bande][0], haerte = Math.min(m.haerte, m.letzteHaerte ?? 0);
  const bauen = () => {
    const b = BANDEN[bande];
    d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button>
      <h2>Neuer Feldzug</h2><p class="dialog-text">Wähle eine Bande und ihren Anführer. Deine Kämpfer wirbst du unterwegs an, aus allen Banden.</p>
      <div class="banden-wahl">${BANDEN_REIHE.map(id => `<button class="banden-karte ${id === bande ? 'an' : ''}" data-b="${id}" style="--bande:${BANDEN[id].farbe}"><canvas data-p="${ANFUEHRER_VON[id][0]}"></canvas><b>${esc(BANDEN[id].name)}</b><small>${esc(BANDEN[id].kurz)}</small>${m.gewonnen[id] ? '<span class="gewonnen">gewonnen</span>' : ''}</button>`).join('')}</div>
      <div class="banden-info" style="--bande:${b.farbe}">
        <p>${esc(b.text)}</p>
        <div class="bonus-zeilen">${BONI[bande].text.map((t, i) => `<div><span class="pip">${BONI[bande].stufen[i]}</span>${esc(t)}</div>`).join('')}</div>
        <h4>Anführer</h4>
        <div class="anfuehrer-wahl">${ANFUEHRER_VON[bande].map(id => { const a = ANFUEHRER[id], w = werte({ id, stern: 1 }); return `<button class="anfuehrer-karte ${id === held ? 'an' : ''}" data-h="${id}"><canvas data-p="${id}"></canvas><span class="ak-text"><b>${esc(a.name)}</b><small>${esc(a.titel)} · ${esc(KLASSEN[a.klasse].name)}</small><span><b>${esc(a.f.name)}:</b> ${fText(a, w.faehig)}</span><span class="gabe">Gabe: ${esc(a.gabeText)}</span></span></button>`; }).join('')}</div>
        <div class="haerte-zeile"><span>Härte</span><div class="segment" id="haerte">${[0, 1, 2, 3, 4, 5].map(h => `<button data-v="${h}" class="${h === haerte ? 'an' : ''}" ${h > m.haerte ? 'disabled title="Gewinne einen Feldzug auf der Härte davor"' : ''}>${h}</button>`).join('')}</div><small>${haerte ? `Gegner ${haerte * 12} % stärker` : 'Gewinne einen Feldzug, um die nächste Härte freizuschalten'}</small></div>
      </div>
      <div class="knopf-reihe"><button class="knopf zweit" data-schliessen>Zurück</button><button class="knopf haupt" id="feldzug-los">Feldzug beginnen</button></div>`;
    d.querySelectorAll('canvas[data-p]').forEach(c => portraet(c, defVon(c.dataset.p), 1));
    d.querySelectorAll('[data-schliessen]').forEach(x => x.onclick = () => d.close());
    d.querySelectorAll('[data-b]').forEach(x => x.onclick = () => { bande = x.dataset.b; held = ANFUEHRER_VON[bande][0]; bauen(); });
    d.querySelectorAll('[data-h]').forEach(x => x.onclick = () => { held = x.dataset.h; bauen(); });
    d.querySelectorAll('#haerte [data-v]').forEach(x => x.onclick = () => { haerte = +x.dataset.v; bauen(); });
    $('feldzug-los').onclick = () => {
      m.letzteBande = bande; m.letzteHaerte = haerte;
      stand.lauf = L.neuerLauf(m, bande, held, haerte);
      d.close(); sichern(true); zeige('karte');
    };
  };
  bauen();
  d.showModal();
}

// ---------- Feldzugkarte ----------
function standLeiste(z) {
  const naechste = L.naechsteXp(z), vor = STUFE_XP[z.stufe];
  const xp = naechste ? (z.xp - vor) / (naechste - vor) : 1;
  return `<div class="chip bande-chip" style="--bande:${BANDEN[z.bande].farbe}"><canvas data-p="${z.held}"></canvas><b>${esc(ANFUEHRER[z.held].name)}</b><small>${esc(BANDEN[z.bande].name)}${z.haerte ? ` · Härte ${z.haerte}` : ''}</small></div>
    <div class="chip leben-chip" title="Leben"><span class="herzen">${Array.from({ length: L.maxLeben(z) }, (_, i) => `<svg class="${i < z.leben ? 'voll' : ''}"><use href="#i-herz"/></svg>`).join('')}</span><small>Leben</small></div>
    <div class="chip" title="Gold"><svg class="gold"><use href="#i-muenze"/></svg><b>${z.gold}</b><small>${L.zinsen(z) ? `+${L.zinsen(z)} Zinsen` : 'Gold'}</small></div>
    <div class="chip" title="Stufe: wie viele Kämpfer aufs Feld passen"><svg><use href="#i-stufe"/></svg><b>Stufe ${z.stufe}</b><small>${naechste ? `${z.xp}/${naechste} Erfahrung` : 'höchste Stufe'}</small><i class="fuell"><i style="width:${(xp * 100).toFixed(0)}%"></i></i></div>
    <div class="chip" title="Akt"><svg><use href="#i-boss"/></svg><b>Akt ${z.akt}</b><small>${z.siege} Siege · ${z.niederlagen} verloren</small></div>`;
}
function leisteMalen(id, z) { const el = $(id), html = standLeiste(z); if (el._html !== html) { el.innerHTML = html; el._html = html; el.querySelectorAll('canvas[data-p]').forEach(c => portraet(c, defVon(c.dataset.p), 1)); } }
function karteZeigen() {
  const z = lauf();
  if (!z) return;
  leisteMalen('stand-karte', z);
  $('akt-titel').textContent = `Akt ${z.akt} · ${AKT_NAME[z.akt]}`;
  $('akt-text').textContent = z.pos ? 'Wähle den nächsten Schritt.' : 'Wähle, wo der Feldzug beginnt. Am Ende des Akts wartet ein Boss.';
  const kn = z.karte.knoten, offen = new Set(L.erreichbar(z).map(k => k.id)), B = 720, H = 360;
  const pos = k => [60 + k.schritt * ((B - 120) / (L.SCHRITTE - 1)), k.art === 'boss' ? H / 2 : 60 + k.bahn * ((H - 120) / 2)];
  let linien = '';
  for (const a of kn) for (const b of kn) if (b.schritt === a.schritt + 1 && (b.art === 'boss' || Math.abs(a.bahn - b.bahn) <= 1)) {
    const [x1, y1] = pos(a), [x2, y2] = pos(b), aktiv = (a.id === z.pos && offen.has(b.id)) || (!z.pos && false);
    linien += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${aktiv ? 'aktiv' : a.fertig && b.fertig ? 'gegangen' : ''}"/>`;
  }
  const knoten = kn.map(k => {
    const [x, y] = pos(k), [titel, icon] = ART[k.art], klasse = [k.art, k.fertig ? 'fertig' : '', offen.has(k.id) && z.phase === 'karte' ? 'offen' : '', k.id === z.pos ? 'hier' : ''].join(' ');
    return `<g class="knoten ${klasse}" data-k="${k.id}" transform="translate(${x} ${y})" tabindex="${offen.has(k.id) ? 0 : -1}"><title>${titel}</title><circle r="${k.art === 'boss' ? 30 : 22}"/><use href="#i-${icon}" x="${k.art === 'boss' ? -15 : -11}" y="${k.art === 'boss' ? -15 : -11}" width="${k.art === 'boss' ? 30 : 22}" height="${k.art === 'boss' ? 30 : 22}"/></g>`;
  }).join('');
  $('feldzug-karte').innerHTML = `<svg viewBox="0 0 ${B} ${H}" class="karte-svg">${linien}${knoten}</svg>`;
  $('feldzug-karte').querySelectorAll('.knoten.offen').forEach(g => {
    const los = () => knotenBetreten(g.dataset.k);
    g.addEventListener('click', los); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); los(); } });
  });
  $('feldzug-legende').innerHTML = Object.entries(ART).map(([, [t, i]]) => `<span><svg><use href="#i-${i}"/></svg>${t}</span>`).join('');
}
function knotenBetreten(id) {
  const z = lauf(), r = L.knotenWaehlen(z, id);
  if (!r.ok) { toast(r.grund || 'Dorthin geht es nicht.'); return; }
  sichern();
  if (z.phase === 'laden') zeige('spiel');
  else wahlZeigen();
}
$('k-menue-karte').onclick = () => $('d-pause').showModal();

// Schatz, Rast, Ereignis, Relikt nach Elite und Boss
function wahlZeigen() {
  const z = lauf(), w = z?.wahl, d = $('d-wahl');
  if (!w) return;
  let html = '';
  if (w.art === 'relikt') html = `<h2>${w.danach ? 'Der Boss ist gefallen' : w.nachKampf ? 'Beute' : 'Ein Schatz'}</h2><p class="dialog-text">Wähle ein Relikt. Ziehe es später auf einen Kämpfer.</p>
    <div class="wahl-karten">${w.angebot.map((r, k) => `<button class="wahl-karte" data-k="${k}"><svg><use href="#i-relikt"/></svg><b>${esc(RELIKTE[r].name)}</b><small>${esc(RELIKTE[r].text)}</small></button>`).join('')}</div>`;
  else if (w.art === 'rast') html = `<h2>Rast am Feuer</h2><p class="dialog-text">Die Bande ruht sich aus. Was soll es sein?</p>
    <div class="wahl-karten"><button class="wahl-karte" data-k="0" ${z.leben >= L.maxLeben(z) ? 'disabled' : ''}><svg><use href="#i-herz"/></svg><b>Wunden versorgen</b><small>${z.leben >= L.maxLeben(z) ? 'Alle Leben sind voll' : '+1 Leben'}</small></button><button class="wahl-karte" data-k="1"><svg><use href="#i-muenze"/></svg><b>Vorräte verkaufen</b><small>+6 Gold</small></button></div>`;
  else if (w.art === 'ereignis') { const e = L.EREIGNISSE.find(x => x.id === w.id); html = `<h2>${esc(e.titel)}</h2><p class="dialog-text">${esc(e.text)}</p><div class="wahl-karten">${e.wahl.map((o, k) => `<button class="wahl-karte" data-k="${k}" ${o.kosten && z.gold < o.kosten ? 'disabled' : ''}><svg><use href="#i-ereignis"/></svg><b>${esc(o.text)}</b><small>${o.kosten ? `${o.kosten} Gold` : 'kostenlos'}</small></button>`).join('')}</div>`; }
  d.innerHTML = html;
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const r = L.waehlen(z, +b.dataset.k);
    if (!r.ok) { toast(r.grund || ''); return; }
    d.close();
    if (r.text) toast(r.text);
    if (r.sold) toast(`Sold und Zinsen: +${r.sold} Gold`);
    if (r.akt) toast(`Akt ${r.akt}: ${AKT_NAME[r.akt]}. ${ANFUEHRER[z.held].name} wird stärker.`);
    erfolgeMelden(L.erfolgePruefen(stand.meta, z));
    sichern(true);
    if (z.phase === 'ende') endeZeigen(); else karteZeigen();
  });
  d.oncancel = e => e.preventDefault();
  d.showModal();
}

// ---------- Aufstellung: Laden, Bank, Feld ----------
function spielAktualisieren() {
  const z = lauf();
  if (!z) return;
  leisteMalen('stand-spiel', z);
  boniMalen(z.feld, 'a');
  ladenMalen(z);
  relikteMalen(z);
  infoMalen();
  const g = z.gegner;
  if (g) { const [t] = ART[g.art]; $('gegner-info').innerHTML = `<b>${t}</b><span>${esc(BANDEN[g.bande].name)} · ${g.einheiten.length} Kämpfer${g.staerke > 1.01 ? ` · Stärke ${Math.round(g.staerke * 100)} %` : ''}</span>`; }
  $('laden-leiste').hidden = !!kampf; $('relikte').hidden = !!kampf; $('kampf-leiste').hidden = !kampf;
  $('k-kampf').disabled = !!kampf;
}
function boniMalen(einheiten, team) {
  const b = boniVon(einheiten), zeilen = [];
  for (const k of [...BANDEN_REIHE, ...Object.keys(KLASSEN)]) {
    const n = b.anzahl[k] || 0;
    if (!n) continue;
    const st = b.stufe[k], def = BONI[k], naechste = def.stufen[st];
    zeilen.push({ k, n, st, html: `<div class="bonus ${st ? 'an' : ''}" style="--bande:${BANDEN[k]?.farbe || '#B9B2A4'}">
      <span class="bonus-zahl">${n}</span><span class="bonus-text"><b>${esc(BANDEN[k]?.name || KLASSEN[k].name)}</b><small>${def.stufen.map((v, i) => `<i class="${i < st ? 'an' : ''}">${v}</i>`).join('')}</small>
      <small class="bonus-was">${esc(st ? def.text[st - 1] : `Ab ${naechste}: ${def.text[0]}`)}</small></span></div>` });
  }
  zeilen.sort((a, c) => c.st - a.st || c.n - a.n);
  const html = `<h4>Boni</h4>${zeilen.length ? zeilen.map(x => x.html).join('') : '<p class="leise-text">Stelle Kämpfer aufs Feld. Verschiedene Kämpfer derselben Bande oder Klasse geben Boni.</p>'}`;
  const el = $('boni'); if (el._html !== html) { el.innerHTML = html; el._html = html; }
  void team;
}
function ladenMalen(z) {
  const meine = new Map();
  for (const e of [...z.feld, ...z.bank.filter(Boolean)]) if (e.stern === 1) meine.set(e.id, (meine.get(e.id) || 0) + 1);
  const html = z.laden.map((id, i) => {
    if (!id) return `<div class="laden-karte leer"></div>`;
    const d = KAEMPFER[id], kann = z.gold >= d.kosten, paar = meine.has(id);
    return `<button class="laden-karte stufe-${d.kosten} ${kann ? '' : 'teuer'} ${paar ? 'paar' : ''}" data-i="${i}" style="--bande:${BANDEN[d.bande].farbe}" title="${esc(d.name)}: ${esc(d.f.name)}">
      <canvas data-p="${id}"></canvas><span class="lk-name">${esc(d.name)}</span><span class="lk-zeile"><span>${esc(BANDEN[d.bande].name)} · ${esc(KLASSEN[d.klasse].name)}</span><b class="kost-gold">${d.kosten}</b></span>${paar ? '<span class="lk-paar">★ verschmilzt</span>' : ''}</button>`;
  }).join('');
  const el = $('laden');
  if (el._html !== html) {
    el.innerHTML = html; el._html = html;
    el.querySelectorAll('canvas[data-p]').forEach(c => portraet(c, defVon(c.dataset.p), 1));
    el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => kaufen(+b.dataset.i));
  }
  $('k-wuerfeln').querySelector('b').textContent = L.KOSTEN_WUERFELN(z);
  $('k-wuerfeln').disabled = z.gold < L.KOSTEN_WUERFELN(z);
  $('k-stufe').disabled = z.gold < L.KOSTEN_XP || z.stufe >= L.MAX_STUFE;
  $('k-sperren').classList.toggle('an', z.gesperrt);
}
function relikteMalen(z) {
  const html = z.items.length ? `<span class="rel-titel">Relikte</span>${z.items.map((r, k) => `<button class="relikt" data-k="${k}" title="${esc(RELIKTE[r].name)}: ${esc(RELIKTE[r].text)}. Auf einen Kämpfer ziehen."><svg><use href="#i-relikt"/></svg>${esc(RELIKTE[r].name)}</button>`).join('')}` : '';
  const el = $('relikte');
  if (el._html !== html) { el.innerHTML = html; el._html = html; el.querySelectorAll('[data-k]').forEach(b => b.onpointerdown = e => reliktStart(e, +b.dataset.k)); }
}
function infoMalen() {
  const el = $('info'), e = (auswahl && L.einheitVon(lauf(), auswahl)) || hoverE;
  if (!e) { el.hidden = true; el._html = ''; return; }
  const live = e.u, d = live ? live.def : defVon(e.id), stern = live ? live.stern : e.stern, w = werte({ id: d.id, stern, items: live ? live.items : e.items });
  const eigen = !live && lauf() && L.einheitVon(lauf(), e.uid) === e;
  const hp = live ? `${Math.max(0, Math.round(live.hp))}/${live.max}` : w.leben;
  const html = `<div class="info-kopf" style="--bande:${BANDEN[d.bande].farbe}"><canvas data-p="${d.id}" data-s="${stern}"></canvas><div><b>${esc(d.name)}</b><span class="sterne s${stern}">${sterne(stern)}</span><small>${esc(BANDEN[d.bande].name)} · ${esc(KLASSEN[d.klasse].name)}${d.anfuehrer ? ' · Anführer' : ` · ${d.kosten} Gold`}</small></div></div>
    <div class="werte-gitter"><span>Leben</span><b>${hp}</b><span>Angriff</span><b>${live ? live.angriff : w.angriff}</b><span>Tempo</span><b>${(live ? live.tempo : w.tempo).toFixed(2)}/s</b><span>Reichweite</span><b>${live ? live.reich : w.reichweite}</b><span>Rüstung</span><b>${Math.round(live ? live.ruestung : w.ruestung)}</b><span>Mana</span><b>${live ? Math.round(live.mana) + '/' : ''}${w.mana}</b></div>
    <p class="faehigkeit"><b>${esc(d.f.name)}</b> ${fText(d, w.faehig)}</p>
    ${d.anfuehrer ? `<p class="gabe">Gabe: ${esc(d.gabeText)}</p>` : ''}
    ${(live ? live.items : e.items).length ? `<div class="info-relikte">${(live ? live.items : e.items).map(r => `<span><svg><use href="#i-relikt"/></svg>${esc(RELIKTE[r].name)}: ${esc(RELIKTE[r].text)}</span>`).join('')}</div>` : ''}
    ${eigen && !e.anfuehrer && !kampf ? `<button class="knopf zweit breit" id="k-verkaufen">Verkaufen <b class="kost-gold">+${L.wert(e)}</b></button>` : ''}`;
  if (el._html !== html) {
    el.innerHTML = html; el._html = html;
    el.querySelectorAll('canvas[data-p]').forEach(c => portraet(c, defVon(c.dataset.p), +c.dataset.s));
    if ($('k-verkaufen')) $('k-verkaufen').onclick = () => verkaufen(e);
  }
  el.hidden = false;
}

function kaufen(i) {
  const z = lauf(), r = L.kaufen(z, i);
  if (!r.ok) { toast(r.grund); return; }
  for (const v of r.verschmolzen || []) { const e = L.einheitVon(z, v.uid); toast(`${defVon(e.id).name} ist jetzt ${sterne(v.stern)}`, 'gut'); }
  L.buchEintragen(stand.meta, z);
  erfolgeMelden(L.erfolgePruefen(stand.meta, z));
  sichern(); spielAktualisieren();
}
async function verkaufen(e) {
  const z = lauf();
  if (!e || e.anfuehrer || kampf) return;
  if (einst.verkaufenFragen && e.stern >= 2 && !await fragen(`${defVon(e.id).name} ${sterne(e.stern)} für ${L.wert(e)} Gold verkaufen?`, 'Verkaufen', true)) return;
  const r = L.verkaufen(z, e.uid);
  if (!r.ok) { toast(r.grund); return; }
  if (auswahl === e.uid) auswahl = null;
  hoverE = null; sichern(); spielAktualisieren();
}
$('k-wuerfeln').onclick = () => { const r = L.wuerfeln(lauf()); if (!r.ok) toast(r.grund); sichern(); spielAktualisieren(); };
$('k-stufe').onclick = () => { const z = lauf(), s = z.stufe, r = L.xpKaufen(z); if (!r.ok) toast(r.grund); else if (z.stufe > s) toast(`Stufe ${z.stufe}: ${L.plaetze(z)} Plätze auf dem Feld`, 'gut'); sichern(); spielAktualisieren(); };
$('k-sperren').onclick = () => { const z = lauf(); z.gesperrt = !z.gesperrt; toast(z.gesperrt ? 'Die Angebote bleiben für die nächste Runde.' : 'Die Angebote werden nach dem Kampf neu gewürfelt.'); spielAktualisieren(); };
$('k-kampf').onclick = () => kampfBeginnen();
$('k-menue').onclick = () => $('d-pause').showModal();

// ---------- Ziehen und Tippen auf dem Feld ----------
const canvas = $('welt');
function einheitUnter(x, y) {
  const z = lauf();
  if (!z) return null;
  const k = buehne.figurUnter(x, y);
  if (k) {
    if (k.startsWith('k')) { const u = kampf?.einheiten[+k.slice(1)]; return u && !u.tot ? { u } : null; }
    if (k.startsWith('e')) return z.feld.find(e => e.uid === +k.slice(1)) || null;
    if (k.startsWith('b:')) return z.bank[+k.split(':')[1]] || null;
    if (k.startsWith('g')) return z.gegner?.einheiten[+k.slice(1).split(':')[0]] || null;
  }
  const bi = buehne.bankUnter(x, y);
  if (bi != null && z.bank[bi]) return z.bank[bi];
  const h = buehne.hexUnter(x, y);
  if (!h || kampf) return null;
  return z.feld.find(e => e.c === h.c && e.r === h.r) || z.gegner?.einheiten.find(e => e.c === h.c && e.r === h.r) || null;
}
function zielUnter(x, y) {
  const bi = buehne.bankUnter(x, y);
  if (bi != null) return { bank: bi };
  const h = buehne.hexUnter(x, y);
  return h ? { c: h.c, r: h.r } : null;
}
canvas.addEventListener('pointerdown', e => {
  if (schirm !== 'spiel') return;
  const z = lauf(), x = e.clientX, y = e.clientY, ziel = einheitUnter(x, y);
  if (!kampf && ziel && !ziel.u && L.einheitVon(z, ziel.uid) === ziel) { zug = { e: ziel, x0: x, y0: y, x, y, gezogen: false }; canvas.setPointerCapture(e.pointerId); return; }
  // Tippen: ausgewählten Kämpfer dorthin setzen
  if (!kampf && auswahl) { const t = zielUnter(x, y); if (t) { setzen(auswahl, t); auswahl = null; spielAktualisieren(); return; } }
  auswahl = null; hoverE = ziel && !ziel.u ? ziel : ziel; spielAktualisieren();
});
canvas.addEventListener('pointermove', e => {
  if (schirm !== 'spiel') return;
  if (zug) {
    zug.x = e.clientX; zug.y = e.clientY;
    if (!zug.gezogen && Math.hypot(zug.x - zug.x0, zug.y - zug.y0) > 6) zug.gezogen = true;
    return;
  }
  if (e.pointerType === 'mouse') { const n = einheitUnter(e.clientX, e.clientY); if (n !== hoverE && !(n?.u && hoverE?.u === n.u)) { hoverE = n; infoMalen(); } }
});
canvas.addEventListener('pointerup', e => {
  if (!zug) return;
  const z = lauf(), d = zug; zug = null;
  if (!d.gezogen) { auswahl = auswahl === d.e.uid ? null : d.e.uid; spielAktualisieren(); return; }
  const lr = $('laden-leiste').getBoundingClientRect();
  if (e.clientY > lr.top && e.clientX > lr.left && e.clientX < lr.right) { verkaufen(d.e); return; }
  const t = zielUnter(e.clientX, e.clientY);
  if (t) setzen(d.e.uid, t);
  void z;
  spielAktualisieren();
});
canvas.addEventListener('pointercancel', () => { zug = null; });
function setzen(uid, ziel) { const r = L.setzen(lauf(), uid, ziel); if (!r.ok && r.grund) toast(r.grund); else sichern(); }
// Relikte auf Kämpfer ziehen
function reliktStart(e, k) {
  e.preventDefault();
  const geist = document.createElement('div');
  geist.className = 'relikt-geist'; geist.innerHTML = `<svg><use href="#i-relikt"/></svg>${esc(RELIKTE[lauf().items[k]].name)}`;
  document.body.appendChild(geist);
  reliktZug = { k, geist, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
  const bewegen = ev => { reliktZug.x = ev.clientX; reliktZug.y = ev.clientY; geist.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`; };
  bewegen(e);
  const los = ev => {
    removeEventListener('pointermove', bewegen); removeEventListener('pointerup', los);
    geist.remove();
    const ziel = einheitUnter(ev.clientX, ev.clientY), z = lauf();
    if (ziel && !ziel.u && L.einheitVon(z, ziel.uid) === ziel) { const r = L.reliktAnlegen(z, k, ziel.uid); if (!r.ok) toast(r.grund || ''); else toast(`${RELIKTE[ziel.items[ziel.items.length - 1]].name} angelegt.`, 'gut'); sichern(); }
    else if (Math.hypot(ev.clientX - reliktZug.x0, ev.clientY - reliktZug.y0) < 6) toast('Ziehe das Relikt auf einen deiner Kämpfer.');
    reliktZug = null; spielAktualisieren();
  };
  addEventListener('pointermove', bewegen); addEventListener('pointerup', los);
}

// ---------- Kampf ----------
function kampfBeginnen() {
  const z = lauf();
  if (!z?.gegner || kampf || z.phase !== 'laden') return;
  if (!z.feld.length) { toast('Stelle zuerst Kämpfer aufs Feld.'); return; }
  auswahl = null; hoverE = null; zug = null;
  kampf = new Kampf(z.feld, z.gegner.einheiten, z.gegner.seed, { gabeA: ANFUEHRER[z.held]?.gabe, staerkeB: z.gegner.staerke });
  kampfAcc = 0; kampfEndeZeit = null; tempo = einst.tempo || 1;
  $('tempo').querySelectorAll('button').forEach(b => b.classList.toggle('an', +b.dataset.t === tempo));
  spielAktualisieren();
}
$('tempo').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tempo = +b.dataset.t; einst.tempo = tempo; einstSpeichern(); $('tempo').querySelectorAll('button').forEach(x => x.classList.toggle('an', x === b)); };
$('k-ueberspringen').onclick = () => { if (!kampf) return; kampf.bisEnde(); buehne.ereignisse(kampf); };
function kampfFertig() {
  const z = lauf(), k = kampf;
  const b = L.kampfErgebnis(z, k);
  stand.meta.stat.zeit = (stand.meta.stat.zeit || 0) + Math.round(k.zeit);
  L.buchEintragen(stand.meta, z);
  erfolgeMelden(L.erfolgePruefen(stand.meta, z));
  sichern(true);
  const d = $('d-ergebnis');
  const besten = b.schaden.slice(0, 3).map(x => `<div class="mvp"><canvas data-p="${x.id}" data-s="${x.stern}"></canvas><span>${esc(defVon(x.id).name)} <small>${sterne(x.stern)}</small></span><b>${zahl(x.schaden)}</b></div>`).join('');
  d.innerHTML = `<h2 class="${b.sieg ? 'sieg' : 'niederlage'}">${b.sieg ? (b.art === 'boss' ? 'Boss besiegt' : 'Sieg') : 'Niederlage'}</h2>
    <p class="dialog-text">${b.sieg ? (k.zeitAus ? 'Die Zeit war um, aber deine Bande stand besser da.' : 'Das Feld gehört dir.') : `${b.leben} ${b.leben > 1 ? 'Leben' : 'Leben'} verloren.${z.leben ? ` Noch ${z.leben}.` : ''}`}</p>
    <div class="posten">${b.posten.map(([t, n]) => `<div><span>${esc(t)}</span><b class="kost-gold">+${n}</b></div>`).join('')}<div class="summe"><span>Gold jetzt</span><b class="kost-gold">${z.gold}</b></div></div>
    <h4>Am meisten Schaden</h4><div class="mvps">${besten}</div>
    <div class="knopf-reihe"><button class="knopf haupt" id="ergebnis-weiter">Weiter</button></div>`;
  d.querySelectorAll('canvas[data-p]').forEach(c => portraet(c, defVon(c.dataset.p), +c.dataset.s));
  $('ergebnis-weiter').onclick = () => {
    d.close(); kampf = null;
    if (z.phase === 'ende') endeZeigen();
    else if (z.phase === 'wahl') { zeige('karte'); wahlZeigen(); }
    else zeige('karte');
  };
  d.oncancel = e => e.preventDefault();
  d.showModal();
}

// ---------- Ende eines Feldzugs ----------
function endeZeigen() {
  const z = lauf(), m = stand.meta, d = $('d-ende');
  if (!z.abgeschlossen) { L.laufAbschliessen(m, z); z.abgeschlossen = true; erfolgeMelden(L.erfolgePruefen(m, z)); sichern(true); }
  const sieg = z.ende === 'gewonnen';
  d.innerHTML = `<h2 class="${sieg ? 'sieg' : 'niederlage'}">${sieg ? 'Feldzug gewonnen' : 'Der Feldzug ist vorbei'}</h2>
    <p class="dialog-text">${sieg ? `${esc(BANDEN[z.bande].name)} unter ${esc(ANFUEHRER[z.held].name)} hat alle drei Akte geschafft${z.haerte ? ` auf Härte ${z.haerte}` : ''}.${m.haerte > z.haerte ? ` Härte ${m.haerte} ist jetzt frei.` : ''}` : `Deine Bande ist in Akt ${z.akt} gefallen.`}</p>
    <dl class="werte"><div><dt>Akt</dt><dd>${sieg ? 3 : z.akt}</dd></div><div><dt>Siege</dt><dd>${z.siege}</dd></div><div><dt>Niederlagen</dt><dd>${z.niederlagen}</dd></div><div><dt>Gold verdient</dt><dd>${z.stat.gold}</dd></div></dl>
    <div class="ende-bande">${z.feld.map(e => `<div><canvas data-p="${e.id}" data-s="${e.stern}"></canvas><small>${sterne(e.stern)}</small></div>`).join('')}</div>
    <div class="knopf-reihe"><button class="knopf haupt" id="ende-ok">Zum Menü</button></div>`;
  d.querySelectorAll('canvas[data-p]').forEach(c => portraet(c, defVon(c.dataset.p), +c.dataset.s));
  $('ende-ok').onclick = () => { d.close(); stand.lauf = null; sichern(true); zeige('menue'); menueZeigen(); };
  d.oncancel = e => e.preventDefault();
  d.showModal();
}

// ---------- Kämpferbuch ----------
function buchZeigen() {
  const m = stand.meta, d = $('d-buch'), alle = [...Object.values(KAEMPFER), ...Object.values(ANFUEHRER)];
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Kämpferbuch</h2>
    <p class="dialog-text">${Object.keys(m.buch).length} von ${Object.keys(KAEMPFER).length} Kämpfern angeworben. Anführer stehen von Anfang an drin.</p>
    ${BANDEN_REIHE.map(b => `<h4 class="buch-bande" style="--bande:${BANDEN[b].farbe}">${esc(BANDEN[b].name)}<small>${esc(BANDEN[b].kurz)}</small></h4><div class="buch-gitter">${alle.filter(x => x.bande === b).map(x => { const s = x.anfuehrer ? 1 : m.buch[x.id] || 0, w = werte({ id: x.id, stern: 1 }); return `<div class="buch-eintrag ${s || x.anfuehrer ? '' : 'unbekannt'}" title="${esc(x.f.name)}: ${esc(x.f.text.replace('{w}', w.faehig))}"><canvas data-p="${x.id}"></canvas><b>${s || x.anfuehrer ? esc(x.name) : '???'}</b><small>${esc(KLASSEN[x.klasse].name)} · ${x.anfuehrer ? 'Anführer' : x.kosten + ' Gold'}</small>${s && !x.anfuehrer ? `<span class="sterne s${s}">${sterne(s)}</span>` : ''}</div>`; }).join('')}</div>`).join('')}`;
  d.querySelectorAll('canvas[data-p]').forEach(c => portraet(c, defVon(c.dataset.p), 1));
  d.querySelector('[data-schliessen]').onclick = () => d.close();
  d.showModal();
}

// ---------- Dialoge, Erfolge, Einstellungen ----------
function fragen(text, ja = 'Ja', gefahr = false) {
  return new Promise(res => {
    const d = $('d-frage'); let antwort = false;
    $('frage-text').textContent = text; $('frage-ja').textContent = ja; $('frage-ja').className = 'knopf ' + (gefahr ? 'gefahr-voll' : 'haupt');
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
  if (a === 'menue') { d.close(); if (kampf) { kampf = null; } await speicher.sichern(stand, true); zeige('menue'); menueZeigen(); }
};
function toast(text, art = 'info') {
  if (!text) return;
  const t = document.createElement('div');
  t.className = 'toast ' + art; t.textContent = text;
  const ziel = schirm === 'spiel' ? $('toasts') : document.body;
  ziel.appendChild(t);
  setTimeout(() => t.classList.add('weg'), 2600);
  setTimeout(() => t.remove(), 3100);
}
function erfolgeMelden(neu) { for (const e of neu || []) toast(`Erfolg: ${e.name}`, 'gut'); }
function erfolgeZeigen() {
  const m = stand.meta, d = $('d-erfolge'), hat = new Set(m.erfolge);
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Erfolge</h2><p class="dialog-text">${hat.size} von ${ERFOLGE.length}</p>
    <div class="erfolge">${ERFOLGE.map(e => `<div class="erfolg ${hat.has(e.id) ? 'an' : ''}"><svg><use href="#i-pokal"/></svg><div><b>${esc(e.name)}</b><small>${esc(e.text)}</small></div></div>`).join('')}</div>`;
  d.querySelector('[data-schliessen]').onclick = () => d.close();
  d.showModal();
}
function einstellungenZeigen() {
  const d = $('d-einstellungen');
  const seg = (id, opts) => `<div class="segment" data-e="${id}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(einst[id]) === String(v) ? 'an' : ''}">${t}</button>`).join('')}</div>`;
  const zeile = (t, u, ctl) => `<div class="einst-zeile"><div><b>${t}</b><small>${u}</small></div>${ctl}</div>`;
  const imLauf = stand?.lauf && !stand.lauf.ende;
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Einstellungen</h2>
    <div class="einst-gruppe"><h4>Anzeige</h4>
      ${zeile('Oberfläche', 'Größe von Leisten und Karten', seg('groesse', [['klein', 'Klein'], ['normal', 'Normal'], ['gross', 'Groß']]))}
      ${zeile('Schadenszahlen', 'Zahlen über den Kämpfern', seg('zahlen', [[true, 'An'], [false, 'Aus']]))}
      ${zeile('Kampftempo', 'Wie schnell Kämpfe am Anfang laufen', seg('tempo', [[1, '1×'], [2, '2×'], [4, '4×']]))}</div>
    <div class="einst-gruppe"><h4>Steuerung</h4>${zeile('Vor dem Verkaufen fragen', 'Bei Kämpfern ab ★2', seg('verkaufenFragen', [[true, 'Ja'], [false, 'Nein']]))}</div>
    <div class="einst-gruppe"><h4>Spiel</h4><div class="einst-knoepfe"><button class="knopf zweit" id="e-anleitung">So geht's</button><button class="knopf zweit" id="e-neues">Neu in ${esc(VERSION)}</button>${imLauf ? '<button class="knopf zweit gefahr" id="e-aufgeben">Feldzug aufgeben</button>' : ''}</div></div>
    <div class="einst-gruppe"><h4>Konto</h4>
      <div class="einst-zeile"><div><b>${ich ? esc(ich.name) : 'Nicht angemeldet'}</b><small>${ich?.gast ? 'Nur in diesem Browser gespeichert' : ich ? 'Spielstand in der Cloud, auf allen Geräten' : ''}</small></div>
      <div class="einst-knoepfe"><button class="knopf zweit" id="e-sichern">Jetzt speichern</button><button class="knopf zweit" id="e-export">Als Datei sichern</button><button class="knopf zweit" id="e-import">Datei laden</button></div></div>
      <input type="file" id="e-datei" accept="application/json,.json" hidden></div>`;
  d.querySelector('[data-schliessen]').onclick = () => d.close();
  d.querySelectorAll('.segment').forEach(sg => sg.onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    const id = sg.dataset.e, v = b.dataset.v;
    einst[id] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
    sg.querySelectorAll('button').forEach(x => x.classList.toggle('an', x === b));
    einstSpeichern();
  });
  $('e-anleitung').onclick = () => $('d-anleitung').showModal();
  $('e-neues').onclick = () => neuesZeigen();
  if ($('e-aufgeben')) $('e-aufgeben').onclick = async () => {
    if (!await fragen('Diesen Feldzug wirklich aufgeben?', 'Aufgeben', true)) return;
    const z = lauf(); z.ende = 'verloren'; z.phase = 'ende'; kampf = null;
    d.close(); $('d-pause').close(); endeZeigen();
  };
  $('e-sichern').onclick = async () => { if (!stand) return; await speicher.sichern(stand, true); $('e-sichern').textContent = 'Gespeichert'; };
  $('e-export').onclick = () => {
    if (!stand) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(stand)], { type: 'application/json' })); a.download = `wisp-spielstand-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('e-import').onclick = () => $('e-datei').click();
  $('e-datei').onchange = async e => {
    const f = e.target.files[0]; if (!f || !stand) return;
    try {
      const neu = anheben(JSON.parse(await f.text())); if (!neu?.meta) throw new Error();
      if (!await fragen('Diesen Spielstand laden? Der jetzige wird dabei ersetzt.', 'Laden')) return;
      stand = neu; await speicher.sichern(stand, true); d.close(); zeige('menue'); menueZeigen();
    } catch { toast('Die Datei ist kein Spielstand.'); }
  };
  d.showModal();
}
const NEUES = [
  ['Ein neues Spiel', 'Will-o\'-the-Wisp ist jetzt ein Autobattler mit Kriegsbanden. Alle Spielstände beginnen von vorn.'],
  ['Vier Banden', 'Eisenbund, Aschenschwur, Moorwacht und Salzkrone mit je neun Kämpfern und zwei Anführern. Verschiedene Kämpfer einer Bande oder Klasse geben Boni.'],
  ['Aufstellen und Verschmelzen', 'Kämpfer im Laden anwerben, auf dem Hex-Raster aufstellen, zwei gleiche werden ein stärkerer (★1 → ★2 → ★3).'],
  ['Feldzüge', 'Drei Akte mit Wegen: Kämpfe, Elitegegner, Schätze, Rast und Ereignisse, am Ende jedes Akts ein Boss. Danach höhere Härte.'],
  ['Kämpferbuch und Erfolge', 'Jeder angeworbene Kämpfer landet im Buch.'],
];
function neuesZeigen() {
  const d = $('d-neues');
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button><h2>Neu in ${esc(VERSION)}</h2><ul class="neues-liste">${NEUES.map(([t, x]) => `<li><b>${esc(t)}</b><span>${esc(x)}</span></li>`).join('')}</ul><div class="knopf-reihe"><button class="knopf haupt" data-schliessen>Schön</button></div>`;
  d.querySelectorAll('[data-schliessen]').forEach(b => b.onclick = () => d.close());
  d.showModal();
  try { localStorage.setItem('wisp.gesehen', VERSION); } catch { /* egal */ }
}

// ---------- Tasten, Esc und Maus-Zurück ----------
function zurueck() {
  const offen = offeneDialoge();
  if (offen.length) { const d = offen[offen.length - 1]; if (!['d-ende', 'd-ergebnis', 'd-wahl'].includes(d.id)) d.close(); return; }
  if (schirm === 'spiel' && (auswahl || hoverE)) { auswahl = null; hoverE = null; spielAktualisieren(); return; }
  if (schirm === 'spiel' || schirm === 'karte') $('d-pause').showModal();
}
let letztesZurueck = 0;
function mausZurueck(e) { if (e.button !== 3) return; e.preventDefault(); if (e.type !== 'mouseup') return; letztesZurueck = performance.now(); zurueck(); }
addEventListener('mousedown', mausZurueck); addEventListener('mouseup', mausZurueck);
try { history.pushState({ wisp: 1 }, ''); addEventListener('popstate', () => { history.pushState({ wisp: 1 }, ''); if (performance.now() - letztesZurueck > 400) zurueck(); }); } catch { /* egal */ }
let mausPos = { x: 0, y: 0 };
addEventListener('pointermove', e => { mausPos = { x: e.clientX, y: e.clientY }; });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); zurueck(); return; }
  if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || dialogOffen()) return;
  if (schirm !== 'spiel' || kampf) return;
  const k = e.key.toLowerCase();
  if (e.key === ' ') { e.preventDefault(); kampfBeginnen(); }
  else if (k === 'd') $('k-wuerfeln').click();
  else if (k === 'f') $('k-stufe').click();
  else if (k === 'e') { const u = einheitUnter(mausPos.x, mausPos.y); if (u && !u.u && L.einheitVon(lauf(), u.uid) === u) verkaufen(u); }
});

// ---------- Hauptschleife ----------
let alt = performance.now(), hudZeit = 0;
function schleife(ms) {
  const jetzt = ms / 1000, dt = Math.min(0.1, (ms - alt) / 1000);
  alt = ms;
  let sicht;
  if (schirm === 'spiel' && lauf()) {
    if (kampf) {
      kampfAcc += dt * tempo;
      let n = 0;
      while (kampfAcc >= 0.05 && !kampf.ende && n++ < 20) { kampf.schritt(); kampfAcc -= 0.05; }
      if (!einst.zahlen) kampf.ereignisse = kampf.ereignisse.filter(x => x.art !== 'treffer' && x.art !== 'heilung');
      buehne.ereignisse(kampf);
      if (kampf.ende) { if (kampfEndeZeit == null) kampfEndeZeit = jetzt; else if (jetzt - kampfEndeZeit > 1.1 && !$('d-ergebnis').open) kampfFertig(); }
      $('kampf-zeit').textContent = `${Math.floor(kampf.zeit)} s${kampf.zeit > 30 ? ' · Erschöpfung: mehr Schaden' : ''}`;
      if (jetzt - hudZeit > 0.2) { hudZeit = jetzt; boniMalen(kampf.einheiten.filter(u => u.team === 'a'), 'a'); if (hoverE?.u) infoMalen(); }
    }
    sicht = { z: lauf(), kampf, tempo, alpha: kampf ? kampfAcc / 0.05 : 0, drag: zug?.gezogen ? { e: zug.e, x: zug.x, y: zug.y } : null, auswahl, hover: zug?.gezogen ? zielUnter(zug.x, zug.y) : auswahl ? zielUnter(mausPos.x, mausPos.y) : null };
  } else if (schirm === 'karte' && lauf()) {
    sicht = { z: { ...lauf(), gegner: null }, kampf: null };
  } else {
    if (!demo || (demo.ende && (demoPause += dt) > 2.5)) { demo = demoKampf(); demoPause = 0; }
    let n = 0; kampfAcc += dt;
    while (kampfAcc >= 0.05 && !demo.ende && n++ < 10) { demo.schritt(); kampfAcc -= 0.05; }
    demo.ereignisse = demo.ereignisse.filter(x => x.art !== 'treffer' || x.krit);
    buehne.ereignisse(demo);
    sicht = { z: null, kampf: demo, tempo: 1, alpha: kampfAcc / 0.05 };
  }
  buehne.zeichnen(jetzt, sicht);
  requestAnimationFrame(schleife);
}
setInterval(() => { if (stand && speicher && !kampf) speicher.sichern(stand); }, 10000);
const sofort = () => { if (stand && speicher) speicher.sichern(stand, true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) sofort(); });
addEventListener('pagehide', sofort);

// ---------- Start ----------
async function starten() {
  einstAnwenden(); anmeldenBauen();
  zeige('start'); $('s-start').hidden = true;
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
window.wisp = { get stand() { return stand; }, get kampf() { return kampf; }, buehne, version: VERSION, L, kampfBeginnen, aktualisieren: () => spielAktualisieren() };
void FARBEN;
starten();
