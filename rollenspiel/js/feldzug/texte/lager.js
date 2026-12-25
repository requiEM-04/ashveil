// Texte im Belagerungslager und auf dem Waldweg (Insel 1). ENTWURF nach dem Akt-1-Entwurf, noch nicht geprüft.
// Aufbau einer Person: siehe gespraech.js. Zeilen kurz halten: eine Zeile, ein Gedanke.

// Was aus der Heldenerschaffung kommt (L.bande, L.rubrik, L.kann, L.schwur, L.name), steht als Antwort mit eigen: true am Ende der Liste
// (gezeigt wird sie zuerst). Neue Antworten nie dazwischen einfügen: die Nummer der alten steht in gespeicherten Ständen.
import { BANDEN } from '../../erschaffung/daten.js?v=n0.125';

// Hat der Held diese Figur schon getroffen? (Merker kennt_…, gesetzt beim ersten Gespräch)
const kennt = f => L => L.merke('kennt_' + f);
const phiole = L => L.hat('phiole');
export const beichtbar = L => L.verderbnis > 0 && !L.eins('beichte', 'beichte_nein');   // einmal hört Konrad zu
const torOffen = L => !L.merke('torZu');
const kann = k => L => L.kann(k), ohneBande = L => !L.bande;
const nurGutes = r => Object.fromEntries(Object.entries(r).filter(([, n]) => n > 0));

// Was der Feldherr zu jeder Bande sagt
const FELDHERR_ZU = {
  katholisch: [['nicken', 'Rom. Dann wisst Ihr, wem Ihr gehorcht.']],
  orthodox: [['arme', 'Aus dem Osten kommt immer Hilfe. Nur nie ein Heer.']],
  protestanten: [['arme', 'Ein Unterhändler. Ausgerechnet heute Nacht.'], ['mahnen', 'Ihr seid mein Gast. Nicht mein Freund.']],
  grenzritter: [['zeigen', 'Dann seid Ihr hier richtig. Es kommt genug heraus.']],
  weisheit: [['nicken', 'Noch jemand, der nur zusehen will.'], ['streng', 'Heute Nacht sieht hier keiner nur zu.']],
  waqf: [['senken', 'Verwundete haben wir. Mehr als Betten.']],
  corpus: [['weg', 'Meine Toten gehören mir. Auch wenn sie laufen.']],
  ballisticum: [['arme', 'Noch einer, der rechnet. Bei den Geschützen sitzt schon einer.']],
  recuperatoren: [['drohen', 'Plünderer. Nehmt meinen Leuten die Stiefel ab, und Ihr hängt.']],
  beelzebub: [['weg', 'Haltet Abstand. Und nehmt die Fliegen mit.']],
  lilith: [['drohen', 'Ich weiß, was Ihr seid. Heute zählt nur, wen Ihr trefft.']],
  baphomet: [['streng', 'Dann wisst Ihr auch, wie man es schließt.']],
};
// Der Marketender würfelt mit Spielern, dreimal je Feldzug, jedes Mal um mehr (sache: [] = kein Lohn, den es nur einmal je Held gibt)
const EINSATZ = [20, 30, 50];
const spielAntworten = EINSATZ.map((n, i) => ({ t: `Ein Spiel? ${n} Taler.`, eigen: true, wenn: L => L.schwur('spiel') && (!i || L.gesagt('haendler.spiel' + (i - 1))) && L.dienste.taler?.() >= n, probe: ['bew', 8], marke: 'spiel' + i, gut: 'spiel_gut' + i, schlecht: 'spiel_schlecht' + i }));
const SPIEL_TEXT = [['Anfängerglück. Bestimmt.', 'So fängt es immer an.'], ['Zeigt mir mal Eure Würfel.', 'Der Beutel wird leichter. Merkt Ihr es?'], ['Ich spiele nie wieder mit Euch.', 'Kommt gern wieder. Wirklich gern.']];
const spielKnoten = Object.fromEntries(EINSATZ.flatMap((n, i) => [
  ['spiel_gut' + i, { tu: { geben: { taler: n, sache: [] } }, z: [['arme', SPIEL_TEXT[i][0]]], zu: 'nabe' }],
  ['spiel_schlecht' + i, { tu: { zahlen: n }, z: [['anbieten', SPIEL_TEXT[i][1]]], zu: 'nabe' }],
]));

export const feldherr = {
  name: 'Der Feldherr', rolle: 'Führt das Belagerungsheer',
  anfang: [[L => L.merke('torZu'), 'nach_tor'], [L => L.stufe('tor'), 'wieder'], [L => L.herkunft, 'lage'], 'erst'],
  knoten: {
    erst: {
      z: [['streng', 'Halt. Euch kenne ich nicht.'], ['reden', 'Wer schickt Euch?']],
      a: [
        { t: 'Rom. Ich gehöre zu Eurem Heer.', wenn: ohneBande, tu: { herkunft: 'rom', ruf: { rom: 2 } }, zu: 'aus_rom' },
        { t: 'Die Stadt. Ich soll verhandeln.', wenn: ohneBande, tu: { herkunft: 'stadt', ruf: { stadt: 2 } }, zu: 'aus_stadt' },
        { t: 'Ich trage einen Geleitbrief.', wenn: ohneBande, zu: 'brief' },
        { t: 'Mein Name tut nichts zur Sache.', wenn: L => !L.schwur('wort'), probe: ['wille', 8], gut: 'namenlos_gut', schlecht: 'namenlos_schlecht' },
        { t: L => BANDEN[L.bande]?.antwort, eigen: true, wenn: L => L.bande, tu: L => ({ herkunft: BANDEN[L.bande].macht, ruf: L.bandenRuf }), zu: 'bande' },
        { t: 'Rom. Ich gehöre zu Eurem Heer.', eigen: true, wenn: L => L.rubrik === 'haeretiker' && !L.schwur('wort'), marke: 'luege', probe: ['wille', 9], gut: 'luege_gut', schlecht: 'luege_schlecht' },
      ],
    },
    aus_rom: { z: [['nicken', 'Dann wisst Ihr, wem Ihr gehorcht.']], zu: 'lage' },
    bande: { z: L => [...(FELDHERR_ZU[L.bande] || []), ['reden', 'Und wie nenne ich Euch?'], ['', L.name + '.', 'du']], zu: 'lage' },
    luege_gut: { tu: { herkunft: 'rom', ruf: { rom: 1 } }, z: [['nicken', 'Dann wisst Ihr, wem Ihr gehorcht.'], ['', 'Er hat es geglaubt.', 'du']], zu: 'lage' },
    luege_schlecht: { tu: L => ({ herkunft: 'nacht', ruf: { ...L.bandenRuf, rom: -2 } }), z: [['drohen', 'Unsere Leute riechen anders.'], ['streng', 'Ihr dürft kämpfen. Schlafen dürft Ihr hier nicht.']], zu: 'lage' },
    aus_stadt: { z: [['arme', 'Ein Unterhändler. Ausgerechnet heute Nacht.'], ['mahnen', 'Ihr seid mein Gast. Nicht mein Freund.']], zu: 'lage' },
    brief: {
      z: [['anbieten', 'Zeigt her. Wessen Siegel ist das?']],
      a: [
        { t: 'Das der Häuser der Weisheit.', tu: { herkunft: 'weisheit', ruf: { weisheit: 2 } }, zu: 'brief_gut' },
        { t: 'Das des Collegium Ballisticum.', tu: { herkunft: 'collegium', ruf: { collegium: 2 } }, zu: 'brief_gut' },
      ],
    },
    brief_gut: { z: [['nicken', 'Noch jemand, der nur zusehen will.'], ['streng', 'Heute Nacht sieht hier keiner nur zu.']], zu: 'lage' },
    namenlos_gut: { tu: L => (L.bande ? { herkunft: BANDEN[L.bande].macht, ruf: nurGutes(L.bandenRuf) } : { herkunft: 'nacht', ruf: { nacht: 2 } }), z: [['weg', 'Hm. Ich habe schlechtere Antworten gehört.'], ['reden', 'Heute Nacht nehme ich jeden, der eine Waffe trägt.']], zu: 'lage' },
    namenlos_schlecht: { tu: L => (L.bande ? { herkunft: BANDEN[L.bande].macht, ruf: { ...L.bandenRuf, rom: (L.bandenRuf.rom || 0) - 1 } } : { herkunft: 'nacht', ruf: { nacht: 2, rom: -1 } }), z: [['drohen', 'Wer keinen Namen nennt, hat etwas zu verbergen.'], ['streng', 'Ich behalte Euch im Auge. Hört trotzdem zu.']], zu: 'lage' },
    lage: {
      z: [['zeigen', 'Seht Ihr die rote Säule über dem Wald?'], ['mahnen', 'Im alten Kloster steht seit heute Nacht ein Tor offen.'],
        ['reden', 'Was da herauskommt, trug gestern noch unsere Farben. Und die der Stadt.'], ['streng', 'Eine Mauer lässt sich einreißen. Begrabt das Tor darunter.']],
      a: [
        { t: 'Ich gehe für das Heer.', tu: { merke: 'mit_heer', ruf: { rom: 1 }, gunst: { konrad: 1, margarete: -1 }, stufe: { tor: 'weg', bruecke: 'gehoert' }, chronik: 'Du gehst für das Heer zum Kloster.' }, zu: 'fuer_heer' },
        { t: 'Ich gehe für die Stadt.', tu: { merke: 'mit_stadt', ruf: { stadt: 1 }, gunst: { margarete: 1, konrad: -1 }, stufe: { tor: 'weg', bruecke: 'gehoert' }, chronik: 'Du gehst für die Stadt zum Kloster.' }, zu: 'fuer_stadt' },
        { t: 'Ich gehe allein.', tu: { merke: 'allein', gunst: { ilka: 1 }, stufe: { tor: 'weg', bruecke: 'gehoert' }, chronik: 'Du gehst allein zum Kloster.' }, zu: 'fuer_mich' },
      ],
    },
    fuer_heer: { z: [['nicken', 'Gut. Redet mit Bruder Konrad, unten am Feuer.'], ['zeigen', 'Und haltet die Brücke im Auge. Dort traut keiner dem anderen.']], zu: 'fragen' },
    fuer_stadt: { z: [['weg', 'Meinetwegen. Das Tor frisst uns alle gleich.'], ['zeigen', 'Eure Leute stehen auf der Brücke. Meine auch.']], zu: 'fragen' },
    fuer_mich: { z: [['reden', 'Dann sterbt Ihr wenigstens ohne meine Leute.'], ['zeigen', 'Und meidet die Brücke. Dort traut keiner dem anderen.']], zu: 'fragen' },
    fragen: {
      a: [
        { t: 'Wie komme ich zum Kloster?', zu: 'f_weg' },
        { t: 'Wer steckt dahinter?', zu: 'f_wer' },
        { t: 'Warum geht Ihr nicht selbst?', zu: 'f_selbst' },
        { t: 'Ich breche auf.', zu: 'f_ende' },
        { t: 'Eure Posten stehen falsch.', eigen: true, wenn: kann('krieg'), einmal: true, tu: { ruf: { rom: 1 }, geben: { xp: 40 } }, zu: 'f_posten' },
      ],
    },
    f_weg: { z: [['zeigen', 'Durch das Westtor und den Waldweg entlang.'], ['reden', 'Dann über die Furt. Am Friedhof seht Ihr die Mauern.']], zu: 'fragen' },
    f_wer: { z: [['streng', 'Sie nennen sich den Schwarzen Zirkel.'], ['mahnen', 'Gelehrte. Sie halten die Hölle für ein Werkzeug.']], zu: 'fragen' },
    f_selbst: { z: [['arme', 'Ziehe ich ab, fällt mir die Stadt in den Rücken.'], ['weg', 'Und die Stadt denkt dasselbe von mir.']], zu: 'fragen' },
    f_posten: { z: [['arme', 'Das sagt Ihr mir. In meinem Zelt.'], ['zeigen', 'Hm. Die Lücke am Westtor. Ihr habt recht.']], zu: 'fragen' },
    f_ende: { z: [['nicken', L => L.name ? `Kommt zurück, ${L.name}. Dann reden wir über den Rest.` : 'Kommt zurück. Dann reden wir über den Rest.']] },
    wieder: { z: [['streng', 'Die Säule steht noch. Was wollt Ihr?']], zu: 'fragen' },
    nach_tor: {
      tu: L => ({ merke: 'tor_bericht', stufe: { tor: 'fertig' }, geben: { xp: 300, taler: 120 }, ruf: L.merke('mit_heer') ? { rom: 2 } : L.merke('mit_stadt') ? { stadt: 2 } : { rom: 1, stadt: 1 }, chronik: 'Der Feldherr weiß, dass das Tor verschlossen ist.' }),
      z: L => [['streng', 'Verschlossen, nicht zerstört.'], ['weg', 'Das reicht bis morgen.'], ...(L.merke('archiv_fertig') ? [] : L.merke('archiv') ? [['zeigen', 'Sie warten schon auf Eure Bücher. Hier, an meinem Tisch.']] : [['arme', 'Und die Bücher? Die habt Ihr dem Zirkel gelassen.']])],
    },
  },
};

export const konrad = {
  name: 'Bruder Konrad Asch', rolle: 'Ordensritter',
  anfang: [[L => L.merke('torZu') && beichtbar(L), 'krank'], [L => L.merke('torZu'), 'danach'], [kennt('konrad'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: L => ({ merke: 'kennt_konrad', ...(L.bande === 'katholisch' ? { gunst: { konrad: 1 } } : L.rubrik === 'haeretiker' && L.herkunft === 'nacht' ? { gunst: { konrad: -1 } } : {}) }),
      z: [['streng', L => L.bande === 'katholisch' ? 'Aus Rom. Endlich jemand, der weiß, wofür er blutet.' : L.rubrik === 'haeretiker' && L.herkunft === 'nacht' ? 'Ich weiß, woher Ihr kommt. Bleibt, wo ich Euch sehe.' : L.merke('mit_heer') ? 'Ihr geht also für uns ins Kloster.' : L.merke('mit_stadt') ? 'Ihr geht für die Stadt. Das höre ich nicht gern.' : L.merke('allein') ? 'Allein wollt Ihr gehen. Mutig, oder dumm.' : 'Ein neues Gesicht. Meldet Euch beim Feldherrn.'],
        ['ruhig', 'Konrad Asch. Drei meiner Brüder liegen vor dieser Stadt.'], ['mahnen', 'Erst das Tor. Dann reden wir über die Mauern.']],
      zu: 'nabe',
    },
    wieder: { z: [['nicken', L => L.gunst('konrad') >= 2 ? 'Gut, dass Ihr noch steht.' : L.gunst('konrad') < 0 ? 'Ihr schon wieder.' : 'Noch brennt es über dem Wald.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Das mit Euren Brüdern tut mir leid.', einmal: true, tu: { gunst: { konrad: 1 } }, zu: 'beileid' },
        { t: 'Was erwartet mich im Wald?', wenn: torOffen, zu: 'wald' },
        { t: 'Woher kommt so ein Tor?', einmal: true, zu: 'woher' },
        { t: 'Seht Euch diese Phiole an.', wenn: phiole, zu: 'phiole' },
        { t: 'Ich muss weiter.', zu: 'ende' },
        { t: 'Ich habe etwas zu beichten.', wenn: beichtbar, zu: 'beichte' },
        { t: 'Betet Ihr mit mir?', eigen: true, wenn: kann('gebet'), einmal: true, tu: { gunst: { konrad: 2 }, geben: { xp: 40 } }, zu: 'gebet' },
      ],
    },
    beileid: { z: [['senken', 'Sie waren besser als ich.'], ['ruhig', 'Ich gehe nicht ohne die Stadt. Das schulde ich ihnen.']], zu: 'nabe' },
    gebet: { z: [['senken', 'Das hat mich seit drei Nächten keiner gefragt.'], ['nicken', 'Kniet Euch hierher. Der Boden ist trocken.']], zu: 'nabe' },
    wald: { z: [['zeigen', 'Leiber. Tote, die nicht liegen bleiben.'], ['mahnen', 'Sie sind langsam. Lasst Euch nur nicht einkreisen.']], zu: 'nabe' },
    woher: {
      z: [['mahnen', 'Wer die Schrift selbst auslegt, legt bald auch die Hölle aus.']],
      a: [
        { t: 'Das glaube ich auch.', tu: { gunst: { konrad: 1, margarete: -1 } }, zu: 'woher_ja' },
        { t: 'Die Toten tragen beide Farben.', tu: { gunst: { konrad: -1, margarete: 1 } }, zu: 'woher_nein' },
        { t: 'Das weiß heute niemand.', zu: 'woher_offen' },
      ],
    },
    woher_ja: { z: [['nicken', 'Dann steht Ihr auf der richtigen Seite.']], zu: 'nabe' },
    woher_nein: { z: [['arme', 'Das ändert nichts.'], ['weg', 'Und wenn doch, dann nicht heute Nacht.']], zu: 'nabe' },
    woher_offen: { z: [['nein', 'Morgen werdet Ihr Euch entscheiden müssen.']], zu: 'nabe' },
    phiole: {
      z: [['drohen', 'Dämonenblut. In unserem Lager.'], ['streng', 'Wer hat Euch das gegeben?']],
      a: [
        { t: 'Ein Verwundeter hatte sie. Nehmt sie.', tu: { nehmen: 'phiole', merke: ['verraeter', 'phiole_konrad'], gunst: { konrad: 1 }, ruf: { rom: 1 }, chronik: 'Konrad sucht jetzt den, der im Lager Dämonenblut verteilt.' }, zu: 'phiole_da' },
        { t: 'Das behalte ich für mich.', tu: { gunst: { konrad: -1 } }, zu: 'phiole_nein' },
      ],
    },
    phiole_da: { z: [['streng', 'Dann verteilt es jemand hier. Jemand aus dem Lager.'], ['drohen', 'Den finde ich.']], zu: 'nabe' },
    phiole_nein: { z: [['arme', 'Dann werft es weg. Bevor ich es Euch abnehme.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Gott mit Euch.']] },
    krank: { z: [['mahnen', 'Das Tor ist zu. Aber Eure Hände sind schwarz bis zum Handgelenk.'], ['ruhig', 'Wollt Ihr mir etwas sagen?']], zu: 'krank_wahl' },
    krank_wahl: { a: [{ t: 'Ja. Ich habe mich mit ihnen eingelassen.', zu: 'beichte' }, { t: 'Nein. Es ist nur Ruß.', zu: 'russ' }] },
    russ: { z: [['nicken', 'Dann wascht ihn ab.'], ['weg', 'Wenn Ihr könnt.']] },
    beichte: {
      z: [['senken', 'Also doch.'], ['ruhig', 'Kniet Euch hin. Nicht vor mir.']],
      a: [
        { t: 'Ich bereue es.', tu: { merke: 'beichte', verderbnis: -1, gunst: { konrad: 1 }, chronik: 'Du hast Konrad alles gesagt. Das Schwarz in den Adern ist blasser geworden.' }, zu: 'bereut' },
        { t: 'Ich würde es wieder tun.', tu: { merke: 'beichte_nein', gunst: { konrad: -2 }, chronik: 'Konrad weiß, was in deinen Adern ist. Und dass du es behalten willst.' }, zu: 'bereut_nicht' },
      ],
    },
    bereut: { z: [['feierlich', 'Dann steht wieder auf.'], ['nicken', 'Es ist blasser geworden. Den Rest tragt Ihr.']] },
    bereut_nicht: { z: [['weg', 'Dann betet, dass man mich nie nach Euch schickt.']] },
    danach: { z: [['nicken', L => L.name ? `Das Tor ist zu. Das vergesse ich Euch nicht, ${L.name}.` : 'Das Tor ist zu. Das vergesse ich Euch nicht.'], ['streng', 'Jetzt reden wir über die Mauern.']] },
  },
};

export const yahya = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[L => L.merke('torZu'), 'danach'], [kennt('yahya'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: L => ({ merke: 'kennt_yahya', ...(L.herkunft === 'weisheit' || L.rubrik === 'kalifat' ? { gunst: { yahya: 1 } } : {}) }),
      z: [['feierlich', L => L.herkunft === 'weisheit' ? 'Ihr tragt unser Siegel. Dann bin ich nicht mehr allein hier.' : L.rubrik === 'kalifat' ? 'Ihr kommt von zu Hause. Setzt Euch. Wie ist das Wetter?' : 'Friede sei mit Euch. Ich bin Yahya, der Übersetzer.'],
        ['reden', 'Ein Tor ist kein Wunder. Es ist eine Wunde.'], ['offen', 'Und Wunden haben Ursachen.']],
      zu: 'nabe',
    },
    wieder: { z: [['anbieten', L => L.merke('archiv') ? 'Ihr habt die Bücher. Ich sehe es Euch an.' : 'Was habt Ihr gesehen? Lasst nichts aus.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Kennt Ihr die Ursache?', zu: 'ursache' },
        { t: 'Könnt Ihr mich die Zeichen lehren?', wenn: L => !L.merke('zeichenkunde'), einmal: true, tu: { merke: 'zeichenkunde' }, zu: 'zeichen' },
        { t: 'Was wisst Ihr über diese Phiole?', wenn: phiole, zu: 'phiole' },
        { t: 'Ich muss weiter.', zu: 'ende' },
        { t: 'In Eurer Abschrift ist ein Fehler.', eigen: true, wenn: kann('schrift'), einmal: true, tu: { merke: 'zeichenkunde', gunst: { yahya: 1 }, geben: { xp: 40 } }, zu: 'fehler' },
      ],
    },
    ursache: {
      tu: { stufe: { archiv: 'gehoert' } },
      z: [['haende', 'Vielleicht steht sie im Archiv des Klosters.'], ['weg', 'Der Zirkel räumt es gerade aus.'], ['anbieten', 'Bringt die Bücher heraus. Nicht für mich. Für alle.']],
      a: [
        { t: 'Ihr sollt sie bekommen.', wenn: L => !L.gesagt('yahya.buecher_spaeter'), marke: 'buecher_ja', einmal: true, tu: L => ({ merke: 'versprochen_yahya', gunst: { yahya: L.schwur('wort') ? 2 : 1 } }), zu: 'buecher_ja' },
        { t: 'Das entscheide ich, wenn ich sie habe.', wenn: L => !L.merke('versprochen_yahya'), marke: 'buecher_spaeter', zu: 'buecher_spaeter' },
        { t: 'Ich halte die Augen offen.', wenn: L => L.merke('versprochen_yahya') || L.gesagt('yahya.buecher_spaeter'), zu: 'nabe' },
      ],
    },
    buecher_ja: { z: [['nicken', 'Ein Wort. Ich schreibe es auf.']], zu: 'nabe' },
    buecher_spaeter: { z: [['offen', 'Ehrlich. Das ist mehr, als Rom mir gab.']], zu: 'nabe' },
    fehler: { z: [['haende', 'Wo? Zeigt es mir.'], ['nicken', 'Drei Nächte lang habe ich das falsch gelesen. Behaltet das Blatt.']], zu: 'nabe' },
    zeichen: { z: [['haende', 'Drei genügen. Auf, zu und fort.'], ['mahnen', 'Lest sie laut, aber glaubt ihnen nicht.']], zu: 'nabe' },
    phiole: {
      z: [['nein', 'Dämonenblut. Es heilt, und es bindet.'], ['reden', 'Wer es trinkt, wird zum Gefäß. Nicht heute. Irgendwann.']],
      a: [
        { t: 'Nehmt sie und untersucht sie.', tu: { nehmen: 'phiole', merke: ['verraeter', 'phiole_yahya'], gunst: { yahya: 1 }, ruf: { weisheit: 1 }, chronik: 'Yahya hat die Phiole. Der Zirkel hat Freunde im Lager.' }, zu: 'phiole_da' },
        { t: 'Ich behalte sie vorerst.', zu: 'phiole_nein' },
      ],
    },
    phiole_da: { z: [['haende', 'Das Wachs ist aus diesem Lager.'], ['weg', 'Also hat der Zirkel hier Freunde.']], zu: 'nabe' },
    phiole_nein: { z: [['nein', 'Dann tragt sie nicht am Herzen.']], zu: 'nabe' },
    ende: { z: [['reden', 'Schreibt auf, was Ihr seht.'], ['offen', 'Sonst erzählt es morgen jeder anders.']] },
    danach: { z: [['nicken', 'Verschlossen, nicht geheilt.'], ['reden', 'Eine Wunde unter Steinen bleibt eine Wunde.']] },
  },
};

export const jost = {
  name: 'Jost Wendel', rolle: 'Kanonier des Collegium Ballisticum',
  anfang: [[L => L.merke('torZu'), 'danach'], [kennt('jost'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: L => ({ merke: 'kennt_jost', ...(L.herkunft === 'collegium' || L.rubrik === 'freistaat' ? { gunst: { jost: 1 } } : {}) }),
      z: [['hueften', 'Finger weg. Das Rohr ist noch heiß.'], ['reden', L => L.herkunft === 'collegium' ? 'Das Collegium schickt Verstärkung? Endlich jemand, der rechnen kann.' : L.rubrik === 'freistaat' ? 'Noch jemand aus dem Freistaat. Bitte sagt, Ihr habt Kaffee dabei.' : 'Jost Wendel. Ich bin nur zum Beobachten hier.'],
        ['weg', L => L.herkunft === 'collegium' || L.rubrik === 'freistaat' ? null : 'Steht jedenfalls in meinem Geleitbrief.']],
      zu: 'nabe',
    },
    wieder: { z: [['hueften', L => L.merke('bresche') ? 'Das war Eure Mauer? Bis hier hat es gewackelt!' : 'Na? Steht das Kloster noch?']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was haltet Ihr von dem Tor?', zu: 'tor' },
        { t: 'Wie bekomme ich es zu?', wenn: L => torOffen(L) && !L.merke('pulver'), zu: 'pulver' },
        { t: 'Ich habe ein Fass von Euch genommen.', wenn: L => L.merke('pulver') && !L.merke('bresche'), einmal: true, tu: { gunst: { jost: 1 } }, zu: 'pulver_da' },
        { t: 'Was sucht Ihr hier wirklich?', einmal: true, zu: 'wirklich' },
        { t: 'Könnt Ihr diese Phiole prüfen?', wenn: phiole, zu: 'phiole' },
        { t: 'Ich muss weiter.', zu: 'ende' },
        { t: 'Eure Lunte ist zu kurz.', eigen: true, wenn: kann('handwerk'), einmal: true, tu: { gunst: { jost: 1 }, geben: { taler: 30, xp: 40 } }, zu: 'lunte' },
      ],
    },
    tor: { z: [['offen', 'Ein Dämon ist ein Problem mit Hörnern.'], ['hueften', 'Probleme kann man messen.'], ['weg', 'Der Zirkel will dasselbe wie ich. Das macht mir mehr Angst als das Tor.']], zu: 'nabe' },
    pulver: { z: [['offen', 'Gebt mir drei Fässer Pulver und eine Mauer, und es ist zu.'], ['zeigen', 'Eins steht dort drüben. Ich habe nichts gesehen.'], ['mahnen', 'Vom Friedhof aus ist die Klostermauer dünn. Nur leise ist es nicht.']], zu: 'nabe' },
    pulver_da: { z: [['nicken', 'Gut. Vom Friedhof aus, an der dünnen Mauer.'], ['mahnen', 'Lunte an, und dann lauft. Lauft wirklich.']], zu: 'nabe' },
    lunte: { z: [['hueften', 'Zu kurz? Die habe ich selbst …'], ['haende', 'Oh.'], ['anbieten', 'Die Hand hier gehört ab heute zur Hälfte Euch. Nehmt.']], zu: 'nabe' },
    wirklich: {
      z: [['weg', 'Die Werkstatt im Kloster. Bevor der Zirkel sie leer räumt.'], ['anbieten', 'Findet Ihr Pläne, denkt an mich.']],
      a: [
        { t: 'Ich denke an Euch.', tu: { gunst: { jost: 1 }, stufe: { archiv: 'gehoert' } }, zu: 'wirklich_ja' },
        { t: 'Solche Pläne gehören verbrannt.', tu: { gunst: { jost: -1 }, stufe: { archiv: 'gehoert' } }, zu: 'wirklich_nein' },
        { t: 'Ich verspreche nichts.', tu: { stufe: { archiv: 'gehoert' } }, zu: 'wirklich_offen' },
      ],
    },
    wirklich_ja: { z: [['nicken', 'Dann vergesse ich das mit dem Fass.']], zu: 'nabe' },
    wirklich_nein: { z: [['nein', 'Das sagen immer die, die sie nicht lesen können.']], zu: 'nabe' },
    wirklich_offen: { z: [['offen', 'Klug. Das Collegium verspricht auch nie etwas.']], zu: 'nabe' },
    phiole: {
      z: [['haende', 'Das bewegt sich. Von allein.'], ['nein', 'Davon gehen drei Stück im Lager um. Ich hielt es für Arznei.']],
      a: [
        { t: 'Behaltet sie. Findet heraus, was es ist.', tu: { nehmen: 'phiole', merke: ['verraeter', 'phiole_jost'], gunst: { jost: 1 }, ruf: { collegium: 1 }, chronik: 'Jost hat die Phiole. Im Lager gehen noch mehr davon um.' }, zu: 'phiole_da' },
        { t: 'Gebt sie mir zurück.', zu: 'nabe' },
      ],
    },
    phiole_da: { z: [['hueften', 'Ich fange mit einem langen Löffel an.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Bringt mir eine Mauer, und ich lege sie um.']] },
    danach: { z: [['offen', 'Drei Pfeiler, eine Mauer, kein Tor. Saubere Arbeit.']] },
  },
};

export const heiler = {
  name: 'Der Feldscher', rolle: 'Versorgt die Verwundeten',
  anfang: [[kennt('heiler'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { merke: 'kennt_heiler' }, z: [['haende', 'Wenn Ihr noch stehen könnt, seid Ihr nicht dran.']], zu: 'nabe' },
    wieder: { z: [['haende', L => L.merke('verwundeter_verraten') ? 'Sie haben ihn geholt, Euren Mann von der Eiche. Ich hatte ihn fast so weit.' : L.merke('verwundeter_geholt') && !L.merke('verwundeter_trinkt') ? 'Euer Mann von der Eiche lebt noch. Er sitzt gleich da drüben.' : 'Macht schnell. Hier warten welche.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Flickt mich zusammen.', immer: true, tu: { heilen: true }, zu: 'flicken' },
        { t: 'An der großen Eiche sitzt ein Verwundeter.', wenn: L => L.merke('verwundeter_gesehen') && !L.merke('verwundeter_geholt'), einmal: true,
          tu: L => ({ merke: 'verwundeter_geholt', gunst: { margarete: 1 }, geben: { xp: 60 }, chronik: L.merke('verwundeter_trinkt') ? 'Der Platz an der Eiche war leer, als der Feldscher kam.' : 'Der Verwundete von der Eiche liegt jetzt beim Feldscher.' }), zu: 'eiche' },
        { t: 'Wie steht es um die Leute?', zu: 'leute' },
        { t: 'Ist das hier Arznei?', wenn: phiole, zu: 'phiole' },
        { t: 'Habt Ihr etwas für den Weg?', wenn: L => L.ruf('rom') >= 2, einmal: true, tu: { geben: { trank: 2 } }, zu: 'weg' },
        { t: 'Ich halte Euch nicht auf.', zu: 'ende' },
        { t: 'Gebt mir eine Nadel. Ich helfe Euch.', eigen: true, wenn: kann('wunden'), einmal: true, tu: { geben: { trank: 1, xp: 40 } }, zu: 'nadel' },
      ],
    },
    flicken: { z: [['haende', 'Haltet still.'], ['nicken', 'Das hält. Fragt nicht, wie lange.']], zu: 'nabe' },
    weg: { z: [['anbieten', 'Für Euch schon. Der Feldherr zählt die Fässer, nicht die Fläschchen.']], zu: 'nabe' },
    nadel: { z: [['haende', 'Dann nehmt den da hinten. Er beißt.'], ['nicken', 'Saubere Naht. Hier, mein letzter Heiltrank.']], zu: 'nabe' },
    eiche: { z: [['nicken', 'Ich schicke zwei Mann mit einer Trage.']], zu: 'nabe' },
    leute: { z: [['senken', 'Sechzig seit gestern. Manche stehen wieder auf.'], ['haende', 'Wir binden den Toten jetzt die Hände.']], zu: 'nabe' },
    phiole: {
      z: [['nein', 'Das ist kein Heilmittel. Das ist ein Haken.'], ['anbieten', 'Gebt her. Ich vergrabe es tief.']],
      a: [
        { t: 'Vergrabt es.', tu: { nehmen: 'phiole', merke: 'phiole_weg', geben: { xp: 40 }, chronik: 'Der Feldscher hat die Phiole vergraben.' }, zu: 'phiole_da' },
        { t: 'Ich behalte sie.', zu: 'phiole_nein' },
      ],
    },
    phiole_da: { z: [['nicken', 'Klüger als die meisten hier.']], zu: 'nabe' },
    phiole_nein: { z: [['senken', 'Dann sehen wir uns wieder.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Kommt aufrecht zurück.']] },
  },
};

export const haendler = {
  name: 'Der Marketender', rolle: 'Handelt mit allem',
  anfang: [[kennt('haendler'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { merke: 'kennt_haendler' }, z: [['anbieten', 'Kommt näher! Krieg ist teuer, ich nicht.']], zu: 'nabe' },
    wieder: { z: [['anbieten', L => L.merke('torZu') ? 'Ihr lebt! Das ist gut fürs Geschäft.' : 'Zurück mit vollem Beutel, hoffe ich.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Zeigt mir Eure Ware.', wenn: L => L.dienste.markt, dann: 'markt' },
        { t: 'Geht das auch billiger?', wenn: L => L.dienste.markt && !L.merke('feilschen_gut'), probe: ['wille', 8], marke: 'feilschen', gut: 'billiger', schlecht: 'teurer' },
        { t: 'Was erzählt man sich?', zu: 'neues' },
        { t: 'Ein andermal.', zu: 'ende' },
        { t: 'Den Sack da kenne ich. Dem fehlt ein Besitzer.', eigen: true, wenn: L => L.dienste.markt && L.kann('strasse') && !L.merke('feilschen_gut'), einmal: true, tu: { merke: 'feilschen_gut' }, zu: 'ertappt' },
        ...spielAntworten,
      ],
    },
    ertappt: { z: [['weg', 'Nicht so laut!'], ['anbieten', 'Für alte Freunde mache ich natürlich andere Preise.']], zu: 'nabe' },
    ...spielKnoten,
    billiger: { tu: { merke: 'feilschen_gut' }, z: [['nein', 'Ihr ruiniert mich.'], ['nicken', 'Also gut. Aber sagt es nicht weiter.']], zu: 'nabe' },
    teurer: { tu: { merke: 'feilschen_schlecht' }, z: [['arme', 'Billiger? Für die Frage zahlt Ihr jetzt mehr.']], zu: 'nabe' },
    neues: { z: L => L.merke('verraeter')
      ? [['weg', 'Ein Mann in Kutte war hier. Vor drei Nächten.'], ['reden', 'Er hat nichts gekauft. Er hat verschenkt.']]
      : [['zeigen', 'Auf der Brücke stehen sich zwei Haufen gegenüber.'], ['offen', 'Ein falsches Wort, und sie schießen aufeinander statt auf die Toten.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Bleibt am Leben. Tote zahlen schlecht.']] },
  },
};

export const verwundeter = {
  name: 'Ein Verwundeter', rolle: 'Seine Farben sind nicht zu erkennen',
  anfang: [[kennt('verwundeter'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: ['kennt_verwundeter', 'verwundeter_gesehen'] },
      z: [['ruhig', 'Seid Ihr … von den Lebenden?'], ['nicken', 'Ein Mann in Kutte war hier. Er gab mir das da.'], ['senken', 'Es heilt, sagt er.']], zu: 'nabe',
    },
    wieder: { z: [['ruhig', L => L.merke('phiole_gefunden') ? 'Mir ist kalt. Aber ich bin noch ich.' : 'Ihr seid noch da …']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wer hat Euch so zugerichtet?', zu: 'wer' },
        { t: 'Zeigt mir das Siegel darauf.', wenn: L => !L.merke('phiole_gefunden'), probe: ['wille', 9], dazu: [['Zeichenkunde', 1, L => L.merke('zeichenkunde')]], marke: 'siegel', gut: 'siegel_gut', schlecht: 'siegel_schlecht' },
        { t: 'Her damit. Sofort.', wenn: L => !L.merke('phiole_gefunden'), probe: ['nah', 8], marke: 'her', gut: 'her_gut', schlecht: 'her_schlecht' },
        { t: 'Ich schicke Euch den Feldscher.', wenn: L => !L.merke('verwundeter_geholt'), zu: 'hilfe' },
        { t: 'Haltet durch.', zu: 'ende' },
        { t: 'Haltet still. Ich verbinde Euch.', eigen: true, wenn: L => L.kann('wunden') && !L.merke('phiole_gefunden'), einmal: true, tu: { merke: 'phiole_gefunden', geben: { sache: 'phiole', xp: 60 }, chronik: 'Du hast den Verwundeten verbunden. Er hat dir die Phiole überlassen.' }, zu: 'verband' },
      ],
    },
    wer: { z: [['senken', 'Hans. Er ist gestern gefallen.'], ['ruhig', 'Heute stand er vor mir.']], zu: 'nabe' },
    verband: { z: [['ruhig', 'Ihr habt warme Hände.'], ['weg', 'Nehmt das Fläschchen mit. Ich brauche es wohl nicht mehr.']], zu: 'nabe' },
    siegel_gut: {
      tu: { merke: ['phiole_gefunden', 'siegel_erkannt'], geben: { sache: 'phiole', xp: 60 }, chronik: 'Du hast das Siegel des Zirkels auf der Phiole erkannt.' },
      z: [['', 'Ein gehörnter Kopf im Kreis. Das schickt Euch der Zirkel.', 'du'], ['nein', 'Dann nehmt es weg. Bitte.']], zu: 'nabe',
    },
    siegel_schlecht: { z: [['', 'Das Wachs ist zu zerkratzt.', 'du'], ['ruhig', 'Es riecht nach Eisen. Und süß.']], zu: 'nabe' },
    her_gut: { tu: { merke: 'phiole_gefunden', geben: { sache: 'phiole' }, chronik: 'Du hast dem Verwundeten die Phiole abgenommen.' }, z: [['weg', 'Nehmt sie. Ich wollte ja gar nicht …']], zu: 'nabe' },
    her_schlecht: {
      tu: { merke: ['phiole_gefunden', 'verwundeter_trinkt'], chronik: 'Der Verwundete hat das Blut getrunken, bevor du es verhindern konntest.' },
      z: [['nein', 'Nein! Das ist meine!'], ['ruhig', '…'], ['nicken', 'Es wird warm. Ganz warm.']],
    },
    hilfe: { z: [['nicken', 'Sagt ihm, er soll sich beeilen.']] },
    ende: { z: [['senken', 'Leicht gesagt.']] },
  },
};

// Eine Stelle am Weg, kein Mensch: der Held spricht mit sich selbst
export const spuren = {
  name: 'Du', allein: true,
  anfang: ['erst'],
  knoten: {
    erst: {
      z: [['', 'Viele Füße. Und kaum Schuhe.', 'du']],
      a: [{ t: 'Spuren lesen', probe: ['fern', 8], dazu: [['Straßenwissen', 1, kann('strasse')]], marke: 'lesen', gut: 'gut', schlecht: 'schlecht' }, { t: 'Weitergehen', zu: null }],
    },
    gut: { tu: { merke: 'spuren_gut', geben: { xp: 40 } }, z: [['', 'Drei Leiber, gleich hinter der Biegung.', 'du'], ['', 'Sie haben mich nicht gehört.', 'du']] },
    schlecht: { z: [['', 'Zu zertreten. Ich weiß nur, dass sie nah sind.', 'du']] },
  },
};

// Kurze Sprüche als Untertitel, ohne Gespräch
export const WACHEN = {
  wache_westtor: L => L.merke('torZu') ? ['Die Säule ist weg. Wart Ihr das?'] : ['Da hinaus geht es zum Kloster. Heute kam von dort keiner zurück.', 'Auf dem Waldweg sind Spuren. Seht genau hin.'],
  wache_bote: () => ['Der Rottmeister lässt grüßen. Die Brücke hält.', 'Drüben stehen sie und zählen uns. Wir zählen zurück.'],
  stadtwache_gast: () => ['Sie haben Bier, wir haben Brot. Weiter habe ich nicht gedacht.', 'Wenn einer fragt: Ich bin gar nicht hier.'],
  wache_nord: L => L.merke('bruecke_auf') ? ['Auf der Brücke steht keiner mehr von uns. Ich horche trotzdem.'] : L.merke('bruecke_stadt', 'bruecke_fertig') ? ['Auf der Brücke hängt jetzt Grün. Ich sehe einfach nicht hin.'] : L.merke('bruecke_fertig') ? ['Ruhig auf der Brücke. Zum ersten Mal seit Wochen.'] : ['Hinter mir liegt die Brücke. Am anderen Ende steht die Stadtwache.', 'Wir reden nicht miteinander. Befehl.'],
  wache_sued: () => ['Nach Süden geht heute niemand. Befehl.', 'Fragt nicht mich. Fragt den Feldherrn.'],
};

// Was der Held beim Ankommen denkt, einmal je Feldzug
export const GEDANKEN = {
  1: L => L.merke('torZu') ? 'Das Lager steht noch. Immerhin.' : L.stufe('tor') ? null : 'Das Zelt mit den roten Fahnen. Da finde ich den Feldherrn.',
  2: () => 'Das Wasser ist wärmer, als es sein dürfte.',
  3: () => 'Offene Gräber. Und von innen geöffnet.',
  4: () => 'Hier haben einmal Mönche geschwiegen.',
  5: () => 'Leise. Hier unten trägt jeder Schritt.',
  6: () => 'Keine Schmiede baut so etwas für Menschen.',
  7: () => 'Drei Pfeiler. Fallen sie, fällt alles.',
  8: () => 'Zwei Fahnen auf einer Brücke. Und keiner sieht nach Norden.',
  9: () => 'Hinter jedem Fenster steht jemand.',
};
