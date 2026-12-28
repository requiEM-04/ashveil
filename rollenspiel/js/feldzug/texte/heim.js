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
  // Der Ruf der Nacht (nacht.js): eine Insel je Nacht, sechs Vorzeichen in der Reihenfolge von ZEICHEN (heim_daten.js)
  ruf: { kopf: 'Heute Nacht ruft', weg: 'Tagebuch (J)', wegHandy: 'Pause, Tagebuch', lohn: n => n === 1 ? 'die erste Nacht' : `Nacht ${n}`, da: 'Gebrochen. Morgen Nacht ruft ein anderer Ort.' },
  zeichen: [null,
    { name: 'Volle Adern', regel: 'Deine Ulti lädt dreimal so schnell, die Gegner sind zäher', ankunft: 'Mein Blut kocht. Es will hinaus.', nachher: 'Jetzt wird es still in mir.' },
    { name: 'Glasnacht', regel: 'Du triffst fast doppelt so hart. Sie auch', ankunft: 'Alles klingt, als könnte es springen. Ich auch.', nachher: 'Kein Sprung. Noch nicht.' },
    { name: 'Ascheregen', regel: 'Glut fällt vom Himmel und trifft jeden. Lock sie hinein', ankunft: 'Der Himmel brennt herunter. Soll er sie treffen.', nachher: 'Es regnet nur noch Staub.' },
    { name: 'Blutdurst', regel: 'Heiltränke wirken nicht. Wer durch dich fällt, heilt dich', ankunft: 'Der Trank schmeckt nach Asche. Etwas anderes macht mich satt.', nachher: 'Genug. Es ist genug.' },
    { name: 'Rasende Nacht', regel: 'Sie sind schneller. Deine Fähigkeiten auch', ankunft: 'Der Wind hetzt sie. Dann hetzt er mich auch.', nachher: 'Der Wind legt sich. Endlich.' },
    { name: 'Frühe Jagd', regel: 'Der Verfolger ist schon da. Fällt er, ist deine Ulti voll', ankunft: 'Im Dunst geht jemand, genau in meinem Schritt.', nachher: 'Hinter mir ist niemand mehr.' },
  ],
  herr: 'Ihr Herr steht noch', nochEr: 'Nur noch der Verfolger', gruppen: n => n === 1 ? 'Noch eine Gruppe' : `Noch ${n} Gruppen`,
};
