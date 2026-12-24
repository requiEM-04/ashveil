// Das Wadi Zahir, Insel 13: die trockenen Schluchten. Der entkommene Maskierte flieht durch Klamm und Spalte bis in einen Talkessel, in dem das
// faule Wachs gegossen wird. ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: Grenzritter des Kaliphats sichern Pässe und
// Karawanenwege und verfolgen die Verantwortlichen; das Hospiz von Safra. Die Grenzritter und der Gefangene haben hier absichtlich keine Namen.
const fertig = L => L.merke('w13_bericht'), ritter = L => L.merke('w13_ritter');

export const yahya_schlucht = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[fertig, 'fertig'], [L => L.gesagt('yahya_schlucht.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_yahya', stufe: { schluchten: 'gehoert' } },
      z: [['zeigen', 'Hier ist er hinein. Fußspuren, und dazwischen Wachs. Er tropft.'], ['mahnen', 'Er kennt die Schluchten, Ihr nicht. Seht ab und zu nach oben.']], zu: 'nabe',
    },
    wieder: { z: [['weg', 'Bisher kam niemand heraus. Auch keine Ziege.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wohin führt die Schlucht?', zu: 'wohin', einmal: true },
        { t: 'Ist noch jemand dort drin?', zu: 'wer' },
        { t: 'Gibt es einen zweiten Weg?', zu: 'weg' },
        { t: 'Ich hole ihn mir.', zu: 'ende' },
      ],
    },
    wohin: { z: [['reden', 'In einen Talkessel. Dahinter geht es zum Hospiz von Safra und hinauf zur Quelle.'], ['senken', 'Wer dort sitzt, sitzt zwischen den Kranken und dem Wasser.']], zu: 'nabe' },
    wer: { z: [['reden', 'Zwei Grenzritter. Sie sind den Masken vor drei Tagen gefolgt.'], ['weg', 'Ihre Pferde sind zurückgekommen.']], zu: 'nabe' },
    weg: { z: [['nein', 'Für Ziegen. Unten ist es eng, oben ist es schmal, und dazwischen klettert man.'], ['hueften', 'Ich bin Übersetzer. Ich übersetze Euch das gern: Springt weit.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Dann warte ich hier. Jemand muss den Pferden erklären, warum es dauert.']] },
    fertig: { z: [['nicken', L => L.merke('w13_fuehrt') ? 'Er geht voraus und sieht sich dauernd um. Ich mag das nicht.' : L.merke('w13_frei') ? 'Er rennt noch. Hoffen wir, dass er redet, wenn er anhält.' : 'Das Wachs wird schon hart. Endlich riecht es hier nach nichts.'], ['zeigen', 'Der Weg zum Hospiz ist frei. Ich packe nur noch die Maske ein.']] },
  },
};

// ---------- Unten in der Spalte: zwei gefangene Grenzritter ----------
export const grenzritter = {
  name: 'Grenzritter', rolle: 'Seit drei Tagen gefesselt, seit zwei schlecht gelaunt',
  leute: { ritter: { name: 'Grenzritter', rolle: 'Kaliphat' }, ritter_wund: { name: 'Verletzter Grenzritter', rolle: 'Kaliphat' } },
  anfang: [[fertig, 'fertig'], [ritter, 'wieder'], 'erst'],
  knoten: {
    erst: { z: [['drohen', 'Kommt nur näher. Ich habe noch alle Zähne.', 'ritter'], ['nicken', 'Er trägt keine Maske. Lass ihm die Nase.', 'ritter_wund']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was ist Euch passiert?', zu: 'was', einmal: true },
        { t: 'Was machen die Masken hier?', zu: 'masken', einmal: true },
        { t: 'Haltet still, ich schneide Euch los.', zu: 'los' },
      ],
    },
    was: { z: [['reden', 'Wir sind ihnen vom Brunnen gefolgt. Dann kamen Steine, dann kamen sie.', 'ritter'], ['senken', 'Erst die Steine. Das war der bessere Teil.', 'ritter_wund']], zu: 'nabe' },
    masken: { z: [['weg', 'Sie gießen Wachs. Vier Kessel, Tag und Nacht.', 'ritter'], ['mahnen', 'Der sie anführt, trägt es am ganzen Leib. Kalt ist es hart wie Stein.', 'ritter_wund'], ['senken', 'Ich habe ihn getroffen. Die Kugel fiel einfach herunter.', 'ritter_wund']], zu: 'nabe' },
    los: {
      tu: { merke: 'w13_ritter', stufe: { schluchten: 'gehoert' }, ruf: { weisheit: 1 }, geben: { xp: 80 }, chronik: 'In der Spalte lagen zwei Grenzritter in Fesseln. Jetzt nicht mehr.' },
      z: [['hueften', 'Meine Finger. Da sind sie ja wieder.', 'ritter'], ['nicken', 'Mein Fuß ist hin. Mein Auge nicht. Gib mir die Muskete.', 'ritter_wund']],
      a: [{ t: 'Könnt Ihr mir am Kessel helfen?', zu: 'plan' }, { t: 'Geht nach Hause. Ihr habt genug getan.', zu: 'plan' }],
    },
    plan: { z: [['zeigen', 'Ihr geht unten hinein, wir gehen oben herum. Wenn es knallt, sind wir es.', 'ritter'], ['mahnen', 'Und das Wachs: Heiß wird es weich. Die Kessel stehen auf dünnen Stützen.', 'ritter_wund']] },
    wieder: { z: [['nicken', 'Wir sehen den ganzen Kessel von hier. Lockt ihn vor das Wachs.', 'ritter']] },
    fertig: { z: [['nicken', L => L.merke('w13_uebergeben') ? 'Er redet die ganze Zeit. Das ist seine Strafe und unsere.' : 'Zwei Pferde, zwei Ritter. Wir waren schon schlechter dran.', 'ritter']] },
  },
};

// ---------- Im Talkessel, wenn der Wachsgießer gefallen ist: Was wird aus dem Maskierten? ----------
const folge = (merke, chronik, geben, ruf = 1) => ({ merke: ['w13_bericht', merke], stufe: { schluchten: 'frei' }, ...(ruf ? { ruf: { weisheit: ruf } } : {}), geben, chronik });
export const urteil = {
  name: 'Im Talkessel', rolle: 'Der Maskierte gibt auf',
  leute: { yahya_wadi: { name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit' }, gefangener: { name: 'Der Maskierte', rolle: 'Ohne Maske' }, ritter: { name: 'Grenzritter', rolle: 'Kaliphat' } },
  anfang: [[ritter, 'mit'], 'ohne'],
  knoten: {
    ohne: { z: [['senken', 'Nicht das Wachs. Bitte. Ich habe nur getragen.', 'gefangener'], ['ruhig', 'Er lief, bis der Weg zu Ende war. Da stand dann ich.', 'yahya_wadi'], ['offen', 'Ihr habt ihn gejagt. Ihr entscheidet.', 'yahya_wadi']], zu: 'nabe' },
    mit: { z: [['senken', 'Nicht das Wachs. Bitte. Ich habe nur getragen.', 'gefangener'], ['drohen', 'Steine hast du getragen. Bis über meinen Kopf.', 'ritter'], ['offen', 'Ihr habt ihn gejagt. Ihr entscheidet, bevor er es tut.', 'yahya_wadi']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wer bringt Euch das Wachs?', zu: 'wachs', einmal: true, marke: 'wachs' },
        { t: 'Warum dient Ihr denen?', zu: 'warum', einmal: true, wenn: L => L.gesagt('urteil.wachs') },
        { t: 'Ein Gericht in Mersa soll über ihn urteilen.', zu: 'gericht', wenn: L => !ritter(L) },
        { t: 'Er führt uns zur Quelle. Danach ist er frei.', zu: 'fuehrt' },
        { t: 'Lauft. Und erzählt jedem, was Ihr hier gegossen habt.', zu: 'frei' },
        { t: 'Grenzritter, er gehört Euch.', wenn: ritter, zu: 'uebergeben' },
      ],
    },
    wachs: { z: [['weg', 'Einer kommt nachts. Er nimmt die Maske nie ab. Ich glaube, da ist nichts darunter.', 'gefangener'], ['senken', 'Er sagt, Durst ist geduldiger als jedes Heer.', 'gefangener'], ['ruhig', 'Das hat sich kein Hirte ausgedacht.', 'yahya_wadi']], zu: 'nabe' },
    warum: { z: [['senken', 'Unser Brunnen war der erste. Er sagte, wer ihm hilft, bekommt sauberes Wasser.', 'gefangener'], ['ruhig', 'Und? War es sauber?', 'yahya_wadi'], ['nein', 'Nur am ersten Tag.', 'gefangener']], zu: 'nabe' },
    gericht: { tu: folge('w13_gericht', 'In den Schluchten wurde das faule Wachs gegossen. Einer der Gießer steht dafür in Mersa vor Gericht.', { xp: 280, taler: 90 }, 2), z: [['nicken', 'Ein Richter. Zeugen. Ein Tisch. Wie schön das klingt, hier draußen.', 'yahya_wadi'], ['senken', 'Geben sie einem dort etwas zu trinken?', 'gefangener']], zu: 'schluss' },
    fuehrt: { tu: folge('w13_fuehrt', 'In den Schluchten wurde das faule Wachs gegossen. Einer der Gießer führt den Helden jetzt zur Quelle.', { xp: 280, taler: 80 }), z: [['reden', 'Zur Quelle? Dort war ich nur mit verbundenen Augen. Aber ich habe Schritte gezählt.', 'gefangener'], ['streng', 'Dann zählt laut.', 'yahya_wadi']], zu: 'schluss' },
    frei: { tu: folge('w13_frei', 'In den Schluchten wurde das faule Wachs gegossen. Einer der Gießer lief davon und erzählt es jedem.', { xp: 300, taler: 60 }), z: [['offen', 'Einfach so?', 'gefangener'], ['mahnen', 'Nicht einfach. Laut. In jeder Oase.', 'yahya_wadi']], zu: 'schluss' },
    uebergeben: { tu: folge('w13_uebergeben', 'In den Schluchten wurde das faule Wachs gegossen. Einer der Gießer ritt mit den Grenzrittern davon, gefesselt und quer.', { xp: 280, taler: 100 }, 2), z: [['hueften', 'Er reitet hinten. Quer.', 'ritter'], ['senken', 'Ich habe Angst vor Pferden.', 'gefangener'], ['nicken', 'Dann lernt er heute zwei Dinge.', 'yahya_wadi']], zu: 'schluss' },
    schluss: { z: [['zeigen', 'Hinter dem Kessel geht es zum Hospiz von Safra. Dort liegen die Kranken.', 'yahya_wadi'], ['mahnen', 'Der ohne Gesicht ist noch irgendwo da oben. Und er weiß jetzt, wie Ihr klettert.', 'yahya_wadi']] },
  },
};

// Gedanken des Helden, je einmal
export const GEDANKEN13 = {
  ankunft: 'Fels links, Fels rechts, und oben ein schmaler Streifen Himmel.',
  flucht1: 'Da läuft er.',
  sturz: 'Verschüttet. Im Spalt daneben klemmen Steine. Er ist hinaufgeklettert.',
  bogen: 'Er ist schon auf dem Bogen.',
  bruecke: 'Keine Brücke mehr. Aber drei Felsnadeln.',
  unten: 'Hier unten stöhnt jemand. Zwei.',
  frei: 'Sie sagen, die Stützen sind dünn.',
  kessel: 'Vier Kessel. Es riecht wie am Brunnen.',
  klar: 'Das war der, der gießt. Nicht der, der befiehlt.',
};
