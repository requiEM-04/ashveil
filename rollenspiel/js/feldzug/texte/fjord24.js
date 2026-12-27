// Der Kaltfjord, Insel 24: der Küstenhof. Ein Fest, an dem jeder willkommen ist, drei Spuren, ein Satz um Mitternacht, und danach ein Duell.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: der Küstenhof, die Kette, die das Tor offen hält, die Erste Nacht.
// Hedda, Mikkel und die Leute am Hof sind erfunden (namen.js). Der Satz „Ich gehe mit Euch“ kommt aus dem ersten Akt (Ilka auf dem Friedhof).
import { NAMEN } from '../namen.js?v=n0.132';
const { hedda: HE, mikkel: MI, veit: VE, aline: AL, berend: BE } = NAMEN, person = P => ({ name: P.name, rolle: P.rolle });
export const SPUREN = ['w24_kette', 'w24_betten', 'w24_kerben'];
const spuren = L => SPUREN.filter(m => L.merke(m)).length, genug = L => spuren(L) >= 2, fertig = L => L.merke('w24_bericht');

// ---------- Drei Spuren ----------
export const kette = {
  name: 'Du', allein: true, anfang: ['erst'],
  knoten: { erst: { tu: { merke: 'w24_kette', geben: { xp: 60 }, stufe: { hof: 'spur' } }, z: [['', 'Auf dem Amboss liegt ein Ring. Aufgebogen, so weit wie ein Handgelenk.', 'du'], ['', 'Daneben ein ganzer Haufen davon. Große und sehr kleine.', 'du'], ['', 'Hier werden keine Fesseln gemacht. Hier wird aus allen Fesseln eine einzige.', 'du']] } },
};
export const betten = {
  name: 'Du', allein: true, anfang: ['erst'],
  knoten: { erst: { tu: { merke: 'w24_betten', geben: { xp: 60 }, stufe: { hof: 'spur' } }, z: [['', 'Acht Betten. Alle gemacht, alle kalt. Unter dem Kissen liegt noch ein Brief.', 'du'], ['', '„Hier ist es warm. Kommt nach.“ Er wurde nie abgeschickt.', 'du']] } },
};
export const kerben = {
  name: 'Du', allein: true, anfang: ['erst'],
  knoten: { erst: { tu: { merke: 'w24_kerben', geben: { xp: 60 }, stufe: { hof: 'spur' } }, z: [['', 'Kerben, vom Boden bis über meinen Kopf. Eine für jeden, der ankam.', 'du'], ['', 'Wer geht, bekommt einen Strich quer darüber. So macht man das überall.', 'du'], ['', 'Ich suche eine Weile. Hier gibt es keinen einzigen Strich.', 'du']] } },
};

// ---------- Leute am Hof: Jeder hat einen Grund, der stimmt ----------
const konradFragt = L => L.merke('winter_veit') && !L.gesagt('deserteur.konrad');   // Konrad hat im Winterlager nach ihm gefragt (texte/nord.js)
export const deserteur = {
  ...person(VE), anfang: [[L => L.gesagt('deserteur.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: {}, z: [['ruhig', L => L.merke('besucht_8') || L.merke('bruecke_klar') ? 'Euch kenne ich. Elbfurt, die Brücke. Ich stand auf der falschen Hälfte.' : 'Ich war beim Heer vor Elbfurt. Bis zu der Sache mit der Brücke.'], ['weg', 'Drei Monate Sold stehen noch aus. Ich habe sie dem Feldherrn geschenkt.']], zu: 'nabe' },
    wieder: { z: [['ruhig', 'Setzt Euch. Hier zählt keiner die Stunden.']], zu: 'nabe' },
    nabe: { a: [{ t: 'Warum seid Ihr weggelaufen?', zu: 'warum', einmal: true }, { t: 'Was macht Ihr hier den ganzen Tag?', zu: 'tag', einmal: true }, { t: 'Wessen Betten sind das?', wenn: L => L.merke('w24_betten') && !konradFragt(L), zu: 'betten', einmal: true }, { t: 'Bruder Konrad fragt nach Euch.', wenn: konradFragt, zu: 'konrad', einmal: true }, { t: 'Bis später.', zu: null }] },
    konrad: { z: [['senken', 'Der Ritter. Er hat mich nicht aufgehalten.'], ['ruhig', 'Sagt ihm danke. Und dass ich ihm die Beichte noch schulde. Er merkt sich so etwas.']], zu: 'nabe' },
    warum: { z: [['senken', 'Man gab mir eine Fackel und zeigte auf ein Haus. Es war noch jemand drin.'], ['ruhig', 'Ich habe die Fackel in den Schnee gesteckt und bin gegangen. Bis hierher.']], zu: 'nabe' },
    tag: { z: [['reden', 'Holz hacken. Essen. Abends halten wir die Kette.'], ['nein', 'Nicht so. Wie eine Hand. Sie wird sogar warm.']], zu: 'nabe' },
    betten: { z: [['weg', 'Die sind schon hinaufgegangen.'], ['senken', 'Meins ist das dritte von links. Noch steht mein Krug daneben.']], zu: 'nabe' },
  },
};
export const weberin = {
  ...person(AL), anfang: [[L => L.gesagt('weberin.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: {}, z: [['reden', 'Ihr kommt aus dem Süden? Dann sagt mir nicht, wie es in der Stadt steht.'], ['senken', 'Ich habe dort gewebt. Im letzten Winter nur noch Leichentücher.']], zu: 'nabe' },
    wieder: { z: [['ruhig', 'Ich sitze gern hier. Es klopft niemand.']], zu: 'nabe' },
    nabe: { a: [{ t: 'Und dann seid Ihr gegangen?', zu: 'warum', einmal: true }, { t: 'Wisst Ihr, was am Ende dieser Kette hängt?', wenn: L => L.merke('w24_kette'), zu: 'kette', einmal: true }, { t: 'Geht mit mir hinunter zum Eis.', zu: 'mit', einmal: true }, { t: 'Gute Nacht.', zu: null }] },
    warum: { z: [['ruhig', 'Das letzte Tuch war so klein, dass ich es zweimal nachgemessen habe.'], ['weg', 'Danach wollte ich nur noch irgendwo sitzen, wo Licht brennt.']], zu: 'nabe' },
    kette: { z: [['weg', 'Ein Tor. Das sagt Hedda jedem, der fragt. Es fragt nur fast keiner.'], ['ruhig', 'Zu Hause hing ich an einem Webstuhl. Da hat auch keiner gefragt, was daraus wird.']], zu: 'nabe' },
    mit: { z: [['ruhig', 'Wohin denn? Sagt mir einen Ort, dann denke ich darüber nach.'], ['', 'Mir fällt so schnell keiner ein. Das ist das Schlimmste daran.', 'du']], zu: 'nabe' },
  },
};
export const koch = {
  ...person(BE), anfang: [[L => L.gesagt('koch.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: {}, z: [['anbieten', 'Suppe? Sagt ja. Sonst muss ich nachher so tun, als wäre ich nicht gekränkt.']], zu: 'nabe' },
    wieder: { z: [['anbieten', 'Noch einen Teller? Bezahlt wird hier nicht. Ich habe aufgehört, das zu erklären.']], zu: 'nabe' },
    nabe: { a: [{ t: 'Gern.', tu: { heilen: true }, zu: 'essen', einmal: true }, { t: 'Für wie viele kocht Ihr?', zu: 'viele', einmal: true }, { t: 'Kennt Ihr den Gießer aus dem Süden?', wenn: L => L.merke('w13_frei'), zu: 'giesser', einmal: true }, { t: 'Später vielleicht.', zu: null }] },
    essen: { z: [['nicken', 'Fisch, Gerste, ein Rest Speck. Und Zwiebeln, an denen hat sich noch keiner gestört.'], ['', 'Sie schmeckt gut. Das ist fast das Unheimlichste hier.', 'du']], zu: 'nabe' },
    viele: { z: [['reden', 'Für vierzig. Jeden Abend sind es vierzig.'], ['ruhig', 'Nur nicht dieselben. Ich frage nicht, ich spüle die Teller.']], zu: 'nabe' },
    giesser: { z: [['nicken', 'Von dem hat einer erzählt. Läuft durch die Oasen und warnt die Leute. Umsonst.'], ['weg', 'Seitdem schlafen hier zwei schlechter. Ich bin der eine.']], zu: 'nabe' },
  },
};
export const sohn = {
  ...person(MI), anfang: [[L => L.gesagt('mikkel.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { merke: 'kennt_mikkel' }, z: [['reden', 'Neu hier? Hängt den Mantel an den Haken. Keiner nimmt ihn weg.'], ['ruhig', 'Das war für mich das Schwerste. Ich habe drei Tage lang nachgesehen.']], zu: 'nabe' },
    wieder: { z: [['nicken', 'Wieder ich. Ich stehe gern draußen. Hier muss ich es nicht.']], zu: 'nabe' },
    nabe: { a: [{ t: 'Eure Mutter sucht Euch.', wenn: L => L.merke('kennt_torunn'), zu: 'mutter', einmal: true }, { t: 'Euer Platz auf der Wache ist frei.', wenn: L => L.merke('w21_versprochen') && L.gesagt('mikkel.mutter'), zu: 'platz', einmal: true }, { t: 'Woher habt Ihr die Ringe an den Armen?', zu: 'ringe', einmal: true }, { t: 'Ich sehe mich um.', zu: null }] },
    mutter: { tu: {}, z: [['weg', 'Hat sie Euch gesagt, warum ich gegangen bin?'], ['', L => L.merke('w21_wahrheit') ? 'Ein verbranntes Boot. Und ein Satz, den sie gern zurückhätte.' : 'Sie sagte, Ihr hattet Hunger.', 'du'], ['ruhig', L => L.merke('w21_wahrheit') ? 'Dann hat sie Euch mehr erzählt als mir.' : 'Hunger. Ja. So kann man das nennen.'], ['reden', 'Sagt ihr, hier schlafe ich nie wieder auf Wache.']], zu: 'nabe' },
    platz: { tu: { merke: 'w24_platz', geben: { xp: 40 } }, z: [['senken', 'Frei.'], ['', 'Er sieht lange zur Sperre hinüber. Man kann sie von hier gar nicht sehen.', 'du'], ['weg', 'Heute Nacht nicht. Heute Nacht darf ich ganz vorn stehen.']], zu: 'nabe' },
    ringe: { z: [['zeigen', 'Vier. Die meisten bekommen einen. Hedda sagt, ich halte mehr aus als andere.'], ['offen', 'Das hat vorher noch nie jemand gesagt.']], zu: 'nabe' },
  },
};

// ---------- Hedda, und der Satz um Mitternacht ----------
const nachher = { dann: 'mitternacht' };
export const erste = {
  ...person(HE), anfang: [[L => L.gesagt('hedda.erst') && genug(L) && !L.gesagt('hedda.weiss'), 'weiss'], [L => L.gesagt('hedda.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_hedda', stufe: { hof: 'gehoert' } },
      z: L => L.bande === 'lilith' ? [['offen', `${L.name || 'Da seid Ihr'}. Wir haben Euch früher erwartet.`], ['anbieten', 'Nehmt den Becher. Ihr wisst ja, wie das hier geht.']] : [['offen', 'Kommt ans Feuer. Ihr seht aus, als hättet Ihr eine Wand hinter Euch.'], ['anbieten', 'Nehmt den Becher. Hier fragt keiner, was Ihr getan habt.'], ['ruhig', 'Wollt Ihr es trotzdem sagen?']], zu: 'nabe',
    },
    wieder: { z: [['ruhig', L => genug(L) ? 'Bald ist Mitternacht. Bleibt Ihr?' : 'Seht Euch ruhig um. Wir schließen hier nichts ab.']], zu: 'nabe' },
    weiss: { tu: {}, z: [['nicken', 'Ihr habt Euch umgesehen. Gut. Die meisten tun das erst, wenn es ihnen einer verbietet.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wer seid Ihr alle?', zu: 'wer', einmal: true, wenn: L => !genug(L) },
        { t: 'Was wollt Ihr dafür?', zu: 'dafuer', einmal: true, wenn: L => !genug(L) },
        { t: 'Ihr haltet damit ein Höllentor offen.', zu: 'tor', einmal: true, wenn: genug },
        { t: 'Habt Ihr sie gezwungen?', zu: 'zwang', einmal: true, wenn: genug },
        { t: 'Ich bleibe bis Mitternacht.', zu: 'bereit', wenn: genug },
        { t: 'Ich sehe mich noch um.', zu: null },
      ],
    },
    wer: { z: [['zeigen', 'Leute, die irgendwo wegmussten. Ein Soldat, eine Weberin. Ich war Hebamme.'], ['ruhig', 'Man hat mir drei Kinder vorgeworfen, die nicht atmen wollten. Danach ging ich nach Norden.']], zu: 'nabe' },
    dafuer: { z: [['nein', 'Nichts. Man bleibt, solange man will.'], ['ruhig', 'Um Mitternacht sagen wir vier Worte. Wer mag, sagt sie mit.']], zu: 'nabe' },
    tor: { z: [['nicken', 'Ja.'], ['ruhig', 'Durch Eures kam der Krieg, durch das im Süden der Durst. Durch unseres kam jemand, der fragte, ob uns kalt ist.'], ['offen', 'Findet mir ein Tor in Eurer Welt, das für uns offen stand.']], zu: 'nabe' },
    zwang: { z: [['nein', 'Wir haben niemanden geholt. Wir haben nur Licht angelassen.']], zu: 'nabe' },
    bereit: {
      z: [['ruhig', 'Dann steht auf, wenn die anderen aufstehen. Niemand muss.'], ['', 'Vierzig Leute stehen auf. Keiner sieht den anderen an.', 'du'], ['reden', '„Ich gehe mit Euch.“'], ['', L => L.merke('ilka_pakt') ? 'Vier Worte. Ich habe sie schon einmal gesagt, auf einem Friedhof. Jetzt weiß ich, wo sie enden.' : 'Vierzig Stimmen, vier Worte. Dann sehen alle zu mir.', 'du']],
      a: [
        { t: '„Ich gehe mit Euch.“', wenn: L => !L.schwur('wacht'), tu: { merke: 'w24_gesagt', ruf: { nacht: 2 }, verderbnis: 1, chronik: 'Am Küstenhof hast du um Mitternacht mitgesprochen: Ich gehe mit Euch.' }, zu: 'gesagt', ...nachher },
        { t: 'Das verbietet mir mein Schwur.', eigen: true, wenn: L => L.schwur('wacht'), tu: { merke: 'w24_geschwiegen', chronik: 'Am Küstenhof hast du den Satz um Mitternacht nicht mitgesprochen.' }, zu: 'schwur', ...nachher },
        { t: 'Schweigen.', tu: { merke: 'w24_geschwiegen', chronik: 'Am Küstenhof hast du den Satz um Mitternacht nicht mitgesprochen.' }, zu: 'still', ...nachher },
        { t: 'Nein. Ihr dürft loslassen. Alle.', probe: ['wille', 10], dazu: [['Du hast die Ringe gesehen', 1, L => L.merke('w24_kette')], ['Du kennst die Betten', 1, L => L.merke('w24_betten')], ['Keine Kerbe ist gestrichen', 1, L => L.merke('w24_kerben')], ['Der Gießer hat schon geredet', 1, L => L.merke('w13_frei')]], marke: 'nein', gut: 'wirkt', schlecht: 'verhallt', ...nachher },
      ],
    },
    gesagt: { z: [['', 'Es geht leicht. Leichter, als es sollte.', 'du'], ['nicken', 'Dann ist die Kette heute ein Glied länger.'], ['ruhig', 'Erschreckt nicht. Es wird jetzt kurz dunkel.']] },
    schwur: { z: [['nicken', 'Ein Schwur. Auch eine Kette. Nur ohne Suppe.'], ['ruhig', 'Erschreckt nicht. Es wird jetzt kurz dunkel.']] },
    still: { z: [['nicken', 'Auch gut. Wer schweigt, hört wenigstens zu.'], ['ruhig', 'Erschreckt nicht. Es wird jetzt kurz dunkel.']] },
    wirkt: { tu: { merke: ['w24_widersprochen', 'w24_zwei'], geben: { xp: 160 }, ruf: { stadt: 1 }, chronik: 'Am Küstenhof hast du um Mitternacht widersprochen. Der Deserteur und die Weberin sind aufgestanden und gegangen.' }, z: [['', 'Eine Bank knarrt. Der Soldat steht auf, dann die Weberin. Sie nehmen ihre Mäntel.', 'du'], ['ruhig', 'Die Tür ist offen. Das war sie immer.'], ['weg', 'Für Euch wird es jetzt dunkel.']] },
    verhallt: { tu: { merke: 'w24_widersprochen', chronik: 'Am Küstenhof hast du um Mitternacht widersprochen. Keiner ist aufgestanden.' }, z: [['', 'Keiner rührt sich. Einer rückt den Löffel gerade.', 'du'], ['ruhig', 'Sie haben Euch gehört. Sie haben nur schon einmal jemandem geglaubt.'], ['weg', 'Für Euch wird es jetzt dunkel.']] },
  },
};

// ---------- Mikkel nach dem Duell ----------
const folge = (merke, chronik, geben, ruf = {}) => ({ merke: ['w24_entschieden', ...[].concat(merke)], stufe: { hof: 'duell' }, ruf, geben, chronik });
export const danach = {
  ...person(MI), anfang: [[L => L.merke('w24_mikkel_frei'), 'sitzt'], 'erst'],
  knoten: {
    erst: { tu: {}, z: [['senken', 'Ist das Schnee?'], ['', 'Er sieht seine Hände an, als hätte sie jemand hier liegen lassen.', 'du'], ['ruhig', L => L.gesagt('mikkel.erst') ? 'Euch kenne ich. Glaube ich. Hatten wir nicht über einen Mantel geredet?' : 'Wer seid Ihr? Und wer bin ich, wenn wir schon dabei sind?']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Ihr habt aufgehört, als ich aufgehört habe. Warum?', eigen: true, wenn: L => L.merke('w24_geschont') && !L.merke('w24_weiss'), zu: 'weiss' },
        { t: 'Wer gebunden war, wird nicht erschlagen. So lautet mein Schwur.', eigen: true, wenn: L => L.schwur('gnade') && !(L.merke('w24_geschont') && !L.merke('w24_weiss')), zu: 'frei' },
        { t: 'Haltet still. Ich nehme Euch die Reste der Ringe ab.', wenn: L => !L.schwur('gnade') || L.merke('w24_geschont') && !L.merke('w24_weiss'), zu: 'frei' },
        { t: 'Steht auf und geht. Wohin Ihr wollt.', zu: 'fort' },
        { t: 'Ihr würdet es wieder tun.', wenn: L => !L.schwur('gnade'), zu: 'tot_frage' },
      ],
    },
    weiss: { tu: { merke: 'w24_weiss', geben: { xp: 120 } }, z: [['offen', 'Da war eine Tür. Jemand hatte Licht angelassen, damit ich zurückfinde.'], ['', 'Das war nicht der Hof. Das war die Sperre.', 'du'], ['senken', 'Sie ist nicht aufgeblieben, um mich zu bestrafen. Oder?']], zu: 'nabe' },
    frei: { tu: folge('w24_mikkel_frei', 'Du hast Mikkel die Ringe abgenommen. Er lebt.', { xp: 560, taler: 120 }, { stadt: 1 }), z: [['', 'Vier Ringe, und unter jedem ist die Haut weiß und jung.', 'du'], ['ruhig', L => L.merke('w24_weiss') ? 'Ich weiß wieder, wie sie heißt. Torunn. Das reicht für den Weg.' : 'Ich weiß nicht, wo ich hinmuss. Aber es fühlt sich an, als wäre ich spät dran.'], ['nicken', 'Zündet Euer Feuer an. Ich bleibe solange beim Brunnen sitzen.']] },
    fort: { tu: folge('w24_mikkel_fort', 'Du hast Mikkel gehen lassen. Die Ringe trägt er noch.', { xp: 520, taler: 120 }), z: [['senken', 'Wohin geht man, wenn man nirgends herkommt?'], ['', 'Er wartet die Antwort nicht ab. Seine Spur führt nach Norden.', 'du']] },
    tot_frage: { z: [['ruhig', 'Das sagt Ihr so. Ich weiß nicht einmal, was.'], ['', 'Er hebt die Hände nicht. Das lässt sich nicht zurücknehmen.', 'du']], a: [{ t: 'Zuschlagen.', zu: 'tot' }, { t: 'Nein.', zu: 'nabe' }] },
    tot: { tu: folge('w24_mikkel_tot', 'Mikkel ist tot. Er wusste nicht mehr, wofür.', { xp: 520, taler: 160 }, { nacht: -1 }), z: [['senken', 'Sagt meiner Mutter…'], ['', 'Mehr kommt nicht. Es schneit weiter, als wäre nichts gewesen.', 'du']] },
    sitzt: { z: [['ruhig', L => fertig(L) ? 'Hört Ihr das? Sie singen. Ich kenne das Lied, und ich wünschte, ich täte es nicht.' : 'Ich habe die Hände in den Schnee gehalten. Sie tun weh. Das ist gut, oder?']] },
  },
};

export const GEDANKEN24 = {
  ankunft: 'Das Tor steht offen. Keine Wache, kein Riegel. Es riecht nach Brot.',
  leer: 'Niemand trägt hier eine Waffe. Außer mir.',
  kette: 'Diese Kette läuft über den ganzen Hof. Und keiner sieht sie an.',
  spur: 'Das passt nicht zu einem Fest. Es muss noch mehr davon geben.',
  genug: 'Das reicht. Hedda steht drinnen am Hochsitz.',
  dunkel: 'Alle weg. Die Suppe dampft noch.',
  tuer: 'Aus dem Dunkeln kommt etwas. Ein Herd, schnell.',
  hof: 'Das Nordtor ist zu. Aber da liegt Holz bis unter das Stalldach.',
  dach: 'Von hier oben sieht man, wie klein der Hof ist. Und wie lang die Kette.',
  turm: 'Eine Glocke. Wer hier läutet, wird gehört. Von allen.',
  kommt: 'Da unten steht jemand. Er hat auf die Glocke gewartet.',
  mikkel: L => L.merke('kennt_mikkel') ? 'Mikkel. Er sieht mich an und erkennt nichts.' : 'Ein Junge im Rock der Wache. Vier Ringe, und dahinter niemand.',
  frei: 'Er kniet. Der Schnee hört auf, unter ihm zu zittern.',
  korb: 'Oben auf dem Turm steht noch ein Feuerkorb.',
  feuer: 'Von Norden kommt Gesang. Sie sind alle dort oben, am Berg.',
};
// Was er sagt, wenn ein Ring bricht
export const RINGE24 = ['Wer… Halt. Halt, ich will das nicht.', 'Hat jemand das Licht angelassen?', 'Nicht zuschlagen. Bitte. Ich bin gleich wieder weg.'];
// Wer sich mit Dämonen eingelassen hat, hört sie auch hier
export const STIMME24 = L => L.merke('w24_gesagt') ? 'Du hast es laut gesagt. Ich habe es gehört.' : 'Alle haben geantwortet. Nur du nicht. Ich kann warten.';
