// Auftakt zum dritten Akt: Der Held kommt aus dem Süden zurück, das Lager liegt im Schnee und ist halb leer. Die Zelte, Konrad, Ilka, Yahyas Karte, der Reisewagen
// und die Reise in den Kaltfjord. ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: Im Kaltfjord steht unter einem Steingang ein Höllentor,
// Küstenkrieger haben es einmal gestürmt. Dass Leute freiwillig dorthin gehen, die Zelte und der aufgebogene Ring sind erfunden.
// Die Knoten heißen anders als in Akt 1 (schnee_…), weil das Gedächtnis der Gespräche je Figur weiterläuft.
import { wohin } from './rat.js?v=n0.130';
import { NAMEN } from '../namen.js?v=n0.130';

const VE = NAMEN.veit, ES = NAMEN.eskil;
const nach = (L, o) => o[wohin(L) || 'ohne'];
export const ilkaDa = L => L.merke('kennt_ilka') && !L.merke('ilka_weg');   // nur wen man kennt und nicht fortgeschickt hat, der sitzt am Feuer
const gesehen = L => L.merke('winter_zelt');

// ---------- Die offenen Zelte ----------
export const zelt = {
  name: 'Du', allein: true,
  anfang: ['schnee'],
  knoten: {
    schnee: {
      tu: { merke: 'winter_zelt', geben: { xp: 60 }, stufe: { winter: 'zelte' } },
      z: [['', 'Drei Zelte, sechs Betten. Alle gemacht.', 'du'], ['', 'Die Stiefel stehen ordentlich daneben. Draußen liegt Schnee.', 'du'], ['', 'Auf einer Decke liegt ein Ring aus Eisen. Aufgebogen, gerade weit genug für eine Hand.', 'du']],
      a: [
        { t: 'Den Ring mitnehmen', tu: { merke: 'winter_ring' }, zu: 'schnee_mit' },
        { t: 'Den Ring liegen lassen', zu: 'schnee_da' },
      ],
    },
    schnee_mit: { z: [['', 'Er ist nicht kalt. Das sollte er aber sein.', 'du']] },
    schnee_da: { z: [['', 'Soll ihn holen, wer ihn vergessen hat.', 'du']] },
  },
};
// Hat der Held Ilka fortgeschickt, liegt hier kein Ring: Den hat Konrad an ihrem alten Platz gefunden
export const zeltLeer = {
  name: 'Du', allein: true,
  anfang: ['leer'],
  knoten: { leer: { tu: { merke: 'winter_zelt', geben: { xp: 60 }, stufe: { winter: 'zelte' } }, z: [['', 'Drei Zelte, sechs Betten. Alle gemacht.', 'du'], ['', 'Die Stiefel stehen ordentlich daneben. Draußen liegt Schnee.', 'du'], ['', 'Kein Blut, kein Streit. Sie haben sogar aufgeräumt.', 'du']] } },
};

// ---------- Ilka am Lagerfeuer ----------
export const ilka_winter = {
  name: 'Ilka', rolle: 'Überläuferin der Ersten Nacht',
  anfang: [[L => L.merke('fjord_zusage'), 'schnee_bereit'], [L => L.gesagt('ilka.schnee'), 'schnee_wieder'], 'schnee'],
  knoten: {
    schnee: {
      tu: { merke: 'winter_gehoert', stufe: { winter: 'gehoert' } },
      z: L => [...(L.merke('ilka_pakt') ? [['ruhig', 'Ihr habt gesagt, Ihr geht mit mir. Laut.'], ['mahnen', 'Jetzt ist es so weit.']] : [['ruhig', 'Setzt Euch. Ich verlange nichts.'], ['senken', 'Ich frage nur einmal.']]),
        ['zeigen', 'Das halbe Lager, in drei Wochen. Und keiner hat geschrien.']],
      zu: 'schnee_nabe',
    },
    schnee_wieder: { z: [['arme', 'Ihr rennt ja noch gar nicht nach Norden.']], zu: 'schnee_nabe' },
    schnee_nabe: {
      a: [
        { t: 'Wer hat sie geholt?', zu: 'schnee_wer' },
        { t: 'Was liegt da im Norden?', zu: 'schnee_wo' },
        { t: 'Was ist das für ein Ring?', wenn: gesehen, zu: 'schnee_ring' },
        { t: 'Dann gehe ich hin.', zu: 'schnee_ende' },
      ],
    },
    schnee_wer: { z: [['nein', 'Geholt? Niemand. Man hat sie eingeladen.'], ['reden', 'Nachts ruft eine Stimme, die man kennt. Sie fragt nur, ob einem kalt ist.'], ['senken', 'Und hier ist allen kalt.']], zu: 'schnee_nabe' },
    schnee_wo: { z: [['zeigen', 'Ein Fjord mit einem Hof. Dahinter ein Tor, das nie ganz zugeht.'], ['ruhig', 'Ich habe dort einmal gegessen. Es war warm, und alle waren nett.'], ['weg', 'Ich bin trotzdem gegangen. Fragt mich nicht, wie lange das gedauert hat.']], zu: 'schnee_nabe' },
    schnee_ring: { z: [['haende', L => L.merke('winter_ring') ? 'Gebt her. Nein. Behaltet ihn lieber, dann weiß ich, wo er ist.' : 'Lasst ihn liegen. So etwas nimmt man nicht einfach mit.'], ['ruhig', L => L.merke('ilka_pakt') ? 'Dieser war nicht für Euch. Eurer hängt woanders.' : 'Ihr habt keinen. Sorgt dafür, dass das so bleibt.']], zu: 'schnee_nabe' },
    schnee_ende: { z: L => [['nicken', L.merke('winter_yahya') ? 'Yahya hat den Weg. Ich habe nur den Grund.' : 'Fragt Yahya nach dem Weg. Er zeichnet, seit es schneit.'], ['ruhig', 'Ich gehe hinter Euch. Nicht neben Euch, dort kennt man mich.'], ...(L.merke('ilka_schutz') ? [['weg', 'Ihr habt mich nicht hängen lassen. Das vergesse ich nur, wenn Ihr es erwähnt.']] : [])] },
    schnee_bereit: { z: [['mahnen', 'Sagt dort oben nichts laut, was Ihr nicht meint.']] },
  },
};

// ---------- Bruder Konrad ----------
export const konrad_winter = {
  name: 'Bruder Konrad Asch', rolle: 'Ordensritter',
  anfang: [[L => L.gesagt('konrad.schnee'), 'schnee_wieder'], 'schnee'],
  knoten: {
    schnee: {
      tu: L => ({ merke: ilkaDa(L) ? 'kennt_konrad' : ['kennt_konrad', 'winter_gehoert'], stufe: { winter: 'gehoert' } }),
      z: L => [['streng', 'Dreißig Mann fehlen. Kein Alarm, kein Blut.'], ['senken', 'Sie haben sich abgemeldet. Bei mir. Höflich.'],
        ...(L.merke('ilka_weg') ? [['haende', 'Das hier lag im Wald, wo diese Ilka stand. Ein Ring, aufgebogen.'], ['ruhig', 'Daneben Spuren nach Norden. Barfuß.']]
          : ilkaDa(L) ? [['weg', 'Fragt die da am Feuer. Sie weiß mehr, als sie mir sagt.']]
            : [['zeigen', L.merke('winter_ring') ? 'Ihr habt den Ring aus dem Zelt? Ich fasse ihn nicht an.' : gesehen(L) ? 'Ihr habt den Ring im Zelt gesehen. Ich fasse ihn nicht an.' : 'Seht in die offenen Zelte. Da liegt etwas, das fasse ich nicht an.']])],
      zu: 'schnee_nabe',
    },
    schnee_wieder: { z: [['nicken', 'Heute hat sich noch keiner abgemeldet. Der Tag ist jung.']], zu: 'schnee_nabe' },
    schnee_nabe: {
      a: [
        { t: 'Warum habt Ihr sie nicht aufgehalten?', zu: 'schnee_halten', einmal: true },
        { t: 'Wohin sind sie gegangen?', zu: 'schnee_wohin' },
        { t: 'Fehlt Euch einer besonders?', zu: 'schnee_veit', einmal: true },
        { t: 'Ich gehe ihnen nach.', zu: 'schnee_ende' },
      ],
    },
    schnee_halten: { z: [['arme', 'Einen habe ich festgehalten. Er hat gelächelt und gesagt, ich sähe müde aus.'], ['senken', 'Da habe ich losgelassen. Es stimmte.']], zu: 'schnee_nabe' },
    schnee_wohin: { z: [['zeigen', 'Nach Norden, an die See. Dort nimmt sie ein Boot mit, sagen die Fischer.'], ['mahnen', 'Kaltfjord. Ein Tor, das Küstenkrieger einmal gestürmt haben. Man dachte, das hätte gereicht.']], zu: 'schnee_nabe' },
    schnee_veit: { tu: { merke: 'winter_veit' }, z: [['ruhig', `${VE.name}. Ein guter Mann. Er gab mir seinen Spieß, mit dem Griff voran.`], ['senken', 'Er schuldet mir noch eine Beichte. Falls Ihr ihn seht.']], zu: 'schnee_nabe' },
    schnee_ende: { z: L => [['nicken', 'Dann geht nicht allein dorthin, wo es warm ist.'], ...(L.merke('winter_yahya') ? [] : [['zeigen', 'Yahya sitzt am Kartentisch. Er schläft nicht, seit es schneit.']])] },
  },
};

// ---------- Kurze Sätze der anderen ----------
export const feldherr_winter = { name: 'Der Feldherr', rolle: 'Führt das Belagerungsheer', anfang: ['schnee'], knoten: { schnee: { z: [['streng', 'Wer jetzt noch geht, geht ohne Sold.'], ['weg', 'Das hat bisher keinen aufgehalten. Setzt mich davon in Kenntnis, wenn es einen aufhält.']] } } };
export const jost_winter = { name: 'Jost Wendel', rolle: 'Kanonier des Collegium Ballisticum', anfang: ['schnee'], knoten: { schnee: { z: [['offen', 'Schnee im Rohr. Wisst Ihr, was das heißt? Ich auch nicht. Das probiere ich morgen aus.'], ['ruhig', 'Drei Leute hatte ich an der Schlange. Jetzt bin ich alle drei.']] } } };

// ---------- Yahya am Kartentisch: der dritte Punkt ----------
const GABE = {   // wer die Bücher hat, gibt etwas mit; wer sie verbrannt oder im Kloster gelassen hat, bekommt nur einen Satz
  rom: { z: ['Das ist von Konrad. Geweihter Wein. Er gibt ihn Euch nicht selbst, Ihr kennt ihn.', 'Und aus Rom kam eine Zeile. Ein Tor hält, solange jemand es halten will.'], geben: { trank: 2 } },
  stadt: { z: ['Das ist von Margarete, frisch gedruckt. Drei Ringe, und darunter steht: Erst reden, dann schlagen.', 'Sie schwört, das sei kein Druckfehler. Und die Vorstadt hat gesammelt.'], geben: { taler: 120, trank: 1 } },
  weisheit: { z: ['Ich habe in den Büchern weitergelesen. Dort oben bindet nur, was man laut sagt.', 'Also sagt wenig. Und trinkt das hier, wenn Euch kalt wird.'], geben: { trank: 2 } },
  collegium: { z: ['Jost hat Euch etwas gebaut. Es ist eine Flasche.', 'Er sagt, es sei ein Geschütz. Ich habe nicht nachgefragt.'], geben: { trank: 2, taler: 40 } },
  geteilt: { z: ['Alle haben etwas in den Korb gelegt. Wein von Konrad, ein Blatt von Margarete, eine Flasche von Jost.', 'Von mir ist nur ein Satz. Dort oben bindet, was man laut sagt.'], geben: { trank: 2, taler: 60 } },
  feuer: { z: ['Ich würde Euch gern sagen, was Euch dort erwartet. Es stand auf Seite vierzig.'] },
  ohne: { z: ['Was Euch dort erwartet, steht in den Büchern im Kloster. Sie liegen jetzt unter dem Schnee.'] },
};
const WASSER = { w16_schluessel: 'Und zwei Krüge aus dem Wadi, einer von jeder Oase. Auf einen konnten sie sich nicht einigen.', w16_stiftung: 'Die Stiftung schickt Wasser aus der alten Quelle. Eine Rechnung lag nicht dabei.', w16_hospiz: 'Aus dem Hospiz kam ein Krug. Sie schlafen dort noch immer durch.' };
const wasser = L => Object.keys(WASSER).find(m => L.merke(m));

export const yahya_winter = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[L => L.merke('fjord_zusage'), 'schnee_bereit'], [L => L.gesagt('yahya.schnee'), 'schnee_wieder'], 'schnee'],
  knoten: {
    schnee: {
      tu: { merke: ['kennt_yahya', 'winter_yahya'], stufe: { winter: 'karte' } },
      z: [['anbieten', 'Seht her. Ein Tor im Norden, eine Quelle im Süden. Das wart Ihr.'], ['zeigen', 'Und hier oben der dritte Punkt. Der Kaltfjord.'],
        ['mahnen', L => L.merke('nicht_zufaellig') ? 'Nicht zufällig, das wussten wir schon. Jetzt weiß ich auch, dass es noch nicht vorbei ist.' : 'Zwei Punkte sind ein Weg. Drei sind eine Absicht.']],
      zu: 'schnee_frage',
    },
    schnee_wieder: { z: [['anbieten', 'Der Punkt ist noch da. Ich habe gehofft, er wäre ein Fleck.']], zu: 'schnee_frage' },
    schnee_frage: {
      a: [
        { t: 'Ich fahre hin.', zu: 'schnee_ja', tu: L => ({ merke: 'fjord_zusage', stufe: { winter: 'zusage' }, gunst: { yahya: 1 }, chronik: 'Das halbe Lager ist freiwillig nach Norden gegangen, in den Kaltfjord.' }) },
        { t: 'Was liegt dort?', zu: 'schnee_was', einmal: true },
        { t: 'Wie komme ich hin?', zu: 'schnee_wie', einmal: true },
        { t: 'Ich habe hier noch zu tun.', zu: 'schnee_spaeter' },
      ],
    },
    schnee_was: { z: [['reden', 'Ein Höllentor unter einem alten Steingang. Küstenkrieger haben davor alles zerstört, was zu zerstören war.'], ['senken', 'Das Tor selbst haben sie nicht zubekommen. Und jetzt gehen Leute hin, die niemand zwingt.']], zu: 'schnee_frage' },
    schnee_wie: { z: [['zeigen', 'Die Elbe hinunter bis zur Mündung, dann über die See.'], ['reden', `Dort wartet ein Lotse, ${ES.name}. Er hat nur gefragt, ob Ihr schwimmen könnt.`], ['ruhig', 'Ich habe ja gesagt. Ich hoffe, das stimmt.']], zu: 'schnee_frage' },
    schnee_spaeter: { z: [['nicken', 'Dann bringt es zu Ende. Der Schnee läuft Euch nicht weg. Leider.']] },
    schnee_ja: {
      tu: L => { const g = GABE[wohin(L) || 'ohne'].geben || {}, w = wasser(L), trank = (g.trank || 0) + (w ? w === 'w16_schluessel' ? 2 : 1 : 0); return trank || g.taler ? { geben: { ...(trank ? { trank } : {}), ...(g.taler ? { taler: g.taler } : {}) } } : {}; },
      z: L => { const g = GABE[wohin(L) || 'ohne'].z, w = wasser(L); return [['anbieten', g[0]], ...(g[1] ? [['ruhig', g[1]]] : []), ...(w ? [['haende', WASSER[w]]] : []), ['zeigen', 'Der Reisewagen steht an der Straße. Er bringt Euch bis zum Boot.']]; },
    },
    schnee_bereit: { z: [['zeigen', L => L.merke('besucht_21') ? 'Der Wagen fährt nach Norden, wann immer Ihr wollt. Er friert nur ungern.' : 'Der Reisewagen steht an der Straße, die Lichter sind schon an.'], ['ruhig', 'Ich komme nach. Vorher muss ich lesen, was man gegen Schnee anzieht.']] },
  },
};

// ---------- Nach dem dritten Akt: Es taut, und ein Teil ist zurück ----------
const taut = (name, rolle, z) => ({ name, rolle, anfang: ['taut'], knoten: { taut: { z } } });
export const konrad_taut = taut('Bruder Konrad Asch', 'Ordensritter', L => [['nicken', L.merke('w26_sueden') ? 'Elf haben sich zurückgemeldet. Die anderen sind im Süden. Sie schreiben, es sei zu warm.' : L.merke('w26_wacht') ? 'Elf haben sich zurückgemeldet. Die anderen stehen jetzt oben Wache. Freiwillig, sagen sie. Diesmal glaube ich es.' : 'Elf haben sich zurückgemeldet. Bei mir. Höflich.'],
  ...(L.gesagt('deserteur.konrad') ? [['ruhig', `Und ${VE.name} hat gebeichtet. Es ging um eine Fackel. Mehr sage ich nicht.`]] : L.merke('winter_veit') ? [['senken', `${VE.name} war nicht dabei. Ich halte ihm den Platz frei.`]] : [])]);
export const ilka_taut = taut('Ilka', 'Überläuferin der Ersten Nacht', L => [['ruhig', L.merke('ilka_pakt') ? 'Ihr habt gesagt, Ihr geht mit mir. Am Ende seid Ihr vorausgegangen.' : 'Ihr seid gegangen, ohne dass ich es zweimal sagen musste.'], ['zeigen', 'Setzt Euch. Diesmal verlange ich etwas. Es ist Suppe, und sie muss weg.']]);
export const yahya_taut = taut('Yahya ibn Rashid', 'Übersetzer der Häuser der Weisheit', [['anbieten', 'Drei Punkte. Ich habe sie schwarz ausgemalt, das hat mir gutgetan.'], ['zeigen', 'Zwei sind noch hell. Ich sage Euch erst wo, wenn Ihr geschlafen habt.']]);
export const feldherr_taut = taut('Der Feldherr', 'Führt das Belagerungsheer', [['streng', 'Man fragt mich wieder nach dem Sold. Daran merke ich, dass sie zurück sind.'], ['nicken', 'Das ist ein Dank. Gewöhnt Euch nicht daran.']]);

// ---------- Am Reisewagen, sobald es zwei Ziele gibt ----------
export const wagen = {
  name: 'Du', allein: true,
  anfang: ['wohin'],
  knoten: { wohin: { z: [['', 'Der Wagen ist beladen. Jetzt muss er nur noch wissen, wohin.', 'du']], a: [
    { t: 'Nach Norden, in den Kaltfjord', dann: 'reise_fjord', zu: null },
    { t: 'Nach Süden, ins Wadi Zahir', wenn: L => L.merke('wadi_zusage'), dann: 'reise_wadi', zu: null },
    { t: 'Noch nicht', zu: null },
  ] } },
};

// ---------- Reise über die Lore-Karte ----------
export const REISE_NORD = {
  'elbfurt-fjord': L => ({ ort: 'Von der Elbfurt in den Kaltfjord', titel: 'Nach Norden', zeilen: ['Die Elbe hinunter, bis man kein Ufer mehr sieht.', L.merke('besucht_21') ? `${ES.kurz} rudert. Er zählt die Schläge, nicht die Fahrten.` : `An der Mündung wartet ${ES.kurz}. Er fragt nicht, was du dort willst.`, 'Danach nur noch Wasser, und irgendwann Eis.'], ende: 'Dritter Akt' }),
  'fjord-elbfurt': L => ({ ort: 'Vom Kaltfjord an die Elbfurt', titel: 'Nach Süden', zeilen: ['Hinter dem Boot schließt sich das Eis.', L.merke('akt3_ende') ? 'An der Elbe taut es. Man hört es schon vom Wasser aus.' : 'Auch an der Elbe liegt noch Schnee.'], ende: 'Zurück an der Elbfurt' }),
};

// Gedanken des Helden, je einmal
export const GEDANKEN_NORD = {
  schnee: 'Schnee. Und zu wenig Rauch für so viele Zelte.',
  wagen: 'Alles ist gepackt. Und keiner fragt, ob ich zurückkomme.',
  taut: 'Es taut. Vor den leeren Zelten stehen wieder Stiefel.',
};
