// Die drei Aufträge der Elbfurt: Name, was gerade zu tun ist und die Schritte fürs Tagebuch. Der Stand steckt in den Merkern der Lage,
// hier wird er nur gelesen. Kein Auftrag ist Pflicht: wer am Feldherrn vorbei ins Kloster läuft, bekommt den Auftrag beim Ankommen.
const war = n => L => L.merke('besucht_' + n), ist = k => L => L.merke(k);

export const AUFTRAEGE = {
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
};
// Offene Aufträge zuerst, der Hauptauftrag oben: [{ id, name, haupt, ziel, schritte: [{ t, da }], fertig }]
export function liste(L) {
  return Object.entries(AUFTRAEGE).filter(([id]) => L.stufe(id)).map(([id, A]) => {
    const ziel = A.ziel(L); return { id, name: A.name, haupt: !!A.haupt, ziel, fertig: !ziel, schritte: A.schritte.map(([t, da]) => ({ t, da: !!da(L) })) };
  }).sort((a, b) => a.fertig - b.fertig || b.haupt - a.haupt);
}
