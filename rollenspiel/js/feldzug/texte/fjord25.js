// Der Kaltfjord, Insel 25: die Felsgänge. Fast niemand redet hier. Eine Wand voller Ringe, eine Halle voller Vorgänger, einer davon atmet noch.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: Veyra, die Schlacht von 1548 und die beiden Gerüchte danach (entkommen, neuer Anführer).
// Der Letzte ist erfunden und hat keinen Namen. Dass beide Gerüchte stimmen, ist ebenfalls erfunden (Levelplan, Tabelle „Herkunft“).
export const pakt = L => L.eins('ilka_pakt', 'w24_gesagt'), ringFertig = L => L.eins('w25_ring_gebrochen', 'w25_ring_gelassen', 'w25_haken');

// ---------- Die Ringwand: Wer den Satz gesagt hat, findet hier seinen eigenen Ring ----------
export const ringwand = {
  name: 'Du', allein: true, anfang: [[pakt, 'eigen'], 'haken'],
  knoten: {
    eigen: {
      tu: { stufe: { gaenge: 'spur' } },
      z: [['', 'Hunderte Ringe, und keiner trägt einen Namen. Ich muss trotzdem nicht lange suchen.', 'du'], ['', L => L.merke('w24_gesagt') ? 'Der hier ist noch warm. Er ist genau so weit wie mein Handgelenk.' : 'Der hier hat schon Rost angesetzt. Der Friedhof ist eine Weile her. Er ist genau so weit wie mein Handgelenk.', 'du']],
      a: [
        { t: 'Aufbrechen.', zu: 'bruch', dann: 'w25_ring_brechen' },
        { t: 'Hängen lassen.', zu: 'laesst' },
      ],
    },
    bruch: { tu: { merke: 'w25_ring_gebrochen', geben: { xp: 160 }, verderbnis: -1, chronik: 'In den Felsgängen hing ein Ring für dich. Du hast ihn aufgebrochen.' }, z: [['', 'Er sitzt fester in mir als im Fels.', 'du'], ['', 'Das wird wehtun. Wenigstens weiß ich dann, wo.', 'du']] },
    laesst: { tu: { merke: 'w25_ring_gelassen', geben: { xp: 160 }, chronik: 'In den Felsgängen hing ein Ring für dich. Du hast ihn hängen lassen.' }, z: [['', 'Ich lasse ihn hängen.', 'du'], ['', 'Vielleicht braucht es am Ende einen, der schon in der Kette steht.', 'du']] },
    haken: { tu: { merke: 'w25_haken', geben: { xp: 80 }, stufe: { gaenge: 'spur' } }, z: [['', 'Hunderte Ringe, und keiner trägt einen Namen.', 'du'], ['', 'Ein Haken ist leer. Frisch geschmiedet, und genau auf meiner Höhe.', 'du'], ['', 'Man hat mit mir gerechnet.', 'du']] },
  },
};

// ---------- Die Kerbtafel der Vorgänger ----------
export const tafel = {
  name: 'Du', allein: true, anfang: ['erst'],
  knoten: { erst: { tu: { merke: 'w25_tafel', geben: { xp: 80 }, stufe: { gaenge: 'spur' }, chronik: 'Jeden Winter hat ein anderer für Veyra gesprochen. Sie war nie fort.' }, z: [['', 'Eine Reihe Kerben für jeden Winter, und jede Reihe von einer anderen Hand.', 'du'], ['', 'An der Küste erzählt man zweierlei. Veyra sei entkommen. Und der Fjord habe längst einen neuen Anführer.', 'du'], ['', 'Beides stimmt. Sie war nie fort. Sie hat sich nur jeden Winter einen anderen geliehen.', 'du']] } },
};

// ---------- Der Letzte auf der Bank ----------
export const letzter = {
  name: 'Der Letzte', rolle: 'Er sprach im vorigen Winter für sie', anfang: [[L => L.gesagt('letzter.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { merke: 'w25_letzter', stufe: { gaenge: 'spur' } }, z: [['', 'Seid Ihr schon der Nächste?'], ['', 'Sein Atem steht in der Luft. Bei keinem anderen hier tut er das.', 'du'], ['', L => L.merke('w24_gesagt') ? 'Nein. Ihr habt den Satz gesagt, das hört man. Aber Ihr steht noch von allein.' : 'Nein. Der Nächste fragt nicht. Der setzt sich.']], zu: 'nabe' },
    wieder: { z: [['', 'Ihr seid noch da. Das hat lange keiner geschafft.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wer seid Ihr?', zu: 'wer', einmal: true, marke: 'wer', wenn: L => !L.merke('w25_gefragt') },
        { t: 'Was ist mit den anderen auf den Bänken?', zu: 'andere', einmal: true, wenn: L => L.gesagt('letzter.wer') && !(L.merke('w25_gefragt') && L.merke('w25_tafel')) },
        { t: 'Wie kommt man von ihr los?', probe: ['wille', 10], dazu: [['Du hast die Kerben gelesen', 1, L => L.merke('w25_tafel')], ['Dein eigener Ring ist gebrochen', 1, L => L.merke('w25_ring_gebrochen')], ['Mikkel hat losgelassen', 1, L => L.merke('w24_mikkel_frei')], ['Du hast am Hof widersprochen', 1, L => L.merke('w24_widersprochen')]], marke: 'los', gut: 'los', schlecht: 'stumm' },
        { t: 'Ich nehme Euch den Umhang ab.', zu: 'umhang' },
        { t: 'Ich komme wieder.', zu: null },
      ],
    },
    wer: { z: [['', 'Im vorigen Winter war ich die Stimme. Davor habe ich Netze geflickt.'], ['', 'Sie leiht sich nur den Mund. Den Rest lässt sie frieren.']], zu: 'nabe' },
    andere: { z: [['', 'Jeder einen Winter. Im Frühjahr setzt man sich zu den anderen.'], ['', 'Unten sagen sie, es gibt einen neuen Anführer. Neu waren immer nur wir.']], zu: 'nabe' },
    los: { tu: { merke: 'w25_gefragt', geben: { xp: 180 }, chronik: 'Der Letzte in der Halle der Vorgänger hat dir gesagt, wie man die Kette loswird: Man muss die Hand aufmachen.' }, z: [['', 'Freiheit, haben sie gesagt. Dann war es nur leer.'], ['', 'Keiner kann sie Euch nehmen, die Kette. Auch kein Schwert.'], ['', 'Ihr müsst die Hand aufmachen. Mehr ist es nicht. Ich habe es einen ganzen Winter lang nicht getan.']], zu: 'nabe' },
    stumm: { tu: {}, z: [['', 'Er bewegt die Lippen. Es kommt nur Atem.', 'du'], ['', 'Fragt nicht mich. Ich hatte die Hand zu.']], zu: 'nabe' },
    umhang: { z: [['', 'Er ist am Kragen festgefroren. Darunter trägt er ein Hemd für den Sommer.', 'du'], ['', 'Wenn Ihr ihn nehmt, wird mir kalt. Darauf warte ich seit dem Frühjahr.']], a: [{ t: 'Ihm den Umhang abnehmen.', zu: 'erloest', dann: 'w25_umhang' }, { t: 'Noch nicht.', zu: 'nabe' }] },
    erloest: { tu: { merke: 'w25_erloest', geben: { xp: 220 }, chronik: 'Du hast dem Letzten in der Halle der Vorgänger den Umhang abgenommen. Er ist als er selbst gestorben.' }, z: [['', 'Ach. So war das.'], ['', 'Er atmet noch zweimal. Beim zweiten Mal klingt es beinahe wie ein Lachen.', 'du']] },
  },
};

// ---------- Das alte Zeichen unter dem Eis ----------
export const zeichen = {
  name: 'Du', allein: true, anfang: [[L => L.eins('w15_abdruck', 'nicht_zufaellig'), 'kennt'], 'fremd'],
  knoten: {
    kennt: { tu: { merke: ['w25_abdruck', 'w25_zeichen'], geben: { xp: 200 }, chronik: 'Unter dem Eis der Felsgänge liegt dasselbe Zeichen wie im Süden: vier Kreise in einem Quadrat. Es ist älter als der Hof.' }, z: [['', 'Tief unter dem Eis: vier Kreise in einem Quadrat, so groß wie ein Haus.', 'du'], ['', L => L.merke('w15_abdruck') ? 'Dasselbe Zeichen wie in der roten Maske. Sogar der Kreis rechts oben sitzt schief.' : 'Der Magister hat gesagt, das Tor im Kloster stand nicht zufällig dort. Dieses hier also auch nicht.', 'du'], ['', 'Jemand hat diese Orte markiert, lange bevor hier ein Hof stand. Wer, das steht nicht dabei.', 'du']] },
    fremd: { tu: { merke: 'w25_zeichen', geben: { xp: 100 }, chronik: 'Unter dem Eis der Felsgänge liegt ein Zeichen: vier Kreise in einem Quadrat. Es ist älter als der Hof.' }, z: [['', 'Tief unter dem Eis: vier Kreise in einem Quadrat, so groß wie ein Haus.', 'du'], ['', 'Das hat keiner vom Hof gemacht. Das Eis darüber ist älter als jeder Hof.', 'du'], ['', 'Der Kreis rechts oben sitzt schief. So etwas merkt man sich.', 'du']] },
  },
};

export const GEDANKEN25 = {
  ankunft: 'Warme Luft, mitten aus dem Berg. Als würde er atmen.',
  spalt: 'Dort drin brennt nichts. Gut, dass das Irrlicht nicht friert.',
  schuhe: 'Schuhe, ordentlich in einer Reihe. Zwei Paar davon sind sehr klein.',
  ringe: 'Ringe bis unter die Decke. Für jeden einen, und kein einziger Name.',
  zirkel: 'Roben des Zirkels. Die zählen hier die Ringe.',
  mulde: 'In der Platte ist eine Mulde. Klein, rund, mit einer Kerbe. Da fehlt etwas.',
  kammer: 'Er passt. Jemand hat ihn einem Raben anvertraut und keinem Menschen.',
  vorbei: 'Das waren Menschen. Acht, einer an den anderen geschmiedet.',
  getroffen: 'Hände. Das waren alles Hände.',
  schacht: 'Ein gefrorener Wasserfall. Jemand hat Stufen hineingeschlagen.',
  wand: 'Er läuft an den Wänden. Natürlich läuft er an den Wänden.',
  halle: 'Alle im selben Umhang. Und jeder sitzt da, als wäre er nur kurz eingenickt.',
  atem: 'Einer von ihnen atmet.',
  rund: 'Ein Gang im Kreis. Wer hier kriecht, kommt nie an.',
  still: 'Acht Menschen. Sie liegen da, als dürften sie endlich.',
  leuchtet: 'Unter dem Eis wird es hell. Da unten liegt etwas.',
  fenster: 'Von hier oben sieht man das Ende des Fjords. Und was darin steht.',
  feuer: L => ['w21_sperre', 'w22_feuer', 'w23_feuer', 'w24_feuer'].every(m => L.merke(m)) ? 'Fünf Feuer. Von der Sperre bis hierher. Unten im Tor bewegen sich die Sterne falsch.' : 'Das sieht man vom ganzen Fjord aus. Unten im Tor bewegen sich die Sterne falsch.',
};
// Wer sich mit Dämonen eingelassen hat oder seinen Ring hängen ließ, hört sie auch hier
export const STIMME25 = L => L.merke('w25_ring_gelassen') ? 'Du hast ihn hängen lassen. Ich passe gut auf ihn auf.' : L.merke('w25_ring_gebrochen') ? 'Das war nur Eisen. Ich habe nie Eisen gebraucht.' : 'Du redest mit denen, die ich hatte. Rede doch mit mir.';
