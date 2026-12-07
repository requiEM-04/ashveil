// Gefecht auf dem Bildschirm: Aufstellung, Figur wählen, ziehen und handeln, KI-Züge, Würfel und Ereignisse abspielen.
import { Gefecht, gefechtSichern, gefechtLaden, GAS, GELAENDE, waffeNah, waffeFern, nachbarn, abstand } from './regeln.js?v=2.13.0';
import { kiZug } from './ki.js?v=2.13.0';
import { CHARAKTERE, AUSRUESTUNG, UNTER, OBER, OBER_REIHE, UNTER_VON } from './welt.js?v=2.13.0';
import { bandeErzeugen } from './feldzug.js?v=2.13.0';
import { portraet } from './zeichnen.js?v=2.13.0';
import { $, esc, icon, klasseHtml, istTouch, toast, titel, itemText } from './oberflaeche.js?v=2.13.0';
import { QUELLE as KRAFT_QUELLE, talentInfo } from './klassen.js?v=2.13.0';
import { feldInfo, feldKurz, aktionInfo, zustaende, hinweiseFuer, hinweisGesehen, wirkungsVorschau, kostenText, faehGrund } from './hilfe.js?v=2.13.0';
import { Wuerfelbrett, STANDARD_DESIGN } from './wuerfel.js?v=2.13.0';

let ctx = null;
export function init(c) { ctx = c; bedienungBauen(); }

// Zustand der Anzeige
let g = null, demo = false, onEnde = null, idx = 0, warteBis = 0, kiBis = 0, endeBis = 0, endeGemeldet = false;
let modus = null, auswahl = null, hoverHex = null, hoverFig = null, bestaetigen = null, gasWahl = 'chlor', zuletztGesichert = -1;
let feldWahl = null, hinweise = [], hinweisGesamt = 0, faehigkeitOffen = false;
// Gewählte Fähigkeit (id) und beim Vorrücken der schon gewählte Verbündete
let faWahl = null, faFigur = null;
// Die Fähigkeit, um die es gerade geht: die gewählte, wenn sie geht, sonst die erste, die geht
function aktFa(f) {
  const liste = g.faehListe(f), w = faWahl && liste.find(x => x.id === faWahl);
  if (w && g.kannFaehigkeit(f, w)) return w;
  return liste.find(x => g.kannFaehigkeit(f, x)) || w || liste[0] || null;
}
const faZiele = f => g.faehigkeitZiele(f, undefined, aktFa(f));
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
export function beenden() { wurfWeg(); g = null; demo = false; feldWahl = null; hinweise = []; verlauf = []; ctx.buehne.wucht = false; ctx.buehne.steuerung(false); ctx.buehne.zeigeGefecht(null); feldTafel(); hinweisMalen(); verlaufMalen(); }

// ---------- Start ----------
export function starten(gefecht, { onEnde: fertig, istDemo = false } = {}) {
  g = gefecht; demo = istDemo; onEnde = fertig; idx = 0; warteBis = 0; kiBis = 0; endeBis = 0; endeGemeldet = false;
  modus = null; auswahl = null; hoverHex = null; hoverFig = null; bestaetigen = null; zuletztGesichert = -1;
  feldWahl = null; hinweise = []; hinweisGesamt = 0; verlauf = []; verlaufMalen();
  ctx.buehne.zeigeGefecht(g); ctx.buehne.wucht = !demo;
  ctx.buehne.steuerung(!demo); ctx.buehne.ansichtZuruecksetzen(true);
  // Würfelbrett erst nach dem Aufbau vorbereiten (eigene Grafik, Shader übersetzen), damit der Start nicht länger hängt
  wurfWeg(); if (!demo && ctx.einst.wuerfel !== false) setTimeout(() => { if (g && !demo) brettHolen()?.vorbereiten(ctx.einst.wuerfelDesign || STANDARD_DESIGN); }, 1500);
  feldTafel(); hinweisMalen();
  if (!demo) { hudMalen(); if (g.phase === 'aufstellen') { aufstellungZeigen(); hinweiseStarten('aufstellung'); } }
}
export function neuesGefecht(z, uids) {
  const kn = z.knoten;
  const bandeA = { unter: z.unter, name: UNTER[z.unter].name, mitglieder: z.bande.filter(m => uids.includes(m.uid)).map(m => ({ uid: m.uid, id: m.id, name: m.name, ausr: { ...m.ausr }, stufen: { ...m.stufen }, narben: { ...m.narben }, stufe: m.stufe || 1, talente: [...(m.talente || [])] })) };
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
  if (wurfBis && zeit >= wurfBis) wurfAblauf(zeit);
  // Ereignisse nacheinander abspielen
  while (idx < g.ereignisse.length && zeit >= warteBis) {
    const e = g.ereignisse[idx++];
    const dauer = B.abspielen(e) * tempo();
    let warte = dauer;
    // Ein Wurf hält das Gefecht an, bis die Würfel liegen und das Ergebnis steht
    if (!demo) { warte = Math.max(dauer, ereignisAnzeigen(e, dauer) || 0); verlaufAus(e); }
    // Hieb und Schuss so takten, dass sie treffen, wenn der Schaden erscheint (nach dem Wurf)
    if (e.art === 'angriff') B.angriffTakt(warte);
    warteBis = zeit + warte;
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
  if (!demo) { feldTafelSetzen(); ansichtKnoepfe(); ansichtVerfolgen(); }
}
// Bewegt sich die Ansicht, passt der Hinweis am Mauszeiger nicht mehr zum Feld darunter
let ansichtStand = '';
function ansichtVerfolgen() {
  const A = ctx.buehne.ansicht, k = [A.dreh, A.neig, A.zoom, A.x, A.z].map(v => v.toFixed(3)).join();
  if (k !== ansichtStand) { if (ansichtStand) { $('g-ziel').hidden = true; hoverHex = null; hoverFig = null; } ansichtStand = k; }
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
  } else if (!f && g.phase === 'kampf' && g.amZug === SPIELER && !g.ende && !laeuftNoch()) {
    // Wer noch dran sein kann, bekommt einen pulsierenden Ring
    for (const x of g.figuren) if (x.team === SPIELER && g.kannAktivieren(x)) mark.push(['bereit', x.c, x.r]);
  } else if (f && !laeuftNoch()) {
    if (modus === 'bewegen' || modus === 'rennen') {
      const wege = modus === 'rennen' ? g.wege(f, g.rennWeite(f)) : g.wege(f);
      for (const [k] of wege) { const [c, r] = k.split(',').map(Number); if (c !== f.c || r !== f.r) mark.push([modus === 'rennen' ? 'rennen' : 'erreichbar', c, r]); }
      if (hoverHex) { const w = wege.get(hoverHex.c + ',' + hoverHex.r); if (w) for (const [c, r] of w.weg.slice(1)) mark.push(['pfad', c, r]); }
    }
    if (g.aktionFrei(f) && (modus === 'bewegen' || modus === 'aktion' || modus === 'nah')) for (const z of g.nahZiele(f)) mark.push(['nah', z.c, z.r]);
    if (g.aktionFrei(f) && (modus === 'bewegen' || modus === 'aktion' || modus === 'fern')) for (const z of g.fernZiele(f)) if (abstand(z.c, z.r, f.c, f.r) > 1 || modus === 'fern') mark.push(['fern', z.c, z.r]);
    // Schießen gewählt: wie weit die Waffe reicht, und wer zwar nah genug, aber verdeckt ist
    if (modus === 'fern' && g.aktionFrei(f)) mark.push(...reichweite(f));
    const fa = modus === 'faehigkeit' ? aktFa(f) : null;
    if (fa?.zweit === 'feld' && faFigur != null) {
      // Vorrücken, zweiter Schritt: wohin der Verbündete läuft
      const t = g.figuren[faFigur], wege = g.wege(t, 2);
      mark.push(['freund', t.c, t.r]);
      for (const [c, r] of g.zweitZiele(f, fa, t)) mark.push(['erreichbar', c, r]);
      if (hoverHex) { const w = wege.get(hoverHex.c + ',' + hoverHex.r); if (w) for (const [c, r] of w.weg.slice(1)) mark.push(['pfad', c, r]); }
    } else if (modus === 'faehigkeit' || modus === 'hilfs') {
      const zl = modus === 'faehigkeit' ? faZiele(f) : g.hilfsZiele(f);
      if (zl.typ === 'figur') for (const z of zl.liste) mark.push([z.team === f.team ? 'freund' : 'nah', z.c, z.r]);
      if (zl.typ === 'keins' && modus === 'faehigkeit') mark.push(...wirkungsVorschau(g, f, fa));
      if (zl.typ === 'feld') {
        for (const [c, r] of zl.liste) mark.push(['feld', c, r]);
        if (hoverHex && zl.liste.some(([c, r]) => c === hoverHex.c && r === hoverHex.r)) for (const [c, r] of flaecheVon(f, hoverHex)) mark.push(['flaeche', c, r]);
      }
    }
  }
  if (hinweise[0]?.felder) for (const [c, r] of hinweise[0].felder) mark.push(['hinweisFlaeche', c, r], ['hinweis', c, r]);
  if (feldWahl) mark.push(['info', feldWahl.c, feldWahl.r]);
  if (hoverHex && !laeuftNoch()) mark.push(['hover', hoverHex.c, hoverHex.r]);
  const fertig = new Set(g.figuren.filter(x => x.aktiviert).map(x => x.n));
  return { markierungen: mark, linien: angriffsLinien(f), aktiv: g.aktiv ? g.aktiv.n : auswahl ?? undefined, fertig, leisten: true };
}
// Felder in Reichweite der Fernwaffe (mit Sicht) und Gegner, die nah genug, aber verdeckt sind
let reichweiteSchl = '', reichweiteListe = [];
function reichweite(f) {
  const w = waffeFern(f), schl = [f.n, f.c, f.r, w?.id, g.ereignisse.length].join('|');
  if (schl === reichweiteSchl) return reichweiteListe;
  reichweiteSchl = schl; reichweiteListe = [];
  if (!w) return reichweiteListe;
  const ziele = new Set(g.fernZiele(f));
  for (let r = 0; r < 10; r++) for (let c = 0; c < 9; c++) {
    const d = abstand(c, r, f.c, f.r);
    if (d < 1 || d > g.reichweite(f, w) || g.feld(c, r).typ === 'wand') continue;
    const da = g.figurAuf(c, r);
    if (da && da.team !== f.team && !da.nieder) { if (!ziele.has(da)) reichweiteListe.push(['gesperrt', c, r]); continue; }
    if (!da && g.sicht(f.c, f.r, c, r)) reichweiteListe.push(['reichweite', c, r]);
  }
  return reichweiteListe;
}
// Linien vom Angreifer zu den Zielen: kräftig zum Gegner unter dem Zeiger, schwach zu allen anderen, wenn Nahkampf oder Schießen gewählt ist
function angriffsLinien(f) {
  if (!f || f.team !== SPIELER || laeuftNoch() || !g.aktionFrei(f)) return [];
  const liste = [], hz = hoverFig != null ? g.figuren[hoverFig] : null, hart = hz ? angriffsArt(f, hz) : null;
  if (modus === 'nah' || modus === 'fern') for (const z of modus === 'nah' ? g.nahZiele(f) : g.fernZiele(f)) if (z !== hz) liste.push({ von: f.n, an: z.n, art: modus });
  if (hart) liste.push({ von: f.n, an: hz.n, art: hart, stark: true });
  return liste;
}
function flaecheVon(f, h) {
  const art = modus === 'faehigkeit' ? aktFa(f)?.art : AUSRUESTUNG[f.ausr.hilfs]?.art;
  if (art === 'mauer') return [[h.c, h.r]];
  if (art === 'strahl') return g.strahlFelder([f.c, f.r], [h.c, h.r]);
  if (art === 'barriere') return g.barriereFelder([f.c, f.r], [h.c, h.r]);
  if (art === 'banner') { const out = []; for (let r = 0; r < 10; r++) for (let c = 0; c < 9; c++) if (abstand(c, r, h.c, h.r) <= 2) out.push([c, r]); return out; }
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
  const f = g.aktiv;
  if (f && f.team === SPIELER && g.phase === 'kampf' && g.aktionFrei(f) && (g.nahZiele(f).length || g.fernZiele(f).length)) hinweiseStarten('ziel');
}
// Unten über den Aktionen: was gerade zu tun ist. Bei der aktiven Figur zeigen zwei Marken, ob Laufen und Aktion schon erledigt sind.
function naechsterSchritt() {
  if (!g || g.phase !== 'kampf' || g.ende) return null;
  const taste = t => istTouch() ? '' : ` (${t})`;
  if (g.amZug !== SPIELER) return { text: g.aktiv ? `Der Gegner zieht mit ${g.aktiv.name}.` : 'Der Gegner ist dran.' };
  const f = g.aktiv;
  if (!f) {
    const bereit = g.figuren.filter(x => x.team === SPIELER && g.kannAktivieren(x)).length, alle = g.stehend(SPIELER).length;
    return { text: `Wähle eine Figur mit pulsierendem Ring. ${bereit === alle ? `Alle ${alle} sind in dieser Runde noch dran.` : `Noch ${bereit} von ${alle} sind in dieser Runde dran.`}` };
  }
  const z = g.zustand, frei = g.aktionFrei(f), ziele = frei && (g.nahZiele(f).length + g.fernZiele(f).length) > 0;
  const mehr = frei && (g.kannFaehigkeit(f) || g.kannHilfs(f));
  const schritte = [['Laufen', z.bewegt], ['Aktion', !frei]];
  const fest = {
    rennen: `Rennen: Wähle ein Feld, bis ${g.rennWeite(f)} weit. Danach ist der Zug der Figur vorbei.`,
    nah: 'Nahkampf: Wähle einen rot markierten Gegner direkt neben dir.',
    fern: 'Schießen: Wähle einen orange markierten Gegner. Hell ist, wohin die Waffe reicht, grau umrandet ist, wer verdeckt steht.',
    faehigkeit: (() => {
      const fa = aktFa(f); if (!fa) return 'Keine Fähigkeit.';
      if (fa.zweit === 'feld') return faFigur == null ? `${titel(fa.name)} Wähle einen grün markierten Verbündeten.` : `${titel(fa.name)} Wähle, wohin ${g.figuren[faFigur].name} läuft.`;
      return `${titel(fa.name)} (${kostenText(fa)}) ${fa.text}${faZiele(f).typ === 'keins' ? ` Nochmal F drücken oder den Knopf, um sie einzusetzen.` : ''}`;
    })(),
    hilfs: `${AUSRUESTUNG[f.ausr.hilfs]?.name}: ${AUSRUESTUNG[f.ausr.hilfs]?.text || ''}${g.hilfsZiele(f).typ === 'keins' ? ` Nochmal H drücken oder den Knopf, um es einzusetzen.` : ''}`,
  }[modus];
  if (fest) return { text: fest, schritte };
  if (!z.bewegt && frei) return ziele
    ? { text: 'Lauf auf ein helles Feld oder greif gleich an: rot markiert ist Nahkampf, orange markiert ein Schuss.', schritte }
    : { text: `Lauf auf ein helles Feld. Noch ist kein Gegner in Reichweite, also rück näher ran${mehr ? ' oder nutze eine Fähigkeit' : ''}.`, schritte };
  if (!z.bewegt) return { text: `Aktion erledigt. Du kannst noch laufen oder den Zug beenden${taste('Leertaste')}.`, schritte, rat: 'fertig' };
  if (ziele) return { text: `Gelaufen. Greif jetzt einen markierten Gegner an${mehr ? ', nutze eine Fähigkeit' : ''} oder beende den Zug.`, schritte };
  if (mehr) return { text: `Gelaufen, aber kein Gegner in Reichweite. Nutze eine Fähigkeit, geh in Deckung${taste('D')} oder beende den Zug.`, schritte };
  return { text: `Gelaufen, aber kein Gegner in Reichweite. Geh in Deckung${taste('D')} oder beende den Zug${taste('Leertaste')}.`, schritte, rat: 'deckung' };
}
function zugtextSetzen() {
  const t = $('g-zugtext'), n = naechsterSchritt();
  if (!n) { t.innerHTML = ''; return; }
  t.innerHTML = (n.schritte ? `<span class="zug-schritte">${n.schritte.map(([name, ok]) => `<span class="zug-schritt ${ok ? 'erledigt' : 'offen'}">${ok ? '✓ ' : ''}${esc(name)}</span>`).join('')}</span>` : '')
    + `<span class="zug-was">${esc(n.text)}</span>`;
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
  const z = g.zustand, frei = g.aktionFrei(f), rat = naechsterSchritt()?.rat;
  const geht = {
    bewegen: !z.bewegt, rennen: g.kannRennen(f), nah: frei && g.nahZiele(f).length > 0, fern: frei && g.fernZiele(f).length > 0,
    faehigkeit: g.kannFaehigkeit(f), hilfs: g.kannHilfs(f), deckung: frei, fertig: true,
  };
  const fa = modus === 'faehigkeit' ? aktFa(f) : null;
  // Fähigkeit gewählt: darunter jede Fähigkeit als Knopf mit ihrem Preis (Ziffern 1 bis 9)
  const faKnoepfe = fa ? `<span class="segment fa-wahl">${g.faehListe(f).map((x, i) => {
    const ok = g.kannFaehigkeit(f, x), grund = ok ? '' : faehGrund(g, f, x);
    return `<button data-fa="${x.id}" class="${x.id === fa.id ? 'an' : ''}" ${ok ? '' : 'disabled'} title="${esc(`${x.name} (${kostenText(x)}): ${x.text}${grund ? ' ' + grund : ''}`)}">${istTouch() ? '' : `<kbd>${i + 1}</kbd>`}${esc(x.name)}<small>${esc(kostenText(x))}</small></button>`;
  }).join('')}</span>` : '';
  const gasKnoepfe = fa && (fa.wahl || (f.unter === 'baphomet' && fa.art.startsWith('gas')))
    ? `<span class="segment" style="margin-left:6px">${Object.entries(GAS).map(([k, v]) => `<button data-gas="${k}" class="${gasWahl === k ? 'an' : ''}">${esc(v.name)}</button>`).join('')}</span>` : '';
  box.innerHTML = AKTIONEN.map(([id, name, ic, taste]) => {
    const info = aktionInfo(g, f, id), tipp = `<span class="aktion-tipp" role="tooltip"><b>${esc(name)}</b>${istTouch() ? '' : ` <kbd>${taste === '␣' ? 'Leertaste' : taste}</kbd>`}<span>${esc(info.text)}</span>${!geht[id] && info.grund ? `<em>${esc(info.grund)}</em>` : ''}</span>`;
    return `<button class="aktion${modus === id ? ' an' : ''}${id === 'fertig' ? ' fertig' : ''}${rat === id && geht[id] ? ' empfohlen' : ''}" data-aktion="${id}" ${geht[id] ? '' : 'disabled'} aria-label="${esc(name)}">${icon(ic)}<span>${esc(name)}</span>${istTouch() || taste === '␣' ? '' : `<kbd>${taste}</kbd>`}${tipp}</button>`;
  }).join('') + faKnoepfe + gasKnoepfe;
  box.querySelectorAll('[data-aktion]').forEach(b => b.onclick = () => aktion(b.dataset.aktion));
  box.querySelectorAll('[data-gas]').forEach(b => b.onclick = () => { gasWahl = b.dataset.gas; aktionenMalen(); });
  box.querySelectorAll('[data-fa]').forEach(b => b.onclick = () => aktion('faeh:' + b.dataset.fa));
}
function aktion(id) {
  const f = g?.aktiv;
  if (!f || f.team !== SPIELER || laeuftNoch()) return;
  bestaetigen = null;
  if (id === 'fertig') { g.beenden(f); modus = null; auswahl = null; hudMalen(); return; }
  if (id === 'deckung') { if (g.inDeckungGehen(f)) { modus = null; hudMalen(); } return; }
  // Eine bestimmte Fähigkeit (aus der Leiste oder der Infotafel): wählen, beim zweiten Druck ohne Ziel einsetzen
  if (id.startsWith('faeh:')) {
    const neu = id.slice(5), x = g.faehListe(f).find(y => y.id === neu);
    if (!x || !g.kannFaehigkeit(f, x)) return;
    const nochmal = modus === 'faehigkeit' && aktFa(f)?.id === neu;
    faWahl = neu; faFigur = null;
    if (nochmal && g.faehigkeitZiele(f, undefined, x).typ === 'keins') { g.faehigkeit(f, null, { fa: neu, gas: gasWahl }); modus = null; }
    else modus = 'faehigkeit';
    hudMalen(); return;
  }
  faFigur = null;
  // Ohne Ziel: Der erste Druck zeigt, was passiert, der zweite setzt es ein
  if (id === 'faehigkeit' && modus === 'faehigkeit' && faZiele(f).typ === 'keins') { const fa = aktFa(f); if (g.kannFaehigkeit(f, fa)) { g.faehigkeit(f, null, { fa: fa.id, gas: gasWahl }); modus = null; hudMalen(); } return; }
  if (id === 'hilfs' && g.hilfsZiele(f).typ === 'keins' && modus === 'hilfs') { if (g.kannHilfs(f)) { g.hilfsmittel(f, null); modus = null; hudMalen(); } return; }
  modus = modus === id ? (g.zustand.bewegt ? 'aktion' : 'bewegen') : id;
  hudMalen();
}

// Infotafel einer Figur: Werte als Symbole, darunter ihre Züge mit den wichtigsten Zahlen, dann die Ausrüstung.
// Längere Texte (Fähigkeit, Hilfsmittel) sind auf zwei Zeilen gekürzt und klappen per Klick auf. Details im Tooltip.
const WERTE = [['bew', 'bew', 'Bewegung: so viele Felder beim Laufen'], ['nah', 'nah', 'Nahkampf: Bonus auf 2W6'], ['fern', 'fern', 'Fernkampf: Bonus auf 2W6'], ['ruest', 'ruest', 'Rüstung: zieht so viel Schaden ab'], ['wille', 'wille', 'Wille: Bonus auf Willensproben']];
const offenSet = new Set();
function infoMalen() {
  const box = $('g-info'), n = g.aktiv ? g.aktiv.n : auswahl, f = n != null ? g.figuren[n] : null;
  if (!f || g.phase === 'aufstellen' && f.team !== SPIELER) { box.hidden = true; return; }
  box.hidden = false;
  const meins = f.team === SPIELER, dran = g.aktiv === f && meins && g.phase === 'kampf' && !g.ende;
  box.classList.toggle('feind', !meins);
  box.classList.toggle('dran', dran);
  const vz = v => (v >= 0 ? '+' : '−') + Math.abs(v), wv = (k, v) => (k === 'nah' || k === 'fern' || k === 'wille') && v > 0 ? '+' + v : String(v);
  const werte = WERTE.map(([k, ic, lang]) => `<span class="fi-wert" title="${esc(lang)}">${icon(ic)}<b>${wv(k, f.w[k])}</b></span>`).join('');
  const zst = zustaende(f).map(z => `<span class="${z.gut ? 'gut' : ''}" title="${esc(z.tipp)}">${esc(z.t)}</span>`).join('');
  // Züge der Figur
  const nah = waffeNah(f), fern = waffeFern(f), hilfs = AUSRUESTUNG[f.ausr.hilfs], z = dran ? g.zustand : null;
  const geht = dran ? { bewegen: !z.bewegt, rennen: g.kannRennen(f), nah: g.aktionFrei(f) && g.nahZiele(f).length > 0, fern: g.aktionFrei(f) && g.fernZiele(f).length > 0, faehigkeit: g.kannFaehigkeit(f), hilfs: g.kannHilfs(f), deckung: g.aktionFrei(f) && !z.nurAngriff } : null;
  const zug = (id, ic, name, werte, text = '', zusatz = '', fa = null) => {
    const info = fa ? { text: `${fa.name} (${kostenText(fa)}): ${fa.text}`, grund: faehGrund(g, f, fa) } : aktionInfo(g, f, id);
    const kann = !geht || (fa ? !info.grund : geht[id]), offen = offenSet.has(id);
    return `<li class="fi-zug${kann ? '' : ' weg'}${dran && kann ? ' wählbar' : ''}${modus === id && dran ? ' an' : ''}" ${dran && kann ? `data-aktion="${id}"` : ''} title="${esc(info.text + (!kann && info.grund ? ' ' + info.grund : ''))}">
      ${icon(ic)}<span class="fi-name">${esc(name)}${zusatz}</span><span class="fi-zahl">${werte}</span>
      ${text ? `<p class="fi-text${offen ? ' offen' : ''}" data-offen="${id}">${esc(text)}</p>` : ''}</li>`;
  };
  const zuege = [
    zug('bewegen', 'bew', 'Laufen', `${g.bewegung(f)} Felder`),
    zug('rennen', 'rennen', 'Rennen', `${g.rennWeite(f)} Felder`, '', ' <small>ganzer Zug</small>'),
    zug('nah', 'nah', nah.name, `2W6${vz(f.w.nah)} · ${nah.schaden ?? 2} Schaden`),
    fern ? zug('fern', 'fern', fern.name, `2W6${vz(f.w.fern)} · ${fern.schaden ?? 2} Schaden · ${g.reichweite(f, fern)} weit`) : '',
    ...g.faehListe(f).map(x => zug('faeh:' + x.id, x.signatur ? 'stufe' : 'faehigkeit', x.name, kostenText(x), x.text, x.signatur ? ' <small>eigene</small>' : x.grund ? ' <small>Grundtechnik</small>' : '', x)),
    hilfs ? zug('hilfs', 'hilfs', hilfs.name, f.hilfsFrei ? 'bereit' : 'verbraucht', itemText(f.ausr.hilfs)) : '',
    zug('deckung', 'deckung', 'Deckung', 'Schützen −1 Würfel'),
  ].join('');
  // Restliche Ausrüstung als kleine Kacheln
  const teile = ['ruestung', 'kopf', 'zweit'].map(platz => { const id = f.ausr[platz], i = id && AUSRUESTUNG[id]; return i ? `<span class="fi-teil" title="${esc(itemText(id) || i.name)}">${esc(i.name)}${i.ruest ? ` <b>+${i.ruest}</b>` : ''}</span>` : ''; }).join('');
  box.innerHTML = `<div class="fi-kopf"><canvas id="g-portraet" width="64" height="76"></canvas><div><b>${esc(f.name)}</b><span class="fi-unter">${klasseHtml(f.klasse, f.ober)}${!meins ? '<span class="fi-seite">Gegner</span>' : dran ? '<span class="fi-seite dran">am Zug</span>' : ''}</span>
      <div class="lebensbalken"><i style="width:${Math.max(0, f.leben / f.max * 100)}%"></i></div><small class="fi-leben">${icon('leben')}${Math.max(0, f.leben)} / ${f.max} Leben</small>${kraftHtml(f)}</div></div>
    <div class="fi-werte">${werte}</div>
    ${zst ? `<div class="zustaende">${zst}</div>` : ''}
    <ul class="fi-zuege">${zuege}</ul>
    ${teile ? `<div class="fi-ausr">${teile}</div>` : ''}
    ${talenteHtml(f)}`;
  box.querySelectorAll('[data-offen]').forEach(p => p.onclick = e => { e.stopPropagation(); const id = p.dataset.offen; offenSet.has(id) ? offenSet.delete(id) : offenSet.add(id); p.classList.toggle('offen'); });
  box.querySelectorAll('li[data-aktion]').forEach(li => li.onclick = () => aktion(li.dataset.aktion));
  portraet($('g-portraet'), f.id, f.ausr, f.unter, f.team);
}

// Kraft (je Rubrik eigenes Zeichen), Wut beim Berserker, Verderbnis beim Hexer
// Gelernte Talente als kleine Zeile (der Text steht im Tooltip)
function talenteHtml(f) {
  const t = (f.talente || []).map(id => talentInfo(f.def, id)).filter(Boolean);
  if (!t.length) return '';
  return `<div class="fi-talente"><small>Weg ${esc(t[0].weg.name)}</small>${t.map(x => `<span class="fi-teil" title="${esc(x.text)}">Talent ${x.nr}</span>`).join('')}<p>${t.map(x => esc(x.text)).join(' ')}</p></div>`;
}
function kraftHtml(f) {
  const q = KRAFT_QUELLE[f.ober], punkte = (n, max, cls) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? cls : ''}"></i>`).join('');
  let h = `<span class="fi-kraft" title="${esc(`${q?.kraft || 'Kraft'}: ${q?.name || ''}. Fähigkeiten kosten Kraft, sie reicht für das ganze Gefecht.${q?.regel ? ' ' + q.regel : ''}`)}">${icon(q?.icon || 'faehigkeit')}<span><b>${f.kraft}</b>/${f.kraftMax} Kraft</span><span class="punkte">${punkte(f.kraft, f.kraftMax, 'voll')}</span></span>`;
  if (f.klasse === 'berserker') h += `<span class="fi-kraft wut" title="Wut: jeder Treffer gegen ihn und jeder Niedergestreckte gibt 1. Beim Nahkampf je Wut +1 Schaden."><span>Wut <b>${f.wut || 0}</b>/${f.wutMax}</span><span class="punkte">${punkte(f.wut || 0, f.wutMax, 'wut')}</span></span>`;
  if (f.klasse === 'hexer' && !f.reliquie) { const v = f.def?.verfall ? 'Verfall' : 'Verderbnis'; h += `<span class="fi-kraft verderbnis" title="${v}: ab 3 droht er zum Gefäß zu werden.">${v} <b>${f.verderbnis || 0}</b></span>`; }
  return `<div class="fi-kraefte">${h}</div>`;
}

// ---------- Verlauf: was zuletzt passiert ist, in kurzen Zeilen ----------
let verlauf = [];
const QUELLE = { nah: 'Nahkampf', fern: 'Schuss', draht: 'Stacheldraht', gas: 'Gas', brand: 'Feuer', blutung: 'Blutung', seuche: 'Seuche', explosion: 'Explosion' };
const ZUSTAND_TEXT = { brand: 'brennt', blutung: 'blutet', seuche: 'hat die Seuche', genietet: 'ist festgenietet', verwirrt: 'ist eingeschüchtert', traenen: 'ist geblendet', bestohlen: 'wurde bestohlen', gepfaendet: 'ist gebannt', markiert: 'ist markiert', verborgen: 'ist verborgen', fluch: 'ist verflucht', gefordert: 'ist herausgefordert', schutz: 'steht unter einem Schutzwort', unbeugsam: 'ist unbeugsam', pakt: 'schließt einen Pakt', erkannt: 'ist aufgedeckt', konserve: 'bekommt eine Blutkonserve', uebermensch: 'wird übermenschlich' };
function verlaufAus(e) {
  const F = n => g.figuren[n], name = n => F(n)?.name || '', seite = n => F(n)?.team === SPIELER ? 'du' : 'feind';
  let t = null, art = '';
  switch (e.art) {
    case 'runde': t = `Runde ${e.runde}`; art = 'runde'; break;
    case 'angriff': t = `${name(e.n)} ${e.nah ? 'greift' : 'schießt auf'} ${name(e.an)}${e.nah ? ' an' : ''}: ${e.patzer ? 'Patzer' : e.krit ? 'kritischer Treffer' : e.erfolg ? 'Treffer' : 'daneben'}`; art = seite(e.n); break;
    case 'schaden': t = `${name(e.n)} −${e.wert} Leben${QUELLE[e.quelle] && e.quelle !== 'nah' && e.quelle !== 'fern' ? ` (${QUELLE[e.quelle]})` : ''}`; art = 'schlecht'; break;
    case 'heilung': t = `${name(e.n)} +${e.wert} Leben`; art = 'gut'; break;
    case 'nieder': t = `${name(e.n)} ist niedergestreckt`; art = 'schlecht'; break;
    case 'aufstehen': t = e.marionette ? `${name(e.n)} steht als Marionette auf` : `${name(e.n)} steht wieder auf`; art = e.marionette ? seite(e.n) : 'gut'; break;
    case 'faehigkeit': {
      t = `${name(e.n)}: ${e.name}${e.an != null ? ` auf ${name(e.an)}` : ''}`; art = seite(e.n);
      // Was die Fähigkeit tut, kurz einblenden, damit klar ist, was gerade passiert ist
      const fa = F(e.n) && g.faehVon(F(e.n), e.fid);
      if (fa) toast(`${F(e.n).team === SPIELER ? '' : 'Gegner: '}${fa.name}. ${fa.text}`);
      break;
    }
    case 'hilfs': t = `${name(e.n)} nutzt ${e.name}${e.an != null ? ` bei ${name(e.an)}` : ''}`; art = seite(e.n); break;
    case 'zustand': if (ZUSTAND_TEXT[e.z]) { t = `${name(e.n)} ${ZUSTAND_TEXT[e.z]}`; art = 'schlecht'; } break;
    case 'text': t = `${name(e.n)}: ${e.text}`; break;
    case 'kristall': t = `${name(e.n)} hebt eine Kiste auf`; art = seite(e.n); break;
    case 'stellung': t = e.team === SPIELER ? 'Ein Feldzeichen gehört jetzt dir' : e.team ? 'Ein Feldzeichen gehört jetzt dem Gegner' : null; art = e.team === SPIELER ? 'du' : 'feind'; break;
    case 'gas': t = `${GAS[e.gas]?.name || 'Gas'} breitet sich aus`; break;
  }
  if (!t) return;
  verlauf.push({ t, art }); if (verlauf.length > 7) verlauf.shift();
  verlaufMalen();
}
function verlaufMalen() {
  const box = $('g-verlauf');
  if (!g || demo || !verlauf.length) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<b>Verlauf</b><ol>${verlauf.map((v, i) => `<li class="${v.art}${i < verlauf.length - 4 ? ' alt' : ''}">${esc(v.t)}</li>`).join('')}</ol>`;
}

// ---------- Feld erklären: Karte neben dem angeklickten Feld ----------
function feldTafel() {
  const box = $('g-feld');
  const info = feldWahl && g && !demo ? feldInfo(g, feldWahl.c, feldWahl.r) : null;
  if (!info) { feldWahl = null; box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<button class="schliessen" aria-label="Schließen">×</button><b>${esc(info.titel)}</b><ul>${info.punkte.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`;
  box.querySelector('.schliessen').onclick = () => { feldWahl = null; feldTafel(); };
  feldTafelSetzen();
}
function feldTafelSetzen() {
  const box = $('g-feld');
  if (!feldWahl || box.hidden) return;
  const [x, y] = ctx.buehne.hexPos(feldWahl.c, feldWahl.r, 0.3), b = box.offsetWidth, h = box.offsetHeight, rechts = x + ctx.buehne.s * 1.1;
  const links = rechts + b > innerWidth - 8 ? x - ctx.buehne.s * 1.1 - b : rechts;
  box.style.left = Math.max(8, Math.min(innerWidth - b - 8, links)) + 'px';
  box.style.top = Math.max(70, Math.min(innerHeight - h - 8, y - h / 2)) + 'px';
}

// ---------- Ansicht: kleine Knöpfe rechts ----------
let ansichtAlt = null;
function ansichtKnoepfe() {
  const geaendert = ctx.buehne.ansichtGeaendert();
  if (geaendert === ansichtAlt) return;
  ansichtAlt = geaendert;
  $('g-ansicht').querySelector('[data-ansicht="alles"]').classList.toggle('an', geaendert);
}

// ---------- Hinweise beim ersten Mal ----------
function hinweiseStarten(anlass) {
  if (!g || demo || ctx.einst.hinweise === false) return;
  const neu = hinweiseFuer(g, anlass, { touch: istTouch() }).filter(h => !hinweise.some(x => x.id === h.id));
  if (!neu.length) return;
  if (!hinweise.length) hinweisGesamt = 0;
  hinweise.push(...neu); hinweisGesamt += neu.length;
  hinweisMalen();
}
function hinweisMalen() {
  const box = $('g-hinweis'), h = hinweise[0];
  if (!h || !g || demo) { box.hidden = true; return; }
  box.hidden = false;
  const nr = hinweisGesamt - hinweise.length + 1;
  box.innerHTML = `<div class="hw-kopf">${icon('info')}<b>${esc(h.titel)}</b>${hinweisGesamt > 1 ? `<span class="hw-zahl">${nr} von ${hinweisGesamt}</span>` : ''}</div>
    <p>${esc(h.text)}</p>${h.felder ? '<p class="hw-markiert">Auf dem Feld gelb markiert.</p>' : ''}
    <div class="knopf-zeile"><button class="knopf leise klein" id="hw-aus">Keine Hinweise mehr</button><button class="knopf haupt klein" id="hw-weiter">${hinweise.length > 1 ? 'Weiter' : 'Verstanden'}</button></div>`;
  $('hw-weiter').onclick = () => { hinweisGesehen(h.id); hinweise.shift(); hinweisMalen(); };
  $('hw-aus').onclick = () => {
    for (const x of hinweise) hinweisGesehen(x.id);
    hinweise = []; hinweisMalen(); ctx.einstSetzen?.('hinweise', false);
    toast('Hinweise sind aus. In den Einstellungen kannst du sie wieder einschalten.');
  };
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
let wurfBis = 0;
function ereignisAnzeigen(e, dauer) {
  if (e.art === 'runde') {
    const du = e.beginnt === SPIELER;
    banner(`Runde ${e.runde}`, `${du ? 'Du beginnst' : 'Der Gegner beginnt'} (Initiative ${e.wurf.a} gegen ${e.wurf.b})`);
    hudMalen();
  } else if (e.art === 'zug' || e.art === 'fertig' || e.art === 'nieder' || e.art === 'kristall' || e.art === 'aufstehen' || e.art === 'stellung') hudMalen();
  else if (e.art === 'gebiet') { banner('Die Front', `Ihr haltet ${e.a} Reihen, der Gegner ${e.b}`); hudMalen(); }
  else if (e.art === 'front') hudMalen();
  else if (e.art === 'punkte') { banner('Feldzeichen gezählt', `Ihr ${e.a}, der Gegner ${e.b}`); hudMalen(); }
  else if ((e.art === 'angriff' || e.art === 'wurf') && ctx.einst.wuerfel !== false) return wurfZeigen(e);
  else if (e.art === 'aktiv' || e.art === 'schaden' || e.art === 'heilung') infoMalen();
}
// Würfel in 3D auf einem kleinen Brett (wuerfel.js). Ohne WebGL bleibt es bei den flachen Würfeln.
let brett = null, brettFehlt = false;
function brettHolen() {
  if (brett || brettFehlt) return brett;
  const box = $('g-wurf');
  box.innerHTML = '<span class="titel"></span><div class="wurf-brett"><canvas></canvas><div class="wurf-zahlen"></div></div><div class="wurf-text"></div>';
  try { brett = new Wuerfelbrett(box.querySelector('canvas'), box.querySelector('.wurf-zahlen')); } catch { brettFehlt = true; box.innerHTML = ''; }
  return brett;
}
function wurfWeg() { wurfBis = 0; const box = $('g-wurf'); box.hidden = true; box.classList.remove('geht'); brett?.ruhen(); }
// Ausblenden nach Spielzeit (tick), nicht nach Uhr: so bleibt der Wurf stehen, solange das Spiel steht
function wurfAblauf(zeit) {
  const box = $('g-wurf');
  if (box.classList.contains('geht')) wurfWeg(); else { box.classList.add('geht'); wurfBis = zeit + 0.26; }
}
// Gibt zurück, wie lange das Gefecht auf den Wurf wartet (Sekunden)
function wurfZeigen(e) {
  const box = $('g-wurf'), wer = g.figuren[e.n], an = e.an != null ? g.figuren[e.an] : null;
  const titel = e.art === 'angriff' ? `${wer.name} ${e.nah ? 'greift' : 'schießt auf'} ${an ? an.name : ''}${e.nah ? ' an' : ''}` : `${wer.name}: ${e.probe}probe`;
  const ergebnis = e.patzer ? 'Patzer' : e.krit ? 'Kritischer Treffer' : e.erfolg ? (e.art === 'angriff' ? 'Treffer' : 'Geschafft') : (e.art === 'angriff' ? 'Daneben' : 'Misslungen');
  const t = tempo(), f = Math.max(0.45, t);
  box.className = 'wurf-anzeige ' + (e.erfolg ? 'gut' : 'schlecht') + (e.krit ? ' krit' : '') + (e.patzer ? ' patzer' : '');
  box.hidden = false;
  const summe = `<span class="summe">${e.summe} ${e.bonus >= 0 ? '+' : '−'} ${Math.abs(e.bonus)} = <b>${e.summe + e.bonus}</b><small>, nötig ${e.ziel}</small></span><span class="ergebnis">${ergebnis}</span>`;
  const b = brettHolen();
  let zeit = { markiert: 0.2 * f, fertig: 0.35 * f };
  if (b) {
    box.querySelector('.titel').textContent = titel;
    const tx = box.querySelector('.wurf-text');
    tx.innerHTML = summe; tx.className = 'wurf-text';
    zeit = b.werfen({ werte: e.w, behalten: e.behalten, design: ctx.einst.wuerfelDesign || STANDARD_DESIGN, f, krit: e.krit, patzer: e.patzer,
      bei: art => tx.classList.add(art === 'markiert' ? 'summe-an' : 'ergebnis-an') });
  } else {
    box.innerHTML = `<span class="titel">${esc(titel)}</span>
      <div class="wuerfel-reihe">${e.w.map((v, i) => `<span class="w6${e.behalten.includes(i) ? '' : ' weg'}">${v}</span>`).join('')}</div><div class="wurf-text summe-an ergebnis-an">${summe}</div>`;
  }
  wurfBis = performance.now() / 1000 + zeit.fertig + 1.2 * f;
  return t < 0.3 ? 0 : zeit.fertig + 0.05 * f;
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
  const c = $('welt'), B = () => ctx.buehne;
  c.addEventListener('pointermove', e => {
    if (!g || demo || e.pointerType === 'touch') return;
    if (B().ziehtGerade()) { hoverHex = null; hoverFig = null; $('g-ziel').hidden = true; return; }
    const u = unterZeiger(e.clientX, e.clientY);
    hoverHex = u.h; hoverFig = u.n;
    zielhilfe(e.clientX, e.clientY);
  });
  c.addEventListener('pointerleave', () => { hoverHex = null; hoverFig = null; $('g-ziel').hidden = true; });
  c.addEventListener('click', e => {
    if (B().klickGesperrt()) return;
    if (!g || demo) return;
    const touch = e.pointerType === 'touch' || istTouch();
    klick(e.clientX, e.clientY, touch);
    if (!touch && g) zielhilfe(e.clientX, e.clientY);
  });
  // Ansicht: Q/E drehen, +/− zoomen, Pfeile schieben, 0 zeigt alles
  const ANSICHT = {
    q: () => B().ansichtDrehen(Math.PI / 4), e: () => B().ansichtDrehen(-Math.PI / 4),
    '+': () => B().ansichtZoom(1.35), '=': () => B().ansichtZoom(1.35), '-': () => B().ansichtZoom(1 / 1.35),
    '0': () => B().ansichtZuruecksetzen(), Home: () => B().ansichtZuruecksetzen(),
    ArrowLeft: () => B().ansichtSchieben(-1.8, 0), ArrowRight: () => B().ansichtSchieben(1.8, 0), ArrowUp: () => B().ansichtSchieben(0, 1.8), ArrowDown: () => B().ansichtSchieben(0, -1.8),
  };
  addEventListener('keydown', e => {
    if (!g || demo || ctx.schirm() !== 'gefecht' || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea')) return;
    const a = ANSICHT[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (a && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); a(); return; }
    if (modus === 'faehigkeit' && /^[1-9]$/.test(e.key) && g.aktiv) { const x = g.faehListe(g.aktiv)[+e.key - 1]; if (x) { e.preventDefault(); aktion('faeh:' + x.id); } return; }
    const t = { b: 'bewegen', r: 'rennen', n: 'nah', s: 'fern', f: 'faehigkeit', h: 'hilfs', d: 'deckung', ' ': 'fertig' }[e.key.toLowerCase()];
    if (t) { e.preventDefault(); if (g.phase === 'aufstellen' && e.key === ' ') $('g-los')?.click(); else aktion(t); }
  });
  $('g-ansicht').addEventListener('click', e => {
    const k = e.target.closest('[data-ansicht]')?.dataset.ansicht; if (!k) return;
    ({ links: () => B().ansichtDrehen(Math.PI / 4), rechts: () => B().ansichtDrehen(-Math.PI / 4), rein: () => B().ansichtZoom(1.35), raus: () => B().ansichtZoom(1 / 1.35), alles: () => B().ansichtZuruecksetzen() })[k]?.();
  });
}
// Was liegt unter dem Zeiger? Trifft der Zeiger eine Figur oder ein Feld, auf dem eine steht, gilt das Feld dieser Figur.
function unterZeiger(x, y) {
  const B = ctx.buehne;
  let n = B.figurUnter(x, y), h = B.hexUnter(x, y);
  if (n == null && h) { const da = g.figurAuf(h.c, h.r); if (da) n = da.n; }
  if (n != null) { const f = g.figuren[n]; if (f && f.c >= 0) h = { c: f.c, r: f.r }; }
  return { n, h };
}
// Kurzer Hinweis am Mauszeiger: Trefferchance und Schaden, sonst was auf dem Feld ist
function zielhilfe(x, y, touchZiel = null) {
  const box = $('g-ziel'), f = g?.aktiv;
  const n = touchZiel ?? hoverFig;
  const z = n != null ? g.figuren[n] : null, art = f && f.team === SPIELER && z && !laeuftNoch() ? angriffsArt(f, z) : null;
  if (art) {
    const v = g.vorschau(f, z, art, { sturm: art === 'nah' && g.sturmBonus() });
    box.classList.remove('feld', 'figur-karte'); box.dataset.karte = '';
    box.innerHTML = `${art === 'nah' ? 'Nahkampf' : 'Schuss'} auf ${esc(z.name)}<br><b>${Math.round(v.chance * 100)} %</b> Trefferchance, ${v.schaden} Schaden
      ${v.gruende.length ? `<span class="gr">${v.gruende.map(esc).join(', ')}</span>` : ''}${touchZiel != null ? '<span class="gr">Nochmal tippen zum Angreifen</span>' : ''}`;
  } else if (z && z.c >= 0) {
    // Über einer Figur ohne Angriff: kleine Karte mit Kopfbild, Name, Rolle und Zustand
    const eigen = z.team === SPIELER, frei = eigen && !f && g.amZug === SPIELER && g.phase === 'kampf' && g.kannAktivieren(z);
    const lage = z.nieder ? 'niedergestreckt' : z.aktiviert && g.phase === 'kampf' ? 'war diese Runde schon dran' : '';
    const schl = [z.n, z.leben, z.nieder, z.aktiviert, frei, JSON.stringify(z.z)].join('|');
    if (box.dataset.karte !== schl) {
      box.dataset.karte = schl;
      box.classList.remove('feld'); box.classList.add('figur-karte');
      box.classList.toggle('feind', !eigen);
      const zs = zustaende(z).map(x => x.t);
      box.innerHTML = `<canvas width="60" height="60"></canvas><div class="fk-text">
        <span class="fk-seite">${eigen ? 'Deine Bande' : esc(UNTER[z.unter]?.name || 'Gegner')}</span>
        <b>${esc(z.name)}</b>${klasseHtml(z.klasse, z.ober)}
        <span class="fk-leben"><i style="width:${Math.max(0, Math.min(100, z.leben / z.max * 100))}%"></i></span>
        <span class="gr">${z.leben} von ${z.max} Leben${lage ? ` · ${esc(lage)}` : ''}${zs.length ? ` · ${esc(zs.join(', '))}` : ''}</span>
        ${frei ? '<span class="gr weg">Klicken, um mit ihm zu ziehen</span>' : ''}</div>`;
      portraet(box.querySelector('canvas'), z.id, z.ausr, z.unter, z.team, true);
    }
  } else {
    box.classList.remove('figur-karte', 'feind'); box.dataset.karte = '';
    const offen = feldWahl && hoverHex && feldWahl.c === hoverHex.c && feldWahl.r === hoverHex.r;
    const kurz = touchZiel == null && n == null && hoverHex && !offen ? feldKurz(g, hoverHex.c, hoverHex.r) : null;
    let weg = '';
    if (touchZiel == null && n == null && hoverHex && f && f.team === SPIELER && (modus === 'bewegen' || modus === 'rennen') && !laeuftNoch()) {
      const w = (modus === 'rennen' ? g.wege(f, g.rennWeite(f)) : g.wege(f)).get(hoverHex.c + ',' + hoverHex.r);
      if (w && w.kosten > 0) weg = `${w.kosten} von ${modus === 'rennen' ? g.rennWeite(f) : g.bewegung(f)} Bewegung`;
    }
    if (!kurz && !weg) { box.hidden = true; return; }
    box.classList.add('feld');
    box.innerHTML = `${kurz ? `<b>${esc(kurz.titel)}</b>${kurz.was ? `<span class="gr">${esc(kurz.was)}</span>` : ''}` : ''}${weg ? `<span class="gr weg">${esc(weg)}</span>` : ''}`;
  }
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
  const B = ctx.buehne, { n, h } = unterZeiger(x, y), fig = n != null ? g.figuren[n] : null;
  // Passiert sonst nichts, erklärt ein Klick das Feld. Nochmal aufs selbe Feld schließt die Erklärung.
  const vorher = feldWahl; feldWahl = null;
  const fertig = () => feldTafel();
  const erklaeren = () => { if (!fig && h && !(vorher && vorher.c === h.c && vorher.r === h.r) && feldInfo(g, h.c, h.r)) feldWahl = h; feldTafel(); };
  const zeigen = x => { auswahl = x.n; infoMalen(); fertig(); };
  if (laeuftNoch() && g.phase !== 'aufstellen') return erklaeren();
  // Aufstellung
  if (g.phase === 'aufstellen') {
    if (fig && fig.team === SPIELER) { setzWahl = fig.n; return zeigen(fig); }
    if (h && setzWahl != null && g.setzen(g.figuren[setzWahl], h.c, h.r)) { B.angleichen(); ctx.gefechtGesichert(); return fertig(); }
    if (fig) return zeigen(fig);
    return erklaeren();
  }
  if (g.ende || g.phase !== 'kampf') return erklaeren();
  const f = g.aktiv;
  if (g.amZug !== SPIELER || (f && f.team !== SPIELER)) return fig ? zeigen(fig) : erklaeren();
  // Noch keine Figur aktiv: eigene wählen
  if (!f) {
    if (fig && fig.team === SPIELER && g.kannAktivieren(fig)) { auswahl = fig.n; g.aktivieren(fig); modus = null; hudMalen(); hinweiseStarten('zug'); return fertig(); }
    if (fig) { zeigen(fig); if (fig.team === SPIELER && fig.aktiviert) toast(`${fig.name} war in dieser Runde schon dran.`); return; }
    return erklaeren();
  }
  // Ziel für Fähigkeit oder Hilfsmittel
  if (modus === 'faehigkeit' || modus === 'hilfs') {
    const fa = modus === 'faehigkeit' ? aktFa(f) : null;
    // Vorrücken: erst den Verbündeten, dann das Feld
    if (fa?.zweit === 'feld' && faFigur != null) {
      const t = g.figuren[faFigur];
      if (h && g.zweitZiele(f, fa, t).some(([c, r]) => c === h.c && r === h.r)) { if (g.faehigkeit(f, t, { fa: fa.id, feld: [h.c, h.r] })) { modus = null; faFigur = null; hudMalen(); } return fertig(); }
      if (fig === t) { faFigur = null; hudMalen(); return fertig(); }
    }
    const zl = modus === 'faehigkeit' ? faZiele(f) : g.hilfsZiele(f);
    let ziel = null;
    if (zl.typ === 'figur' && fig && zl.liste.includes(fig)) ziel = fig;
    if (zl.typ === 'figur' && !ziel && h) { const leib = g.figurAuf(h.c, h.r, true); if (leib && zl.liste.includes(leib)) ziel = leib; }
    if (zl.typ === 'feld' && h && zl.liste.some(([c, r]) => c === h.c && r === h.r)) ziel = [h.c, h.r];
    if (!ziel) return fig ? zeigen(fig) : erklaeren();
    if (fa?.zweit === 'feld') { faFigur = ziel.n; hudMalen(); return fertig(); }
    const ok = modus === 'faehigkeit' ? g.faehigkeit(f, ziel, { fa: fa.id, gas: gasWahl }) : g.hilfsmittel(f, ziel);
    if (ok) { modus = null; hudMalen(); }
    return fertig();
  }
  // Angriff auf einen Gegner
  if (fig && fig.team !== SPIELER) {
    const art = angriffsArt(f, fig);
    if (!art) return zeigen(fig);
    if (touch && bestaetigen !== fig.n) { bestaetigen = fig.n; const [sx, sy] = B.hexPos(fig.c, fig.r, 1.6); zielhilfe(sx, sy, fig.n); return fertig(); }
    bestaetigen = null; $('g-ziel').hidden = true;
    if (art === 'nah') g.angreifenNah(f, fig); else g.angreifenFern(f, fig);
    modus = null; hudMalen();
    return fertig();
  }
  // Laufen oder Rennen
  if (h && !fig && (modus === 'bewegen' || modus === 'rennen')) {
    if (g.bewegen(f, h.c, h.r, modus === 'rennen')) { modus = null; hoverHex = null; hudMalen(); return fertig(); }
  }
  if (fig) return zeigen(fig);
  erklaeren();
}

// Wird von außen bei Größenänderung aufgerufen
export function hud() { if (g && !demo) hudMalen(); }
