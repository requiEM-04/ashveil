// Das Wadi Zahir, Insel 16: die alte Quelle. Das Quellhaus ist mit faulem Wachs verschlossen, der Weg führt über das Dach in die Zisterne.
// Danach kommt das Wadi zusammen und fragt, wem das Wasser gehört. Damit endet der zweite Akt.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Alle Nebenfiguren sind weiter absichtlich ohne Namen. Aus der Lore: die Legion
// Beelzebubs verdirbt Wasserstellen entlang des Wadi Zahir und sät Misstrauen zwischen den Oasen, die Stiftungen halten die Brunnen offen.
const fertig = L => L.merke('w16_bericht'), klar = L => L.merke('w16_quelle'), wahl = (L, o) => o[Object.keys(o).find(k => L.merke(k))] ?? null;

export const yahya_quelle = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[fertig, 'fertig'], [L => L.gesagt('yahya_quelle.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { merke: 'kennt_yahya', stufe: { quelle: 'gehoert' } }, z: [['zeigen', 'Dort vorn. Seht Ihr das Blau über dem Tor? Das ist das alte Quellhaus.'], ['reden', 'Alles Wasser im Wadi kam einmal durch dieses Tor.'], ['senken', 'Jetzt kommt nur noch der Geruch.']], zu: 'nabe' },
    wieder: { z: [['weg', 'Es riecht nicht besser. Ich habe gewartet, ob es das tut.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was ist das für ein Haus?', zu: 'haus' },
        { t: 'Wie komme ich hinein?', zu: 'weg' },
        { t: 'Was sagt Euch der Abdruck in der Maske?', zu: 'abdruck', wenn: L => L.merke('w15_abdruck') },
        { t: 'Wartet hier.', zu: 'ende' },
      ],
    },
    haus: { z: [['offen', 'Hinter der Mauer liegt eine Zisterne. Rund, und so hoch wie eine Kirche.'], ['reden', 'Acht Pfeiler, eine Galerie, und oben ein Loch für das Licht. Man nennt es das Auge.'], ['ruhig', 'So steht es in den Büchern. Von Wachs steht dort nichts.']], zu: 'nabe' },
    weg: { z: [['nein', 'Nicht durch das Tor. Das Wachs ist so dick wie mein Arm lang ist.'], ['zeigen', 'Rechts am Haus steht ihr Gerüst. Sie haben es für uns stehen lassen, wie nett.'], ['reden', 'Vom Gerüst auf die Terrasse, um die Ecke, über die Felsen aufs Dach.'], ['ruhig', 'Und wo ein Dach ist, ist auch eine Treppe. Jemand musste das Auge putzen.']], zu: 'nabe' },
    abdruck: { z: [['haende', 'Vier Kreise. Also vier Siegel, und alle an einer Sache.'], ['zeigen', 'Einer ist schief geraten. Rechts oben. Fangt dort an, das hält nicht lange.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Das war mein Plan.']] },
    fertig: {
      z: [['ruhig', L => wahl(L, { w16_schluessel: 'Zwei Schlüssel. Sie haben schon gefragt, wer den größeren bekommt.', w16_stiftung: 'Das Tor steht offen. Der Wächter schläft davor. Mit einem Auge.', w16_hospiz: 'Der erste Wagen ist schon unterwegs. Achtunddreißig Schläuche.', w16_keinem: 'Das Tor liegt im Hof. Jemand hat schon Brot darauf gebacken.' })], ['nicken', 'Ich schreibe es auf. Diesmal mit einem guten Ende.']],
      a: [
        { t: 'Bringt mich zurück an die Elbfurt.', zu: 'norden' },
        { t: 'Ich sehe mich noch um.', zu: null },
      ],
    },
    norden: { z: [['nicken', 'Die Karawane wartet am Bach. Und in Mersa das Schiff. Seid Ihr sicher?']], a: [{ t: 'Ja. Nach Norden.', dann: 'reise_nord', zu: null }, { t: 'Nein, noch nicht.', zu: null }] },
  },
};

// Nur wenn der Gießer aus den Schluchten den Weg zeigt
export const giesser = {
  name: 'Der Gießer', rolle: 'Ohne Maske',
  anfang: [[klar, 'danach'], [L => L.gesagt('giesser.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { z: [['reden', 'Vierhundertzwölf Schritte vom Bach bis hierher. Ich habe laut gezählt.'], ['senken', 'Drinnen war ich einmal. Mit verbundenen Augen und einem vollen Eimer.'], ['ruhig', 'Es waren vier Siegel. Das am linken Bein ist von mir.'], ['weg', 'Es ist dünn. Ich wollte nach Hause.']] },
    wieder: { z: [['senken', 'Am linken Bein. Von ihm aus links, nicht von Euch.']] },
    danach: { z: [['offen', 'Es läuft. Hört Ihr? Es läuft.']] },
  },
};

// Nur wenn die rote Maske am Osttor hängt: der Wächter kommt gleich mit
export const waechter_quelle = {
  name: 'Der Wächter', rolle: 'Wächter der Stiftung',
  anfang: [[fertig, 'fertig'], [L => L.gesagt('waechter_quelle.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { geben: { trank: 2 }, merke: 'w16_traenke' }, z: [['nicken', 'Seit die Maske am Tor hängt, haben meine Leute wieder Mut. Und Hunger.'], ['anbieten', 'Sie haben gesammelt. Zwei Flaschen, von achtzehn Mann.'], ['mahnen', 'Ich halte hier unten den Weg frei. Ihr macht das Wasser frei.']] },
    wieder: { z: [['zeigen', 'Der Weg ist frei. Das Wasser noch nicht.']] },
    fertig: { z: [['nicken', L => wahl(L, { w16_schluessel: 'Zwei Schlüssel. Einer davon ist seit heute Mittag verlegt. Ich sage nicht, welcher.', w16_stiftung: 'Offen für jeden. So steht es über jedem unserer Tore. Jetzt stimmt es wieder.', w16_hospiz: 'Erst die Kranken. Dagegen kann keiner etwas sagen. Sie versuchen es trotzdem.', w16_keinem: 'Ein Wächter ohne Tor. Ich werde mich an einen Stein setzen müssen.' })]] },
  },
};

// ---------- Im Vorhof, am Bach: Wem gehört das Wasser? ----------
const folge = (merke, chronik, geben, ruf = 2) => ({ merke: ['w16_bericht', merke], stufe: { quelle: 'frei' }, ruf: { weisheit: ruf }, geben, chronik: 'Die alte Quelle ist frei. ' + chronik });
export const wasser = {
  name: 'An der alten Quelle', rolle: 'Das ganze Wadi hört zu',
  leute: {
    yahya_wadi: { name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit' }, waechter: { name: 'Der Wächter', rolle: 'Wächter der Stiftung' }, vorsteherin: { name: 'Die Vorsteherin', rolle: 'Hospiz von Safra' },
    gaertner_west: { name: 'Gärtner aus dem Westen', rolle: 'Palmengärten' }, gaertner_ost: { name: 'Gärtner aus dem Osten', rolle: 'Palmengärten' }, gefangener: { name: 'Der Gießer', rolle: 'Ohne Maske' },
  },
  anfang: ['erst'],
  knoten: {
    erst: {
      z: [['offen', 'Es kam uns auf halbem Weg entgegen. Ich bin den Rest gerannt.', 'gaertner_west'], ['weg', 'Er ist gerannt. Ich war zuerst da.', 'gaertner_ost'], ['nicken', 'Im Hospiz trinken sie schon. Ich habe es bis hierher gehört.', 'vorsteherin'],
        ['mahnen', 'Wer diese Quelle hält, hält das ganze Wadi. Bis heute früh hielt sie das Wachs.', 'waechter'], ['offen', 'Also. Wem gehört sie jetzt? Sie hören alle auf Euch. Das hält nicht lange an.', 'yahya_wadi']], zu: 'nabe',
    },
    nabe: {
      a: [
        { t: 'Beiden Oasen. Das Tor bekommt zwei Schlüssel.', zu: 'schluessel' },
        { t: 'Den Stiftungen. Das Tor bleibt offen, für jeden.', zu: 'stiftung' },
        { t: 'Zuerst den Kranken im Hospiz. Danach allen.', zu: 'hospiz' },
        { t: 'Keinem. Reißt das Tor aus der Wand.', zu: 'keinem' },
      ],
    },
    schluessel: {
      tu: folge('w16_schluessel', 'Ihr Tor hat zwei Schlüssel, und es öffnet nur, wenn zwei Oasen es wollen.', { xp: 520, taler: 140 }),
      z: [['nein', 'Und wenn er seinen verliert?', 'gaertner_ost'], ['reden', L => L.merke('w12_wache') || L.merke('w12_eid') ? 'Dann suchen wir ihn zusammen. Wir üben das schon.' : L.merke('w12_streit') ? 'Du verlierst ja sogar deinen Esel.' : 'Dann komme ich mit meinem und lache.', 'gaertner_west'], ['nicken', 'Zwei, die einander brauchen. Das ist älter als jede Freundschaft.', 'yahya_wadi']], zu: 'schluss',
    },
    stiftung: {
      tu: folge('w16_stiftung', 'Die Wächter der Stiftung halten ihr Tor offen, bei Tag und bei Nacht.', { xp: 520, taler: 100 }, 3),
      z: [['feierlich', 'Dann steht hier ab heute einer von uns. Bei Tag und bei Nacht.', 'waechter'], ['ruhig', L => L.merke('wadi_messer') ? 'Und die Messer?' : 'Und wer zahlt den Wächter?', 'gaertner_ost'], ['nicken', L => L.merke('wadi_messer') ? 'Kommen auf den Haufen. Er ist schon recht groß.' : 'Keiner. Darum heißt es Stiftung.', 'waechter']], zu: 'schluss',
    },
    hospiz: {
      tu: folge('w16_hospiz', 'Zuerst trinken die Kranken von Safra, dann alle anderen.', { xp: 500, taler: 80, trank: 2 }),
      z: [['senken', 'Achtunddreißig Betten. Das sind nicht einmal vier Fässer am Tag.', 'vorsteherin'], ['weg', 'Vier Fässer. Dafür streite ich nicht.', 'gaertner_west'], ['reden', 'Schreibt den Tag auf. Er streitet einmal nicht.', 'gaertner_ost']], zu: 'schluss',
    },
    keinem: {
      tu: folge('w16_keinem', 'Sie hat kein Tor mehr und keinen Herrn.', { xp: 560, taler: 60 }, 1),
      z: [['nein', 'Ohne Tor kann sie wieder jeder vergiften.', 'waechter'], ['ruhig', 'Mit Tor hat es auch jeder gekonnt.', 'yahya_wadi'], ['nicken', 'Dann müssen eben alle hinsehen. Ich helfe beim Reißen.', 'vorsteherin']], zu: 'schluss',
    },
    schluss: {
      z: [['offen', L => L.merke('w14_mitgenommen') ? 'Und das hier nehme ich wieder mit. Ihr habt gut darauf aufgepasst.' : 'Bei uns ist heute Nacht jedes Bett ruhig. Ich wollte, dass Ihr das wisst.', 'vorsteherin'],
        ['reden', 'Wachs, eine Maske, ein Haufen Toter. Und dahinter Fliegen, die Durst machen.', 'yahya_wadi'], ['ruhig', L => L.merke('nicht_zufaellig') ? 'Das Tor bei Euch stand nicht zufällig. Diese Quelle war auch kein Zufall.' : 'Erst ein Tor im Norden, dann eine Quelle im Süden. Ich zeichne eine Karte.', 'yahya_wadi'], ['nicken', 'Aber heute nicht. Heute trinken wir.', 'yahya_wadi']],
    },
  },
};

// ---------- Schlussbild des zweiten Akts: was aus den Entscheidungen wurde, Insel für Insel ----------
export const SCHLUSS16 = L => [
  wahl(L, { wadi_wachs: 'Am ersten Brunnen weiß jeder, wer das Wasser verdorben hat.', wadi_zweifel: 'Am ersten Brunnen trinken sie wieder und trauen sich noch nicht.', wadi_alle: 'Am ersten Brunnen trinken alle zuerst und streiten danach.', wadi_messer: 'Am ersten Brunnen liegt ein großer Haufen Messer.' }),
  wahl(L, { w12_maske: 'Zwei Gärtner wissen jetzt, wem sie geglaubt haben.', w12_halb: 'In den Palmengärten bekommt jeder die Hälfte.', w12_wache: 'Am großen Schieber schläft einer, und einer wacht.', w12_schuld: 'Zwei Gärtner haben gesagt, was sie getan haben.', w12_eid: 'Zwei Oasen haben auf dasselbe Wasser geschworen.', w12_streit: 'In den Palmengärten streiten sie weiter, mit vollen Krügen.' }),
  wahl(L, { w13_gericht: 'In Mersa steht ein Gießer vor dem Richter. Man gab ihm Wasser.', w13_fuehrt: 'Ein Gießer ist zu Hause. Er zählt keine Schritte mehr.', w13_frei: 'Ein Gießer zieht durch die Oasen und erzählt alles.', w13_uebergeben: 'Ein Gießer hat reiten gelernt.' }),
  wahl(L, { w14_mitgenommen: 'Das Bruchstück des Schreins ist wieder im Hospiz.', w14_geblieben: 'Im Hospiz schlafen achtunddreißig Menschen durch.', w14_versteckt: 'Wo das Bruchstück des Schreins liegt, weiß nur eine.' }),
  wahl(L, { w15_verbrannt: 'Von der roten Maske blieb ein Fleck auf der Brücke.', w15_ans_tor: 'Am Osttor hängt eine leere Maske. Kein Kind fürchtet sie mehr.', w15_getragen: 'Die rote Maske liegt in der Zisterne. Unter klarem Wasser summt nichts.' }),
  wahl(L, { w16_schluessel: 'Und die alte Quelle hat zwei Schlüssel.', w16_stiftung: 'Und das Tor der alten Quelle steht offen.', w16_hospiz: 'Und an der alten Quelle trinken zuerst die Kranken.', w16_keinem: 'Und die alte Quelle gehört keinem.' }),
].filter(Boolean);

// Gedanken des Helden, je einmal
export const GEDANKEN16 = {
  ankunft: 'Hier war einmal ein Bach. Das Bett führt genau auf das Haus zu.',
  tor: 'Wachs, vom Boden bis unter den Bogen. Aber daneben steht ein Gerüst.',
  zaudern: 'Sie haben die rote Maske gesehen. Einen Atemzug lang rührt sich keiner.',
  terrasse: 'Am Ende der Terrasse beginnt der Fels. Da geht es höher.',
  dach: 'Ein Dach wie ein Platz. In der Mitte ein vergittertes Loch.',
  auge: 'Da unten steht Wasser. Und etwas Großes liegt darin.',
  treppe: 'Eine Treppe in der Wand, immer im Kreis hinab.',
  galerie: 'Von hier sieht man es ganz. Vier Siegel halten es zusammen.',
  koloss: 'Balken, Eisenringe, Wachs. Und dazwischen Menschen.',
  klar: 'Es liegt still. Und hinter dem Wachs im Osten drückt etwas.',
  bach: 'Der Bach findet sein Bett allein.',
};
