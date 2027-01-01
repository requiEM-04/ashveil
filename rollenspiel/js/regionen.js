// Regionen der Welt. Eine Region ist ein Ordner unter modelle/ mit ihren Inseln (inselN.json, Höhen, Masken, Bausätze); gebaut werden alle
// von elbfurt.js (?karte=elbfurt&insel=N). Die Nummer einer Insel gibt es nur einmal: Region 1 hat 1–9, Region 2 11–19, Region 3 21–29.
// Eine neue Region braucht hier einen Eintrag, in ladebild.js die Ortsnamen und in menue/laden/ je Insel ein Bild (1600 × 900, in klein/ dasselbe mit 320 × 180 fürs Tagebuch).
// Dateinamen in inselN.json gelten im Ordner der Region; mit Ordner davor (elbfurt/lager_neu.glb) kommen sie aus einer anderen.
const MODELLE = new URL('../../modelle/', import.meta.url).href;

// stimmung je Insel: farbe (Tag) und nachtFarbe ziehen Himmel, Nebel und Licht in ihre Richtung (elbfurt.js S0 erklärt die übrigen Werte)
export const REGIONEN = [
  {
    id: 'elbfurt', titel: 'Elbfurt 1574', akt: 'Akt I', inseln: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
    tal: { boden: -2, hoehe: 4, dichte: 0.008 },   // Dunst über dem Fluss: alle Inseln teilen sich das Tal, Wasser bei y −2
    stimmung: {
      1: { farbe: '#e0a050', nachtFarbe: '#5d6fd6' },   // Lager: warmer Dunst, nachts blau gegen die Feuer
      2: { farbe: '#6aa3a2', nachtFarbe: '#3f8f9a', abend: '#5f9a98' },                          // Furt: kalt grau-türkis
      3: { farbe: '#7287ad', nachtFarbe: '#56679f', abend: '#6f7f9a', nachtHell: 1.5 },          // Friedhof: blaugrau
      4: { farbe: '#6d9479', nachtFarbe: '#3f7a66', abend: '#5f8a72', nachtHell: 1.35 },         // Kreuzgang: schwarzgrün
      5: { farbe: '#7a62a6', nachtFarbe: '#6a4fa8' },                          // Krypta: violett-schwarz
      6: { farbe: '#b0774f', nachtFarbe: '#5d6fd6', tag: 0.2, nachtHell: 1.15 },              // Werkstatthof: Rost (Tag halb)
      7: { farbe: '#b3443f', nachtFarbe: '#9e1c26', tag: 0.2, nacht: 0.16 }, // Apsis: Karmesin (halb)
      8: { farbe: '#6f8ea6', nachtFarbe: '#4f6fb0', abend: '#6a88a0' },                          // Brücke: Stahlblau
      9: { farbe: '#c0a468', nachtFarbe: '#5d6fd6', tag: 0.24, nachtHell: 1.2 },                       // Vorstadt: fahles Gold
    },
    gras: {   // Farbe des Bewuchses (bewuchs.js): a frische, b trockene Halme, lose Laub und Steine (sonst 1), Faktor je Kanal
      1: { a: [1.0, 1.0, 0.92], b: [1.22, 1.06, 0.74] }, 2: { a: [0.92, 1.04, 0.92], b: [1.12, 1.06, 0.8] },
      3: { a: [0.88, 0.96, 0.94], b: [1.1, 1.0, 0.82] }, 4: { a: [0.94, 1.04, 0.94], b: [1.1, 1.0, 0.76] },
      5: { a: [0.86, 0.96, 0.98], b: [1.02, 0.98, 0.86] }, 6: { a: [1.0, 0.98, 0.88], b: [1.16, 1.0, 0.76] },
      7: { a: [0.9, 0.96, 0.96], b: [1.06, 0.98, 0.84] }, 8: { a: [0.96, 1.02, 0.9], b: [1.18, 1.06, 0.8] },
      9: { a: [0.9, 0.9, 0.84], b: [1.12, 0.96, 0.72] },
    },
    bodenTonJe: { 1: { schlamm: [0.62, 0.58, 0.56] } },   // Lager: zertretene, nasse Erde (heller Lehm stand mittags wie Sand da und nachts wie Schnee)
    waldboden: { 9: ['asche', 2.6] },   // sonst Laub: [Bild in texturen/boden, Meter je Kachel]
    // Der lange Winter: zwischen dem Ende des zweiten und des dritten Akts liegt hier Schnee (leute.js langerWinter, unten verschneit). Je Insel ihre Stimmung, dazu
    // der Boden für alle: Laub und Gras sind zugeschneit, die Wege zertreten
    winter: {
      stimmung: Object.fromEntries(Object.entries({   // je Insel ihre Farbe, nur blasser und kälter
        1: ['#93aecb', '#46619f', '#8f93b4'], 2: ['#7fa9b0', '#3c7f92', '#7f9fae'], 3: ['#8596b8', '#4d5f9c', '#8a86ad'], 4: ['#84a398', '#3f7a70', '#7d9a96'],
        6: ['#a3938c', '#4f619f', '#a08a8c'], 8: ['#89a4bd', '#466aa8', '#8a9ab8'], 9: ['#b3ab93', '#53659f', '#ab9c94'],
      }).map(([i, [farbe, nachtFarbe, abend]]) => [i, { farbe, nachtFarbe, abend, tag: 0.46, nacht: 0.34, wolken: 0.42, himmel: 0.36, licht: 0.3, sicht: 0.95, schneefall: 0.4 }])),
      gras: { a: [0.98, 0.78, 0.66], b: [1.2, 0.96, 0.76], lose: [0.8, 0.86, 0.95], dichte: 0.34 },
      bodenTon: { wald: [0.66, 0.71, 0.78], gras: [0.62, 0.66, 0.72], schlamm: [0.36, 0.36, 0.38], kies: [0.6, 0.62, 0.66] },
      boden: { wald: ['fjord_schnee', 4.2], gras: ['fjord_schnee', 3.7], schlamm: ['fjord_tritt', 2.6], kies: ['fjord_strand', 2.8], fels: ['fjord_felsboden', 3.6] },
    },
  },
  {
    // Das Wadi Zahir (zweite Region): eine Schlucht aus rotem Sandstein, Palmengärten, Stufenbrunnen. trocken: kein Fluss, keine Pfützen, kein Moos
    // offen: nach dem ersten Akt führt der Reisewagen im Lager hierher (feldzug/wadi.js); false: die Region ist nur über die Adresse zu erreichen
    id: 'wadi', titel: 'Wadi Zahir', akt: 'Akt II', inseln: ['11', '12', '13', '14', '15', '16'], trocken: true, offen: true,
    // Faktoren je Insel für alle Gruppen: der Held kommt mit Talenten, Ausrüstung und Tränken aus dem ersten Akt (staerke an einer Gruppe geht vor)
    gegner: { 11: { leben: 1.1, schaden: 1.2 }, 12: { leben: 1.25, schaden: 1.42 }, 13: { leben: 1.22, schaden: 1.38 }, 14: { leben: 1.28, schaden: 1.42 }, 15: { leben: 1.28, schaden: 1.45 }, 16: { leben: 1.35, schaden: 1.48 } },
    tal: { boden: -5, hoehe: 6, dichte: 0.003 },   // Staub steht im Tal
    stimmung: {
      11: { farbe: '#dba45c', nachtFarbe: '#3d4fa6', abend: '#c9743f', tag: 0.4, nacht: 0.34, wolken: -0.3 },   // Der erste Brunnen: Ocker und Gold, nachts Indigo
      12: { farbe: '#c3b35e', nachtFarbe: '#2f6a86', abend: '#cf8a3f', tag: 0.36, nacht: 0.34, wolken: -0.25 },   // Die Palmengärten: Grün und Gold, nachts Petrol
      13: { farbe: '#d47c36', nachtFarbe: '#4a3f8f', abend: '#b8432c', tag: 0.66, nacht: 0.36, wolken: -0.35, licht: 0.34, himmel: 0.5 },   // Die trockenen Schluchten: tiefes Rot und Glut, nachts Violett
      14: { farbe: '#d8cfb8', nachtFarbe: '#3a4a9c', abend: '#c98a5a', tag: 0.38, nacht: 0.36, wolken: -0.2 },   // Das Hospiz von Safra: Kalkweiß und blasses Gold, nachts Indigo
      15: { farbe: '#8f97a3', nachtFarbe: '#3c4a86', abend: '#9a5a52', tag: 0.42, nacht: 0.36, wolken: 0.1 },   // Die Brücke von Safra: Stahlgrau, im Sturm Karmesin (kampf/sturm.js)
      16: { farbe: '#6f8a72', nachtFarbe: '#1f5566', abend: '#86683f', tag: 0.42, nacht: 0.36, wolken: 0 },   // Die alte Quelle: Schwarzgrün und altes Gold, nachts Petrol
    },
    gras: {
      11: { a: [2.1, 1.5, 0.78], b: [2.5, 1.7, 0.86], lose: [1.75, 1.2, 0.72] },    // dürre Halme; lose: Steine in der Farbe des Sandfelses
      12: { a: [1.3, 1.62, 0.7], b: [2.1, 1.75, 0.8], lose: [1.75, 1.2, 0.72] },    // bewässertes Grün
      13: { a: [2.0, 1.15, 0.6], b: [2.4, 1.3, 0.66], lose: [1.75, 0.8, 0.44] },
      14: { a: [2.0, 1.6, 0.95], b: [2.4, 1.8, 1.0], lose: [1.8, 1.45, 1.05] },
      15: { a: [1.7, 1.4, 0.95], b: [2.1, 1.6, 1.0], lose: [1.45, 1.22, 1.02] },
      16: { a: [1.35, 1.35, 0.75], b: [1.8, 1.55, 0.8], lose: [1.15, 1.1, 0.85] },
    },
    // Böden in den Rollen der Maske: wald = Grund, gras = rissiger Ton, schlamm = Flugsand auf den Wegen, kies = Geröll am Fuß der Wände, fels = Hänge
    boden: { wald: ['wadi_sandboden', 2.8], gras: ['wadi_rissig', 2.4], schlamm: ['wadi_flugsand', 2.6], kies: ['wadi_geroell', 2.6], fels: ['wadi_sandfelsboden', 3.4] },
    sand: { 13: [1.0, 0.66, 0.50], 14: [1.02, 0.95, 0.86], 15: [0.70, 0.78, 0.92], 16: [0.44, 0.60, 0.54] },   // Fels und Boden einer Insel umfärben (werkstoffe.js SANDTON): 13 rot, 14 heller Kalkstein, 15 grau, 16 Schwarzgrün
    bodenJe: { 12: { gras: ['gras', 2.4] } },   // was auf einer Insel anders ist: hier Gartenerde mit Gras statt rissigem Ton
  },
  {
    // Der Kaltfjord (dritte Region): zugefrorener Fjord, langer Winter. schnee: Schnee liegt auf allem, was nach oben zeigt (werkstoffe.js), Eis spiegelt den Himmel (elbfurt.js).
    // offen seit der Reise über das Meer (feldzug/nord.js, reise.js)
    id: 'fjord', titel: 'Kaltfjord', akt: 'Akt III', inseln: ['21', '22', '23', '24', '25', '26'], trocken: true, schnee: true, offen: true,
    gegner: { 21: { leben: 1.3, schaden: 1.36 }, 22: { leben: 1.35, schaden: 1.38 }, 23: { leben: 1.35, schaden: 1.38 }, 24: { leben: 1.35, schaden: 1.38 }, 25: { leben: 1.4, schaden: 1.42 }, 26: { leben: 1.45, schaden: 1.42 } },
    tal: { boden: -1, hoehe: 5, dichte: 0.0035 },   // Eisnebel über dem Fjord
    // polar: Dämmerung statt Tag (tageszeit.js); nordlicht: Stärke, nordFarben: Saum und Strahlen; schneefall: Flocken (kampf/schneefall.js)
    stimmung: {
      21: { polar: true, farbe: '#8fa8c8', nachtFarbe: '#3f7f96', tag: 0.16, nacht: 0.2, wolken: -0.05, himmel: 0.2, licht: 0.1, sicht: 1.15, schatten: 0.05, nachtHell: 1.4, nordlicht: 1, schneefall: 0.45 },   // Die Sperre: Schneeblau, dazu das Orange der Feuer
      22: { polar: true, farbe: '#5fa5a6', nachtFarbe: '#1f6f74', tag: 0.22, nacht: 0.26, wolken: 0, himmel: 0.24, licht: 0.1, sicht: 1.05, schatten: 0.05, nordlicht: 0.8, nordFarben: ['#2fd6a0', '#1c7f8c'], schneefall: 0.22 },   // Der Ankerplatz: Petrol und Eisgrün, dazu das Gelb der Lampen
      23: { polar: true, farbe: '#5f7fc0', nachtFarbe: '#22407f', tag: 0.24, nacht: 0.28, wolken: 0.05, himmel: 0.26, licht: 0.1, sicht: 1.5, schatten: 0.05, nordlicht: 1.15, nordFarben: ['#3f7cff', '#7a4fd0'], schneefall: 0.34 },   // Der Rabenstieg: Nachtblau, dazu das Rot der Wachröcke
      24: { polar: true, farbe: '#4b4a52', nachtFarbe: '#1d1c24', tag: 0.3, nacht: 0.34, wolken: 0.05, himmel: 0.2, licht: 0.06, sicht: 1.35, schatten: 0.05, nachtHell: 1.35, nordlicht: 0.9, nordFarben: ['#9e1c26', '#5a2a18'], schneefall: 0.26 },   // Der Küstenhof: draußen Schwarz und dunkles Rot, in der Halle Honiggold
      25: { polar: true, farbe: '#4a4468', nachtFarbe: '#201c38', tag: 0.3, nacht: 0.32, wolken: 0.05, himmel: 0.22, licht: 0.08, sicht: 1.4, schatten: 0.05, nordlicht: 1.1, nordFarben: ['#7a5cff', '#49c8ff'], schneefall: 0.24 },   // Die Felsgänge: Violettschwarz, dazu das Blau des Eises
      26: { polar: true, dunkel: true, farbe: '#3d4a52', nachtFarbe: '#10181c', tag: 0.24, nacht: 0.28, wolken: 0.02, himmel: 0.24, licht: 0.1, sicht: 1.5, schatten: 0.05, nordlicht: 1.3, nordFarben: ['#2fd68a', '#9e1c26'], schneefall: 0.12 },   // Der Steingang: Schwarzes Eis, immer Nacht (dunkel), bis das Tor zu ist. Nordlicht von Grün bis Karmesin
    },
    gras: { 21: { a: [1.25, 1.1, 0.86], b: [1.7, 1.35, 0.95], lose: [0.8, 0.86, 0.95] }, 22: { a: [1.2, 1.1, 0.86], b: [1.6, 1.32, 0.95], lose: [0.8, 0.88, 0.92] }, 23: { a: [1.2, 1.1, 0.9], b: [1.6, 1.32, 1.0], lose: [0.78, 0.86, 0.98] }, 24: { a: [1.2, 1.05, 0.82], b: [1.6, 1.28, 0.9], lose: [0.82, 0.84, 0.9] }, 26: { a: [1.15, 1.05, 0.88], b: [1.5, 1.28, 0.95], lose: [0.78, 0.84, 0.9] } },   // dürre Halme, die aus dem Schnee schauen
    // Böden in den Rollen der Maske: wald = Schnee, gras = blankes Eis, schlamm = zertretener Schnee, kies = gefrorener Strand, fels = Hänge
    boden: { wald: ['fjord_schnee', 4.2], gras: ['fjord_eis', 5.0], schlamm: ['fjord_tritt', 2.6], kies: ['fjord_strand', 2.8], fels: ['fjord_felsboden', 3.6] },
    eisTon: { 26: [0.10, 0.13, 0.15] },   // Eis einer Insel umfärben (elbfurt.js): am Tor ist es schwarz
    bodenJe: { 25: { wald: ['fjord_felsboden', 3.2], schlamm: ['fjord_schnee', 4.2] } },   // Felsgänge: nackter Fels, Schnee nur, wo es hereinweht
  },
];

export const regionVon = insel => REGIONEN.find(r => r.inseln.includes(String(insel))) || REGIONEN[0];
// Die Region der Insel, wie sie im langen Winter aussieht. Inseln ohne Winterstimmung (Gewölbe) bleiben, wie sie sind
export const verschneit = insel => {
  const r = regionVon(insel), W = r.winter, st = W?.stimmung[insel]; if (!st) return r;
  return { ...r, schnee: true, boden: W.boden, bodenTon: W.bodenTon, bodenJe: null, bodenTonJe: null, gras: { ...r.gras, [insel]: W.gras }, stimmung: { ...r.stimmung, [insel]: st } };
};
// Adresse einer Datei der Region, zu der die Insel gehört
export const datei = (insel, name) => MODELLE + (name.includes('/') ? name : regionVon(insel).id + '/' + name);
export const INSELN_GESAMT = REGIONEN.filter(r => r.offen !== false).reduce((n, r) => n + r.inseln.length, 0);
