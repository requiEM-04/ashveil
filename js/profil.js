// Profil: Zahlen über alle Feldzüge. Gezählt wird nach jedem Gefecht (meta.stat), gezeigt im Profilfenster.
import { CHARAKTERE, UNTER, UNTER_VON, OBER, OBER_REIHE } from './welt.js?v=2.12.0';
import { esc, zahl, icon } from './oberflaeche.js?v=2.12.0';

const heute = () => new Date().toISOString().slice(0, 10);
export function statVon(meta) {
  if (!meta.stat) meta.stat = {
    seit: heute(), gefechte: 0, wuerfe: 0, augen: [0, 0, 0, 0, 0, 0], krit: 0, patzer: 0, geschafft: 0,
    nieder: 0, schaden: 0, verluste: 0, gefallen: 0, remis: 0, serie: 0, besteSerie: 0, bestesGefecht: 0,
    taler: 0, blut: 0, runden: 0, bosse: 0, auftraege: 0, banden: {}, figuren: {}, held: null, verlauf: [],
  };
  if (!meta.stat.verlauf) meta.stat.verlauf = [];
  return meta.stat;
}

// Nach jedem echten Gefecht: Würfe, Treffer, Verluste, Beute, wer wie oft dabei war
export function statGefecht(meta, z, g, bericht) {
  const s = statVon(meta), meine = g.figuren.filter(f => f.team === 'a');
  const w = g.wstat;
  if (w) {
    s.wuerfe += w.wuerfe; s.krit += w.krit; s.patzer += w.patzer; s.geschafft += w.geschafft;
    w.augen.forEach((n, i) => { s.augen[i] += n; });
  }
  const nieder = meine.reduce((a, f) => a + (f.stat?.nieder || 0), 0);
  s.gefechte++;
  s.nieder += nieder;
  s.schaden += meine.reduce((a, f) => a + (f.stat?.schaden || 0), 0);
  s.verluste += meine.filter(f => f.nieder).length;
  s.gefallen += (bericht.verwundungen || []).filter(v => v.folge === 'tot').length;
  if (bericht.remis) s.remis++;
  s.serie = bericht.sieg ? s.serie + 1 : 0;
  s.besteSerie = Math.max(s.besteSerie, s.serie);
  s.bestesGefecht = Math.max(s.bestesGefecht, nieder);
  s.taler += bericht.taler || 0;
  s.blut += (bericht.blut || 0) + (bericht.auftraege || []).reduce((a, x) => a + (x.blut || 0), 0);
  s.auftraege += (bericht.auftraege || []).length;
  s.runden += g.runde || 0;
  if (bericht.art === 'boss' && bericht.sieg) s.bosse++;
  s.banden[z.unter] = (s.banden[z.unter] || 0) + 1;
  s.verlauf.push({ e: bericht.sieg ? 's' : bericht.remis ? 'r' : 'n', u: z.unter, n: nieder, a: bericht.art === 'boss' ? 'b' : bericht.art === 'elite' ? 'e' : '' });
  if (s.verlauf.length > 16) s.verlauf.splice(0, s.verlauf.length - 16);
  for (const f of meine) {
    const x = s.figuren[f.id] || (s.figuren[f.id] = { k: 0, n: 0 });
    x.k++; x.n += f.stat?.nieder || 0;
  }
  // Beste Klinge: wer in einem Feldzug die meisten Gegner niedergestreckt hat
  for (const m of z.bande) {
    const schl = z.seed + '|' + m.uid, h = s.held;
    if (!m.nieder || (h && h.schl !== schl && h.nieder >= m.nieder)) continue;
    s.held = { schl, name: m.name, id: m.id, ausr: { ...m.ausr }, unter: z.unter, nieder: m.nieder, kaempfe: m.kaempfe, stufe: m.stufe };
  }
}

const AUGE = [[], [[12, 12]], [[7, 7], [17, 17]], [[7, 7], [12, 12], [17, 17]], [[7, 7], [17, 7], [7, 17], [17, 17]], [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]], [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]]];
const augeSvg = n => `<svg class="pf-auge" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6"/>${AUGE[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2"/>`).join('')}</svg>`;
const prozent = (a, b) => b ? Math.round(a / b * 100) : 0;
const komma = (n, s = 2) => n.toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s });
const datum = iso => { try { return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; } };

// Würfelwerte: Verteilung der Augen, Schnitt, Doppel-Sechs und Doppel-Eins
export function wuerfelWerteHtml(s) {
  const summe = s.augen.reduce((a, n) => a + n, 0), max = Math.max(1, ...s.augen);
  const schnitt = summe ? s.augen.reduce((a, n, i) => a + n * (i + 1), 0) / summe : 0;
  const liebling = summe ? s.augen.indexOf(Math.max(...s.augen)) + 1 : 0;
  const glueck = summe ? (schnitt - 3.5) / 3.5 * 100 : 0;
  const balken = s.augen.map((n, i) => `<div class="pf-saeule${i + 1 === liebling ? ' liebling' : ''}" title="${zahl(n)}-mal die ${i + 1}">
      <span class="pf-anzahl">${summe ? zahl(n) : ''}</span><i style="--h:${summe ? Math.max(3, n / max * 100) : 3}%"></i>${augeSvg(i + 1)}</div>`).join('');
  return `<div class="pf-saeulen${summe ? '' : ' leer'}" role="img" aria-label="Wie oft welche Augenzahl fiel">${balken}${summe ? '' : '<p class="pf-leer">Noch keine Würfe gezählt. Ab dem nächsten Gefecht siehst du hier, wie deine Würfel fallen.</p>'}</div>
    <dl class="pf-werte">
      <div><dt>Würfe</dt><dd>${zahl(s.wuerfe)}</dd></div>
      <div title="Durchschnitt aller Würfel, 3,5 wäre genau das Mittel"><dt>Schnitt</dt><dd>${summe ? komma(schnitt) : '–'}${summe ? `<small class="${glueck >= 0 ? 'gut' : 'schlecht'}">${glueck >= 0 ? '+' : '−'}${komma(Math.abs(glueck), 1)} %</small>` : ''}</dd></div>
      <div><dt>Geschafft</dt><dd>${s.wuerfe ? prozent(s.geschafft, s.wuerfe) + ' %' : '–'}</dd></div>
      <div><dt>Doppel-Sechs</dt><dd>${zahl(s.krit)}</dd></div>
      <div><dt>Doppel-Eins</dt><dd>${zahl(s.patzer)}</dd></div>
      <div><dt>Glückszahl</dt><dd>${liebling || '–'}</dd></div>
    </dl>`;
}

// Bilanz in Kacheln
export function bilanzHtml(meta, s) {
  const k = (zahlTxt, name, unter = '', cls = '') => `<div class="pf-kachel ${cls}"><b>${zahlTxt}</b><span>${name}</span>${unter ? `<small>${unter}</small>` : ''}</div>`;
  const verloren = Math.max(0, meta.gefechte - meta.gewonnen - s.remis);
  return `<div class="pf-kacheln">
    ${k(zahl(meta.gefechte), 'Gefechte', meta.gefechte ? `${zahl(meta.gewonnen)} gewonnen, ${zahl(verloren)} verloren` : 'noch keines', 'gross')}
    ${k(meta.gefechte ? prozent(meta.gewonnen, meta.gefechte) + ' %' : '–', 'Siegquote', s.besteSerie ? `längste Serie ${s.besteSerie} Siege` : '', 'gross')}
    ${k(zahl(meta.feldzuege), meta.feldzuege === 1 ? 'Feldzug' : 'Feldzüge', meta.feldzuege ? `${zahl(meta.siege)} bis zum Ende` : '')}
    ${k(zahl(s.nieder), 'Gegner niedergestreckt', s.bestesGefecht ? `bestes Gefecht: ${s.bestesGefecht}` : '')}
    ${k(zahl(s.schaden), 'Schaden ausgeteilt', s.gefechte ? `${komma(s.schaden / s.gefechte, 1)} je Gefecht` : '')}
    ${k(zahl(s.gefallen), s.gefallen === 1 ? 'Gefallener' : 'Gefallene', s.verluste ? `${zahl(s.verluste)}-mal ging einer zu Boden` : '', 'blutig')}
    ${k(zahl(s.taler), 'Taler erbeutet', '', 'taler')}
    ${k(zahl(s.blut), 'Blutsteine gewonnen', '', 'blutstein')}
    ${k(zahl(s.auftraege), 'Aufträge erfüllt')}
    ${k(zahl(s.bosse), 'Endgegner bezwungen')}
    ${k(zahl(s.runden), 'Runden gespielt')}
    ${k(zahl(Object.keys(s.banden).length) + '<small>/12</small>', 'Banden geführt')}
  </div>`;
}

// Die beste Klinge und die Figur, die am häufigsten dabei war
export function heldenHtml(s) {
  const oft = Object.entries(s.figuren).sort((a, b) => b[1].k - a[1].k)[0];
  const h = s.held;
  const teile = [];
  if (h) teile.push(`<div class="pf-held"><canvas width="120" height="150" data-held></canvas><div><small>Beste Klinge</small><b>${esc(h.name)}</b>
    <span>${[h.name !== CHARAKTERE[h.id]?.name ? CHARAKTERE[h.id]?.name : '', UNTER[h.unter]?.name, h.stufe > 1 ? 'Stufe ' + h.stufe : ''].filter(Boolean).map(esc).join(' · ')}</span>
    <span class="pf-held-zahl">${icon('nieder')}${zahl(h.nieder)} Gegner in ${zahl(h.kaempfe)} ${h.kaempfe === 1 ? 'Gefecht' : 'Gefechten'}</span></div></div>`);
  if (oft) teile.push(`<div class="pf-oft"><small>Am häufigsten dabei</small><b>${esc(CHARAKTERE[oft[0]]?.name || oft[0])}</b><span>${zahl(oft[1].k)} ${oft[1].k === 1 ? 'Gefecht' : 'Gefechte'}, ${zahl(oft[1].n)} Gegner niedergestreckt</span></div>`);
  return teile.join('');
}

// Alle zwölf Banden mit Banner: gespielt, wie oft, mit Feldzug-Sieg
export function bandenHtml(meta, s) {
  return `<div class="pf-banden">${OBER_REIHE.flatMap(o => UNTER_VON[o].map(u => {
    const n = s.banden[u] || 0, sieg = !!meta.rubriken?.[u];
    return `<div class="pf-bande${n ? '' : ' nie'}${sieg ? ' sieg' : ''}" style="--farbe:${OBER[o].farbe};--akzent:${UNTER[u].akzent}" title="${esc(UNTER[u].name)} (${esc(OBER[o].name)})${sieg ? ': Feldzug bis zum Ende gewonnen' : ''}">
      <span class="pf-banner" style="background-image:url(bilder/banner/${u}.webp)"></span>
      <b>${esc(UNTER[u].name)}</b><span>${n ? `${zahl(n)} ${n === 1 ? 'Gefecht' : 'Gefechte'}` : 'noch nicht geführt'}</span>${sieg ? `<em>${icon('fertig')}Sieg</em>` : ''}</div>`;
  })).join('')}</div>`;
}

// Die letzten Gefechte als Reihe: Sieg, Niederlage, Unentschieden, darin die niedergestreckten Gegner
const ERGEBNIS = { s: 'Sieg', n: 'Niederlage', r: 'Unentschieden' };
export function verlaufHtml(s) {
  const v = s.verlauf || [];
  if (!v.length) return '<p class="hinweis">Noch kein Gefecht gezählt. Hier stehen bald deine letzten Gefechte.</p>';
  const siege = v.filter(x => x.e === 's').length;
  return `<div class="pf-verlauf">${v.map((x, i) => `<i class="${x.e}${x.a ? ' ' + x.a : ''}" style="--i:${i}" title="${ERGEBNIS[x.e]}${x.a === 'b' ? ' gegen den Endgegner' : x.a === 'e' ? ' gegen eine Elite' : ''}, ${esc(UNTER[x.u]?.name || '')}, ${x.n} Gegner niedergestreckt">${x.n}</i>`).join('')}</div>
    <p class="pf-verlauf-text">${siege} von ${v.length} gewonnen${s.serie > 1 ? `, gerade ${s.serie} Siege in Folge` : ''}</p>`;
}

export const seitHtml = s => s?.seit ? `Würfel, Treffer und Beute werden seit dem ${datum(s.seit)} gezählt.` : '';
