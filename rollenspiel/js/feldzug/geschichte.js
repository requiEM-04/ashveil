// Die Geschichte von Akt 1 im Spiel: hängt Gespräche an die Leute der Karte, führt Aufträge und Tagebuch, zeigt Untertitel.
// Der Stand liegt in lage.js, die Texte in texte/. Jeder Spieler führt seinen eigenen Feldzug, auch im Raum.
import * as T from 'drei';
import { Lage, gemerkt, merken, FIGUREN } from './lage.js?v=n0.132';
import { Gespraech } from './gespraech.js?v=n0.132';
import { Tagebuch } from './tagebuch.js?v=n0.132';
import { AUFTRAEGE, liste } from './auftraege.js?v=n0.132';
import { verlassenErlauben } from '../browser_tasten.js?v=n0.132';
import { Mannschaft, gefallen } from './helfer.js?v=n0.132';
import { Pforte } from './pforte.js?v=n0.132';
import * as LAGER from './texte/lager.js?v=n0.132';
import * as KLOSTER from './texte/kloster.js?v=n0.132';
import * as BRUECKE from './texte/bruecke.js?v=n0.132';
import { rat, NACH_RAT, SCHLUSS, wohin } from './texte/rat.js?v=n0.132';
import { Buecher } from './buecher.js?v=n0.132';
import { Schluss } from './schluss.js?v=n0.132';
import { bilanzNeu } from './bilanz.js?v=n0.132';
import { ortNeu } from './ort.js?v=n0.132';

const LEUTE = { ...LAGER, ilka: KLOSTER.ilka, margarete: BRUECKE.margarete };

const SACHEN = { phiole: 'Phiole mit Dämonenblut', reliquie: 'Reliquie', schutzzeichen: 'Schutzzeichen', geschuetzplaene: 'Geschützpläne', stadtbrief: 'Schutzbrief der Stadt' };
const zahl = n => (n > 0 ? '+' : '−') + Math.abs(n);

// Eine Folge als Randnotiz; was Leute denken, die der Held nicht kennt, steht erst im Tagebuch
function folgenText(L, f) {
  if (f.art === 'gunst') return Object.entries(FIGUREN).some(([id, F]) => F.kurz === f.name && L.merke('kennt_' + id)) ? { text: `${f.name} ${zahl(f.n)}`, art: f.n > 0 ? 'gut' : 'schlecht' } : null;
  if (f.art === 'ruf') return { text: `${f.name} ${zahl(f.n)}`, art: f.n > 0 ? 'gut' : 'schlecht' };
  if (f.art === 'verderbnis') return { text: `Verderbnis ${zahl(f.n)}`, art: f.n > 0 ? 'schlecht' : 'gut' };
  if (f.art === 'auftrag') return f.neu ? { text: 'Neuer Auftrag: ' + AUFTRAEGE[f.name].name, art: 'auftrag' } : null;
  if (f.art === 'heilen') return { text: 'Wieder bei Kräften', art: 'gut' };
  if (f.art === 'weg') return { text: 'Abgegeben: ' + (SACHEN[f.name] || f.name) };
  if (f.art === 'gezahlt') return { text: `−${f.n} Taler` };
  if (f.art === 'lohn') return { text: [...[].concat(f.sache || []).map(s => SACHEN[s] || s), f.taler && L.dienste.geben && f.taler + ' Taler', f.trank && (f.trank > 1 ? f.trank + ' Heiltränke' : 'Ein Heiltrank'), f.xp && '+' + f.xp + ' Erfahrung'].filter(Boolean).join(' · '), art: 'gut' };
  return null;
}

// Alle Folgen als kurze Liste: wird es viel, stehen Gunst und Ruf gebündelt in einer Zeile für Plus und einer für Minus
function folgenListe(L, l) {
  const t = l.map(f => { const x = folgenText(L, f); return x?.text ? { ...x, zahl: f.art === 'gunst' || f.art === 'ruf' } : null; }).filter(Boolean), Z = t.filter(x => x.zahl);
  if (Z.length < 4) return t;
  return [...['gut', 'schlecht'].map(art => ({ art, text: Z.filter(x => x.art === art).map(x => x.text).join(' · ') })).filter(x => x.text), ...t.filter(x => !x.zahl)];
}

// Untertitel ohne Gespräch: Rufe der Wachen, Gedanken des Helden, neue Ziele. Einer nach dem anderen
class Untertitel {
  // belegt(): am Handy stehen Untertitel oben, wo auch Ortsname und Meldungen erscheinen, dann kommen sie erst danach
  constructor(belegt = () => false) { this.belegt = belegt; const e = this.el = document.createElement('p'); e.id = 'untertitel'; e.hidden = true; e.setAttribute('aria-live', 'polite'); document.body.append(e); this.reihe = []; this.t = 0; }
  sagen(text, name = '') { this.reihe.push({ text, name }); }
  sofort(text, name = '') { this.reihe = [{ text, name }]; this.t = 0; }
  bild(dt, still) {
    if (still) { if (!this.el.hidden) { this.el.hidden = true; this.t = 0; } return; }
    if ((this.t -= dt) > 0) return;
    if (this.reihe.length && this.el.hidden && this.belegt()) { this.t = 0; return; }
    const n = this.reihe.shift(); this.el.hidden = !n; if (!n) { this.t = 0; return; }
    this.el.replaceChildren(...(n.name ? [Object.assign(document.createElement('b'), { textContent: n.name })] : []), n.text);
    this.el.classList.remove('neu'); void this.el.offsetWidth; this.el.classList.add('neu'); this.t = 1.8 + n.text.length * 0.055;
  }
}

export function geschichte(k) {
  if (k.karte !== 'elbfurt' || k.test) return {};
  const I = String(k.insel);
  const stil = document.createElement('link'); stil.rel = 'stylesheet'; stil.href = new URL('../../feldzug.css?v=n0.132', import.meta.url).href; if (!document.querySelector('link[href*="feldzug.css"]')) document.head.append(stil);

  const L = new Lage({ dienste: k.dienste, klasse: () => k.waffen.klasse, element: () => k.waffen.element, zustand: k.zustand });
  const U = new Untertitel(() => globalThis.HANDY?.an && performance.now() < (k.anzeige?.meldungBis || 0)), rand = document.createElement('div'); rand.className = 'gs-folgen'; rand.id = 'feldzugRand'; document.body.append(rand);
  const notiz = (text, art = '', dauer = 5200) => { const e = document.createElement('p'); e.className = 'gs-folge ' + art; e.textContent = text; e.style.animationDuration = dauer + 'ms'; rand.append(e); setTimeout(() => e.remove(), dauer); };
  const laut = U.sagen.bind(U); if (k.heim) U.sagen = () => {};   // unter dem Blutmond schweigt die Geschichte, nur heim.js spricht noch (über erzaehlen.sagen)
  const zeigen = l => { for (const t of folgenListe(L, l)) notiz(t.text, t.art); };

  // Zirkelmagister (Insel 4): was das Gespräch am Kampf ändert. Nur wer die Gegner führt, spricht mit ihm
  const magier = () => { const Gr = k.gegner?.gruppen?.find(g => g.glieder.some(x => x.w.magier)); return Gr && { Gr, g: Gr.glieder.find(x => x.w.magier) }; };
  const magierKampf = f => () => { const m = magier(); if (!m || m.Gr.zustand !== 'lauern') return; k.gegner.gruppeWecken(m.Gr); f?.(m.g); };

  const G = new Gespraech(k, L, { folgen: l => folgenListe(L, l), beiEnde: id => { zielZeigen(); beiEnde[id]?.(); }, aktionen: {
    magister_kampf: magierKampf(), magister_offen: magierKampf(g => { g.schild = 0; g.schildT = 6; }), magister_angst: magierKampf(g => { g.rufT = 40; g.bannT = 5; }),
    magister_nah: () => { const m = magier(); if (m) { m.Gr.hinterhalt = 4; m.Gr.leise = 0.4; if (m.Gr.ausloeser) m.Gr.ausloeser = null; } },
    markt: () => k.dienste.markt?.({ preis: (L.merke('feilschen_gut') ? 0.85 : L.merke('feilschen_schlecht') ? 1.1 : 1) * L.handel('rom'), grund: L.handelText('rom') }),
  } });
  const beiEnde = {};
  const T_ = new Tagebuch(k, L, {
    trinken: () => { if (L.hat('phiole') && !L.schwur('wacht')) zeigen(L.wirken({ nehmen: 'phiole', heilen: true, verderbnis: 1, merke: 'phiole_getrunken', chronik: 'Du hast das Dämonenblut getrunken.' })); },
    vonVorn: () => { L.neuBeginnen(); bilanzNeu(); ortNeu(); const q = new URLSearchParams(location.search); q.set('karte', 'elbfurt'); q.set('insel', '1'); for (const x of ['von', 'an', 'merke']) q.delete(x); q.set('direkt', ''); verlassenErlauben(); location.search = String(q).replace(/=(&|$)/g, '$1'); },
  });
  k.dienste.auftrag = () => liste(L);
  // Für Bausteine nach diesem (eine weitere Region, ein eigener Auftrag): Gespräche, Untertitel und Folgen mitbenutzen. Personen wie in texte/,
  // eigene Aufträge kommen in AUFTRAEGE (auftraege.js), Leute und Mächte in FIGUREN und MAECHTE (lage.js)
  k.dienste.erzaehlen = {
    statt: {},   // art: L => Person | null, ersetzt das Gespräch einer Figur von Akt 1 (der nächste Akt beginnt bei ihr)
    lage: L, offen: () => G.offen, starten: (id, P, o) => G.starten(id, P, o), sagen: (text, wer) => laut(text, wer), still: () => U.el.hidden && !U.reihe.length, folgen: (f, lohn) => zeigen(L.wirken(f, lohn)),
    beiEnde: (id, f) => { beiEnde[id] = f; }, aktion: (name, f) => { G.aktionen[name] = f; },
    // f aus k.figuren, wen: „Mit … reden“
    person: (f, P, wen, mehr = {}) => k.ansprechen.neu({ p: () => f.k.huelle.position, r: 3, hoch: f.liegt ? 0.6 : 1.4, text: 'Mit ' + wen + ' reden', wenn: () => !G.offen, los: () => G.starten(f.art, P, { rollen: { [f.art]: f }, wer: f.art }), ...mehr }),
  };

  // ---------- Ziel des wichtigsten offenen Auftrags: am Rand, sobald es sich ändert ----------
  let zielWar = null;
  const zielZeigen = (immer = false) => {
    const a = liste(L).find(x => !x.fertig), z = a ? a.ziel : null;
    if (z && (immer || z !== zielWar)) notiz(z, 'ziel', 7000);
    zielWar = z;
  };

  // ---------- Leute ansprechen ----------
  const NAMEN = { feldherr: 'dem Feldherrn', konrad: 'Bruder Konrad', yahya: 'Yahya', jost: 'Jost', heiler: 'dem Feldscher', haendler: 'dem Marketender', verwundeter: 'dem Verwundeten', ilka: 'Ilka', margarete: 'Margarete' };
  // Nach dem Rat hat jeder nur noch einen Satz, je nachdem, wohin die Bücher gingen
  const nachRat = (art, P) => { if (art === 'konrad' && LAGER.beichtbar(L)) return P; const w = NACH_RAT[art] && wohin(L); return w ? { ...P, anfang: ['rat'], knoten: { rat: { z: [['ruhig', NACH_RAT[art][w]], ...(art === 'ilka' && L.merke('ilka_schutz') ? [['weg', 'Und keiner hat mich angefasst. Das wart Ihr.']] : [])] } } } : P; };
  const imRat = I === '1' && L.merke('torZu', 'archiv') && !L.merke('archiv_fertig');
  for (const f of k.figuren) {
    const P = LEUTE[f.art], wache = LAGER.WACHEN[f.art] || (I === '9' && f.art.startsWith('stadtwache') && BRUECKE.STADTWACHE);
    if (P?.knoten && NAMEN[f.art]) {
      k.ansprechen.neu({ p: () => f.k.huelle.position, r: 3, hoch: f.liegt ? 0.6 : 1.4, text: 'Mit ' + NAMEN[f.art] + ' reden', wenn: () => !G.offen && !(imRat && NACH_RAT[f.art] && !L.merke('archiv_fertig')),
        los: () => G.starten(f.art, k.dienste.erzaehlen.statt[f.art]?.(L) || nachRat(f.art, P), { rollen: { [f.art]: f }, wer: f.art }) });
    } else if (wache) {
      let nr = 0; const reden = () => { const l = wache(L); U.sofort(l[nr++ % l.length], 'Wache'); };
      k.ansprechen.neu({ p: () => f.k.huelle.position, r: 2.8, text: 'Mit der Wache reden', wenn: () => !G.offen, los: reden });
    }
    f.nach = dt => G.figurBild(f, dt);
  }

  // ---------- Insel 1: Spuren am Waldweg, Phiole beim Verwundeten ----------
  if (I === '1') {
    const p = new T.Vector3(-9, 0, 119.6); p.y = k.marker.irrlicht?.[3]?.[1] - 1 || 0;
    k.ansprechen.neu({ p, r: 3.2, hoch: 0.2, text: 'Spuren ansehen', wenn: () => !G.offen && !L.gesagt('spuren.lesen') && k.gegner?.gruppen?.[0]?.zustand !== 'besiegt', los: () => G.starten('spuren', LAGER.spuren, { rollen: {}, wer: null, ding: p }) });
  }
  // ---------- Insel 1: der Rat am Kartentisch, danach das Schlussbild des ersten Akts ----------
  let buecher = null;
  if (imRat) {
    const tisch = new T.Vector3(67.1, 1.63, 117.25), feuer = new T.Vector3(46, 1.5, 118); buecher = new Buecher(k.gruppe || k.grafik.szene, tisch);
    const rollen = Object.fromEntries(k.figuren.filter(f => rat.leute[f.art]).map(f => [f.art, f]));
    k.ansprechen.neu({ p: new T.Vector3(66.2, 0.8, 117.3), r: 3.6, hoch: 1.2, text: 'An den Tisch treten', wenn: () => !G.offen && !L.merke('archiv_fertig'), los: () => G.starten('rat', rat, { rollen, wer: 'konrad', orte: { tisch: tisch.clone().setY(1.75), feuer } }) });
  }
  const schluss = I === '1' ? new Schluss(k, { von: [new T.Vector3(60, 3.4, 123), new T.Vector3(68, 2.2, 114)], bis: [new T.Vector3(52, 15, 132), new T.Vector3(82, 9, 60)] }) : null;
  const schlussZeigen = () => {
    if (!schluss || !L.merke('tor_bericht') || (L.merke('archiv') && !L.merke('archiv_fertig'))) return;
    const marke = 'akt1_ende_' + (wohin(L) || 'ohne'); if (L.merke(marke)) return; merken(marke);
    schluss.zeigen({ ort: L.name ? 'Elbfurt, 1574 · ' + L.name : 'Elbfurt, 1574', titel: 'Das Tor ist verschlossen', zeilen: SCHLUSS(L), ende: 'Ende des ersten Akts' });
  };
  beiEnde.feldherr = schlussZeigen;
  beiEnde.rat = () => { if (L.merke('archiv_fertig')) { buecher?.weg(); schlussZeigen(); } };

  // ---------- Insel 3: Pforte zur Krypta ----------
  const pforte = I === '3' && k.marker.ausgaenge?.find(a => a.wenn === 'kryptaWeg');
  const stein = pforte && !gemerkt('kryptaWeg') ? new Pforte(k) : null;
  if (pforte) k.ansprechen.neu({ p: new T.Vector3(...pforte.p), r: 2.8, hoch: 1.2, text: 'Die Pforte ansehen', wenn: () => !G.offen && !L.merke('kryptaWeg'), los: () => G.starten('pforte', KLOSTER.pforte, { rollen: {}, wer: null, ding: stein ? stein.mitte() : new T.Vector3(pforte.p[0], pforte.p[1] + 1.4, pforte.p[2]) }) });

  // ---------- Insel 4: den Magister anrufen, bevor er einen bemerkt ----------
  if (I === '4') {
    const v = new T.Vector3(), da = () => { const m = magier(); return k.netz?.fuehrt !== false && !G.offen && !L.merke('magister_gesprochen') && m?.Gr.zustand === 'lauern' && m.g.aktiv && !m.g.tot ? m.g : null; };
    k.ansprechen.neu({ r: 3, hoch: 1.4, text: 'Den Magister anrufen', wenn: () => !!da(), p: () => {   // zwei Schritte vor dem Helden, solange er ihn sieht
      const g = da(), f = k.steuerung.fuss; if (!g || Math.abs(g.p.y - f.y) > 2.5) return null;
      const dx = g.p.x - f.x, dz = g.p.z - f.z, d = Math.hypot(dx, dz); if (d > 27) return null;
      const r = v.set(dx / d, 0, dz / d); if (k.kam.frei(new T.Vector3(f.x, f.y + 1.6, f.z), r, d - 1.2) < d - 1.5) return null;
      return new T.Vector3(f.x + r.x * 2, f.y, f.z + r.z * 2);
    }, los: () => { const g = da(); if (g) G.starten('magister', KLOSTER.magister, { rollen: { magister: { k: g.held } }, wer: 'magister' }); } });
  }

  // ---------- Insel 8: Streit auf der Brücke, danach kämpfen die Bleibenden mit ----------
  const HEER = ['rottmeister', 'wache_rott'];   // die anderen gehören zur Stadt
  const auf = I === '8' ? Object.fromEntries(k.figuren.map(f => [f.art, f])) : {}, mann = I === '8' && k.figuren.length ? new Mannschaft(k, k.figuren) : null;
  const bleibt = f => !L.merke('bruecke_auf') && (HEER.includes(f.art) ? !L.merke('bruecke_stadt') : !L.merke('bruecke_heer'));
  const rufer = () => L.merke('bruecke_stadt') ? 'Wachtmeister' : 'Rottmeister';
  const bruecke = () => { const rollen = {}; for (const r of ['rottmeister', 'wachtmeister']) if (auf[r] && auf[r].k.huelle.visible) rollen[r] = auf[r]; const wer = rollen.rottmeister ? 'rottmeister' : 'wachtmeister'; return rollen[wer] && G.starten('bruecke', BRUECKE.bruecke, { rollen, wer }); };
  let befohlen = false, ruheT = 0;
  const befehlen = () => { if (mann && !befohlen && L.merke('bruecke_klar') && !L.merke('bruecke_fertig')) { befohlen = true; mann.befehl(bleibt); } else if (mann && !befohlen && L.merke('bruecke_auf')) { befohlen = true; mann.befehl(() => false); } };
  beiEnde.bruecke = befehlen;
  if (mann) for (const r of ['rottmeister', 'wachtmeister']) if (auf[r]) k.ansprechen.neu({ p: () => auf[r].k.huelle.position, r: 3, text: 'Mit dem ' + (r === 'rottmeister' ? 'Rottmeister' : 'Wachtmeister') + ' reden', wenn: () => !G.offen && auf[r].k.huelle.visible, los: bruecke });
  // Kurze Rufe der Mitkämpfer zum Brückenbrecher, je einmal (Entwurf)
  let gerufen = '';
  const brecherRufe = () => {
    const B = k.boss, z = !B || !L.merke('bruecke_klar') ? '' : B.tot ? 'tot' : B.zustand === 'steigt' ? 'da' : B.zustand === 'stecken' || B.zustand === 'knien' ? 'tief' : ''; if (!z || gerufen.includes(z)) return;
    if (z === 'tot' && !gerufen) { gerufen = 'tot'; return; }   // schon früher gefallen
    gerufen += z + ' '; U.sagen({ da: 'Zurück! Hinter die Körbe!', tief: 'Er liegt! Jetzt, auf ihn!', tot: 'Er rührt sich nicht mehr. Weiter!' }[z], rufer());
  };
  const brueckeSchritt = dt => {
    if (!mann) return;
    mann.schritt(dt);
    const F = k.steuerung.fuss, Gr = k.gegner?.gruppen || [], letzte = Gr[Gr.length - 1];
    if (!L.gesagt('bruecke.erst') && !L.merke('bruecke_klar', 'bruecke_fertig') && !G.offen && !k.waffen.imKampf() && k.eingabe.gefangen && auf.rottmeister && Math.hypot(F.x - 36.5, F.z - 43.4) < 3.6 && F.y > 1.8) { bruecke(); L.sagen('bruecke.erst'); }
    ruheT = gefallen(letzte) ? ruheT + dt : 0;   // kurz warten: das Höllengefäß steht noch einmal auf
    brecherRufe();
    if ((letzte?.zustand === 'besiegt' || ruheT > 5) && (!k.boss || k.boss.besiegt || k.boss.uebergangen) && !L.merke('bruecke_fertig')) {
      if (!k.boss?.besiegt) k.boss?.endzustand();   // an ihm vorbeigelaufen: dann bleibt er unten
      const wie = L.merke('bruecke_klar'); mann.heim();
      zeigen(L.wirken({ merke: 'bruecke_fertig', stufe: { bruecke: 'gehalten' }, geben: { xp: 200, taler: 80 }, ...(wie ? {} : { ruf: { rom: 1, stadt: 1 } }), chronik: wie ? 'Die Brücke hat gehalten.' : 'Du hast die Brücke allein freigekämpft.' }, 'bruecke_fertig'));
      if (wie) U.sagen('Sie steht! Die Brücke steht!', rufer()); else U.sagen('Allein. Und keiner hat es gesehen.');
    }
  };

  let nachsehen = 0;
  const folgenDerLage = () => {   // was sich noch während des Besuchs ändert
    if (I === '1') {
      const G1 = k.gegner?.gruppen?.[0]; if (G1 && L.merke('spuren_gut')) G1.hinterhalt = 2;
      if (L.merke('archiv_feuer')) buecher?.weg();
      const ph = k.gruppe?.getObjectByName('phiole'); if (ph) ph.visible = !L.merke('phiole_gefunden');
    }
    if (pforte && L.merke('kryptaWeg')) { stein?.oeffnen(L.gesagt('pforte.zeichen') ? 0 : L.merke('kryptaLaut') ? 1.5 : 1); if (!stein || stein.t > 1.6) k.marker.kryptaWeg = true; }   // der Ausgang (elbfurt.js) geht mit der Platte auf
  };

  // ---------- Ankommen ----------
  merken('besucht_' + I);
  const start = {}; if (+I >= 3 && +I <= 7) start.tor = 'weg'; if (I === '8' || I === '9') start.bruecke = 'gehoert'; if (gemerkt('archiv')) start.archiv = 'gehoert';
  for (const a of Object.keys(start)) if (L.stufe(a)) delete start[a];
  let da = 0, gedacht = false, archivWar = gemerkt('archiv'), torWar = gemerkt('torZu');
  folgenDerLage(); befehlen();

  return {
    schritt(dt, spielt) {
      G.schritt(dt); brueckeSchritt(dt);
      if (I === '4') { const m = magier(); if (m) m.g.redet = G.an?.id === 'magister'; }   // solange er spricht, steht er still und sieht den Helden an (gegner.js)
      if (spielt && !k.kam.kino) {
        da += dt;
        if (!gedacht && da > 3.5) {
          gedacht = true;
          if (Object.keys(start).length) zeigen(L.wirken({ stufe: start }));
          const marke = 'gedanke_' + I + (I === '1' && L.merke('torZu') ? 'b' : ''); const g = !L.merke(marke) && LAGER.GEDANKEN[I]?.(L); if (g) { merken(marke); U.sagen(g); }
          if (L.stufe('tor')) zielZeigen(true);
        }
      }
      if ((nachsehen -= dt) > 0) return; nachsehen = 0.5;
      folgenDerLage();
      if (!archivWar && gemerkt('archiv')) { archivWar = true; zeigen(L.wirken({ stufe: { archiv: 'gesichert' }, chronik: 'Du hast die Bücher und Pläne des Klosters gesichert.' })); U.sagen('Das ist schwerer, als es aussieht.'); }
      if (!torWar && gemerkt('torZu')) { torWar = true; zeigen(L.wirken({ stufe: { tor: 'zu' }, chronik: 'Das Tor liegt unter den Mauern der Apsis begraben.' })); }
      if (gedacht && !G.offen) zielZeigen();
    },
    kamera(dt) { G.kameraBild(dt); schluss?.kamera(dt); },
    bild(dt) { mann?.bild(dt); stein?.bild(dt); U.bild(dt, G.offen || schluss?.an || !k.eingabe.gefangen); T_.bild(); },
    // für Prüfungen (__tg.feldzug.pruef)
    pruef: { G, L, U, T: T_, mann, stein, schluss },
  };
}
