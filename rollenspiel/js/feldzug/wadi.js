// Zweiter Akt, das Wadi Zahir: Aufbruch vom Lager (Insel 1), die Reise über die Karte und die Geschichte auf den Inseln 11 und 12. Texte in
// texte/wadi.js und texte/wadi12.js.
// Steht in anschluss.js nach geschichte und nutzt deren Gespräche, Untertitel und Folgen (k.dienste.erzaehlen).
import * as T from 'drei';
import { REGIONEN, regionVon } from '../regionen.js?v=n0.121';
import { merken } from './lage.js?v=n0.121';
import { Reise, WAGEN } from './reise.js?v=n0.121';
import { aufbruch, yahya_wadi, waechter, karawane, REISE, GEDANKEN } from './texte/wadi.js?v=n0.121';
import { yahya_garten, gaertner_west, gaertner_ost, teiler, GEDANKEN12 } from './texte/wadi12.js?v=n0.121';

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
  if (regionVon(I).id !== 'wadi') return {};

  // ---------- Insel 11: Leute ----------
  if (I !== '12') for (const f of k.figuren) { const P = LEUTE[f.art]; if (P) E.person(f, P[0], P[1]); }
  E.aktion('reise_nord', () => auf('1')); E.aktion('markt_wadi', () => k.dienste.markt?.({ name: 'Karawane' }));
  const B = k.boss, M = k.marker, licht = k.gruppe?.userData.irrlicht, F = () => k.steuerung.fuss;
  const denker = (insel, texte) => n => { const m = `gedanke_w${insel}_${n}`; if (!L.merke(m)) { merken(m); E.sagen(texte[n]); } };
  if (I === '12') return gaerten({ k, E, L, B, M, H, licht, F, denken: denker(12, GEDANKEN12) });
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
  };
  return H;
}
