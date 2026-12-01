// Oberfläche: Anmelden, Menü, Spiel mit HUD, Ahnenhain. Die Regeln stehen in logik.js.
import { VERSION } from './config.js?v=0.2.2';
import * as server from './server.js?v=0.2.2';
import { Zeichner } from './zeichnen.js?v=0.2.2';
import {
  neuerLauf, schritt, info, anwenden, GEBAEUDE, BAU_REIHE, AUFGABEN, RES, RES_NAME, ESSEN, ertragVon, nachbarBonus,
  lichtenPruefen, bauenPruefen, ausbauPruefen, kostenNeu, kostenLichten, arbeitsplaetze, wohnplaetze, gelaendeName,
  neubeginnMoeglich, erbeVon, NEUBEGINN_AB, MAX_STUFE,
} from './logik.js?v=0.2.2';
import { AHNEN, kostenVon, kaufen, neueMeta } from './meta.js?v=0.2.2';
import { laden, Speicher } from './speicher.js?v=0.2.2';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zahl = n => n >= 10000 ? Math.floor(n / 1000).toLocaleString('de-DE') + 'k' : Math.floor(n).toLocaleString('de-DE');
const rate = n => (n >= 0 ? '+' : '−') + Math.abs(n).toLocaleString('de-DE', { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 }) + '/s';
const prozent = n => Math.round(n * 100) + ' %';
const istTouch = () => matchMedia('(pointer: coarse)').matches;
const ICON = { holz: 'holz', acker: 'nahrung', huette: 'haus', stein: 'stein', steg: 'fisch', laterne: 'laterne', lager: 'lager', schrein: 'schrein', feuer: 'feuer' };
const kostenText = k => Object.entries(k).map(([r, v]) => `${zahl(v)} ${RES_NAME[r]}`).join(' · ');
const RES_ICON = { holz: 'holz', stein: 'stein', nahrung: 'nahrung', licht: 'licht' };
// Kosten als kleine Symbole mit Zahl; fehlt etwas, wird die Zahl rot
const kostenHtml = (k, vorrat) => Object.entries(k).map(([r, v]) =>
  `<span class="kost${vorrat && vorrat[r] < v ? ' fehlt' : ''}" title="${zahl(v)} ${RES_NAME[r]}"><svg class="res-${r}"><use href="#i-${RES_ICON[r]}"/></svg>${zahl(v)}</span>`).join('');

const zeichner = new Zeichner($('welt'));
let ich = null, stand = null, speicher = null, demo = null;
let schirm = null;
let modus = null;            // { art: 'lichten' } oder { art: 'bauen', typ }
let hover = -1, markiert = -1, auswahl = -1, zeiger = null, vorschau = null;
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
    modus = null; hover = -1; markiert = -1; auswahl = -1; menueOffen = false;
    bauleisteBauen();
  } else if (demo) {
    zeichner.setzen(demo);
    demoKamera();
  }
}

function demoKamera() {
  const schmal = innerWidth < 760;
  zeichner.einpassen(schmal ? { oben: 20, unten: innerHeight * 0.55, seite: 0 } : { oben: 60, unten: 60, seite: 40 });
  if (!schmal) zeichner.cam.x -= (innerWidth * 0.2) / zeichner.cam.zoom;
}

// Hintergrundinsel für Start und Menü: ein kleines Dorf, das schon läuft
function demoInsel() {
  const z = neuerLauf({ ...neueMeta(), tutorial: true, upg: { leute: 3 } }, 20261201);
  z.felder.forEach(f => { if (Math.abs(f.q) + Math.abs(f.r) + Math.abs(f.q + f.r) <= 6) f.nebel = false; });
  Object.assign(z.vorrat, { holz: 5000, stein: 5000, nahrung: 5000, licht: 0 });
  for (const typ of ['holz', 'acker', 'huette', 'huette', 'stein', 'steg', 'laterne', 'acker', 'huette', 'lager', 'holz', 'laterne']) {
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
function menueZeigen() {
  const m = stand.meta, lauf = stand.lauf, offen = lauf && !lauf.ende;
  $('wer').innerHTML = `<div><b>${esc(ich.name)}</b><small>${ich.gast ? 'Spielstand nur in diesem Browser' : 'Spielstand in der Cloud'}</small></div>
    <button class="knopf zweit" id="m-abmelden">${ich.gast ? 'Anmelden' : 'Abmelden'}</button>`;
  $('m-abmelden').onclick = abmelden;
  $('menue-werte').innerHTML = `<div><dt>Insel</dt><dd>${m.insel}</dd></div><div><dt>Neubeginne</dt><dd>${m.inseln}</dd></div><div><dt>Erbe</dt><dd class="gold">${zahl(m.erbe)}</dd></div>`;
  if (offen) {
    const I = info(lauf);
    $('menue-zeile').textContent = `Deine Insel wartet: ${lauf.leute.length} Leute, ${I.gelichtet} von ${I.gesamt} Feldern aus dem Nebel geholt.`;
  } else $('menue-zeile').textContent = m.inseln ? 'Eine neue Insel liegt im Nebel.' : 'Ein Lagerfeuer im Nebel. Mehr ist noch nicht da.';
  $('m-weiter').hidden = !offen;
  $('m-neu').hidden = !!offen;
}
$('m-weiter').onclick = () => spielen();
$('m-neu').onclick = () => spielen();
$('m-ahnen').onclick = () => ahnenZeigen();
$('m-anleitung').onclick = () => $('d-anleitung').showModal();

function spielen() {
  if (!stand.lauf || stand.lauf.ende) stand.lauf = neuerLauf(stand.meta);
  speicher.sichern(stand, true);
  zeige('spiel');
}

// ---------- Ahnenhain ----------
function ahnenZeigen() { zeige('ahnen'); ahnenBauen(); }
function ahnenBauen() {
  const m = stand.meta;
  $('erbe-zahl').textContent = zahl(m.erbe);
  $('ahnen-raster').innerHTML = AHNEN.map(a => {
    const n = m.upg[a.id] || 0, voll = n >= a.max, k = kostenVon(a, n);
    return `<div class="karte ahn${voll ? ' voll' : ''}">
      <h3>${esc(a.name)}</h3>
      <p>${voll ? 'Ganz ausgebaut.' : esc(a.text(n))}</p>
      <div class="stufen">${Array.from({ length: a.max }, (_, j) => `<i class="${j < n ? 'an' : ''}"></i>`).join('')}</div>
      ${voll ? '' : `<button class="knopf ${m.erbe >= k ? 'haupt' : 'zweit'}" data-kauf="${a.id}" ${m.erbe >= k ? '' : 'disabled'}>Stärken · ${k} Erbe</button>`}
    </div>`;
  }).join('');
  $('a-insel').textContent = stand.lauf && !stand.lauf.ende ? 'Weiterspielen' : 'Neue Insel';
}
$('ahnen-raster').onclick = e => {
  const b = e.target.closest('[data-kauf]');
  if (!b) return;
  try { stand.meta = kaufen(stand.meta, b.dataset.kauf); speicher.sichern(stand, true); ahnenBauen(); } catch (err) { b.textContent = err.message; }
};
$('a-zurueck').onclick = () => { zeige('menue'); menueZeigen(); };
$('a-insel').onclick = () => spielen();

// ---------- Dialoge ----------
function fragen(text, ja = 'Ja') {
  return new Promise(res => {
    const d = $('d-frage');
    $('frage-text').textContent = text;
    $('frage-ja').textContent = ja;
    d.onclick = e => { const b = e.target.closest('[data-antwort]'); if (b) { d.close(); res(b.dataset.antwort === 'ja'); } };
    d.oncancel = () => res(false);
    d.showModal();
  });
}
document.querySelectorAll('[data-schliessen]').forEach(b => b.onclick = () => b.closest('dialog').close());
const dialogOffen = () => [...document.querySelectorAll('dialog')].some(d => d.open);

$('d-pause').onclick = async e => {
  const a = e.target.closest('[data-aktion]')?.dataset.aktion;
  if (!a) return;
  const d = $('d-pause');
  if (a === 'weiter') d.close();
  if (a === 'anleitung') $('d-anleitung').showModal();
  if (a === 'menue') { d.close(); await speicher.sichern(stand, true); zeige('menue'); menueZeigen(); }
};

async function neubeginnFragen() {
  const z = stand.lauf;
  if (!neubeginnMoeglich(z)) return;
  const e = erbeVon(z);
  const text = z.gerettet
    ? `Die Insel ist gerettet. Weiter zur nächsten, größeren Insel? Du bekommst ${e} Erbe für den Ahnenhain.`
    : `Neubeginn: Diese Insel fängt von vorn an, Gebäude und Vorräte sind dann weg. Dafür bekommst du ${e} Erbe für dauerhafte Stärken. Je mehr du vorher aus dem Nebel holst, desto mehr Erbe gibt es.`;
  if (await fragen(text, z.gerettet ? 'Weiterziehen' : 'Neubeginn')) anwenden(z, { art: 'neubeginn' });
}

function endeZeigen(z) {
  endeGezeigt = true;
  const m = stand.meta, I = info(z);
  if (!z.ausgewertet) {
    z.ausgewertet = true;
    m.erbe += z.erbe; m.inseln++;
    if (z.gerettet) { m.gerettet++; m.insel++; }
    speicher.sichern(stand, true);
  }
  $('d-ende').innerHTML = `<div class="ende-kopf"><h2>${z.gerettet ? 'Die Insel ist gerettet' : 'Neubeginn'}</h2><p>${z.gerettet ? 'Kein Nebel mehr. Weiter draußen wartet eine größere Insel.' : 'Was du gelernt hast, bleibt. Die nächste Insel geht schneller.'}</p></div>
    <dl class="ende-werte">
      <div><dt>Aus dem Nebel geholt</dt><dd>${I.gelichtet}/${I.gesamt}</dd></div>
      <div><dt>Meiste Leute</dt><dd>${z.stats.spitze}</dd></div>
      <div><dt>Gebäude</dt><dd>${I.bauten.length - 1}</dd></div>
      <div><dt>Funde</dt><dd>${z.stats.funde}</dd></div>
    </dl>
    <div class="ende-erbe"><b>+${z.erbe}</b><span>Erbe für den Ahnenhain</span></div>
    <div class="knopf-stapel">
      <button class="knopf haupt breit" data-e="ahnen">Zum Ahnenhain</button>
      <button class="knopf zweit breit" data-e="neu">Neue Insel</button>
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
  setTimeout(() => d.showModal(), 600);
}

// ---------- Bauleiste ----------
function gebaeudeFrei(z) { return BAU_REIHE.filter(t => z.frei.includes(t)); }
const AUF_TEXT = { wiese: 'Wiese', wald: 'Wald', fels: 'Fels', wasser: 'Wasser' };
let menueOffen = false;
function bauleisteBauen() {
  const z = stand.lauf;
  $('bauleiste').innerHTML = `
    <button class="bau-knopf zauber-licht" data-w="lichten" title="Hol ein Feld am Rand aus dem Nebel (Taste 1)"><svg><use href="#i-licht"/></svg><span class="name">Licht</span><span class="preis"></span></button>
    <button class="bau-knopf" data-w="menue" title="Gebäude bauen (Taste B)" ${gebaeudeFrei(z).length ? '' : 'hidden'}><svg><use href="#i-bauen"/></svg><span class="name">Bauen</span><span class="preis gewaehlt"></span></button>`;
  $('baumenue').innerHTML = `<div class="baumenue-kopf"><h3>Bauen</h3><button class="schliessen" data-zu aria-label="Schließen">×</button></div>
    <div class="baumenue-raster">${gebaeudeFrei(z).map((t, k) => {
      const g = GEBAEUDE[t];
      return `<button class="bau-karte" data-typ="${t}"><span class="taste">${k + 1}</span>
        <span class="bau-bild"><svg><use href="#i-${ICON[t]}"/></svg></span>
        <span class="bau-text"><b>${esc(g.name)}</b><small>auf ${g.auf.map(a => AUF_TEXT[a]).join(', ')}</small><span class="was">${esc(kurzText(t))}</span></span>
        <span class="bau-kosten"></span></button>`;
    }).join('')}</div>`;
  bauleisteFrei = z.frei.length;
}
// Was ein Gebäude bringt, in wenigen Worten
function kurzText(t) {
  return { holz: 'Holz, mehr mit Wald daneben', acker: 'Nahrung, mehr am Wasser', huette: 'Wohnplätze für 3 Leute', stein: 'Stein, mehr mit Fels daneben', steg: 'Nahrung aus dem Wasser', laterne: 'Licht zum Lichten', lager: 'Größere Vorräte', schrein: 'Alle Gebäude +10 %' }[t];
}
let bauleisteFrei = 0;
$('bauleiste').onclick = e => {
  const b = e.target.closest('[data-w]');
  if (!b) return;
  if (b.dataset.w === 'menue') { menueOffen = !menueOffen; if (menueOffen) modus = null; }
  else { menueOffen = false; werkzeugWaehlen('lichten'); }
  hudZeit = 0;
};
$('baumenue').onclick = e => {
  if (e.target.closest('[data-zu]')) { menueOffen = false; return; }
  const b = e.target.closest('[data-typ]');
  if (b) { werkzeugWaehlen(b.dataset.typ); menueOffen = false; }
  hudZeit = 0;
};
function werkzeugWaehlen(id) {
  const neu = id === 'lichten' ? { art: 'lichten' } : { art: 'bauen', typ: id };
  modus = modus && modus.art === neu.art && modus.typ === neu.typ ? null : neu;
  auswahl = -1; markiert = -1;
}

// ---------- Eingabe auf der Insel ----------
const canvas = $('welt');
const zeigerListe = new Map();
let zug = null, pinch = null;
canvas.addEventListener('contextmenu', e => { e.preventDefault(); modus = null; markiert = -1; });
canvas.addEventListener('pointerdown', e => {
  if (e.button === 2) return;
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

function tippen(e) {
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
    const r = modus.art === 'lichten' ? anwenden(z, { art: 'lichten', feld: i }) : anwenden(z, { art: 'bauen', typ: modus.typ, feld: i });
    if (r.ok) {
      effekteListe.push({ i, t0: performance.now() / 1000 });
      if (modus.art === 'lichten') zeichner.nachfuehren();
      // Nach jeder Aktion ist das Werkzeug wieder abgewählt (mit Umschalt bleibt es aktiv)
      if (!e.shiftKey) modus = null;
      speicher.sichern(stand);
    } else meldung(r.grund, 'warnung');
    markiert = -1;
    return;
  }
  // Ohne Werkzeug: Gebäude anklicken zeigt Details
  auswahl = z.felder[i].bau ? (auswahl === i ? -1 : i) : -1;
  markiert = -1;
}

addEventListener('keydown', e => {
  if (schirm !== 'spiel' || e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const z = stand.lauf;
  const n = parseInt(e.key, 10);
  if (menueOffen && n >= 1 && n <= 9) { const t = gebaeudeFrei(z)[n - 1]; if (t) { werkzeugWaehlen(t); menueOffen = false; e.preventDefault(); } return; }
  if (n === 1) { menueOffen = false; werkzeugWaehlen('lichten'); e.preventDefault(); return; }
  if ((e.key === 'b' || e.key === 'B' || n === 2) && gebaeudeFrei(z).length) { menueOffen = !menueOffen; if (menueOffen) modus = null; e.preventDefault(); return; }
  if (e.key === 'Escape') {
    if (dialogOffen()) return;
    if (menueOffen || modus || auswahl >= 0 || markiert >= 0) { menueOffen = false; modus = null; auswahl = -1; markiert = -1; } else $('d-pause').showModal();
  }
});
$('k-menue').onclick = () => $('d-pause').showModal();
addEventListener('resize', () => { if (schirm !== 'spiel') demoKamera(); });

// ---------- HUD ----------
let hudZeit = 0;
function raten(z, I) {
  const r = { holz: 0, stein: 0, nahrung: 0, licht: 0 }, arb = new Map();
  for (const p of z.leute) if (p.job != null) arb.set(p.job, (arb.get(p.job) || 0) + 1);
  const hunger = z.vorrat.nahrung <= 0;
  for (const i of I.bauten) for (const [k, v] of Object.entries(ertragVon(z, i, I, arb.get(i) || 0))) r[k] += v * (hunger && k !== 'nahrung' ? 0.5 : 1);
  r.nahrung -= z.leute.length * ESSEN;
  return { r, arb };
}

function hudAktualisieren(z, jetzt) {
  if (jetzt - hudZeit < 0.12) return;
  hudZeit = jetzt;
  const I = info(z), { r, arb } = raten(z, I);
  const chip = (id, wert, unter, knapp) => {
    const c = $(id);
    c.querySelector('b').textContent = wert;
    const s = c.querySelector('small');
    s.textContent = unter; s.className = unter.startsWith('+') ? 'plus' : unter.startsWith('−') ? 'minus' : '';
    c.classList.toggle('knapp', !!knapp);
  };
  chip('v-leute', `${z.leute.length}/${I.wohnen}`, '');
  for (const res of ['holz', 'stein', 'nahrung']) {
    const voll = z.vorrat[res] >= I.grenze[res] - 0.01;
    chip('v-' + res, `${zahl(z.vorrat[res])}/${zahl(I.grenze[res])}`, voll ? 'voll' : Math.abs(r[res]) < 0.005 ? '' : rate(r[res]), res === 'nahrung' ? z.vorrat.nahrung < 1 : false);
    $('v-' + res).classList.toggle('voll', voll);
  }
  chip('v-licht', zahl(z.vorrat.licht), Math.abs(r.licht) < 0.005 ? '' : rate(r.licht));
  // Bauleiste
  if (bauleisteFrei !== z.frei.length) bauleisteBauen();
  const aufgabe = AUFGABEN[z.aufgabe];
  const lk = { licht: kostenLichten(z) };
  const lichtKnopf = document.querySelector('.bau-knopf[data-w=lichten]'), bauKnopf = document.querySelector('.bau-knopf[data-w=menue]');
  const lp = lichtKnopf.querySelector('.preis'), lh = kostenHtml(lk, z.vorrat);
  if (lp._html !== lh) { lp.innerHTML = lh; lp._html = lh; }
  lichtKnopf.classList.toggle('aktiv', modus?.art === 'lichten');
  lichtKnopf.classList.toggle('arm', z.vorrat.licht < lk.licht);
  lichtKnopf.classList.toggle('zeigen', aufgabe?.id === 'lichten' && !modus);
  const bauAufgabe = aufgabe && GEBAEUDE[aufgabe.id] ? aufgabe.id : null;
  bauKnopf.hidden = !gebaeudeFrei(z).length;
  bauKnopf.classList.toggle('aktiv', menueOffen || modus?.art === 'bauen');
  bauKnopf.classList.toggle('zeigen', !!bauAufgabe && !menueOffen && modus?.typ !== bauAufgabe);
  const gw = bauKnopf.querySelector('.gewaehlt'), gwt = modus?.art === 'bauen' ? GEBAEUDE[modus.typ].name : '';
  if (gw.textContent !== gwt) gw.textContent = gwt;
  $('baumenue').hidden = !menueOffen;
  if (menueOffen) document.querySelectorAll('.bau-karte').forEach(b => {
    const t = b.dataset.typ, k = kostenNeu(z, t), el = b.querySelector('.bau-kosten'), h = kostenHtml(k, z.vorrat);
    if (el._html !== h) { el.innerHTML = h; el._html = h; }
    b.classList.toggle('arm', !Object.entries(k).every(([rr, v]) => z.vorrat[rr] >= v));
    b.classList.toggle('zeigen', bauAufgabe === t);
  });
  // Hinweis, solange ein Werkzeug aktiv ist
  const hw = $('werkzeug-hinweis'), ht = modus ? (modus.art === 'lichten' ? 'Licht: Klicke auf ein leuchtend umrandetes Nebelfeld' : `${GEBAEUDE[modus.typ].name}: Klicke auf ein leuchtend umrandetes Feld`) + (istTouch() ? '' : ' · Esc bricht ab') : '';
  if (hw.textContent !== ht) hw.textContent = ht;
  hw.hidden = !modus;
  // Aufgabe
  const ak = $('aufgabe');
  if (aufgabe) {
    const f = aufgabe.fortschritt ? aufgabe.fortschritt(z) : null;
    const html = `<span class="schritt">Aufgabe ${z.aufgabe + 1}/${AUFGABEN.length}</span><h3>${esc(aufgabe.titel)}</h3><p>${esc(aufgabe.text)}</p>${f ? `<div class="balken"><i style="width:${f[0] / f[1] * 100}%"></i></div>` : ''}`;
    if (ak._html !== html) { ak.innerHTML = html; ak._html = html; }
    ak.hidden = false;
  } else ak.hidden = true;
  if (!stand.meta.tutorial && z.aufgabe >= AUFGABEN.length) { stand.meta.tutorial = true; speicher.sichern(stand); }
  // Ziel
  const anteil = I.gelichtet / I.gesamt, moeglich = neubeginnMoeglich(z);
  const zielHtml = `<h3>Insel ${z.insel}</h3>
    <p>${z.gerettet ? 'Gerettet! Kein Nebel mehr.' : 'Hol die ganze Insel aus dem Nebel.'}</p>
    <div class="ziel-zeile"><span>Aus dem Nebel</span><b>${I.gelichtet}/${I.gesamt}</b><div class="balken"><i style="width:${(anteil * 100).toFixed(1)}%"></i></div></div>
    <button class="knopf ${z.gerettet ? 'haupt' : 'zweit'} breit" id="neubeginn-knopf" ${moeglich ? '' : 'disabled'}>${z.gerettet ? 'Weiterziehen' : 'Neubeginn'}${moeglich ? ` · +${erbeVon(z)} Erbe` : ` ab ${prozent(NEUBEGINN_AB)}`}</button>`;
  const ziel = $('ziel');
  if (ziel._html !== zielHtml) { ziel.innerHTML = zielHtml; ziel._html = zielHtml; $('neubeginn-knopf').onclick = neubeginnFragen; }
  ziel.classList.toggle('bereit', z.gerettet);
  // Meldungen
  for (const m of z.log) {
    if (m.n <= letzteMeldung) continue;
    letzteMeldung = m.n;
    if (m.art !== 'leise') meldung(m.text, m.art);
  }
  feldInfo(z, I, arb);
  gebaeudeKarte(z, I, arb);
}

function meldung(text, art = 'info') {
  if (!text) return;
  const ul = $('meldungen');
  const li = document.createElement('li');
  li.className = art; li.textContent = text;
  ul.append(li);
  while (ul.children.length > 4) ul.firstElementChild.remove();
  setTimeout(() => { li.classList.add('weg'); setTimeout(() => li.remove(), 700); }, art === 'warnung' ? 4000 : 5000);
}

function bonusText(z, i, typ) {
  const f = z.felder[i], g = GEBAEUDE[typ];
  const alt = f.bau; f.bau = typ;
  const nb = nachbarBonus(z, i);
  f.bau = alt;
  if (!g.nachbar) return '';
  if (!nb.teile.length) return 'Ohne Nachbar-Bonus';
  return nb.teile.map(t => `+${Math.round(t.bonus * 100)} % durch ${t.n}× ${GEBAEUDE[t.was]?.name || gelaendeName(t.was)}`).join(', ');
}

// Info zum Feld unter dem Zeiger, mit Vorschau im Licht- und Baumodus
function feldInfo(z, I, arb) {
  const box = $('feld-info');
  const i = hover >= 0 ? hover : markiert;
  vorschau = null;
  if (i >= 0 && modus) vorschau = modus.art === 'lichten' ? lichtenPruefen(z, i) : bauenPruefen(z, modus.typ, i);
  if (i < 0 || dialogOffen() || (!modus && i === auswahl)) { box.hidden = true; return; }
  const f = z.felder[i], zeilen = [];
  let titel;
  if (f.nebel) {
    titel = 'Nebel';
    zeilen.push(f.fund ? 'Hier glitzert etwas.' : 'Was darunter liegt, zeigt erst dein Licht.');
  } else {
    titel = f.bau ? `${GEBAEUDE[f.bau].name}${f.bau !== 'feuer' ? ' · Stufe ' + f.stufe : ''}` : gelaendeName(f.typ);
    if (f.bau && !modus) {
      const n = arb.get(i) || 0, pl = arbeitsplaetze(f);
      if (pl) zeilen.push(`${n} von ${pl} arbeiten hier`);
      zeilen.push('Klicken für Details und Ausbau');
    } else if (!f.bau) zeilen.push(f.typ === 'wiese' ? 'Platz für Acker, Hütte, Laterne, Lager' : f.typ === 'wald' ? 'Platz für Holzfäller, Laterne, Lager' : f.typ === 'fels' ? 'Platz für Steinbruch, Laterne, Lager' : 'Platz für einen Fischersteg');
  }
  let extra = '';
  if (vorschau) {
    const name = modus.art === 'lichten' ? 'Lichten' : GEBAEUDE[modus.typ].name;
    if (vorschau.ok) {
      const bonus = modus.art === 'bauen' ? bonusText(z, i, modus.typ) : '';
      extra = `<div class="zauber"><span class="zeile-kosten">${esc(name)} ${kostenHtml(vorschau.kosten)}</span>${bonus ? `<br>${esc(bonus)}` : ''}${istTouch() && markiert === i ? '<br>Nochmal tippen zum Bestätigen' : ''}</div>`;
    } else extra = `<div class="zauber nein">${esc(vorschau.grund || '')}${vorschau.kosten ? `<span class="zeile-kosten">${kostenHtml(vorschau.kosten, z.vorrat)}</span>` : ''}</div>`;
  }
  box.innerHTML = `<div class="titel">${esc(titel)}</div>${zeilen.map(t => `<div class="zeile">${esc(t)}</div>`).join('')}${extra}`;
  box.hidden = false;
  if (!istTouch() && zeiger) {
    const b = box.offsetWidth, h = box.offsetHeight;
    let x = zeiger.x + 22, y = zeiger.y + 22;
    if (x + b > innerWidth - 10) x = zeiger.x - b - 16;
    if (y + h > innerHeight - 140) y = zeiger.y - h - 16;
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
}

// Detailkarte für ein angeklicktes Gebäude
function gebaeudeKarte(z, I, arb) {
  const k = $('gebaeude-karte');
  if (auswahl < 0 || !z.felder[auswahl]?.bau || modus) { k.hidden = true; k._html = ''; return; }
  const f = z.felder[auswahl], g = GEBAEUDE[f.bau], n = arb.get(auswahl) || 0, pl = arbeitsplaetze(f);
  const zeilen = [];
  const e = ertragVon(z, auswahl, I, n);
  for (const [r, v] of Object.entries(e)) zeilen.push(`<div class="wert"><span>${RES_NAME[r]}</span><b>${rate(v)}</b></div>`);
  const vollRes = Object.keys(g.prod || {}).filter(r => z.vorrat[r] >= I.grenze[r] - 0.01);
  if (vollRes.length) zeilen.push(`<p class="namen">Der Speicher für ${vollRes.map(r => RES_NAME[r]).join(' und ')} ist voll, deshalb ruht hier die Arbeit. Ein Lager schafft Platz.</p>`);
  if (pl) {
    const namen = z.leute.filter(p => p.job === auswahl).map(p => p.name);
    zeilen.push(`<div class="wert"><span>Arbeit</span><b>${n}/${pl}</b></div>${namen.length ? `<p class="namen">${esc(namen.join(', '))}</p>` : ''}`);
  }
  if (g.wohnen) {
    const namen = z.leute.filter(p => p.heim === auswahl).map(p => p.name);
    zeilen.push(`<div class="wert"><span>Wohnen</span><b>${namen.length}/${wohnplaetze(f)}</b></div>${namen.length ? `<p class="namen">${esc(namen.join(', '))}</p>` : ''}`);
  }
  if (g.lager) zeilen.push(`<div class="wert"><span>Speicher</span><b>+${zahl(g.lager * f.stufe * z.eff.lager)}</b></div>`);
  if (g.global) zeilen.push(`<div class="wert"><span>Alle Gebäude</span><b>+${Math.round(g.global * f.stufe * 100)} %</b></div>`);
  const nb = nachbarBonus(z, auswahl);
  const teile = [];
  if (nb.teile.length) teile.push(...nb.teile.map(t => `+${Math.round(t.bonus * 100)} % ${t.n}× ${GEBAEUDE[t.was]?.name || gelaendeName(t.was)}`));
  if (f.stufe > 1 && g.prod) teile.push(`+${Math.round(0.5 * (f.stufe - 1) * 100)} % Stufe`);
  if (I.global && g.prod) teile.push(`+${Math.round(I.global * 100)} % Schrein`);
  const p = ausbauPruefen(z, auswahl);
  const nach = f.bau === 'feuer' ? 'mehr Licht, Speicher und einen Schlafplatz' : g.arbeit ? `+50 % Ertrag${(f.stufe % 2 === 1) ? ', +1 Arbeitsplatz' : ''}` : g.wohnen ? '+1 Wohnplatz' : g.lager ? `+${zahl(g.lager * z.eff.lager)} Speicher` : '+10 % für alle Gebäude';
  const html = `<button class="schliessen" aria-label="Schließen">×</button>
    <h3><svg><use href="#i-${ICON[f.bau]}"/></svg>${esc(g.name)}</h3>
    <p class="stufe">${f.bau === 'feuer' ? `Stufe ${f.stufe}` : `Stufe ${f.stufe} von ${MAX_STUFE}`} · ${esc(gelaendeName(f.typ))}</p>
    <p class="text">${esc(g.text)}</p>
    ${zeilen.join('')}
    ${teile.length ? `<p class="teile">${esc(teile.join(' · '))}</p>` : ''}
    ${f.stufe < MAX_STUFE ? `<button class="knopf ${p.ok ? 'haupt' : 'zweit'} breit" id="ausbau-knopf" ${p.ok ? '' : 'disabled'}>Ausbauen: ${esc(nach)}</button><p class="kosten">${p.kosten ? kostenHtml(p.kosten, z.vorrat) : esc(p.grund || '')}</p>` : '<p class="kosten">Ganz ausgebaut.</p>'}`;
  if (k._html !== html) {
    k.innerHTML = html; k._html = html;
    k.querySelector('.schliessen').onclick = () => { auswahl = -1; };
    const b = $('ausbau-knopf');
    if (b) b.onclick = () => { const r = anwenden(z, { art: 'ausbauen', feld: auswahl }); if (r.ok) { effekteListe.push({ i: auswahl, t0: performance.now() / 1000 }); speicher.sichern(stand); } else meldung(r.grund, 'warnung'); };
  }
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
let alt = performance.now();
function schleife(jetztMs) {
  const dt = Math.min(0.25, (jetztMs - alt) / 1000);
  alt = jetztMs;
  const jetzt = jetztMs / 1000;
  while (effekteListe.length && jetzt - effekteListe[0].t0 > 1) effekteListe.shift();
  if (schirm === 'spiel' && stand?.lauf) {
    const z = stand.lauf;
    if (!z.ende) schritt(z, dt);
    hudAktualisieren(z, jetzt);
    if (z.ende && !endeGezeigt) endeZeigen(z);
    const gueltig = modus ? (i => (modus.art === 'lichten' ? lichtenPruefen(z, i) : bauenPruefen(z, modus.typ, i)).ok) : null;
    zeichner.zeichnen(z, jetzt, {
      hover: hover >= 0 ? hover : markiert, markiert: auswahl, zeiger, vorschau, effekte: effekteListe,
      modus: modus ? { ...modus, gueltig } : null, ziele: aufgabeZiele(z),
    });
  } else if (demo) {
    schritt(demo, dt);
    zeichner.zeichnen(demo, jetzt, {});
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
window.wisp = { get stand() { return stand; }, get zeichner() { return zeichner; }, version: VERSION };
starten();
