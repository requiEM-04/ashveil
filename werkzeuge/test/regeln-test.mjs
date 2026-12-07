// Kleine Regelprüfungen ohne Browser: Laufen, Rennen, Loslösen. Aufruf: node werkzeuge/test/regeln-test.mjs
import { Gefecht, SPALTEN, REIHEN, abstand, nachbarn, gefechtSichern, gefechtLaden } from '../../js/regeln.js';
import { CHARAKTERE, UNTER, listeVon } from '../../js/welt.js';
import { bandeErzeugen } from '../../js/feldzug.js';
import { KLASSEN, RELIQUIE, talentId } from '../../js/klassen.js';

let fehler = 0;
const pruefe = (bed, text) => { console.log((bed ? 'OK   ' : 'FEHL ') + text); if (!bed) fehler++; };

// Leeres, flaches Feld und je zwei Figuren, alle gezielt hingestellt
function aufbau(unterA = 'katholisch', unterB = 'corpus') {
  const felder = Array.from({ length: REIHEN }, () => Array.from({ length: SPALTEN }, () => ({ typ: 'frei', gas: null, rauch: 0, kristall: false })));
  const z = { zs: 7 };
  const g = new Gefecht({ seed: 3, mission: 'front', felder, bandeA: bandeErzeugen(z, unterA, 400), bandeB: bandeErzeugen(z, unterB, 400) });
  g.autoAufstellen('a'); g.autoAufstellen('b'); g.beginnen();
  // Alle außer je einer Figur wegstellen
  const a = g.figuren.find(f => f.team === 'a'), b = g.figuren.find(f => f.team === 'b');
  for (const f of g.figuren) if (f !== a && f !== b) { f.nieder = true; f.c = -1; f.r = -1; }
  a.c = 4; a.r = 6; b.c = 4; b.r = 5;
  g.amZug = 'a'; g.aktiv = null; g.zustand = null; a.aktiviert = false;
  return { g, a, b };
}

{
  const { g, a } = aufbau();
  g.aktivieren(a);
  const bew = g.bewegung(a);
  pruefe(g.rennWeite(a) === bew * 2, `Rennen reicht doppelt so weit wie Laufen (${bew} → ${g.rennWeite(a)})`);
  pruefe(g.kannRennen(a), 'Rennen geht als erster Zug');
  const weitesLaufen = Math.max(...[...g.wege(a).values()].map(w => w.kosten));
  const weitesRennen = Math.max(...[...g.wege(a, g.rennWeite(a)).values()].map(w => w.kosten));
  pruefe(weitesRennen > weitesLaufen, `Rennen kommt weiter (${weitesRennen} statt ${weitesLaufen} Felder)`);
}
{
  const { g, a } = aufbau();
  g.aktivieren(a);
  const ziel = [...g.wege(a)].find(([, w]) => w.weg.length === 2 && w.weg[1][1] === 7);
  const [c, r] = ziel[0].split(',').map(Number);
  pruefe(g.bewegen(a, c, r), 'Laufen klappt');
  pruefe(!g.kannRennen(a), 'Nach dem Laufen kein Rennen mehr');
  pruefe(!g.bewegen(a, 4, 9, true), 'Rennen nach dem Laufen wird abgelehnt');
  pruefe(g.aktionFrei(a), 'Nach dem Laufen ist die Aktion noch frei');
}
{
  const { g, a } = aufbau();
  g.aktivieren(a);
  pruefe(g.inDeckungGehen(a), 'Deckung als Aktion');
  pruefe(!g.kannRennen(a), 'Nach einer Aktion kein Rennen mehr');
}
{
  // Wegrennen aus dem Nahkampf: kein Hieb
  const { g, a } = aufbau();
  g.aktivieren(a);
  const vorher = g.ereignisse.length;
  pruefe(g.bewegen(a, 4, 9, true), 'Rennen weg vom Gegner');
  const hieb = g.ereignisse.slice(vorher).some(e => e.art === 'text' && e.text?.endsWith('Hieb beim Loslösen'));
  pruefe(!hieb, 'Beim Wegrennen gibt es keinen Hieb');
  pruefe(g.zustand.bewegt && g.zustand.aktion, 'Nach dem Rennen ist der Zug verbraucht');
  pruefe(!g.aktionFrei(a) && !g.kannBewegen(a), 'Nach dem Rennen geht nichts mehr');
}
{
  // Weglaufen aus dem Nahkampf: Hieb wie bisher
  const { g, a } = aufbau();
  g.aktivieren(a);
  const vorher = g.ereignisse.length;
  g.bewegen(a, 4, 8);
  const hieb = g.ereignisse.slice(vorher).some(e => e.art === 'text' && e.text?.endsWith('Hieb beim Loslösen'));
  pruefe(hieb, 'Beim Weglaufen gibt es einen Hieb');
}
{
  // Festgenietet: weder laufen noch rennen
  const { g, a } = aufbau();
  a.z.genietet = 1;
  g.aktivieren(a);
  pruefe(!g.kannRennen(a) && !g.kannBewegen(a), 'Festgenietet: kein Laufen und kein Rennen');
}
{
  // Grenzritter lösen sich auch laufend ohne Hieb
  const { g, a } = aufbau('grenzritter');
  g.aktivieren(a);
  const vorher = g.ereignisse.length;
  pruefe(g.bewegen(a, 4, 8), 'Grenzritter laufen weg');
  const hieb = g.ereignisse.slice(vorher).some(e => e.art === 'text' && e.text?.endsWith('Hieb beim Loslösen'));
  pruefe(!hieb, 'Grenzritter bekommen beim Weglaufen keinen Hieb');
}
{
  // Heilkunst: Kalifat heilt 3 bei höchstens halbem Leben
  const { g, a } = aufbau('weisheit');
  a.leben = Math.floor(a.max / 2);
  const vorher = a.leben;
  g.aktivieren(a);
  pruefe(a.leben === vorher + 3, `Heilkunst heilt 3 (${vorher} → ${a.leben})`);
}
{
  // Baphomet: Schwefelwerfer legt normalen Dunst, nur die Fähigkeiten legen verstärkten
  const { g, a, b } = aufbau('baphomet');
  g.gasLegen([[1, 1]], 'chlor', a.team, 1);
  pruefe(!g.feld(1, 1).gas.stark, 'Schwefelwerfer: kein verstärkter Dunst');
  g.gasLegen([[2, 2]], 'chlor', a.team, 2, { faehigkeit: true });
  pruefe(g.feld(2, 2).gas.stark === g.runde, 'Dunst-Fähigkeit: verstärkter Dunst in dieser Runde');
}
// ---------- Klassen ----------
// Eine Figur mit bestimmter id gezielt hinstellen (ersetzt die erste Figur einer Seite)
function mit(idA, idB, { stufeA = 1, unterA = 'katholisch', unterB = 'corpus', ausrA = null, talenteA = [], talenteB = [] } = {}) {
  const felder = Array.from({ length: REIHEN }, () => Array.from({ length: SPALTEN }, () => ({ typ: 'frei', gas: null, rauch: 0, kristall: false })));
  const m = (id, uid, stufe = 1, ausr = null, talente = []) => ({ uid, id, name: id, ausr: ausr || { ...CHARAKTERE[id].empfohlen }, stufen: {}, narben: {}, stufe, talente });
  const g = new Gefecht({ seed: 11, mission: 'front', felder, bandeA: { unter: unterA, mitglieder: [m(idA, 1, stufeA, ausrA, talenteA)] }, bandeB: { unter: unterB, mitglieder: [m(idB, 2, 1, null, talenteB)] } });
  const [a, b] = g.figuren;
  a.c = 4; a.r = 6; b.c = 4; b.r = 5;
  g.phase = 'kampf'; g.runde = 1; g.amZug = 'a';
  return { g, a, b };
}
{
  const { g, a } = mit('kreuzritter', 'besessener');
  pruefe(a.klasse === 'krieger' && a.kraft === a.kraftMax && a.kraftMax === 2, `Krieger hat volle Kraft (${a.kraft}/${a.kraftMax})`);
  pruefe(a.faeh.length === 2 && a.faeh[0].id === 'sig', `Stufe 1: eigene Fähigkeit und eine weitere (${a.faeh.map(x => x.name).join(', ')})`);
  g.aktivieren(a);
  const wall = a.faeh.find(x => x.art === 'wall');
  pruefe(g.faehigkeit(a, null, { fa: wall.id }) && a.kraft === a.kraftMax - 1 && a.z.wall, 'Schildwall kostet 1 Kraft');
  pruefe(!g.kannFaehigkeit(a), 'Nach der Aktion keine zweite Fähigkeit');
}
{
  const { g, a } = mit('kreuzritter', 'besessener', { stufeA: 5 });
  pruefe(a.faeh.length === 4 && a.kraftMax === 4, `Stufe 5: vier Fähigkeiten, 4 Kraft (${a.faeh.length}, ${a.kraftMax})`);
}
{
  // Zu schwere Rüstung kostet 1 Kraft
  const { a } = mit('saebelfechter', 'besessener', { unterA: 'weisheit', ausrA: { nah: 'saebel', ruestung: 'plattenharnisch' } });
  pruefe(a.zuSchwer && a.kraftMax === 1, `Schurke im Plattenharnisch: −1 Kraft (${a.kraftMax})`);
}
{
  // Berserker: Treffer geben Wut, der nächste Nahkampf setzt sie ein
  const { g, a, b } = mit('kreuzritter', 'bussgaenger');
  g.schaden(b, 3, { quelle: 'nah', von: a });
  pruefe(b.wut === 1, `Treffer gibt Wut (${b.wut})`);
  const v0 = g.vorschau(b, a, 'nah'), v1 = g.vorschau(b, a, 'nah', { wut: false });
  pruefe(v0.schaden === v1.schaden + 1 || v0.schaden === Math.max(1, v1.schaden + 1), `Wut +1 Schaden in der Vorschau (${v1.schaden} → ${v0.schaden})`);
}
{
  // Der Besessene geht mit 2 Wut ins Gefecht
  const { g, a, b } = mit('kreuzritter', 'besessener');
  pruefe(b.wut === 2 && b.wutMax === 4, `Besessener startet mit 2 Wut, höchstens 4 (${b.wut}/${b.wutMax})`);
  b.wut = 3;
  pruefe(g.kannFaehigkeit(b) === false, 'Gegner ist nicht am Zug');
  g.amZug = 'b'; g.aktivieren(b);
  const ras = b.faeh.find(x => x.wut);
  pruefe(!!ras && g.kannFaehigkeit(b, ras), 'Raserei mit 3 Wut möglich');
  g.faehigkeit(b, a, { fa: ras.id });
  pruefe(b.wut === 0, `Raserei verbraucht die Wut (${b.wut})`);
}
{
  // Hinterhalt durch einen Verbündeten neben dem Ziel gilt nur im Nahkampf
  const { g, a, b } = mit('brunnenvergifter', 'kreuzritter', { unterA: 'beelzebub' });
  const freund = g.figurNeu('a', { uid: 9, id: 'hoellengefaess', ausr: {}, stufen: {}, narben: {} }); freund.c = 5; freund.r = 5;
  a.c = 4; a.r = 9;
  const fern = g.vorschau(a, b, 'fern');
  pruefe(g.hinterhalt(a, b, {}, 'nah') && !g.hinterhalt(a, b, {}, 'fern') && !fern.gruende.includes('Hinterhalt +1'), 'Hinterhalt durch Nachbarn nur im Nahkampf, nicht beim Schuss');
  a.z.verborgen = 1;
  pruefe(g.hinterhalt(a, b, {}, 'fern'), 'Verborgen gilt auch der Schuss als Hinterhalt');
}
{
  // Schurke: Hinterhalt, wenn ein Verbündeter neben dem Ziel steht
  const { g, a, b } = mit('saebelfechter', 'besessener', { unterA: 'weisheit' });
  const ohne = g.vorschau(a, b, 'nah');
  const freund = g.figurNeu('a', { uid: 9, id: 'mamluk', ausr: {}, stufen: {}, narben: {} }); freund.c = 5; freund.r = 5;
  const mit2 = g.vorschau(a, b, 'nah');
  pruefe(mit2.gruende.includes('Hinterhalt +1') && mit2.schaden === ohne.schaden + 2, `Hinterhalt: +1 Würfel, +2 Schaden (${ohne.schaden} → ${mit2.schaden})`);
}
{
  // Schütze: Zielen und Markieren
  const { g, a, b } = mit('gemeindeschuetze', 'besessener');
  b.r = 2;
  g.aktivieren(a);
  pruefe(g.probeWerte(a, b, 'fern').gruende.includes('Zielen +1'), 'Zielen ohne Laufen');
}
{
  // Kontrolle: Schutzwort macht gefeit
  const { g, a, b } = mit('prediger', 'besessener', { unterA: 'protestanten' });
  b.z.schutz = 99;
  pruefe(g.kontrolle(a, b) === false, 'Schutzwort hält jede Kontrolle ab');
}
{
  // Heiler: Erste Hilfe löst Brand (Fürsorge)
  const { g, a } = mit('kaplan', 'besessener');
  a.leben -= 3; a.z.brand = 2;
  g.aktivieren(a);
  const eh = a.grund.find(x => x.art === 'erste_hilfe');
  pruefe(g.faehigkeit(a, a, { fa: eh.id }) && a.z.brand === 0 && a.kraft === a.kraftMax, 'Erste Hilfe: ohne Kraft, löscht den Brand');
}
{
  // Magier: Barriere wird nach 2 Runden wieder frei
  const { g, a, b } = mit('feldchemikerin', 'besessener', { unterA: 'ballisticum' });
  b.c = 0; b.r = 0;
  g.aktivieren(a);
  const bar = { id: 'test', name: 'Barriere', kraft: 2, art: 'barriere', rw: 3 };
  a.faeh.push(bar);
  pruefe(g.faehigkeit(a, [4, 4], { fa: 'test' }) && g.feld(4, 4).typ === 'wand', 'Barriere steht');
  const n = g.barrieren.length;
  g.rundeEnde(); g.rundeEnde();
  pruefe(n >= 1 && g.feld(4, 4).typ === 'frei', `Barriere fällt wieder (${n} Felder)`);
}
{
  // Anführer: Vorrücken bewegt einen Verbündeten ohne Kraft
  const { g, a } = mit('feldpraelat', 'besessener');
  const v = g.figurNeu('a', { uid: 9, id: 'gemeindeschuetze', ausr: {}, stufen: {}, narben: {} }); v.c = 3; v.r = 8;
  g.aktivieren(a);
  const vr = a.grund[0], ziele = g.zweitZiele(a, vr, v);
  pruefe(ziele.length > 0, `Vorrücken: ${ziele.length} Felder für den Verbündeten`);
  const [c, r] = ziele.find(([x, y]) => abstand(x, y, 3, 8) === 2);
  pruefe(g.faehigkeit(a, v, { fa: vr.id, feld: [c, r] }) && v.c === c && v.r === r && a.kraft === a.kraftMax, 'Vorrücken klappt ohne Kraft');
}
{
  // Hexer zahlt mit Leben, wenn die Kraft fehlt, und bekommt Verderbnis
  const { g, a, b } = mit('nachtmahr', 'kreuzritter', { unterA: 'lilith', unterB: 'katholisch' });
  a.kraft = 0; const vorher = a.leben;
  g.aktivieren(a);
  const n0 = g.ereignisse.length;
  pruefe(g.faehigkeit(a, b, { fa: 'sig' }) && a.verderbnis === 2, `Blutpreis gibt 2 Verderbnis (${a.verderbnis})`);
  const blut = g.ereignisse.slice(n0).find(e => e.art === 'schaden' && e.quelle === 'blut');
  pruefe(blut?.wert === 4, `Blutpreis: 4 Leben für 2 fehlende Kraft (${blut?.wert})`);
}
{
  // Altes Gefecht ohne Klassenwerte laden
  const { g, a } = mit('kreuzritter', 'besessener');
  const roh = gefechtSichern(g);
  for (const f of roh.figuren) { delete f.faeh; delete f.grund; delete f.kraft; delete f.kraftMax; f.faehigkeitFrei = false; }
  const neu = gefechtLaden(roh);
  pruefe(neu.figuren[0].faeh.length === 2 && neu.figuren[0].kraft === neu.figuren[0].kraftMax - 1, 'Alter Spielstand: Klasse nachgeholt, benutzte Fähigkeit kostet Kraft');
}

// ---------- Wege und Talente ----------
{
  const alle = [...Object.values(KLASSEN), RELIQUIE].flatMap(k => k.wege.flatMap(w => w.talente.map((t, i) => ({ id: talentId(w.id, i), t }))));
  pruefe(alle.length === 54 && new Set(alle.map(x => x.id)).size === 54 && alle.every(x => x.t.length > 5), `54 Talente mit eigener id und Text (${alle.length})`);
}
{
  const ohne = mit('feldpraelat', 'besessener').a, mitT = mit('feldpraelat', 'besessener', { talenteA: ['feldherr1', 'feldherr2'] }).a;
  const n0 = ohne.faeh.find(x => x.art === 'antreiben'), n1 = mitT.faeh.find(x => x.art === 'antreiben');
  pruefe(n0.kraft === 2 && n1.kraft === 1 && n1.rw === 4, `Feldherr: „Noch einmal!“ 1 Kraft und 4 Felder (${n0.kraft} → ${n1.kraft}, rw ${n1.rw})`);
}
{
  const { g, a, b } = mit('feldpraelat', 'besessener', { talenteA: ['vorkaempfer1', 'vorkaempfer3'] });
  const ohne = mit('feldpraelat', 'besessener').a;
  pruefe(a.w.nah === ohne.w.nah + 1, `Vorkämpfer: +1 Nahkampf (${ohne.w.nah} → ${a.w.nah})`);
  const freund = g.figurNeu('a', { uid: 9, id: 'kirchengardist', ausr: {}, stufen: {}, narben: {} }); freund.c = 5; freund.r = 5;
  pruefe(g.probeWerte(freund, b, 'nah').gruende.includes('Vorkämpfer +1'), 'Vorkämpfer: Verbündete daneben +1 Würfel im Nahkampf');
  g.aktivieren(a);
  const sammeln = a.faeh.find(x => x.art === 'antreiben' || x.art === 'befehl_fern' || x.art === 'sammeln') || a.faeh[0];
  g.faehigkeit(a, null, { fa: 'sig' });
  pruefe(g.aktionFrei(a) && !g.kannFaehigkeit(a) && g.angreifenNah(a, b) && a.vorkGenutzt, 'Vorkämpfer: nach der Fähigkeit noch ein Angriff, aber keine zweite Fähigkeit');
}
{
  const { g, a, b } = mit('kirchengardist', 'besessener', { talenteA: ['bollwerk2', 'bollwerk3', 'sturmbrecher2'] });
  pruefe(a.faeh.some(x => x.id === 'barrikade' && x.kraft === 1), 'Bollwerk: Barrikade als Fähigkeit');
  g.schaden(a, 99, { quelle: 'nah', von: b, ohneRuestung: true });
  pruefe(!a.nieder && a.leben === 1 && a.bollwerkGenutzt, 'Bollwerk: fällt einmal nicht unter 1 Leben');
  g.schaden(a, 99, { quelle: 'nah', von: b, ohneRuestung: true });
  pruefe(a.nieder, 'Bollwerk: nur einmal pro Gefecht');
}
{
  const { g, a, b } = mit('kirchengardist', 'besessener', { talenteA: ['sturmbrecher2'] });
  b.c = 4; b.r = 3; g.aktivieren(a);
  const stoss = a.faeh.find(x => x.art === 'stoss');
  pruefe(stoss.anlauf === 3 && g.faehigkeitZiele(a, [a.c, a.r], stoss).liste.includes(b), 'Sturmbrecher: Stoß mit Anlauf auf einen Gegner 3 Felder weit');
  g.faehigkeit(a, b, { fa: stoss.id });
  pruefe(abstand(a.c, a.r, b.c, b.r) <= 2 && g.zustand?.bewegt !== false, `Sturmbrecher: ist hingestürmt (Abstand ${abstand(a.c, a.r, b.c, b.r)})`);
}
{
  const { g, a, b } = mit('kreuzritter', 'bussgaenger', { talenteB: ['blutrausch1', 'eisenhaut1', 'eisenhaut2'] });
  pruefe(b.wutMax === 4, `Blutrausch: 1 Wut mehr (${b.wutMax})`);
  const r0 = g.ruestungVon(b); b.wut = 2;
  pruefe(g.ruestungVon(b) === r0 + 1, `Eisenhaut: ab 2 Wut +1 Rüstung (${r0} → ${g.ruestungVon(b)})`);
  pruefe(!g.kontrolle(a, b, -9, 'gefordert') && !g.kontrolle(a, b, -9, 'verwirrt'), 'Eisenhaut: gegen Herausfordern und Einschüchtern gefeit');
}
{
  const { g, a, b } = mit('saebelfechter', 'besessener', { unterA: 'weisheit', talenteA: ['klingenlaeufer1', 'klingenlaeufer2', 'klingenlaeufer3'] });
  const ohne = mit('saebelfechter', 'besessener', { unterA: 'weisheit' });
  a.z.verborgen = 1; ohne.a.z.verborgen = 1;
  const v1 = g.vorschau(a, b, 'nah'), v0 = ohne.g.vorschau(ohne.a, ohne.b, 'nah');
  pruefe(v1.schaden === v0.schaden + 2, `Klingenläufer: Hinterhalt +3 und zweites Messer +1 (${v0.schaden} → ${v1.schaden})`);
  g.aktivieren(a); g.bewegen(a, 5, 6);
  pruefe(g.angreifenNah(a, b), 'Klingenläufer greift nach dem Laufen aus dem Verborgenen an');
  pruefe(g.aktiv === a && g.kannBewegen(a) && g.bewegung(a) === 2, `Klingenläufer: nach dem Hinterhalt noch 2 Felder (${g.bewegung(a)})`);
}
{
  const { g, a } = mit('saebelfechter', 'besessener', { unterA: 'weisheit', talenteA: ['giftmischer3'] });
  g.aktivieren(a);
  const k0 = a.kraft, verb = a.faeh.find(x => x.art === 'verbergen');
  g.faehigkeit(a, null, { fa: verb.id });
  pruefe(a.kraft === k0 && g.aktionFrei(a) && a.z.verborgen, 'Giftmischer: Verbergen ohne Kraft, die Aktion bleibt frei');
  pruefe(g.kosten(a, verb).kraft === 1, 'Giftmischer: nur einmal pro Gefecht');
}
{
  const { g, a, b } = mit('gemeindeschuetze', 'besessener', { unterA: 'protestanten', talenteA: ['scharfschuetze1', 'scharfschuetze2', 'scharfschuetze3'] });
  const ohne = mit('gemeindeschuetze', 'besessener', { unterA: 'protestanten' });
  pruefe(g.reichweite(a) === ohne.g.reichweite(ohne.a) + 2, `Scharfschütze: Reichweite +2 (${ohne.g.reichweite(ohne.a)} → ${g.reichweite(a)})`);
  pruefe(g.gezieltOpt(a, a.faeh[0]).ohneDeckung, 'Scharfschütze: gezielter Schuss ohne Deckung');
  const q = [6, 5, 6, 5]; g.w6 = () => q.shift() ?? 3;
  pruefe(g.wurf(0, 0, 11).krit && !g.wurf(0, 0).krit, 'Scharfschütze: kritisch schon bei 11');
}
{
  const { g, a, b } = mit('heilkundige', 'besessener', { unterA: 'weisheit', talenteA: ['feldlazarett1'] });
  a.leben = 2; const l0 = a.leben;
  g.heilen(a, 2, a);
  pruefe(a.leben === l0 + 3, `Feldlazarett: Heilung +1 (${l0} → ${a.leben})`);
}
{
  const ohne = mit('feldchemikerin', 'besessener', { unterA: 'corpus' }), mitT = mit('feldchemikerin', 'besessener', { unterA: 'corpus', talenteA: ['formelmeister1', 'formelmeister3'] });
  pruefe(mitT.a.kraftMax === ohne.a.kraftMax + 1, `Formelmeister: +1 Kraft (${ohne.a.kraftMax} → ${mitT.a.kraftMax})`);
  pruefe(mitT.g.flaecheFelder(mitT.a, 4, 4).length === 19 && ohne.g.flaecheFelder(ohne.a, 4, 4).length === 7, 'Formelmeister: Fläche 2 Felder um das Ziel');
}
{
  const { g, a } = mit('nachtmahr', 'kreuzritter', { unterA: 'lilith', unterB: 'katholisch', talenteA: ['blutweg1'] });
  a.kraft = 0;
  const k = g.kosten(a, a.faeh.find(x => x.kraft === 2));
  pruefe(k.leben === 3 && k.verderbnis === 2, `Blutweg: 3 Leben für 2 fehlende Kraft (${k.leben})`);
}
{
  const { g, a } = mit('nachtmahr', 'kreuzritter', { unterA: 'lilith', unterB: 'katholisch', talenteA: ['zuegel3'] });
  const teuer = a.faeh.reduce((x, y) => (y.kraft > x.kraft ? y : x)), billig = a.faeh.find(x => x.kraft < teuer.kraft);
  pruefe(g.kosten(a, teuer).gratis && !g.kosten(a, billig).gratis, 'Zügel: die teuerste Fähigkeit einmal ohne Kosten');
}
{
  // Hüter: Häretiker neben ihm würfeln schlechter
  const { g, a, b } = mit('heilkundige', 'besessener', { unterA: 'weisheit', unterB: 'lilith', talenteA: ['hueter2'] });
  pruefe(g.probeWerte(b, a, 'nah').gruende.includes('Hüter −1'), 'Hüter: Häretiker in 2 Feldern −1 Würfel');
}
// ---------- Phase 2: die elf neuen Varianten ----------
const NEU = { ordenskundschafter: 'schurke', exorzist: 'magier', grenzreiter: 'berserker', gelehrter: 'magier', schreinhueter: 'hexer', aufklaerer: 'schurke', feldarzt: 'heiler', veraenderter: 'hexer', nachtgaenger: 'schurke', heilerin: 'heiler', bluttrinker: 'hexer' };
pruefe(Object.entries(NEU).every(([id, kl]) => CHARAKTERE[id]?.klasse === kl), 'Elf neue Varianten mit ihrer Klasse');
pruefe(Object.keys(UNTER).every(u => listeVon(u).length === 8), 'Jede Bande kann alle acht Klassen anwerben');
pruefe(Object.keys(NEU).every(id => { const { a } = mit(id, 'kreuzritter', { unterA: Object.keys(UNTER).find(u => UNTER[u].ober === CHARAKTERE[id].ober), unterB: 'katholisch' }); return a.faeh.length === 2 && a.faeh[0].signatur; }), 'Neue Varianten: Signatur und zweite Fähigkeit auf Stufe 1');
const dazu = (g, team, id, c, r) => { const x = g.figurNeu(team, { uid: 10 + g.figuren.length, id, name: id, ausr: { ...CHARAKTERE[id].empfohlen }, stufen: {}, narben: {}, stufe: 1 }); x.c = c; x.r = r; return x; };
{
  // Grenzreiter: Überfall über 5 Felder, danach ohne Hieb weg
  const { g, a, b } = mit('grenzreiter', 'kreuzritter', { unterA: 'waqf', unterB: 'katholisch' });
  a.c = 4; a.r = 9; b.c = 4; b.r = 4;
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, b, { fa: 'sig' }) && abstand(a.c, a.r, b.c, b.r) === 1, 'Grenzreiter: Schneller Überfall über 5 Felder');
  pruefe(g.zustand.ohneHieb && g.zustand.nachlauf === 2 && !g.zustand.bewegt, 'Grenzreiter: danach 2 Felder ohne Hieb');
  const weg = [...g.wege(a)].map(([key]) => key.split(',').map(Number)).find(([x, y]) => abstand(x, y, b.c, b.r) > 1);
  const n0 = g.ereignisse.filter(e => e.art === 'angriff' && e.n === b.n).length;
  pruefe(weg && g.bewegen(a, weg[0], weg[1]) && g.ereignisse.filter(e => e.art === 'angriff' && e.n === b.n).length === n0, 'Grenzreiter: löst sich ohne Hieb');
}
{
  // Nachtgänger beginnt verborgen
  const { g, a } = mit('nachtgaenger', 'kreuzritter', { unterA: 'lilith', unterB: 'katholisch' });
  g.phase = 'aufstellen'; g.runde = 0; g.beginnen();
  pruefe(a.z.verborgen === 1, 'Nachtgänger: beginnt das Gefecht verborgen');
}
{
  // Ordenskundschafter: Fährte deckt auf, alle greifen besser an
  const { g, a, b } = mit('ordenskundschafter', 'nachtgaenger', { unterA: 'katholisch', unterB: 'lilith' });
  b.c = 4; b.r = 2; b.z.verborgen = 1; b.z.deckung = true;
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, null, { fa: 'sig' }) && !b.z.verborgen && !b.z.deckung && b.z.erkannt === g.runde, 'Ordenskundschafter: Fährte deckt auf');
  pruefe(g.probeWerte(a, b, 'fern').gruende.includes('Aufgedeckt +1'), 'Fährte: +1 Würfel gegen Aufgedeckte');
}
{
  // Aufklärer: Aufnahme markiert einen Gegner für alle
  const { g, a, b } = mit('aufklaerer', 'besessener', { unterA: 'ballisticum', unterB: 'lilith' });
  b.c = 4; b.r = 1;
  const x = dazu(g, 'a', 'mineur', 3, 6);
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, b, { fa: 'sig' }) && g.probeWerte(x, b, 'nah').gruende.includes('Aufgedeckt +1'), 'Aufklärer: Aufnahme gibt allen +1 Würfel');
}
{
  // Feldarzt: Blutkonserve heilt 6, kostet 1 Wille
  const { g, a } = mit('feldarzt', 'besessener', { unterA: 'corpus', unterB: 'lilith' });
  const [nc, nr] = nachbarn(a.c, a.r).find(([x, y]) => !g.figurAuf(x, y));
  const x = dazu(g, 'a', 'dampfpanzer', nc, nr); x.leben = 3;
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, x, { fa: 'sig' }) && x.leben === 9 && x.konserve === 1, `Feldarzt: Blutkonserve heilt 6 (${x.leben}), −1 Wille`);
}
{
  // Heilerin der Bewahrten: heilt 4 auf 3 Felder
  const { g, a } = mit('heilerin', 'kreuzritter', { unterA: 'beelzebub', unterB: 'katholisch' });
  const x = dazu(g, 'a', 'hoellengefaess', 1, 6); x.leben = 5;
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, x, { fa: 'sig' }) && x.leben === 10, `Heilerin: Falsche Heilung 5 auf 3 Felder (${x.leben})`);
}
{
  // Exorzist: Häretiker verlieren Aktion und Leben, andere nur die Aktion
  const { g, a, b } = mit('exorzist', 'besessener', { unterA: 'katholisch', unterB: 'lilith' });
  b.w.wille = -20; const l0 = b.leben;
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, null, { fa: 'sig' }) && b.z.verwirrt === 1 && b.leben === l0 - 3, 'Exorzist: Austreibung trifft Häretiker');
  const m2 = mit('exorzist', 'mamluk', { unterA: 'katholisch', unterB: 'waqf' });
  m2.b.w.wille = -20; const l1 = m2.b.leben;
  m2.g.aktivieren(m2.a); m2.g.faehigkeit(m2.a, null, { fa: 'sig' });
  pruefe(m2.b.z.verwirrt === 1 && m2.b.leben === l1, 'Exorzist: andere verlieren nur die Aktion');
}
{
  // Gelehrter: Zeichenkreis drückt Gegner darin, stärkt Verbündete
  const { g, a, b } = mit('gelehrter', 'besessener', { unterA: 'weisheit', unterB: 'lilith' });
  b.c = 4; b.r = 3;
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, [4, 3], { fa: 'sig' }) && g.zonen.length === 1 && g.zonen[0].bis === g.runde + 1, 'Gelehrter: Zeichenkreis für 2 Runden');
  pruefe(g.probeWerte(b, a, 'fern').gruende.includes('Zeichenkreis −1'), 'Zeichenkreis: Gegner darin −1 Würfel');
}
{
  // Schreinhüter: aufgestellte Reliquie
  const { g, a, b } = mit('schreinhueter', 'besessener', { unterA: 'waqf', unterB: 'lilith' });
  g.aktivieren(a);
  pruefe(g.faehigkeit(a, [a.c, a.r], { fa: 'sig' }) && g.probeWerte(a, b, 'nah').gruende.includes('Reliquie +1') && g.probeWerte(b, a, 'nah').gruende.includes('Reliquie −1'), 'Schreinhüter: Reliquie +1 für Verbündete, −1 für Häretiker');
  pruefe(g.zonenWille(a) === 1, 'Schreinhüter: +1 Wille in der Nähe der Reliquie');
}
{
  // Der Veränderte: Übermenschlich kostet keine Aktion
  const { g, a, b } = mit('veraenderter', 'kreuzritter', { unterA: 'corpus', unterB: 'katholisch' });
  const v0 = g.vorschau(a, b, 'nah').schaden;
  g.aktivieren(a);
  const bew0 = g.bewegung(a);
  pruefe(g.faehigkeit(a, null, { fa: 'sig' }) && g.aktionFrei(a) && g.bewegung(a) === bew0 + 2, 'Veränderter: Übermenschlich ohne Aktion, +2 Bewegung');
  pruefe(g.vorschau(a, b, 'nah').schaden === v0 + 2 && !g.kannFaehigkeit(a, a.faeh[0]), 'Veränderter: +2 Schaden, nur einmal je Runde');
  pruefe(a.def.verfall, 'Veränderter: Verfall statt Verderbnis');
}
{
  // Bluttrinker: Marionette
  const { g, a, b } = mit('bluttrinker', 'kreuzritter', { unterA: 'beelzebub', unterB: 'katholisch' });
  dazu(g, 'b', 'kirchengardist', 0, 0);
  g.niederstrecken(b, null);
  g.aktivieren(a);
  pruefe(g.faehigkeitZiele(a, [a.c, a.r], a.faeh[0]).liste.includes(b), 'Bluttrinker: niedergestreckter Gegner daneben ist Ziel');
  g.faehigkeit(a, b, { fa: 'sig' });
  pruefe(b.team === 'a' && !b.nieder && b.leben === 3 && b.marionette?.team === 'b' && b.marionette.bis === g.runde + 2, 'Marionette: steht für seine Seite auf, 3 Leben, 2 Runden');
  pruefe(!g.fernZiele(b).length && !g.nutzbar(b, b.faeh[0]), 'Marionette: nur Nahkampf');
  g.schaden(b, 20, { ohneRuestung: true });
  pruefe(b.nieder && b.team === 'b' && !b.marionette && !g.faehigkeitZiele(a, [a.c, a.r], a.faeh[0]).liste.includes(b), 'Marionette: fällt, gehört wieder ihrer Seite, nur einmal');
  const m2 = mit('bluttrinker', 'kreuzritter', { unterA: 'beelzebub', unterB: 'katholisch' });
  dazu(m2.g, 'b', 'kirchengardist', 0, 0);
  m2.g.niederstrecken(m2.b, null); m2.g.aktivieren(m2.a); m2.g.faehigkeit(m2.a, m2.b, { fa: 'sig' });
  m2.g.marionettenLoesen();
  pruefe(m2.b.nieder && m2.b.team === 'b', 'Marionette: am Gefechtsende zurück');
}
console.log(fehler ? `\n${fehler} Prüfungen fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fehler ? 1 : 0);
