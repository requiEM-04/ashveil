// Spielt ganze Feldzüge durch: echte Karte, echte Gegner und Belohnungen, beide Seiten von der KI gespielt.
// Der Spieler kauft mit einer einfachen, vernünftigen Strategie ein (erst Leute bis zur Wunschgröße, dann Waffen, dann Schutz).
// Zeigt je Schritt die Siegquote, eigene und gegnerische Figuren und das Geld.
// Aufruf: node werkzeuge/test/feldzug-sim.mjs [feldzuege, Standard 24] [--seed n]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

if (isMainThread) {
  const arg = process.argv.slice(2), opt = (n, d) => { const i = arg.indexOf(n); return i >= 0 ? arg[i + 1] : d; };
  const N = +(arg.find(a => /^\d+$/.test(a)) || 24), SEED = +opt('--seed', 1);
  const { UNTER } = await import('../../js/welt.js');
  const unter = Object.keys(UNTER);
  const laeufe = Array.from({ length: N }, (_, i) => ({ unter: unter[i % unter.length], seed: SEED * 7777 + i * 131 + 5 }));
  const n = Math.max(1, Math.min(availableParallelism() - 1, 8)), teile = Array.from({ length: n }, (_, k) => laeufe.filter((_, j) => j % n === k));
  const start = Date.now();
  const erg = (await Promise.all(teile.map(t => new Promise((ok, nein) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { laeufe: t } });
    w.on('message', ok); w.on('error', nein);
  })))).flat();
  const fehler = erg.filter(e => e.fehler);
  for (const f of fehler) console.log('FEHLER', f.unter, f.fehler);
  const ok = erg.filter(e => !e.fehler), gef = ok.flatMap(e => e.gefechte);
  console.log(`${ok.length} Feldzüge, ${gef.length} Gefechte in ${((Date.now() - start) / 1000).toFixed(0)} s. Ganz gewonnen: ${ok.filter(e => e.sieg).length}, aufgegeben/verloren: ${ok.filter(e => e.ende === 'verloren').length}`);
  console.log('\nSchritt  Gefechte  Sieg   eigene  Gegner  Geld vorher  Budget');
  const proSchritt = {};
  for (const g of gef) (proSchritt[g.schritt] ??= []).push(g);
  const mw = (l, k) => (l.reduce((s, x) => s + x[k], 0) / l.length);
  for (const s of Object.keys(proSchritt).map(Number).sort((a, b) => a - b)) {
    const l = proSchritt[s];
    console.log(`${String(s).padStart(5)}    ${String(l.length).padStart(5)}   ${(100 * mw(l, 'sieg')).toFixed(0).padStart(3)}%   ${mw(l, 'eigene').toFixed(1).padStart(5)}   ${mw(l, 'gegner').toFixed(1).padStart(5)}   ${mw(l, 'geld').toFixed(0).padStart(8)}   ${mw(l, 'budget').toFixed(0).padStart(6)}`);
  }
  const art = {};
  for (const g of gef) (art[g.art] ??= []).push(g);
  console.log('\n' + Object.entries(art).map(([k, l]) => `${k} ${(100 * mw(l, 'sieg')).toFixed(0)}% (${l.length})`).join('  '));
  const boss = gef.filter(g => g.art === 'boss');
  for (const s of [5, 11, 17]) { const l = boss.filter(g => g.schritt === s); if (!l.length) continue; const erst = l.filter(g => g.versuch === 1); console.log(`Endgegner Schritt ${s}: erster Versuch ${(100 * mw(erst, 'sieg')).toFixed(0)}% (${erst.length}), eigene ${mw(erst, 'eigene').toFixed(1)} gg ${mw(erst, 'gegner').toFixed(1)}, Karte ${erst[0]?.karte}; alle Versuche ${(100 * mw(l, 'sieg')).toFixed(0)}% (${l.length})`); }
  const karten = {}; for (const g of gef.filter(g => g.art !== 'boss')) (karten[g.karte] ??= []).push(g);
  console.log('Karten (ohne Endgegner): ' + Object.entries(karten).map(([k, l]) => `${k} ${(100 * mw(l, 'sieg')).toFixed(0)}% (${l.length})`).join('  '));
  console.log(`Gesamt: ${(100 * mw(gef, 'sieg')).toFixed(0)}% gewonnen, Erster Kampf: ${(100 * mw(proSchritt[0] || proSchritt[1] || [], 'sieg')).toFixed(0)}%`);
} else {
  const W = await import('../../js/welt.js');
  const F = await import('../../js/feldzug.js');
  const { Gefecht } = await import('../../js/regeln.js');
  const { kiZug } = await import('../../js/ki.js');
  const { zuSchwer } = await import('../../js/klassen.js');
  const { AUSRUESTUNG, CHARAKTERE, listeVon, kostenVon, darfTragen, MAX_IM_KAMPF } = W;
  const out = [];
  // Wie groß soll die Bande sein? Am Anfang klein, später voll
  const wunsch = () => MAX_IM_KAMPF;
  const hauptwaffe = m => CHARAKTERE[m.id].klasse === 'schuetze' ? 'fern' : 'nah';
  const teile = (z, platz) => F.ladenListe(z).filter(i => i.platz === platz).sort((a, b) => a.taler - b.taler);
  // Ein brauchbares Teil für den Platz: das empfohlene, wenn es reicht, sonst das beste, das man sich leisten kann
  function teilFuer(z, m, platz, max) {
    const emp = CHARAKTERE[m.id].empfohlen[platz];
    if (emp && darfTragen(emp, z.ober, z.unter, CHARAKTERE[m.id].klasse) && AUSRUESTUNG[emp].taler <= max && F.passtZusammen(m, platz, emp)) return emp;
    const l = teile(z, platz).filter(i => i.taler <= max && F.passtZusammen(m, platz, i.id) && !(i.bew < 0) && !(platz === 'ruestung' && zuSchwer(CHARAKTERE[m.id], { ruestung: i.id })));
    if (!l.length) return null;
    const wert = i => (i.schaden || 0) * 2 + (i.wuerfel || 0) * 2 + (i.ruest || 0) * 3 + (i.wille || 0) + (i.panzerbrechend || 0) + (i.art ? 3 : 0) - (i.zweihand && m.ausr.zweit ? 4 : 0);
    return l.sort((a, b) => wert(b) - wert(a) || a.taler - b.taler)[0].id;
  }
  function einkaufen(z) {
    // Weg je nach Figur abwechselnd, danach immer das nächste Talent
    for (let n = 0; n < 12 && z.aufstiege.length; n++) { const a = z.aufstiege[0]; if (!F.aufsteigen(z, a.uid, a.art === 'weg' ? a.optionen[a.uid % a.optionen.length] : a.optionen[0])) z.aufstiege.shift(); }
    for (const m of z.bande) if (m.verwundet && z.taler >= F.HEILEN_KOSTEN) F.heilen(z, m.uid);
    // Leute: fehlende Klassen zuerst, Geld für eine Waffe übrig lassen
    const reihe = ['krieger', 'schuetze', 'berserker', 'schurke', 'heiler', 'magier', 'hexer', 'schuetze', 'berserker', 'schurke', 'krieger'];
    for (let n = 0; n < 4 && z.bande.length < wunsch(z); n++) {
      const da = kl => z.bande.filter(m => CHARAKTERE[m.id].klasse === kl).length;
      const liste = listeVon(z.unter).filter(id => CHARAKTERE[id].klasse !== 'anfuehrer' && !F.werbeGrenze(z, id));
      const kl = reihe.find((r, i) => da(r) < reihe.slice(0, i + 1).filter(x => x === r).length && liste.some(x => CHARAKTERE[x].klasse === r));
      const id = liste.find(x => CHARAKTERE[x].klasse === kl && kostenVon(x, z.unter).taler + 10 <= z.taler) || liste.filter(x => kostenVon(x, z.unter).taler + 10 <= z.taler).sort((a, b) => kostenVon(a, z.unter).taler - kostenVon(b, z.unter).taler)[0];
      if (!id) break;
      F.anwerben(z, id);
    }
    // Waffen für alle, dann Schutz, dann Hilfsmittel
    for (const platz of ['haupt', 'fern', 'ruestung', 'kopf', 'hilfs', 'zweit']) for (const m of z.bande) {
      const p = platz === 'haupt' ? hauptwaffe(m) : platz;
      if (m.ausr[p]) continue;
      if (p === 'fern' && hauptwaffe(m) !== 'fern' && CHARAKTERE[m.id].klasse !== 'anfuehrer') continue;
      const it = teilFuer(z, m, p, z.taler); if (it) F.anlegen(z, m.uid, it);
    }
    // Übriges Geld: Hauptwaffe auf die empfohlene heben
    for (const m of z.bande) { const p = hauptwaffe(m), emp = CHARAKTERE[m.id].empfohlen[p]; if (emp && m.ausr[p] !== emp && darfTragen(emp, z.ober, z.unter, CHARAKTERE[m.id].klasse) && AUSRUESTUNG[emp].taler <= z.taler) F.anlegen(z, m.uid, emp); }
    while (z.truhe.length) F.verkaufen(z, 0);
  }
  for (const l of workerData.laeufe) {
    try {
      const z = F.neuerFeldzug(l.unter, listeVon(l.unter)[0], l.seed);
      const gefechte = [];
      let zuege = 0;
      while (!z.ende && zuege++ < 80) {
        if (z.phase === 'lager') {
          einkaufen(z);
          const wege = F.erreichbar(z); if (!wege.length) break;
          F.knotenWaehlen(z, wege[(zuege * 7 + l.seed) % wege.length].id);
        } else if (z.phase === 'vorbereiten') {
          einkaufen(z);
          const uids = F.kaempfer(z).slice(0, MAX_IM_KAMPF).map(m => m.uid);
          if (!uids.length) { z.ende = { sieg: false }; break; }
          const kn = z.knoten, schritt = (z.akt - 1) * F.SCHRITTE + (z.karte.knoten.find(x => x.id === z.pos)?.schritt || 0);
          const bandeA = { unter: z.unter, name: '', mitglieder: z.bande.filter(m => uids.includes(m.uid)).map(m => ({ uid: m.uid, id: m.id, name: m.name, ausr: { ...m.ausr }, stufen: { ...m.stufen }, narben: { ...m.narben }, stufe: m.stufe || 1, talente: [...(m.talente || [])] })) };
          const g = new Gefecht({ seed: kn.seed, mission: kn.art === 'bergung' ? 'bergung' : kn.art === 'feldzeichen' ? 'stellung' : 'front', bandeA, bandeB: kn.gegner, karte: kn.karte });
          g.autoAufstellen('a'); g.autoAufstellen('b'); g.beginnen();
          let n = 0; while (!g.ende && n++ < 500) { if (!kiZug(g, g.amZug)) g.weiter(); }
          if (!g.ende) throw new Error('Gefecht hängt');
          const geld = z.taler + F.bandenWert(z);
          const versuch = gefechte.filter(x => x.schritt === schritt && x.art === kn.art).length + 1;
          gefechte.push({ schritt, versuch, karte: kn.karte, art: kn.art, sieg: g.ende.sieger === 'a' ? 1 : g.ende.sieger === 'b' ? 0 : 0.5, eigene: uids.length, gegner: kn.gegner.mitglieder.length, geld, budget: F.gegnerBudget(z, kn.art) });
          F.gefechtAuswerten(z, g);
        } else if (z.phase === 'lazarett') F.lazarettNutzen(z);
        else if (z.phase === 'ereignis') { if (!F.ereignisWaehlen(z, zuege % 2)) F.knotenFertig(z); if (z.phase === 'ereignis') F.knotenFertig(z); }
        else if (z.phase === 'haendler') F.knotenFertig(z);
        else break;
      }
      out.push({ unter: l.unter, sieg: !!z.ende?.sieg, ende: z.ende ? (z.ende.sieg ? 'sieg' : 'verloren') : 'offen', gefechte });
    } catch (e) { out.push({ unter: l.unter, fehler: e.stack.split('\n').slice(0, 3).join(' | ') }); }
  }
  parentPort.postMessage(out);
}
