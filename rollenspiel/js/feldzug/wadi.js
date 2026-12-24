// Zweiter Akt, das Wadi Zahir: Aufbruch vom Lager (Insel 1), die Reise über die Karte und die Geschichte auf Insel 11. Texte in texte/wadi.js.
// Steht in anschluss.js nach geschichte und nutzt deren Gespräche, Untertitel und Folgen (k.dienste.erzaehlen).
import * as T from 'drei';
import { REGIONEN, regionVon } from '../regionen.js?v=n0.121';
import { merken } from './lage.js?v=n0.121';
import { Reise, WAGEN } from './reise.js?v=n0.121';
import { aufbruch, yahya_wadi, waechter, karawane, REISE, GEDANKEN } from './texte/wadi.js?v=n0.121';

const LEUTE = { yahya_wadi: [yahya_wadi, 'Yahya'], waechter: [waechter, 'dem Wächter'], karawane: [karawane, 'dem Karawanenführer'] };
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
  for (const f of k.figuren) { const P = LEUTE[f.art]; if (P) E.person(f, P[0], P[1]); }
  E.aktion('reise_nord', () => auf('1')); E.aktion('markt_wadi', () => k.dienste.markt?.({ name: 'Karawane' }));
  if (I !== '11') return H;

  // ---------- Insel 11: der erste Brunnen ----------
  const B = k.boss, M = k.marker, licht = k.gruppe?.userData.irrlicht, F = () => k.steuerung.fuss;
  const denken = n => { if (!L.merke('gedanke_w11_' + n)) { merken('gedanke_w11_' + n); E.sagen(GEDANKEN[n]); } };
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
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); if (!B) return;
    const n = B.S.filter(S => S.z.tot).length;
    if (ziel !== 'brunnen' && !B.besiegt && !n) denken('rand');
    if (B.wolken.length) denken('schwarm');
    if (n !== war) { war = n; if (n === 1) denken('eins'); if (n === 2) denken('zwei'); }
    if (B.besiegt && !L.merke('w11_brunnen')) { merken('w11_brunnen'); denken('klar'); }
  };
  return H;
}
