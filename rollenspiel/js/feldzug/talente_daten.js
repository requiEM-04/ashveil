// Talente (reine Daten). Je Taste ein Paar: links der eine Weg der Klasse, rechts der andere, Mischen ist erlaubt. Bezahlt wird mit
// Talentpunkten (weg_daten.js: ab Stufe 5 einer je Stufe), in welcher Reihenfolge entscheidet der Held.
// aendert: { fähigkeit: { Feld: Wert oder x => … } } ändert Zahlen aus klassen.js FAEHIG, immer vom Grundwert aus (Faehigkeiten.def). Alles
// andere fragt der Kampf mit gaben.hat('id') ab (klassen.js, waffen.js). Ohne Talent bleibt jeder Wert genau der Grundwert.
// Texte nennen nur Unterschiede, damit sie stimmen, wenn sich die Grundwerte ändern. Namen und Zahlen sind Vorschläge.
export const PLAETZE = ['q', 'e', 'links', 'halten', 'r', 'f'];   // Reihenfolge der Zeilen unten, so stehen sie auch im Speicher
export const WEGE = {
  krieger: ['Bollwerk', 'Sturmbrecher'],
  schurke: ['Klingenläufer', 'Meuchler'],
  schuetze: ['Scharfschütze', 'Jäger'],
  magier: ['Formelmeister', 'Bannkundiger'],
};
const t = (id, titel, text, aendert = null) => ({ id, titel, text, aendert });
const plus = n => x => x + n, mal = n => x => x * n;
export const TALENTE = {
  krieger: [
    [t('kr_deckung', 'Deckung im Sturm', 'Sturmschritt: jeder Getroffene gibt dir 10 Schild zurück', { sturmschritt: { schildJe: 10 } }),
      t('kr_anlauf', 'Langer Anlauf', 'Sturmschritt 3 m weiter und härter', { sturmschritt: { weite: plus(3), dauer: mal(1.33), schaden: mal(1.6) } })],
    [t('kr_parade', 'Lange Parade', 'Parade hält länger, und gelingt sie, gibt sie 20 Schild', { konter: { fenster: plus(0.4), schildPlus: 20 } }),
      t('kr_rundhieb', 'Rundhieb', 'Der Gegenhieb trifft alle rings um dich', { konter: { rund: 3.2 } })],
    [t('kr_atem', 'Durchatmen', 'Der dritte Hieb heilt 4 Leben je Getroffenem'),
      t('kr_wucht', 'Schwerer Dritter', 'Der dritte Hieb schlägt ein Drittel härter und weiter')],
    [t('kr_standfest', 'Standfest', 'Beim Aufladen nur halber Schaden'),
      t('kr_schwung', 'Weiter Schwung', 'Rundschlag lädt ein Drittel schneller, 1 m weiter')],
    [t('kr_beben', 'Beben', 'Aufschlag 1 m weiter, betäubt doppelt so lang', { sprungschlag: { r: plus(1), betaeubung: mal(2) } }),
      t('kr_sprung', 'Sprungkraft', 'Sprung 3 m weiter, ein Drittel schneller bereit', { sprungschlag: { weite: plus(3), abkling: mal(0.65) } })],
    [t('kr_fels', 'Wie ein Fels', 'Unbeugsam hält 3 s länger und heilt 20 mehr'),
      t('kr_zweite', 'Zweite Welle', 'Eine zweite Klingenwelle folgt mit halber Kraft')],
  ],
  schurke: [
    [t('sc_opfer', 'Von Opfer zu Opfer', 'Fällt binnen 4 s ein Gegner, ist Q sofort wieder bereit'),
      t('sc_kehle', 'Kehlschnitt', 'Der Stich lässt das Ziel 6 s bluten', { schattenschritt: { blutung: 4, blutDauer: 6 } })],
    [t('sc_vorbei', 'Im Vorbeigehen', 'Schnellt 4 m vor und schneidet alle auf dem Weg', { tieferSchnitt: { vor: 4 } }),
      t('sc_tief', 'Klaffende Wunde', 'Blutung 4 s länger und stärker', { tieferSchnitt: { blutung: plus(1), dauer: plus(4) } })],
    [t('sc_rausch', 'Klingenrausch', 'Trifft der dritte Hieb: 3 s lang schneller'),
      t('sc_ruecken', 'Rückenstich', 'Treffer in den Rücken: 30 % mehr Schaden')],
    [t('sc_gleiten', 'Langer Ausfall', 'Lädt fast doppelt so schnell, sticht 1,5 m weiter'),
      t('sc_aufschlitzen', 'Aufschlitzen', 'Voll geladen blutet jeder Getroffene 5 s')],
    [t('sc_rauch', 'Rauch atmen', 'Verbergen hält 1,5 s länger und heilt 15', { verbergen: { dauer: plus(1.5), heil: 15 } }),
      t('sc_dunkel', 'Aus dem Dunkel', 'Der erste Treffer betäubt zusätzlich 1,5 s')],
    [t('sc_tanz', 'Endloser Tanz', 'Jeder besiegte Gegner verlängert den Tanz um 2 s'),
      t('sc_blutbad', 'Blutbad', 'Im Schattentanz blutet jeder Getroffene')],
  ],
  schuetze: [
    [t('sz_auge', 'Adlerauge', 'Schuss 13 m weiter, ein Viertel schneller bereit', { gezielt: { weite: plus(13), abkling: mal(0.75) } }),
      t('sz_bein', 'Beinschuss', 'Getroffene laufen 4 s nur halb so schnell', { gezielt: { langsam: 4 } })],
    [t('sz_absprung', 'Absprung', 'Der Rückstoß wirft dich 5 m nach hinten', { streuladung: { zurueck: 5 } }),
      t('sz_blei', 'Grobes Blei', '40 % mehr Schaden, wirft nahe Gegner um', { streuladung: { schaden: mal(1.4), umNah: 3.5 } })],
    [t('sz_kopf', 'Kalter Kopf', 'Nach einem Kopftreffer doppelt so schnell nachladen'),
      t('sz_finger', 'Flinke Finger', 'Immer ein Fünftel schneller nachladen')],
    [t('sz_atem', 'Ruhiger Atem', 'Ladeschuss lädt ein Drittel schneller'),
      t('sz_lauf', 'Aus dem Lauf', 'Beim Aufladen fast volles Lauftempo')],
    [t('sz_mal', 'Zum Abschuss', 'Das Ziel nimmt 6 s lang ein Viertel mehr Schaden', { festnageln: { mal: 6 } }),
      t('sz_netz', 'Kettennetz', 'Hält auch alle bis 3,5 m um das Ziel kurz fest', { festnageln: { netz: 3.5 } })],
    [t('sz_zwei', 'Zweite Ladung', 'Ein zweiter Strahl folgt mit halber Kraft'),
      t('sz_fieber', 'Jagdfieber', 'Nach dem Strahl 8 s doppelt so schnell nachladen')],
  ],
  // unabhängig vom Element: Q, E und F heißen je Element anders
  magier: [
    [t('ma_kette', 'Kettenformel', 'Fällt binnen 3 s nach Q ein Gegner, ist es sofort bereit'),
      t('ma_doppel', 'Doppelte Formel', 'Q zweimal hintereinander, lädt danach länger')],
    [t('ma_vorrat', 'Vorrat', 'Nach E ist die nächste große Kugel sofort voll'),
      t('ma_huelle', 'Schutzformel', 'E legt 5 s eine Hülle um dich, sie fängt 25 Schaden')],
    [t('ma_nachhall', 'Nachhall', 'Treffer mit kleinen Zaubern verkürzen Q, E und R'),
      t('ma_seele', 'Seelenrest', 'Jeder besiegte Gegner heilt 8 Leben')],
    [t('ma_schnell', 'Schnelle Formel', 'Große Kugeln laden ein Drittel schneller'),
      t('ma_bann', 'Bannkugel', 'Volle Kugeln halten Getroffene 1 s fest')],
    [t('ma_atem', 'Langer Atem', 'R wirkt 1 s länger', { strahl: { dauer: plus(1), laenger: 1 } }),
      t('ma_laehmung', 'Lähmung', 'Von R Getroffene laufen 3 s halb so schnell', { strahl: { langsam: 3 } })],
    [t('ma_rest', 'Rest der Formel', 'Danach sind Q, E, R bereit, ein Viertel Ulti bleibt'),
      t('ma_unantastbar', 'Unantastbar', 'Danach 6 s nur halber Schaden, heilt 25')],
  ],
};

// Liegt auf der Taste eine getauschte Fähigkeit (weg_daten.js ZWEITE), gilt deren Paar. Der Punkt bleibt auf der Taste, links bleibt links
export const TAUSCH = {
  ansturm: [t('kr_an_schild', 'Schildwucht', 'Jeder Getroffene gibt dir 10 Schild zurück', { ansturm: { schildJe: 10 } }),
    t('kr_an_weit', 'Nicht zu halten', '3 m weiter und ein Drittel härter', { ansturm: { weite: plus(3), dauer: mal(1.3), schaden: mal(1.35) } })],
  raserei: [t('kr_ra_blut', 'Blutdurst', 'Jeder Treffer heilt doppelt so viel', { raserei: { heil: mal(2) } }),
    t('kr_ra_lang', 'Kein Ende', 'Hält 3 s länger', { raserei: { dauer: plus(3) } })],
  wirbel: [t('kr_wi_eisen', 'Eiserner Kreis', 'Beim Drehen nur halber Schaden', { wirbel: { schutz: 1 } }),
    t('kr_wi_sog', 'Sog der Klinge', 'Zieht Getroffene zu dir und dreht 1 s länger', { wirbel: { sog: 0.6, dauer: plus(1) } })],
  messerfaecher: [t('sc_me_flink', 'Volle Taschen', 'Ein Drittel schneller bereit', { messerfaecher: { abkling: mal(0.67) } }),
    t('sc_me_zacken', 'Gezackte Klingen', 'Wunden bluten doppelt so stark', { messerfaecher: { blutung: mal(2) } })],
  wundmal: [t('sc_weiter', 'Der Nächste', 'Fällt das Ziel mit dem Mal, ist das Messer sofort bereit'),
    t('sc_wu_lang', 'Tiefes Mal', 'Mal und Blutung halten 4 s länger', { wundmal: { dauer: plus(4) } })],
  schattenjagd: [t('sc_ja_mehr', 'Lange Jagd', 'Zwei Ziele mehr', { schattenjagd: { ziele: plus(2) } }),
    t('sc_ja_ende', 'Letzter Stich', 'Der letzte Stich trifft dreimal so hart', { schattenjagd: { letzter: 3 } })],
  splitterkugel: [t('sz_sp_gross', 'Schweres Kaliber', 'Zerspringt 1 m weiter und trifft härter', { splitterkugel: { r: plus(1), schaden: mal(1.2) } }),
    t('sz_sp_bein', 'Splitter im Bein', 'Getroffene laufen 4 s nur halb so schnell', { splitterkugel: { langsam: 4 } })],
  absprung: [t('sz_ab_ruhig', 'Aus der Drehung', 'Der nächste Schuss trifft doppelt so hart', { absprung: { mal: 2 } }),
    t('sz_ab_fessel', 'Krähenfüße', 'Wer dir nahe war, läuft 4 s nur halb so schnell', { absprung: { fessel: 4 } })],
  kugelhagel: [t('sz_ku_lang', 'Dauerregen', 'Regnet 1,5 s länger', { kugelhagel: { dauer: plus(1.5) } }),
    t('sz_ku_weit', 'Kein Entkommen', 'Trifft 1,5 m weiter', { kugelhagel: { r: plus(1.5) } })],
  bodenriss: [t('ma_bo_weit', 'Langer Riss', '5 m weiter, ein Viertel schneller bereit', { bodenriss: { weite: plus(5), abkling: mal(0.75) } }),
    t('ma_bo_starr', 'Starre', 'Getroffene bleiben 1 s länger liegen', { bodenriss: { starr: 1.4 } })],
  druckwelle: [t('ma_dr_heil', 'Atem holen', 'Heilt 15 Leben mehr', { druckwelle: { heil: plus(15) } }),
    t('ma_dr_fort', 'Fort mit euch', 'Stößt doppelt so weit und macht 3 s langsam', { druckwelle: { stoss: mal(2), langsam: 3 } })],
  einschlag: [t('ma_ei_schnell', 'Schneller Fall', 'Stürzt schneller herab, ein Viertel schneller bereit', { einschlag: { fall: mal(0.65), abkling: mal(0.75) } }),
    t('ma_ei_nach', 'Krater', 'Der Boden wirkt 4 s nach', { einschlag: { nach: 4 } })],
};

// Gewählt ist je Zeile 0 (links), 1 (rechts), 2 (beide, spät im Weg) oder null
export const istGewaehlt = w => w === 0 || w === 1 || w === 2;
export const kostet = w => (w === 2 ? 2 : istGewaehlt(w) ? 1 : 0);
// kit: { q: 'ansturm' } = getauschte Fähigkeiten
export const paar = (klasse, i, kit = {}) => TAUSCH[kit[PLAETZE[i]]] || TALENTE[klasse]?.[i] || null;
export const aktive = (klasse, gewaehlt = [], kit = {}) => PLAETZE.flatMap((_, i) => { const p = paar(klasse, i, kit), w = gewaehlt[i]; return !p || !istGewaehlt(w) ? [] : w === 2 ? p : [p[w]]; });
