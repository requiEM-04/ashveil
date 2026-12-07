// Kleine Regelprüfungen ohne Browser: Laufen, Rennen, Loslösen. Aufruf: node werkzeuge/test/regeln-test.mjs
import { Gefecht, SPALTEN, REIHEN, abstand, gefechtSichern, gefechtLaden } from '../../js/regeln.js';
import { CHARAKTERE } from '../../js/welt.js';
import { bandeErzeugen } from '../../js/feldzug.js';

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
function mit(idA, idB, { stufeA = 1, unterA = 'katholisch', unterB = 'corpus', ausrA = null } = {}) {
  const felder = Array.from({ length: REIHEN }, () => Array.from({ length: SPALTEN }, () => ({ typ: 'frei', gas: null, rauch: 0, kristall: false })));
  const m = (id, uid, stufe = 1, ausr = null) => ({ uid, id, name: id, ausr: ausr || { ...CHARAKTERE[id].empfohlen }, stufen: {}, narben: {}, stufe });
  const g = new Gefecht({ seed: 11, mission: 'front', felder, bandeA: { unter: unterA, mitglieder: [m(idA, 1, stufeA, ausrA)] }, bandeB: { unter: unterB, mitglieder: [m(idB, 2)] } });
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
console.log(fehler ? `\n${fehler} Prüfungen fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fehler ? 1 : 0);
