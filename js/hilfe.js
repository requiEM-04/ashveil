// Erklärungen im Gefecht: was ein Feld bewirkt, was ein Zug kann, und die Hinweise, die beim ersten Mal erscheinen.
// Alles kurz: ein Titel und wenige knappe Punkte statt Fließtext.
import { GELAENDE, GAS, waffeNah, waffeFern, abstand } from './regeln.js?v=2.13.0';
import { AUSRUESTUNG } from './welt.js?v=2.13.0';

// ---------- Felder ----------
const GELAENDE_PUNKTE = {
  frei: [],
  graben: ['Deckung: Wer hierauf schießt, würfelt mit einem Strafwürfel', 'Kostet 1 Bewegung'],
  krater: ['Deckung: Wer hierauf schießt, würfelt mit einem Strafwürfel', 'Kostet 1 Bewegung'],
  deckung: ['Deckung für alle darauf und direkt dahinter', 'Kostet 2 Bewegung'],
  draht: ['Kostet 2 Bewegung', 'Beim Betreten 1 Schaden, Rüstung hilft nicht'],
  wand: ['Nicht begehbar', 'Versperrt die Sicht'],
  grube: ['Nicht begehbar', 'Darüber hinweg kann man schießen'],
  bruecke: ['Der einzige Weg über die Grube', 'Kostet 1 Bewegung'],
  hoehe: ['Hinauf kostet 1 Bewegung extra', 'Von oben schießt man mit einem Bonuswürfel, von unten mit einem Strafwürfel', 'Nahkampf bergauf: ein Strafwürfel', 'Versperrt die Sicht zwischen zwei Feldern darunter'],
};
const GAS_PUNKTE = {
  chlor: 'Wer hier steht oder durchläuft, nimmt 2 Schaden, Rüstung hilft nicht',
  senf: 'Wer hier steht oder durchläuft, blutet 3 Runden lang',
  traenen: 'Wer hier steht oder durchläuft, ist geblendet: −2 Bewegung, ein Strafwürfel',
};
// Was auf dem Feld ist: { titel, art, punkte: [...] } oder null für ein leeres offenes Feld
export function feldInfo(g, c, r) {
  const feld = g.feld(c, r); if (!feld) return null;
  const gl = GELAENDE[feld.typ] || GELAENDE.frei, punkte = [...(GELAENDE_PUNKTE[feld.typ] || [])];
  let titel = gl.name;
  const st = g.stellungen?.find(s => s.c === c && s.r === r);
  if (st) {
    titel = 'Feldzeichen' + (feld.typ !== 'frei' ? ` (${gl.name})` : '');
    punkte.unshift(st.team === 'a' ? 'Gehört dir' : st.team === 'b' ? 'Gehört dem Gegner' : 'Gehört noch niemandem',
      'Wer am Rundenende mehr Leute darauf oder direkt daneben hat, nimmt es', 'Jedes gehaltene Feldzeichen bringt am Rundenende einen Punkt');
  }
  if (feld.kristall) { titel = 'Nachschubkiste' + (feld.typ !== 'frei' ? ` (${gl.name})` : ''); punkte.unshift('Drüberlaufen hebt sie auf', 'Wer am Ende mehr Kisten trägt, gewinnt, jede bringt Taler', 'Wer niedergestreckt wird, lässt seine Kisten fallen'); }
  if (feld.gas) punkte.push(`${GAS[feld.gas.art]?.name || 'Gas'}: ${GAS_PUNKTE[feld.gas.art] || 'wirkt beim Betreten'}`, `Zieht in ${feld.gas.runden} ${feld.gas.runden === 1 ? 'Runde' : 'Runden'} ab`);
  if (feld.rauch > 0) punkte.push('Rauch: versperrt die Sicht hindurch und hierher');
  if (g.front && g.phase === 'kampf') {
    const sp = Math.floor(c / 3), fr = g.front[sp];
    if (r === fr) punkte.push('Hier verläuft gerade eure Front in diesem Abschnitt');
  }
  const da = g.figurAuf(c, r, true);
  if (da) punkte.push(da.nieder ? `${da.name} liegt hier niedergestreckt` : `Hier steht ${da.name}`);
  if (!punkte.length) return null;
  return { titel, art: feld.typ, punkte };
}
// Ganz kurz für den Hinweis am Mauszeiger
export function feldKurz(g, c, r) {
  const feld = g.feld(c, r); if (!feld) return null;
  const t = [];
  if (g.stellungen?.some(s => s.c === c && s.r === r)) t.push('Feldzeichen');
  if (feld.kristall) t.push('Nachschubkiste');
  if (feld.typ !== 'frei') t.push(GELAENDE[feld.typ].name);
  if (feld.gas) t.push(GAS[feld.gas.art]?.name || 'Gas');
  if (feld.rauch > 0) t.push('Rauch');
  if (!t.length) return null;
  const kosten = GELAENDE[feld.typ].kosten;
  const was = GELAENDE[feld.typ].blockiert ? 'nicht begehbar' : GELAENDE[feld.typ].deckung ? 'Deckung' + (kosten > 1 ? `, ${kosten} Bewegung` : '') : feld.typ === 'draht' ? '2 Bewegung, 1 Schaden' : feld.typ === 'hoehe' ? 'schießt von oben besser' : '';
  return { titel: t.join(', '), was };
}

// ---------- Züge ----------
// Text für einen Aktionsknopf: was er macht und, wenn er gerade nicht geht, warum
// Was eine Fähigkeit kostet, kurz: „1 Kraft“, „3 Wut“, „frei“
export function kostenText(fa) { return !fa ? '' : fa.wut ? `${fa.wut} Wut` : fa.grund || !fa.kraft ? 'ohne Kraft' : `${fa.kraft} Kraft`; }
// Warum eine Fähigkeit gerade nicht geht (leer, wenn sie geht)
export function faehGrund(g, f, fa) {
  if (!fa) return 'Keine Fähigkeit.';
  if (f.marionette) return 'Eine Marionette kämpft nur im Nahkampf.';
  if (f.gebannt && !fa.grund && fa.id !== 'sig') return 'Gebannt: nur noch die eigene Fähigkeit.';
  if (!g.kosten(f, fa)) return fa.wut ? `Braucht ${fa.wut} Wut, hat ${f.wut || 0}.` : `Braucht ${fa.kraft} Kraft, hat noch ${f.kraft}.`;
  if (g.aktiv === f && !g.aktionFrei(f)) return 'Die Aktion ist schon verbraucht.';
  if (g.aktiv === f && !g.kannFaehigkeit(f, fa)) return 'Gerade kein passendes Ziel.';
  return '';
}
export function aktionInfo(g, f, id, faWahl = null) {
  const z = g.zustand || {}, bew = g.bewegung(f), nah = waffeNah(f), fern = waffeFern(f);
  const vz = v => (v >= 0 ? '+' : '−') + Math.abs(v);
  const fa = faWahl || g.faehListe(f).find(x => g.kannFaehigkeit(f, x)) || f.faeh?.[0], hilfs = AUSRUESTUNG[f.ausr.hilfs];
  switch (id) {
    case 'bewegen': return { text: `Bis zu ${bew} Felder weit. Danach bleibt die Aktion frei.${f.unter === 'grenzritter' ? ' Grenzritter lösen sich ohne Hieb aus dem Nahkampf.' : ''}`, grund: z.bewegt ? (z.gerannt ? 'Die Figur ist schon gerannt.' : 'Die Figur ist schon gelaufen.') : '' };
    case 'rennen': return { text: `Bis zu ${g.rennWeite(f)} Felder weit, und aus dem Nahkampf ohne Hieb. Geht nur als erster Zug und beendet ihn.`, grund: z.bewegt || z.aktion ? 'Nur als erster und einziger Zug der Figur.' : '' };
    case 'nah': return { text: `Angriff auf einen Gegner direkt neben dir: 2W6 ${vz(f.w.nah)}, nötig 7. ${nah.name}, ${nah.schaden ?? 2} Schaden. Nach mindestens 2 Feldern Laufen: Sturmangriff mit einem Bonuswürfel.`, grund: !g.aktionFrei(f) ? 'Die Aktion ist schon verbraucht.' : !g.nahZiele(f).length ? 'Kein Gegner direkt neben dir.' : '' };
    case 'fern': return { text: fern ? `Schuss auf einen Gegner in Sicht und bis ${g.reichweite(f, fern)} Felder weit: 2W6 ${vz(f.w.fern)}, nötig 7. ${fern.name}, ${fern.schaden ?? 2} Schaden. Deckung gibt einen Strafwürfel.` : 'Diese Figur hat keine Schusswaffe.', grund: !fern ? 'Keine Schusswaffe.' : !g.aktionFrei(f) ? 'Die Aktion ist schon verbraucht.' : !g.fernZiele(f).length ? 'Kein Gegner in Sicht und Reichweite.' : '' };
    case 'faehigkeit': return { text: fa ? `${fa.name} (${kostenText(fa)}): ${fa.text} Kraft: noch ${f.kraft} von ${f.kraftMax} für dieses Gefecht.` : '', grund: !g.aktionFrei(f) ? 'Die Aktion ist schon verbraucht.' : !g.kannFaehigkeit(f) ? (fa ? faehGrund(g, f, fa) || 'Gerade keine Fähigkeit möglich.' : 'Keine Fähigkeit.') : '' };
    case 'hilfs': return { text: hilfs ? `${hilfs.name}: ${hilfs.text || ''} Einmal pro Kampf.` : 'Diese Figur trägt kein Hilfsmittel.', grund: !hilfs ? 'Kein Hilfsmittel dabei.' : !f.hilfsFrei ? 'Schon verbraucht.' : !g.aktionFrei(f) ? 'Die Aktion ist schon verbraucht.' : !g.kannHilfs(f) ? 'Gerade kein passendes Ziel.' : '' };
    case 'deckung': return { text: 'Ducken: Bis die Figur wieder dran ist, würfelt jeder, der auf sie schießt, mit einem Strafwürfel. Kostet die Aktion.', grund: !g.aktionFrei(f) ? 'Die Aktion ist schon verbraucht.' : '' };
    case 'fertig': return { text: 'Die Figur ist für diese Runde fertig, der Gegner ist dran.', grund: '' };
  }
  return { text: '', grund: '' };
}

// ---------- Zustände einer Figur ----------
export function zustaende(f) {
  const z = [];
  const Z = {
    brand: ['brennt', 'Zu Beginn der Aktivierung 2 Schaden'], blutung: ['blutet', 'Zu Beginn der Aktivierung 1 Schaden'], seuche: ['Seuche', 'Zu Beginn der Aktivierung 1 Schaden'],
    genietet: ['festgenietet', 'Kann sich bei der nächsten Aktivierung nicht bewegen'], verwirrt: ['eingeschüchtert', 'Hat bei der nächsten Aktivierung keine Aktion'], traenen: ['geblendet', '−2 Bewegung und ein Strafwürfel'],
  };
  for (const [k, [t, tipp]] of Object.entries(Z)) if (f.z[k]) z.push({ t, tipp });
  if (f.z.glimmen) z.push({ t: 'glimmt', tipp: 'Zu Beginn der Aktivierung 1 Schaden' });
  if (f.z.deckung) z.push({ t: 'in Deckung', tipp: 'Wer auf sie schießt, würfelt mit einem Strafwürfel', gut: true });
  if (f.z.wall) z.push({ t: 'Schildwall', tipp: 'Nahkampf gegen sie mit einem Strafwürfel, +1 Rüstung', gut: true });
  if (f.z.schutz) z.push({ t: 'Schutzwort', tipp: '+1 Rüstung und gegen Kontrolle gefeit, bis der Heiler wieder dran ist', gut: true });
  if (f.z.unbeugsam) z.push({ t: 'unbeugsam', tipp: 'Fällt bis zur nächsten Aktivierung nicht unter 1 Leben', gut: true });
  if (f.z.verborgen) z.push({ t: 'verborgen', tipp: 'Nur aus höchstens 2 Feldern angreifbar. Der nächste Angriff ist ein Hinterhalt.', gut: true });
  if (f.z.pakt) z.push({ t: 'Pakt', tipp: 'Fähigkeiten kosten bis Rundenende keine Kraft, jede gibt 1 Verderbnis', gut: true });
  if (f.z.markiert) z.push({ t: 'markiert', tipp: 'Die Gegner schießen bis Rundenende mit +1 Würfel auf sie' });
  if (f.z.erkannt) z.push({ t: 'aufgedeckt', tipp: 'Die Gegner greifen sie bis Rundenende mit +1 Würfel an' });
  if (f.konserve) z.push({ t: 'Blutkonserve', tipp: `Bis Gefechtsende −${f.konserve} Wille` });
  if (f.marionette) z.push({ t: 'Marionette', tipp: 'Ein bewegter Leib: nur Nahkampf, fällt nach 2 Runden wieder' });
  if (f.z.fluch) z.push({ t: 'verflucht', tipp: `Würfelt noch ${f.z.fluch} Aktivierungen mit −1 auf alles` });
  if (f.z.gefordert) z.push({ t: 'herausgefordert', tipp: 'Muss bei der nächsten Aktivierung den Herausforderer angreifen oder auf ihn zugehen' });
  if (f.gebannt) z.push({ t: 'gebannt', tipp: 'Kann in diesem Gefecht nur noch die eigene Fähigkeit nutzen' });
  if (f.buff.schaden) z.push({ t: 'übermenschlich', tipp: `Bis Rundenende +${f.buff.schaden} Schaden im Nahkampf`, gut: true });
  if (f.buff.alle || f.buff.nah || f.buff.fern || f.buff.bew) z.push({ t: 'gestärkt', tipp: 'Bonus bis Rundenende', gut: true });
  if (f.kristalle) z.push({ t: `${f.kristalle} ${f.kristalle === 1 ? 'Kiste' : 'Kisten'}`, tipp: 'Lässt sie fallen, wenn sie niedergestreckt wird', gut: true });
  if (f.aktiviert) z.push({ t: 'war schon dran', tipp: 'Kommt erst nächste Runde wieder', gut: true });
  if (f.nieder) z.push({ t: 'niedergestreckt', tipp: 'Liegt am Boden' });
  return z;
}

// ---------- Hinweise beim ersten Mal ----------
// Jeder Hinweis erscheint einmal (gemerkt im Browser). In den Einstellungen lassen sie sich aus- und wieder einschalten.
const SPEICHER = 'wisp.hinweise';
const gesehenLesen = () => { try { return new Set(JSON.parse(localStorage.getItem(SPEICHER) || '[]')); } catch { return new Set(); } };
export function hinweisGesehen(id) { const s = gesehenLesen(); s.add(id); try { localStorage.setItem(SPEICHER, JSON.stringify([...s])); } catch { /* egal */ } }
export function hinweiseZuruecksetzen() { try { localStorage.removeItem(SPEICHER); } catch { /* egal */ } }

const felderVon = (g, test) => { const out = []; for (let r = 0; r < g.felder.length; r++) for (let c = 0; c < g.felder[r].length; c++) if (test(g.felder[r][c], c, r)) out.push([c, r]); return out; };
const GELAENDE_HINWEIS = {
  graben: ['Gräben', 'Wer im Graben steht, ist gegen Beschuss in Deckung: Der Schütze würfelt mit einem Strafwürfel.'],
  krater: ['Krater', 'Wie ein Graben: Deckung gegen Beschuss.'],
  deckung: ['Sandsäcke', 'Deckung für alle darauf und direkt dahinter. Hineinsteigen kostet 2 Bewegung.'],
  draht: ['Stacheldraht', 'Kostet 2 Bewegung und beim Betreten 1 Leben. Besser außen herum.'],
  wand: ['Mauern', 'Kein Durchkommen und keine Sicht. Gut, um sich vor Schützen zu verstecken.'],
  grube: ['Die Grube', 'Nicht begehbar, aber man kann darüber hinweg schießen.'],
  bruecke: ['Brücken', 'Der einzige Weg über die Grube. Wer sie hält, hält den Übergang.'],
  hoehe: ['Die Anhöhe', 'Hinauf kostet 1 Bewegung extra. Von oben schießt man mit einem Bonuswürfel, von unten mit einem Strafwürfel.'],
};
// Liste der Hinweise, die jetzt dran sind: { id, titel, text, felder? }
export function hinweiseFuer(g, anlass, { touch = false } = {}) {
  const gesehen = gesehenLesen(), out = [];
  const neu = (id, titel, text, felder = null) => { if (!gesehen.has(id)) out.push({ id, titel, text, felder }); };
  if (anlass === 'aufstellung') {
    const [r0, r1] = g.aufstellZone('a');
    neu('aufstellen', 'Aufstellung', 'Tippe eine deiner Figuren an und dann ein helles Feld in den hinteren zwei Reihen. Schützen gehören eher nach hinten, Nahkämpfer nach vorn.', felderVon(g, (f, c, r) => r >= r0 && r <= r1 && f.typ !== 'wand'));
    neu('ansicht', 'Karte bewegen', touch ? 'Mit einem Finger ziehen verschiebt die Karte, mit zwei Fingern drehst und zoomst du. Der Knopf rechts zeigt wieder das ganze Feld.' : 'Linke Maustaste ziehen verschiebt, rechte Maustaste ziehen dreht und neigt, das Mausrad zoomt. Q und E drehen, 0 zeigt wieder das ganze Feld.');
    if (g.mission === 'bergung') neu('ziel-bergung', 'Auftrag: Bergung', 'Im Schlamm liegen Nachschubkisten. Wer drüberläuft, hebt sie auf. Nach 8 Runden gewinnt, wer mehr trägt.', felderVon(g, f => f.kristall));
    else if (g.stellungen?.length) neu('ziel-feldzeichen', 'Auftrag: Feldzeichen', 'Wer am Rundenende mehr Leute an einem Feldzeichen hat (darauf oder daneben), nimmt es. Jedes gehaltene bringt pro Runde einen Punkt.', g.stellungen.map(s => [s.c, s.r]));
    else if (g.front) neu('ziel-front', 'Auftrag: Front vorschieben', 'Das Feld hat drei Abschnitte. Wer am Rundenende in einem Abschnitt mehr Leute vorn hat, schiebt dort die Front eine Reihe vor. Wer bis in die gegnerische Aufstellung kommt, gewinnt sofort.');
    for (const [typ, [titel, text]] of Object.entries(GELAENDE_HINWEIS)) {
      const felder = felderVon(g, f => f.typ === typ);
      if (felder.length) neu('gelaende-' + typ, titel, text, felder);
    }
    neu('feldinfo', 'Felder erklärt', touch ? 'Tippe ein Feld an, auf dem etwas liegt oder steht, dann siehst du, was es bewirkt.' : 'Klick ein Feld an, auf dem etwas liegt oder steht, dann siehst du, was es bewirkt. Mit der Maus darüber siehst du es kurz.');
  }
  if (anlass === 'zug') {
    neu('zug', 'Dein Zug', touch ? 'Eine Figur darf laufen und dann eine Aktion machen. Oder sie rennt doppelt so weit, dann ist der Zug vorbei. Tippe einen Knopf an, unten steht, was er macht.' : 'Eine Figur darf laufen und dann eine Aktion machen. Oder sie rennt doppelt so weit, dann ist der Zug vorbei. Fahr mit der Maus über die Knöpfe, dann siehst du, was sie machen.');
  }
  if (anlass === 'ziel') neu('angriff', 'Angreifen', 'Rot markierte Gegner kannst du im Nahkampf treffen, orange markierte mit einem Schuss. Fahr über einen Gegner, dann siehst du die Trefferchance.');
  return out;
}
export const nahbei = (a, b) => abstand(a.c, a.r, b.c, b.r) <= 1;

// Wen trifft eine Fähigkeit ohne Ziel? Für die Vorschau, bevor man sie einsetzt: Liste von [Markierung, c, r]
export function wirkungsVorschau(g, f, fa = f.faeh?.[0]) {
  const mark = [], freunde = [f, ...g.freunde(f)], feinde = g.feinde(f).filter(x => !x.nieder);
  if (!fa) return mark;
  const im = (x, rad) => abstand(x.c, x.r, f.c, f.r) <= rad;
  switch (fa.art) {
    case 'befehl_fern': for (const x of freunde) if (im(x, 3)) mark.push(['freund', x.c, x.r]); break;
    case 'befehl_marsch': for (const x of freunde) mark.push(['freund', x.c, x.r]); break;
    case 'segen': for (const x of freunde) if (im(x, 2)) mark.push(['freund', x.c, x.r]); break;
    case 'wall': case 'selbstheilung': case 'unbeugsam': case 'verbergen': case 'pakt': case 'geisseln': mark.push(['freund', f.c, f.r]); break;
    case 'sammeln': for (const x of freunde) if (im(x, 2)) mark.push(['freund', x.c, x.r]); break;
    case 'choral': for (const x of freunde) mark.push(['freund', x.c, x.r]); break;
    case 'prozession': for (const x of freunde) if (x !== f && im(x, 2)) mark.push(['freund', x.c, x.r]); break;
    case 'reliquie': for (const x of feinde) if (im(x, 3)) mark.push(['nah', x.c, x.r]); break;
    case 'letzte_weihe': for (const x of feinde) if (im(x, 3) && x.ober === 'haeretiker') mark.push(['nah', x.c, x.r]); break;
    case 'wirbel': case 'wirbelhieb': for (const x of feinde) if (im(x, 1)) mark.push(['nah', x.c, x.r]); break;
    case 'bruellen': for (const x of feinde) if (im(x, 2)) mark.push(['nah', x.c, x.r]); break;
    case 'faehrte': for (const x of feinde) if (im(x, fa.rw || 5)) mark.push(['nah', x.c, x.r]); break;
    case 'austreibung': for (const x of feinde) if (im(x, fa.rw || 3)) mark.push(['nah', x.c, x.r]); break;
    case 'uebermensch': mark.push(['freund', f.c, f.r]); break;
    case 'gas_um': for (let r = 0; r < g.felder.length; r++) for (let c = 0; c < g.felder[r].length; c++) if (abstand(c, r, f.c, f.r) === 1 && g.felder[r][c].typ !== 'wand') mark.push(['flaeche', c, r]); break;
  }
  return mark;
}
