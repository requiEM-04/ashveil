// Dritter Akt, der Kaltfjord: die Geschichte auf den Inseln 21 bis 26 (gebaut ist 21). Texte in texte/fjord21.js, alle Namen in namen.js.
// Steht in anschluss.js nach wadi und nutzt Gespräche, Untertitel und Folgen von geschichte (k.dienste.erzaehlen).
import * as T from 'drei';
import { regionVon } from '../regionen.js?v=n0.127';
import { merken } from './lage.js?v=n0.127';
import { kurz } from './namen.js?v=n0.127';
import { lotse, wache, wartende, riegel, GEDANKEN21, STIMME21 } from './texte/fjord21.js?v=n0.127';

export function fjord(k) {
  const E = k.dienste.erzaehlen, I = String(k.insel), H = {}; if (!E || regionVon(I).id !== 'fjord') return H;
  const L = E.lage, B = k.boss, M = k.marker, licht = k.gruppe?.userData.irrlicht, F = () => k.steuerung.fuss;
  const denker = (insel, texte) => n => { const m = `gedanke_w${insel}_${n}`; if (!L.merke(m)) { merken(m); E.sagen(texte[n]); } };
  if (I === '21') return sperre({ k, E, L, B, M, H, licht, F, denken: denker(21, GEDANKEN21) });
  return H;
}

// Stellt eine Figur an einen Platz { p, blick }, ohne Platz ist sie fort
const umstellen = bilder => (f, o) => {
  if (!f) return; const p = o?.p || [0, -80, 0]; if (f.karte != null) { bilder?.zeigen(f.karte, false); f.karte = null; }
  f.k.huelle.position.set(...p); f.blick0 = f.blick = o?.blick ?? 0; f.k.huelle.rotation.y = f.blick; f.saeule?.setTranslation({ x: p[0], y: p[1] + 0.9, z: p[2] });
};

// ---------- Insel 21: die Sperre ----------
function sperre({ k, E, L, B, M, H, licht, F, denken }) {
  const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder), fertig = () => L.merke('w21_bericht'), klar = () => !!B?.besiegt, fort = () => L.eins('w21_durch', 'w21_orte');
  const nah = (x, z, r) => Math.hypot(F().x - x, F().z - z) < r;

  // Erst steht Torunn im Erker über dem Tor. Ist es offen, kommt sie herunter, und eine der Wartenden steht auf. Wer umgestellt wird, wird es nur, solange keiner hinsieht
  const bild = new T.Frustum(), pv = new T.Matrix4(), kugel = new T.Sphere(new T.Vector3(), 3.5);
  const gesehen = (x, y, z, r = 3.5) => { const c = k.grafik?.kamera; if (!c) return false; bild.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); kugel.center.set(x, y, z); kugel.radius = r; return Math.hypot(c.position.x - x, c.position.z - z) < 55 && bild.intersectsSphere(kugel); };
  let lage = '', mengeWeg = false;
  const ordnen = (gleich = false) => {
    if (E.offen()) return; const n = klar() ? 'tor' : 'wall';
    if (n !== lage && (gleich || n === 'wall' || !gesehen(0, 6, -9, 4))) { lage = n; if (n === 'tor') { stellen(fig.torunn, O.torunn_tor); if (!fertig()) stellen(fig.sprecherin, O.tor_a); } }
    if (fertig() && !mengeWeg && fort() && (gleich || !gesehen(-10, 1, -1.5, 9))) { mengeWeg = true; k.gruppe?.userData.mengeFort?.(); stellen(fig.sprecherin, null); }
    if (fertig() && !fort() && fig.sprecherin && !sitzt && (gleich || !gesehen(-5, 1, -4, 6))) { sitzt = true; stellen(fig.sprecherin, O.wartende_a || O.sprecherin); }
  };
  let sitzt = false; ordnen(true);

  const frei = () => !E.offen() && (!klar() || fertig());
  if (fig.eskil) E.person(fig.eskil, lotse, kurz('eskil'));
  // Zu Torunn ruft man vor dem Kampf hinauf: angesprochen wird sie vom Fuß des Tors aus
  const unten = new T.Vector3(0, 0.2, -7.2);
  if (fig.torunn) k.ansprechen.neu({ p: () => lage === 'tor' ? fig.torunn.k.huelle.position : unten, r: 4.6, hoch: 1.6, text: () => lage === 'tor' ? `Mit ${kurz('torunn')} reden` : 'Zum Erker hinaufrufen', wenn: () => frei() && (lage === 'tor' || B?.eigen === 'ruht'),
    los: () => E.starten('torunn', wache, { rollen: { torunn: fig.torunn }, wer: 'torunn' }) });
  if (fig.sprecherin) k.ansprechen.neu({ p: () => fig.sprecherin.k.huelle.position, r: 3, hoch: 1.4, text: 'Mit einer Wartenden reden', wenn: () => frei() && B?.eigen !== 'atem' && !mengeWeg && !(fertig() && fort()), los: () => E.starten('wartende', wartende, { rollen: { sprecherin: fig.sprecherin }, wer: 'sprecherin' }) });
  k.ansprechen.neu({ p: () => fig.sprecherin?.k.huelle.position, r: 5.5, hoch: 1.4, text: 'Über die Wartenden entscheiden', wenn: () => !E.offen() && klar() && !fertig() && lage === 'tor', los: () => E.starten('riegel', riegel, { rollen: { torunn: fig.torunn, sprecherin: fig.sprecherin }, wer: 'sprecherin' }) });

  // Das Irrlicht führt zum Tor, dann von Feuer zu Feuer. Brennen alle, wartet es vor dem Tor
  let ziel = 'hin', da = 0, t = 0, brennt = B ? B.F?.filter(f => f.an).length || 0 : 0, nass = false;
  const naechstes = () => {
    if (!B?.F) return 'hin'; if (klar()) return fertig() ? 'durch' : 'tor'; if (B.eigen !== 'ruht') return 'tor';
    const [w, m, o] = B.F, p = F(), oben = p.y > 7.5; if (ziel === 'hin' && !w.an && !m.an && !o.an && p.z > 5 && !oben && !L.gesagt('torunn.erst')) return 'hin';
    if (!m.an && oben && p.x < 12) return 'mitte'; if (!w.an) return 'west'; if (!m.an) return 'mitte'; return o.an ? 'tor' : oben && p.x < 12 ? 'ost_oben' : 'ost';
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; da += dt;
    if (da > 3.5 && !klar()) denken('ankunft');
    if (da > 8.5 && !L.stufe('sperre') && !klar()) E.folgen({ stufe: { sperre: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); ordnen(); if (!B?.F) return;
    const p = F(), n = B.F.filter(f => f.an).length;
    if (!klar()) {
      if (!n && nah(-1, 8, 14)) denken('dunkel'); if (B.eis?.unter?.(p) > 0.3) denken('eis'); if (k.steuerung.klamm > 0) nass = true; else if (nass) { nass = false; denken('nass'); }
      if (!B.F[0].an && p.y > 3 && nah(-28, 0, 7)) denken('wrack'); if (!B.F[2].an && nah(30, 14, 8)) denken('nase');
      if (k.gegner?.liste.some(g => g.aktiv && !g.tot && g.art === 'nachtgaenger' && g.zustand !== 'lauern' && Math.hypot(g.p.x - p.x, g.p.z - p.z) < 18)) denken('ruf');
      if (n !== brennt) { brennt = n; if (n === 1) denken('eins'); if (n === 2) denken('zwei'); if (n === 3) denken('ansturm'); }
      if (n === 1 && p.y > 7.5 && L.verderbnis >= 2 && !L.merke('w21_stimme')) { merken('w21_stimme'); E.sagen(STIMME21, 'Eine Stimme'); }
    }
    if (klar() && !L.merke('w21_sperre')) { merken('w21_sperre'); denken('klar'); }
  };
  return H;
}
