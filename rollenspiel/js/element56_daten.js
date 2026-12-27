// Zahlen zum Aussehen je Element (element56.js im Spiel, menue/element_menue.js im Hauptmenü). Nur Zahlen, kein three.

// Schlüssel des Spiels -> Name in den Dateien (modelle/figuren56/<figur>_<name>.glb, modelle/waffen/<waffe>_<name>56.glb)
export const ELEMENT56 = { schwarzfeuer: 'feuer', dunkelblitz: 'blitz', pesthauch: 'pest', schwarzwasser: 'wasser', grabeserde: 'erde', blut: 'blut' };

// farbe: Leuchten; hell: heißeste Stelle; mal, dazu: befallener Stoff; rau, metall: Rauheit und wie viel Metallglanz verloren geht; rand: Breite des Übergangs; front: Glut an der Befallsgrenze;
// tot: Farbe abgestorbener Finger
export const ART56 = {
  feuer: { farbe: [1, .15, .02], hell: [1, .55, .16], mal: [.40, .38, .38], dazu: [.004, .003, .003], rau: .95, metall: .6, rand: .02, front: .35, tot: [.012, .010, .009] },
  blitz: { farbe: [.36, .13, 1], hell: [.78, .66, 1], mal: [.50, .46, .58], dazu: [.004, .003, .008], rau: .50, metall: .2, rand: .03, front: 0, tot: [.026, .018, .046] },
  pest: { farbe: [.40, .64, .035], hell: [.80, 1, .30], mal: [.52, .58, .42], dazu: [.009, .0115, .004], rau: .92, metall: .7, rand: .09, front: 0, tot: [.040, .044, .018] },
  wasser: { farbe: [.03, .62, .55], hell: [.32, .95, .86], mal: [.46, .56, .56], dazu: [.002, .006, .006], rau: .36, metall: .2, rand: .07, front: 0, tot: [.012, .034, .042] },
  erde: { farbe: [1, .30, .025], hell: [1, .62, .18], mal: [.50, .46, .40], dazu: [.036, .027, .017], rau: .96, metall: .8, rand: .03, front: 0, tot: [.075, .058, .040] },
  blut: { farbe: [1, .02, .035], hell: [1, .13, .09], mal: [.46, .22, .21], dazu: [.012, .001, .0014], rau: .42, metall: .4, rand: .05, front: 0, tot: [.060, .006, .009] },
};
const WUCHS = [.12, .21, .33, .46, .59, .72, .85, .97];      // Befall je Schritt
const RUHE = [.22, .26, .33, .39, .46, .54, .62, .74];        // wie hell Glut ohne Zauber leuchtet
const ADER = [.50, .58, .80, .85, .90, .94, .97, 1];         // wie hell die Adern bei voller Kraft werden

// Acht Schritte auf zwölf Stufen: 1 Grundlook, 2 Arme, 3 Ulti und Adern, 4 Schultern, 6 Kopf, 8 Brust und Beine, 10 Rücken, 12 Meister.
// Die Stufen dazwischen bringen kein neues Teil, das Vorhandene leuchtet stärker (halbe Schritte)
const STUFEN = [0, 0, 1, 2, 3, 3.6, 4, 4.6, 5, 5.6, 6, 6.6, 7];
export const schrittVon = stufe => STUFEN[Math.max(1, Math.min(12, stufe | 0 || 1))];

/** Werte für einen Schritt 0..7, auch dazwischen */
export function werteVon(schritt) {
  const i = Math.min(6, Math.floor(schritt)), u = schritt - i, misch = L => L[i] + (L[i + 1] - L[i]) * u;
  return { schritt: Math.floor(schritt + 1e-6), wuchs: misch(WUCHS), ruhe: misch(RUHE), ader: misch(ADER) };
}
// Augen im Haut-Bild: Mitte zwischen den Augen, Höhe, halber Abstand (bei allen Köpfen fast gleich); Augapfel: eigenes Feld im Bild (Mitte, halbe Breite)
export const AUGEN56 = { mitte: [.2575, .1758], halb: .0499, weit: .0244, apfel: [.3710, .5465], apfelHalb: [.0640, .0608] };
