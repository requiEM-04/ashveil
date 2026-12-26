// Effekt-Töne aus Dateien (rollenspiel/ton/): freie CC0-Schichten mit eigenem Bass-Unterbau, gemischt im Sound-Thread.
// Einmal beim Start laden (fetch + decodeAudioData), abspielen über den Haupt-Regler aus klang.js (gleiche Lautstärke,
// Aus-Schalter, Begrenzer). Solange eine Datei fehlt oder nicht geladen ist, gibt spiele() false zurück: dann spielt
// der Aufrufer den alten Synth-Ton. Keine Musik, keine Töne bei Klicks auf Knöpfe.
import { Vector3 } from 'drei';
import { ausgang } from '../../../js/klang.js?v=n0.130';

const PFAD = new URL('../../ton/', import.meta.url).href;
// name: [Dateistamm, Varianten, Pegel]
const LISTE = {
  // Komplette Bewertungsrunde 10.12. (Merkliste 12:34): * = neu gewählt. Bass steckt in den Dateien: kein bassKit, kein gebauter Ton dazu.
  // Pegel ab n0.73 nach Stufen (Rückmeldung 10.12.: „beides“, klare Stufen nach Größe und leiser mit Abstand), gemessen als größte
  // Momentan-Lautheit bei Regler 80 %, nah: Ulti −8,5 · Berserker −10 · große Einschläge/Explosionen −11 · Fähigkeit/Schuss −12,5 ·
  // Treffer −14,5 · Puppe −15,5 · Körper fällt −16,5 · Wurf −17 · Umgebung/Schwung −17,5 · Landung hart −18 · Schweif/Dash −19 ·
  // Buch −19,5 · Feuerflug −20 · Rutschen −21 · Knistern −22 · Landung weich −26 · Absprung −28 · Schritt Stein −29 · Schritt Erde −34.
  schritt_erde: ['schritt_erde', 8, 0.21], absprung: ['a7_absprung', 2, 0.21], landung_weich: ['a8_landung_weich', 3, 0.28],
  landung_hart: ['a9_landung_hart', 3, 0.71], wusch: ['b1_wusch_leicht', 3, 0.69], treffer_klinge: ['b4_treffer_klinge', 3, 1.04],
  treffer_stumpf: ['b5_treffer_stumpf', 3, 1], feuer_flug: ['d5_feuer_flug', 1, 0.4], schuss_pistole: ['schuss_pistole', 3, 1.42],
  koerper_faellt: ['e2_koerper_faellt', 3, 0.8], feuer_knistern: ['j1_feuer_knistern', 1, 0.35], feuer_schweif: ['feuer_schweif', 3, 0.53],
  rundschlag_wusch: ['rundschlag_wusch', 2, 0.84], rundschlag_treffer: ['rundschlag_treffer', 2, 0.77], klingenwelle: ['klingenwelle', 2, 0.68],
  klingenwelle_aufprall: ['klingenwelle_aufprall', 2, 0.99], wuchtschlag: ['wuchtschlag', 1, 1.02], ansturm: ['ansturm', 2, 0.69], raserei: ['raserei', 2, 0.88],
  erdstoss: ['erdstoss', 2, 0.92], ausfall: ['ausfall', 2, 0.82], axt_wusch: ['axt_wusch', 3, 0.91], axt_treffer: ['axt_treffer', 1, 1.01],
  feuerball_einschlag: ['feuerball_einschlag', 1, 1.14], blut_einschlag: ['blut_einschlag', 1, 1.01],
  schritt_stein: ['schritt_stein', 3, 0.39], treffer_puppe: ['treffer_puppe', 2, 0.96], block: ['block', 1, 1.16],   // *
  hammer_boden: ['hammer_boden', 2, 1.25], einschlag_holz: ['einschlag_holz', 1, 0.87], einschlag_stein: ['einschlag_stein', 2, 0.95],   // *
  buch_auf: ['buch_auf', 2, 0.73], schuss_muskete: ['schuss_muskete', 2, 0.89], schuss_ladung: ['schuss_ladung', 2, 0.9],   // *
  held_getroffen: ['held_getroffen', 1, 1.13], krieger_wusch: ['krieger_wusch', 3, 0.77], krieger_treffer: ['krieger_treffer', 3, 0.88],   // *
  ulti_entladung: ['ulti_entladung', 1, 1.41], sturmschritt: ['sturmschritt', 2, 0.95], schattenschritt: ['schattenschritt', 2, 1.34],   // *
  schattentanz: ['schattentanz', 1, 1.42], saebel_wusch: ['saebel_wusch', 3, 0.81], saebel_treffer: ['saebel_treffer', 2, 0.97],   // *
  feuer_wurf: ['feuer_wurf', 1, 0.83], feuer_einschlag: ['feuer_einschlag', 2, 0.91], feuer_kette: ['feuer_kette', 1, 1.3],   // *
  glutring: ['glutring', 1, 0.93], blitz_wurf: ['blitz_wurf', 1, 0.93], blitz_einschlag: ['blitz_einschlag', 1, 0.86],   // *
  blitz_gabel: ['blitz_gabel', 1, 1.62], gift_wurf: ['gift_wurf', 1, 0.95], gift_wolke: ['gift_wolke', 1, 1.25],   // *
  wasser_wurf: ['wasser_wurf', 1, 0.85], wasser_einschlag: ['wasser_einschlag', 1, 1.18], wasser_welle: ['wasser_welle', 1, 0.98],   // *
  erde_wurf: ['erde_wurf', 1, 0.95], erde_einschlag: ['erde_einschlag', 2, 1.05], erdwall: ['erdwall', 1, 0.91],   // *
  blut_wurf: ['blut_wurf', 1, 0.96], blut_ring: ['blut_ring', 1, 1.05],   // *
  blut_strahl: ['blut_strahl', 1, 1.05],   // Runde 13.12.: Mischung aus Druckstrahl + Matsch-Strom
  // neu: Bewegung
  luft_dash: ['luft_dash', 3, 0.85], rutschen: ['rutschen', 1, 0.64],
  // neu: Krieger (Schwert)
  konter: ['konter', 1, 0.96], sprungschlag: ['sprungschlag', 3, 1.27],
  // neu: Schurke (Säbel)
  tiefer_schnitt: ['tiefer_schnitt', 2, 1.13], verbergen: ['verbergen', 2, 1.01],
  // neu: Schütze (Muskete)
  streuladung: ['streuladung', 2, 1.13], festnageln: ['festnageln', 1, 1.36], railgun: ['railgun', 1, 1.18],
  // neu: Feuer
  feuer_strahl: ['feuer_strahl', 1, 1.1], feuer_ulti: ['feuer_ulti', 1, 0.99],
  // neu: Blitz
  blitz_explosion: ['blitz_explosion', 1, 1.06], blitz_sprung: ['blitz_sprung', 1, 0.95], blitz_strahl: ['blitz_strahl', 1, 1.13],
  blitz_ulti: ['blitz_ulti', 1, 1.21],
  // neu: Gift
  gift_einschlag: ['gift_einschlag', 1, 0.98], gift_explosion: ['gift_explosion', 1, 1.16], gift_seuche: ['gift_seuche', 1, 1.27],
  gift_strahl: ['gift_strahl', 1, 1.02], gift_ulti: ['gift_ulti', 1, 1.19],
  // neu: Wasser
  wasser_explosion: ['wasser_explosion', 1, 1.24], wasser_sog: ['wasser_sog', 1, 1.23], wasser_strahl: ['wasser_strahl', 1, 1.06],
  wasser_ulti: ['wasser_ulti', 1, 1.24],
  // neu: Erde
  erde_explosion: ['erde_explosion', 1, 0.99], erde_spitzen: ['erde_spitzen', 1, 1.05], erde_strahl: ['erde_strahl', 1, 1.02],
  erde_ulti: ['erde_ulti', 1, 1.27],
  // neu: Blut
  blut_explosion: ['blut_explosion', 1, 1.47], blut_kette: ['blut_kette', 1, 1.41], blut_ulti: ['blut_ulti', 1, 1.57],
  // Insel 6: gesprungene Glocke des Glockenleibs (selbst erzeugt, insel6/werkzeug/glocke_ton.py), Pegel wie große Einschläge
  glocke: ['glocke', 2, 1.15],
  // Große Gegner, Insel 8 Brückenbrecher (CC0-Schichten über eigenem Körper, inhalt-akt1/grosse-gegner/werkzeug/riesen_ton.py)
  brecher_ramme: ['brecher_ramme', 2, 1.92], brecher_tritt: ['brecher_tritt', 3, 1.88], brecher_kette: ['brecher_kette', 2, 1.38], brecher_aechzen: ['brecher_aechzen', 3, 0.88],
  brecher_kettenriss: ['brecher_kettenriss', 1, 2.11], brecher_stein: ['brecher_stein', 2, 0.81], brecher_glas: ['brecher_glas', 1, 1.35], brecher_bruell: ['brecher_bruell', 1, 0.84],
  // Konstrukt (gleiches Werkzeug)
  konstrukt_schwung: ['konstrukt_schwung', 2, 0.81], konstrukt_schlag: ['konstrukt_schlag', 2, 2.07], konstrukt_tritt: ['konstrukt_tritt', 3, 1.43], konstrukt_eisen: ['konstrukt_eisen', 3, 1.67], konstrukt_glas: ['konstrukt_glas', 2, 1.69], konstrukt_aechzen: ['konstrukt_aechzen', 2, 0.75], konstrukt_erwacht: ['konstrukt_erwacht', 1, 0.74],
  // Insel 9 Kanonenträger (gleiches Werkzeug)
  traeger_tritt: ['traeger_tritt', 3, 1.81], traeger_schuss: ['traeger_schuss', 2, 1.50], traeger_lunte: ['traeger_lunte', 2, 0.79], traeger_laden: ['traeger_laden', 1, 0.97], traeger_gitter: ['traeger_gitter', 2, 0.92], traeger_zange: ['traeger_zange', 2, 1.08],
  traeger_aechzen: ['traeger_aechzen', 2, 0.60], traeger_kern: ['traeger_kern', 1, 0.69], traeger_bersten: ['traeger_bersten', 1, 1.04], traeger_knall: ['traeger_knall', 1, 1.33], traeger_rohr: ['traeger_rohr', 1, 1.46], traeger_verpufft: ['traeger_verpufft', 1, 0.62],
  // neu: Siegelkoloss (B3): Zedernbalken, Hanfseile, Wachs, Wasser, die Kehlen der Toten, Fliegen
  koloss_tritt: ['koloss_tritt', 3, 1.69], koloss_schlag: ['koloss_schlag', 2, 1.74], koloss_riss: ['koloss_riss', 1, 1.06], koloss_schwung: ['koloss_schwung', 2, 0.86], koloss_aechzen: ['koloss_aechzen', 3, 0.87], koloss_schrei: ['koloss_schrei', 2, 0.82], koloss_siegel: ['koloss_siegel', 2, 1.17],
  koloss_wachs: ['koloss_wachs', 2, 1.31], koloss_brust: ['koloss_brust', 1, 1.43], koloss_eisen: ['koloss_eisen', 1, 1.41], koloss_fliegen: ['koloss_fliegen', 1, 0.76], koloss_schleifen: ['koloss_schleifen', 1, 0.73], koloss_glas: ['koloss_glas', 1, 1.42], koloss_sturz: ['koloss_sturz', 1, 1.35],
  // neu: Wasserträger: nasse Füße, Holzeimer am Seil, Ziegenhaut, faules Wasser, eine Kehle voll davon
  wtraeger_tritt: ['wtraeger_tritt', 3, 0.97], wtraeger_schleifen: ['wtraeger_schleifen', 2, 0.60], wtraeger_schlag: ['wtraeger_schlag', 2, 1.17], wtraeger_schwung: ['wtraeger_schwung', 2, 0.73], wtraeger_gurgeln: ['wtraeger_gurgeln', 3, 0.59], wtraeger_wuergen: ['wtraeger_wuergen', 2, 0.95], wtraeger_strahl: ['wtraeger_strahl', 1, 0.77],
  wtraeger_platsch: ['wtraeger_platsch', 1, 1.22], wtraeger_platzt: ['wtraeger_platzt', 2, 1.11], wtraeger_spritzer: ['wtraeger_spritzer', 3, 0.94], wtraeger_trinken: ['wtraeger_trinken', 2, 0.61], wtraeger_schrei: ['wtraeger_schrei', 2, 1.02], wtraeger_schalen: ['wtraeger_schalen', 1, 0.93], wtraeger_sturz: ['wtraeger_sturz', 1, 1.17],
  // neu: Fliegenmaske: tausend Flügel, eine Holzmaske mit gläsernen Augen, ein hohler Ruf durch den Rüssel
  fmaske_formen: ['fmaske_formen', 2, 0.79], fmaske_ruf: ['fmaske_ruf', 2, 0.94], fmaske_summen: ['fmaske_summen', 2, 0.52], fmaske_schlag: ['fmaske_schlag', 2, 1.35], fmaske_fegen: ['fmaske_fegen', 1, 0.82], fmaske_rasen: ['fmaske_rasen', 1, 0.85], fmaske_wirbel: ['fmaske_wirbel', 1, 0.65],
  fmaske_ring: ['fmaske_ring', 2, 0.74], fmaske_speer: ['fmaske_speer', 3, 1.30], fmaske_knackt: ['fmaske_knackt', 2, 1.68], fmaske_splittert: ['fmaske_splittert', 2, 1.60], fmaske_sturz: ['fmaske_sturz', 2, 1.64], fmaske_stille: ['fmaske_stille', 1, 0.98],
  // neu: Krugwerfer: Tonkrug, faules Wasser, Atem hinter einer Maske mit Rüssel
  krug_heben: ['krug_heben', 2, 0.66], krug_wurf: ['krug_wurf', 2, 0.76], krug_bricht: ['krug_bricht', 2, 1.93], krug_spritzt: ['krug_spritzt', 3, 0.72], pfleger_atem: ['pfleger_atem', 3, 0.70],
  // neu: Siecher: nasse Kehle, praller Bauch
  siech_atem: ['siech_atem', 3, 0.50], siech_stoss: ['siech_stoss', 2, 0.61], siech_wuergt: ['siech_wuergt', 2, 0.79], siech_speit: ['siech_speit', 2, 0.62], siech_prall: ['siech_prall', 2, 0.64], siech_blaeht: ['siech_blaeht', 2, 1.02], siech_platzt: ['siech_platzt', 2, 1.13],
  laeufer_klingen: ['laeufer_klingen', 2, 0.64], laeufer_sturm: ['laeufer_sturm', 2, 0.69], laeufer_rutscht: ['laeufer_rutscht', 2, 0.67], laeufer_keucht: ['laeufer_keucht', 2, 0.56], laeufer_schnitt: ['laeufer_schnitt', 2, 0.76], laeufer_satz: ['laeufer_satz', 2, 0.57], laeufer_atem: ['laeufer_atem', 3, 0.59],
  // Der Kaltfjord (gleiche Helfer, region3/werkzeug/fjord_ton.py): Eis, Kette, Harpune, Nachtgänger, Schritte im Schnee
  eis_knackt: ['eis_knackt', 3, 1.15], eis_bricht: ['eis_bricht', 2, 1.17], kette_hebt: ['kette_hebt', 2, 0.47], kette_schwung: ['kette_schwung', 2, 0.53], kette_schlag: ['kette_schlag', 2, 0.60],
  harpune_hebt: ['harpune_hebt', 2, 0.84], harpune_wurf: ['harpune_wurf', 2, 0.58], harpune_seil: ['harpune_seil', 2, 0.68], harpune_ruck: ['harpune_ruck', 2, 0.85],
  nacht_faucht: ['nacht_faucht', 3, 0.60], nacht_schreck: ['nacht_schreck', 2, 0.45], schritt_schnee: ['schritt_schnee', 6, 0.21],
  // Der Ankerträger (region3/werkzeug/anker_ton.py): Füße auf dem Eis, ein Schiffsanker an der Kette, ein Boot zersplittert
  at_tritt: ['at_tritt', 3, 1.02], at_aechzen: ['at_aechzen', 3, 0.42], at_ruf: ['at_ruf', 2, 0.80], at_schlag: ['at_schlag', 2, 1.22], at_schwung: ['at_schwung', 2, 0.65], at_schleifen: ['at_schleifen', 2, 0.42], at_sturz: ['at_sturz', 1, 1.07], at_bruch: ['at_bruch', 2, 1.16],
  // Der Rabenstieg (region3/werkzeug/ton/steig_ton.py): Raben, der Pfiff der Wächterin, das Schneebrett bricht (0 s), die Lawine kommt (voll nach 1,3 s), Böe (1,5 s Anschwellen, dann 1,3 s voll)
  raben_auf: ['raben_auf', 3, 0.63], raben_pfiff: ['raben_pfiff', 2, 0.15], raben_schwarm: ['raben_schwarm', 1, 0.71], raben_stoss: ['raben_stoss', 2, 0.68],
  lawine_knack: ['lawine_knack', 2, 1.20], lawine_rollt: ['lawine_rollt', 2, 0.84], steig_boe: ['steig_boe', 2, 0.39],
  // Der Küstenhof (region3/werkzeug/ton/hof_ton.py): die Hofglocke, ausgeblasene Kerzen, die schwere Tür fällt zu, ein Eisenring bricht
  hofglocke: ['hofglocke', 2, 0.88], kerze_aus: ['kerze_aus', 3, 0.48], tuer_faellt: ['tuer_faellt', 2, 1.13], ring_bricht: ['ring_bricht', 2, 1.50],
  // Die Felsgänge (region3/werkzeug/ton/gang_ton.py): der Kettenzug schleift, schreit, wirft sich hin; das Fallgitter, die Felsplatte vor der Kammer
  kz_schleifen: ['kz_schleifen', 3, 0.36], kz_schrei: ['kz_schrei', 2, 0.65], kz_aechzen: ['kz_aechzen', 3, 0.58], kz_schlag: ['kz_schlag', 2, 1.10], kz_hieb: ['kz_hieb', 3, 0.70],
  kz_atem: ['kz_atem', 3, 0.39], kz_tritt: ['kz_tritt', 4, 1.05], kz_gitter: ['kz_gitter', 2, 1.25], kz_platte: ['kz_platte', 1, 0.79],
  // Der Steingang (region3/werkzeug/ton/stein_ton.py): die lange Kette; das Tor holt Luft (1,1 s Anschwellen, 2,7 s Sog), das Tor schlägt nach 0,6 s zu;
  // die Stimme ruft (2,1 s Anschwellen), schreit, ihr Schatten schlägt verspätet nach
  lk_spannt: ['lk_spannt', 3, 0.40], lk_schlag: ['lk_schlag', 3, 1.49], lk_fegt: ['lk_fegt', 2, 0.62], lk_reisst: ['lk_reisst', 2, 0.91], tor_atem: ['tor_atem', 2, 0.71], tor_zu: ['tor_zu', 1, 1.33],
  stimme_ruf: ['stimme_ruf', 2, 0.46], stimme_schrei: ['stimme_schrei', 2, 0.58], stimme_hieb: ['stimme_hieb', 3, 0.72],
  // Stufenaufstieg: Luftzug nach oben, Glockenakkord, weicher Druck (selbst erzeugt, sound/aufstieg/aufstieg_ton.py)
  aufstieg: ['aufstieg', 1, 0.85],
  // Die Brücke von Safra (selbst erzeugt, region2/werkzeug/sturm_ton.py): Sandwind als Schleife, Böe (2,2 s Anschwellen, dann 1,6 s voll), Sturmhorn
  sturm_wind: ['sturm_wind', 1, 0.20], sturm_boe: ['sturm_boe', 2, 0.55], sturm_horn: ['sturm_horn', 2, 0.63], sturm_splittert: ['sturm_splittert', 1, 0.70],
  // Die alte Quelle (selbst erzeugt, region2/werkzeug/quelle_ton.py): der Sturz aus dem Quellmund als Schleife, das Bersten des Wachses
  quelle_sturz: ['quelle_sturz', 1, 0.25], quelle_bricht: ['quelle_bricht', 1, 1.07],
  // Feuerstellen (selbst erzeugt, sound/werkzeug/lagerfeuer.py): Fauchen und Knistern als Schleife, einzelne Knacker zum Funkenstoß
  lagerfeuer: ['lagerfeuer', 2, 0.45], scheit: ['scheit', 3, 0.6],
};
// Ruhige Momente: echte freie Aufnahmen (CC0) fast unverändert, damit man sie ohne Bild erkennt (sound/werkzeug/erkennbar/). Je zwei Fassungen: [links, rechts]
// wie in der Hörprobe. Lautheit: Beute −22, Truhe −19,5, Trank −20, Würfel −25, Probe −20,5, Steinplatte an der Pforte −17,5.
// truhe schlägt nach 0,63 s an, steinplatte setzt nach 2,36 s auf, becher sind Würfel in der Hand (0,6 s, vor dem Wurf)
const MOMENTE = {
  taler: [['taler', 3, 0.99], ['taler_b', 3, 0.96]],
  sache: [['sache', 2, 0.90], ['sache_b', 2, 0.53]],
  truhe: [['truhe', 1, 0.55], ['truhe_b', 1, 0.79]],
  trank: [['trank', 1, 0.44], ['trank_b', 1, 0.42]],
  wuerfel: [['wuerfel', 4, 1.49], ['wuerfel', 4, 1.49]],
  becher: [['becher', 3, 1.27], ['becher', 3, 1.27]],
  gelungen: [['gelungen', 1, 0.70], ['gelungen_b', 1, 0.73]],
  misslungen: [['misslungen', 1, 0.66], ['misslungen_b', 1, 0.28]],
  steinplatte: [['steinplatte', 1, 0.57], ['steinplatte_b', 1, 0.79]],
};
// 1 = links, 2 = rechts, 0 = stumm (dann wird auch nichts geladen)
export const MOMENT_WAHL = { taler: 1, sache: 1, truhe: 1, trank: 1, wuerfel: 1, becher: 1, gelungen: 1, misslungen: 1, steinplatte: 1 };
for (const [n, f] of Object.entries(MOMENTE)) if (MOMENT_WAHL[n]) LISTE[n] = f[MOMENT_WAHL[n] - 1];
// Unterton (15.12., Vorbild-Videos: dort liegen 38–58 % der Energie unter 60 Hz, bei unseren Dateien im Mittel 14 %):
// Tiefbass-Schicht unter Treffern und allem, was größer ist, genau die Formel der Hörprobe (sound/werkzeug/unterton.py).
// Sinus fällt von f0 auf f1 (Gleitzeit tg), 8 ms weich an, Abfall Dauer/3,2, am Ende sauber auf 0; leise die Oktave dazu
// (damit kleine Boxen ihn andeuten), bei Ulti/groß ein tiefes Rumpeln 22–70 Hz. Setzt 12 ms vor der lautesten Stelle der Datei ein
// (höchstens 0,25 s nach dem Anstieg), Spitze = Stärke × Spitze der Datei. Schwünge, Würfe, Schritte, Bewegung bleiben ohne.
const UT_STUFE = {   // f0, f1, Gleitzeit, Dauer, Oktave, Rumpeln
  ulti: [62, 30, 0.35, 1.8, 0.2, 0.55], gross: [66, 33, 0.25, 1.1, 0.2, 0.35],
  faehigkeit: [72, 38, 0.15, 0.7, 0.22, 0], treffer: [85, 48, 0.06, 0.32, 0.25, 0],
};
const UT_STAERKE = { aus: 0, mittel: 0.45, stark: 0.75 };
// Stufe je Ton (wie die Lautstärke-Stufen oben) und Stärke nach der Wahl in der Hörprobe „Unterton wie in den Reels“
// 'aus' | 'mittel' | 'stark' je Stufe. Gewählt am 24.12.: mittel für alle Stufen
export const UT_WAHL = { ulti: 'mittel', gross: 'mittel', faehigkeit: 'mittel', treffer: 'mittel' };
const UT_GRUPPE = {
  ulti: 'ulti_entladung schattentanz feuer_ulti blitz_ulti gift_ulti wasser_ulti erde_ulti blut_ulti railgun',
  gross: 'blitz_explosion gift_explosion wasser_explosion erde_explosion blut_explosion feuerball_einschlag sprungschlag klingenwelle_aufprall ' +
    'rundschlag_treffer wuchtschlag streuladung schuss_ladung festnageln raserei erdstoss glocke brecher_ramme brecher_glas konstrukt_schlag traeger_schuss traeger_knall koloss_schlag koloss_riss koloss_sturz wtraeger_platsch wtraeger_sturz fmaske_schlag siech_platzt at_schlag at_sturz lawine_knack kz_schlag kz_gitter lk_schlag lk_reisst tor_zu',
  faehigkeit: 'schuss_muskete schuss_pistole konter sturmschritt klingenwelle rundschlag_wusch schattenschritt tiefer_schnitt ausfall ansturm ' +
    'feuer_strahl blitz_strahl gift_strahl wasser_strahl erde_strahl blut_strahl blitz_sprung gift_seuche wasser_sog erde_spitzen erdwall glutring ' +
    'wasser_welle gift_wolke blut_ring blut_kette feuer_kette blitz_gabel hammer_boden brecher_stein traeger_kern traeger_rohr koloss_brust koloss_glas wtraeger_schlag wtraeger_platzt fmaske_rasen fmaske_splittert fmaske_sturz laeufer_sturm eis_bricht kette_schlag at_bruch',
  treffer: 'krieger_treffer saebel_treffer axt_treffer treffer_klinge treffer_stumpf held_getroffen block treffer_puppe feuer_einschlag ' +
    'blitz_einschlag gift_einschlag wasser_einschlag erde_einschlag blut_einschlag brecher_tritt brecher_kettenriss konstrukt_glas krug_bricht traeger_tritt traeger_bersten koloss_tritt koloss_siegel koloss_eisen wtraeger_tritt wtraeger_spritzer fmaske_speer fmaske_ring harpune_ruck at_tritt',
};
// Knistern an Feuerstellen (feuerstellen.js), gewählt am 24.12. Aus: die Dateien werden auch nicht geladen
export const FEUER_TON = { an: true };
// UT_EINZELN überschreibt einzelne Töne (z. B. { railgun: 'stark' })
const UT_EINZELN = {};
const UNTERTON = {};
for (const [stufe, namen] of Object.entries(UT_GRUPPE)) for (const n of namen.split(' ')) UNTERTON[n] = stufe;
const utStaerke = n => UT_STAERKE[UT_EINZELN[n] || UT_WAHL[UNTERTON[n]]] || 0;
const UT_PUFFER = new Map();   // Stufe → AudioBuffer (einmal je Kontext gebaut)
const HUELLE = new WeakMap();  // Datei-Puffer → { spitze, h (Hüllkurve je 5 ms) }

const PUFFER = new Map();   // name → [AudioBuffer]
const letzte = new Map();   // name → zuletzt gespielte Variante (nie zweimal hintereinander dieselbe)
const zuletzt = new Map();  // name → Zeit des letzten Starts (für abstand)
let laedt = null;

// Ohr für den Abstand: ferne Töne leiser (Kamera, setzt start.js)
export const ohr = { kamera: null };
// Abstand (Rückmeldung 10.12.: deutlich leiser mit Abstand): bis 6 m voll, 20 m −5 dB, 40 m −9 dB, 80 m −14 dB, nie unter −16,5 dB;
// ab 15 m zusätzlich dumpfer (Tiefpass in spiele). Gilt auch für die gebauten Zauber-Töne (zauberbild.ton).
export const abstandsPegel = d => Math.max(0.15, Math.pow(1 + Math.max(0, d - 6) / 14, -0.85));

// ---------- Mischung ab 23.12. (die Dateien selbst bleiben, wie sie gewählt wurden) ----------
// 1. Richtung: alle Dateien sind mono und kamen bisher genau aus der Mitte. Jetzt sitzt ein Ton dort, wo er entsteht: links/rechts je nach
//    Blickrichtung, hinter der Kamera etwas dumpfer. Eigene Hiebe und Schüsse bleiben in der Mitte (nah am Helden kaum Versatz).
// 2. Staffel: ein Rundschlag auf sechs Gegner startete sechsmal denselben Ton im selben Augenblick, der Begrenzer drückte dann alles zusammen.
//    Jetzt kurz nacheinander und jeder leiser als der vorige, höchstens vier.
// 3. Platz für das Große: Ulti und Explosionen drücken die übrigen Töne für einen Moment um 5 dB, statt mit ihnen am Begrenzer zu kleben.
// 4. Ferne: mehr Nachklang im Verhältnis zum trockenen Ton.
const GROSS = new Set(('ulti_entladung schattentanz feuer_ulti blitz_ulti gift_ulti wasser_ulti erde_ulti blut_ulti railgun blitz_explosion gift_explosion ' +
  'wasser_explosion erde_explosion blut_explosion feuerball_einschlag sprungschlag klingenwelle_aufprall wuchtschlag erdstoss glocke').split(' '));
const STAFFEL = [1, 0.62, 0.42, 0.3], STAFFEL_T = 0.07;
const staffel = new Map();   // name → { t, n }
let NEBEN = null;            // Regler für alles außer GROSS (je Audio-Kontext)
const neben = a => { if (NEBEN?.context !== a.ac) { NEBEN = a.ac.createGain(); NEBEN.connect(a.haupt); } return NEBEN; };
const _zu = new Vector3(), _re = new Vector3(), _vor = new Vector3();
// Lage zur Kamera: { d (m), pan (−1 … 1), hinten (0 … 1) }
function lage(p) {
  const k = ohr.kamera; if (!p || !k) return { d: 0, pan: 0, hinten: 0 };
  _zu.copy(p).sub(k.position); const d = _zu.length(); if (d < 0.5) return { d, pan: 0, hinten: 0 };
  _zu.multiplyScalar(1 / d); _re.setFromMatrixColumn(k.matrixWorld, 0); _vor.setFromMatrixColumn(k.matrixWorld, 2).negate();
  const weit = Math.max(0, Math.min(1, (d - 2) / 5));
  return { d, pan: _zu.dot(_re) * 0.75 * weit, hinten: Math.max(0, -_zu.dot(_vor)) * weit };
}

// Eine Datei holen und entpacken, null wenn es nicht geht
async function holen(ac, datei) {
  const ogg = !!document.createElement('audio').canPlayType?.('audio/ogg; codecs="vorbis"');
  try {
    const r = await fetch(PFAD + datei + (ogg ? '.ogg' : '.mp3'));
    if (!r.ok) return null;
    const buf = await ac.decodeAudioData(await r.arrayBuffer()); huelleMessen(buf); return buf;
  } catch (e) { return null; }
}
async function einen(ac, name) {
  const [stamm, n] = LISTE[name], l = (await Promise.all(Array.from({ length: n }, (_, i) => holen(ac, `${stamm}_${i + 1}`)))).filter(Boolean);
  if (l.length) PUFFER.set(name, l);
}
// Nur diese Töne, wo das Spiel noch nicht geladen ist (Spieltisch der Heldenerschaffung)
export async function vorab(namen) { const a = ausgang(); if (a) await Promise.all(namen.filter(n => LISTE[n] && !PUFFER.has(n)).map(n => einen(a.ac, n))); }

export function laden() {
  if (laedt) return laedt;
  const a = ausgang(); if (!a) return (laedt = Promise.resolve());
  for (const st of new Set(Object.keys(UNTERTON).filter(utStaerke).map(n => UNTERTON[n]))) utPuffer(a.ac, st);   // gleich bauen, nicht erst beim ersten Treffer
  laedt = Promise.all(Object.keys(LISTE).filter(name => !PUFFER.has(name) && (FEUER_TON.an || !/^(lagerfeuer|scheit)$/.test(name))).map(name => einen(a.ac, name)));
  return laedt;
}

// Spielt eine zufällige Variante. o: pegel (× Startwert), tief (Halbtöne tiefer), tempo (Zeitlupe: tiefer und länger),
// nach (s Verzögerung), p (Ort für den Abstand zur Kamera), abstand (s, frühestens wieder). Rückgabe false = kein Ton aus Datei (Rückfall nutzen).
// ab: Sekunden am Anfang der Datei überspringen (z. B. Anlauf vor dem Knall, wenn der Knall sofort kommen soll)
export function spiele(name, { pegel = 1, tief = 0, tempo = 1, nach = 0, p = null, abstand = 0, ab = 0 } = {}) {
  const l = PUFFER.get(name); if (!l) return false;
  const a = ausgang(); if (!a) return false;
  globalThis.__tonLog?.push(name);   // Prüfhilfe: automatische Tests sammeln, welche Dateien spielen
  if (abstand > 0) { const z = zuletzt.get(name) ?? -1e9; if (a.ac.currentTime - z < abstand) return true; zuletzt.set(name, a.ac.currentTime); }
  if (!a.hoerbar) return true;   // stumm geschaltet oder noch nicht freigegeben: nichts nachholen
  let g = LISTE[name][2] * pegel;
  const { d, pan, hinten } = lage(p);
  if (d) g *= abstandsPegel(d) * (1 - 0.15 * hinten);
  if (g < 0.01) return true;
  const jetzt = a.ac.currentTime + Math.max(0, nach);
  let start = jetzt;
  { const s = staffel.get(name), n = s && Math.abs(jetzt - s.t) < STAFFEL_T ? s.n + 1 : 0;
    if (n >= STAFFEL.length) return true;
    staffel.set(name, { t: n ? s.t : jetzt, n }); g *= STAFFEL[n]; start += n * 0.016; }
  let i = Math.floor(Math.random() * l.length);
  if (l.length > 1 && i === letzte.get(name)) i = (i + 1) % l.length;
  letzte.set(name, i);
  try {
    const q = a.ac.createBufferSource(); q.buffer = l[i];
    q.playbackRate.value = (0.95 + Math.random() * 0.1) * Math.pow(2, -tief / 12) * tempo;
    let aus = q; const v = a.ac.createGain();
    const hoch = Math.min(d > 15 ? Math.max(900, 14000 / (1 + (d - 15) / 12)) : 20000, hinten > 0.2 ? 11000 - 5000 * hinten : 20000);
    if (hoch < 20000) { const tp = a.ac.createBiquadFilter(); tp.type = 'lowpass'; tp.frequency.value = hoch; aus.connect(tp); aus = tp; }
    // Der Panner dämpft einen Mono-Ton in der Mitte um 3 dB: hier ausgeglichen, damit die abgestimmten Pegel gelten
    if (Math.abs(pan) > 0.03) { const x = a.ac.createStereoPanner(); x.pan.value = pan; aus.connect(x); aus = x; g *= Math.SQRT2; }
    v.gain.value = g; aus.connect(v);
    const gross = GROSS.has(name); v.connect(gross ? a.haupt : neben(a));
    if (a.hallEin && d > 10) { const h = a.ac.createGain(); h.gain.value = 1.6 * Math.min(1, (d - 10) / 40); v.connect(h).connect(a.hallEin); }
    if (gross && g > 0.35) { const n = neben(a).gain; n.cancelScheduledValues(start); n.setTargetAtTime(0.56, start, 0.012); n.setTargetAtTime(1, start + 0.26, 0.2); }
    q.start(start, Math.max(0, ab));
    if (UNTERTON[name] && utStaerke(name)) unterton(a.ac, [UNTERTON[name], utStaerke(name)], l[i], v, start, Math.max(0, ab), q.playbackRate.value);
  } catch (e) { /* ohne Ton weiter */ }
  return true;
}
export const hat = name => PUFFER.has(name);

// Dauerton an einem Ort (Lagerfeuer): läuft in Schleife, folgt Abstand und Blickrichtung, nur einer je Name.
// st: 0 … 1 (0 blendet aus und beendet ihn). Je Bild aufrufen; bleibt der Aufruf aus (Pause, Inselwechsel), blendet er von selbst aus
const SCHLEIFEN = new Map();
export function schleife(name, p, st = 1) {
  let q = SCHLEIFEN.get(name); const a = ausgang(), l = PUFFER.get(name);
  if (!q) {
    if (st <= 0.004 || !l || !a?.hoerbar) return;
    try {
      q = { s: a.ac.createBufferSource(), v: a.ac.createGain(), x: a.ac.createStereoPanner(), stumm: 0, uhr: -1 }; q.s.buffer = l[Math.floor(Math.random() * l.length)]; q.s.loop = true; q.v.gain.value = 0;
      q.s.connect(q.x).connect(q.v).connect(neben(a)); q.s.start(0, Math.random() * q.s.buffer.duration); SCHLEIFEN.set(name, q);
    } catch (e) { return; }
  }
  const t = a.ac.currentTime; if (t - q.uhr < 0.1) return; q.uhr = t;
  const { pan } = lage(p), g = q.v.gain;
  g.cancelScheduledValues(t); g.setTargetAtTime(LISTE[name][2] * Math.SQRT2 * st, t, 0.15); g.setTargetAtTime(0, t + 0.6, 0.2); q.x.pan.setTargetAtTime(pan, t, 0.1);
  if (st > 0.004) q.stumm = 0; else if (!q.stumm) q.stumm = t; else if (t - q.stumm > 1) { try { q.s.stop(); q.v.disconnect(); } catch (e) { /* schon aus */ } SCHLEIFEN.delete(name); }
}

// Hüllkurve einer Datei (Betrag, gleitend über 10 ms, je 5 ms ein Wert) und ihre Spitze, für den Einsatz des Untertons
function huelleMessen(buf) {
  const sr = buf.sampleRate, n = buf.length, k = buf.numberOfChannels, w = Math.max(1, Math.round(0.01 * sr)), schritt = Math.round(0.005 * sr);
  const P = new Float64Array(n + 1), ka = Array.from({ length: k }, (_, c) => buf.getChannelData(c)); let spitze = 0;
  for (let i = 0; i < n; i++) {
    let x = 0; for (let c = 0; c < k; c++) x += ka[c][i]; x = Math.abs(x / k);
    if (x > spitze) spitze = x; P[i + 1] = P[i] + x;
  }
  const h = new Float32Array(Math.ceil(n / schritt));
  for (let j = 0; j < h.length; j++) { const i = j * schritt, von = Math.max(0, i - (w >> 1)), bis = Math.min(n, von + w); h[j] = (P[bis] - P[von]) / w; }
  HUELLE.set(buf, { spitze, h });
}
// Unterton-Puffer je Stufe (Formel wie sound/werkzeug/unterton.py), auf Spitze 1 gebracht
function utPuffer(ac, stufe) {
  let b = UT_PUFFER.get(stufe); if (b && b.sampleRate === ac.sampleRate) return b;
  const [f0, f1, tg, dauer, okt, rump] = UT_STUFE[stufe], sr = ac.sampleRate, n = Math.round(dauer * sr), att = Math.round(0.008 * sr);
  const y = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / tg)) / sr;
    let e = Math.exp(-t / (dauer / 3.2)) * Math.min(1, Math.max(0, (dauer - t) / 0.12));
    if (i < att) e *= 0.5 - 0.5 * Math.cos(Math.PI * i / (att - 1));
    y[i] = (Math.sin(ph) + okt * Math.sin(2 * ph)) * e;
  }
  if (rump) {
    // tiefes Rumpeln: Rauschen (fester Startwert), Bandpass 22–70 Hz (je 4. Ordnung), eigene Hüllkurve
    let s = 1; const zufall = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const r = new Float32Array(n);
    for (let i = 0; i < n; i++) r[i] = Math.sqrt(-2 * Math.log(1 - zufall())) * Math.cos(2 * Math.PI * zufall());
    for (const q of [0.5412, 1.3066]) { biquad(r, 'hp', 22, q, sr); biquad(r, 'lp', 70, q, sr); }
    let m = 1e-9; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(r[i]));
    const an = Math.round(0.03 * sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr; let e = Math.exp(-t / (dauer / 2.5)) * Math.min(1, Math.max(0, (dauer - t) / 0.2)); if (i < an) e *= i / an;
      y[i] += rump * r[i] / m * e;
    }
  }
  let m = 1e-9; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(y[i]));
  for (let i = 0; i < n; i++) y[i] /= m;
  b = ac.createBuffer(1, n, sr); b.getChannelData(0).set(y); UT_PUFFER.set(stufe, b);
  return b;
}
function biquad(x, art, f, q, sr) {
  const w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  const b0 = (art === 'hp' ? (1 + c) / 2 : (1 - c) / 2) / a0, b1 = (art === 'hp' ? -(1 + c) : 1 - c) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; x[i] = o; }
}
// Unterton zu einer gespielten Datei: läuft über denselben Regler wie die Datei (gleicher Pegel, gleicher Abstand)
function unterton(ac, [stufe, k], buf, ziel, t0, ab, rate) {
  const m = HUELLE.get(buf); if (!m || !m.spitze) return;
  try {
    // lauteste Stelle ab dem hörbaren Teil, höchstens 0,25 s nach dem Anstieg (lange Töne: Schlag am Anfang)
    const h = m.h, von = Math.min(h.length - 1, Math.round(ab / 0.005));
    let p = von; for (let j = von; j < h.length; j++) if (h[j] > h[p]) p = j;
    let an = von; while (an < p && h[an] <= 0.5 * h[p]) an++;
    const tSpitze = Math.min(p, an + 50) * 0.005;
    const s = ac.createBufferSource(); s.buffer = utPuffer(ac, stufe);
    const g = ac.createGain(); g.gain.value = k * m.spitze;
    s.connect(g); g.connect(ziel);
    s.start(t0 + Math.max(0, (tSpitze - ab) / rate - 0.012));
  } catch (e) { /* ohne Unterton weiter */ }
}

// Bass-Unterbau, selbst erzeugt: Druck unter Schwung und Treffer. Tiefer Sinus mit Tonhöhenfall plus leichte Sättigung,
// damit der Druck auch auf kleinen Lautsprechern als Wucht ankommt (Obertöne von 100–300 Hz).
// art 'schlag': schneller Fall 140→48 Hz (Treffer, Aufschlag); 'schwung': weiches An- und Abschwellen 95→52 Hz mit tiefem Rauschen.
// st: Stärke (0,5 leicht … 1,6 aufgeladen), nach: s Verzögerung.
let SATT = null, RAUSCH = null;
export function bass(art = 'schlag', { st = 1, nach = 0 } = {}) {
  const a = ausgang(); if (!a || !a.hoerbar || st <= 0) return;
  const ac = a.ac, t = ac.currentTime + Math.max(0, nach), schlag = art === 'schlag';
  try {
    if (!SATT) { SATT = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; SATT[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } }
    const sat = ac.createWaveShaper(); sat.curve = SATT;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = schlag ? 420 : 260; lp.Q.value = 0.7;
    // BASS_G: Abstand zu den Datei-Tönen wie in der alten Kette (gemessen 10.12.: Schlag −1,2 dB, Schwung +6,6 dB)
    const k = schlag ? 0.87 : 2.14;
    const g = ac.createGain(), dauer = (schlag ? 0.26 : 0.34) * (0.85 + 0.25 * Math.min(st, 1.6)), spitze = k * Math.min(0.95, (schlag ? 0.62 : 0.38) * st);
    g.gain.setValueAtTime(0.0001, t);
    if (schlag) { g.gain.linearRampToValueAtTime(spitze, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer); }
    else { g.gain.linearRampToValueAtTime(spitze, t + dauer * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer); }
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(schlag ? 140 : 95, t); o.frequency.exponentialRampToValueAtTime(schlag ? 48 : 52, t + dauer * (schlag ? 0.55 : 0.9));
    o.connect(sat); sat.connect(lp); lp.connect(g); g.connect(a.haupt);
    o.start(t); o.stop(t + dauer + 0.05);
    // Schwung: tiefes Rauschen (Luft, die verdrängt wird)
    if (!schlag) {
      if (!RAUSCH) { RAUSCH = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = RAUSCH.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const r = ac.createBufferSource(); r.buffer = RAUSCH;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(140, t + dauer);
      const gr = ac.createGain(); gr.gain.setValueAtTime(0.0001, t); gr.gain.linearRampToValueAtTime(k * 0.32 * st, t + dauer * 0.4); gr.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      r.connect(f); f.connect(gr); gr.connect(a.haupt); r.start(t); r.stop(t + dauer + 0.05);
    }
  } catch (e) { /* ohne Bass weiter */ }
}
