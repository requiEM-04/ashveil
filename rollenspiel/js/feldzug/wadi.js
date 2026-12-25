// Zweiter Akt, das Wadi Zahir: Aufbruch vom Lager (Insel 1), die Reise über die Karte und die Geschichte auf den Inseln 11 bis 16. Texte in
// texte/wadi.js und wadi12.js bis wadi16.js.
// Steht in anschluss.js nach geschichte und nutzt deren Gespräche, Untertitel und Folgen (k.dienste.erzaehlen).
import * as T from 'drei';
import { REGIONEN, regionVon } from '../regionen.js?v=n0.126';
import { merken } from './lage.js?v=n0.126';
import { Reise, WAGEN } from './reise.js?v=n0.126';
import { aufbruch, yahya_wadi, waechter, karawane, REISE, GEDANKEN } from './texte/wadi.js?v=n0.126';
import { yahya_garten, gaertner_west, gaertner_ost, teiler, GEDANKEN12 } from './texte/wadi12.js?v=n0.126';
import { yahya_schlucht, grenzritter, urteil, GEDANKEN13 } from './texte/wadi13.js?v=n0.126';
import { vorsteherin, yahya_hospiz, schrein, bruder, GEDANKEN14 } from './texte/wadi14.js?v=n0.126';
import { waechter_bruecke, yahya_bruecke, geheilte, maske, GEDANKEN15 } from './texte/wadi15.js?v=n0.126';
import { yahya_quelle, giesser, waechter_quelle, wasser, SCHLUSS16, GEDANKEN16 } from './texte/wadi16.js?v=n0.126';
import { Schluss } from './schluss.js?v=n0.126';

const LEUTE = { yahya_wadi: [yahya_wadi, 'Yahya'], waechter: [waechter, 'dem Wächter'], karawane: [karawane, 'dem Karawanenführer'] };
const LEUTE12 = { yahya_wadi: [yahya_garten, 'Yahya'], gaertner_west: [gaertner_west, 'dem Gärtner aus dem Westen'], gaertner_ost: [gaertner_ost, 'dem Gärtner aus dem Osten'] };
const ENDE = ['rom', 'stadt', 'weisheit', 'collegium', 'feuer', 'geteilt', 'ohne'].map(w => 'akt1_ende_' + w);

export function wadi(k) {
  const E = k.dienste.erzaehlen, W = REGIONEN.find(r => r.id === 'wadi'); if (!E || !W?.offen) return {};
  const I = String(k.insel), L = E.lage, reise = new Reise(k, (von, nach) => REISE[von + '-' + nach](L)), fuehrt = () => k.uebergang?.darf() !== false;
  const auf = (ziel, text) => { if (!fuehrt()) { E.sagen('Der Ersteller des Raums führt weiter.'); return; } k.uebergang.beiWechsel?.(ziel, null); k.uebergang.folgen(ziel, text); };
  const H = { bild: () => reise.bild(), pruef: { reise } };

  // ---------- Insel 1: nach dem Ende des ersten Akts hat Yahya Nachricht, am Reisewagen geht es los ----------
  if (I === '1') {
    E.statt.yahya = () => L.eins(...ENDE) ? aufbruch : null;
    const p = new T.Vector3(WAGEN.x, 0.8, WAGEN.z);
    k.ansprechen.neu({ p, r: 4.4, hoch: 1.3, text: 'Nach Süden aufbrechen', wenn: () => !E.offen() && !reise.an && L.merke('wadi_zusage'), los: () => auf('11') });
    // Der Auftrag kommt von selbst, kurz nach dem Schlussbild oder beim nächsten Besuch im Lager
    let t = 0; H.schritt = (dt, spielt) => {
      if (!spielt || E.offen() || document.body.classList.contains('im-schluss') || (t += dt) < 6) return; t = 0;
      if (L.merke('wadi_zusage')) reise.vorladen(); else if (L.eins(...ENDE) && !L.stufe('brunnen')) E.folgen({ stufe: { brunnen: 'gehoert' } });
    };
    return H;
  }
  if (regionVon(I).id !== 'wadi') return H;   // auch von hier aus kann es ins Wadi gehen (Gast folgt dem Ersteller): die Reise braucht ihr Bild

  // ---------- Insel 11: Leute ----------
  if (I === '11') for (const f of k.figuren) { const P = LEUTE[f.art]; if (P) E.person(f, P[0], P[1]); }
  E.aktion('reise_nord', () => auf('1')); E.aktion('markt_wadi', () => k.dienste.markt?.({ name: 'Karawane', preis: L.handel('weisheit'), grund: L.handelText('weisheit') }));
  E.aktion('markt_sueden', () => k.dienste.markt?.({ name: 'Waren des Südens', ort: 'sueden', preis: (L.merke('w14_feilschen_gut') ? 0.85 : L.merke('w14_feilschen_schlecht') ? 1.1 : 1) * L.handel('weisheit'), grund: L.handelText('weisheit') }));
  const B = k.boss, M = k.marker, licht = k.gruppe?.userData.irrlicht, F = () => k.steuerung.fuss;
  const denker = (insel, texte) => n => { const m = `gedanke_w${insel}_${n}`; if (!L.merke(m)) { merken(m); E.sagen(texte[n]); } };
  if (I === '12') return gaerten({ k, E, L, B, M, H, licht, F, denken: denker(12, GEDANKEN12) });
  if (I === '13') return schluchten({ k, E, L, B, M, H, licht, F, denken: denker(13, GEDANKEN13) });
  if (I === '14') return hospiz({ k, E, L, B, M, H, licht, F, denken: denker(14, GEDANKEN14) });
  if (I === '15') return bruecke({ k, E, L, B, M, H, licht, F, denken: denker(15, GEDANKEN15) });
  if (I === '16') return quelle({ k, E, L, B, M, H, licht, F, denken: denker(16, GEDANKEN16) });
  if (I !== '11') return H;

  // ---------- Insel 11: der erste Brunnen ----------
  const denken = denker(11, GEDANKEN);
  // Das Irrlicht führt erst zum Brunnen, dann von Siegel zu Siegel, zuletzt zum Wächter und zum Tor der Palmengärten
  let ziel = 'brunnen', da = 0, t = 0, war = B ? B.S.filter(S => S.z.tot).length : 0;
  const naechstes = () => {
    if (!B) return 'brunnen';
    if (B.besiegt) return L.merke('w11_bericht') ? 'fort' : 'waechter';
    if (war || ziel !== 'brunnen' || Math.hypot(F().x - B.mitte.x, F().z - B.mitte.z) < 24) { const S = B.S.find(S => !S.z.tot); return S ? S.m.name : 'mitte'; }
    return 'brunnen';
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; da += dt;
    if (da > 3.5 && !L.merke('gedanke_w11_ankunft') && !B?.besiegt) denken('ankunft');
    if (da > 8.5 && !L.stufe('brunnen') && !B?.besiegt) E.folgen({ stufe: { brunnen: 'gehoert' } });   // nach dem Gedanken, am Handy stehen beide oben
    if (L.merke('w11_bericht') && !L.stufe('gaerten') && !E.offen()) E.folgen({ stufe: { gaerten: 'gehoert' } });   // der Wächter schickt weiter
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); if (!B) return;
    const n = B.S.filter(S => S.z.tot).length;
    if (ziel !== 'brunnen' && !B.besiegt && !n) denken('rand');
    if (B.wolken.length) denken('schwarm');
    if (n !== war) { war = n; if (n === 1) denken('eins'); if (n === 2) denken('zwei'); }
    if (B.besiegt && !L.merke('w11_brunnen')) { merken('w11_brunnen'); denken('klar'); }
  };
  return H;
}

// ---------- Insel 12: die Palmengärten ----------
function gaerten({ k, E, L, B, M, H, licht, F, denken }) {
  const fuer = Object.fromEntries(k.figuren.filter(f => LEUTE12[f.art]).map(f => [f.art, f])), fertig = () => L.merke('w12_bericht'), offen = () => !!B?.besiegt && !fertig();
  for (const [art, f] of Object.entries(fuer)) E.person(f, ...LEUTE12[art], { wenn: () => !E.offen() && !offen() });
  // Läuft das Wasser, reden alle drei zugleich: am Teiler entscheidet der Held
  const mitte = new T.Vector3(0, (M.npc?.yahya_wadi?.p?.[1] ?? 1.6), 3.6);
  k.ansprechen.neu({ p: mitte, r: 6.5, hoch: 1.3, text: 'Den Streit am Teiler schlichten', wenn: () => !E.offen() && offen(), los: () => E.starten('teiler', teiler, { rollen: fuer, wer: 'yahya_wadi' }) });
  // Schieber: ist das Wachs ab, wird an der Haspel gezogen (kampf/gaerten.js)
  for (const S of B?.S || []) {
    const p = new T.Vector3(...S.m.stand);
    k.ansprechen.neu({ p, r: 3.0, hoch: 1.3, kampf: true, text: 'Den Schieber aufziehen', wenn: () => !E.offen() && S.z.tot && !S.offen && !S.zieht, los: () => B.ziehen(S) });
  }
  // Das Irrlicht führt zum Teiler, dann von Schieber zu Schieber (der nähere Garten zuerst), zurück zum Teiler und zur Schlucht
  const nah = (p, r) => Math.hypot(F().x - p[0], F().z - p[2]) < r;
  let ziel = 'teiler', da = 0, t = 0, auf = B ? B.S.filter(S => S.offen).length : 0, gesehen = false;
  const naechstes = () => {
    if (!B) return 'teiler'; if (B.besiegt) return fertig() ? 'fort' : 'teiler';
    if (!gesehen && !(gesehen = auf > 0 || nah([0, 0, 3], 13) || B.S.some(S => nah(S.m.stand, 16)))) return 'teiler';
    const zu = B.S.filter(S => !S.offen && !S.m.herz); if (!zu.length) return 'haupt';
    return zu.find(S => S.m.name === ziel && zu.length > 1 && !nah([S.m.name === 'west' ? 32 : -32, 0, -8], 18))?.m.name || zu.sort((a, b) => Math.hypot(F().x - a.p.x, F().z - a.p.z) - Math.hypot(F().x - b.p.x, F().z - b.p.z))[0].m.name;
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; da += dt;
    if (da > 3.5 && !B?.besiegt) denken('ankunft');
    if (da > 8.5 && !L.stufe('gaerten') && !B?.besiegt) E.folgen({ stufe: { gaerten: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); if (!B) return;
    const [west, ost, burg] = B.S, n = B.S.filter(S => S.offen).length;
    if (!west.z.tot && (nah([-22, 0, -27], 7) || nah([-30.5, 0, -6], 6))) denken('hof');
    if (!ost.z.tot && nah(M.boss.rad.p, 9)) denken('rad');
    if (B.S.some(S => S.z.tot && !S.offen)) denken('haspel');
    if (burg && !B.besiegt && nah([0, 0, -48], 10) && F().y > 5.5) denken('dach');
    if (n !== auf) { auf = n; if (n === 1) denken('eins'); if (n === 2) denken('zwei'); }
    if (B.besiegt && !L.merke('w12_gaerten')) { merken('w12_gaerten'); denken('klar'); }
    if (fertig() && !L.stufe('schluchten') && !E.offen()) E.folgen({ stufe: { schluchten: 'gehoert' } });   // der Maskierte ist in die Schluchten entkommen
  };
  return H;
}

// Leute, die im Lauf der Insel den Ort wechseln. Ihre Bildkarte (elbfurt.js) steht fest, darum gibt es sie danach nur noch als Figur
const umstellen = bilder => (f, o) => {
  if (!f) return; const p = o?.p || [0, -80, 0]; if (f.karte != null) { bilder?.zeigen(f.karte, false); f.karte = null; }
  f.k.huelle.position.set(...p); f.blick0 = f.blick = o?.blick ?? 0; f.k.huelle.rotation.y = f.blick; f.saeule?.setTranslation({ x: p[0], y: p[1] + 0.9, z: p[2] });
};

// ---------- Insel 13: die trockenen Schluchten ----------
function schluchten({ k, E, L, B, M, H, licht, F, denken }) {
  const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), bilder = k.gruppe?.userData.bilder, fertig = () => L.merke('w13_bericht'), klar = () => !!B?.besiegt, O = M.orte || {};
  const stellen = umstellen(bilder);
  const sitzt = f => { if (f?.k.hat('Verwundet_Sitzen')) { f.k.halte('Verwundet_Sitzen', { schleife: true, voll: true, ein: 0 }); f.liegt = true; } };
  sitzt(fig.ritter_wund); sitzt(fig.gefangener);
  let lage = '';
  const ordnen = () => {
    const frei = L.merke('w13_ritter'), n = klar() ? (fertig() ? 'fort' : 'urteil') : frei ? 'frei' : 'anfang'; if (n === lage || E.offen()) return; lage = n; const oben = frei && n !== 'anfang';
    stellen(fig.yahya_wadi, klar() ? O.yahya : O.eingang); stellen(fig.gefangener, n === 'urteil' || (n === 'fort' && L.merke('w13_fuehrt', 'w13_uebergeben')) ? O.gefangener : null);
    stellen(fig.ritter, oben ? (klar() ? O.ritter : O.oben_a) : O.spalte_a); stellen(fig.ritter_wund, oben ? O.oben_b : O.spalte_b); if (oben) B?.ritter();
  };
  ordnen();
  if (fig.yahya_wadi) E.person(fig.yahya_wadi, yahya_schlucht, 'Yahya', { wenn: () => !E.offen() && (!klar() || fertig()) });
  const beide = { ritter: fig.ritter, ritter_wund: fig.ritter_wund }, wache = () => k.gegner?.gruppen?.[M.boss.wache], bewacht = () => { const G = wache(); return !!G && G.zustand !== 'besiegt' && G.glieder.some(g => g.aktiv && !g.tot); };
  if (fig.ritter && fig.ritter_wund) k.ansprechen.neu({ p: () => fig.ritter.k.huelle.position, r: 4.2, hoch: 1.4, text: 'Mit den Grenzrittern reden', wenn: () => !E.offen() && !bewacht() && (!klar() || fertig()), los: () => E.starten('grenzritter', grenzritter, { rollen: beide, wer: 'ritter' }) });
  if (O.gefangener) k.ansprechen.neu({ p: new T.Vector3(...O.gefangener.p), r: 6, hoch: 1.0, text: 'Über den Maskierten entscheiden', wenn: () => !E.offen() && klar() && !fertig(), los: () => E.starten('urteil', urteil, { rollen: { yahya_wadi: fig.yahya_wadi, gefangener: fig.gefangener, ...(L.merke('w13_ritter') ? { ritter: fig.ritter } : {}) }, wer: 'yahya_wadi' }) });
  if (L.merke('w13_bruecke')) B?.kappen(true);

  // Das Irrlicht führt durch die Klamm, die Steine im Spalt hinauf, über den Bogen, von Nadel zu Nadel und in den Kessel. Wer in die Spalte fällt,
  // den führt es zu den Grenzrittern und wieder hinauf
  const nah = (p, r) => Math.hypot(F().x - p[0], F().z - p[2]) < r, [KX, , KZ] = M.boss.mitte;
  let ziel = 'klamm', da = 0, t = 0;
  const naechstes = () => {
    const { x, y, z } = F(); if (klar()) return fertig() ? 'fort' : 'mitte';
    if (Math.hypot(x - KX, z - KZ) < 17) return 'mitte'; if (x < -47.5 && y > 1) return 'kessel';
    if (x < -32 && x > -52 && y < -3) return !L.merke('w13_ritter') ? 'unten' : 'hinauf';
    if (y > 3.2 && x < -10 && z > 6 || x < -23 && y > 3) return 'spalte'; if (y > 4.6 && x < 6) return 'bogen';
    if (x < 22 && x > 5 && z < 11) return 'kamin'; return x > 22 ? 'klamm' : ziel;
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; da += dt;
    if (da > 3.5 && !klar()) denken('ankunft');
    if (da > 8.5 && !L.stufe('schluchten') && !klar()) E.folgen({ stufe: { schluchten: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); ordnen(); if (!B) return;
    if (B.gesehen > 0 && B.gesehen < 9 && !klar()) denken('flucht1'); if (B.gesehen === 2 && B.lauf) denken('bogen');
    if (nah([17.4, 0, 6], 6) && F().y < 2.5) denken('sturz');
    if (B.gekappt && !klar()) { if (!L.merke('w13_bruecke')) merken('w13_bruecke'); if (nah([-32.5, 0, 0], 7)) denken('bruecke'); }
    if (F().y < -3 && F().x < -32 && !L.merke('w13_ritter')) denken('unten'); if (L.merke('w13_ritter') && !klar() && !E.offen()) denken('frei');
    if (nah(M.boss.mitte, 20)) denken('kessel');
    if (klar() && !L.merke('w13_schluchten')) { merken('w13_schluchten'); denken('klar'); }
  };
  return H;
}

// ---------- Insel 14: das Hospiz von Safra ----------
function hospiz({ k, E, L, B, M, H, licht, F, denken }) {
  const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), fertig = () => L.merke('w14_bericht'), klar = () => !!B?.besiegt, O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder);
  // Vor dem verschlossenen Tor, dann in der Kammer unter der Kuppel, nach der Entscheidung im Hof. Das Bruchstück liegt, wo man es gelassen hat
  let lage = '';
  const ordnen = () => {
    const n = klar() ? (fertig() ? 'fort' : 'kammer') : 'tor'; if (n === lage || E.offen()) return; const erst = !lage; lage = n;
    if (n !== 'tor') { stellen(fig.yahya_wadi, n === 'kammer' ? O.kammer_a : O.hof_a); stellen(fig.vorsteherin, n === 'kammer' ? O.kammer_b : O.hof_b); } else if (!erst) { stellen(fig.yahya_wadi, O.tor_b); stellen(fig.vorsteherin, O.tor); }
    if (n === 'fort' && B?.schrein) { if (L.merke('w14_geblieben')) { B.schrein.position.set(...O.saal_mitte.p); B.schrein.rotation.y = O.saal_mitte.blick; } else B.schrein.visible = false; }
  };
  ordnen();
  const nicht = () => !E.offen() && (!klar() || fertig());
  if (fig.yahya_wadi) E.person(fig.yahya_wadi, yahya_hospiz, 'Yahya', { wenn: nicht }); if (fig.vorsteherin) E.person(fig.vorsteherin, vorsteherin, 'der Vorsteherin', { wenn: nicht });
  if (fig.bruder) E.person(fig.bruder, bruder, 'dem Händler');
  if (B?.M.schrein) k.ansprechen.neu({ p: new T.Vector3(...B.M.schrein.p), r: 6.2, hoch: 0.7, text: 'Über das Bruchstück entscheiden', wenn: () => !E.offen() && klar() && !fertig() && lage === 'kammer', los: () => E.starten('schrein', schrein, { rollen: { yahya_wadi: fig.yahya_wadi, vorsteherin: fig.vorsteherin }, wer: 'vorsteherin' }) });

  // Das Irrlicht führt zum Tor, am Karren hinauf, über die Dächer und den Lichtschacht zur Treppe, im Saal von Leuchter zu Leuchter, zuletzt in den Hof und in die Kammer
  const S = M.boss.saal, D = M.boss.hof, boden = M.boss.mitte[1], unter = (R, p) => p.x > R.x0 && p.x < R.x1 && p.z > R.z0 && p.z < R.z1;
  let ziel = 'hin', da = 0, t = 0;
  const naechstes = () => {
    const p = F(), hoch = p.y - boden; if (fertig()) return unter(D, p) || p.z < 14 ? 'vorn' : 'fort';
    const hof = unter(D, p) && hoch < 3.6, saal = unter(S, p) && hoch < 4; if (klar()) return 'kammer';
    if (saal) { const i = B ? B.S.findIndex(S => !S.z.tot) : 0; return i < 0 ? 'hof' : 'saal' + i; }
    if (hof) return B?.alleAn ? 'hof' : B?.hofFrei ? 'hinauf' : ziel;
    if (B?.alleAn) return 'offen'; if (hoch > 3) return p.x > 13.4 ? 'treppe' : 'sprung'; if (p.x > 20 && p.z > 5 && p.z < 14) return 'treppe';
    return p.x < -26 || L.gesagt('vorsteherin.erst') || L.gesagt('yahya_hospiz.erst') ? 'dach' : 'hin';
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; da += dt;
    if (da > 3.5 && !klar()) denken('ankunft');
    if (da > 8.5 && !L.stufe('hospiz') && !klar()) E.folgen({ stufe: { hospiz: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); ordnen(); if (!B) return;
    const p = F(), hoch = p.y - boden, n = B.S.filter(S => S.z.tot).length;
    if (!klar()) {
      if (hoch > 5.8 && p.x > -20 && p.x < 2 && !B.hofFrei) denken('dach'); if (hoch > 5.8 && p.x > 3 && p.x < 8.8) denken('schacht'); if (hoch < 2 && p.x > 9 && p.x < 13 && p.z > 6 && p.z < 14) denken('unten');
      if (unter(S, p) && hoch < 4 && !n) denken('dunkel'); if (n === 1) denken('eins'); if (n === 4) denken('hell');
    }
    if (n === 4 && !L.merke('w14_hospiz_saal')) merken('w14_hospiz_saal');
    if (B.hofFrei && !L.merke('w14_hospiz_hof')) { merken('w14_hospiz_hof'); denken('traeger'); }
    if (klar() && !L.merke('w14_hospiz')) { merken('w14_hospiz'); denken('klar'); }
  };
  return H;
}

// ---------- Insel 15: die Brücke von Safra ----------
function bruecke({ k, E, L, B, M, H, licht, F, denken }) {
  const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), fertig = () => L.merke('w15_bericht'), klar = () => !!B?.besiegt, O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder);
  // Am versperrten Tor, nach dem Sturm auf dem Platz der Brücke. Die zwei Geheilten kommen nur, wenn das Bruchstück im Hospiz geblieben ist
  if (!L.merke('w14_geblieben')) { stellen(fig.geheilt_a, null); stellen(fig.geheilt_b, null); }
  let lage = '';
  const ordnen = () => { const n = klar() ? 'platz' : 'ufer'; if (n === lage || E.offen()) return; const erst = !lage; lage = n; if (n === 'platz' || !erst) { stellen(fig.yahya_wadi, n === 'platz' ? O.platz_a : O.lager_b); stellen(fig.waechter, n === 'platz' ? O.platz_b : O.lager); } };
  ordnen();
  // Was von der Maske zu sehen ist: erst liegt sie auf dem Platz, danach hängt sie am Tor oder ist fort
  let maskeWo = ''; const maskeOrdnen = gleich => { const n = !klar() ? '' : !fertig() ? 'boden' : L.merke('w15_ans_tor') ? 'tor' : 'fort'; if (n === maskeWo || E.offen()) return; maskeWo = n; if (n) B.maskeZeigen(n === 'fort' ? null : n, !gleich && n !== 'boden'); };
  maskeOrdnen(true);
  const nicht = () => !E.offen() && (!klar() || fertig());
  if (fig.yahya_wadi) E.person(fig.yahya_wadi, yahya_bruecke, 'Yahya', { wenn: nicht }); if (fig.waechter) E.person(fig.waechter, waechter_bruecke, 'dem Wächter', { wenn: nicht });
  if (fig.geheilt_a && L.merke('w14_geblieben')) k.ansprechen.neu({ p: () => fig.geheilt_a.k.huelle.position, r: 3.4, hoch: 1.4, text: 'Mit den Geheilten reden', wenn: () => !E.offen(), los: () => E.starten('geheilte', geheilte, { rollen: { geheilt_a: fig.geheilt_a, geheilt_b: fig.geheilt_b }, wer: 'geheilt_a' }) });
  k.ansprechen.neu({ p: () => B?.maskeOrt || B?.mitte, r: 6.5, hoch: 0.6, text: 'Über die Maske entscheiden', wenn: () => !E.offen() && klar() && !fertig() && lage === 'platz', los: () => E.starten('maske', maske, { rollen: { yahya_wadi: fig.yahya_wadi, waechter: fig.waechter }, wer: 'waechter' }) });

  // Das Irrlicht führt durch den Hohlweg ins Bett, unter den Bögen durch, am Pfeiler hinauf und von Horn zu Horn. Tönt ein Horn, eilt es in den nächsten Windschatten
  const nah = (x, z, r) => Math.hypot(F().x - x, F().z - z) < r;
  let ziel = 'hin', da = 0, t = 0, schutz = null, boen = 0, war = B ? 3 - B.stehen : 0;
  const naechstes = () => {
    const p = F(), oben = B?.aufBruecke(p); if (klar()) return fertig() ? 'fort' : 'mitte';
    if (oben) { if (B.eigen === 'auge') return 'mitte'; const h = B.H_.filter(h => !h.z.tot).sort((a, b) => Math.abs(a.z.p.x - p.x) - Math.abs(b.z.p.x - p.x))[0]; return h ? 'horn_' + h.i : 'mitte'; }
    if (p.x < -38 && p.y > 6.5) return ziel === 'hohl' || L.gesagt('waechter_bruecke.erst') || L.gesagt('yahya_bruecke.erst') || p.z > 12 ? 'hohl' : 'hin';
    if (p.x < -20 && p.z > 24) return 'hohl'; if (p.z > 2 && p.x > 12) return 'auf_ost'; if (p.z < -4 && p.x < 2 || p.x < -12 && p.y > .9) return 'auf'; return 'bett';
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };
  const schuetzen = () => {   // jede Böe: hin, warten, danach weiter
    const an = !!B?.boe && B.aufBruecke(F()); if (an && !schutz) { const l = schutz = B.schutzOrt(F()); if (licht) { licht.ruft = true; licht.weg([[l.p[0], l.p[1] + 1.2, l.p[2]], [l.p[0], l.p[1] + 1.4, l.p[2]]]); } boen++; } else if (!an && schutz) { schutz = null; ziel = ''; if (licht) licht.ruft = false; if (boen === 1) denken('boe'); }
  };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; da += dt; schuetzen();
    if (da > 3.5 && !klar()) denken('ankunft');
    if (da > 8.5 && !L.stufe('safra') && !klar()) E.folgen({ stufe: { safra: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; if (!schutz) fuehren(); ordnen(); if (!B) return; maskeOrdnen();
    const p = F(), oben = B.aufBruecke(p), n = 3 - B.stehen;
    if (!klar()) {
      if (p.y < 1.6 && p.z > 30 && p.x > -24) denken('bett'); if (B.gestockt0) denken('stocken'); if (p.y < 3 && p.z < -8 && nah(-6, -14, 9)) denken('lager'); if (p.y < 3 && nah(-15.4, -9.4, 4) && L.merke('gedanke_w15_lager')) denken('aufstieg');
      if (n !== war) { war = n; if (n === 1) denken('eins'); if (n === 2) denken('zwei'); } if (B.weniger && oben && nah(0, 0, 9) && B.eigen === 'sturm') denken('weniger'); if (B.eigen === 'auge' && B.zt > 2 && B.zustand === 'auge') denken('auge');
    }
    if (B.eigen !== 'ruht' && B.eigen !== 'sturm' && !L.merke('w15_bruecke_hoerner')) merken('w15_bruecke_hoerner');
    if (klar() && !L.merke('w15_bruecke')) { merken('w15_bruecke'); denken('klar'); }
  };
  return H;
}

// ---------- Insel 16: die alte Quelle, Ende des zweiten Akts ----------
function quelle({ k, E, L, B, M, H, licht, F, denken }) {
  const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), fertig = () => L.merke('w16_bericht'), klar = () => !!B?.besiegt, O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder);
  const giesst = L.merke('w13_fuehrt'), vorn = L.merke('w15_ans_tor');   // der Gießer zeigt den Weg; hängt die Maske am Osttor, kommt der Wächter gleich mit
  // Erst wartet nur, wer mitgekommen ist, am Eingang der Schlucht. Läuft das Wasser, steht das halbe Wadi im Vorhof
  const DORT = { yahya_wadi: O.hof_a, waechter: O.hof_b, vorsteherin: O.hof_c, gaertner_west: O.hof_d, gaertner_ost: O.hof_e, gefangener: giesst ? O.hof_f : null }, HIER = { yahya_wadi: O.lager, waechter: vorn ? O.lager_b : null, gefangener: giesst ? O.lager_c : null };
  let lage = ''; const ordnen = () => { const n = klar() ? 'hof' : 'lager'; if (n === lage || E.offen()) return; lage = n; for (const art in DORT) stellen(fig[art], (n === 'hof' ? DORT : HIER)[art] || null); };
  ordnen();
  const nicht = () => !E.offen() && (!klar() || fertig());
  if (fig.yahya_wadi) E.person(fig.yahya_wadi, yahya_quelle, 'Yahya', { wenn: nicht }); if (fig.waechter) E.person(fig.waechter, waechter_quelle, 'dem Wächter', { wenn: () => nicht() && (vorn || fertig()) }); if (fig.gefangener && giesst) E.person(fig.gefangener, giesser, 'dem Gießer', { wenn: nicht });
  const mitte = O.hof_m && new T.Vector3(...O.hof_m.p);
  if (mitte) k.ansprechen.neu({ p: mitte, r: 6.5, hoch: 1.0, text: 'Über das Wasser entscheiden', wenn: () => !E.offen() && klar() && !fertig() && lage === 'hof', los: () => E.starten('wasser', wasser, { rollen: Object.fromEntries(Object.keys(DORT).filter(a => fig[a] && DORT[a]).map(a => [a, fig[a]])), wer: 'yahya_wadi' }) });
  // Danach das Schlussbild: die Kamera steigt vom Bach auf und sieht auf das offene Tor
  const V = p => new T.Vector3(...p), S = M.schluss, schluss = S && new Schluss(k, { von: S.von.map(V), bis: S.bis.map(V) });
  const schlussZeigen = () => { if (!schluss || !fertig() || L.merke('akt2_ende')) return; merken('akt2_ende'); schluss.zeigen({ ort: L.name ? 'Wadi Zahir · ' + L.name : 'Wadi Zahir', titel: 'Das Wasser läuft', zeilen: SCHLUSS16(L), ende: 'Ende des zweiten Akts' }); };
  E.beiEnde('wasser', schlussZeigen); H.kamera = dt => schluss?.kamera(dt); H.pruef.schluss = schluss;

  // Das Irrlicht führt durch die Schlucht, am Gerüst hinauf, über Terrasse und Felsen aufs Dach, zum Treppenhaus und in der Wand hinab
  const nah = (x, z, r) => Math.hypot(F().x - x, F().z - z) < r, W = M.boss, [treppe0, treppe1] = M.treppe || [0, 0];
  const wo = () => {
    const p = F(), r = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x) * 180 / Math.PI;
    if (r > 25.2 && r < 29.5 && p.y > 5.4 && p.y < 15.9 && a > treppe0 - 3 && a < treppe1 + 6) return 'treppe';
    if (p.y > 14.5) return p.x < -8 ? 'dach' : 'haus'; if (r < 29 && p.x > -29 && p.y > 2) return 'galerie'; if (r < W.aussen + 1) return 'mitte'; if (p.y > 7) return 'sims'; return p.x > -60 ? 'geruest' : 'hin';
  };
  let ziel = 'hin', da = 0, t = 0, kampfT = 0; const gezaudert = new Set();
  const fuehren = () => { const o = wo(), n = !klar() ? o : fertig() ? 'fort' : !B.offen ? 'mitte' : o === 'mitte' || ziel === 'hinaus' ? 'hinaus' : ['geruest', 'hin'].includes(o) ? 'hinaus' : o; if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };
  // Wer die rote Maske bei sich trägt, vor dem stocken die Maskierten einen Augenblick
  const zaudern = () => { if (!L.merke('w15_getragen') || k.netz?.rolle === 'gast') return; for (const i of M.zaudern || []) { const G = k.gegner?.gruppen?.[i]; if (G?.zustand !== 'kampf' || gezaudert.has(i)) continue; gezaudert.add(i); for (const g of G.glieder) if (g.aktiv && !g.tot) k.gegner.halten?.(g, 2.6); denken('zaudern'); } };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; da += dt; if (B?.koloss?.kampf) kampfT += dt;
    if (da > 3.5 && !klar()) denken('ankunft');
    if (da > 8.5 && !L.stufe('quelle') && !klar()) E.folgen({ stufe: { quelle: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; if (!B) return; fuehren(); ordnen(); zaudern();
    const p = F(), o = wo();
    if (!klar()) {
      if (nah(M.boss.tor.p[0] - 4, 0, 9) && p.y < 3) denken('tor'); if (o === 'sims' && p.z > 8) denken('terrasse'); if (o === 'dach') denken('dach'); if (p.y > 14.5 && nah(0, 0, 6.5)) denken('auge');
      if (o === 'treppe') denken('treppe'); if (o === 'galerie' && !B.koloss?.kampf) denken('galerie'); if (kampfT > 7) denken('koloss'); if (B.eigen === 'faellt' && B.zt > 1.2) denken('klar');
    } else if (B.offen && o === 'geruest') denken('bach');
    if (klar() && !L.merke('w16_quelle')) merken('w16_quelle');
    if (fertig() && !E.offen() && !L.merke('akt2_ende')) schlussZeigen();
  };
  return H;
}
