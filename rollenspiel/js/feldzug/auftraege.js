// Die Aufträge (drei an der Elbfurt, danach je Akt weitere): Name, was gerade zu tun ist und die Schritte fürs Tagebuch. Der Stand steckt in den Merkern der Lage,
// hier wird er nur gelesen. Kein Auftrag ist Pflicht: wer am Feldherrn vorbei ins Kloster läuft, bekommt den Auftrag beim Ankommen.
const war = n => L => L.merke('besucht_' + n), ist = k => L => L.merke(k);

export const AUFTRAEGE = {
  // Dritter Akt (Kaltfjord), Auftakt im verschneiten Lager
  winter: {
    name: 'Die leeren Zelte', haupt: true,
    ziel: L => L.merke('besucht_21') ? null : L.merke('fjord_zusage') ? 'Brich am Reisewagen nach Norden auf' : L.merke('winter_gehoert') ? 'Geh zu Yahya an den Kartentisch' : L.merke('winter_lager') ? (L.merke('winter_zelt') ? (L.merke('kennt_ilka') && !L.merke('ilka_weg') ? 'Setz dich zu Ilka ans Lagerfeuer' : 'Frag Bruder Konrad, wohin sie gegangen sind') : 'Sieh in die offenen Zelte hinter dem Zelt des Feldherrn') : 'Kehr ins Lager an der Elbfurt zurück',
    schritte: [['Ins Lager zurückkehren', ist('winter_lager')], ['In die offenen Zelte sehen', ist('winter_zelt')], ['Hören, wohin alle gegangen sind', ist('winter_gehoert')], ['Yahyas Karte ansehen', ist('fjord_zusage')], ['In den Kaltfjord aufbrechen', war(21)]],
  },
  sperre: {
    name: 'Drei Feuer im Kaltfjord', haupt: true,
    ziel: L => L.merke('w21_bericht') ? null : L.merke('w21_sperre') ? 'Entscheide vor dem offenen Tor über die neun Wartenden' : 'Steig auf die Sperre und zünde die drei Leuchtfeuer an',
    schritte: [['Den Kaltfjord erreichen', war(21)], ['Die drei Leuchtfeuer anzünden und den Ansturm überstehen', ist('w21_sperre')], ['Über die neun Wartenden entscheiden', ist('w21_bericht')]],
  },
  anker: {
    name: 'Der Ankerplatz', haupt: true,
    ziel: L => L.merke('w22_bericht') ? null : L.merke('w22_feuer') ? (L.merke('w22_kerbholz') || !L.gesagt('hafen.ohne') ? 'Sprich mit Eskil am Hafenfeuer' : 'Sieh dich im Bootshaus um') : L.merke('w22_anker') ? 'Zünde das Leuchtfeuer auf dem Hafenkopf an' : 'Finde zwischen den Schiffen einen Weg zum Hafenbecken',
    schritte: [['Den Ankerplatz erreichen', war(22)], ['Den Ankerträger besiegen', ist('w22_anker')], ['Das Leuchtfeuer auf dem Hafenkopf anzünden', ist('w22_feuer')], ['Mit Eskil über das Kerbholz reden', ist('w22_bericht')]],
  },
  steig: {
    name: 'Der Rabenstieg', haupt: true,
    ziel: L => L.merke('w23_bericht') ? null : L.merke('w23_feuer') ? 'Entscheide mit Ragna oben am Feuer über den Steig' : L.merke('w23_waechterin') ? 'Zünde das Steigfeuer oben am Rabenfels an' : 'Steig durch Rinne, Sims und Eisfall hinauf zum Rabenfels',
    schritte: [['Den Rabenstieg erreichen', war(23)], ['Die Rabenwächterin besiegen', ist('w23_waechterin')], ['Das Steigfeuer anzünden', ist('w23_feuer')], ['Mit Ragna über den Steig entscheiden', ist('w23_bericht')]],
  },
  hof: {
    name: 'Der Küstenhof', haupt: true,
    ziel: L => L.merke('w24_bericht') ? null : L.merke('w24_entschieden') ? 'Zünde den Feuerkorb auf dem Glockenturm an' : L.merke('w24_mikkel') ? 'Sprich mit Mikkel am Brunnen' : L.merke('w24_glocke') ? 'Nimm dem Entfesselten die vier Eisenringe ab' : L.merke('w24_halle') ? 'Läute die Glocke auf dem Turm. Der Weg führt über die Dächer' : L.merke('w24_mitternacht') ? 'Bring die Nachtgänger in der Halle zum Schweigen. Feuer hält sie fern' : L.gesagt('hedda.erst') ? (['w24_kette', 'w24_betten', 'w24_kerben'].filter(m => L.merke(m)).length >= 2 ? 'Bleib bei Hedda in der Halle bis Mitternacht' : 'Sieh dich um: Schmiede, Betten, Kerbpfosten') : 'Geh in die Halle und finde heraus, wer hier das Sagen hat',
    schritte: [['Den Küstenhof erreichen', war(24)], ['Zwei Spuren finden', L => ['w24_kette', 'w24_betten', 'w24_kerben'].filter(m => L.merke(m)).length >= 2], ['Bis Mitternacht bleiben', ist('w24_mitternacht')], ['Den Entfesselten besiegen', ist('w24_mikkel')], ['Das Hoffeuer anzünden', ist('w24_feuer')]],
  },
  gaenge: {
    name: 'Die Felsgänge', haupt: true,
    ziel: L => L.merke('w25_bericht') ? null : L.merke('w25_zug') ? 'Zünde das Feuer im Felsfenster hoch über dem Fjord an' : L.eins('w25_letzter', 'w25_tafel') ? 'Geh hinter der Halle durch das Gitter in den Rundgang' : L.eins('w25_ring_gebrochen', 'w25_ring_gelassen', 'w25_haken') ? 'Folge dem Gang bis zum gefrorenen Wasserfall und steig hinauf' : 'Geh durch den Spalt in den Berg und sieh dir die Ringwand an',
    schritte: [['Die Felsgänge betreten', war(25)], ['Vor der Ringwand stehen', L => L.eins('w25_ring_gebrochen', 'w25_ring_gelassen', 'w25_haken')], ['Die Halle der Vorgänger finden', L => L.eins('w25_letzter', 'w25_tafel', 'w25_zug')], ['Den Kettenzug zum Stehen bringen', ist('w25_zug')], ['Das Feuer im Felsfenster anzünden', ist('w25_feuer')]],
  },
  steingang: {
    name: 'Der Steingang', haupt: true,
    ziel: L => L.merke('w26_bericht') ? null : L.merke('w26_tor') ? 'Sprich auf dem Eis mit Torunn darüber, was aus den Leuten wird' : L.merke('w26_kette') ? 'Knie dich zu der Stimme und bring sie dazu, die Kette loszulassen' : L.merke('besucht_26') ? 'Bring auf dem schwarzen Eis die lange Kette zum Reißen' : 'Steig in den Felsgängen an der Kette hinab zum Steingang',
    schritte: [['Den Steingang erreichen', war(26)], ['Die lange Kette besiegen', ist('w26_kette')], ['Das Tor schließen', ist('w26_tor')], ['Entscheiden, was aus den Leuten wird', ist('w26_bericht')]],
  },
  linie: {
    name: 'Zwei Feuer in einer Linie',
    ziel: L => L.merke('w22_feuer', 'w23_feuer') ? null : L.merke('w22_feuer') ? 'Zünde das zweite Leuchtfeuer oben am Rabenstieg an' : 'Zünde das Leuchtfeuer am Ankerplatz an',
    schritte: [['Das Hafenfeuer anzünden', ist('w22_feuer')], ['Das Feuer am Rabenstieg anzünden', ist('w23_feuer')]],
  },
  // Zweiter Akt (Wadi Zahir), steht oben: sobald er beginnt, geht er vor
  quelle: {
    name: 'Die alte Quelle', haupt: true,
    ziel: L => L.merke('w16_bericht') ? null : L.merke('w16_quelle') ? 'Entscheide im Vorhof, wem das Wasser gehört' : L.merke('besucht_16') ? 'Finde über das Dach einen Weg in die Zisterne und besiege den Siegelkoloss' : 'Geh hinter der Brücke hinauf zur alten Quelle',
    schritte: [['Zur alten Quelle gehen', war(16)], ['Den Siegelkoloss in der Zisterne besiegen', ist('w16_quelle')], ['Entscheiden, wem das Wasser gehört', ist('w16_bericht')]],
  },
  safra: {
    name: 'Die Brücke von Safra', haupt: true,
    ziel: L => L.merke('w15_bericht') ? null : L.merke('w15_bruecke') ? 'Entscheide auf der Brücke, was aus der Maske wird' : L.merke('w15_bruecke_hoerner') ? 'Besiege im Auge des Sturms die Fliegenmaske' : L.merke('besucht_15') ? 'Finde einen Weg auf die Brücke und zerschlag die drei Sturmhörner' : 'Geh hinter dem Hospiz zur Brücke von Safra',
    schritte: [['Zur Brücke gehen', war(15)], ['Die drei Sturmhörner zerschlagen', ist('w15_bruecke_hoerner')], ['Im Auge des Sturms die Fliegenmaske besiegen', ist('w15_bruecke')], ['Über die zerbrochene Maske entscheiden', ist('w15_bericht')]],
  },
  hospiz: {
    name: 'Das Hospiz von Safra', haupt: true,
    ziel: L => L.merke('w14_bericht') ? null : L.merke('w14_hospiz') ? 'Geh in die Kammer unter der großen Kuppel' : L.merke('w14_hospiz_saal') ? 'Besiege den Wasserträger im Hof' : L.merke('besucht_14') ? 'Finde einen Weg in den Krankensaal und zünde die vier Leuchter an' : 'Geh hinter den Schluchten zum Hospiz',
    schritte: [['Zum Hospiz gehen', war(14)], ['Die vier Leuchter im Krankensaal anzünden', ist('w14_hospiz_saal')], ['Den Wasserträger im Hof besiegen', ist('w14_hospiz_hof')], ['Über das Bruchstück des Schreins entscheiden', ist('w14_bericht')]],
  },
  schluchten: {
    name: 'Die trockenen Schluchten', haupt: true,
    ziel: L => L.merke('w13_bericht') ? null : L.merke('w13_schluchten') ? 'Entscheide im Talkessel über den Maskierten' : L.merke('besucht_13') ? 'Folge dem Maskierten durch die Schluchten' : 'Geh hinter der Speicherburg in die Schluchten',
    schritte: [['In die Schluchten gehen', war(13)], ['Den Wachsgießer im Talkessel besiegen', ist('w13_schluchten')], ['Über den Maskierten entscheiden', ist('w13_bericht')]],
  },
  gaerten: {
    name: 'Zwei Gärten, ein Kanal', haupt: true,
    ziel: L => L.merke('w12_bericht') ? null : L.merke('w12_gaerten') ? 'Schlichte den Streit am Wasserteiler' : L.merke('besucht_12') ? 'Öffne die drei Schieber' : 'Geh hinter dem Brunnen in die Palmengärten',
    schritte: [['In die Palmengärten gehen', war(12)], ['Die drei Schieber öffnen', ist('w12_gaerten')], ['Den Streit am Teiler schlichten', ist('w12_bericht')]],
  },
  brunnen: {
    name: 'Der erste Brunnen', haupt: true,
    ziel: L => L.merke('w11_bericht') ? null : L.merke('w11_brunnen') ? 'Sprich mit dem Wächter am Brunnen' : L.merke('besucht_11') ? 'Brich die drei Siegel am Brunnen' : L.merke('wadi_zusage') ? 'Brich am Reisewagen nach Süden auf' : 'Sprich mit Yahya am Kartentisch, er hat einen Brief aus dem Süden',
    schritte: [['Mit Yahya in den Süden reisen', war(11)], ['Die drei Siegel brechen', ist('w11_brunnen')], ['Dem Wächter Bescheid geben', ist('w11_bericht')]],
  },
  tor: {
    name: 'Das Tor im Kloster', haupt: true,
    ziel: L => L.merke('tor_bericht') ? null : L.merke('torZu') ? 'Berichte dem Feldherrn im Lager' : L.eins('besucht_7') ? 'Bringe die drei Pfeiler zum Einsturz'
      : L.eins('besucht_4', 'besucht_5', 'besucht_6') ? 'Finde den Weg zur Apsis' : L.merke('besucht_3') ? 'Finde einen Weg ins Kloster' : L.merke('besucht_2') ? 'Geh zum Friedhof' : 'Folge dem Waldweg zum Kloster',
    schritte: [
      ['Mit dem Feldherrn reden', L => L.eins('mit_heer', 'mit_stadt', 'allein')],
      ['Durch den Wald zur Furt', war(2)],
      ['Einen Weg ins Kloster finden', L => L.eins('besucht_4', 'besucht_5', 'besucht_6')],
      ['Das Tor unter den Mauern begraben', ist('torZu')],
      ['Ins Lager zurückkehren', ist('tor_bericht')],
    ],
  },
  bruecke: {
    name: 'Die Brücke',
    ziel: L => L.merke('bruecke_fertig') ? null : L.merke('besucht_8') ? 'Halte die Brücke' : 'Sieh auf der Brücke nach dem Rechten',
    schritte: [['Zur Brücke gehen', war(8)], ['Die Brücke halten', ist('bruecke_fertig')]],
  },
  archiv: {
    name: 'Das Archiv',
    ziel: L => L.merke('archiv_fertig') ? null : L.merke('archiv') ? (L.merke('torZu') ? 'Geh an den Kartentisch im Lager' : 'Erst das Tor, dann die Bücher') : 'Sichere die Bücher im Kloster',
    schritte: [['Die Bücher im Archiv sichern', ist('archiv')], ['Entscheiden, wer sie bekommt', ist('archiv_fertig')]],
  },
  sohn: {
    name: 'Der Sohn der Wachführerin',
    ziel: L => L.eins('w24_mikkel_frei', 'w24_mikkel_fort', 'w24_mikkel_tot') ? null : 'Finde Mikkel, er ging vor drei Wochen zum Küstenhof',
    schritte: [['Torunns Bitte anhören', L => !!L.stufe('sohn')], ['Mikkel finden', L => L.eins('w24_mikkel_frei', 'w24_mikkel_fort', 'w24_mikkel_tot')]],
  },
  // Die Heimsuchung (heim.js): kommt mit dem Ende eines Akts und bleibt, bis alles gebrochen ist, damit nach dem Schlussbild noch etwas zu tun ist
  blutmond: {
    name: 'Unter dem Blutmond',
    ziel: L => { const R = L.dienste.heim?.regionen() || [], o = R.find(r => r.da < r.von) || R.find(r => r.hoch < r.von); if (!R.length) return 'Brich die Heimsuchung (Tagebuch, Reisen)';
      return o && (o.da < o.von ? `Brich die Heimsuchung ${o.ort}: ${o.da} von ${o.von} Inseln (Tagebuch, Reisen)` : `Brich ${o.ort} auch den höchsten Rang: ${o.hoch} von ${o.von} Inseln (Tagebuch, Reisen)`); },
    schritte: L => [...(L.dienste.heim?.naechte().bis ? [L.dienste.heim.naechte()].map(N => [`Der Ruf der Nacht: ${N.zahl} von ${N.bis} Nächten gebrochen, dafür gibt es: ${N.beute}`, () => false]) : []), ...(L.dienste.heim?.regionen() || []).flatMap(r => [[`${r.name}: ${r.da} von ${r.von} Inseln gebrochen${r.erbe ? `, dafür gibt es: ${r.erbe}` : ''}`, () => r.da >= r.von], ...(r.da >= r.von ? [[`${r.name} im höchsten Rang: ${r.hoch} von ${r.von}`, () => r.hoch >= r.von]] : [])])],
  },
};
// Offene Aufträge zuerst, der Hauptauftrag oben: [{ id, name, haupt, ziel, schritte: [{ t, da }], fertig }]
export function liste(L) {
  return Object.entries(AUFTRAEGE).filter(([id]) => L.stufe(id)).map(([id, A]) => {
    const ziel = A.ziel(L); return { id, name: A.name, haupt: !!A.haupt, ziel, fertig: !ziel, schritte: (typeof A.schritte === 'function' ? A.schritte(L) : A.schritte).map(([t, da]) => ({ t, da: !!da(L) })) };
  }).sort((a, b) => a.fertig - b.fertig || b.haupt - a.haupt);
}
