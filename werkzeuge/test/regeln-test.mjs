// Kleine Regelprüfungen ohne Browser: Laufen, Rennen, Loslösen. Aufruf: node werkzeuge/test/regeln-test.mjs
import { Gefecht, SPALTEN, REIHEN } from '../../js/regeln.js';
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
  const hieb = g.ereignisse.slice(vorher).some(e => e.art === 'text' && e.text === 'Hieb beim Loslösen');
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
  const hieb = g.ereignisse.slice(vorher).some(e => e.art === 'text' && e.text === 'Hieb beim Loslösen');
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
  const hieb = g.ereignisse.slice(vorher).some(e => e.art === 'text' && e.text === 'Hieb beim Loslösen');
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
console.log(fehler ? `\n${fehler} Prüfungen fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fehler ? 1 : 0);
