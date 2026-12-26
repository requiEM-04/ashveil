// Texte der Heimsuchung (feldzug/heim.js). Alles Entwürfe: Namen und Sätze sind erfunden und lassen sich hier austauschen.
export const HEIMTEXTE = {
  titel: 'Heimsuchung', orte: { elbfurt: 'an der Elbfurt', wadi: 'im Wadi Zahir', fjord: 'im Kaltfjord' },
  frei: ['Der Blutmond geht auf', 'Alte Orte rufen: Tagebuch (J), Reisen', 'Alte Orte rufen: Pause, Tagebuch, Reisen'],
  ankunft: [null, 'Hier war ich schon. Der Mond war damals weiß.', 'Sie glühen von innen. Wenn sie fallen, muss ich weg sein.', 'Es ist zu still. Etwas geht in meiner Spur.'],
  nachher: [null, 'Der Mond wird blass. Hier ist Ruhe.', 'Nur noch Asche. Und in der Asche glänzt etwas.', 'Er liegt still. Es wird Morgen.'],
  verfolger: ['Der Verfolger', 'Er hat deine Spur'],
  gebrochen: 'Heimsuchung gebrochen', schon: 'Hier ist schon Ruhe',
  splitter: ['Aschesplitter', 'Aschesplitter'],
  edel: ['Aschesplitter', 'Damit veredelst du Ausrüstung: Taste I', 'Damit veredelst du Ausrüstung: oben links'],
  zu: 'Erst muss die Heimsuchung gebrochen sein',
  weiter: 'Weiter: Tagebuch (J), Reisen', weiterHandy: 'Weiter: Pause, Tagebuch',
  herr: 'Ihr Herr steht noch', nochEr: 'Nur noch der Verfolger', gruppen: n => n === 1 ? 'Noch eine Gruppe' : `Noch ${n} Gruppen`,
};
