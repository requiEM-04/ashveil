// Was die Leute zu den Entscheidungen des Helden sagen: Zurufe im Vorbeigehen und die Gespräche derer, die nur wegen einer Entscheidung da
// sind (leute.js weltSetzen). ENTWURF, noch nicht geprüft. Aufbau der Gespräche: siehe gespraech.js
const M = (...m) => L => L.merke(...m), ruf = (m, von, bis = 99) => L => L.ruf(m) >= von && L.ruf(m) <= bis, element = e => L => L.element === e;

export const rottmeister = {
  name: 'Der Rottmeister', rolle: 'Belagerungsheer',
  anfang: [[L => L.gesagt('rottmeister.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: {}, z: L => L.merke('bruecke_auf') ? [['arme', 'Auf Euer Wort habe ich die Brücke geräumt.'], ['senken', 'Seitdem zähle ich nachts die Lichter in der Vorstadt. Es werden weniger.']]
        : [['arme', 'Ihr habt uns von der Brücke geschickt.'], ['weg', 'Jetzt sitze ich hier und bewache Fässer.']], zu: 'nabe',
    },
    wieder: { z: [['nicken', 'Die Fässer sind noch da.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Eure Leute leben noch.', einmal: true, tu: { ruf: { rom: 1 } }, zu: 'leben' },
        { t: 'Trinkt etwas. Ich zahle.', wenn: L => L.dienste.taler?.() >= 20, einmal: true, tu: { zahlen: 20, ruf: { rom: 1 } }, zu: 'trinken' },
        { t: 'Es war richtig so.', zu: 'richtig' },
        { t: 'Ich muss weiter.', zu: null },
      ],
    },
    leben: { z: [['senken', 'Alle vierzehn. Das stimmt.'], ['nicken', 'Ich habe es ihnen auch gesagt. Gedankt hat keiner.']], zu: 'nabe' },
    trinken: { z: [['nicken', 'Das ist der erste vernünftige Befehl heute.']], zu: 'nabe' },
    richtig: { z: [['nein', 'Sagt das dem Feldherrn. Ich habe es schon versucht.']], zu: 'nabe' },
  },
};

export const verwundeter_eiche = {
  name: 'Der Mann von der Eiche', rolle: 'Beim Feldscher',
  anfang: [[M('verwundeter_verraten'), 'warten'], [M('verwundeter_still'), 'wieder'], [L => L.gesagt('verwundeter_eiche.erst'), 'nochmal'], 'erst'],
  knoten: {
    erst: { tu: {}, z: [['nicken', 'Ihr habt sie geschickt. Die mit der Trage.'], ['ruhig', 'Dann sollt Ihr es wissen. Leise.'], ['senken', 'Ich bin aus der Stadt. Hier hat noch keiner gefragt.']], zu: 'wahl' },
    nochmal: { z: [['ruhig', 'Habt Ihr es jemandem gesagt?']], zu: 'wahl' },
    wahl: {
      a: [
        { t: 'Das bleibt unter uns.', tu: { merke: 'verwundeter_still', gunst: { margarete: 1 }, ruf: { stadt: 1 }, geben: { xp: 60 }, chronik: 'Der Mann von der Eiche kommt aus der Stadt. Im Lager weißt nur du es.' }, zu: 'still' },
        { t: 'Das muss der Feldherr erfahren.', tu: { merke: 'verwundeter_verraten', gunst: { margarete: -1, konrad: 1 }, ruf: { rom: 1, stadt: -1 }, chronik: 'Du hast dem Feldherrn gesagt, wer da beim Feldscher liegt.' }, zu: 'verraten' },
        { t: 'Weiß es der Feldscher?', einmal: true, zu: 'feldscher' },
        { t: 'Ruht Euch aus.', zu: null },
      ],
    },
    feldscher: { z: [['nicken', 'Er sagt, unter dem Verband sieht jeder gleich aus.']], zu: 'wahl' },
    still: { z: [['nicken', 'Dann schulde ich Euch ein Leben. Ich habe gerade nur das eine.']] },
    verraten: { z: [['senken', 'Dann lasst mich vorher aufstehen.'], ['ruhig', 'Im Liegen holt man nur Kranke.']] },
    warten: { z: [['weg', 'Sie kommen bald. Ich höre die Stiefel.']] },
    wieder: { z: [['nicken', 'Sie spielen hier Karten mit mir. Ich lasse sie gewinnen.']] },
  },
};

export const verwundeter_bruecke = {
  name: 'Ein Söldner', rolle: 'Von der Brücke',
  anfang: ['erst'],
  knoten: { erst: { z: [['senken', 'Beim Rückzug war ich der Letzte.'], ['ruhig', 'Einer ist immer der Letzte.']] } },
};

export const buergerin = {
  name: 'Eine Frau aus der Vorstadt', rolle: 'Vor dem Stadttor',
  anfang: [[L => L.merke('bruecke_auf') && !L.gesagt('buergerin.suche'), 'suche'], [L => L.merke('archiv_stadt') && !L.gesagt('buergerin.druck'), 'druck'], [M('archiv_stadt'), 'liest'], 'wieder'],
  knoten: {
    suche: {
      tu: {}, z: [['reden', 'Er stand auf der Brücke. Groß, roter Bart. Habt Ihr ihn gesehen?']],
      a: [
        { t: 'Nein. Es tut mir leid.', zu: 'nein' },
        { t: 'Er kam über den Fluss. Er lebt.', probe: ['wille', 9], marke: 'luege', gut: 'glaubt', schlecht: 'glaubt_nicht' },
        { t: 'Nehmt das. Für die Kinder.', wenn: L => L.dienste.taler?.() >= 25, tu: { zahlen: 25, gunst: { margarete: 1 }, ruf: { stadt: 1 } }, zu: 'geld' },
      ],
    },
    nein: { z: [['nicken', 'Das sagen heute alle.'], ['weg', 'Ich frage morgen noch einmal.']] },
    glaubt: { z: [['haende', 'Dann koche ich. Er hat immer Hunger, wenn er spät kommt.']] },
    glaubt_nicht: { z: [['senken', 'Ihr lügt schlecht.'], ['nicken', 'Aber Ihr habt es versucht.']] },
    geld: { z: [['haende', 'Davon kommt er nicht zurück.'], ['nicken', 'Aber wir essen heute.']] },
    wieder: { z: [['weg', 'Ich warte noch ein wenig.']] },
    druck: {
      tu: {}, z: [['offen', 'Seht her, gedruckt! Ich lese die großen Buchstaben, mein Sohn die kleinen.'], ['reden', 'Hier steht, wie man so ein Tor öffnet. Und hier, warum man es lassen soll.']],
      a: [{ t: 'Lest die zweite Seite zuerst.', zu: 'zweite' }, { t: 'Woher habt Ihr das Blatt?', zu: 'woher' }],
    },
    zweite: { z: [['nicken', 'Die ist kürzer. Die lesen alle zuerst.']] },
    woher: { z: [['zeigen', 'Von der Presse. Ein Blatt, ein Ei.']] },
    liest: { z: [['offen', 'Mein Sohn liest jetzt auch die großen.']] },
  },
};

// ---------- Zurufe im Vorbeigehen ----------
// Je Insel eine Liste, das Wichtigste oben: { id, wenn, t, von } – von: Arten, die es sagen (sonst jeder in der Menge, folgen.js WER).
// Jeder Zuruf kommt einmal je Feldzug, höchstens drei je Besuch
export const RUFE = {
  1: [
    { id: 'l_dunkel2', wenn: L => L.verderbnis >= 2, t: 'Die Pferde scheuen, wenn Ihr vorbeigeht.' },
    { id: 'l_auf', wenn: M('bruecke_auf'), t: 'Die Brücke war unser. Bis Ihr kamt.' },
    { id: 'l_stadt', wenn: M('bruecke_stadt', 'bruecke_fertig'), t: 'Jetzt stehen die von drüben auf der Brücke. Danke auch.' },
    { id: 'l_heer', wenn: M('bruecke_heer', 'bruecke_fertig'), t: 'Ihr seid das, von der Brücke! Rückt zusammen, Leute.' },
    { id: 'l_beide', wenn: M('bruecke_zusammen', 'bruecke_fertig'), t: 'Ich habe mit einem von drüben Brot geteilt. Sagt es keinem.' },
    { id: 'l_allein', wenn: L => L.merke('bruecke_fertig') && !L.merke('bruecke_klar'), t: 'Allein auf der Brücke? Das glaubt mir zu Hause keiner.' },
    { id: 'l_rom', wenn: M('archiv_rom'), t: 'Drei Kisten, vier Siegel. Und keiner sagt uns, was drin ist.' },
    { id: 'l_stadt2', wenn: M('archiv_stadt'), t: 'Bücher für die Stadt. Und wir schlafen im Dreck davor.' },
    { id: 'l_weisheit', wenn: M('archiv_weisheit'), t: 'Die Bücher reisen in die Sonne. Und wir?' },
    { id: 'l_collegium', wenn: M('archiv_collegium'), t: 'Der Kanonier singt beim Rechnen. Das ist nie gut.' },
    { id: 'l_feuer', wenn: M('archiv_feuer'), t: 'Bücher geben gute Glut. Mehr sage ich nicht.' },
    { id: 'l_geteilt', wenn: M('archiv_geteilt'), t: 'Ich habe die ganze Nacht abgeschrieben. Lesen kann ich nicht.' },
    { id: 'l_eiche', wenn: L => L.merke('verwundeter_geholt') && !L.eins('verwundeter_trinkt', 'verwundeter_verraten'), t: 'Ihr habt den von der Eiche holen lassen. Würdet Ihr das auch für mich tun?' },
    { id: 'l_verrat', wenn: M('verwundeter_verraten'), t: 'Der Platz beim Feldscher ist wieder frei.' },
    { id: 'l_zu', wenn: M('torZu'), t: 'Man sieht wieder Sterne.' },
    { id: 'l_pakt', wenn: M('ilka_pakt'), t: 'Man hat Euch gesehen. Mit der vom Friedhof.' },
    { id: 'l_dunkel1', wenn: L => L.verderbnis >= 1, t: 'Eure Augen. Nein, schon gut. Nichts.' },
    { id: 'l_freund', wenn: ruf('rom', 3), t: 'Platz da! Der Feldherr wartet nicht gern auf solche Leute.' },
    { id: 'l_feind', wenn: ruf('rom', -9, -2), t: 'Nicht umdrehen. Einfach weiterwürfeln.' },
    { id: 'l_e_schwarzfeuer', wenn: element('schwarzfeuer'), t: 'Schwarzes Feuer. Wärmt das überhaupt?' },
    { id: 'l_e_dunkelblitz', wenn: element('dunkelblitz'), t: 'Riecht Ihr das? Wie nach einem Gewitter.' },
    { id: 'l_e_pesthauch', wenn: element('pesthauch'), t: 'Bleibt weg vom Brot. Bitte.' },
    { id: 'l_e_schwarzwasser', wenn: element('schwarzwasser'), t: 'Warum ist der Boden hier nass?' },
    { id: 'l_e_grabeserde', wenn: element('grabeserde'), t: 'Der Boden hört auf Euch. Sagt ihm, er soll trocknen.' },
    { id: 'l_e_blut', wenn: element('blut'), t: 'Ihr blutet. Ach so. Das soll so.' },
  ],
  9: [
    { id: 'v_dunkel', wenn: L => L.verderbnis >= 1, von: ['stadtwache_1', 'stadtwache_2'], t: 'Ist Euch kalt? Ihr seht aus wie die auf der Straße.' },
    { id: 'v_auf', wenn: M('bruecke_auf'), von: ['stadtwache_1'], t: 'Da kommt, wer unsere Brücke verschenkt hat.' },
    { id: 'v_stadt', wenn: M('bruecke_stadt', 'bruecke_fertig'), von: ['stadtwache_1', 'stadtwache_2'], t: 'Unsere Fahne auf der Brücke. Dass ich das noch sehe.' },
    { id: 'v_heer', wenn: M('bruecke_heer', 'bruecke_fertig'), von: ['stadtwache_1', 'stadtwache_2'], t: 'Rote Fahnen auf unserer Brücke. Schlaft Ihr gut?' },
    { id: 'v_beide', wenn: M('bruecke_zusammen', 'bruecke_fertig'), von: ['stadtwache_2'], t: 'Mein Bruder steht neben einem Söldner. Seit Stunden. Und beide leben.' },
    { id: 'v_b_stadt', wenn: M('archiv_stadt'), von: ['stadtwache_1', 'stadtwache_2'], t: 'Die Presse läuft seit dem Morgen. Man hört sie bis hier.' },
    { id: 'v_b_rom', wenn: M('archiv_rom'), von: ['stadtwache_1', 'stadtwache_2'], t: 'Die Bücher sind in Rom, hört man. Dann hört man wohl nie wieder davon.' },
    { id: 'v_b_feuer', wenn: M('archiv_feuer'), von: ['stadtwache_1', 'stadtwache_2'], t: 'Verbrannt? Das hätte Rom auch gekonnt.' },
    { id: 'v_freund', wenn: ruf('stadt', 3), von: ['stadtwache_1', 'stadtwache_2'], t: 'Für Euch klopfe ich notfalls selbst ans Tor.' },
    { id: 'v_feind', wenn: ruf('stadt', -9, -2), von: ['stadtwache_1', 'stadtwache_2'], t: 'Noch einen Schritt, und ich rufe die anderen.' },
  ],
  11: [
    { id: 'w_weisheit', wenn: M('archiv_weisheit'), von: ['waechter'], t: 'Eure Bücher sind schon hier durchgekommen. Der Bote wollte nicht einmal absitzen.' },
    { id: 'w_feuer', wenn: M('archiv_feuer'), von: ['waechter'], t: 'Ihr habt Bücher verbrannt? Sagt das im Süden nicht zu laut.' },
    { id: 'w_rom', wenn: M('archiv_rom'), von: ['karawane'], t: 'Bücher nach Rom? Da habe ich noch nie etwas zurückbekommen.' },
    { id: 'w_stadt', wenn: M('archiv_stadt'), von: ['karawane'], t: 'Ich verkaufe Blätter aus Eurer Stadt. Lesen kann sie hier keiner. Sie gehen gut.' },
    { id: 'w_collegium', wenn: M('archiv_collegium'), von: ['karawane'], t: 'Das Collegium kauft plötzlich Kupfer. Viel Kupfer. Wisst Ihr, warum?' },
    { id: 'w_geteilt', wenn: M('archiv_geteilt'), von: ['waechter'], t: 'Eine von Euren Abschriften war vor Euch da. Mit Fettflecken.' },
    { id: 'w_dunkel', wenn: L => L.verderbnis >= 1, von: ['waechter'], t: 'Zeigt mir Eure Hände. Nein, lasst es lieber.' },
  ],
  12: [
    { id: 'g_messer', wenn: M('wadi_messer'), von: ['gaertner_west', 'gaertner_ost'], t: 'Mein Messer liegt noch am Brunnen. Womit soll ich ernten?' },
    { id: 'g_alle', wenn: M('wadi_alle'), von: ['gaertner_west', 'gaertner_ost'], t: 'Erst trinken, dann streiten. Das hat sich herumgesprochen.' },
    { id: 'g_wachs', wenn: M('wadi_wachs'), von: ['gaertner_west', 'gaertner_ost'], t: 'Eine Krone aus Fliegen, sagt der Wächter. Bei uns summt es auch.' },
    { id: 'g_zweifel', wenn: M('wadi_zweifel'), von: ['gaertner_west', 'gaertner_ost'], t: 'Wachs kann jeder kneten. Auch die von drüben.' },
    { id: 'g_dunkel', wenn: L => L.verderbnis >= 2, von: ['gaertner_west', 'gaertner_ost'], t: 'Fasst die Pflanzen nicht an. Bitte.' },
  ],
  13: [
    { id: 's_eid', wenn: M('w12_eid'), von: ['ritter'], t: 'Zwei Oasen und ein Schwur. Dafür habe ich zwölf Jahre gebraucht und es nie geschafft.' },
    { id: 's_streit', wenn: M('w12_streit'), von: ['ritter'], t: 'In den Gärten streiten sie noch. Man hört es bis in die Schlucht.' },
    { id: 's_dunkel', wenn: L => L.verderbnis >= 1, von: ['ritter', 'ritter_wund'], t: 'Reitet nicht hinter mir. Mein Pferd mag das nicht.' },
  ],
  14: [
    { id: 'h_frei', wenn: M('w13_frei'), von: ['bruder'], t: 'Am Weg stand einer und erzählte von Euch. Er hörte gar nicht mehr auf.' },
    { id: 'h_gericht', wenn: M('w13_gericht'), von: ['bruder'], t: 'Ein Gießer vor dem Richter. In Mersa verkaufen sie schon Sitzkissen.' },
    { id: 'h_dunkel', wenn: L => L.verderbnis >= 1, von: ['vorsteherin'], t: 'Ihr gehört in eines meiner Betten.' },
  ],
  15: [
    { id: 'o_dunkel', wenn: L => L.verderbnis >= 1, von: ['waechter'], t: 'Die Fliegen setzen sich auf Euch. Auf mich nicht.' },
  ],
  16: [
    { id: 'q_tor', wenn: M('w15_ans_tor'), von: ['waechter'], t: 'Am Osttor hängt eine Maske. Mein Neffe hat ihr einen Schnurrbart gemalt.' },
    { id: 'q_dunkel', wenn: L => L.verderbnis >= 2, von: ['waechter', 'vorsteherin'], t: 'Trinkt zuletzt. Nur zur Sicherheit.' },
  ],
};
