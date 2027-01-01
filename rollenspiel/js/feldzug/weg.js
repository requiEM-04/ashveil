// Der Weg des Helden im Spiel: Stufen schalten Fähigkeiten frei, geben Talentpunkte und neue Fähigkeiten zum Tauschen (weg_daten.js).
// Hier liegen die Seiten „Fähigkeiten“ und „Weg“ der Heldtafel (Taste I), die Tafel beim Aufstieg und was davon im Kampf gilt
// (waffen.fk.gaben: zu, kit, Talente). Speicher (stand.js): Bereich „weg“ { alt, erste, kit: { klasse: { q: 1 } }, neu: ['q'] }, die
// Talente liegen wie bisher im Bereich „talente“ { wahl: { klasse: [je Zeile] } }.
// Helden von vor dem Umbau behalten alles: alt = Stufe, mit der sie herüberkamen. Ihre Tasten sind offen, ihre Talente zählen weiter.
import { bereich, sichern } from './stand.js?v=n0.136';
import { heldtafel } from './heldtafel.js?v=n0.136';
import { TALENTE, PLAETZE, WEGE, istGewaehlt, kostet, paar, aktive } from './talente_daten.js?v=n0.136';
import { PAD } from '../pad.js?v=n0.136';
import { HOECHSTE, BEIDE_AB, TAUSCH_AB, MEISTER, ZWEITE, abStufe, punkteBis, bringt, schritt } from './weg_daten.js?v=n0.136';
import { FAEHIG } from '../kampf/klassen.js?v=n0.136';
import { ZEICHEN } from '../kampf/anzeige.js?v=n0.136';
import { ZAUBER } from '../erschaffung/daten.js?v=n0.136';

const svg = d => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
const MAUS = '<path d="M9 13a7 7 0 0 1 14 0v7a7 7 0 0 1-14 0zM16 6v8M9 14h14"/><path class="voll" d="M10 13a6 6 0 0 1 5-6v6z"/>';
const BILD = {
  links: svg(MAUS), halten: svg(MAUS + '<path d="M4 22a13 13 0 0 0 6 7M28 22a13 13 0 0 1-6 7"/>'),
  punkt: svg('<path d="M16 5l3.200 7.800L27 16l-7.800 3.200L16 27l-3.200-7.800L5 16l7.800-3.200z"/>'),
  schloss: svg('<path d="M9 15h14v11H9zM12 15v-4a4 4 0 0 1 8 0v4M16 19v3"/>'),
};
const TASTE = { q: 'Q', e: 'E', r: 'R', f: 'F', links: 'Links', halten: 'Halten' }, NAME = { links: 'Angriff', halten: 'Aufladen' };
const REIHE = ['q', 'e', 'r', 'f', 'links', 'halten'];   // Reihenfolge auf der Tafel
// Die Ulti des Magiers je Element (die anderen sagen es selbst, klassen.js ULTI_WIRKUNG)
const ULTI_TEXT = { schwarzfeuer: 'Ein Schlund zieht alles zusammen und bricht auf', dunkelblitz: 'Ein Einschlag, der alle in der Nähe betäubt', pesthauch: 'Eine Wolke frisst sich 7 s durch alles darin',
  schwarzwasser: 'Eine Wasserwand reißt alle von den Füßen', grabeserde: 'Der Boden bricht ein und hält alle fest', blut: 'Unter dem roten Mond platzt jede Wunde auf' };
const ALLE = PLAETZE.length * 2, DAUER = 5.2;            // so viele Talente gibt es, so lange steht die Tafel beim Aufstieg (s)

export function weg(k) {
  const { waffen, zustand, anzeige } = k, fk = waffen.fk, gaben = fk.gaben, tafel = heldtafel(k), D = k.dienste;
  const test = !!k.test, erste = () => bereich('held').erste || 'q', gibt = () => !!TALENTE[waffen.klasse];
  const S = () => {
    let s = bereich('weg');
    // Zum ersten Mal hier: Wer schon gespielt hat, kommt von vor dem Umbau und behält alles. Ein neuer Held beginnt mit einer Fähigkeit
    if (!s.v || s.alt > zustand.stufe) { Object.assign(s, { v: 1, alt: zustand.stufe > 1 || zustand.xp > 0 ? zustand.stufe : 0, kit: {}, neu: [] }); sichern('weg'); }
    return s;
  };
  const talente = () => { const l = bereich('talente', { wahl: {} }).wahl[waffen.klasse] ||= []; for (let i = 0; i < PLAETZE.length; i++) l[i] ??= null; return l; };
  const tausch = () => S().kit[waffen.klasse] ||= {};
  const offen = t => test || (t === 'f' || 'qer'.includes(t) ? !!S().alt || zustand.stufe >= abStufe(t, erste()) : true);
  const zweite = t => (test || zustand.stufe >= TAUSCH_AB[t] ? ZWEITE[waffen.klasse]?.[t] || null : null);
  // Talentpunkte: ab Stufe 5 einer je Stufe. Früher gab es sie von Stufe 2 bis 7, wer so kam, hat mindestens so viele
  const gesamt = () => Math.min(ALLE, Math.max(punkteBis(zustand.stufe), S().alt ? Math.min(6, S().alt - 1) : 0));
  const frei = () => (gibt() ? Math.max(0, gesamt() - talente().reduce((n, w) => n + kostet(w), 0)) : 0);
  // Passt auf diese Taste noch ein Punkt? Erst eine Seite, spät im Weg auch die zweite
  const platzFuer = w => w === null || (w !== 2 && zustand.stufe >= BEIDE_AB);
  const ruhig = () => !waffen.imKampf?.();   // umgebaut wird nur, wenn gerade keiner angreift
  let klasse = null, stufe = 0, platz = null, gemeldet = zustand.stufe;

  // ---------- Was im Kampf gilt ----------
  const kit = () => Object.fromEntries(['q', 'e', 'r'].filter(t => tausch()[t] && zweite(t)).map(t => [t, zweite(t)]));
  const neu = () => {
    klasse = waffen.klasse; stufe = zustand.stufe;
    const zu = {}; for (const t of 'qerf') if (!offen(t)) zu[t] = abStufe(t, erste());
    gaben.wegSetzen({ zu, kit: gibt() ? kit() : {}, werte: stufe >= HOECHSTE ? MEISTER : {} });
    let rest = test ? ALLE : gesamt();                                     // mehr als er Punkte hat, zählt nie
    const l = gibt() ? talente().map(w => { const n = kostet(w); if (n > rest) return null; rest -= n; return w; }) : [];
    gaben.talenteSetzen(gibt() ? aktive(klasse, l, kit()) : []);
    tafel.neu();
  };
  const talentWaehlen = (i, j) => {
    const l = talente(), w = l[i];
    if (!ruhig()) return;
    if (w === 2) l[i] = 1 - j;                                             // beide: die angetippte Seite gibt ihren Punkt zurück
    else if (w === j) l[i] = null;
    else if (w === null) { if (!frei()) return; l[i] = j; }
    else l[i] = frei() && zustand.stufe >= BEIDE_AB ? 2 : j;                // andere Seite: dazu oder wechseln
    sichern('talente'); neu();
  };
  const tauschen = (t, n) => { if (!ruhig() || !zweite(t) || !!tausch()[t] === !!n) return; tausch()[t] = n ? 1 : 0; fk.cd[t] = Math.max(fk.cd[t], 1); sichern('weg'); neu(); };

  // ---------- Namen und Bilder ----------
  // Grundfähigkeit der Taste, auch wenn gerade getauscht ist (Magier: Zauber des Elements)
  const grund = t => { const war = gaben.kit; gaben.kit = {}; const f = (waffen.stand().faehig || []).find(x => x.k === t); gaben.kit = war; return f; };
  const text = (t, f) => f?.text || (fk.magier ? (t === 'f' ? ULTI_TEXT[waffen.element] : ZAUBER[waffen.element]?.['q-e'.indexOf(t) + 1]) : '') || '';
  const von = (t, id = null) => { const f = id ? FAEHIG[id] : grund(t); return { titel: (f?.titel || NAME[t] || '').split(' · ')[0], text: text(t, f), bild: ZEICHEN[f?.zeichen] || BILD[t] || '', abkling: id ? f.abkling : f?.ulti ? 0 : f?.max }; };
  const auf = t => von(t, 'qer'.includes(t) && tausch()[t] ? zweite(t) : null);
  const handy = () => !!globalThis.HANDY?.an;

  // ---------- Seite „Fähigkeiten“: links die Tasten, rechts, was darauf liegt ----------
  const nochZu = t => S().neu.includes(t);
  const seite = el => {
    if (!gibt()) { el.innerHTML = '<p class="ht-leer">Diese Klasse hat keinen Weg.</p>'; return; }
    const l = talente(), n = frei(), darf = ruhig();
    if (!platz || !REIHE.includes(platz)) platz = S().neu[0] || REIHE.find(t => offen(t) && n && platzFuer(l[PLAETZE.indexOf(t)])) || 'q';
    const t = platz, i = PLAETZE.indexOf(t), da = offen(t), F = auf(t), p = paar(klasse, i, kit()), z = zweite(t), w = l[i];
    if (nochZu(t)) { S().neu = S().neu.filter(x => x !== t); sichern('weg'); }
    const knopf = x => {
      const f = auf(x), zu = !offen(x), wx = l[PLAETZE.indexOf(x)], ruf = !zu && (nochZu(x) || (n > 0 && platzFuer(wx)));
      return `<button type="button" class="wg-taste${x === t ? ' an' : ''}${zu ? ' zu' : ''}${ruf ? ' offen' : ''}" data-t="${x}"><i>${f.bild}</i><span><b${f.titel.length > 11 ? ' class="lang"' : ''}>${f.titel}</b><small>${zu ? 'Stufe ' + abStufe(x, erste()) : '◆'.repeat(kostet(wx)) + '<u>' + '◆'.repeat(2 - kostet(wx)) + '</u>'}</small></span><kbd>${TASTE[x]}</kbd></button>`;
    };
    const wahl = id => { const f = von(t, id), an = !!id === !!(tausch()[t] && z); return `<button type="button" class="tl-karte wg-wahl${an ? ' an' : ''}" data-n="${id ? 1 : 0}"${darf || an ? '' : ' disabled'} aria-pressed="${an}"><i>${f.bild}</i><span><b>${f.titel}</b><small>${f.text}</small></span></button>`; };
    const talent = j => {
      const an = w === j || w === 2, kann = da && darf && (an || n > 0 || istGewaehlt(w));
      return `<button type="button" class="tl-karte${an ? ' an' : ''}${da && !an && n > 0 && platzFuer(w) ? ' offen' : ''}" data-i="${i}" data-j="${j}"${kann ? '' : ' disabled'} aria-pressed="${an}"><b>${p[j].titel}</b><small>${p[j].text}</small></button>`;
    };
    const kopf = `<div class="wg-titel"><i>${F.bild}</i><span><b>${F.titel}</b><small>${da ? F.text : `Lernst du auf Stufe ${abStufe(t, erste())}`}</small></span>${da && F.abkling ? `<em>${(Math.round(F.abkling * 10) / 10).toLocaleString('de-DE')} s</em>` : ''}</div>`;
    const taus = z ? `<h3>Auf der Taste</h3><div class="wg-paar">${wahl(null)}${wahl(z)}</div>` : TAUSCH_AB[t] && ZWEITE[klasse]?.[t] ? `<p class="wg-spaeter">${BILD.schloss}Zweite Fähigkeit ab Stufe ${TAUSCH_AB[t]}</p>` : '';
    el.innerHTML = `<div class="wg-blatt"><div class="wg-tasten">${REIHE.map(knopf).join('')}</div><div class="wg-feld">${z ? '' : kopf}${taus}`
      + `<h3 class="wg-wege"><span>${WEGE[klasse][0]}</span><em${n ? ' class="frei"' : ''}>${n ? (n > 1 ? n + ' Punkte frei' : 'ein Punkt frei') : gesamt() < ALLE ? 'Punkt ab Stufe ' + naechsterPunkt() : ''}</em><span>${WEGE[klasse][1]}</span></h3><div class="wg-paar">${talent(0)}${talent(1)}</div>`
      + `<p class="tl-hinweis">${!da ? 'Erst lernen, dann verbessern.' : !darf ? 'Im Kampf bleibt alles, wie es ist.' : w === 2 ? 'Beide Seiten gemeistert.' : istGewaehlt(w) ? (zustand.stufe >= BEIDE_AB && n ? 'Die andere Seite geht jetzt dazu.' : 'Umlernen kostet nichts.') : n ? 'Eine Seite wählen, wechseln geht jederzeit.' : 'Punkte lassen sich umsetzen: ein gewähltes Talent antippen.'}</p></div></div>`;
    el.querySelectorAll('.wg-taste').forEach(b => { b.onclick = () => { platz = b.dataset.t; tafel.zeigen(); }; });
    el.querySelectorAll('.wg-wahl').forEach(b => { b.onclick = () => tauschen(t, +b.dataset.n); });
    el.querySelectorAll('.tl-karte[data-j]').forEach(b => { b.onclick = () => talentWaehlen(+b.dataset.i, +b.dataset.j); });
  };
  const naechsterPunkt = () => { let s = zustand.stufe + 1; while (s < 20 && Math.min(ALLE, punkteBis(s)) <= gesamt()) s++; return s; };

  // ---------- Seite „Weg“: alle Stufen auf einen Blick ----------
  // Was die Stufe für diesen Helden Neues hat (wer von früher kommt, kann die ersten schon)
  const inhalt = n => bringt(n, waffen.klasse, erste()).map(b => (b.art === 'punkt' ? { ...b, titel: 'Talentpunkt', kurz: '', bild: BILD.punkt }
    : b.art === 'meister' ? { ...b, titel: 'Meister', kurz: 'Ulti lädt schneller', text: 'Deine Ulti lädt ein Viertel schneller', bild: auf('f').bild }
      : { ...b, ...von(b.taste, b.art === 'tausch' ? ZWEITE[waffen.klasse][b.taste] : null), kurz: b.art === 'ulti' ? 'Ulti' : b.art === 'tausch' ? 'Tauschen' : 'Fähigkeit' }));
  const wegSeite = el => {
    const s = zustand.stufe, anteil = Math.min(1, zustand.xp / zustand.noetig());
    el.innerHTML = `<div class="wg-weg">${Array.from({ length: HOECHSTE }, (_, i) => {
      const n = i + 1, l = inhalt(n), b = l[0], da = s >= n || (S().alt && b.art !== 'punkt' && b.art !== 'tausch' && b.art !== 'meister'), dran = n === s + 1;
      return `<div class="wg-stufe${da ? ' da' : ''}${dran ? ' dran' : ''}${b.art === 'punkt' ? ' nebenbei' : ''}"${dran ? ` style="--x:${anteil.toFixed(3)}"` : ''}><em>${n}</em><i>${b.bild}</i><b${b.titel.length > 11 ? ' class="lang"' : ''}>${b.titel}</b><small>${n === 1 ? 'dazu Angriff und Aufladen' : b.kurz + (l.length > 1 ? ', Talentpunkt' : '')}</small></div>`;
    }).join('')}</div><p class="tl-hinweis">${s < HOECHSTE ? `Noch ${Math.max(1, Math.ceil(zustand.noetig() - zustand.xp))} Erfahrung bis Stufe ${s + 1}.` : 'Meister deiner Klasse.'} Je weiter du kommst, desto mehr sieht man es dir an.</p>`;
  };

  // ---------- Tafel beim Aufstieg: was er gerade gelernt hat ----------
  const el = document.createElement('div'); el.id = 'gelernt'; el.hidden = true; document.body.append(el);
  let schlange = [], uhr = 0;
  const zeigen = b => {
    const taste = b.taste && !handy() ? `<kbd>${TASTE[b.taste]}</kbd>` : '', E = waffen.E?.kante || '#c9a96a';
    el.style.setProperty('--f', E); el.className = b.art;
    el.innerHTML = `<em>${b.kopf || 'Stufe ' + b.n}</em><i>${b.bild}</i><b>${b.titel}</b><p>${b.text || ''}</p><small>${b.fuss ? b.fuss : b.art === 'tausch' ? (handy() ? 'Tauschen: oben links' : PAD.worte('Tauschen: Taste I')) : b.art === 'ulti' ? 'Deine Ulti ist bereit' : b.art === 'meister' ? 'Das Ende des Wegs' : 'Neue Fähigkeit'}${taste}</small>`;
    el.hidden = false; void el.offsetWidth; el.classList.add('an'); uhr = DAUER; anzeige.meldungBis = performance.now() + DAUER * 1000;
    if (b.taste && b.art !== 'tausch') anzeige.erwacht(b.taste);
  };
  const aufstieg = () => {
    const alt = gemeldet, alles = !!S().alt, l = []; gemeldet = zustand.stufe; neu();
    for (let n = alt + 1; n <= zustand.stufe; n++) for (const b of inhalt(n)) {
      if (b.art === 'punkt' || ((b.art === 'faehigkeit' || b.art === 'ulti') && (alles || test))) continue;
      if (b.art === 'ulti') waffen.ulti = 1;                               // gleich ausprobieren
      if (b.art === 'tausch' && !S().neu.includes(b.taste)) { S().neu.push(b.taste); sichern('weg'); }
      l.push({ ...b, n });
    }
    tafel.neu();
    // Die Meldung schreibt start.js gleich danach: bei Neuem steht stattdessen die große Tafel, sonst nennt sie den Talentpunkt
    queueMicrotask(() => {
      if (l.length) { anzeige.meldungEl.classList.remove('an'); schlange.push(...l); }
      else if (frei()) anzeige.meldung({ text: 'Stufe ' + zustand.stufe, unter: handy() ? 'Talentpunkt: oben links' : 'Talentpunkt: Taste I' });
    });
    D.aussehen?.(zustand.stufe, schritt(zustand.stufe));
  };

  tafel.seite({ id: 'faehigkeiten', titel: 'Fähigkeiten', zeigen: seite, hinweis: () => (!gibt() ? '' : S().neu.length ? 'Neue Fähigkeit' : frei() ? 'Talentpunkt frei' : '') });
  tafel.seite({ id: 'weg', titel: 'Weg', zeigen: wegSeite });
  neu();
  D.weg = { schritt: () => schritt(zustand.stufe), neu };
  D.fund = b => { schlange.push({ art: 'fund', ...b }); };   // dieselbe Tafel für wichtige Funde (beutel.js): { kopf, bild, titel, text, fuss }
  return {
    schritt: (dt, spielt) => {
      if (waffen.klasse !== klasse || zustand.stufe !== stufe) { if (waffen.klasse !== klasse || zustand.stufe < stufe) gemeldet = zustand.stufe; neu(); }
      tafel.schritt(spielt);
      if (uhr > 0 && (uhr -= dt) <= 0) { el.classList.remove('an'); if (!schlange.length) setTimeout(() => { if (!el.classList.contains('an')) el.hidden = true; }, 500); }
      if (uhr <= 0 && schlange.length && spielt && !(schlange[0].art === 'fund' && performance.now() < (anzeige.meldungBis || 0))) zeigen(schlange.shift());   // ein Fund wartet, bis die Meldung vom Sieg weg ist
    },
    ereignis: ev => { if (ev === 'stufe' && zustand.stufe > gemeldet) aufstieg(); },
    pruef: { weg: { S, talente, frei, gesamt, offen, kit, inhalt } },
  };
}
