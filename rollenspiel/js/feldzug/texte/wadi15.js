// Das Wadi Zahir, Insel 15: die Brücke von Safra. Drei Sturmhörner halten einen Sandsturm auf der Brücke fest, in seinem Auge liegt eine rote Maske.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: nahe der Brücke von Safra halten die Wächter der Stiftungen stand, das
// Bruchstück aus dem Hospiz bringt manche Besessene zum Stocken. Der Wächter ist der vom ersten Brunnen, er hat weiter absichtlich keinen Namen.
const fertig = L => L.merke('w15_bericht'), klar = L => L.merke('w15_bruecke'), hoerner = L => L.merke('w15_bruecke_hoerner'), nach = (L, o) => o[Object.keys(o).find(k => L.merke(k))] ?? o.sonst;

export const waechter_bruecke = {
  name: 'Der Wächter', rolle: 'Wächter der Stiftung',
  anfang: [[fertig, 'fertig'], [hoerner, 'auge'], [L => L.gesagt('waechter_bruecke.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { stufe: { safra: 'gehoert' } },
      z: [['nicken', L => L.merke('kennt_waechter') ? 'Ihr wieder. Der Brunnen läuft noch, falls Ihr fragen wolltet.' : 'Ihr seid der mit den Siegeln. Man redet am Brunnen über Euch.'], ['zeigen', 'Weiter geht es nicht. Achtzehn meiner Leute stehen drüben hinter dem Osttor.'], ['senken', 'Seit drei Tagen höre ich nur noch den Wind.']], zu: 'nabe',
    },
    wieder: { z: [['weg', 'Der Wind hat keine Pause gemacht. Ich auch nicht.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Woher kommt dieser Sturm?', zu: 'sturm' },
        { t: 'Wie komme ich auf die Brücke?', zu: 'weg' },
        { t: 'Wie übersteht man eine Böe?', zu: 'boe' },
        { t: 'Ich gehe hinüber.', zu: 'ende' },
      ],
    },
    sturm: { z: [['zeigen', 'Drei Hörner haben sie auf die Brücke gestellt, so groß wie Ochsen.'], ['mahnen', 'Fährt der Wind hinein, heulen sie. Und dann kommt mehr Wind.'], ['senken', 'Einer von uns wollte eins umwerfen. Er liegt jetzt unten im Bett.']], zu: 'nabe' },
    weg: { z: [['nein', 'Durch dieses Tor nicht. Wir haben es selbst verrammelt, mit allem, was Räder hat.'], ['weg', 'Und außen vorbei? Das hat einer versucht. Der Wind warf ihn zurück.'], ['zeigen', 'Hinter Euch führt ein Hohlweg ins Flussbett. Am vorderen Pfeiler liegt Schutt.'], ['reden', 'Vom Schutt auf den Pfeiler, vom Pfeiler auf die Brücke. Der Pfeiler ist breit.']], zu: 'nabe' },
    boe: { z: [['mahnen', 'Erst tönt ein Horn. Dann zählt Ihr bis zwei.'], ['zeigen', 'Bei zwei steht Ihr hinter einer Windwand. Es gibt fünf davon, alle auf der Südseite.'], ['weg', 'Wer bei drei noch zählt, fliegt.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Dann mache ich das Tor frei, solange Ihr dort oben seid.'], ['ruhig', 'Eine Sache noch. In der Mitte der Brücke ist etwas Rotes. Es bewegt sich nicht.']] },
    auge: { z: [['ruhig', 'Hört Ihr das? Nichts. Zum ersten Mal seit drei Tagen.'], ['mahnen', 'Ich traue dem nicht.']] },
    fertig: { z: [['nicken', 'Achtzehn standen hinter dem Tor. Achtzehn sind herausgekommen.'], ['zeigen', L => L.merke('w15_ans_tor') ? 'Die Maske hängt am Osttor. Die Kinder werfen schon mit Steinen danach.' : 'Die Brücke ist offen. Wer zahlen will, darf nicht.'], ['reden', 'Hinter dem Osttor steigt die Straße an. Oben liegt die alte Quelle.']] },
  },
};

export const yahya_bruecke = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[fertig, 'fertig'], [hoerner, 'auge'], [L => L.gesagt('yahya_bruecke.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { merke: 'kennt_yahya', stufe: { safra: 'gehoert' } }, z: [['weg', 'Ich habe Sand in jedem Buch. Und in jedem Zahn.'], ['zeigen', 'Der Himmel ist seit gestern gelb. Nur über der Brücke, nirgends sonst.']], zu: 'nabe' },
    wieder: { z: [['reden', 'Immer noch gelb. Ich habe nachgesehen.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was wisst Ihr über die Brücke?', zu: 'bruecke', einmal: true },
        { t: 'Wer steht dort oben?', zu: 'wer' },
        { t: 'Hilft uns das Bruchstück hier?', zu: 'stueck', wenn: L => L.merke('w14_mitgenommen') || L.merke('w14_splitter') },
        { t: 'Passt auf Eure Bücher auf.', zu: 'ende' },
      ],
    },
    bruecke: { z: [['offen', 'Sechs Bögen. Sie ist älter als der Weg, der hinüberführt.'], ['ruhig', 'In der Regenzeit steht das Wasser bis zu den Wellenbrechern. Sagt man.'], ['weg', 'Ich habe hier noch nie Regen gesehen.']], zu: 'nabe' },
    wer: { z: [['reden', 'Maskierte. Und einer, dessen Gesicht noch keiner gesehen hat.'], ['senken', L => L.merke('w14_bericht') ? 'Nachts wartete er auf der Brücke. Die Vorsteherin hat ihn beschrieben. Sie flüsterte dabei.' : 'Er kommt nie zu den anderen. Sie kommen zu ihm.']], zu: 'nabe' },
    stueck: { z: [['haende', L => L.merke('w14_mitgenommen') ? 'Haltet es einmal Richtung Flussbett. Seht Ihr? Die dort unten werden langsamer.' : 'Ein Splitter ist wenig. Aber wer immer da oben steht, wird ihn bemerken.'], ['ruhig', 'Ich weiß nicht, warum. Ich schreibe nur auf, dass es so ist.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Ich sitze darauf. Das ist die beste Methode.']] },
    auge: { z: [['ruhig', 'Das nennt man das Auge. In den Büchern ist es danach nie vorbei.']] },
    fertig: { z: [['zeigen', 'Von dort oben kommt alles Wasser im Wadi. Das gute auch, früher.'], ['senken', L => L.merke('w15_abdruck') ? 'Vier Kreise in einem Quadrat. Ich zeichne sie, seit wir hier stehen.' : 'Ein Stück Holz hat ihnen Befehle gegeben. Wer hat dem Holz welche gegeben?']] },
  },
};

// Zwei aus dem Hospiz, nur wenn das Bruchstück bei den Kranken geblieben ist
export const geheilte = {
  name: 'Aus dem Hospiz', rolle: 'Zwei, die wieder gehen können',
  leute: { geheilt_a: { name: 'Ein Geheilter', rolle: 'Aus dem Hospiz von Safra' }, geheilt_b: { name: 'Eine Geheilte', rolle: 'Aus dem Hospiz von Safra' } },
  anfang: [[fertig, 'fertig'], [L => L.gesagt('geheilte.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { geben: { trank: 2 }, merke: 'w15_traenke' },
      z: [['anbieten', 'Wir sind zwei von achtunddreißig. Die anderen können noch nicht so weit laufen.', 'geheilt_a'], ['reden', 'Die Vorsteherin schickt Wasser. Und zwei Flaschen von dem, was furchtbar schmeckt.', 'geheilt_b'], ['nicken', 'Wir haben in der Nacht durchgeschlafen. Alle. Das wollten wir Euch sagen.', 'geheilt_a']],
    },
    wieder: { z: [['mahnen', 'Trinkt es in einem Zug. Nicht daran riechen.', 'geheilt_b']] },
    fertig: { z: [['offen', 'Dann können die anderen über die Brücke nach Hause.', 'geheilt_a'], ['nicken', 'Wir gehen zurück und sagen es ihnen.', 'geheilt_b']] },
  },
};

// ---------- Auf dem Platz der Brücke: Was wird aus der zerbrochenen Maske? ----------
const folge = (merke, chronik, geben, ruf = 1) => ({ merke: ['w15_bericht'].concat(merke), stufe: { safra: 'frei' }, ruf: { weisheit: ruf }, geben, chronik });
export const maske = {
  name: 'Auf der Brücke', rolle: 'Zwischen toten Fliegen',
  leute: { yahya_wadi: { name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit' }, waechter: { name: 'Der Wächter', rolle: 'Wächter der Stiftung' } },
  anfang: ['erst'],
  knoten: {
    erst: {
      z: [['senken', 'Meine Leute sagen, er ging hier jede Nacht auf und ab. Mit einem roten Gesicht.', 'waechter'], ['ruhig', 'Und wer war darunter?', 'yahya_wadi'], ['nein', 'Seht selbst. Niemand.', 'waechter'], ['haende', 'Holz, rot bemalt. Kein Riemen, kein Band. Sie wurde nie von jemandem getragen.', 'yahya_wadi'], ['senken', 'Umgekehrt vielleicht.', 'waechter'], ['zeigen', 'Ihr habt sie zerbrochen. Dann sagt Ihr auch, was damit geschieht.', 'waechter']], zu: 'nabe',
    },
    nabe: {
      a: [
        { t: 'Ich sehe mir die Innenseite an.', probe: ['wille', 9], marke: 'innen', gut: 'abdruck', schlecht: 'summt' },
        { t: 'Verbrennt sie. Hier und jetzt.', zu: 'feuer' },
        { t: 'Nagelt sie ans Tor. Jeder soll sehen, dass sie leer ist.', zu: 'tor' },
        { t: 'Ich trage sie zur Quelle zurück.', zu: 'tragen' },
      ],
    },
    abdruck: { tu: { merke: 'w15_abdruck', geben: { xp: 60 } }, z: [['zeigen', 'Da klebt Wachs. Und darin ein Abdruck, vier Kreise in einem Quadrat.', 'yahya_wadi'], ['ruhig', 'Vier Siegel an einer Sache. Das habe ich noch nirgends gelesen.', 'yahya_wadi']], zu: 'nabe' },
    summt: { z: [['nein', 'Legt sie hin. Legt sie sofort hin.', 'waechter'], ['ruhig', 'Sie hat gesummt. Ganz leise. Das haben wir alle gehört, ja?', 'yahya_wadi']], zu: 'nabe' },
    feuer: { tu: folge('w15_verbrannt', 'Die Brücke von Safra ist frei. Die rote Maske brannte noch am selben Abend.', { xp: 380, taler: 90 }), z: [['nicken', 'Gern. Holz haben wir ja genug vor dem Tor.', 'waechter'], ['senken', 'Ich hätte sie lieber gezeichnet. Aber ich verstehe es.', 'yahya_wadi']], zu: 'schluss' },
    tor: { tu: folge('w15_ans_tor', 'Die Brücke von Safra ist frei. Am Osttor hängt die rote Maske, und jeder sieht, dass sie leer ist.', { xp: 360, taler: 120 }, 2), z: [['offen', 'Mit den längsten Nägeln, die wir haben.', 'waechter'], ['reden', 'Dann fürchtet sich morgen keiner mehr davor. Das ist mehr wert als ein Buch.', 'yahya_wadi']], zu: 'schluss' },
    tragen: { tu: folge('w15_getragen', 'Die Brücke von Safra ist frei. Die rote Maske ging im Gepäck mit nach Osten, zur Quelle.', { xp: 400, taler: 80 }), z: [['mahnen', 'Dann bindet sie gut zu. Und setzt sie nie auf, auch nicht zum Spaß.', 'yahya_wadi'], ['weg', 'Wer macht denn so etwas zum Spaß?', 'waechter']], zu: 'schluss' },
    schluss: { z: [['zeigen', 'Das Osttor ist offen. Von dort sind es zwei Stunden bergauf bis zur alten Quelle.', 'waechter'], ['ruhig', 'Dort fing das Wasser an, faul zu werden. Dort hört es auf.', 'yahya_wadi']] },
  },
};

// Gedanken des Helden, je einmal
export const GEDANKEN15 = {
  ankunft: 'Hinter der Brücke steht eine Wand aus Sand. Sie kommt näher.',
  bett: 'Ein Flussbett ohne Fluss. Nur der Sand läuft hier noch.',
  stocken: 'Sie zögern. Das Bruchstück wird warm in der Tasche.',
  lager: 'Sie lagern hinter den Bögen, wo kein Wind hinkommt.',
  aufstieg: 'Der Pfeiler ist geborsten. Da komme ich hinauf.',
  boe: 'Erst das Horn, dann der Wind. Hinter den Mauern ist Ruhe.',
  eins: 'Ein Horn weniger. Der Wind lässt sich jetzt mehr Zeit.',
  zwei: 'Noch eins. Ich sehe kaum noch das Ende der Brücke.',
  weniger: 'Hier fehlt einer. Sie suchen wohl noch nach dem Bruchstück.',
  auge: 'Kein Wind, kein Laut. Da vorn liegt eine rote Maske.',
  klar: 'Unter der Maske war niemand. Nur Fliegen.',
};
