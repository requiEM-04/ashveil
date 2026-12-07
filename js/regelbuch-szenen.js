// Beispielkämpfe für das Regelbuch: kleine Lagen auf dem echten Hexfeld, gespielt mit der echten Regelmaschine.
// Jede Szene sucht sich einen Zufallsstand, bei dem die Würfel so fallen, wie die Erklärung es braucht (wunsch),
// und liefert die Ereignisse je Schritt. Die Oberfläche (regelbuch.js) spielt sie langsam ab.
import { Gefecht, SPALTEN, REIHEN, abstand } from './regeln.js?v=2.12.0';

// Figuren: { t: 'a'|'b', id, c, r, ausr? }. Gelände: [[c, r, typ], ...]. Feldzeichen: [[c, r], ...].
// sicht: sichtbarer Ausschnitt [c0, c1, r0, r1]. schritte: { text, tun(g, F), schnell?, zeigen? }.
export const SZENEN = {
  zug: {
    titel: 'Eine Runde',
    text: 'Zwei gegen zwei auf offenem Feld.',
    sicht: [1, 7, 2, 8],
    gelaende: [[3, 5, 'deckung'], [4, 5, 'deckung'], [1, 4, 'krater'], [6, 4, 'graben'], [7, 4, 'graben']],
    figuren: [
      { t: 'a', id: 'rektor', c: 3, r: 8, ausr: { nah: 'saebel', fern: 'revolver' } },
      { t: 'a', id: 'mineur', c: 5, r: 8, ausr: { nah: 'saebel' } },
      { t: 'b', id: 'gemeindeschuetze', c: 2, r: 2, ausr: { fern: 'muskete' } },
      { t: 'b', id: 'bussgaenger', c: 5, r: 2, ausr: { nah: 'flegel' } },
    ],
    schritte: [
      { text: 'Jede Runde beginnt mit der Initiative. Beide Seiten werfen 2W6, wer einen Hauptmann dabei hat, rechnet 1 dazu. Die höhere Seite fängt an.', tun: g => g.beginnen() },
      { text: 'Du wählst eine Figur, die in dieser Runde noch nicht dran war. Der Mineur läuft bis zu 4 Felder weit (sein Wert für Bewegung) und duckt sich hinter die Sandsäcke. Sandsäcke kosten 2 Bewegung.', tun: (g, F) => { zug(g, F[1]); ziehe(g, F[1], [4, 5]); g.beenden(F[1]); }, zeigen: { wege: 1 } },
      { text: 'Jetzt ist der Gegner dran, immer abwechselnd eine Figur. Sein Musketier bleibt stehen und schießt auf den Rektor.', tun: (g, F) => { zug(g, F[2]); g.angreifenFern(F[2], F[0]); if (g.aktiv) g.beenden(F[2]); } },
      { text: 'Wieder du. Der Rektor rennt: doppelt so weit wie beim Laufen. Dafür ist Rennen sein ganzer Zug, danach kann er nichts mehr tun.', tun: (g, F) => { zug(g, F[0]); ziehe(g, F[0], [6, 4], true); if (g.aktiv) g.beenden(F[0]); } },
      { text: 'Zuletzt der Bußgänger. Er läuft auf den Mineur zu. Wenn alle dran waren, endet die Runde, und die nächste beginnt wieder mit der Initiative.', tun: (g, F) => { zug(g, F[3]); ziehe(g, F[3], [4, 4]); if (g.aktiv) g.beenden(F[3]); } },
    ],
    wunsch: (g, P) => P[0].some(e => e.art === 'runde' && e.beginnt === 'a') && P[2].some(e => e.art === 'angriff' && e.erfolg),
  },

  sturm: {
    titel: 'Sturmangriff',
    text: 'Wer Anlauf nimmt, schlägt härter zu.',
    sicht: [2, 6, 2, 7],
    gelaende: [[2, 5, 'krater']],
    figuren: [
      { t: 'a', id: 'mineur', c: 4, r: 7, ausr: { nah: 'saebel' } },
      { t: 'b', id: 'bussgaenger', c: 4, r: 3, ausr: { nah: 'flegel' } },
    ],
    vorlauf: g => g.beginnen(),
    schritte: [
      { text: 'Der Mineur steht drei Felder vom Bußgänger entfernt. Er läuft auf ihn zu, mindestens zwei Felder weit.', tun: (g, F) => { zug(g, F[0]); ziehe(g, F[0], nebenan(g, F[1], F[0])); } },
      { text: 'Wer mindestens zwei Felder gelaufen ist und dann zuschlägt, macht einen Sturmangriff: ein Bonuswürfel. Er wirft drei Würfel, die zwei höchsten zählen. Dazu kommt sein Wert für Nahkampf, nötig sind 7.', tun: (g, F) => { g.angreifenNah(F[0], F[1]); } },
    ],
    wunsch: (g, P) => P[1].some(e => e.art === 'angriff' && e.erfolg && !e.krit),
  },

  loesen: {
    titel: 'Loslösen und Wegrennen',
    text: 'Aus dem Nahkampf kommt man nicht umsonst.',
    sicht: [2, 7, 3, 8],
    figuren: [
      { t: 'a', id: 'mineur', c: 3, r: 5, ausr: { nah: 'saebel' } },
      { t: 'a', id: 'rektor', c: 6, r: 5, ausr: { nah: 'saebel', fern: 'revolver' } },
      { t: 'b', id: 'bussgaenger', c: 3, r: 4, ausr: { nah: 'flegel' } },
      { t: 'b', id: 'kirchengardist', c: 6, r: 4, ausr: { fern: 'muskete' } },
    ],
    vorlauf: g => g.beginnen(),
    schritte: [
      { text: 'Der Mineur steht neben dem Bußgänger. Er läuft einfach weg. Wer sich laufend aus dem Nahkampf löst, kassiert einen Hieb: Der Gegner schlägt sofort zu, mit einem Strafwürfel.', tun: (g, F) => { zug(g, F[0]); ziehe(g, F[0], [2, 7]); if (g.aktiv) g.beenden(F[0]); } },
      { text: 'Der Gegner ist dran. Sein Gardist sticht mit dem Bajonett nach dem Rektor.', tun: (g, F) => { zug(g, F[3]); g.angreifenNah(F[3], F[1]); if (g.aktiv) g.beenden(F[3]); } },
      { text: 'Der Rektor rennt statt zu laufen. Wer aus dem Nahkampf wegrennt, kassiert keinen Hieb. Dafür ist sein Zug danach vorbei.', tun: (g, F) => { zug(g, F[1]); ziehe(g, F[1], [7, 8], true); if (g.aktiv) g.beenden(F[1]); } },
    ],
    wunsch: (g, P) => P[0].some(e => e.art === 'angriff' && e.erfolg && !e.krit) && !P[2].some(e => e.art === 'angriff'),
  },

  deckung: {
    titel: 'Schießen und Deckung',
    text: 'Ein Strafwürfel kann alles ändern.',
    sicht: [1, 7, 1, 8],
    gelaende: [[5, 3, 'deckung'], [6, 3, 'deckung'], [2, 5, 'krater']],
    figuren: [
      { t: 'a', id: 'buechsenmacher', c: 2, r: 8, ausr: { fern: 'gewehr' } },
      { t: 'a', id: 'rektor', c: 5, r: 8, ausr: { nah: 'saebel', fern: 'gewehr' } },
      { t: 'b', id: 'gemeindeschuetze', c: 2, r: 2, ausr: { fern: 'muskete' } },
      { t: 'b', id: 'kirchengardist', c: 5, r: 2, ausr: { fern: 'muskete' } },
    ],
    vorlauf: g => g.beginnen(),
    schritte: [
      { text: 'Der Büchsenmacher schießt auf den Musketier, der frei auf dem Feld steht. Zwei Würfel plus sein Wert für Fernkampf, nötig sind 7.', tun: (g, F) => { zug(g, F[0]); g.angreifenFern(F[0], F[2]); if (g.aktiv) g.beenden(F[0]); }, zeigen: { linie: [0, 2] } },
      { text: 'Der Gegner ist dran. Sein Gardist geht in Deckung: Das ist seine Aktion, und sie hält bis zu seinem nächsten Zug. Vor ihm liegen außerdem Sandsäcke.', tun: (g, F) => { zug(g, F[3]); g.inDeckungGehen(F[3]); if (g.aktiv) g.beenden(F[3]); } },
      { text: 'Der Rektor schießt auf den Gardisten in Deckung. Deckung gibt dem Schützen einen Strafwürfel: drei Würfel, aber die zwei niedrigsten zählen.', tun: (g, F) => { zug(g, F[1]); g.angreifenFern(F[1], F[3]); if (g.aktiv) g.beenden(F[1]); }, zeigen: { linie: [1, 3] } },
    ],
    wunsch: (g, P) => P[0].some(e => e.art === 'angriff' && e.erfolg && !e.krit) && P[2].some(e => e.art === 'angriff' && !e.erfolg && !e.patzer && e.w.some(v => v >= 5)),
  },

  sicht: {
    titel: 'Sicht und Anhöhe',
    text: 'Wer nichts sieht, trifft nichts.',
    sicht: [1, 7, 1, 8],
    gelaende: [[4, 7, 'hoehe'], [5, 7, 'hoehe'], [4, 6, 'hoehe'], [5, 4, 'wand'], [6, 4, 'wand'], [4, 4, 'wand']],
    figuren: [
      { t: 'a', id: 'buechsenmacher', c: 4, r: 7, ausr: { fern: 'gewehr' } },
      { t: 'b', id: 'kultist', c: 2, r: 2, ausr: {} },
      { t: 'b', id: 'besessener', c: 5, r: 2, ausr: {} },
    ],
    vorlauf: g => g.beginnen(),
    schritte: [
      { text: 'Der Büchsenmacher steht auf einer Anhöhe. Zum Besessenen hat er keine Sicht: Die Mauer steht dazwischen. Auf ihn kann er nicht schießen.', tun: () => {}, zeigen: { linie: [0, 2] } },
      { text: 'Zum Kultisten ist die Sicht frei. Von oben schießt man mit einem Bonuswürfel: drei Würfel, die zwei höchsten zählen. Wer von unten auf eine Anhöhe schießt, bekommt einen Strafwürfel.', tun: (g, F) => { zug(g, F[0]); g.angreifenFern(F[0], F[1]); if (g.aktiv) g.beenden(F[0]); }, zeigen: { linie: [0, 1] } },
    ],
    wunsch: (g, P) => P[1].some(e => e.art === 'angriff' && e.erfolg && !e.krit),
  },

  gelaende: {
    titel: 'Weg durchs Gelände',
    text: 'Nicht jedes Feld kostet gleich viel.',
    sicht: [1, 7, 3, 9],
    gelaende: [[3, 6, 'draht'], [4, 6, 'draht'], [5, 6, 'draht'], [2, 7, 'deckung'], [6, 7, 'graben'], [6, 5, 'wand'], [1, 5, 'wand']],
    figuren: [
      { t: 'a', id: 'mineur', c: 4, r: 8, ausr: { nah: 'saebel' } },
      { t: 'b', id: 'bussgaenger', c: 4, r: 2, ausr: { nah: 'flegel' } },
    ],
    vorlauf: g => g.beginnen(),
    schritte: [
      { text: 'Hell markiert ist, wohin der Mineur mit seinen 4 Bewegungspunkten kommt. Offenes Feld, Gräben und Krater kosten 1, Sandsäcke und Stacheldraht 2. Durch Mauern geht es nicht.', tun: (g, F) => { zug(g, F[0]); }, zeigen: { wege: 0 } },
      { text: 'Er läuft mitten durch den Stacheldraht. Das kostet 2 Bewegung und 1 Leben, Rüstung hilft dagegen nicht.', tun: (g, F) => { ziehe(g, F[0], [4, 5]); if (g.aktiv) g.beenden(F[0]); } },
    ],
    wunsch: () => true,
  },

  front: {
    titel: 'Die Frontlinie',
    text: 'In normalen Gefechten wird um Gebiet gekämpft.',
    mission: 'front',
    sicht: [0, 8, 2, 8],
    figuren: [
      { t: 'a', id: 'mineur', c: 0, r: 5, ausr: { nah: 'saebel' } },
      { t: 'a', id: 'buechsenmacher', c: 2, r: 5, ausr: { fern: 'gewehr' } },
      { t: 'a', id: 'rektor', c: 4, r: 5, ausr: { nah: 'saebel', fern: 'revolver' } },
      { t: 'b', id: 'bussgaenger', c: 1, r: 4, ausr: { nah: 'flegel' } },
      { t: 'b', id: 'kirchengardist', c: 4, r: 4, ausr: { fern: 'muskete' } },
      { t: 'b', id: 'gemeindeschuetze', c: 7, r: 4, ausr: { fern: 'muskete' } },
    ],
    vorlauf: g => g.beginnen(),
    schritte: [
      { text: 'Das Feld hat drei Abschnitte mit je einer Front: links, Mitte, rechts. Was unter der Linie liegt, hältst du, darüber hält der Gegner.', tun: () => {} },
      { text: 'Alle machen ihren Zug. Gezählt wird am Rundenende: Wer in einem Abschnitt mehr Leute an der Front hat (auf der vordersten eigenen Reihe oder weiter vorn), schiebt sie eine Reihe vor.', tun: g => rundeDurch(g), schnell: true },
      { text: 'Links hast du mehr Leute vorn, dort rückt die Front vor. Rechts steht nur der Gegner, dort weicht sie zurück. In der Mitte steht es gleich. Wer bis in die gegnerische Aufstellung durchbricht, gewinnt sofort, sonst nach 6 Runden, wer mehr Gebiet hält.', tun: () => {} },
    ],
    wunsch: () => true,
  },

  feldzeichen: {
    titel: 'Feldzeichen',
    text: 'Drei Fahnen, und jede zählt jede Runde.',
    sicht: [0, 8, 1, 8],
    feldzeichen: [[1, 4], [4, 4], [7, 4]],
    figuren: [
      { t: 'a', id: 'mineur', c: 1, r: 7, ausr: { nah: 'saebel' } },
      { t: 'a', id: 'rektor', c: 4, r: 7, ausr: { nah: 'saebel', fern: 'revolver' } },
      { t: 'b', id: 'bussgaenger', c: 6, r: 2, ausr: { nah: 'flegel' } },
      { t: 'b', id: 'kirchengardist', c: 4, r: 2, ausr: { fern: 'muskete' } },
    ],
    vorlauf: g => g.beginnen(),
    schritte: [
      { text: 'Ein Feldzeichen gehört der Seite, die mehr Leute darauf oder direkt daneben hat. Der Mineur läuft an das linke Feldzeichen und nimmt es.', tun: (g, F) => { zug(g, F[0]); ziehe(g, F[0], [1, 5]); if (g.aktiv) g.beenden(F[0]); } },
      { text: 'Der Bußgänger des Gegners holt sich das rechte.', tun: (g, F) => { zug(g, F[2]); ziehe(g, F[2], [7, 3]); if (g.aktiv) g.beenden(F[2]); } },
      { text: 'Der Rektor nimmt das mittlere. Der Gardist kommt dazu, jetzt stehen dort gleich viele, also bleibt es beim Rektor. Am Rundenende bringt jedes gehaltene Feldzeichen einen Punkt. Nach 6 Runden gewinnt, wer mehr Punkte hat.', tun: (g, F) => { zug(g, F[1]); ziehe(g, F[1], [4, 5]); if (g.aktiv) g.beenden(F[1]); zug(g, F[3]); ziehe(g, F[3], [4, 3]); if (g.aktiv) g.beenden(F[3]); } },
    ],
    wunsch: () => true,
  },
};

// ---------- Helfer für die Schritte ----------
// Figur aktivieren. Die Szenen halten sich an „abwechselnd“; falls die Initiative anders fiel, ist die Seite trotzdem dran.
export function zug(g, f) {
  if (g.aktiv && g.aktiv !== f) g.beenden(g.aktiv);
  if (g.amZug !== f.team) g.amZug = f.team;
  return g.aktivieren(f);
}
// Zum Feld laufen (oder rennen). Ist es nicht erreichbar, zum erreichbaren Feld, das am nächsten daran liegt.
export function ziehe(g, f, [c, r], rennen = false) {
  const budget = rennen ? g.rennWeite(f) : g.bewegung(f), wege = g.wege(f, budget);
  let best = null, bestA = Infinity, bestK = Infinity;
  for (const [key, w] of wege) {
    const [x, y] = key.split(',').map(Number), a = abstand(x, y, c, r);
    if (w.weg.length < 2) continue;
    if (a < bestA || (a === bestA && w.kosten < bestK)) { best = [x, y]; bestA = a; bestK = w.kosten; }
  }
  return best ? g.bewegen(f, best[0], best[1], rennen) : false;
}
// Ein freies Feld neben dem Ziel, möglichst nah am Läufer
export function nebenan(g, ziel, von) {
  let best = [ziel.c, ziel.r + 1], bestA = Infinity;
  for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
    if (abstand(c, r, ziel.c, ziel.r) !== 1 || g.figurAuf(c, r)) continue;
    const a = abstand(c, r, von.c, von.r);
    if (a < bestA) { best = [c, r]; bestA = a; }
  }
  return best;
}
// Alle, die noch nicht dran waren, beenden ihren Zug ohne Handlung, bis die Runde vorbei ist
export function rundeDurch(g) {
  const runde = g.runde;
  for (let i = 0; i < 40 && g.runde === runde && !g.ende; i++) {
    const f = g.figuren.find(x => x.team === g.amZug && !x.nieder && !x.aktiviert && x.c >= 0) || g.figuren.find(x => !x.nieder && !x.aktiviert && x.c >= 0);
    if (!f) break;
    zug(g, f); if (g.aktiv) g.beenden(f);
  }
}

// ---------- Szene bauen und spielen ----------
function felderFuer(sz) {
  const f = [];
  for (let r = 0; r < REIHEN; r++) { f.push([]); for (let c = 0; c < SPALTEN; c++) f[r].push({ typ: 'frei', gas: null, rauch: 0, kristall: false }); }
  for (const [c, r, typ] of sz.gelaende || []) f[r][c].typ = typ;
  for (const [c, r] of sz.feldzeichen || []) f[r][c].stellung = true;
  f.karte = 'graben';
  return f;
}
// Gefecht für eine Szene mit festem Zufallsstand. Die Rubriken bleiben leer, damit keine Sonderregeln mitspielen.
export function szeneBauen(sz, seed) {
  const mitglieder = t => sz.figuren.map((x, i) => ({ ...x, i })).filter(x => x.t === t).map(x => ({ uid: x.i, id: x.id, ausr: x.ausr || {}, stufen: {}, narben: {} }));
  const g = new Gefecht({ seed, mission: sz.mission || 'demo', bandeA: { unter: '', mitglieder: mitglieder('a') }, bandeB: { unter: '', mitglieder: mitglieder('b') }, felder: felderFuer(sz), rundenMax: 6 });
  const F = sz.figuren.map((x, i) => { const f = g.figuren.find(y => y.uid === i); f.c = x.c; f.r = x.r; return f; });
  return { g, F };
}
// Alle Schritte spielen: { g, F, start (Ereignisse vor Schritt 1), schritte: [Ereignisse je Schritt], zustand: [Stand vor jedem Schritt] }
export function szeneSpielen(sz, seed) {
  const { g, F } = szeneBauen(sz, seed);
  if (sz.vorlauf) sz.vorlauf(g, F);
  const start = g.ereignisse.length, schritte = [];
  let bis = start;
  for (const s of sz.schritte) {
    try { s.tun(g, F); } catch (e) { console.warn('Regelbuch:', sz.titel, e); }
    schritte.push(g.ereignisse.slice(bis)); bis = g.ereignisse.length;
  }
  return { g, F, vorlauf: g.ereignisse.slice(0, start), schritte };
}
// Zufallsstand suchen, bei dem die Würfel zur Erklärung passen
const gefunden = new Map();
export function szeneSeed(id) {
  if (gefunden.has(id)) return gefunden.get(id);
  const sz = SZENEN[id];
  let seed = 1;
  for (let s = 1; s < 3000; s++) {
    const p = szeneSpielen(sz, s);
    if (!sz.wunsch || sz.wunsch(p.g, p.schritte)) { seed = s; break; }
  }
  gefunden.set(id, seed);
  return seed;
}
