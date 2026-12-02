// Gefecht auf dem Bildschirm: Aufstellung, Figur wählen, ziehen und handeln, KI-Züge, Würfel und Ereignisse abspielen.
import { Gefecht, gefechtSichern, gefechtLaden, GAS, GELAENDE, waffeNah, waffeFern, nachbarn, abstand } from './regeln.js?v=2.1.1';
import { kiZug } from './ki.js?v=2.1.1';
import { CHARAKTERE, AUSRUESTUNG, UNTER, OBER, OBER_REIHE, UNTER_VON } from './welt.js?v=2.1.1';
import { bandeErzeugen } from './feldzug.js?v=2.1.1';
import { portraet } from './zeichnen.js?v=2.1.1';
import { $, esc, icon, werteHtml, rolleHtml, istTouch, toast, titel } from './oberflaeche.js?v=2.1.1';

let ctx = null;
export function init(c) { ctx = c; bedienungBauen(); }

// Zustand der Anzeige
let g = null, demo = false, onEnde = null, idx = 0, warteBis = 0, kiBis = 0, endeBis = 0, endeGemeldet = false;
let modus = null, auswahl = null, hoverHex = null, hoverFig = null, bestaetigen = null, gasWahl = 'chlor', zuletztGesichert = -1;
const SPIELER = 'a';
let automatisch = false; // nur für Tests: die eigene Seite spielt die KI
export function autoSpiel(an) { automatisch = an; }
const tempo = () => ({ schnell: 0.55, test: 0.03 })[ctx.einst.tempo] || 1;

export const aktiv = () => !!g;
export const istDemo = () => demo;
// Ruhig: nichts wird abgespielt und keine Figur ist mitten in ihrer Aktivierung (dann kann man neu laden)
export const ruhig = () => !g || (!laeuftNoch() && (!g.aktiv || g.aktiv.team === SPIELER && g.zustand && !g.zustand.bewegt && !g.zustand.aktion));
export const eingabeBereit = () => !!g && !demo && g.phase === 'kampf' && !g.ende && g.amZug === SPIELER && !g.aktiv && !laeuftNoch();
export const debug = () => ({ idx, n: g?.ereignisse.length, warteBis, kiBis, jetzt: performance.now() / 1000, amZug: g?.amZug, aktiv: g?.aktiv?.n, phase: g?.phase, ende: g?.ende, automatisch, demo });
export function beenden() { g = null; demo = false; ctx.buehne.zeigeGefecht(null); }

// ---------- Start ----------
export function starten(gefecht, { onEnde: fertig, istDemo = false } = {}) {
  g = gefecht; demo = istDemo; onEnde = fertig; idx = 0; warteBis = 0; kiBis = 0; endeBis = 0; endeGemeldet = false;
  modus = null; auswahl = null; hoverHex = null; hoverFig = null; bestaetigen = null; zuletztGesichert = -1;
  ctx.buehne.zeigeGefecht(g);
  if (!demo) { hudMalen(); if (g.phase === 'aufstellen') aufstellungZeigen(); }
}
export function neuesGefecht(z, uids) {
  const kn = z.knoten;
  const bandeA = { unter: z.unter, name: UNTER[z.unter].name, mitglieder: z.bande.filter(m => uids.includes(m.uid)).map(m => ({ uid: m.uid, id: m.id, name: m.name, ausr: { ...m.ausr }, stufen: { ...m.stufen }, narben: { ...m.narben } })) };
  const neu = new Gefecht({ seed: kn.seed, mission: kn.art === 'bergung' ? 'bergung' : kn.art === 'feldzeichen' ? 'stellung' : 'front', bandeA, bandeB: kn.gegner, karte: kn.karte });
  neu.autoAufstellen('a'); neu.autoAufstellen('b');
  return neu;
}
export const fortsetzen = daten => gefechtLaden(daten);
export const sichern = () => g && !demo ? gefechtSichern(g) : null;

// Ein Gefecht zum Zuschauen hinter dem Menü
export function demoStarten() {
  const seed = (Math.random() * 4294967296) >>> 0, zz = { zs: seed };
  const o1 = OBER_REIHE[Math.floor(Math.random() * 4)], o2 = OBER_REIHE.filter(o => o !== o1)[Math.floor(Math.random() * 3)];
  const u1 = UNTER_VON[o1][Math.floor(Math.random() * 3)], u2 = UNTER_VON[o2][Math.floor(Math.random() * 3)];
  const d = new Gefecht({ seed, karte: ['graben', 'grube', 'riss', 'anhoehe'][Math.floor(Math.random() * 4)], mission: ['front', 'front', 'stellung', 'bergung'][Math.floor(Math.random() * 4)], bandeA: bandeErzeugen(zz, u1, 760, { hauptmann: true }), bandeB: bandeErzeugen(zz, u2, 760, { hauptmann: true }) });
  d.autoAufstellen('a'); d.autoAufstellen('b'); d.beginnen();
  starten(d, { istDemo: true, onEnde: () => setTimeout(() => { if (demo) demoStarten(); }, 2500) });
}

// ---------- Jeder Frame ----------
export function tick(zeit) {
  if (!g) return;
  const B = ctx.buehne;
  // Ereignisse nacheinander abspielen
  while (idx < g.ereignisse.length && zeit >= warteBis) {
    const e = g.ereignisse[idx++];
    const dauer = B.abspielen(e) * tempo();
    if (!demo) ereignisAnzeigen(e, dauer);
    warteBis = zeit + dauer;
  }
  const ruhig = idx >= g.ereignisse.length && zeit >= warteBis;
  if (ruhig) {
    if (g.ende) {
      if (!endeGemeldet) { endeGemeldet = true; endeBis = zeit + 1.2; if (!demo) endeBanner(); }
      else if (endeBis && zeit >= endeBis) { endeBis = 0; const fertig = onEnde; onEnde = null; fertig?.(g); if (!g) return; }
    } else if (g.phase === 'kampf') {
      const kiDran = demo || automatisch || g.amZug !== SPIELER;
      if (automatisch && g.aktiv && g.aktiv.team === SPIELER) { g.beenden(g.aktiv); modus = null; }
      else if (kiDran && !g.aktiv) {
        if (!kiBis) kiBis = zeit + (demo ? 0.5 : 0.45) * tempo();
        else if (zeit >= kiBis) { kiBis = 0; kiZug(g, g.amZug); if (!demo) { auswahl = null; modus = null; hudMalen(); } }
      } else if (!demo) spielerRuhig();
    }
  }
  B.zeichnen(zeit, sichtVon());
}

// Spieler ist dran und nichts läuft mehr: nächsten Schritt vorbereiten, ggf. speichern
function spielerRuhig() {
  const f = g.aktiv;
  if (f && f.team === SPIELER) {
    const z = g.zustand;
    if (z.bewegt && z.aktion) { g.beenden(f); modus = null; hudMalen(); return; }
    if (!modus || (modus === 'bewegen' && z.bewegt) || ((modus !== 'bewegen') && z.aktion)) { modus = z.bewegt ? 'aktion' : 'bewegen'; hudMalen(); }
  }
  if (g.ereignisse.length !== zuletztGesichert && !g.aktiv) { zuletztGesichert = g.ereignisse.length; ctx.gefechtGesichert(); }
}

// ---------- Was die Bühne zeigen soll ----------
function sichtVon() {
  if (demo) return { leisten: true };
  const mark = [], f = g.aktiv && g.aktiv.team === SPIELER ? g.aktiv : null;
  if (g.phase === 'aufstellen') {
    const [r0, r1] = g.aufstellZone(SPIELER);
    for (let r = r0; r <= r1; r++) for (let c = 0; c < 9; c++) if (g.feld(c, r).typ !== 'wand') mark.push(['aufstellen', c, r]);
  } else if (f && !laeuftNoch()) {
    if (modus === 'bewegen' || modus === 'rennen') {
      const wege = g.wege(f);
      for (const [k] of wege) { const [c, r] = k.split(',').map(Number); if (c !== f.c || r !== f.r) mark.push([modus === 'rennen' ? 'rennen' : 'erreichbar', c, r]); }
      if (hoverHex) { const w = wege.get(hoverHex.c + ',' + hoverHex.r); if (w) for (const [c, r] of w.weg.slice(1)) mark.push(['pfad', c, r]); }
    }
    if (g.aktionFrei(f) && (modus === 'bewegen' || modus === 'aktion' || modus === 'nah')) for (const z of g.nahZiele(f)) mark.push(['nah', z.c, z.r]);
    if (g.aktionFrei(f) && (modus === 'bewegen' || modus === 'aktion' || modus === 'fern')) for (const z of g.fernZiele(f)) if (abstand(z.c, z.r, f.c, f.r) > 1 || modus === 'fern') mark.push(['fern', z.c, z.r]);
    if (modus === 'faehigkeit' || modus === 'hilfs') {
      const zl = modus === 'faehigkeit' ? g.faehigkeitZiele(f) : g.hilfsZiele(f);
      if (zl.typ === 'figur') for (const z of zl.liste) mark.push([z.team === f.team ? 'freund' : 'nah', z.c, z.r]);
      if (zl.typ === 'feld') {
        for (const [c, r] of zl.liste) mark.push(['feld', c, r]);
        if (hoverHex && zl.liste.some(([c, r]) => c === hoverHex.c && r === hoverHex.r)) for (const [c, r] of flaecheVon(f, hoverHex)) mark.push(['flaeche', c, r]);
      }
    }
  }
  if (hoverHex && !laeuftNoch()) mark.push(['hover', hoverHex.c, hoverHex.r]);
  const fertig = new Set(g.figuren.filter(x => x.aktiviert).map(x => x.n));
  return { markierungen: mark, aktiv: g.aktiv ? g.aktiv.n : auswahl ?? undefined, fertig, leisten: true };
}
function flaecheVon(f, h) {
  const art = modus === 'faehigkeit' ? f.def.faehigkeit.art : AUSRUESTUNG[f.ausr.hilfs]?.art;
  if (art === 'mauer') return [[h.c, h.r]];
  return [[h.c, h.r], ...nachbarn(h.c, h.r)];
}
const laeuftNoch = () => !g || idx < g.ereignisse.length || performance.now() / 1000 < warteBis;

// ---------- Anzeige oben, links und unten ----------
function hudMalen() {
  if (!g || demo) return;
  const lage = $('g-lage'), dran = g.amZug === SPIELER;
  if (g.phase === 'aufstellen') { lage.className = 'lage du'; lage.innerHTML = '<b>Aufstellung</b><span>Stell deine Leute auf, dann geht es los.</span>'; }
  else if (g.ende) lage.innerHTML = `<b>${g.ende.sieger === SPIELER ? 'Sieg' : g.ende.sieger === 'unentschieden' ? 'Unentschieden' : 'Niederlage'}</b><span>Runde ${g.runde} von ${g.rundenMax}</span>`;
  else {
    lage.className = 'lage ' + (dran ? 'du' : 'feind');
    lage.innerHTML = `<b>${dran ? 'Du bist dran' : 'Der Gegner zieht'}</b><span>Runde ${g.runde} von ${g.rundenMax}</span>`;
  }
  const geg = g.banden.b, a = g.stehend('a').length, b = g.stehend('b').length;
  let auftrag = g.mission === 'bergung' ? 'Bergung: Kisten einsammeln' : g.stellungen?.length ? 'Feldzeichen halten' : g.front ? 'Front vorschieben' : 'Alle Gegner niederstrecken';
  if (g.front) {
    const gb = g.gebiet(), lage = L => L < 5 ? `+${5 - L}` : L > 5 ? `−${L - 5}` : '±0';
    auftrag += `. Gebiet: ihr ${gb.a} Reihen, der Gegner ${gb.b}. Links ${lage(g.front[0])}, Mitte ${lage(g.front[1])}, rechts ${lage(g.front[2])}.`;
  }
  if (g.stellungen?.length) {
    const n = t => g.stellungen.filter(s => s.team === t).length;
    auftrag += `. Punkte: ihr ${g.punkte.a}, der Gegner ${g.punkte.b}. Ihr haltet ${n('a')} von ${g.stellungen.length} Feldzeichen, der Gegner ${n('b')}.`;
  }
  if (g.mission === 'bergung') {
    const k = t => g.figuren.filter(f => f.team === t && !f.nieder).reduce((s, f) => s + f.kristalle, 0);
    auftrag += `. Ihr tragt ${k('a')}, der Gegner ${k('b')}.`;
  }
  $('g-auftrag').innerHTML = `<b>${esc(geg.name)}</b>${esc(auftrag)}<br>Es stehen noch ${a} von euch und ${b} von ihnen.`;
  aktionenMalen();
  infoMalen();
  zugtextSetzen();
}
function zugtextSetzen() {
  const t = $('g-zugtext');
  if (!g || g.phase !== 'kampf' || g.ende) { t.textContent = ''; return; }
  if (g.amZug !== SPIELER) { t.textContent = ''; return; }
  const f = g.aktiv;
  if (!f) { t.textContent = 'Tippe eine deiner Figuren an, die in dieser Runde noch nicht dran war.'; return; }
  t.textContent = {
    bewegen: 'Tippe ein helles Feld zum Laufen oder einen markierten Gegner zum Angreifen.',
    aktion: 'Laufen ist erledigt. Greif an, nutze eine Fähigkeit oder beende den Zug.',
    rennen: 'Rennen: Tippe ein Feld. Das kostet die Aktion.',
    nah: 'Tippe einen rot markierten Gegner direkt neben dir.',
    fern: 'Tippe einen orange markierten Gegner in Reichweite.',
    faehigkeit: `${titel(f.def.faehigkeit.name)} ${f.def.faehigkeit.text}`,
    hilfs: `${AUSRUESTUNG[f.ausr.hilfs]?.name}: ${AUSRUESTUNG[f.ausr.hilfs]?.text || ''}`,
  }[modus] || '';
}

const AKTIONEN = [
  ['bewegen', 'Laufen', 'bew', 'B'], ['rennen', 'Rennen', 'rennen', 'R'], ['nah', 'Nahkampf', 'nah', 'N'], ['fern', 'Schießen', 'fern', 'S'],
  ['faehigkeit', 'Fähigkeit', 'faehigkeit', 'F'], ['hilfs', 'Hilfsmittel', 'hilfs', 'H'], ['deckung', 'Deckung', 'deckung', 'D'], ['fertig', 'Zug beenden', 'fertig', '␣'],
];
function aktionenMalen() {
  const box = $('g-aktionen'), f = g.aktiv;
  const zeigen = g.phase === 'kampf' && !g.ende && f && f.team === SPIELER;
  box.hidden = !zeigen;
  if (!zeigen) return;
  const z = g.zustand, frei = g.aktionFrei(f);
  const geht = {
    bewegen: !z.bewegt, rennen: frei, nah: frei && g.nahZiele(f).length > 0, fern: frei && g.fernZiele(f).length > 0,
    faehigkeit: g.kannFaehigkeit(f), hilfs: g.kannHilfs(f), deckung: frei, fertig: true,
  };
  const gasKnoepfe = modus === 'faehigkeit' && (f.def.faehigkeit.wahl || (f.unter === 'gasabteilung' && f.def.faehigkeit.art.startsWith('gas')))
    ? `<span class="segment" style="margin-left:6px">${Object.entries(GAS).map(([k, v]) => `<button data-gas="${k}" class="${gasWahl === k ? 'an' : ''}">${esc(v.name)}</button>`).join('')}</span>` : '';
  box.innerHTML = AKTIONEN.map(([id, name, ic, taste]) => `<button class="aktion${modus === id ? ' an' : ''}${id === 'fertig' ? ' fertig' : ''}" data-aktion="${id}" ${geht[id] ? '' : 'disabled'} title="${esc(name)} (${taste === '␣' ? 'Leertaste' : taste})">${icon(ic)}<span>${esc(name)}</span>${istTouch() || taste === '␣' ? '' : `<kbd>${taste}</kbd>`}</button>`).join('') + gasKnoepfe;
  box.querySelectorAll('[data-aktion]').forEach(b => b.onclick = () => aktion(b.dataset.aktion));
  box.querySelectorAll('[data-gas]').forEach(b => b.onclick = () => { gasWahl = b.dataset.gas; aktionenMalen(); });
}
function aktion(id) {
  const f = g?.aktiv;
  if (!f || f.team !== SPIELER || laeuftNoch()) return;
  bestaetigen = null;
  if (id === 'fertig') { g.beenden(f); modus = null; auswahl = null; hudMalen(); return; }
  if (id === 'deckung') { if (g.inDeckungGehen(f)) { modus = null; hudMalen(); } return; }
  if (id === 'faehigkeit' && g.faehigkeitZiele(f).typ === 'keins') { if (g.kannFaehigkeit(f)) { g.faehigkeit(f, null, { gas: gasWahl }); modus = null; hudMalen(); } return; }
  if (id === 'hilfs' && g.hilfsZiele(f).typ === 'keins') { if (g.kannHilfs(f)) { g.hilfsmittel(f, null); modus = null; hudMalen(); } return; }
  modus = modus === id ? (g.zustand.bewegt ? 'aktion' : 'bewegen') : id;
  hudMalen();
}

// Infotafel einer Figur
function infoMalen() {
  const box = $('g-info'), n = g.aktiv ? g.aktiv.n : auswahl, f = n != null ? g.figuren[n] : null;
  if (!f || g.phase === 'aufstellen' && f.team !== SPIELER) { box.hidden = true; return; }
  box.hidden = false;
  box.classList.toggle('feind', f.team !== SPIELER);
  const zst = [];
  const Z = { brand: 'brennt', blutung: 'blutet', seuche: 'Seuche', genietet: 'festgenietet', verwirrt: 'eingeschüchtert', traenen: 'Tränengas' };
  for (const [k, t] of Object.entries(Z)) if (f.z[k]) zst.push(`<span>${t}</span>`);
  if (f.z.deckung) zst.push('<span class="gut">in Deckung</span>');
  if (f.z.wall) zst.push('<span class="gut">Bajonettwall</span>');
  if (f.buff.alle || f.buff.nah || f.buff.fern || f.buff.bew) zst.push('<span class="gut">gestärkt</span>');
  if (f.aktiviert) zst.push('<span class="gut">war schon dran</span>');
  if (f.nieder) zst.push('<span>niedergestreckt</span>');
  const nah = waffeNah(f), fern = waffeFern(f), fa = f.def.faehigkeit, hilfs = AUSRUESTUNG[f.ausr.hilfs];
  box.innerHTML = `<div class="fi-kopf"><canvas id="g-portraet" width="64" height="76"></canvas><div><b>${esc(f.name)}</b>${rolleHtml(f.rolle)}
      <div class="lebensbalken"><i style="width:${Math.max(0, f.leben / f.max * 100)}%"></i></div><small class="hinweis">${Math.max(0, f.leben)} von ${f.max} Leben</small></div></div>
    ${werteHtml(f.w, null, null)}
    ${zst.length ? `<div class="zustaende">${zst.join('')}</div>` : ''}
    <div class="ausr-liste"><span>Nahkampf: <b>${esc(nah.name)}</b>, ${nah.schaden} Schaden</span>${fern ? `<span>Fernkampf: <b>${esc(fern.name)}</b>, ${fern.schaden} Schaden, Reichweite ${fern.rw}</span>` : ''}${hilfs ? `<span>Hilfsmittel: <b>${esc(hilfs.name)}</b>${f.hilfsFrei ? '' : ' (verbraucht)'}</span>` : ''}</div>
    <div class="faehigkeit"><b>${esc(titel(fa.name))}${f.faehigkeitFrei ? '' : ' (verbraucht)'}</b> ${esc(fa.text)}</div>`;
  portraet($('g-portraet'), f.id, f.ausr, f.unter, f.team);
}

// ---------- Aufstellung ----------
let setzWahl = null;
function aufstellungZeigen() {
  const box = $('g-aufstellung');
  box.hidden = false; $('g-aktionen').hidden = true;
  box.innerHTML = `<p>Tippe eine deiner Figuren an und dann ein helles Feld in den hinteren zwei Reihen, um sie dorthin zu stellen. Schützen gehören eher nach hinten.</p>
    <div class="knopf-zeile"><button class="knopf leise" id="g-neu-verteilen">Neu verteilen</button><button class="knopf haupt" id="g-los">Kampf beginnen</button></div>`;
  $('g-neu-verteilen').onclick = () => { for (const f of g.figuren) if (f.team === SPIELER) { f.c = -1; f.r = -1; } g.autoAufstellen(SPIELER); ctx.buehne.angleichen(); setzWahl = null; auswahl = null; hudMalen(); };
  $('g-los').onclick = () => { box.hidden = true; setzWahl = null; auswahl = null; g.beginnen(); hudMalen(); ctx.gefechtGesichert(); };
}

// ---------- Ereignisse für die Oberfläche ----------
let wurfTimer = 0;
function ereignisAnzeigen(e, dauer) {
  if (e.art === 'runde') {
    const du = e.beginnt === SPIELER;
    banner(`Runde ${e.runde}`, `${du ? 'Du beginnst' : 'Der Gegner beginnt'} (Initiative ${e.wurf.a} gegen ${e.wurf.b})`);
    hudMalen();
  } else if (e.art === 'zug' || e.art === 'fertig' || e.art === 'nieder' || e.art === 'kristall' || e.art === 'aufstehen' || e.art === 'stellung') hudMalen();
  else if (e.art === 'gebiet') { banner('Die Front', `Ihr haltet ${e.a} Reihen, der Gegner ${e.b}`); hudMalen(); }
  else if (e.art === 'front') hudMalen();
  else if (e.art === 'punkte') { banner('Feldzeichen gezählt', `Ihr ${e.a}, der Gegner ${e.b}`); hudMalen(); }
  else if ((e.art === 'angriff' || e.art === 'wurf') && ctx.einst.wuerfel !== false) wurfZeigen(e, Math.max(0.9, dauer + 0.3));
  else if (e.art === 'aktiv' || e.art === 'schaden' || e.art === 'heilung') infoMalen();
}
function wurfZeigen(e, dauer) {
  const box = $('g-wurf'), wer = g.figuren[e.n], an = e.an != null ? g.figuren[e.an] : null;
  const titel = e.art === 'angriff' ? `${wer.name} ${e.nah ? 'greift' : 'schießt auf'} ${an ? an.name : ''}${e.nah ? ' an' : ''}` : `${wer.name}: ${e.probe}probe`;
  const ergebnis = e.patzer ? 'Patzer' : e.krit ? 'Kritischer Treffer' : e.erfolg ? (e.art === 'angriff' ? 'Treffer' : 'Geschafft') : (e.art === 'angriff' ? 'Daneben' : 'Misslungen');
  box.className = 'wurf-anzeige ' + (e.erfolg ? 'gut' : 'schlecht');
  box.innerHTML = `<span class="titel">${esc(titel)}</span>
    <div class="wuerfel-reihe">${e.w.map((v, i) => `<span class="w6${e.behalten.includes(i) ? '' : ' weg'}">${v}</span>`).join('')}</div>
    <span class="summe">${e.summe} ${e.bonus >= 0 ? '+' : '−'} ${Math.abs(e.bonus)} = ${e.summe + e.bonus}, nötig ${e.ziel}</span>
    <span class="ergebnis">${ergebnis}</span>`;
  box.hidden = false;
  clearTimeout(wurfTimer); wurfTimer = setTimeout(() => { box.hidden = true; }, dauer * 1000);
}
function banner(titel, text = '') {
  const b = $('g-banner');
  b.hidden = false; b.innerHTML = `<b>${esc(titel)}</b>${text ? `<span>${esc(text)}</span>` : ''}`;
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true; }, 1900);
}
function endeBanner() {
  const s = g.ende.sieger;
  banner(s === SPIELER ? 'Sieg' : s === 'unentschieden' ? 'Unentschieden' : 'Niederlage', g.ende.grund === 'zeit' ? 'Die Zeit ist um.' : g.ende.grund === 'stellungen' ? `Feldzeichen-Punkte ${g.ende.punkte.a} zu ${g.ende.punkte.b}` : g.ende.grund === 'durchbruch' ? (s === SPIELER ? 'Durchbruch! Eure Leute stehen in der feindlichen Aufstellung.' : 'Der Gegner ist durchgebrochen.') : g.ende.grund === 'front' ? `Gebiet ${g.ende.gebiet.a} zu ${g.ende.gebiet.b} Reihen` : g.ende.grund === 'vernichtet' ? (s === SPIELER ? 'Der Gegner ist ausgelöscht.' : s === 'b' ? 'Deine Bande ist ausgelöscht.' : '') : '');
  hudMalen();
}

// ---------- Eingabe ----------
function bedienungBauen() {
  const c = $('welt');
  c.addEventListener('pointermove', e => {
    if (!g || demo || e.pointerType === 'touch') return;
    const h = ctx.buehne.hexUnter(e.clientX, e.clientY), n = ctx.buehne.figurUnter(e.clientX, e.clientY);
    hoverHex = h; hoverFig = n;
    zielhilfe(e.clientX, e.clientY);
  });
  c.addEventListener('pointerleave', () => { hoverHex = null; hoverFig = null; $('g-ziel').hidden = true; });
  c.addEventListener('click', e => { if (g && !demo) klick(e.clientX, e.clientY, e.pointerType === 'touch' || istTouch()); });
  addEventListener('keydown', e => {
    if (!g || demo || ctx.schirm() !== 'gefecht' || document.querySelector('dialog[open]')) return;
    const t = { b: 'bewegen', r: 'rennen', n: 'nah', s: 'fern', f: 'faehigkeit', h: 'hilfs', d: 'deckung', ' ': 'fertig' }[e.key.toLowerCase()];
    if (t) { e.preventDefault(); if (g.phase === 'aufstellen' && e.key === ' ') $('g-los')?.click(); else aktion(t); }
  });
}
// Kurzer Hinweis am Mauszeiger: Trefferchance und Schaden
function zielhilfe(x, y, touchZiel = null) {
  const box = $('g-ziel'), f = g?.aktiv;
  const n = touchZiel ?? hoverFig;
  if (!f || f.team !== SPIELER || n == null || laeuftNoch()) { box.hidden = true; return; }
  const z = g.figuren[n], art = angriffsArt(f, z);
  if (!art) { box.hidden = true; return; }
  const v = g.vorschau(f, z, art, { sturm: art === 'nah' && g.sturmBonus() });
  box.innerHTML = `${art === 'nah' ? 'Nahkampf' : 'Schuss'} auf ${esc(z.name)}<br><b>${Math.round(v.chance * 100)} %</b> Trefferchance, ${v.schaden} Schaden
    ${v.gruende.length ? `<span class="gr">${v.gruende.map(esc).join(', ')}</span>` : ''}${touchZiel != null ? '<span class="gr">Nochmal tippen zum Angreifen</span>' : ''}`;
  box.hidden = false;
  const b = box.offsetWidth, h = box.offsetHeight;
  box.style.left = Math.min(innerWidth - b - 8, x + 16) + 'px';
  box.style.top = Math.max(8, Math.min(innerHeight - h - 8, y - h - 12)) + 'px';
}
function angriffsArt(f, z) {
  if (!z || z.team === f.team || z.nieder || !g.aktionFrei(f)) return null;
  const nahOk = g.nahZiele(f).includes(z), fernOk = g.fernZiele(f).includes(z);
  if (modus === 'nah') return nahOk ? 'nah' : null;
  if (modus === 'fern') return fernOk ? 'fern' : null;
  if (modus === 'bewegen' || modus === 'aktion') return nahOk ? 'nah' : fernOk ? 'fern' : null;
  return null;
}
function klick(x, y, touch) {
  if (laeuftNoch() && g.phase !== 'aufstellen') return;
  const B = ctx.buehne, h = B.hexUnter(x, y), n = B.figurUnter(x, y), fig = n != null ? g.figuren[n] : null;
  // Aufstellung
  if (g.phase === 'aufstellen') {
    if (fig && fig.team === SPIELER) { setzWahl = fig.n; auswahl = fig.n; infoMalen(); return; }
    if (h && setzWahl != null) { if (g.setzen(g.figuren[setzWahl], h.c, h.r)) { B.angleichen(); ctx.gefechtGesichert(); } return; }
    if (fig) { auswahl = fig.n; infoMalen(); }
    return;
  }
  if (g.ende || g.phase !== 'kampf') return;
  const f = g.aktiv;
  if (g.amZug !== SPIELER || (f && f.team !== SPIELER)) { if (fig) { auswahl = fig.n; infoMalen(); } return; }
  // Noch keine Figur aktiv: eigene wählen
  if (!f) {
    if (fig && fig.team === SPIELER && g.kannAktivieren(fig)) { auswahl = fig.n; g.aktivieren(fig); modus = null; hudMalen(); }
    else if (fig) { auswahl = fig.n; infoMalen(); if (fig.team === SPIELER && fig.aktiviert) toast(`${fig.name} war in dieser Runde schon dran.`); }
    return;
  }
  // Ziel für Fähigkeit oder Hilfsmittel
  if (modus === 'faehigkeit' || modus === 'hilfs') {
    const zl = modus === 'faehigkeit' ? g.faehigkeitZiele(f) : g.hilfsZiele(f);
    let ziel = null;
    if (zl.typ === 'figur' && fig && zl.liste.includes(fig)) ziel = fig;
    if (zl.typ === 'feld' && h && zl.liste.some(([c, r]) => c === h.c && r === h.r)) ziel = [h.c, h.r];
    if (!ziel) { if (fig) { auswahl = fig.n; infoMalen(); } return; }
    const ok = modus === 'faehigkeit' ? g.faehigkeit(f, ziel, { gas: gasWahl }) : g.hilfsmittel(f, ziel);
    if (ok) { modus = null; hudMalen(); }
    return;
  }
  // Angriff auf einen Gegner
  if (fig && fig.team !== SPIELER) {
    const art = angriffsArt(f, fig);
    if (!art) { auswahl = fig.n; infoMalen(); return; }
    if (touch && bestaetigen !== fig.n) { bestaetigen = fig.n; const [sx, sy] = B.hexPos(fig.c, fig.r, 1.6); zielhilfe(sx, sy, fig.n); return; }
    bestaetigen = null; $('g-ziel').hidden = true;
    if (art === 'nah') g.angreifenNah(f, fig); else g.angreifenFern(f, fig);
    modus = null; hudMalen();
    return;
  }
  // Laufen oder Rennen
  if (h && (modus === 'bewegen' || modus === 'rennen')) {
    if (h.c === f.c && h.r === f.r) return;
    if (g.bewegen(f, h.c, h.r, modus === 'rennen')) { modus = null; hoverHex = null; hudMalen(); }
    return;
  }
  if (fig) { auswahl = fig.n; infoMalen(); }
}

// Wird von außen bei Größenänderung aufgerufen
export function hud() { if (g && !demo) hudMalen(); }
