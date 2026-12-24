// Szenen des Regelbuchs: fünf Kapitel, jede Szene eine kurze Erklär-Animation (1600 × 900). Inhalte nur aus dem Spiel:
// Zahlen live aus elemente.js, klassen_daten.js und zustand.js (reine Daten ohne drei). Was nur in Modulen mit drei steht
// (klassen.js, waffen.js, start.js), ist unten abgeschrieben (Stand n0.113) und beim Ändern dort hier mitzuziehen.
import { ELEMENTE } from '../js/kampf/elemente.js?v=n0.118';
import { KLASSEN, WAFFEN_TEXT, waffeTitel } from '../js/kampf/klassen_daten.js?v=n0.118';
import { HELD, Zustand } from '../js/kampf/zustand.js?v=n0.118';
import {
  C, mk, at, an, pop, fade, sicht, aus, ab, drawOn, grow, txt, zahl, prozent, marker, card, pill, tag, check, dashArrow, boden, zeichen,
  figur, darsteller, puppe, stoss, zahlFliegt, funke, ring, blitz, geschoss, strich, hiebBogen, abklingKreis, taste, maus, balken,
  tempoStriche, fahrt, einfrieren,
} from './zeichnen.js?v=n0.118';

// ---------- Abgeschrieben (Stand n0.113) ----------
// js/kampf/klassen.js FAEHIG (nur die Kits der wählbaren Klassen), ULTI_WIRKUNG, ULTI_FORM
const FAEHIG = {
  sturmschritt: { titel: 'Sturmschritt', abkling: 12, text: 'Stürmt 7 m vor, trifft alles auf dem Weg' },
  konter: { titel: 'Konter', abkling: 10, schaden: 40, text: 'Parade 0,7 s: wer dich trifft, kriegt sofort einen harten Gegenhieb' },
  sprungschlag: { titel: 'Sprungschlag', abkling: 16, schaden: 38, text: 'Sprung bis 8 m zum Fadenkreuz, der Aufschlag wirft Gegner um' },
  schattenschritt: { titel: 'Schattenschritt', abkling: 13, text: 'Hinter das Ziel am Fadenkreuz und zustechen, nächster Treffer kritisch' },
  tieferSchnitt: { titel: 'Tiefer Schnitt', abkling: 11, text: 'Schnitt nach vorn, Blutung 6 s' },
  verbergen: { titel: 'Verbergen', abkling: 16, text: '3 s unsichtbar und schneller, erster Treffer doppelt' },
  gezielt: { titel: 'Gezielter Schuss', abkling: 16, schaden: 36, text: 'Ziellinie, dann ein Schuss durch alle auf 22 m' },
  streuladung: { titel: 'Streuladung', abkling: 12, text: 'Sieben Geschosse im Kegel 9 m, stößt zurück' },
  festnageln: { titel: 'Festnageln', abkling: 20, text: 'Schuss am Fadenkreuz hält das Ziel 2,5 s fest' },
  strahl: { titel: 'Strahl', abkling: 15, text: 'Strahl 2 s zum Fadenkreuz, schwenkt mit' },
};
const ULTI_WIRKUNG = {
  unbeugsam: { titel: 'Unbeugsam', text: '6 s kaum Schaden, heilt 25' },
  schattentanz: { titel: 'Schattentanz', text: '6 s jeder Treffer kritisch' },
  railgun: { titel: 'Railgun', text: '12 s Modus: der nächste Schuss ist ein aufladbarer Strahl durch alle in der Reihe' },
};
const ULTI_FORM = { schwert: 'Klingenwelle', hammer: 'Erdstoß', muskete: 'Strahl', buch: 'Siegel' };
// Linke Maus je Klasse (waffen.js WAFFEN[].hinweis, klassen.js HINWEIS_NAH), gekürzt
const LINKS = {
  krieger: 'Hieb, weiter klicken: drei Hiebe · halten: aufladen, loslassen: Rundschlag',
  schurke: 'Drei Hiebe als Kombo, die letzten zwei mit Vorstoß · halten: geduckt laden, loslassen: Ausfall',
  schuetze: 'Schuss, dann lädt er lange nach · im Zielen halten: Ladeschuss, voll nach 1,2 s',
  magier: 'Tippen: kleiner Zauber · halten: großer Zauber · rechte Maus gehalten lenkt die geworfene Kugel',
};
// waffen.js stand(): Namen der Magier-Zauber je Element (Q, E, F)
const MAGIER = {
  schwarzfeuer: ['Irrlicht-Kette', 'Glutring', 'Schwarzes Feuer'], dunkelblitz: ['Gabelblitz', 'Blitzsprung', 'Rückschlag'],
  pesthauch: ['Seuche', 'Faulnebel', 'Pestwolke'], schwarzwasser: ['Sog', 'Welle', 'Sturzflut'],
  grabeserde: ['Spitzen', 'Erdwall', 'Grabeinsturz'], blut: ['Blutfaden', 'Aderlass', 'Blutmond'],
};
const ULTI_SCHADEN = 1000;      // waffen.js: so viel Schaden lädt die Ulti voll
const SCHUTZ_WIEDERKEHR = 3;    // start.js: Sekunden Schutz nach dem Fallen
// heldenwahl.js ELEMENT_ZEICHEN
const EZ = {
  schwarzfeuer: '<path d="M16 29c-5.5 0-9-3.6-9-8.4 0-5.6 5.2-8 5.6-14.1 3 2.2 4.4 5.2 4 8.6 1.6-1 2.6-2.8 2.6-4.9 3.4 2.6 5.8 6.2 5.8 10.4 0 4.8-3.5 8.4-9 8.4z"/><path d="M16 29c-2.4 0-4-1.6-4-3.8 0-2.6 2.4-3.8 2.6-6.4 2.6 1.6 5.4 3.6 5.4 6.4 0 2.2-1.6 3.8-4 3.8z"/>',
  dunkelblitz: '<path d="M19 3L8 18h7l-3 11 12-16h-7z"/>',
  pesthauch: '<path d="M16 3c-3.6 5.6-8.6 10.4-8.6 16 0 5 3.9 9 8.6 9s8.6-4 8.6-9c0-5.6-5-10.4-8.6-16zm-2.4 14.2a2 2 0 110 4 2 2 0 010-4zm5.2 3.6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8z"/>',
  schwarzwasser: '<path d="M3 21c3.2 0 4.4-2.2 6.6-5.6C12 11.6 15 8 20.4 8c3.6 0 6.2 1.8 7.6 4.6-1.8-1-3.8-1.3-5.6-.6 1.8.6 3 2 3 3.8-2.2-1.6-5.4-1.4-7.2.6-1.9 2-2.6 4.6-4.6 6.2-1.6 1.3-3.8 1.8-6.6 1.8H3z"/><path d="M3 25.6h26v2.4H3z"/>',
  grabeserde: '<path d="M4 25l4.6-11 2.2 4 3.4-12 3.8 9.4 2-3.4 4.6 13z"/><path d="M3 26.6h26V29H3z"/>',
  blut: '<path d="M16 4c5 6 8 10 8 15a8 8 0 0 1-16 0c0-5 3-9 8-15z"/><path d="M12 20a4 4 0 0 0 4 4"/>',
};

// ---------- Daten fürs Regelbuch ----------
// Farben auf der weißen Tafel (Kanten-Farben aus elemente.js sind für dunkle Szenen gedacht; Feuer nimmt den heißen Kern)
const FARBE = { schwarzfeuer: '#e0401e', dunkelblitz: '#7a2cff', pesthauch: '#6f9a12', schwarzwasser: '#3d6f8e', grabeserde: '#7a5838', blut: '#b0122a' };
const ZUSTAND = { brand: 'Brand', ladung: 'Ladung', gift: 'Gift-Stapel', nass: 'Durchnässt', erschuettert: 'Erschüttert', blutung: 'Ausbluten' };
const EL = Object.keys(ELEMENTE).filter(id => ELEMENTE[id].spielbar !== false && FARBE[id]).map(id => ({ id, E: ELEMENTE[id], Z: ELEMENTE[id].zustand, n: ELEMENTE[id].name, c: FARBE[id] }));
const ELV = Object.fromEntries(EL.map(e => [e.id, e]));
const KL = Object.entries(KLASSEN).filter(([, K]) => !K.test).map(([id, K]) => ({ id, K, waffe: K.waffen[0] }));
const NAH = new Set(['schwert', 'hammer']);
const noetig = s => { const z = new Zustand(); z.stufe = s; return z.noetig(); };
const zustandKurz = e => {
  const Z = e.Z;
  return Z.art === 'brand' ? `${zahl(Z.schaden)} Schaden alle ${zahl(Z.tick)} s`
    : Z.art === 'ladung' ? `bei ${Z.max} Treffern Überladung`
    : Z.art === 'gift' ? `bis ${Z.stapelMax} Stapel, schwächt`
    : Z.art === 'nass' ? `${prozent(Z.langsamer)} langsamer`
    : Z.art === 'erschuettert' ? `nimmt ${prozent(Z.bonus)} mehr Schaden`
    : Z.art === 'blutung' ? `bis ${Z.max} Stapel, dann Fontäne` : '';
};

// ---------- kleine Helfer für Szenen ----------
// Wert über die ganze Szene planen: punkte [[t, wert]], linear dazwischen
function plan(e, punkte, ende, prop = 'opacity') {
  const p = [...punkte].sort((a, b) => a[0] - b[0]), kf = [{ [prop]: p[0][1], offset: 0 }];
  for (const [t, v] of p) kf.push({ [prop]: v, offset: Math.max(0, Math.min(1, t / ende)) });
  kf.push({ [prop]: p[p.length - 1][1], offset: 1 });
  return an(e, kf, { duration: ende, easing: 'linear' });
}
// mehrere Gruppen am selben Platz nacheinander zeigen
function nacheinander(gruppen, zeiten, ende) {
  gruppen.forEach((g, i) => {
    const von = zeiten[i], bis = i + 1 < zeiten.length ? zeiten[i + 1] : null, w = bis == null ? 160 : Math.min(160, (bis - von) / 3);
    const p = [[0, 0], [von, 0], [von + w, 1]];
    if (bis != null) p.push([bis - w, 1], [bis, 0]);
    plan(g, p, ende);
  });
}
// Umfallen und Aufstehen einer Puppe, alle Ereignisse in einer Animation
function kippPlan(d) {
  const ev = [];
  return {
    um(t, grad = 82, liegen = 800) { ev.push([t, grad, liegen]); },
    fertig(ende) {
      if (!ev.length) return;
      const p = [[0, 'rotate(0deg)']];
      for (const [t, g, l] of ev.sort((a, b) => a[0] - b[0])) {
        p.push([t, 'rotate(0deg)'], [t + 260, `rotate(${g}deg)`]);
        if (l != null) p.push([t + 260 + l, `rotate(${g}deg)`], [t + 560 + l, 'rotate(0deg)']);
      }
      plan(d.innen, p, ende, 'transform');
    },
  };
}
// Text mit Zeilenumbruch nach Breite (Zahl und Einheit bleiben zusammen)
function zeilen(x, y, text, o, p, breite, hoehe) {
  const h = hoehe || (o.size || 20) * 1.32, probe = txt(x, y, '', o, p), out = [];
  let z = '';
  for (const w of String(text).replace(/(\d) (?=(s|m|%|Stapel|Schaden|Leben)\b)/g, '$1\u00a0').split(' ')) {
    const t = z ? z + ' ' + w : w;
    probe.textContent = t;
    if (probe.getComputedTextLength() > breite && z) { out.push(z); z = w; } else z = t;
  }
  if (z) out.push(z);
  probe.remove();
  return out.map((s, i) => txt(x, y + i * h, s, o, p));
}
// Regel-Zeilen rechts: farbiges Quadrat, fette Zeile, leise Zeile
function regeln(x, y, liste, zeiten, col = C.purple, breite = 600, abstand = 128) {
  return liste.map(([kopf, text], i) => {
    const g = at(x, y + i * abstand);
    mk('rect', { x: 0, y: 6, width: 18, height: 18, fill: col }, g);
    txt(34, 24, kopf, { size: 27, w: 700 }, g);
    zeilen(34, 58, text, { size: 20, w: 500, fill: C.mute }, g, breite - 34);
    fade(g, Array.isArray(zeiten) ? zeiten[i] : zeiten + i * 420);
    return g;
  });
}
// Bühne mit Held und Puppen für Kampf-Szenen
function buehne({ x0 = 300, G = 640, s = 1.9, puppen = [], posen, farbe = C.ink, waffe = null, von = 60, bis = 860 }) {
  boden(von, bis, G, 60);
  const huelle = at(0, 0);
  const held = darsteller(x0, G, s, posen, farbe, huelle, { waffe, wfarbe: waffe === 'muskete' ? '#5a4632' : waffe === 'buch' ? farbe : C.ink });
  sicht(huelle.parentNode, 120, 380);
  const d = puppen.map(px => puppe(px, G, 1.7));
  d.forEach((q, i) => sicht(q.aussen.parentNode, 220 + i * 90, 380));
  const ctx = {
    x0, G, s, held, d, kipp: d.map(kippPlan), weg: [[0, 0, 0]], sicht: [[0, 1]],
    hand: (pose = 'zauber', dx = 0) => { const J = { zauber: [46, -87], ziel: [76, -84], hieb: [30, -90], stand: [14, -52] }[pose]; return [x0 + dx + J[0] * s, G + J[1] * s]; },
    gehe(t, dx, dy = 0) { this.weg.push([t, dx, dy]); },
    halte(t) { const l = this.weg[this.weg.length - 1]; this.weg.push([t, l[1], l[2]]); },
    zurueck(t) { const l = this.weg[this.weg.length - 1]; this.weg.push([t, l[1], l[2]]); this.sicht.push([t, 1], [t + 120, 0]); this.weg.push([t + 130, l[1], l[2]], [t + 140, 0, 0]); this.sicht.push([t + 160, 0], [t + 320, 1]); held.pose('stand', t + 140); },
    fertig(ende) {
      fahrt(held.g, [...this.weg].sort((a, b) => a[0] - b[0]), ende, 'ease-in-out');
      plan(held.g.parentNode, this.sicht, ende);
      held.fertig(ende);
      this.kipp.forEach(k => k.fertig(ende));
    },
  };
  return ctx;
}

// ============================================================================================================================
// Kapitel I: Dein Held
// ============================================================================================================================
function erschaffung() {
  const ENDE = 8600;
  marker('In drei Schritten zum Helden');
  const X = [290, 800, 1310], W = 400, H = 420, Y = 170;
  const titel = [['Klasse', 'wählst du'], ['Waffe', 'gehört zur Klasse'], ['Element', 'wird einmal gewürfelt']];
  const karten = X.map((x, i) => {
    const g = card(x - W / 2, Y, W, H);
    mk('rect', { x: 0, y: 0, width: 50, height: 50, fill: C.ink }, g);
    txt(25, 35, String(i + 1), { size: 28, w: 700, fill: '#fff', anchor: 'middle' }, g);
    txt(70, 36, titel[i][0], { size: 30, w: 700 }, g);
    txt(W / 2, H - 28, titel[i][1], { size: 21, w: 500, fill: C.mute, anchor: 'middle' }, g);
    return g;
  });
  pop(karten[0], 200);
  // 1: vier Klassen im Raster, der Rahmen springt und bleibt auf dem Krieger
  const pos = KL.map((k, i) => [W / 2 + (i % 2 ? 80 : -80), 140 + Math.floor(i / 2) * 120]);
  KL.forEach((k, i) => {
    const [cx, cy] = pos[i];
    zeichen(cx, cy - 12, 64, k.K.zeichen, k.K.farbe, { linie: true }, karten[0]);
    txt(cx, cy + 44, k.K.titel, { size: 18, w: 600, anchor: 'middle' }, karten[0]);
  });
  const rahmen = at(pos[0][0], pos[0][1], karten[0]);
  mk('rect', { x: -70, y: -58, width: 140, height: 116, fill: 'rgba(122,60,240,.08)', stroke: C.purple, 'stroke-width': 4 }, rahmen);
  const seq = [0, 1, 2, 3, 1, 0], T = 300, t0 = 700;
  plan(rahmen.parentNode, [[0, 0], [t0, 0], [t0 + 120, 1]], ENDE);
  plan(rahmen, seq.map((v, i) => [t0 + i * T, `translate(${pos[v][0] - pos[0][0]}px,${pos[v][1] - pos[0][1]}px)`]), ENDE, 'transform');
  const wahl = KL[0];
  // 2: Waffe der Klasse
  dashArrow(`M${X[0] + W / 2 + 10},${Y + 200} L${X[1] - W / 2 - 14},${Y + 200}`, 2300);
  pop(karten[1], 2500);
  zeichen(W / 2, 170, 120, WAFFEN_TEXT[wahl.waffe].zeichen, C.ink, { linie: true, dicke: 1.6 }, karten[1]);
  txt(W / 2, 290, waffeTitel(wahl.id, wahl.waffe), { size: 30, w: 700, anchor: 'middle' }, karten[1]);
  // 3: Element wird gewürfelt: Namen laufen durch und bleiben stehen
  dashArrow(`M${X[1] + W / 2 + 10},${Y + 200} L${X[2] - W / 2 - 14},${Y + 200}`, 3200);
  pop(karten[2], 3400);
  const wuerfel = at(W / 2, 170, karten[2]);
  mk('rect', { x: -62, y: -62, width: 124, height: 124, fill: '#fff', stroke: C.ink, 'stroke-width': 3 }, wuerfel);
  an(wuerfel, [{ transform: 'rotate(-200deg) scale(.6)' }, { transform: 'rotate(-30deg) scale(1)', offset: .7 }, { transform: 'rotate(0deg) scale(1)' }], { delay: 3500, duration: 1500 });
  const ziel = EL.findIndex(e => e.id === 'dunkelblitz') >= 0 ? EL.findIndex(e => e.id === 'dunkelblitz') : 0;
  const lauf = [0, 1, 2, 3, 4, 5, 0, 2, 4, ziel].map(i => i % EL.length), zt = [];
  let tt = 3600, warte = 140;
  const bilder = lauf.map((i, k) => {
    const g = at(0, 0, wuerfel);
    zeichen(0, 0, 70, EZ[EL[i].id], EL[i].c, {}, g);
    const n = at(0, 0, karten[2]);
    txt(W / 2, 290, EL[i].n, { size: 28, w: 700, anchor: 'middle', fill: EL[i].c }, n);
    zt.push(tt); tt += warte; warte *= 1.16;
    return [g, n];
  });
  nacheinander(bilder.map(b => b[0]), zt, ENDE);
  nacheinander(bilder.map(b => b[1]), zt, ENDE);
  const fest = tt + 200;
  pop(tag(X[2], Y + H + 44, 'bleibt für immer'), fest);
  // Ergebnis
  const ergebnis = pill(800, 720, 'Dein Held steht fest', C.purple, { size: 34, sh: 'rgba(122,60,240,.28)' });
  pop(ergebnis, fest + 500, 520);
  pop(check(1072, 720), fest + 900);
  fade(txt(800, 820, `${wahl.K.titel} · ${waffeTitel(wahl.id, wahl.waffe)} · ${EL[ziel].n}`, { size: 24, w: 600, fill: C.mute, anchor: 'middle' }), fest + 1100);
  return ENDE;
}

function lebenSchild() {
  const ENDE = 9400;
  marker('Leben und Schild');
  const BX = 110, BY = 170, PX = 900 / (HELD.leben + HELD.schild), LW = HELD.leben * PX, SW = HELD.schild * PX;
  const balkenG = at(0, 0);
  mk('rect', { x: BX, y: BY, width: LW + SW, height: 56, fill: C.track, stroke: '#d6dbe4', 'stroke-width': 2 }, balkenG);
  const leben = mk('rect', { x: BX, y: BY, width: LW, height: 56, fill: C.green }, balkenG);
  const schild = mk('rect', { x: BX + LW, y: BY, width: SW, height: 56, fill: '#5b8bd6' }, balkenG);
  txt(BX, BY + 92, `Leben ${HELD.leben}`, { size: 22, w: 700 }, balkenG);
  txt(BX + LW, BY + 92, `Schild ${HELD.schild}`, { size: 22, w: 700, fill: '#3b6bb6' }, balkenG);
  sicht(balkenG.parentNode, 200);
  leben.style.transformOrigin = '0 50%'; schild.style.transformOrigin = '0 50%';
  // Bühne: Held und Gegner
  const G = 660;
  boden(100, 1000, G, 100);
  const held = darsteller(330, G, 1.9, ['stand', 'parade'], C.ink, null, { waffe: 'schwert' });
  sicht(held.g.parentNode, 200, 380);
  const gegner = darsteller(600, G, 1.9, ['stand', 'hieb', 'schlag'], C.mute, null, { waffe: 'schwert' });
  const gp = gegner.g.parentNode; gp.setAttribute('transform', 'translate(600 660) scale(-1 1)'); gp.style.transformBox = 'view-box'; gp.style.transformOrigin = '0 0';
  fade(gegner.g, 300, 380, 0);
  const treffer = [1200, 1900, 2600], wert = [30, 10, 0];
  treffer.forEach((t, i) => {
    gegner.pose('hieb', t - 250); gegner.pose('schlag', t); gegner.pose('stand', t + 300);
    funke(370, G - 130, t, C.red, 40);
    zahlFliegt(300, G - 240, '−20', t, C.red, 32);
  });
  held.pose('parade', 950); held.pose('stand', 2900);
  gegner.fertig(ENDE); held.fertig(ENDE);
  plan(schild, [[0, 'scaleX(1)'], ...treffer.flatMap((t, i) => [[t, `scaleX(${(i ? wert[i - 1] : HELD.schild) / HELD.schild})`], [t + 160, `scaleX(${wert[i] / HELD.schild})`]]),
    [4600, 'scaleX(0)'], [7000, 'scaleX(1)']], ENDE, 'transform');
  plan(leben, [[0, 'scaleX(1)'], [2600, 'scaleX(1)'], [2760, `scaleX(${(HELD.leben - 10) / HELD.leben})`]], ENDE, 'transform');
  pop(tag(BX + LW + SW / 2, BY - 22, 'fängt zuerst ab', null, 20), 1300);
  // Ruhe, dann lädt der Schild
  const uhr = abklingKreis(BX + LW + SW + 70, BY + 28, 26, 3100, 1500, C.ink);
  sicht(uhr.parentNode, 3000, 200);
  pop(tag(BX + LW + SW + 70, BY + 92, `${HELD.schildPause} s Ruhe`, null, 20), 3200);
  pop(pill(BX + LW + SW / 2, BY + 150, `+${HELD.schildRate} je Sekunde`, '#5b8bd6', { size: 22 }), 4700);
  pop(tag(BX + LW / 2, BY + 150, HELD.lebenNach > 0 ? `+${zahl(HELD.lebenNach)} je Sekunde` : 'heilt nicht von selbst', null, 20), 7300);
  // Regeln rechts
  regeln(1080, 330, [
    ['Schild fängt ab', 'Erst wenn er leer ist, sinkt das Leben'],
    [`Nach ${HELD.schildPause} s Ruhe lädt er`, `${HELD.schildRate} je Sekunde, leer bis voll gut ${Math.floor(HELD.schild / HELD.schildRate)} s`],
    [HELD.lebenNach > 0 ? 'Leben lädt langsam' : 'Leben bleibt weg', HELD.lebenNach > 0 ? `${zahl(HELD.lebenNach)} je Sekunde` : 'Heilung nur durch Ulti, Blut oder einen Aufstieg'],
    ['Gefallen?', `Kurz danach geht es weiter, ${SCHUTZ_WIEDERKEHR} s geschützt`],
  ], [1400, 4800, 7400, 8100], '#5b8bd6', 460, 132);
  return ENDE;
}

function stufen() {
  const ENDE = 9000;
  marker('Erfahrung und Stufen');
  const G = 650;
  const b = buehne({ x0: 200, G, s: 1.7, puppen: [430], posen: ['stand', 'hieb', 'schlag', 'jubel'], waffe: 'schwert', von: 80, bis: 640 });
  const hits = [700, 1150, 1600, 2050, 2500];
  hits.forEach((t, i) => {
    b.held.pose(i % 2 ? 'schlag' : 'hieb', t - 80);
    hiebBogen(330, G - 110, 70, t, C.ink, i % 2 ? 40 : -70, i % 2 ? -70 : 40);
    stoss(b.d[0], t + 40, 14);
    zahlFliegt(430 + 30, G - 200, '+ Erfahrung', t + 60, C.purple, 22);
  });
  b.gehe(500, 0, 0); b.gehe(650, 90, 0); b.halte(2700);
  b.held.pose('stand', 2700);
  // Erfahrungs-Balken füllt sich, Aufstieg
  const XB = 100, YB = 760;
  txt(XB, YB - 14, 'Erfahrung', { size: 20, w: 600, fill: C.mute });
  const f = balken(XB, YB, 520, 30, C.purple);
  plan(f, [[0, 'scaleX(0)'], ...hits.map((t, i) => [t + 300, `scaleX(${(i + 1) / hits.length})`]), [3000, 'scaleX(1)'], [3100, 'scaleX(0)']], ENDE, 'transform');
  const auf = 3100;
  b.held.pose('jubel', auf); b.held.pose('stand', auf + 1600);
  const saeule = at(290, G);
  for (let i = 0; i < 7; i++) mk('line', { x1: -60 + i * 20, y1: 0, x2: -60 + i * 20, y2: -260 - (i % 2) * 40, stroke: C.y, 'stroke-width': 6 }, saeule);
  an(saeule, [{ opacity: 0, transform: 'scaleY(.2)' }, { opacity: 1, transform: 'scaleY(1)', offset: .3 }, { opacity: 0, transform: 'scaleY(1.1)' }], { delay: auf, duration: 1300 });
  saeule.style.transformOrigin = '50% 100%';
  pop(pill(290, 300, 'Stufe 2', C.purple, { size: 30, sh: 'rgba(122,60,240,.28)' }), auf + 150);
  pop(tag(290, 370, 'Leben und Schild voll', null, 20), auf + 500);
  b.fertig(ENDE);
  // Treppe: Erfahrung bis zur nächsten Stufe (zustand.js noetig)
  const TX = 760, TY = 800, SB = 150, SH = 96;
  for (let s = 1; s <= 5; s++) {
    const g = at(TX + (s - 1) * SB, TY - s * SH);
    mk('rect', { x: 0, y: 0, width: SB, height: s * SH, fill: s === 1 ? '#f2eefe' : '#fff', stroke: C.node, 'stroke-width': 2 }, g);
    txt(SB / 2, 40, `Stufe ${s}`, { size: 24, w: 700, anchor: 'middle' }, g);
    if (s > 1) { const n = at(SB / 2, 76, g); txt(0, 0, '+' + noetig(s - 1), { size: 24, w: 700, fill: C.purple, anchor: 'middle' }, n); pop(n, 4100 + s * 260, 360); }
    fade(g, 3800 + s * 260, 360);
  }
  fade(txt(TX, TY + 44, 'Lila: so viel Erfahrung braucht es von der Stufe davor', { size: 20, w: 500, fill: C.mute }), 5500);
  regeln(760, 170, [
    ['Erfahrung gibt es für Schaden', 'an Gegnern, dazu für jeden besiegten Gegner; an Strohpuppen ein Viertel'],
  ], [5900], C.purple, 760, 120);
  return ENDE;
}

// ============================================================================================================================
// Kapitel II: Steuerung
// ============================================================================================================================
function bewegen() {
  const ENDE = 9200;
  marker('Bewegen');
  // Tasten links
  const T = {
    w: taste(220, 260, 'W'), a: taste(150, 330, 'A'), s: taste(220, 330, 'S'), d: taste(290, 330, 'D'),
    um: taste(170, 440, 'Umschalt', { w: 150, size: 20 }), x: taste(290, 440, 'X'), c: taste(360, 440, 'C'),
    sp: taste(250, 540, 'Leertaste', { w: 300, size: 20 }),
  };
  Object.values(T).forEach((k, i) => pop(k.g, 150 + i * 60, 300));
  // Bühne rechts
  const G = 660;
  boden(500, 1540, G, 100);
  const held = darsteller(560, G, 1.8, ['stand', 'lauf', 'sprung', 'rutsch', 'gehen'], C.ink);
  sicht(held.g.parentNode, 200, 380);
  const weg = [[0, 0, 0]], schritte = [];
  const schritt = (t, text) => schritte.push([t, text]);
  // laufen
  schritt(700, 'WASD: laufen'); T.w.druecken(700, 1000); T.d.druecken(700, 1000);
  held.pose('lauf', 700); weg.push([700, 0, 0], [1700, 136, 0]);
  // rennen
  schritt(1800, 'Umschalt halten: rennen'); T.um.druecken(1800, 1100); T.w.druecken(1800, 1100);
  weg.push([2800, 357, 0]); tempoStriche(560 + 260, G - 40, 2000, 700); tempoStriche(560 + 330, G - 40, 2400, 500);
  // springen, Doppelsprung
  schritt(3000, 'Leertaste: springen'); T.sp.druecken(3000, 300);
  held.pose('sprung', 3000); weg.push([3000, 357, 0], [3350, 400, -120]);
  schritt(3500, 'In der Luft noch einmal: Doppelsprung'); T.sp.druecken(3500, 300);
  weg.push([3500, 416, -125], [3900, 459, -230]);
  // Luft-Dash
  schritt(4300, 'In der Luft Umschalt: Dash'); T.um.druecken(4300, 300);
  weg.push([4300, 476, -225], [4600, 646, -210]); tempoStriche(560 + 630, G - 230, 4350, 500, C.purple);
  pop(tag(1150, 600, 'einmal je Sprung', null, 20), 4500);
  weg.push([5100, 697, 0]);
  held.pose('stand', 5100);
  // Slide
  schritt(5400, 'C: Slide aus dem Lauf'); T.c.druecken(5400, 400);
  held.pose('rutsch', 5400); weg.push([5400, 697, 0], [6100, 765, 0]); held.pose('stand', 6150);
  // Gehen
  schritt(6500, 'X: gehen ein und aus'); T.x.druecken(6500, 350);
  held.pose('gehen', 6500); weg.push([6500, 765, 0], [7900, 808, 0]); held.pose('stand', 7900);
  fahrt(held.g, weg, ENDE, 'ease-in-out');
  held.fertig(ENDE);
  // Beschriftung oben: was gerade passiert
  const caps = schritte.map(([, s]) => { const g = pill(1020, 210, s, C.purple, { size: 26, sh: 'rgba(122,60,240,.28)' }); return g.parentNode; });
  nacheinander(caps, schritte.map(s => s[0]), ENDE);
  const mh = at(0, 0);
  txt(250, 640, 'Maus: Kamera drehen', { size: 19, w: 600, fill: C.mute, anchor: 'middle' }, mh);
  txt(250, 668, 'Mausrad: näher oder weiter weg', { size: 19, w: 600, fill: C.mute, anchor: 'middle' }, mh);
  fade(mh, 900);
  return ENDE;
}

function kaempfen() {
  const ENDE = 9400;
  marker('Kämpfen');
  const M = maus(230, 360, 1.25);
  pop(M.g, 150);
  const K = ['Q', 'E', 'R', 'F'].map((k, i) => taste(110 + i * 80, 590, k));
  K.forEach((k, i) => pop(k.g, 300 + i * 70, 300));
  txt(110 - 32, 670, 'Fähigkeiten', { size: 18, w: 600, fill: C.mute });
  txt(350 - 32, 670, 'Ulti', { size: 18, w: 600, fill: C.mute });
  const b = buehne({ x0: 640, G: 700, s: 1.8, puppen: [940, 1100, 1260], posen: ['stand', 'hieb', 'schlag', 'duck', 'ziel', 'zauber', 'jubel'], waffe: 'schwert', von: 520, bis: 1540 });
  const schritte = [];
  // angreifen
  schritte.push([500, 'Linke Maus: angreifen']);
  b.gehe(500, 0); b.gehe(750, 160);
  [750, 1050, 1350].forEach((t, i) => { M.links(t, 200); b.held.pose(i % 2 ? 'schlag' : 'hieb', t); hiebBogen(640 + 160 + 60, 700 - 110, 70, t + 30, C.ink, i % 2 ? 40 : -70, i % 2 ? -70 : 40); stoss(b.d[0], t + 80, 14); });
  // aufladen
  schritte.push([1800, 'Halten: aufladen, loslassen: starker Schlag']);
  M.links(1800, 1100); b.held.pose('duck', 1800);
  const lade = at(640 + 160, 700 - 80);
  mk('rect', { x: -70, y: -70, width: 140, height: 140, fill: 'none', stroke: C.purple, 'stroke-width': 4 }, lade);
  an(lade, [{ opacity: 0, transform: 'scale(1.6) rotate(45deg)' }, { opacity: 1, transform: 'scale(.7) rotate(45deg)', offset: .9 }, { opacity: 0, transform: 'scale(.6) rotate(45deg)' }], { delay: 1800, duration: 1150, easing: 'linear' });
  b.held.pose('schlag', 2900);
  hiebBogen(640 + 160 + 40, 700 - 90, 130, 2920, C.purple, -80, 60);
  stoss(b.d[0], 2980, 26); stoss(b.d[1], 3040, 18);
  b.held.pose('stand', 3300); b.halte(3300); b.gehe(3600, 0);
  // zielen
  schritte.push([3800, 'Rechte Maus: zielen']);
  M.rechts(3800, 1000);
  const kreuz = at(1100, 700 - 120);
  for (const [a, c] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) mk('line', { x1: a * 16, y1: c * 16, x2: a * 40, y2: c * 40, stroke: C.red, 'stroke-width': 5 }, kreuz);
  mk('rect', { x: -4, y: -4, width: 8, height: 8, fill: C.red }, kreuz);
  an(kreuz, [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)', offset: .2 }, { opacity: 1, transform: 'scale(1)', offset: .85 }, { opacity: 0, transform: 'scale(1)' }], { delay: 3800, duration: 1100 });
  // Fähigkeiten
  schritte.push([5000, 'Q, E, R: Fähigkeiten der Klasse']);
  [0, 1, 2].forEach(i => { K[i].druecken(5000 + i * 300, 300); const k = abklingKreis(1150 + i * 90, 830, 30, 5050 + i * 300, 1700 - i * 300, C.purple); sicht(k.parentNode, 5000 + i * 300, 200); });
  b.held.pose('zauber', 5000); b.held.pose('stand', 5900);
  pop(tag(1240, 770, 'Kreise zeigen die Abklingzeit', null, 18), 5600);
  // Ulti
  schritte.push([7000, 'F: Ulti, lädt durch Schaden']);
  K[3].druecken(7000, 400);
  einfrieren(520, 150, 1040, 610, 7050, 1000);
  b.held.pose('jubel', 7050); b.held.pose('schlag', 7900);
  ring(640 + 60, 700, 520, 8000, C.purple, 700);
  b.d.forEach((d, i) => b.kipp[i].um(8050 + i * 70, 82, 700));
  b.fertig(ENDE);
  const caps = schritte.map(([, s]) => pill(1040, 225, s, C.purple, { size: 26, sh: 'rgba(122,60,240,.28)' }).parentNode);
  nacheinander(caps, schritte.map(s => s[0]), ENDE);
  // weitere Tasten
  const T2 = [['T', 'zum Kontrollpunkt'], ['Esc', 'Maus frei']];
  T2.forEach(([k, s], i) => {
    const kt = taste(110 + i * 270, 800, k, { w: k.length > 1 ? 76 : 64, size: 22 });
    const tx = txt(110 + i * 270 + (k.length > 1 ? 52 : 46), 808, s, { size: 19, w: 600 });
    fade(kt.g, 7600 + i * 200); fade(tx, 7700 + i * 200);
  });
  return ENDE;
}

// ============================================================================================================================
// Kapitel III: Klassen
// ============================================================================================================================
function vierKlassen() {
  const ENDE = 7200;
  marker('Vier Klassen');
  const gruppen = [['Nahkampf', KL.filter(k => NAH.has(k.waffe)), 90], ['Auf Distanz', KL.filter(k => !NAH.has(k.waffe)), 815]];
  gruppen.forEach(([name, liste, gx], gi) => {
    const box = card(gx, 140, 695, 700, null, { flat: true, fill: '#f4f6f9', stroke: '#e3e7ee' });
    sicht(box.parentNode, 150 + gi * 200, 380);
    pop(tag(gx + 120, 140, name, null, 22), 400 + gi * 200);
    liste.forEach((k, i) => {
      const x = gx + 25 + i * 335, g = card(x, 190, 310, 620, null, { stroke: k.K.farbe, sw: 3 });
      zeichen(155, 80, 84, k.K.zeichen, k.K.farbe, { linie: true }, g);
      txt(155, 172, k.K.titel, { size: 34, w: 700, anchor: 'middle' }, g);
      zeilen(155, 206, k.K.rolle, { size: 19, w: 500, fill: C.mute, anchor: 'middle' }, g, 270);
      mk('line', { x1: 30, y1: 250, x2: 280, y2: 250, stroke: '#e3e7ee', 'stroke-width': 2 }, g);
      txt(155, 290, waffeTitel(k.id, k.waffe), { size: 24, w: 700, anchor: 'middle', fill: k.K.farbe }, g);
      figur(155, 520, 1.7, k.waffe === 'muskete' ? 'ziel' : k.waffe === 'buch' ? 'zauber' : 'hieb', C.ink, g, { waffe: k.waffe, wfarbe: k.waffe === 'buch' ? k.K.farbe : undefined });
      ['Q', 'E', 'R', 'F'].forEach((q, j) => {
        mk('rect', { x: 48 + j * 56, y: 556, width: 44, height: 40, fill: j === 3 ? C.purple : '#fff', stroke: j === 3 ? C.purple : C.ink, 'stroke-width': 2.5 }, g);
        txt(70 + j * 56, 584, q, { size: 20, w: 700, anchor: 'middle', fill: j === 3 ? '#fff' : C.ink }, g);
      });
      pop(g, 700 + gi * 500 + i * 220, 460);
    });
  });
  pop(pill(800, 872, 'je Klasse eine Waffe, drei Fähigkeiten und eine Ulti', '#151515', { fg: C.y, size: 22 }), 2600);
  return ENDE;
}

// Fähigkeiten-Vorführungen (Bühne links). ctx aus buehne(), t Start in ms, f Farbe der Wirkung
const VORF = {
  hieb(b, t, f) {
    b.gehe(t, 0); b.held.pose('lauf', t); b.gehe(t + 250, 110);
    [250, 550, 850].forEach((dt, i) => { b.held.pose(i % 2 ? 'schlag' : 'hieb', t + dt); hiebBogen(b.x0 + 110 + 50, b.G - 115, 72, t + dt + 20, C.ink, i % 2 ? 40 : -70, i % 2 ? -70 : 40); stoss(b.d[0], t + dt + 60, 14); });
    b.halte(t + 1150); b.zurueck(t + 1200);
  },
  kugel(b, t, f) {
    b.held.pose('zauber', t);
    geschoss(b.hand('zauber'), b.d[0].rumpf, t + 80, 280, f, 14);
    funke(...b.d[0].rumpf, t + 360, f); stoss(b.d[0], t + 360, 14);
    geschoss(b.hand('zauber'), [b.d[1].x, b.G - 10], t + 700, 520, f, 24, 120);
    ring(b.d[1].x, b.G, 150, t + 1220, f, 600);
    stoss(b.d[1], t + 1240, 16); stoss(b.d[2], t + 1280, 12);
    b.held.pose('stand', t + 1500);
  },
  schuss(b, t, f) {
    b.held.pose('ziel', t);
    strich(`M${b.hand('ziel')[0]},${b.hand('ziel')[1]} L${b.d[0].rumpf[0]},${b.d[0].rumpf[1] - 10}`, t + 120, C.ink, 3, 90, 200);
    funke(b.d[0].rumpf[0], b.d[0].rumpf[1] - 10, t + 220, C.orange); stoss(b.d[0], t + 220, 16);
    const k = abklingKreis(b.x0, b.G - 250, 24, t + 400, 1100, C.ink); plan(k.parentNode, [[0, 0], [t + 380, 0], [t + 500, 1], [t + 1500, 1], [t + 1700, 0]], 10400);
    b.held.pose('stand', t + 600);
  },
  sturm(b, t, f) {
    b.held.pose('lauf', t); b.gehe(t, 0); b.gehe(t + 380, 430);
    tempoStriche(b.x0 + 260, b.G - 40, t + 120, 450, f);
    stoss(b.d[0], t + 170, 20); stoss(b.d[1], t + 300, 20);
    b.held.pose('stand', t + 420); b.halte(t + 950); b.zurueck(t + 1000);
  },
  konter(b, t, f) {
    b.held.pose('parade', t);
    const sch = at(b.x0 + 70, b.G - 120);
    mk('path', { d: 'M-10,-80 A90,90 0 0 1 -10,80', fill: 'none', stroke: f, 'stroke-width': 7 }, sch);
    an(sch, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)', offset: .15 }, { opacity: 1, offset: .55 }, { opacity: 0, transform: 'scale(1.1)' }], { delay: t, duration: 1100 });
    an(b.d[0].aussen, [{ transform: 'translate(0px,0px)' }, { transform: 'translate(-110px,0px)', offset: .4 }, { transform: 'translate(-110px,0px)', offset: .6 }, { transform: 'translate(0px,0px)' }], { delay: t + 150, duration: 900, composite: 'add' });
    funke(b.x0 + 78, b.G - 125, t + 520, C.red, 40);
    b.held.pose('schlag', t + 620); hiebBogen(b.x0 + 90, b.G - 110, 80, t + 640, f, -70, 50);
    b.kipp[0].um(t + 700, 80, 600);
    zahlFliegt(b.d[0].x, b.d[0].kopf[1] - 20, String(FAEHIG.konter.schaden), t + 700, C.orange);
    b.held.pose('stand', t + 1200);
  },
  sprung(b, t, f) {
    b.held.pose('duck', t); b.held.pose('sprung', t + 220);
    b.gehe(t + 220, 0); b.gehe(t + 520, 160, -150); b.gehe(t + 820, 290, 0);
    b.held.pose('schlag', t + 800);
    ring(b.x0 + 320, b.G, 170, t + 830, f, 650);
    b.kipp[0].um(t + 850, -80, 700); b.kipp[1].um(t + 880, 80, 700);
    zahlFliegt(b.x0 + 330, b.G - 250, String(FAEHIG.sprungschlag.schaden), t + 860, C.orange);
    b.held.pose('stand', t + 1150); b.halte(t + 1250); b.zurueck(t + 1300);
  },
  schatten(b, t, f) {
    b.sicht.push([t, 1], [t + 120, 0]);
    b.gehe(t + 130, 0); b.gehe(t + 140, b.d[1].x - b.x0 + 70);
    b.sicht.push([t + 160, 0], [t + 280, 1]);
    b.held.pose('hieb', t + 280); b.held.pose('schlag', t + 450);
    funke(b.d[1].rumpf[0] + 10, b.d[1].rumpf[1], t + 470, f); stoss(b.d[1], t + 470, -14);
    const k = tag(b.d[1].x, b.G - 260, 'nächster kritisch', null, 18); pop(k, t + 560); aus(k.parentNode, t + 1500, 200);
    b.halte(t + 1150); b.zurueck(t + 1200);
  },
  schnitt(b, t, f) {
    b.held.pose('lauf', t); b.gehe(t, 0); b.gehe(t + 250, 110);
    b.held.pose('hieb', t + 250); b.held.pose('schlag', t + 420);
    strich(`M${b.d[0].x - 40},${b.G - 190} L${b.d[0].x + 40},${b.G - 70}`, t + 440, C.red, 7, 120, 300);
    for (let i = 0; i < 5; i++) {
      const tr = at(b.d[0].x - 16 + i * 8, b.G - 110);
      mk('rect', { x: -4, y: -6, width: 8, height: 12, fill: '#c8102e' }, tr);
      an(tr, [{ opacity: 0, transform: 'translate(0px,0px)' }, { opacity: 1, offset: .1 }, { opacity: 1, transform: 'translate(0px,100px)', offset: .9 }, { opacity: 0, transform: 'translate(0px,108px)' }], { delay: t + 520 + i * 150, duration: 700, easing: 'ease-in' });
    }
    const k = tag(b.d[0].x, b.G + 46, 'Blutung 6 s', null, 18); pop(k, t + 600); aus(k.parentNode, t + 1600, 200);
    b.halte(t + 1150); b.zurueck(t + 1200);
  },
  verbergen(b, t, f) {
    b.sicht.push([t, 1], [t + 200, .22]);
    b.held.pose('lauf', t + 200); b.gehe(t + 200, 0); b.gehe(t + 650, 110);
    tempoStriche(b.x0 + 80, b.G - 40, t + 250, 450, C.mute);
    b.held.pose('schlag', t + 660); b.sicht.push([t + 650, .22], [t + 700, 1]);
    funke(...b.d[0].rumpf, t + 690, f); stoss(b.d[0], t + 690, 18);
    zahlFliegt(b.d[0].x, b.d[0].kopf[1] - 20, '×2', t + 700, C.purple, 40);
    b.held.pose('stand', t + 1000); b.halte(t + 1150); b.zurueck(t + 1200);
  },
  gezielt(b, t, f) {
    b.held.pose('ziel', t);
    const [hx, hy] = b.hand('ziel'), y2 = b.d[0].rumpf[1] - 10;
    const lin = mk('path', { d: `M${hx},${hy} L840,${y2}`, fill: 'none', stroke: C.purple, 'stroke-width': 3, 'stroke-dasharray': '10 9' });
    an(lin, [{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { delay: t + 60, duration: 700 });
    strich(`M${hx},${hy} L850,${y2}`, t + 700, f, 7, 120, 260);
    b.d.forEach((d, i) => { funke(d.x, y2, t + 760 + i * 40, C.orange); stoss(d, t + 760 + i * 40, 18); });
    zahlFliegt(b.d[1].x, b.d[1].kopf[1] - 20, String(FAEHIG.gezielt.schaden), t + 800, C.orange);
    b.held.pose('stand', t + 1300);
  },
  streu(b, t, f) {
    b.held.pose('ziel', t);
    const [hx, hy] = b.hand('ziel');
    for (let i = 0; i < 7; i++) strich(`M${hx},${hy} L${hx + 230},${hy - 66 + i * 22}`, t + 140, i % 2 ? f : C.ink, 3, 120, 160);
    stoss(b.d[0], t + 260, 46, 520);
    funke(...b.d[0].rumpf, t + 260, C.orange);
    b.held.pose('stand', t + 1100);
  },
  nagel(b, t, f) {
    b.held.pose('ziel', t);
    const [hx, hy] = b.hand('ziel'), d = b.d[1];
    strich(`M${hx},${hy} L${d.x},${d.rumpf[1]}`, t + 120, C.ink, 3, 120, 200);
    funke(...d.rumpf, t + 240, C.orange);
    const pins = at(d.x, b.G - 4);
    for (const [a, c] of [[-1, 1], [1, 1]]) mk('line', { x1: a * 50, y1: -40 * c, x2: -a * 50, y2: 10 * c, stroke: f, 'stroke-width': 6, 'stroke-linecap': 'round' }, pins);
    an(pins, [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)', offset: .1 }, { opacity: 1, offset: .9 }, { opacity: 0 }], { delay: t + 300, duration: 1300 });
    for (let i = 0; i < 6; i++) stoss(d, t + 320 + i * 180, i % 2 ? -5 : 5, 150);
    const k = tag(d.x, b.G + 46, 'hält 2,5 s', null, 18); pop(k, t + 400); aus(k.parentNode, t + 1600, 200);
    b.held.pose('stand', t + 1200);
  },
  kette(b, t, f) {
    b.held.pose('zauber', t);
    const Q = ELV.schwarzfeuer?.E.zauber.q || { schaden: 22, faktor: 0.7 };
    let a = b.hand('zauber'), s = Q.schaden;
    b.d.forEach((d, i) => {
      strich(`M${a[0]},${a[1]} L${d.rumpf[0]},${d.rumpf[1]}`, t + 100 + i * 170, f, 6, 110, 300);
      funke(...d.rumpf, t + 210 + i * 170, f); stoss(d, t + 210 + i * 170, 14);
      zahlFliegt(d.x, d.kopf[1] - 20, String(Math.round(s)), t + 220 + i * 170, C.orange, 30);
      a = d.rumpf; s *= Q.faktor;
    });
    b.held.pose('stand', t + 1100);
  },
  glutring(b, t, f) {
    b.held.pose('jubel', t);
    ring(b.x0, b.G, 260, t + 120, f, 760, .3);
    ring(b.x0, b.G, 200, t + 220, f, 700, .3);
    stoss(b.d[0], t + 450, 24);
    zahlFliegt(b.d[0].x, b.d[0].kopf[1] - 20, String(ELV.schwarzfeuer?.E.zauber.e.schaden ?? 20), t + 460, C.orange, 30);
    b.held.pose('stand', t + 1000);
  },
  strahl(b, t, f) {
    b.held.pose('zauber', t);
    const [hx, hy] = b.hand('zauber'), [ax, ay] = b.d[0].rumpf, [cx, cy] = b.d[2].rumpf;
    const L = Math.hypot(cx - hx, cy - hy), w0 = Math.atan2(ay - hy, ax - hx) * 180 / Math.PI, w1 = Math.atan2(cy - hy, cx - hx) * 180 / Math.PI;
    const g = mk('g', {});
    g.style.transformBox = 'view-box'; g.style.transformOrigin = `${hx}px ${hy}px`;
    mk('line', { x1: hx, y1: hy, x2: hx + L, y2: hy, stroke: f, 'stroke-width': 14, 'stroke-linecap': 'round', opacity: .85 }, g);
    mk('line', { x1: hx, y1: hy, x2: hx + L, y2: hy, stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    an(g, [{ opacity: 0, transform: `rotate(${w0}deg) scaleX(.2)` }, { opacity: 1, transform: `rotate(${w0}deg) scaleX(${Math.hypot(ax - hx, ay - hy) / L})`, offset: .12 }, { opacity: 1, transform: `rotate(${w1}deg) scaleX(1)`, offset: .88 }, { opacity: 0, transform: `rotate(${w1}deg) scaleX(1)` }], { delay: t + 100, duration: 1300, easing: 'linear' });
    b.d.forEach((d, i) => { funke(...d.rumpf, t + 260 + i * 450, f, 28); stoss(d, t + 260 + i * 450, 10); });
    b.held.pose('stand', t + 1450);
  },
  // Ultis
  unbeugsam(b, t, f) {
    einfrieren(60, 120, 800, 640, t, 900);
    b.held.pose('jubel', t + 60);
    const aura = at(b.x0, b.G - 105);
    mk('rect', { x: -70, y: -130, width: 140, height: 260, fill: 'none', stroke: C.gold, 'stroke-width': 6 }, aura);
    an(aura, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1)', offset: .2 }, { opacity: .5, transform: 'scale(1.05)', offset: .6 }, { opacity: 1, transform: 'scale(1)', offset: .8 }, { opacity: 0 }], { delay: t + 200, duration: 1700 });
    zahlFliegt(b.x0, b.G - 270, '+25', t + 500, C.green, 36);
    b.held.pose('schlag', t + 950);
    welle(b, t + 980, f);
    b.held.pose('stand', t + 1600);
  },
  schattentanz(b, t, f) {
    einfrieren(60, 120, 800, 640, t, 900);
    const ziele = b.d.map(d => d.x - b.x0 - 60);
    ziele.forEach((dx, i) => {
      const tt = t + 300 + i * 330;
      b.sicht.push([tt - 60, 1], [tt - 20, 0], [tt + 10, 0], [tt + 60, 1]);
      b.gehe(tt - 15, i ? ziele[i - 1] : 0); b.gehe(tt, dx);
      b.held.pose(i % 2 ? 'schlag' : 'hieb', tt);
      funke(...b.d[i].rumpf, tt + 60, f); stoss(b.d[i], tt + 60, 14);
      zahlFliegt(b.d[i].x, b.d[i].kopf[1] - 20, 'krit', tt + 80, C.purple, 28);
    });
    b.halte(t + 1400); b.zurueck(t + 1450);
  },
  railgun(b, t, f) {
    einfrieren(60, 120, 800, 640, t, 900);
    b.held.pose('ziel', t + 60);
    const [hx, hy] = b.hand('ziel');
    for (let i = 0; i < 3; i++) {
      const r = at(hx, hy);
      mk('rect', { x: -40, y: -40, width: 80, height: 80, fill: 'none', stroke: f, 'stroke-width': 4, transform: 'rotate(45)' }, r);
      an(r, [{ opacity: 0, transform: 'scale(1.4)' }, { opacity: 1, offset: .3 }, { opacity: 0, transform: 'scale(.1)' }], { delay: t + 150 + i * 220, duration: 520 });
    }
    const st = at(hx, hy), sb = mk('rect', { x: 0, y: -11, width: 860 - hx, height: 22, fill: C.ink }, st);
    mk('rect', { x: 0, y: -4, width: 860 - hx, height: 8, fill: f }, st);
    sb.style.transformOrigin = '0 50%';
    an(st, [{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 1, transform: 'scaleX(1)', offset: .15 }, { opacity: 1, offset: .7 }, { opacity: 0, transform: 'scaleX(1)' }], { delay: t + 850, duration: 900 });
    st.style.transformOrigin = '0 50%';
    b.d.forEach((d, i) => b.kipp[i].um(t + 900 + i * 50, 80, 600));
    b.held.pose('stand', t + 1700);
  },
  schlund(b, t, f) {
    einfrieren(60, 120, 800, 640, t, 900);
    b.held.pose('zauber', t + 60);
    const m = b.d[1], loch = at(m.x, b.G - 120);
    mk('circle', { cx: 0, cy: 0, r: 70, fill: '#111' }, loch);
    mk('circle', { cx: 0, cy: 0, r: 70, fill: 'none', stroke: f, 'stroke-width': 6 }, loch);
    an(loch, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1)', offset: .3 }, { opacity: 1, transform: 'scale(1.1)', offset: .8 }, { opacity: 0, transform: 'scale(1.6)' }], { delay: t + 200, duration: 1300 });
    an(b.d[0].aussen, [{ transform: 'translate(0px,0px)' }, { transform: 'translate(70px,0px)', offset: .5 }, { transform: 'translate(70px,0px)', offset: .7 }, { transform: 'translate(0px,0px)' }], { delay: t + 400, duration: 1400, composite: 'add' });
    an(b.d[2].aussen, [{ transform: 'translate(0px,0px)' }, { transform: 'translate(-70px,0px)', offset: .5 }, { transform: 'translate(-70px,0px)', offset: .7 }, { transform: 'translate(0px,0px)' }], { delay: t + 400, duration: 1400, composite: 'add' });
    ring(m.x, b.G - 60, 300, t + 1150, f, 600, .6);
    zahlFliegt(m.x, b.G - 300, String(ELV.schwarzfeuer?.E.zauber.f.ausbruch ?? 75), t + 1170, C.orange, 36);
    b.d.forEach((d, i) => b.kipp[i].um(t + 1180, i === 0 ? -80 : 80, 500));
    b.held.pose('stand', t + 1700);
  },
};
// Klingenwelle: Bogen läuft nach vorn und wirft um
function welle(b, t, f) {
  const g = at(b.x0 + 70, b.G - 100);
  mk('path', { d: 'M-10,-90 Q40,0 -10,90', fill: 'none', stroke: f, 'stroke-width': 9, 'stroke-linecap': 'round' }, g);
  an(g, [{ opacity: 0, transform: 'translate(0px,0px)' }, { opacity: 1, offset: .1 }, { opacity: 1, transform: 'translate(560px,0px)', offset: .85 }, { opacity: 0, transform: 'translate(620px,0px)' }], { delay: t, duration: 700, easing: 'linear' });
  b.d.forEach((d, i) => b.kipp[i].um(t + 200 + i * 110, 80, 600));
}
const VORF_ID = { sturmschritt: 'sturm', konter: 'konter', sprungschlag: 'sprung', schattenschritt: 'schatten', tieferSchnitt: 'schnitt', verbergen: 'verbergen', gezielt: 'gezielt', streuladung: 'streu', festnageln: 'nagel', element_q: 'kette', element_e: 'glutring', strahl: 'strahl' };
const VORF_LINKS = { schwert: 'hieb', hammer: 'hieb', muskete: 'schuss', buch: 'kugel' };
const VORF_ULTI = { unbeugsam: 'unbeugsam', schattentanz: 'schattentanz', railgun: 'railgun', element: 'schlund' };

function klasse(k) {
  const ENDE = 10400, K = k.K, magier = K.ulti === 'element', fe = magier ? FARBE.schwarzfeuer : K.farbe;
  marker(K.titel, K.rolle);
  const b = buehne({ x0: 260, G: 660, s: 1.9, puppen: [520, 650, 780], posen: ['stand', 'lauf', 'hieb', 'schlag', 'duck', 'sprung', 'parade', 'ziel', 'zauber', 'jubel'], farbe: C.ink, waffe: k.waffe, von: 60, bis: 850 });
  // Zeilen rechts: Linke Maus, Q, E, R, F
  const zeilenDaten = [
    { taste: 'maus', titel: waffeTitel(k.id, k.waffe), text: LINKS[k.id] || WAFFEN_TEXT[k.waffe]?.text || '', vorf: VORF_LINKS[k.waffe] },
    ...K.kit.map((id, i) => {
      if (id === 'element_q' || id === 'element_e') {
        const n = MAGIER.schwarzfeuer[i], el = ELV.schwarzfeuer;
        return { taste: 'QER'[i], titel: 'Zauber des Elements', text: `kommt aus deinem Element, z. B. ${n} im Schwarzen Feuer`, cd: 'je Element', vorf: VORF_ID[id] };
      }
      const F = FAEHIG[id] || { titel: id, text: '' };
      return { taste: 'QER'[i], titel: F.titel, text: F.text, cd: F.abkling ? F.abkling + ' s' : null, vorf: VORF_ID[id] };
    }),
    magier
      ? { taste: 'F', titel: 'Ulti des Elements', text: `z. B. ${MAGIER.schwarzfeuer[2]}: ein Schlund zieht alles zusammen, dann bricht er aus`, cd: null, vorf: VORF_ULTI.element, ulti: true }
      : { taste: 'F', titel: `${ULTI_WIRKUNG[K.ulti]?.titel || K.ulti} als ${ULTI_FORM[k.waffe] || ''}`, text: ULTI_WIRKUNG[K.ulti]?.text || '', cd: null, vorf: VORF_ULTI[K.ulti], ulti: true },
  ];
  const Y0 = 140, DY = 146, zeiten = [500, 2300, 4100, 5900, 7700];
  zeilenDaten.forEach((z, i) => {
    const y = Y0 + i * DY, t = zeiten[i];
    const hl = mk('rect', { x: 872, y: y - 10, width: 680, height: DY - 12, fill: z.ulti ? 'rgba(122,60,240,.10)' : 'rgba(255,214,10,.22)' });
    plan(hl, [[0, 0], [t - 100, 0], [t + 100, 1], [t + 1600, 1], [t + 1800, 0]], ENDE);
    const g = at(0, y);
    if (z.taste === 'maus') { const m = maus(910, 52, .42, g); m.links(t, 1300); }
    else {
      mk('rect', { x: 878, y: 18, width: 64, height: 60, fill: z.ulti ? C.purple : '#fff', stroke: z.ulti ? C.purple : C.ink, 'stroke-width': 3 }, g);
      txt(910, 58, z.taste, { size: 26, w: 700, anchor: 'middle', fill: z.ulti ? '#fff' : C.ink }, g);
    }
    txt(966, 40, z.titel, { size: 25, w: 700 }, g);
    zeilen(966, 70, z.text, { size: 19, w: 500, fill: C.mute }, g, z.cd ? 440 : 560, 24);
    if (z.cd) { const c = tag(1490, 34, z.cd, g, 18); }
    fade(g, 300 + i * 120, 360);
    VORF[z.vorf]?.(b, t, fe);
  });
  if (magier) pop(tag(460, 760, 'Beispiel: Schwarzes Feuer', null, 20), 400);
  if (K.lauf || K.hieb || K.ultiLaden) {
    const s = [K.lauf && `läuft ${prozent(K.lauf - 1)} schneller`, K.hieb && `Hiebe ${prozent(K.hieb - 1)} schneller`, K.ultiLaden && `Ulti lädt ${zahl(K.ultiLaden)}× so schnell`].filter(Boolean);
    s.forEach((x, i) => pop(tag(250 + i * 0, 170 + i * 52, x, null, 18), 500 + i * 200));
  }
  b.fertig(ENDE);
  return ENDE;
}

// ============================================================================================================================
// Kapitel IV: Elemente
// ============================================================================================================================
function sechsElemente() {
  const ENDE = 7000;
  marker('Sechs Elemente');
  const cx = 800, cy = 468, lage = mk('g', {});
  EL.forEach((e, i) => {
    const a = -Math.PI / 2 + i * Math.PI * 2 / EL.length, x = cx + Math.cos(a) * 520, y = cy + Math.sin(a) * 272;
    drawOn(mk('path', { d: `M${cx},${cy} L${x.toFixed(1)},${y.toFixed(1)}`, stroke: C.line, 'stroke-width': 3, fill: 'none' }, lage), 350 + i * 110, 420);
    const g = card(x - 160, y - 56, 320, 112);
    zeichen(52, 56, 52, EZ[e.id], e.c, {}, g);
    txt(94, 48, e.n, { size: 24, w: 700 }, g);
    txt(94, 82, ZUSTAND[e.Z.art] || '', { size: 20, w: 600, fill: e.c }, g);
    pop(g, 650 + i * 130);
  });
  const ce = card(cx - 95, cy - 38, 190, 76, null, { stroke: C.ink, sw: 3 });
  txt(95, 49, 'Dein Held', { size: 26, w: 700, anchor: 'middle' }, ce);
  pop(ce, 150);
  pop(tag(cx - 300, cy, 'einmal gewürfelt'), 1900);
  pop(tag(cx + 300, cy, 'eins je Held'), 2200);
  pop(pill(cx, 860, 'prägt Effekte, Schaden und Ulti', C.purple, { size: 24, sh: 'rgba(122,60,240,.28)' }), 2700);
  return ENDE;
}

// gemeinsamer Aufbau der Element-Szenen: Titel, Bühne links, Regeln rechts, Magier-Zauber unten rechts
function elementRahmen(e, titel) {
  marker(titel);
  const kz = zeichen(1500, 70, 56, EZ[e.id], e.c, {});
  pop(kz, 200);
  const z = MAGIER[e.id];
  if (z) {
    const g = at(900, 790);
    txt(0, 0, 'Magier', { size: 18, w: 700, fill: C.mute }, g);
    z.forEach((n, i) => {
      const x = i * 215;
      mk('rect', { x, y: 16, width: 44, height: 40, fill: i === 2 ? C.purple : '#fff', stroke: i === 2 ? C.purple : C.ink, 'stroke-width': 2.5 }, g);
      txt(x + 22, 44, 'QEF'[i], { size: 20, w: 700, anchor: 'middle', fill: i === 2 ? '#fff' : C.ink }, g);
      txt(x + 54, 44, n, { size: 19, w: 600 }, g);
    });
    fade(g, 900);
  }
}

function feuer(e) {
  const ENDE = 8600, Z = e.Z, L = e.E.zauber.lang;
  elementRahmen(e, `${e.n}: ${ZUSTAND[Z.art]}`);
  const b = buehne({ x0: 200, G: 660, s: 1.9, puppen: [600], posen: ['stand', 'duck', 'zauber'], von: 60, bis: 860 });
  b.held.pose('duck', 500); b.held.pose('zauber', 1500);
  const lade = at(...b.hand('zauber'));
  mk('rect', { x: -10, y: -10, width: 20, height: 20, fill: e.c }, lade);
  an(lade, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(2.2)', offset: .95 }, { opacity: 0, transform: 'scale(2.2)' }], { delay: 500, duration: 1050, easing: 'linear' });
  pop(tag(260, 300, 'halten: Feuerball', null, 20), 600);
  geschoss(b.hand('zauber'), [600, 650], 1550, 600, e.c, 30, 160);
  ring(600, 660, 220, 2150, e.c, 700, .3);
  stoss(b.d[0], 2160, 20);
  zahlFliegt(600, 400, String(L.schaden[1]), 2200, C.orange, 36);
  // Brand am Boden: Flammen flackern, Ticks im Takt
  const brandMs = 3200, tick = Z.tick * 1000;
  const feld = at(600, 660);
  mk('ellipse', { cx: 0, cy: 0, rx: 190, ry: 26, fill: 'rgba(224,64,30,.14)' }, feld);
  for (let i = 0; i < 9; i++) {
    const fl = at(-160 + i * 40, 0, feld);
    mk('path', { d: 'M-12,0 Q-10,-30 0,-46 Q10,-30 12,0 Z', fill: i % 2 ? e.c : '#ff8a1f' }, fl);
    fl.style.transformOrigin = '50% 100%';
    an(fl, [{ transform: 'scaleY(.5)' }, { transform: 'scaleY(1.1)' }, { transform: 'scaleY(.7)' }], { delay: 2300 + i * 40, duration: 380, iterations: Math.ceil(brandMs / 380), direction: 'alternate', easing: 'ease-in-out', fill: 'none' });
  }
  plan(feld.parentNode, [[0, 0], [2250, 0], [2350, 1], [2300 + brandMs, 1], [2600 + brandMs, 0]], ENDE);
  for (let i = 0; i * tick < brandMs; i++) zahlFliegt(640 + (i % 2) * 30, 470, String(Z.schaden), 2400 + i * tick, e.c, 28);
  b.held.pose('stand', 2600);
  b.fertig(ENDE);
  regeln(900, 150, [
    ['Brand', `${zahl(Z.schaden)} Schaden alle ${zahl(Z.tick)} s`],
    ['Hält an', `${zahl(Z.dauer[0])} bis ${zahl(Z.dauer[1])} s, solange es brennt`],
    ['Feuerball: halten', `Fläche ${zahl(L.flaeche.r[0])} bis ${zahl(L.flaeche.r[1])} m, lässt Brand am Boden`],
  ], [2400, 3400, 1600], e.c, 640, 150);
  return ENDE;
}

function blitzLadung(e) {
  const ENDE = 9000, Z = e.Z, U = Z.ueberladung;
  elementRahmen(e, `${e.n}: ${ZUSTAND[Z.art]}`);
  const b = buehne({ x0: 200, G: 660, s: 1.9, puppen: [580, 740], posen: ['stand', 'zauber'], von: 60, bis: 860 });
  b.held.pose('zauber', 600);
  const d = b.d[0];
  txt(d.x, 300, 'Ladung', { size: 22, w: 600, anchor: 'middle' });
  const seg = Array.from({ length: Z.max }, (_, k) => {
    const x = d.x - (Z.max * 82 - 12) / 2 + k * 82;
    mk('rect', { x, y: 316, width: 70, height: 26, fill: C.track, stroke: '#d6dbe4', 'stroke-width': 2 });
    return mk('rect', { x, y: 316, width: 70, height: 26, fill: e.c });
  });
  const zeiten = seg.map((_, k) => 900 + k * 1000);
  zeiten.forEach((t, k) => {
    blitz(b.hand('zauber'), d.rumpf, t, e.c, k + 1);
    stoss(d, t + 200, 14);
    plan(seg[k], [[0, 0], [t + 200, 0], [t + 260, 1], [zeiten[zeiten.length - 1] + 520, 1], [zeiten[zeiten.length - 1] + 700, 0]], ENDE);
  });
  const tU = zeiten[zeiten.length - 1] + 400;
  const pu = pill(d.x, 250, 'Überladung', C.red, { size: 24 });
  pop(pu, tU); aus(pu.parentNode, tU + 2400, 200);
  funke(...d.rumpf, tU, e.c, 60, 10);
  zahlFliegt(d.x + 70, 420, String(U.schaden), tU + 60, C.orange, 36);
  // betäubt: Sterne kreisen
  const sterne = at(d.x, d.kopf[1] - 26);
  for (let i = 0; i < 3; i++) mk('rect', { x: -40 + i * 34, y: -6, width: 12, height: 12, fill: C.y, transform: `rotate(45 ${-34 + i * 34} 0)` }, sterne);
  an(sterne, [{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .9 }, { opacity: 0 }], { delay: tU + 150, duration: U.betaeubung * 1000 * 1.6 });
  b.kipp[0].um(tU + 100, 14, U.betaeubung * 1000 * 1.3);
  pop(tag(d.x, 720, `${zahl(U.betaeubung)} s betäubt`, null, 20), tU + 300);
  // springt auf den Nachbarn
  blitz(d.rumpf, b.d[1].rumpf, tU + 350, e.c, 9, 4);
  stoss(b.d[1], tU + 550, 12);
  pop(tag(b.d[1].x, 770, `springt ${zahl(U.sprung)} m`, null, 18), tU + 600);
  b.held.pose('stand', tU + 600);
  b.fertig(ENDE);
  regeln(900, 150, [
    ['Ladung', `jeder Blitz-Treffer lädt auf, ${Z.max} sind voll`],
    ['Überladung', `${U.schaden} Schaden, ${zahl(U.betaeubung)} s betäubt (Bosse ${prozent(U.boss)}), springt auf einen Nachbarn in ${zahl(U.sprung)} m`],
    ['Verfliegt', `nach ${zahl(Z.halten)} s ohne neuen Treffer`],
    ['Danach geschützt', `${zahl(U.schutz)} s keine neue Betäubung`],
  ], [900, tU, tU + 900, tU + 1500], e.c, 640, 150);
  return ENDE;
}

function gift(e) {
  const ENDE = 9400, Z = e.Z;
  elementRahmen(e, `${e.n}: ${ZUSTAND[Z.art]}`);
  const b = buehne({ x0: 200, G: 660, s: 1.9, puppen: [600], posen: ['stand', 'zauber'], von: 60, bis: 860 });
  const d = b.d[0];
  b.held.pose('zauber', 500);
  txt(d.x, 296, 'Stapel', { size: 22, w: 600, anchor: 'middle' });
  const zeiten = Array.from({ length: Z.stapelMax }, (_, k) => 700 + k * 620);
  const kaesten = zeiten.map((t, k) => {
    const x = d.x - (Z.stapelMax * 48 - 8) / 2 + k * 48;
    mk('rect', { x, y: 312, width: 40, height: 40, fill: C.track, stroke: '#d6dbe4', 'stroke-width': 2 });
    const f = mk('rect', { x, y: 312, width: 40, height: 40, fill: e.c });
    geschoss(b.hand('zauber'), d.rumpf, t, 340, e.c, 14, 60);
    stoss(d, t + 340, 10);
    return f;
  });
  const tTod = zeiten[zeiten.length - 1] + 1500;
  kaesten.forEach((f, k) => plan(f, [[0, 0], [zeiten[k] + 340, 0], [zeiten[k] + 400, 1], [tTod, 1], [tTod + 200, 0]], ENDE));
  // Gift tickt: je Stapel proStapel je Sekunde
  for (let i = 0; i < 4; i++) {
    const t = zeiten[0] + 1000 + i * 1000, n = Math.min(Z.stapelMax, 1 + Math.floor((t - zeiten[0]) / 620));
    zahlFliegt(d.x + 70, 450, zahl(n * Z.proStapel, 1), t, e.c, 26);
  }
  const tS = zeiten[Z.schwaechung.ab - 1] + 400;
  const ts = tag(d.x, 220, `geschwächt: ${prozent(Z.schwaechung.schaden)} weniger Schaden`, null, 18);
  pop(ts, tS); aus(ts.parentNode, tTod, 200);
  // stirbt mit vielen Stapeln: Wolke platzt
  b.kipp[0].um(tTod, 86, null);
  const wolke = at(d.x, 600);
  [[-50, 0, 46], [0, -24, 58], [52, 0, 44], [0, 20, 40]].forEach(([x, y, r]) => mk('circle', { cx: x, cy: y, r, fill: 'rgba(111,154,18,.28)', stroke: e.c, 'stroke-width': 3 }, wolke));
  an(wolke, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)', offset: .3 }, { opacity: 1, transform: 'scale(1.08)', offset: .85 }, { opacity: .7, transform: 'scale(1.1)' }], { delay: tTod + 200, duration: 1600 });
  pop(tag(d.x, 740, `Wolke ${zahl(Z.platzen.r)} m`, null, 18), tTod + 400);
  b.held.pose('stand', tTod - 400);
  b.fertig(ENDE);
  regeln(900, 140, [
    ['Stapel', `jeder Zauber und jede Fähigkeit legt einen an, bis ${Z.stapelMax}`],
    ['Schaden', `${zahl(Z.proStapel)} je Stapel und Sekunde`],
    ['Geschwächt', `ab ${Z.schwaechung.ab} Stapeln macht der Gegner ${prozent(Z.schwaechung.schaden)} weniger Schaden`],
    ['Giftwolke', `stirbt er mit ${Z.platzen.ab} oder mehr Stapeln, platzt eine Wolke (${zahl(Z.platzen.r)} m)`],
  ], [700, 1300, tS, tTod + 200], e.c, 640, 150);
  return ENDE;
}

function wasser(e) {
  const ENDE = 8800, Z = e.Z;
  elementRahmen(e, `${e.n}: ${ZUSTAND[Z.art]}`);
  const b = buehne({ x0: 200, G: 660, s: 1.9, puppen: [600], posen: ['stand', 'zauber', 'jubel'], von: 60, bis: 860 });
  const d = b.d[0];
  b.held.pose('zauber', 600);
  strich(`M${b.hand('zauber')[0]},${b.hand('zauber')[1]} Q400,380 ${d.rumpf[0]},${d.rumpf[1]}`, 700, e.c, 6, 200, 260);
  funke(...d.rumpf, 900, e.c); stoss(d, 900, 16);
  // Tropfen am Nassen
  for (let i = 0; i < 6; i++) {
    const tr = at(d.x - 30 + (i % 3) * 30, d.kopf[1] + 30);
    mk('path', { d: 'M0,-10 Q7,2 0,8 Q-7,2 0,-10 Z', fill: e.c }, tr);
    an(tr, [{ opacity: 0, transform: 'translate(0px,0px)' }, { opacity: 1, offset: .15 }, { opacity: 0, transform: 'translate(0px,150px)' }], { delay: 1000 + i * 260, duration: 900, iterations: 3, easing: 'ease-in', fill: 'none' });
  }
  const tn = tag(d.x, 250, `nass ${zahl(Z.dauer)} s`, null, 20); pop(tn, 1000); aus(tn.parentNode, 5600, 200);
  // Tempo-Balken
  const tb = at(0, 0);
  txt(d.x - 110, 300, 'Tempo', { size: 18, w: 600, fill: C.mute }, tb);
  const f = balken(d.x - 110, 310, 220, 22, e.c, tb);
  sicht(tb.parentNode, 1300);
  grow(f, 1700, 1, 1 - Z.langsamer, 700);
  pop(tag(d.x - 110 + 220 * (1 - Z.langsamer), 364, `−${prozent(Z.langsamer)}`, null, 18), 2300);
  // Welle wirft um
  b.held.pose('jubel', 3600);
  const w = at(300, 660);
  mk('path', { d: 'M0,0 C30,-30 40,-110 90,-120 C60,-90 70,-40 110,0 Z', fill: e.c, opacity: .85 }, w);
  an(w, [{ opacity: 0, transform: 'translate(0px,0px)' }, { opacity: 1, offset: .1 }, { opacity: 1, transform: 'translate(300px,0px)', offset: .85 }, { opacity: 0, transform: 'translate(340px,0px)' }], { delay: 3700, duration: 800, easing: 'linear' });
  b.kipp[0].um(4350, 84, Z.umwerfen * 1000);
  pop(tag(d.x, 740, `umgeworfen ${zahl(Z.umwerfen)} s`, null, 20), 4500);
  b.held.pose('stand', 4600);
  b.fertig(ENDE);
  regeln(900, 160, [
    ['Durchnässt', `Zauber und Fähigkeiten machen ${zahl(Z.dauer)} s nass`],
    ['Langsamer', `${prozent(Z.langsamer)} langsamer, Bosse nur ${prozent(Z.langsamer * Z.boss)}`],
    ['Umwerfen', `ein Stoß wirft Nasse ${zahl(Z.umwerfen)} s um`],
  ], [1000, 2200, 4400], e.c, 640, 160);
  return ENDE;
}

function erde(e) {
  const ENDE = 9000, Z = e.Z;
  elementRahmen(e, `${e.n}: ${ZUSTAND[Z.art]}`);
  const b = buehne({ x0: 200, G: 660, s: 1.9, puppen: [600], posen: ['stand', 'zauber', 'duck'], von: 60, bis: 860 });
  const d = b.d[0];
  b.held.pose('zauber', 600);
  for (let i = 0; i < 7; i++) geschoss(b.hand('zauber'), [d.x - 30 + i * 10, d.rumpf[1] - 40 + i * 14], 650 + i * 25, 320, e.c, 9);
  stoss(d, 1000, 12);
  // Risse unter dem Erschütterten
  const riss = at(d.x, 662);
  mk('path', { d: 'M-90,0 L-60,8 L-30,-2 L0,10 L30,0 L60,9 L90,0', fill: 'none', stroke: e.c, 'stroke-width': 5, 'stroke-linejoin': 'round' }, riss);
  an(riss, [{ opacity: 0, transform: 'scaleX(.2)' }, { opacity: 1, transform: 'scaleX(1)', offset: .1 }, { opacity: 1, offset: .9 }, { opacity: 0 }], { delay: 1050, duration: 5200 });
  const te = tag(d.x, 250, `erschüttert ${zahl(Z.dauer)} s`, null, 20); pop(te, 1100); aus(te.parentNode, 6200, 200);
  // Treffer: 20 werden zu 25
  b.held.pose('zauber', 2200);
  geschoss(b.hand('zauber'), d.rumpf, 2200, 280, e.c, 14);
  stoss(d, 2480, 14);
  const alt = txt(d.x + 80, 420, '20', { size: 32, w: 700, fill: C.mute, anchor: 'middle' });
  const neu = txt(d.x + 150, 420, String(Math.round(20 * (1 + Z.bonus))), { size: 38, w: 700, fill: C.orange, anchor: 'middle' });
  const strichAlt = mk('line', { x1: d.x + 58, y1: 408, x2: d.x + 102, y2: 408, stroke: C.red, 'stroke-width': 4 });
  plan(alt, [[0, 0], [2500, 0], [2600, 1], [4100, 1], [4300, 0]], ENDE);
  plan(strichAlt, [[0, 0], [2900, 0], [3000, 1], [4100, 1], [4300, 0]], ENDE);
  plan(neu, [[0, 0], [3000, 0], [3100, 1], [4100, 1], [4300, 0]], ENDE);
  // schwerer Treffer wirft um
  b.held.pose('duck', 4400); b.held.pose('zauber', 5100);
  geschoss(b.hand('zauber'), [d.x, 640], 5150, 520, e.c, 34, 150);
  ring(d.x, 660, 160, 5670, e.c, 600);
  b.kipp[0].um(5700, 84, Z.umwerfen * 1000);
  zahlFliegt(d.x + 80, 430, String(Math.max(Z.schwer, 30)), 5700, C.orange, 36);
  pop(tag(d.x, 740, `ab ${Z.schwer} Schaden: umgeworfen`, null, 18), 5800);
  b.held.pose('stand', 6000);
  b.fertig(ENDE);
  regeln(900, 160, [
    ['Erschüttert', `Zauber und Fähigkeiten erschüttern ${zahl(Z.dauer)} s`],
    ['Mehr Schaden', `ein Erschütterter nimmt ${prozent(Z.bonus)} mehr`],
    ['Umwerfen', `ein Treffer ab ${Z.schwer} Schaden wirft ihn ${zahl(Z.umwerfen)} s um (Bosse ${prozent(Z.boss)})`],
  ], [1100, 3000, 5800], e.c, 640, 160);
  return ENDE;
}

function blutung(e) {
  const ENDE = 9200, Z = e.Z;
  elementRahmen(e, `${e.n}: ${ZUSTAND[Z.art]}`);
  const b = buehne({ x0: 200, G: 660, s: 1.9, puppen: [600], posen: ['stand', 'zauber'], von: 60, bis: 860 });
  const d = b.d[0];
  b.held.pose('zauber', 500);
  // Leben des Helden (Lebensraub)
  const lb = at(0, 0);
  txt(80, 230, 'Dein Leben', { size: 18, w: 600, fill: C.mute }, lb);
  const lf = balken(80, 240, 240, 22, C.green, lb);
  sicht(lb.parentNode, 300);
  plan(lf, [[0, 'scaleX(.6)'], [1800, 'scaleX(.6)'], [4600, 'scaleX(.78)']], ENDE, 'transform');
  txt(d.x, 296, 'Stapel', { size: 22, w: 600, anchor: 'middle' });
  const zeiten = Array.from({ length: Z.max }, (_, k) => 700 + k * 620);
  const tF = zeiten[zeiten.length - 1] + 420;
  zeiten.forEach((t, k) => {
    const x = d.x - (Z.max * 48 - 8) / 2 + k * 48;
    mk('path', { d: `M${x + 20},312 Q${x + 38},338 ${x + 20},352 Q${x + 2},338 ${x + 20},312 Z`, fill: C.track, stroke: '#d6dbe4', 'stroke-width': 2 });
    const f = mk('path', { d: `M${x + 20},312 Q${x + 38},338 ${x + 20},352 Q${x + 2},338 ${x + 20},312 Z`, fill: e.c });
    plan(f, [[0, 0], [t + 300, 0], [t + 360, 1], [tF, 1], [tF + 160, 0]], ENDE);
    geschoss(b.hand('zauber'), d.rumpf, t, 300, e.c, 14);
    stoss(d, t + 300, 10);
    if (k) {
      const fd = mk('path', { d: `M${d.rumpf[0]},${d.rumpf[1]} Q${(d.rumpf[0] + 200) / 2},${d.rumpf[1] - 120} 200,${660 - 140}`, fill: 'none', stroke: e.c, 'stroke-width': 3, 'stroke-dasharray': '6 6' });
      an(fd, [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { delay: t + 320, duration: 600 });
    }
  });
  // Fontäne
  const fo = at(d.x, d.rumpf[1]);
  for (let i = 0; i < 7; i++) mk('line', { x1: 0, y1: 0, x2: (i - 3) * 24, y2: -150 - (i % 2) * 30, stroke: e.c, 'stroke-width': 7, 'stroke-linecap': 'round' }, fo);
  an(fo, [{ opacity: 0, transform: 'scaleY(.1)' }, { opacity: 1, transform: 'scaleY(1)', offset: .3 }, { opacity: 0, transform: 'scaleY(1.1)' }], { delay: tF, duration: 900 });
  fo.style.transformOrigin = '50% 100%';
  zahlFliegt(d.x + 90, 380, String(Z.fontaene), tF + 80, C.orange, 38);
  pop(tag(d.x, 740, `Fontäne bei ${Z.max} Stapeln`, null, 20), tF + 200);
  b.held.pose('stand', tF);
  b.fertig(ENDE);
  regeln(900, 160, [
    ['Ausbluten', `jeder Treffer legt einen Stapel an, bis ${Z.max}`],
    ['Schaden', `${zahl(Z.proStapel)} je Stapel alle ${zahl(Z.tick)} s`],
    ['Fontäne', `bei ${Z.max} Stapeln ${Z.fontaene} Schaden auf einmal`],
    ['Lebensraub', `${prozent(Z.raub)} vom Schaden an Blutenden heilt dich`],
  ], [700, 1400, tF + 100, 1900], e.c, 640, 148);
  return ENDE;
}

function blutpreis(e) {
  const ENDE = 8200, P = e.Z.preis, cd = 10;
  marker('Blut zahlt mit Leben');
  pop(zeichen(1500, 70, 56, EZ[e.id], e.c, {}), 200);
  const S = [{ x: 110, titel: 'Andere Elemente', unter: 'Fähigkeit kostet Abklingzeit', fill: '#f2f4f7', st: '#e1e5eb' }, { x: 830, titel: 'Blut', unter: `Fähigkeit kostet ${P.leben} Leben`, fill: '#fcebee', st: '#f3c6cf' }];
  const gs = S.map((p, i) => {
    const g = card(p.x, 140, 660, 560, null, { fill: p.fill, stroke: p.st, flat: true });
    txt(40, 70, p.titel, { size: 32, w: 700 }, g);
    txt(40, 108, p.unter, { size: 21, w: 500, fill: C.mute }, g);
    fade(g, 150 + i * 200, 380);
    figur(150, 470, 2.3, 'zauber', C.ink, g);
    txt(300, 240, 'Abklingzeit', { size: 20, w: 600 }, g);
    mk('rect', { x: 300, y: 254, width: 300, height: 30, fill: '#fff', stroke: '#d8dde5', 'stroke-width': 2 }, g);
    return g;
  });
  // gleiche Fähigkeit, gleiche Uhr: Blut nur preis.abkling davon
  const dauer = 3600;
  const a = mk('rect', { x: 300, y: 254, width: 300, height: 30, fill: '#7a8191' }, gs[0]);
  grow(a, 900, 0, 1, dauer, 'linear');
  pop(check(632, 269, gs[0]), 900 + dauer);
  txt(300, 320, `bereit nach ${cd} s`, { size: 19, w: 500, fill: C.mute }, gs[0]);
  const bb = mk('rect', { x: 300, y: 254, width: 300, height: 30, fill: e.c }, gs[1]);
  grow(bb, 900, 0, 1, dauer * P.abkling, 'linear');
  pop(check(632, 269, gs[1]), 900 + dauer * P.abkling);
  txt(300, 320, `bereit nach ${zahl(cd * P.abkling)} s (${prozent(P.abkling)})`, { size: 19, w: 500, fill: C.mute }, gs[1]);
  // Leben sinkt beim Zaubern
  txt(300, 400, 'Leben', { size: 20, w: 600 }, gs[1]);
  const lf = balken(300, 414, 300, 30, C.green, gs[1]);
  plan(lf, [[0, 'scaleX(1)'], [900, 'scaleX(1)'], [1100, `scaleX(${1 - P.leben / HELD.leben})`]], ENDE, 'transform');
  zahlFliegt(560, 400, `−${P.leben}`, 950, e.c, 30);
  pop(tag(1160, 790, 'gilt für alle Fähigkeiten mit Abklingzeit', null, 20), 2200);
  pop(pill(450, 790, `Zahl: ${cd} s nur als Beispiel`, '#fff', { fg: C.mute, size: 18, stroke: '#d8dde5' }), 2400);
  return ENDE;
}

// ============================================================================================================================
// Kapitel V: Ulti
// ============================================================================================================================
function ultiLaden() {
  const ENDE = 9400;
  marker('Die Ulti lädt durch Schaden');
  const b = buehne({ x0: 200, G: 660, s: 1.8, puppen: [480, 610], posen: ['stand', 'hieb', 'schlag', 'jubel'], waffe: 'schwert', von: 60, bis: 760 });
  const RX = 1080, RY = 420, R = 150, L = 2 * Math.PI * R;
  const rg = at(RX, RY);
  mk('circle', { cx: 0, cy: 0, r: R, fill: '#fff', stroke: C.track, 'stroke-width': 22 }, rg);
  const kr = mk('circle', { cx: 0, cy: 0, r: R, fill: 'none', stroke: C.purple, 'stroke-width': 22, transform: 'rotate(-90)', 'stroke-dasharray': `${L} ${L}` }, rg);
  txt(0, 24, 'F', { size: 72, w: 700, anchor: 'middle' }, rg);
  sicht(rg.parentNode, 200, 380);
  const hits = [700, 1100, 1500, 1900, 2300, 2700, 3100], schaden = [120, 140, 160, 120, 180, 140, 140];
  let summe = 0;
  const p = [[0, L]];
  b.gehe(500, 0); b.gehe(650, 130);
  hits.forEach((t, i) => {
    b.held.pose(i % 2 ? 'schlag' : 'hieb', t);
    hiebBogen(200 + 130 + 70, 660 - 110, 70, t + 20, C.ink, i % 2 ? 40 : -70, i % 2 ? -70 : 40);
    stoss(b.d[i % 2], t + 60, 14);
    geschoss([b.d[i % 2].x, 460], [RX - R, RY], t + 120, 450, C.purple, 12, 80);
    summe += schaden[i];
    p.push([t + 570, L * (1 - Math.min(1, summe / ULTI_SCHADEN))]);
  });
  p.push([6500, 0], [7000, L]);
  plan(kr, p, ENDE, 'strokeDashoffset');
  b.held.pose('stand', 3400); b.halte(3400); b.gehe(3600, 0);
  pop(tag(RX, RY + R + 70, `${ULTI_SCHADEN} Schaden = voll`, null, 22), 3700);
  const schurke = KLASSEN.schurke;
  if (schurke?.ultiLaden) pop(pill(RX, RY + R + 140, `${schurke.titel}: lädt ${zahl(schurke.ultiLaden)}× so schnell`, '#fff', { fg: C.ink, size: 20, stroke: '#d8dde5' }), 4000);
  // F: die Welt hält inne, dann Entladung
  const F = taste(1380, 300, 'F'); pop(F.g, 4300, 300); F.druecken(4800, 400);
  einfrieren(0, 110, 1600, 790, 4850, 1700);
  const inne = pill(800, 820, 'Die Welt hält kurz inne', '#151515', { fg: C.y, size: 24 });
  pop(inne, 5000); aus(inne.parentNode, 6400, 200);
  b.held.pose('jubel', 4900); b.held.pose('schlag', 6450);
  ring(260, 660, 620, 6500, C.purple, 800);
  b.d.forEach((d, i) => b.kipp[i].um(6600 + i * 80, 82, 800));
  pop(pill(800, 820, 'dann entlädt sie sich', C.purple, { size: 24 }), 6600);
  b.fertig(ENDE);
  return ENDE;
}

function ultiRegel() {
  const ENDE = 8600;
  marker('Klasse gibt die Wirkung, Waffe die Form');
  const teile = [['Klasse', 'gibt die Wirkung'], ['Waffe', 'gibt die Form'], ['Element', 'gibt die Farbe']];
  teile.forEach(([a, b2], i) => {
    const x = 90 + i * 360, g = card(x, 140, 290, 130);
    txt(145, 62, a, { size: 32, w: 700, anchor: 'middle' }, g);
    txt(145, 100, b2, { size: 20, w: 500, fill: C.mute, anchor: 'middle' }, g);
    pop(g, 200 + i * 280);
    fade(txt(x + 325, 222, i < 2 ? '+' : '=', { size: 54, w: 600, anchor: 'middle', fill: C.mute }), 380 + i * 280, 260, 0);
  });
  pop(pill(1300, 205, 'deine Ulti', C.purple, { size: 36, sh: 'rgba(122,60,240,.28)' }), 1100, 520);
  // Beispiele aus den Klassen
  const reihen = KL.filter(k => k.K.ulti !== 'element');
  reihen.forEach((k, i) => {
    const y = 360 + i * 128, t = 1900 + i * 700, g = at(90, y);
    mk('rect', { x: 0, y: 0, width: 1420, height: 104, fill: '#fff', stroke: '#e3e7ee', 'stroke-width': 2 }, g);
    zeichen(52, 52, 52, k.K.zeichen, k.K.farbe, { linie: true }, g);
    txt(96, 62, k.K.titel, { size: 26, w: 700 }, g);
    const W = ULTI_WIRKUNG[k.K.ulti];
    txt(270, 46, W?.titel || '', { size: 26, w: 700, fill: k.K.farbe }, g);
    zeilen(270, 76, W?.text || '', { size: 17, w: 500, fill: C.mute }, g, 360, 20);
    txt(660, 62, '+', { size: 36, w: 600, fill: C.mute, anchor: 'middle' }, g);
    txt(695, 62, `${waffeTitel(k.id, k.waffe)} → ${ULTI_FORM[k.waffe] || ''}`, { size: 24, w: 600 }, g);
    txt(1000, 62, '=', { size: 36, w: 600, fill: C.mute, anchor: 'middle' }, g);
    txt(1035, 62, `${W?.titel} als ${ULTI_FORM[k.waffe] || ''}`, { size: 23, w: 700, fill: C.purple }, g);
    fade(g, t, 380);
  });
  const mg = KL.find(k => k.K.ulti === 'element');
  if (mg) {
    const y = 360 + reihen.length * 128, g = at(90, y);
    mk('rect', { x: 0, y: 0, width: 1420, height: 104, fill: '#f4f0ff', stroke: '#ddd2fb', 'stroke-width': 2 }, g);
    zeichen(52, 52, 52, mg.K.zeichen, mg.K.farbe, { linie: true }, g);
    txt(96, 62, mg.K.titel, { size: 26, w: 700 }, g);
    txt(270, 62, 'Ulti des Elements: je Element eine eigene (nächste Seite)', { size: 24, w: 600, fill: C.purple }, g);
    fade(g, 1900 + reihen.length * 700, 380);
  }
  return ENDE;
}

function elementUltis() {
  const ENDE = 8600;
  marker('Magier: Ulti des Elements');
  const weite = Math.max(...EL.map(e => e.E.zauber.f?.weite || 0));
  if (weite) pop(tag(1330, 70, `am Fadenkreuz, bis ${weite} m`, null, 20), 300);
  const text = e => {
    const f = e.E.zauber.f || {};
    switch (f.form) {
      case 'schlund': return `Ein Schlund zieht alles in ${zahl(f.r)} m zusammen, dann Ausbruch: ${f.ausbruch} Schaden`;
      case 'rueckschlag': return `${f.schaden} Schaden beim Ruck, ${f.nach?.length || 2}× ${f.nachSchaden} nach, alle ${zahl(f.betaeubung)} s betäubt`;
      case 'pestwolke': return `Wolke ${zahl(f.r)} m: alle sofort auf ${f.stapel} Stapeln, ${f.schaden} Schaden`;
      case 'sturzflut': return `Eine Wand rollt heran: ${f.schaden} Schaden, wirft ${zahl(f.umwerfen)} s um`;
      case 'grabeinsturz': return `Gruben unter allen in ${zahl(f.r)} m, ${zahl(f.gefangen)} s gefangen, ${f.schaden} Schaden`;
      case 'blutmond': return `Alle Blutenden in ${zahl(f.r)} m platzen: ${f.platzen} + ${f.jeStapel} je Stapel, ${f.saugen === .5 ? 'die Hälfte' : prozent(f.saugen)} heilt dich`;
      default: return '';
    }
  };
  EL.forEach((e, i) => {
    const x = 90 + (i % 3) * 480, y = 140 + Math.floor(i / 3) * 350, g = card(x, y, 450, 320, null, { stroke: e.c, sw: 2.5 });
    const t = 400 + i * 260;
    pop(g, t, 420);
    const z = zeichen(60, 64, 60, EZ[e.id], e.c, {}, g);
    an(z, [{ transform: 'scale(1)' }, { transform: 'scale(1.25)', offset: .5 }, { transform: 'scale(1)' }], { delay: t + 400, duration: 500 });
    txt(110, 56, MAGIER[e.id]?.[2] || '', { size: 28, w: 700, fill: e.c }, g);
    if (e.n !== MAGIER[e.id]?.[2]) txt(110, 88, e.n, { size: 19, w: 500, fill: C.mute }, g);
    zeilen(30, 150, text(e), { size: 21, w: 500 }, g, 390, 28);
    // kleines Bild je Form
    const bild = at(225, 262, g), f = e.E.zauber.f?.form;
    if (f === 'schlund') { mk('circle', { cx: 0, cy: 0, r: 26, fill: '#111', stroke: e.c, 'stroke-width': 4 }, bild); for (const s of [-1, 1]) dashArrowKlein(bild, s * 90, 0, s * 40, 0, e.c); }
    else if (f === 'rueckschlag') { mk('path', { d: 'M-80,10 L-50,-14 L-20,8 L10,-16 L40,8 L80,-12', fill: 'none', stroke: e.c, 'stroke-width': 5 }, bild); }
    else if (f === 'pestwolke') { [[-30, 0, 24], [0, -10, 30], [32, 0, 22]].forEach(([cx, cy, r]) => mk('circle', { cx, cy, r, fill: 'rgba(111,154,18,.25)', stroke: e.c, 'stroke-width': 3 }, bild)); }
    else if (f === 'sturzflut') { mk('path', { d: 'M-90,20 C-40,20 -20,-30 20,-30 C0,-10 10,10 60,20 Z', fill: e.c }, bild); }
    else if (f === 'grabeinsturz') { [-60, 0, 60].forEach(cx => mk('rect', { x: cx - 18, y: -4, width: 36, height: 22, fill: e.c }, bild)); }
    else if (f === 'blutmond') { mk('circle', { cx: 0, cy: -8, r: 24, fill: e.c }, bild); [-50, 50].forEach(cx => mk('path', { d: `M${cx},4 Q${cx + 8},16 ${cx},22 Q${cx - 8},16 ${cx},4 Z`, fill: e.c }, bild)); }
    an(bild, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { delay: t + 500, duration: 400 });
  });
  return ENDE;
}
function dashArrowKlein(p, x1, y1, x2, y2, col) {
  mk('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': 4, 'stroke-dasharray': '7 6' }, p);
  const a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  mk('path', { d: 'M-10,-7 L0,0 L-10,7', fill: 'none', stroke: col, 'stroke-width': 4, transform: `translate(${x2} ${y2}) rotate(${a})` }, p);
}

// ============================================================================================================================
// Inhaltsverzeichnis
// ============================================================================================================================
const ELEMENT_SZENE = { brand: feuer, ladung: blitzLadung, gift, nass: wasser, erschuettert: erde, blutung };

export const KAPITEL = [
  {
    id: 'held', titel: 'Dein Held', szenen: [
      { titel: 'In drei Schritten zum Helden', bild: erschaffung, merke: 'Klasse und Waffe wählst du, das Element wird einmal gewürfelt. Danach steht dein Held fest: alle drei bleiben.' },
      { titel: 'Leben und Schild', bild: lebenSchild, merke: `${HELD.leben} Leben und ${HELD.schild} Schild. Der Schild fängt zuerst ab und lädt nach ${HELD.schildPause} s ohne Treffer mit ${HELD.schildRate} je Sekunde. Leben kommt nicht von selbst zurück.` },
      { titel: 'Erfahrung und Stufen', bild: stufen, merke: `Schaden an Gegnern und jeder Sieg geben Erfahrung. Mit jeder Stufe braucht es mehr: ${[1, 2, 3, 4].map(noetig).join(', ')} … Ein Aufstieg füllt Leben und Schild.` },
    ],
  },
  {
    id: 'steuerung', titel: 'Steuerung', szenen: [
      { titel: 'Bewegen', bild: bewegen, merke: 'WASD laufen, Umschalt halten rennt. Leertaste springt, in der Luft noch einmal. In der Luft Umschalt: Dash nach vorn, einmal je Sprung. C rutscht, X geht.' },
      { titel: 'Kämpfen', bild: kaempfen, merke: 'Linke Maus greift an, halten lädt auf. Rechte Maus zielt. Q, E und R sind die Fähigkeiten deiner Klasse, F die Ulti. T bringt dich zum Kontrollpunkt.' },
    ],
  },
  {
    id: 'klassen', titel: 'Klassen', szenen: [
      { titel: 'Vier Klassen', bild: vierKlassen, merke: 'Zwei kämpfen nah, zwei auf Distanz. Jede Klasse führt ihre Waffe, hat drei Fähigkeiten auf Q, E, R und eine Ulti auf F.' },
      ...KL.map(k => ({ titel: k.K.titel, bild: () => klasse(k), merke: `${k.K.titel}: ${k.K.rolle}. ${k.K.ulti === 'element' ? 'Zauber und Ulti kommen aus dem gewürfelten Element.' : `Ulti ${ULTI_WIRKUNG[k.K.ulti]?.titel}: ${ULTI_WIRKUNG[k.K.ulti]?.text}.`}` })),
    ],
  },
  {
    id: 'elemente', titel: 'Elemente', szenen: [
      { titel: 'Sechs Elemente', bild: sechsElemente, merke: 'Jeder Held trägt genau ein Element. Es wird bei der Erschaffung gewürfelt und gibt jedem Treffer seinen Zustand.' },
      ...EL.map(e => ({ titel: e.n, bild: () => ELEMENT_SZENE[e.Z.art](e), merke: `${e.n} bringt ${ZUSTAND[e.Z.art]}: ${zustandKurz(e)}.` })),
      ...(ELV.blut ? [{ titel: 'Blutpreis', bild: () => blutpreis(ELV.blut), merke: `Mit Blut kostet jede Fähigkeit ${ELV.blut.Z.preis.leben} Leben, dafür ist die Abklingzeit nur ${prozent(ELV.blut.Z.preis.abkling)} so lang.` }] : []),
    ],
  },
  {
    id: 'ulti', titel: 'Ulti', szenen: [
      { titel: 'Laden und auslösen', bild: ultiLaden, merke: `Jeder Schaden lädt die Ulti, ${ULTI_SCHADEN} Schaden machen sie voll. Auf F hält die Welt kurz inne und wird grau, dann entlädt sie sich.` },
      { titel: 'Wirkung und Form', bild: ultiRegel, merke: 'Die Klasse bestimmt, was die Ulti tut, die Waffe, wie sie aussieht, das Element ihre Farbe.' },
      { titel: 'Ultis der Elemente', bild: elementUltis, merke: 'Der Magier hat keine feste Ulti: sein Element bringt sie mit.' },
    ],
  },
];
