// Talente des Stufenaufstiegs (reine Daten). Je Stufe 2 bis 7 eine Wahl 1 aus 2: links der eine Weg der Klasse, rechts der andere, Mischen
// ist erlaubt. Jede Zeile gehört zu einer Taste. Mit der Kurve aus zustand.js kommt etwa eine Wahl je Insel, die sechste vor dem
// Ende des ersten Akts.
// aendert: { fähigkeit: { Feld: Wert oder x => … } } ändert Zahlen aus klassen.js FAEHIG, immer vom Grundwert aus (Faehigkeiten.def). Alles
// andere fragt der Kampf mit gaben.hat('id') ab (klassen.js, waffen.js). Ohne Talent bleibt jeder Wert genau der Grundwert.
// Texte nennen nur Unterschiede, damit sie stimmen, wenn sich die Grundwerte ändern. Namen und Zahlen sind Vorschläge.
export const STUFEN = [2, 3, 4, 5, 6, 7];
export const TASTEN = ['Q', 'E', 'Links', 'Halten', 'R', 'F'];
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

// gewaehlt: Liste je Zeile 0, 1 oder null. Es zählt nur, was die Stufe schon freigibt
export const istGewaehlt = w => w === 0 || w === 1;
export const offene = (klasse, stufe, gewaehlt = []) => (TALENTE[klasse] ? STUFEN.filter((s, i) => stufe >= s && !istGewaehlt(gewaehlt[i])).length : 0);
export const aktive = (klasse, stufe, gewaehlt = []) => (TALENTE[klasse] || []).map((z, i) => (stufe >= STUFEN[i] && istGewaehlt(gewaehlt[i]) ? z[gewaehlt[i]] : null)).filter(Boolean);
