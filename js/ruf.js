// Ruf und Aufträge: Hier gibt es die Blutsteine.
// Ruf ist der Fortschritt im Profil über alle Feldzüge hinweg: jede Stufe bringt Blutsteine, jede fünfte ist ein Meilenstein mit Titel.
// Aufträge gelten für einen Akt im Feldzug; wer sie erfüllt, bekommt Blutsteine und Ruf.
import { zufall } from './hex.js?v=2.11.1';

// ---------- Ruf ----------
export const TITEL = {
  1: 'Rekrut', 5: 'Landsknecht', 10: 'Feldwebel', 15: 'Fähnrich', 20: 'Hauptmann', 25: 'Oberst', 30: 'Irrlichtjäger',
};
export const MAX_STUFE = 30;
// Ruf, den man von dieser Stufe zur nächsten braucht
export const rufBedarf = stufe => 60 + stufe * 30;
export const meilenstein = stufe => stufe % 5 === 0;
export function belohnung(stufe) {
  return { blut: meilenstein(stufe) ? 3 : 1, titel: TITEL[stufe] || null };
}
export function titelVon(stufe) {
  let t = TITEL[1];
  for (const s of Object.keys(TITEL).map(Number).sort((a, b) => a - b)) if (stufe >= s) t = TITEL[s];
  return t;
}
export function rufVon(meta) {
  if (!meta.ruf) meta.ruf = { stufe: 1, xp: 0, gesamt: 0 };
  return meta.ruf;
}
// Ruf gutschreiben. Blutsteine aus neuen Stufen gehen in den laufenden Feldzug, sonst in den Vorrat für den nächsten.
export function rufGeben(meta, z, xp) {
  const r = rufVon(meta), aufstiege = [];
  r.xp += xp; r.gesamt += xp;
  while (r.stufe < MAX_STUFE && r.xp >= rufBedarf(r.stufe)) {
    r.xp -= rufBedarf(r.stufe); r.stufe++;
    const b = belohnung(r.stufe);
    if (z && z.phase !== 'ende') z.blut += b.blut; else meta.vorrat = (meta.vorrat || 0) + b.blut;
    aufstiege.push({ stufe: r.stufe, ...b });
  }
  if (r.stufe >= MAX_STUFE) r.xp = Math.min(r.xp, rufBedarf(r.stufe));
  return aufstiege;
}
// Ruf für ein Gefecht
// Ruf für ein Gefecht, aufgeschlüsselt: [Text, Ruf, Art]
export function rufTeile(g, art) {
  const sieg = g.ende.sieger === 'a', remis = g.ende.sieger === 'unentschieden';
  const t = [[sieg ? 'Sieg' : remis ? 'Unentschieden' : 'Niederlage', sieg ? 40 : remis ? 22 : 14, 'sieg']];
  const p = g.punkte?.a || 0, n = g.figuren.filter(f => f.team === 'b' && f.nieder).length;
  if (n) t.push([`${n} ${n === 1 ? 'Gegner' : 'Gegner'} niedergestreckt`, n * 3, 'nieder']);
  if (p) t.push([`${p} ${p === 1 ? 'Punkt' : 'Punkte'} auf dem Feld`, p * 2, 'punkte']);
  if (sieg && art === 'elite') t.push(['Elite besiegt', 20, 'elite']);
  if (sieg && art === 'boss') t.push(['Endgegner besiegt', 40, 'elite']);
  return t;
}
export function rufFuerGefecht(g, art) { return rufTeile(g, art).reduce((s, x) => s + x[1], 0); }
export const RUF_FELDZUG = { sieg: 150, ende: 40 };

// ---------- Aufträge ----------
// pruef(g, sieg, z): nach einem Gefecht erfüllt?
export const AUFTRAEGE = {
  durchbruch: { name: 'Durchbruch', text: 'Brich in einem Abschnitt bis in die gegnerische Aufstellung durch.', blut: 2, ruf: 30, pruef: (g, sieg) => sieg && g.ende.grund === 'durchbruch' },
  breite_front: { name: 'Breite Front', text: 'Steh am Ende einer Runde in allen drei Abschnitten vor der Mitte.', blut: 2, ruf: 30, pruef: g => !!g.breiteFront?.a },
  alle_zeichen: { name: 'Alle drei Feldzeichen', text: 'Halte am Ende einer Runde alle drei Feldzeichen.', blut: 2, ruf: 30, pruef: g => !!g.alleZeichen?.a, nurModus: 'feldzeichen' },
  keiner_liegt: { name: 'Keiner bleibt liegen', text: 'Gewinne ein Gefecht, in dem keiner deiner Leute niedergeht.', blut: 2, ruf: 30, pruef: (g, sieg) => sieg && !(g.niedergegangen?.a) },
  kopfgeld: { name: 'Kopfgeld', text: 'Strecke einen feindlichen Anführer nieder.', blut: 1, ruf: 20, pruef: g => g.figuren.some(f => f.team === 'b' && f.klasse === 'anfuehrer' && f.nieder) },
  verbrannte_erde: { name: 'Verbrannte Erde', text: 'Gewinne ein Gefecht, indem du alle Gegner niederstreckst.', blut: 1, ruf: 20, pruef: (g, sieg) => sieg && g.ende.grund === 'vernichtet' },
  kurzer_prozess: { name: 'Kurzer Prozess', text: 'Gewinne ein Gefecht, bevor die fünfte Runde beginnt.', blut: 2, ruf: 30, pruef: (g, sieg) => sieg && g.runde <= 4 },
  nachschub: { name: 'Nachschub', text: 'Berge in einem Gefecht mindestens drei Kisten.', blut: 1, ruf: 20, pruef: g => (g.ende.kristalle?.a || 0) >= 3, nurModus: 'bergung' },
  serie: { name: 'Siegesserie', text: 'Gewinne zwei Gefechte hintereinander.', blut: 2, ruf: 30, pruef: (g, sieg, z) => sieg && (z.serie || 0) >= 2 },
  blutbad: { name: 'Blutbad', text: 'Strecke in einem Gefecht fünf Gegner nieder.', blut: 1, ruf: 20, pruef: g => g.figuren.filter(f => f.team === 'b' && f.nieder).length >= 5 },
};
export const AUFTRAEGE_PRO_AKT = 3;
// Aufträge für einen Akt ziehen; solche, die nur in seltenen Modi gehen, kommen nur, wenn der Akt diesen Modus hat
export function auftraegeZiehen(z) {
  const zz = { zs: ((z.seed || 1) * 31 + (z.akt || 1) * 977) >>> 0 };
  const modi = new Set((z.karte?.knoten || []).map(k => k.art));
  const liste = Object.keys(AUFTRAEGE).filter(id => !AUFTRAEGE[id].nurModus || modi.has(AUFTRAEGE[id].nurModus)), out = [];
  while (out.length < AUFTRAEGE_PRO_AKT && liste.length) out.push(liste.splice(Math.floor(zufall(zz) * liste.length), 1)[0]);
  return out.map(id => ({ id, fertig: false }));
}
// Nach einem Gefecht: erfüllte Aufträge abhaken und auszahlen
export function auftraegePruefen(z, g) {
  const sieg = g.ende.sieger === 'a', erfuellt = [];
  for (const a of z.auftraege || []) {
    const d = AUFTRAEGE[a.id];
    if (!d || a.fertig || !d.pruef(g, sieg, z)) continue;
    a.fertig = true; z.blut += d.blut;
    erfuellt.push({ id: a.id, name: d.name, blut: d.blut, ruf: d.ruf });
  }
  return erfuellt;
}
