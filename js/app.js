// Oberfläche: Anmelden, Menü, Spiel mit HUD, Ahnenhain. Die Regeln stehen in logik.js.
import { VERSION } from './config.js?v=0.1.0';
import * as server from './server.js?v=0.1.0';
import { Zeichner } from './zeichnen.js?v=0.1.0';
import { neuerLauf, schritt, info, zauberPruefen, anwenden, ZAUBER, leuchtfeuerBedarf, leuchtfeuerBereit, PLAETZE, gelaendeName, geschuetzt, nachbarn } from './logik.js?v=0.1.0';
import { AHNEN, kostenVon, kaufen, neueMeta, effekte } from './meta.js?v=0.1.0';
import { laden, Speicher } from './speicher.js?v=0.1.0';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zahl = n => Math.floor(n).toLocaleString('de-DE');
const uhr = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const istTouch = () => matchMedia('(pointer: coarse)').matches;

const zeichner = new Zeichner($('welt'));
let ich = null, stand = null, speicher = null, demo = null;
let schirm = null, pause = false, tippPause = false, tempo = 1;
let zauber = null, hover = -1, markiert = -1, zeiger = null, vorschau = null;
const effekteListe = [];
let letzteMeldung = 0, endeGezeigt = false, tippOffen = null;

// ---------- Schirme ----------
function zeige(name) {
  schirm = name;
  for (const s of ['start', 'menue', 'spiel', 'ahnen']) $('s-' + s).hidden = s !== name;
  document.body.classList.toggle('im-spiel', name === 'spiel');
  if (name === 'spiel') {
    zeichner.setzen(stand.lauf);
    zeichner.einpassen(istTouch() ? { oben: 120, unten: 200, seite: 10 } : { oben: 80, unten: 150, seite: 40 });
    letzteMeldung = stand.lauf.logN;
    endeGezeigt = false;
    zauber = null; hover = -1; markiert = -1;
    zauberleisteBauen();
    tippPruefen();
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

// Hintergrundinsel für Start und Menü: schon etwas gewachsen, ohne Nebelwellen
function demoInsel() {
  const z = neuerLauf({ ...neueMeta(), upg: { leute: 3 } }, 20261201);
  z.felder.forEach(f => { if (Math.abs(f.q) + Math.abs(f.r) + Math.abs(f.q + f.r) <= 6) f.nebel = false; });
  z.nebel.naechste = 1e12;
  z.vorrat.holz = 80; z.vorrat.nahrung = 80; z.vorrat.stein = 20;
  for (let k = 0; k < 80; k++) schritt(z, 5);
  return z;
}

// ---------- Anmelden ----------
const AVATARE = ['🦊', '🦉', '🐺', '🦌', '🐻', '🦔', '🐸', '🐝', '🦋', '🐢'];
const FARBEN = ['#EBC77E', '#9CC2AE', '#D99A96', '#9FB7D6', '#C3A6D8', '#D6A77A'];
let modus = 'anmelden', wahlAvatar = AVATARE[0], wahlFarbe = FARBEN[0];

function anmeldenBauen() {
  $('avatar-wahl').innerHTML = AVATARE.map(a => `<button type="button" data-a="${a}" aria-label="Zeichen ${a}">${a}</button>`).join('');
  $('farb-wahl').innerHTML = FARBEN.map(f => `<button type="button" data-f="${f}" style="background:${f}" aria-label="Farbe ${f}"></button>`).join('');
  const markieren = () => {
    document.querySelectorAll('#avatar-wahl button').forEach(b => b.classList.toggle('aktiv', b.dataset.a === wahlAvatar));
    document.querySelectorAll('#farb-wahl button').forEach(b => b.classList.toggle('aktiv', b.dataset.f === wahlFarbe));
  };
  markieren();
  $('avatar-wahl').onclick = e => { const b = e.target.closest('button'); if (b) { wahlAvatar = b.dataset.a; markieren(); } };
  $('farb-wahl').onclick = e => { const b = e.target.closest('button'); if (b) { wahlFarbe = b.dataset.f; markieren(); } };
  document.querySelectorAll('.umschalter-knopf').forEach(b => b.onclick = () => {
    modus = b.dataset.modus;
    document.querySelectorAll('.umschalter-knopf').forEach(x => { x.classList.toggle('aktiv', x === b); x.setAttribute('aria-selected', x === b); });
    document.querySelector('.nur-neu').hidden = modus !== 'neu';
    $('anmelde-knopf').textContent = modus === 'neu' ? 'Konto anlegen' : 'Anmelden';
    $('konto-hinweis').textContent = modus === 'neu' ? 'Das neue Konto gilt auch für die Quizbude.' : 'Dein Konto aus der Quizbude funktioniert auch hier.';
    document.querySelector('[name=passwort]').autocomplete = modus === 'neu' ? 'new-password' : 'current-password';
    $('anmelde-fehler').textContent = '';
  });
  $('anmelde-form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, name = f.name.value.trim(), passwort = f.passwort.value;
    const fehler = server.nameFehler(name, modus === 'neu') || (passwort.length < 4 ? 'Das Passwort braucht mindestens 4 Zeichen.' : '');
    $('anmelde-fehler').textContent = fehler;
    if (fehler) return;
    if (!server.online()) { $('anmelde-fehler').textContent = 'Der Server ist gerade nicht erreichbar.'; return; }
    const knopf = $('anmelde-knopf');
    knopf.disabled = true;
    try {
      const sp = modus === 'neu' ? await server.registrieren(name, passwort, wahlAvatar, wahlFarbe) : await server.anmelden(name, passwort);
      try { localStorage.removeItem('wisp.gast'); } catch { /* egal */ }
      f.passwort.value = '';
      await eingeloggt(sp);
    } catch (err) {
      $('anmelde-fehler').textContent = err.message;
    } finally { knopf.disabled = false; }
  };
  $('gast-los').onclick = async () => {
    try { localStorage.setItem('wisp.gast', '1'); } catch { /* egal */ }
    await eingeloggt({ id: 'gast', name: 'Gast', avatar: '🕯️', farbe: '#747D7A', gast: true });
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
  $('wer').innerHTML = `<span class="kopf" style="background:${esc(ich.farbe)}22;border:1px solid ${esc(ich.farbe)}55">${esc(ich.avatar)}</span>
    <div><b>${esc(ich.name)}</b><small>${ich.gast ? 'Spielstand nur in diesem Browser' : 'Spielstand in der Cloud'}</small></div>
    <button class="knopf zweit" id="m-abmelden">${ich.gast ? 'Anmelden' : 'Abmelden'}</button>`;
  $('m-abmelden').onclick = abmelden;
  $('menue-werte').innerHTML = `<div><dt>Insel</dt><dd>${m.stufe}</dd></div><div><dt>Gerettet</dt><dd>${m.siege}</dd></div><div><dt>Erbe</dt><dd class="gold">${zahl(m.erbe)}</dd></div>`;
  $('menue-zeile').textContent = offen
    ? `Insel ${lauf.stufe} wartet auf dich: ${lauf.leute.length} Leute, ${uhr(lauf.t)} gespielt.`
    : m.inseln ? 'Eine neue Insel liegt im Nebel.' : 'Deine erste Insel liegt im Nebel. Deine Leute warten auf dich.';
  $('m-weiter').hidden = !offen;
  $('m-neu').classList.toggle('haupt', !offen);
  $('m-neu').classList.toggle('zweit', !!offen);
}

$('m-weiter').onclick = () => spielen(false);
$('m-neu').onclick = async () => {
  if (stand.lauf && !stand.lauf.ende && !(await fragen('Die laufende Insel geht dann verloren, ohne Erbe. Trotzdem eine neue beginnen?', 'Neue Insel'))) return;
  spielen(true);
};
$('m-ahnen').onclick = () => ahnenZeigen();
$('m-anleitung').onclick = () => $('d-anleitung').showModal();

function spielen(neu) {
  if (neu || !stand.lauf || stand.lauf.ende) stand.lauf = neuerLauf(stand.meta);
  pause = false; tippPause = false; tippOffen = null;
  speicher.sichern(stand, true);
  zeige('spiel');
}

// ---------- Ahnenhain ----------
function ahnenZeigen() {
  zeige('ahnen');
  ahnenBauen();
}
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
$('a-insel').onclick = () => spielen(false);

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
  if (a === 'aufgeben') {
    if (await fragen('Insel aufgeben? Du bekommst nur die Hälfte des Erbes.', 'Aufgeben')) { d.close(); anwenden(stand.lauf, { art: 'aufgeben' }); }
  }
};

function endeZeigen(z) {
  endeGezeigt = true;
  const m = stand.meta;
  if (!z.ausgewertet) {
    z.ausgewertet = true;
    m.erbe += z.erbe; m.inseln++;
    if (z.ende === 'sieg') { m.siege++; m.besteStufe = Math.max(m.besteStufe, z.stufe); m.stufe = z.stufe + 1; }
    speicher.sichern(stand, true);
  }
  const titel = { sieg: 'Die Insel ist gerettet', verloren: 'Der Nebel hat gewonnen', aufgegeben: 'Du hast die Insel verlassen' }[z.ende];
  const zeile = { sieg: 'Das Leuchtfeuer brennt, der Nebel weicht zurück.', verloren: 'Niemand ist mehr da. Aber was du gelernt hast, bleibt.', aufgegeben: 'Ein Teil von dem, was du erreicht hast, bleibt.' }[z.ende];
  $('d-ende').innerHTML = `<div class="ende-kopf"><h2>${titel}</h2><p>${zeile}</p></div>
    <dl class="ende-werte">
      <div><dt>Meiste Leute</dt><dd>${z.stats.spitze}</dd></div>
      <div><dt>Zeit</dt><dd>${uhr(z.t)}</dd></div>
      <div><dt>Gelichtete Felder</dt><dd>${z.stats.gelichtet}</dd></div>
      <div><dt>Vor Nebel gerettet</dt><dd>${z.stats.gerettet}</dd></div>
    </dl>
    <div class="ende-erbe"><b>+${z.erbe}</b><span>Erbe für den Ahnenhain</span></div>
    <div class="knopf-stapel">
      <button class="knopf haupt breit" data-e="ahnen">Zum Ahnenhain</button>
      <button class="knopf zweit breit" data-e="neu">${z.ende === 'sieg' ? `Weiter zu Insel ${z.stufe + 1}` : 'Neue Insel'}</button>
    </div>`;
  const d = $('d-ende');
  d.onclick = e => {
    const b = e.target.closest('[data-e]');
    if (!b) return;
    d.close();
    stand.lauf = null;
    if (b.dataset.e === 'ahnen') ahnenZeigen(); else spielen(true);
  };
  d.oncancel = e => e.preventDefault();
  setTimeout(() => d.showModal(), z.ende === 'sieg' ? 1800 : 900);
}

// ---------- Zauberleiste ----------
const ZAUBER_LISTE = ['licht', 'heben', 'senken', 'wald', 'regen'];
function zauberleisteBauen() {
  $('zauberleiste').innerHTML = ZAUBER_LISTE.map(id => {
    const Z = ZAUBER[id];
    return `<button class="zauber-knopf" data-z="${id}" title="${esc(Z.text)}"><span class="taste">${Z.taste}</span><svg><use href="#i-${id}"/></svg><span>${Z.name}</span><span class="preis"></span></button>`;
  }).join('');
}
$('zauberleiste').onclick = e => {
  const b = e.target.closest('[data-z]');
  if (b) zauberWaehlen(b.dataset.z);
};
function zauberWaehlen(id) {
  const z = stand?.lauf;
  if (!z || z.ende) return;
  if (id === 'regen') {
    const r = anwenden(z, { art: 'zauber', zauber: 'regen' });
    if (!r.ok) meldung(r.grund, 'warnung');
    return;
  }
  zauber = zauber === id ? null : id;
}

// ---------- Eingabe auf der Insel ----------
const canvas = $('welt');
const zeigerListe = new Map();
let zug = null, pinch = null;

canvas.addEventListener('pointerdown', e => {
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
  if (e.pointerType === 'mouse') {
    zeiger = { x: e.clientX, y: e.clientY };
    hover = zeichner.feldUnter(e.clientX, e.clientY);
  }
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
  const i = zeichner.feldUnter(e.clientX, e.clientY);
  zeiger = { x: e.clientX, y: e.clientY };
  if (i < 0) { markiert = -1; return; }
  const touch = e.pointerType !== 'mouse';
  if (touch) hover = i;
  if (zauber) {
    // Am Handy erst antippen (Vorschau), dann ein zweites Mal zum Wirken
    if (touch && markiert !== i) { markiert = i; return; }
    const r = anwenden(z, { art: 'zauber', zauber, feld: i });
    if (r.ok) effekteListe.push({ i, t0: performance.now() / 1000 });
    else meldung(r.grund, 'warnung');
    markiert = touch ? i : -1;
  } else markiert = markiert === i ? -1 : i;
}

addEventListener('keydown', e => {
  if (schirm !== 'spiel' || e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const z = ZAUBER_LISTE.find(id => ZAUBER[id].taste === e.key);
  if (z) { zauberWaehlen(z); e.preventDefault(); return; }
  if (e.key === ' ') { if (!dialogOffen()) pauseUmschalten(); e.preventDefault(); }
  else if (e.key === 't' || e.key === 'T') tempoUmschalten();
  else if (e.key === 'Escape') {
    if (dialogOffen()) return;
    if (zauber || markiert >= 0) { zauber = null; markiert = -1; } else $('d-pause').showModal();
  }
});
$('k-pause').onclick = () => pauseUmschalten();
$('k-tempo').onclick = () => tempoUmschalten();
$('k-menue').onclick = () => $('d-pause').showModal();
function pauseUmschalten() { pause = !pause; }
function tempoUmschalten() { tempo = tempo >= 3 ? 1 : tempo + 1; }
addEventListener('resize', () => { if (schirm !== 'spiel') demoKamera(); });

// ---------- HUD ----------
const verlauf = [];
let hudZeit = 0;
function hudAktualisieren(z, jetzt) {
  if (jetzt - hudZeit < 0.1) return;
  hudZeit = jetzt;
  const I = info(z), pop = z.leute.length;
  // Verlauf für die Trend-Anzeige (pro Minute)
  if (!verlauf.length || z.t - verlauf[verlauf.length - 1].t >= 2 || z.t < verlauf[verlauf.length - 1].t) {
    if (verlauf.length && z.t < verlauf[verlauf.length - 1].t) verlauf.length = 0;
    verlauf.push({ t: z.t, ...z.vorrat });
    while (verlauf.length > 20) verlauf.shift();
  }
  const trend = art => {
    const a = verlauf[0], b = verlauf[verlauf.length - 1];
    if (!a || b.t - a.t < 8) return '';
    const v = (b[art] - a[art]) / (b.t - a.t) * 60;
    return Math.abs(v) < 0.5 ? '' : (v > 0 ? '+' : '−') + Math.round(Math.abs(v)) + '/min';
  };
  const chip = (id, wert, t, knapp) => {
    const c = $(id);
    c.querySelector('b').textContent = wert;
    const s = c.querySelector('small');
    s.textContent = t; s.className = t.startsWith('+') ? 'plus' : t ? 'minus' : '';
    c.classList.toggle('knapp', !!knapp);
  };
  chip('v-leute', `${pop}/${I.cap}`, '', pop > I.cap);
  chip('v-nahrung', zahl(z.vorrat.nahrung), trend('nahrung'), z.vorrat.nahrung < 1);
  chip('v-holz', zahl(z.vorrat.holz), trend('holz'));
  chip('v-stein', zahl(z.vorrat.stein), trend('stein'));
  // Kraft
  $('kraft-fuell').style.width = (z.kraft / z.eff.kraftMax * 100).toFixed(1) + '%';
  $('kraft-zahl').textContent = `${Math.floor(z.kraft)} / ${z.eff.kraftMax}`;
  $('k-tempo').textContent = tempo + '×';
  $('k-pause').innerHTML = `<svg><use href="#i-${pause ? 'spielen' : 'pause'}"/></svg>`;
  $('pausiert').hidden = !pause || tippPause;
  // Nebel
  const na = $('nebel-anzeige'), w = z.nebel.warnung;
  if (w) { na.className = 'nebel-anzeige warnung'; na.textContent = `Der Nebel zieht auf · ${Math.ceil(Math.max(0, w.bis - z.t))} s · ${w.ziele.length === 1 ? '1 Feld' : w.ziele.length + ' Felder'} bedroht`; }
  else { na.className = 'nebel-anzeige'; na.textContent = `Nächste Nebelwelle in ${uhr(z.nebel.naechste - z.t)}`; }
  // Zauber
  document.querySelectorAll('.zauber-knopf').forEach(b => {
    const id = b.dataset.z, Z = ZAUBER[id];
    const gesperrt = id === 'regen' && !z.eff.regen;
    const k = Math.round(Z.kosten * z.eff.guenstig);
    b.querySelector('.preis').textContent = gesperrt ? 'gesperrt' : id === 'licht' ? `${Math.round(Z.schutz * z.eff.guenstig)}–${k}` : k;
    b.classList.toggle('aktiv', zauber === id || (id === 'regen' && z.t < z.regenBis));
    b.classList.toggle('arm', !gesperrt && z.kraft < (id === 'licht' ? Math.round(Z.schutz * z.eff.guenstig) : k));
    b.classList.toggle('zu', gesperrt);
  });
  // Ziel
  const bed = leuchtfeuerBedarf(z), bereit = leuchtfeuerBereit(z);
  const zeile = (icon, name, ist, soll) => `<div class="ziel-zeile${ist >= soll ? ' voll' : ''}"><svg style="color:var(--${icon === 'leute' ? 'text-2' : icon})"><use href="#i-${icon}"/></svg><span>${name}</span><b>${zahl(Math.min(ist, soll))}/${soll}</b><div class="balken"><i style="width:${Math.min(100, ist / soll * 100).toFixed(0)}%"></i></div></div>`;
  const zielHtml = `<h3><svg><use href="#i-feuer"/></svg>Leuchtfeuer</h3><p>Entzünde es, dann ist die Insel gerettet.</p>
    <div class="ziel-zeilen">${zeile('holz', 'Holz', z.vorrat.holz, bed.holz)}${zeile('stein', 'Stein', z.vorrat.stein, bed.stein)}${zeile('leute', 'Leute', pop, bed.leute)}</div>
    <button class="knopf ${bereit ? 'haupt' : 'zweit'} breit" id="feuer-knopf" ${bereit ? '' : 'disabled'}>Entzünden</button>`;
  const ziel = $('ziel');
  if (ziel._html !== zielHtml) { ziel.innerHTML = zielHtml; ziel._html = zielHtml; $('feuer-knopf').onclick = () => { const r = anwenden(stand.lauf, { art: 'leuchtfeuer' }); if (!r.ok) meldung(r.grund, 'warnung'); }; }
  ziel.classList.toggle('bereit', bereit);
  // Meldungen aus dem Spiel
  for (const m of z.log) {
    if (m.n <= letzteMeldung) continue;
    letzteMeldung = m.n;
    if (m.art !== 'leise') meldung(m.text, m.art);
    if (m.text.startsWith('Für neue Hütten')) tippPruefen('platz');
  }
  if (w) tippPruefen('nebel');
  feldInfo(z, I);
}

function meldung(text, art = 'info') {
  if (!text) return;
  const ul = $('meldungen');
  const li = document.createElement('li');
  li.className = art; li.textContent = text;
  ul.append(li);
  while (ul.children.length > 4) ul.firstElementChild.remove();
  setTimeout(() => { li.classList.add('weg'); setTimeout(() => li.remove(), 700); }, art === 'warnung' || art === 'schlecht' ? 7000 : 5000);
}

// Info zum Feld unter dem Zeiger (oder dem angetippten)
function feldInfo(z, I) {
  const box = $('feld-info');
  const i = hover >= 0 ? hover : markiert;
  vorschau = zauber && i >= 0 ? zauberPruefen(z, zauber, i) : null;
  if (i < 0 || dialogOffen()) { box.hidden = true; return; }
  const f = z.felder[i], zeilen = [];
  let titel;
  if (f.nebel) { titel = 'Nebel'; zeilen.push('Was darunter liegt, zeigt erst dein Licht.'); }
  else {
    titel = gelaendeName(f.typ) + (f.typ === 'wasser' || f.typ === 'moor' ? '' : ` · Höhe ${f.h}`);
    const hier = z.leute.filter(p => p.job === i).length;
    if (f.bau === 'herd') zeilen.push('Herd · Mitte des Dorfs, schützt die Felder rundum vor Nebel');
    if (f.bau === 'huette') {
      const wohnen = z.leute.filter(p => p.heim === i).length;
      zeilen.push(`Hütte · ${wohnen} von ${PLAETZE.huette} wohnen hier`);
      if (f.h >= 2) zeilen.push('Wohnt hoch: Glaube +30 %');
    }
    if (f.bau === 'laterne') zeilen.push(`Laterne · schützt ${z.eff.laterne === 1 ? 'die Felder rundum' : `alles bis ${z.eff.laterne} Felder weit`} vor Nebel`);
    if (f.typ === 'wald') zeilen.push(`${Math.round(f.holz)} Holz`);
    if (f.typ === 'acker') zeilen.push(nachbarn(z, i).some(n => z.felder[n].typ === 'wasser' && !z.felder[n].nebel) ? 'Bewässert: trägt 50 % mehr' : 'Neben Wasser trüge er mehr');
    if (f.typ === 'wasser') zeilen.push('Hier wird gefischt');
    if (f.typ === 'fels') zeilen.push('Hier wird Stein gebrochen');
    if (f.typ === 'moor') zeilen.push('Hier wächst nichts. Heben macht Wiese daraus.');
    if (f.typ === 'wiese' && !f.bau) zeilen.push('Freie Wiese: Platz für Hütten und Äcker');
    if (hier) zeilen.push(`${hier} ${hier === 1 ? 'arbeitet' : 'arbeiten'} hier`);
    if (!f.bau && !I.reich.has(i)) zeilen.push('Zu weit vom Dorf, hier arbeitet niemand.');
    if (f.schutz > z.t) zeilen.push(`Geschützt, noch ${Math.ceil(f.schutz - z.t)} s`);
    else if (z.nebel.warnung?.ziele.includes(i)) zeilen.push(geschuetzt(z, I, i) ? 'Geschützt vor dem Nebel' : '<span class="warn">Der Nebel kommt hierher!</span>');
  }
  let zauberZeile = '';
  if (vorschau) {
    zauberZeile = vorschau.ok
      ? `<div class="zauber">${esc(ZAUBER[zauber].name)}: ${esc(vorschau.text)} · ${vorschau.kosten} Kraft${istTouch() && markiert === i ? ' · nochmal tippen' : ''}</div>`
      : `<div class="zauber nein">${esc(vorschau.grund || '')}</div>`;
  }
  box.innerHTML = `<div class="titel">${esc(titel)}</div>${zeilen.map(t => `<div class="zeile">${t.startsWith('<span') ? t : esc(t)}</div>`).join('')}${zauberZeile}`;
  box.hidden = false;
  if (!istTouch() && zeiger) {
    const b = box.offsetWidth, h = box.offsetHeight;
    let x = zeiger.x + 22, y = zeiger.y + 22;
    if (x + b > innerWidth - 10) x = zeiger.x - b - 16;
    if (y + h > innerHeight - 120) y = zeiger.y - h - 16;
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
}

// ---------- Tipps für den Anfang ----------
const TIPPS = {
  start: { titel: 'Du bist das Irrlicht', text: 'Deine Leute leben von selbst: Sie holen Holz, Nahrung und Stein, bauen Hütten und bekommen Zuwachs. Du hilfst ihnen von oben.' },
  kraft: { titel: 'Kraft aus Glauben', text: 'Ihr Glaube füllt deine Kraft oben rechts. Wähle unten einen Zauber (oder Taste 1 bis 4) und klicke auf ein Feld. Über jedem Feld siehst du, was passiert.' },
  ziel: { titel: 'Euer Ziel', text: 'Sammelt genug Holz, Stein und Leute für das Leuchtfeuer unten rechts. Brennt es, ist die Insel gerettet, und du bekommst Erbe für dauerhafte Stärken.' },
  nebel: { titel: 'Der Nebel kommt', text: 'Rot umrandete Felder schluckt der Nebel, wenn die Zeit abläuft, samt Hütten. Schütze sie mit Licht. Golden schimmernde Felder sind schon geschützt.' },
  platz: { titel: 'Platz schaffen', text: 'Hütten brauchen freie Wiese nah am Dorf. Senke Wald oder Fels ab, hebe Moor an, oder lichte den Nebel. Hohe Hütten (Höhe 2+) bringen mehr Glauben.' },
};
const REIHE = ['start', 'kraft', 'ziel'];
function tippPruefen(anlass) {
  const t = stand.meta.tipps || (stand.meta.tipps = {});
  if (tippOffen) return;
  let id = anlass && !t[anlass] ? anlass : null;
  if (!anlass) id = REIHE.find(k => !t[k]) || null;
  if (!id) { $('tipp').hidden = true; return; }
  tippOffen = id;
  const T = TIPPS[id], nr = REIHE.indexOf(id);
  $('tipp').innerHTML = `${nr >= 0 ? `<span class="schritt">${nr + 1}/${REIHE.length}</span>` : ''}<h3>${T.titel}</h3><p>${T.text}</p><button class="knopf haupt">Verstanden</button>`;
  $('tipp').hidden = false;
  tippPause = true;
  $('tipp').querySelector('button').onclick = () => {
    t[id] = true; tippOffen = null; tippPause = false; $('tipp').hidden = true;
    speicher.sichern(stand);
    if (REIHE.includes(id)) tippPruefen();
  };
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
    if (!pause && !tippPause && !z.ende && !dialogOffen()) schritt(z, dt * tempo);
    hudAktualisieren(z, jetzt);
    if (z.ende && !endeGezeigt) endeZeigen(z);
    zeichner.zeichnen(z, jetzt, { hover: hover >= 0 ? hover : markiert, markiert, zauber, vorschau, zeiger, effekte: effekteListe.map(e => ({ i: e.i, t0: e.t0 })) });
  } else if (demo) {
    schritt(demo, dt);
    zeichner.zeichnen(demo, jetzt, {});
  }
  requestAnimationFrame(schleife);
}

// Regelmäßig sichern, und beim Verlassen der Seite sofort
setInterval(() => { if (schirm === 'spiel' && stand && speicher) speicher.sichern(stand); }, 5000);
const sofort = () => { if (stand && speicher) speicher.sichern(stand, true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { sofort(); if (schirm === 'spiel') pause = true; } });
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
  else if (gast) await eingeloggt({ id: 'gast', name: 'Gast', avatar: '🕯️', farbe: '#747D7A', gast: true });
  else zeige('start');
}
window.wisp = { get stand() { return stand; }, get zeichner() { return zeichner; }, version: VERSION, effekte };
starten();
