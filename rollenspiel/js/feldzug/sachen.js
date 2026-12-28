// Ausrüstung, Beute und Preise (reine Daten). Drei Plätze: Waffe, Rüstung, Talisman. Die Sachen ändern nur Werte, das Aussehen bleibt
// je Klasse fest. werte: Anteile, die gaben.js an den Kampf gibt (schaden 0.04 = +4 %), Schaden zählt nicht gegen Mitspieler.
// Namen, Preise und Zahlen sind Vorschläge. Währung: Taler.
export const PLAETZE = [['waffe', 'Waffe'], ['ruestung', 'Rüstung'], ['talisman', 'Talisman']];
export const TRANK = { max: 3, heil: 40, warte: 8, preis: 15 };
// Veredeln mit Aschesplittern (heim.js): Faktor auf alle guten Werte je Stufe, Splitter für die nächste
export const FEIN = [1, 1.35, 1.75, 2.25], FEINKOSTEN = [2, 4, 7];
export const VERKAUF = 0.4;   // Anteil des Preises beim Verkaufen und für doppelt Gefundenes

const je = (klinge, schuetze, magier) => ({ krieger: klinge, schurke: klinge, schuetze, magier });
// stufe: ab dieser Heldenstufe beim Händler; ohne stufe nur als Beute oder Belohnung. fest: nicht verkäuflich
// markt: gibt es nur bei dem Händler, der diesen Markt führt (dienste.markt({ ort })), sonst bei allen
export const SACHEN = {
  schliff: { platz: 'waffe', titel: je('Neuer Schliff', 'Feines Pulver', 'Frische Tinte'), werte: { schaden: 0.04 }, preis: 40, stufe: 1 },
  band: { platz: 'waffe', titel: 'Karmesinband', werte: { ulti: 0.15 }, preis: 80, stufe: 2 },
  meister: { platz: 'waffe', titel: je('Meisterklinge', 'Gezogener Lauf', 'Silberbeschlag'), werte: { schaden: 0.08 }, preis: 130, stufe: 4 },
  glocke: { platz: 'waffe', titel: 'Glockenbronze', werte: { laeuten: 16, schaden: 0.1 }, preis: 200, herkunft: 'Aus dem Glockenleib gebrochen' },
  filz: { platz: 'ruestung', titel: 'Filzfutter', werte: { schutz: 0.04 }, preis: 40, stufe: 1 },
  leicht: { platz: 'ruestung', titel: 'Leichtes Futter', werte: { lauf: 0.05 }, preis: 70, stufe: 2 },
  kette: { platz: 'ruestung', titel: 'Kettenfutter', werte: { schutz: 0.1, lauf: -0.03 }, preis: 130, stufe: 4 },
  harnisch: { platz: 'ruestung', titel: 'Zirkelharnisch', werte: { zweiter: 25, schutz: 0.12 }, preis: 200, herkunft: 'Vom Gefäß in der Apsis' },
  pfote: { platz: 'talisman', titel: 'Hasenpfote', werte: { lauf: 0.03 }, probe: { bew: 1 }, preis: 35, stufe: 1 },
  ring: { platz: 'talisman', titel: 'Eisenring', werte: { sieg: 4 }, preis: 80, stufe: 2 },
  muenze: { platz: 'talisman', titel: 'Alte Münze', werte: { taler: 0.25 }, preis: 60 },
  sanduhr: { platz: 'talisman', titel: 'Kleine Sanduhr', werte: { abkling: 0.08 }, preis: 130, stufe: 4 },
  kettenglied: { platz: 'talisman', titel: 'Glied der Rammkette', werte: { nachzug: 0.4, abkling: 0.06 }, preis: 200, herkunft: 'Vom Brückenbrecher' },
  wachs: { platz: 'talisman', titel: 'Gebrochenes Siegel', werte: { trankschild: 25, sieg: 4 }, preis: 180, herkunft: 'Vom ersten Brunnen im Wadi Zahir' },
  maske: { platz: 'talisman', titel: 'Staubmaske', werte: { staub: 0.5, lauf: 0.04 }, probe: { wille: 1 }, preis: 190, herkunft: 'Von den Maskierten in den Palmengärten' },
  wachsrock: { platz: 'ruestung', titel: 'Wachsgetränkter Rock', werte: { haerten: 25, schutz: 0.1 }, preis: 210, herkunft: 'Vom Wachsgießer in den Schluchten' },
  glutkern: { platz: 'talisman', titel: 'Kalter Glutkern', werte: { serie: 0.18, sieg: 3 }, preis: 220, herkunft: 'Vom Kanonenträger' },
  // Erbstücke der Heimsuchung (heim_daten.js ERBE): eines je Region, wenn alle ihre Inseln einmal gebrochen sind
  glutherz: { platz: 'talisman', titel: 'Gezähmtes Glutherz', werte: { glutherz: 28, schaden: 0.03 }, fest: true, erbe: true, herkunft: 'Aus der Asche der Elbfurt' },
  spurhaut: { platz: 'ruestung', titel: 'Haut des Verfolgers', werte: { erster: 0.35, schutz: 0.12 }, fest: true, erbe: true, herkunft: 'Aus dem Staub des Wadi Zahir' },
  torscherbe: { platz: 'waffe', titel: 'Scherbe aus dem Tor', werte: { bereit: 1.2, schaden: 0.1 }, fest: true, erbe: true, herkunft: 'Aus dem schwarzen Eis des Kaltfjords' },
  // Beute aus gebrochenen Nächten (heim_daten.js RUF)
  mondsplitter: { platz: 'talisman', titel: 'Splitter des Blutmonds', werte: { mondblut: 4, ulti: 0.08 }, fest: true, erbe: true, herkunft: 'Aus der dritten gebrochenen Nacht' },
  nachtrock: { platz: 'ruestung', titel: 'Rock aus Nacht', werte: { ruhe: 2, schutz: 0.12 }, fest: true, erbe: true, herkunft: 'Aus der siebten gebrochenen Nacht' },
  nachtklinge: { platz: 'waffe', titel: je('Schneide der langen Nacht', 'Lauf der langen Nacht', 'Buch der langen Nacht'), werte: { gnade: 0.12, schaden: 0.1 }, fest: true, erbe: true, herkunft: 'Aus der zwölften gebrochenen Nacht' },
  // Waren des Südens: der Händler vor dem Hospiz (Insel 14). So stark wie Beute von großen Gegnern, aber anders gemischt
  damast: { platz: 'waffe', titel: je('Gewässerter Stahl', 'Gewundener Lauf', 'Goldtinte'), werte: { schaden: 0.1, abkling: 0.05 }, preis: 420, stufe: 5, markt: 'sueden' },
  seide: { platz: 'ruestung', titel: 'Gesteppte Seide', werte: { schutz: 0.09, lauf: 0.05 }, preis: 380, stufe: 5, markt: 'sueden' },
  perle: { platz: 'talisman', titel: 'Blaue Glasperle', werte: { sieg: 5, abkling: 0.05 }, probe: { bew: 1 }, preis: 340, stufe: 5, markt: 'sueden' },
  schwefel: { platz: 'waffe', titel: 'Schwefelwachs', werte: { nachhall: 1, schaden: 0.08, ulti: 0.12 }, preis: 240, herkunft: 'Vom Siegelkoloss gebrochen' },
  schale: { platz: 'talisman', titel: 'Messingschale', werte: { siegschild: 12, lauf: 0.04 }, preis: 210, herkunft: 'Vom Wasserträger' },
  facette: { platz: 'talisman', titel: 'Gläserne Facette', werte: { dornen: 14, abkling: 0.06 }, preis: 230, herkunft: 'Aus dem Auge der Fliegenmaske' },
  // Dritter Akt
  kettenring: { platz: 'talisman', titel: 'Aufgebogener Ring', werte: { fessel: 0.8, schutz: 0.04 }, probe: { wille: 1 }, preis: 260, herkunft: 'Vom Kettenmeister vor der Sperre' },
  wachmantel: { platz: 'ruestung', titel: 'Mantel der Wache', werte: { schutz: 0.1, lauf: 0.03 }, preis: 280, herkunft: 'Von der Sperre im Kaltfjord' },
  ankerstahl: { platz: 'waffe', titel: 'Splitter vom Anker', werte: { stand: 0.2, schaden: 0.07 }, preis: 300, herkunft: 'Vom Ankerträger gebrochen' },
  fellstiefel: { platz: 'ruestung', titel: 'Gefütterte Stiefel', werte: { schutz: 0.06, lauf: 0.07 }, preis: 290, herkunft: 'Aus dem Kielraum am Ankerplatz' },
  rabenpfeife: { platz: 'talisman', titel: 'Pfeife der Rabenwächterin', werte: { rabe: 24, ulti: 0.08 }, preis: 310, herkunft: 'Vom Rabenfels im Kaltfjord' },
  steigeisen: { platz: 'ruestung', titel: 'Steigeisen der Wache', werte: { schutz: 0.07, lauf: 0.06 }, preis: 300, herkunft: 'Aus der zweiten Hütte am Rabenstieg' },
  glockenseil: { platz: 'talisman', titel: 'Geflochtener Glockenstrang', werte: { siegulti: 0.06, schaden: 0.05 }, probe: { wille: 1 }, preis: 320, herkunft: 'Vom Glockenturm am Küstenhof' },
  festrock: { platz: 'ruestung', titel: 'Gewebter Festrock', werte: { schutz: 0.09, abkling: 0.05 }, preis: 330, herkunft: 'Aus der Truhe auf dem Trockenboden' },
  zugglied: { platz: 'waffe', titel: je('Glied des Kettenzugs', 'Lauf mit Kettenglied', 'Buch an der Kette'), werte: { uebersprung: 0.3, schaden: 0.1 }, preis: 340, herkunft: 'Vom Kettenzug in den Felsgängen' },
  stimmkragen: { platz: 'ruestung', titel: 'Kragen einer alten Stimme', werte: { schutz: 0.11, ulti: 0.05 }, probe: { wille: 1 }, preis: 350, herkunft: 'Aus der Kammer hinter der Ringwand' },
  offener_ring: { platz: 'talisman', titel: 'Der offene Halsring', werte: { letzter: 0.3, abkling: 0.07 }, probe: { wille: 1 }, preis: 380, herkunft: 'Von der langen Kette im Steingang' },
  sternenmantel: { platz: 'ruestung', titel: 'Mantel mit fremden Sternen', werte: { schutz: 0.12, sieg: 5 }, preis: 390, herkunft: 'Lag am Ufer vor dem Steingang' },
  // Eskils Kisten am Hafenfeuer (Insel 22)
  harpunenstahl: { platz: 'waffe', titel: je('Harpunenstahl', 'Lauf aus Harpunenstahl', 'Tinte aus Tran und Ruß'), werte: { schaden: 0.11, abkling: 0.05, lauf: 0.02 }, preis: 560, stufe: 6, markt: 'fjord' },
  oelzeug: { platz: 'ruestung', titel: 'Ölzeug des Lotsen', werte: { schutz: 0.11, abkling: 0.03 }, preis: 520, stufe: 6, markt: 'fjord' },
  senkblei: { platz: 'talisman', titel: 'Altes Senkblei', werte: { schutz: 0.04, ulti: 0.14 }, probe: { bew: 1 }, preis: 460, stufe: 6, markt: 'fjord' },
  // Belohnungen fürs Archiv (Aufträge): vier Parteien, vier Talismane
  reliquie: { platz: 'talisman', titel: 'Reliquie', werte: { sieg: 7 }, probe: { wille: 1 }, fest: true, herkunft: 'Dank aus Rom' },
  schutzzeichen: { platz: 'talisman', titel: 'Schutzzeichen', werte: { schutz: 0.06 }, probe: { wille: 1 }, fest: true, herkunft: 'Dank der Häuser der Weisheit' },
  geschuetzplaene: { platz: 'talisman', titel: 'Geschützpläne', werte: { ulti: 0.15 }, probe: { fern: 1 }, fest: true, herkunft: 'Dank des Collegiums' },
  stadtbrief: { platz: 'talisman', titel: 'Schutzbrief der Stadt', werte: { rabatt: 0.15, taler: 0.1 }, probe: { bew: 1 }, fest: true, herkunft: 'Dank der Stadt' },
  // Auftragsgegenstände: liegen nur im Beutel
  phiole: { platz: 'auftrag', titel: 'Phiole mit Dämonenblut', werte: {}, fest: true },
};
// Grundwerte der Klassen für Proben in Gesprächen (Ausrüstung gibt zusammen höchstens +1)
export const PROBEN = { krieger: { nah: 2, fern: 1, bew: 1, wille: 1 }, schurke: { nah: 1, fern: 1, bew: 2, wille: 0 }, schuetze: { nah: 0, fern: 2, bew: 1, wille: 1 }, magier: { nah: 0, fern: 1, bew: 1, wille: 2 } };

// Beute je Gegner: taler [von, bis], trank und sache als Anteil der Fälle, aus = Auswahl. sicher: gibt es beim ersten Mal immer
export const BEUTE = {
  leib: { taler: [4, 9], trank: 0.08, sache: 0.03, aus: ['filz', 'pfote'] },
  adept: { taler: [7, 13], trank: 0.12, sache: 0.08, aus: ['schliff', 'pfote', 'muenze'] },
  krieger: { taler: [5, 10], trank: 0.08, sache: 0.03, aus: ['filz', 'schliff'] },
  hauptmann: { taler: [18, 28], trank: 0.25, sache: 0.2, aus: ['ring', 'leicht'] },
  magister: { taler: [30, 40], trank: 0.4, sicher: 'sanduhr' },
  besessener: { taler: [32, 45], trank: 0.4, sicher: 'ring' },
  konstrukt: { taler: [26, 38], trank: 0.35, sache: 0.35, aus: ['ring', 'schliff'] },
  krugwerfer: { taler: [9, 16], trank: 0.12, sache: 0.08, aus: ['pfote', 'muenze', 'leicht'] },
  laeufer: { taler: [9, 15], trank: 0.12, sache: 0.08, aus: ['schliff', 'leicht', 'muenze'] },
  siecher: { taler: [8, 14], trank: 0.14, sache: 0.06, aus: ['pfote', 'muenze', 'filz'], nach: 1.5, weit: 2.5 },   // nach: fällt erst, wenn er geplatzt ist (s), weit: neben die Lache (m)
  erfroren: { taler: [9, 15], trank: 0.12, sache: 0.06, aus: ['filz', 'muenze', 'pfote'] },
  losgerissener: { taler: [11, 18], trank: 0.14, sache: 0.08, aus: ['ring', 'schliff', 'leicht'] },
  harpunier: { taler: [11, 18], trank: 0.14, sache: 0.08, aus: ['schliff', 'leicht', 'muenze'] },
  nachtgaenger: { taler: [8, 14], trank: 0.14, sache: 0.06, aus: ['muenze', 'pfote', 'leicht'] },
  rabenwaechterin: { taler: [22, 32], trank: 0.5 },
  kettenmeister: { taler: [26, 38], trank: 0.4, sache: 0.3, aus: ['ring', 'meister'] },
};
export const BOSSBEUTE = { glockenleib: { taler: 70, sache: 'glocke' }, apsis: { taler: 90, sache: 'harnisch' }, brueckenbrecher: { taler: 80, sache: 'kettenglied' }, brunnen: { taler: 80, sache: 'wachs' }, kanonentraeger: { taler: 90, sache: 'glutkern' }, gaerten: { taler: 90, sache: 'maske' }, siegelkoloss: { taler: 120, sache: 'schwefel' }, wassertraeger: { taler: 100, sache: 'schale' }, fliegenmaske: { taler: 110, sache: 'facette' }, schluchten: { taler: 100, sache: 'wachsrock' }, hospiz: { taler: 110, sache: 'schale' }, sturmbruecke: { taler: 120, sache: 'facette' }, quelle: { taler: 140, sache: 'schwefel' }, sperre: { taler: 130, sache: 'kettenring' }, hof: { taler: 130, sache: 'glockenseil' }, gang: { taler: 150, sache: 'zugglied' }, steingang: { taler: 200, sache: 'offener_ring' }, steig: { taler: 120, sache: 'rabenpfeife' }, anker: { taler: 140, sache: 'ankerstahl' } };
// Truhen der Inseln (truhen.js) und Beute der Karte, nach ihrem Schlüssel (merke)
export const TRUHENBEUTE = {
  truhe_dach: { taler: 40, sache: 'kette' },
  truhe_waldweg: { taler: 20, trank: 1 }, truhe_furt: { taler: 15, sache: 'filz' }, truhe_friedhof: { taler: 25, trank: 1 }, truhe_kreuzgang: { taler: 25, trank: 1 }, truhe_krypta: { taler: 20, sache: 'muenze' },
  truhe_hof: { taler: 30, trank: 1 }, truhe_bruecke: { taler: 30, sache: 'leicht' }, truhe_vorstadt: { taler: 45, trank: 1 },
  truhe_wadi: { taler: 45, trank: 1 }, truhe_gaerten: { taler: 50, trank: 1 }, truhe_schluchten: { taler: 65, trank: 1 }, truhe_hospiz: { taler: 70, trank: 1 }, truhe_safra: { taler: 75, trank: 1 }, truhe_quelle: { taler: 80, trank: 2 },
  truhe_sperre: { taler: 85, sache: 'wachmantel' }, truhe_anker: { taler: 95, sache: 'fellstiefel' }, truhe_steig: { taler: 105, sache: 'steigeisen' }, truhe_hof24: { taler: 110, sache: 'festrock' }, truhe_gaenge: { taler: 120, sache: 'stimmkragen' }, truhe_steingang: { taler: 130, sache: 'sternenmantel' },
};

const P = n => Math.round(Math.abs(n) * 100) + '\u00a0%', vz = n => (n < 0 ? '−' : '+'), R = n => Math.round(n), S1 = n => n.toFixed(1).replace('.', ',');
const WORT = {
  schaden: n => `${vz(n)}${P(n)} Schaden`, schutz: n => `${P(n)} weniger Schaden`, lauf: n => `${vz(n)}${P(n)} Lauftempo`, ulti: n => `Ulti lädt ${P(n)} schneller`,
  sieg: n => `Jeder besiegte Gegner heilt ${n}`, taler: n => `${P(n)} mehr Taler`, abkling: n => `Q, E und R ${P(n)} schneller bereit`, rabatt: n => `Waren ${P(n)} billiger`,
  glutherz: n => `Wer durch dich fällt, platzt für ${Math.round(n)} Schaden`, erster: n => `Der erste Treffer auf Unverletzte ist ${P(n)} härter`,
  bereit: n => `Wer durch dich fällt, macht Q, E und R ${n.toFixed(1).replace('.', ',')} s früher bereit`,
  // Eigenarten der Beute großer Gegner (kampf/eigenarten.js)
  laeuten: n => `Jeder achte Schlag läutet: ${R(n)} Schaden ringsum`, zweiter: n => `Einmal je Insel bleibst du nach einem tödlichen Treffer mit ${R(n)} Leben stehen`,
  nachzug: n => `Nach dem Rutschen trifft dein nächster Angriff ${P(n)} härter`, trankschild: n => `Ein Heiltrank füllt auch ${R(n)} Schild`,
  staub: n => `Beim Rutschen und kurz danach nimmst du ${P(Math.min(0.9, n))} weniger Schaden`, haerten: n => `Bricht dein Schild, wird das Wachs hart und fängt ${R(n)} Schaden ab`,
  serie: n => `Treffer in Folge werden härter, bis ${P(n)} mehr Schaden`, nachhall: () => 'Nach deiner Ulti sind Q, E und R sofort bereit', siegschild: n => `Jeder besiegte Gegner füllt ${R(n)} Schild`,
  dornen: n => `Wer dich trifft, nimmt selbst ${R(n)} Schaden`, fessel: n => `Dein erster Treffer hält jeden Gegner ${S1(n)} s fest`, stand: n => `Stehst du still, triffst du ${P(n)} härter`,
  rabe: n => `Alle acht Sekunden stößt ein Rabe auf dein Ziel herab: ${R(n)} Schaden`, siegulti: n => `Jeder besiegte Gegner lädt deine Ulti um ${P(n)}`,
  mondblut: n => `Nach deiner Ulti heilt acht Sekunden lang jeder Treffer ${R(n)}`, ruhe: n => `Außerhalb des Kampfs heilst du ${S1(n)} Leben je Sekunde`,
  gnade: n => `Wen du unter ${P(Math.min(0.25, n))} Leben bringst, der fällt sofort`,
  uebersprung: n => `Deine Treffer springen mit ${P(n)} Kraft auf einen zweiten Gegner über`, letzter: n => `Unter 40 Leben: ${P(n)} mehr Schaden, und jeder Treffer heilt 2`,
};
const PROBENWORT = { nah: 'Nahkampf', fern: 'Fernkampf', bew: 'Geschick', wille: 'Wille' };
export const titel = (id, klasse) => { const t = SACHEN[id]?.titel; return typeof t === 'string' ? t : t?.[klasse] || t?.krieger || id; };
export const wertFein = (n, f = 0) => n > 0 ? n * FEIN[f] : n;
// Eigene Wirkungen stehen als Satz vorn, dahinter die Zahlen mit Komma
const SATZ = new Set(['glutherz', 'erster', 'bereit', 'laeuten', 'zweiter', 'nachzug', 'trankschild', 'staub', 'haerten', 'serie', 'nachhall', 'siegschild', 'dornen', 'fessel', 'stand', 'rabe', 'siegulti', 'uebersprung', 'letzter', 'mondblut', 'ruhe', 'gnade']);
export const wirkung = (id, f = 0) => {
  const s = SACHEN[id], W = Object.entries(s.werte || {}).filter(([k]) => WORT[k]), wort = ([k, n]) => WORT[k](k === 'sieg' ? Math.round(wertFein(n, f)) : wertFein(n, f));
  const zahlen = [...W.filter(([k]) => !SATZ.has(k)).map(wort), ...Object.entries(s.probe || {}).map(([k, n]) => `+${n} auf ${PROBENWORT[k]} im Gespräch`)].map((t, i) => (i ? t.replace(/^(Der|Wer|Jeder) /, w => w.toLowerCase()) : t)).join(', ');
  return [...W.filter(([k]) => SATZ.has(k)).map(wort), zahlen].filter(Boolean).join('. ');
};

const svg = d => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
export const BILDER = {
  waffe: svg('<path d="M24 4l4 4-15 15-4-4zM9 19l4 4M7 17l8 8M10 22l-5 5"/>'),
  ruestung: svg('<path d="M10 5l-6 5 3 5 3-2v14h12V13l3 2 3-5-6-5c-1 3-3 4-6 4s-5-1-6-4z"/><path d="M16 13v10"/>'),
  talisman: svg('<path d="M8 4c0 7 3 9 8 12 5-3 8-5 8-12"/><path d="M16 16l6 5.500-6 7-6-7z"/>'),
  auftrag: svg('<path d="M13 4h6M14 4v7l-5 11a4 4 0 0 0 4 6h6a4 4 0 0 0 4-6l-5-11V4"/><path d="M11 20h10"/>'),
  trank: svg('<path d="M13 4h6M14 4v6c-4 1.500-7 5-7 9.500A8.500 8.500 0 0 0 16 28a8.500 8.500 0 0 0 9-8.500c0-4.500-3-8-7-9.500V4"/><path class="voll" d="M9 19c2-1.500 4 1.500 7 0s5-1 7 0c0 4-3 7-7 7s-7-3-7-7z"/>'),
  splitter: svg('<path d="M17 3l6 9-4 17-8-6-2-10z"/><path d="M17 3l-2 12 4 14M9 13l6 2 8-3"/>'),
  taler: svg('<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="7.500"/><path d="M16 11v10M12.500 14h7"/>'),
};
