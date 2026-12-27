// Dritter Akt, der Kaltfjord: die Geschichte auf den Inseln 21 bis 26 (21 bis 26). Texte in texte/fjord21.js bis fjord26.js, alle Namen in namen.js.
// Steht in anschluss.js nach wadi und nutzt Gespräche, Untertitel und Folgen von geschichte (k.dienste.erzaehlen).
import * as T from 'drei';
import { regionVon } from '../regionen.js?v=n0.132';
import { merken } from './lage.js?v=n0.132';
import { kurz } from './namen.js?v=n0.132';
import { lotse, wache, wartende, riegel, GEDANKEN21, STIMME21 } from './texte/fjord21.js?v=n0.132';
import { kerbholz, hafen, waren, GEDANKEN22, STIMME22 } from './texte/fjord22.js?v=n0.132';
import { wachbuch, waechterin, GEDANKEN23, STIMME23 } from './texte/fjord23.js?v=n0.132';
import { kette, betten, kerben, deserteur, weberin, koch, sohn, erste, danach, SPUREN, RINGE24, GEDANKEN24, STIMME24 } from './texte/fjord24.js?v=n0.132';
import { ringwand, tafel, letzter, zeichen, pakt, ringFertig, GEDANKEN25, STIMME25 } from './texte/fjord25.js?v=n0.132';
import { torunn26, eskil26, mikkel26, ragna26, ilka26, yahya26, hedda26, stimme, leute, haende, GEDANKEN26, STIMME26, SCHLUSS26 } from './texte/fjord26.js?v=n0.132';
import { Schluss } from './schluss.js?v=n0.132';

export function fjord(k) {
  const E = k.dienste.erzaehlen, I = String(k.insel), H = {}; if (!E || regionVon(I).id !== 'fjord') return H;
  const L = E.lage, B = k.boss, M = k.marker, licht = k.gruppe?.userData.irrlicht, F = () => k.steuerung.fuss;
  const denker = (insel, texte) => n => { const m = `gedanke_w${insel}_${n}`; if (!L.merke(m)) { merken(m); const t = texte[n]; E.sagen(typeof t === 'function' ? t(L) : t); } };
  E.aktion('markt_fjord', () => k.dienste.markt?.({ name: 'Eskils Kisten', ort: 'fjord', preis: L.merke('w22_behalten') ? 0.9 : L.merke('w22_feilschen_gut') ? 0.85 : L.merke('w22_feilschen_schlecht') ? 1.1 : 1 }));
  norden(L, M);
  if (I === '21') return sperre({ k, E, L, B, M, H, licht, F, denken: denker(21, GEDANKEN21) });
  if (I === '22') return ankerplatz({ k, E, L, B, M, H, licht, F, denken: denker(22, GEDANKEN22) });
  if (I === '23') return rabenstieg({ k, E, L, B, M, H, licht, F, denken: denker(23, GEDANKEN23) });
  if (I === '24') return kuestenhof({ k, E, L, B, M, H, licht, F, denken: denker(24, GEDANKEN24) });
  if (I === '25') return felsgaenge({ k, E, L, B, M, H, licht, F, denken: denker(25, GEDANKEN25) });
  if (I === '26') return steingang({ k, E, L, B, M, H, licht, F, denken: denker(26, GEDANKEN26) });
  return H;
}

// Stellt eine Figur an einen Platz { p, blick }, ohne Platz ist sie fort
const umstellen = bilder => (f, o) => {
  if (!f) return; const p = o?.p || [0, -80, 0]; if (f.karte != null) { bilder?.zeigen(f.karte, false); f.karte = null; }
  f.k.huelle.position.set(...p); f.blick0 = f.blick = o?.blick ?? 0; f.k.huelle.rotation.y = f.blick; f.saeule?.setTranslation({ x: p[0], y: p[1] + 0.9, z: p[2] });
};

// Ankerplatz und Rabenstieg gehen in beliebiger Reihenfolge, erst nach beiden ist der Weg zum Küstenhof frei, nach dem Hof der zu den Felsgängen, nach dem Feuer im Fels der hinab zum Steingang
// Der Ausgang auf der Insel selbst fragt den Marker (elbfurt.js uebergaengeBauen, wenn), sonst ginge er erst beim nächsten Besuch auf
const WEGE = [['w24_offen', 'w22_bericht', 'w23_bericht'], ['w25_offen', 'w24_bericht'], ['w26_offen', 'w25_bericht']];
const norden = (L, M) => { for (const [weg, ...nach] of WEGE) if (!M[weg] && (L.merke(weg) || L.merke(...nach))) { merken(weg); M[weg] = true; } };

// Sieht der Spieler eine Stelle gerade? Wer umgestellt wird, wird es nur, solange keiner hinsieht
const blickfeld = k => {
  const bild = new T.Frustum(), pv = new T.Matrix4(), kugel = new T.Sphere(new T.Vector3(), 3.5);
  return (x, y, z, r = 3.5) => { const c = k.grafik?.kamera; if (!c) return false; bild.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); kugel.center.set(x, y, z); kugel.radius = r; return Math.hypot(c.position.x - x, c.position.z - z) < 55 && bild.intersectsSphere(kugel); };
};

// ---------- Insel 21: die Sperre ----------
function sperre({ k, E, L, B, M, H, licht, F, denken }) {
  const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder), fertig = () => L.merke('w21_bericht'), klar = () => !!B?.besiegt, fort = () => L.eins('w21_durch', 'w21_orte');
  const nah = (x, z, r) => Math.hypot(F().x - x, F().z - z) < r;

  // Erst steht Torunn im Erker über dem Tor. Ist es offen, kommt sie herunter, und eine der Wartenden steht auf. Wer umgestellt wird, wird es nur, solange keiner hinsieht
  const gesehen = blickfeld(k);
  let lage = '', mengeWeg = false;
  const ordnen = (gleich = false) => {
    if (E.offen()) return; const n = klar() ? 'tor' : 'wall';
    if (n !== lage && (gleich || n === 'wall' || !gesehen(0, 6, -9, 4))) { lage = n; if (n === 'tor') { stellen(fig.torunn, O.torunn_tor); if (!fertig()) stellen(fig.sprecherin, O.tor_a); } }
    if (fertig() && !mengeWeg && fort() && (gleich || !gesehen(-10, 1, -1.5, 9))) { mengeWeg = true; k.gruppe?.userData.mengeFort?.(); stellen(fig.sprecherin, null); }
    if (fertig() && !fort() && fig.sprecherin && !sitzt && (gleich || !gesehen(-5, 1, -4, 6))) { sitzt = true; stellen(fig.sprecherin, O.wartende_a || O.sprecherin); }
  };
  let sitzt = false; ordnen(true); if (L.merke('w22_bericht')) stellen(fig.eskil, null);   // er steht jetzt am Hafenfeuer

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

// ---------- Insel 22: der Ankerplatz ----------
function ankerplatz({ k, E, L, B, M, H, licht, F, denken }) {
  const eskil = k.figuren.find(f => f.art === 'eskil'), O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder), gesehen = blickfeld(k), fertig = () => L.merke('w22_bericht');
  const nah = (x, z, r) => Math.hypot(F().x - x, F().z - z) < r, da = f => f && f.k.huelle.position.y > -50, holz = () => L.merke('w22_kerbholz');

  // Eskil kommt, sobald jemand das Hafenfeuer anzündet: oben neben die Kisten oder unten an die Treppe, je nachdem, wo gerade keiner hinsieht
  let wartet = 0;
  const ordnen = (gleich = false) => {
    if (!eskil || da(eskil) || E.offen() || !(fertig() || B?.feuerAn || B?.F?.f > 0.4)) return; if (gleich) { stellen(eskil, O.eskil); return; }
    if (B.feuerAn) wartet += 0.4; const o = [O.eskil, O.eskil_kommt].find(({ p: [x, y, z] }) => !nah(x, z, 1.7) && !gesehen(x, y + 1, z, 1.6)) || (wartet > 9 ? O.eskil_kommt : null);
    if (o) { stellen(eskil, o); wartet = 0; }
  };
  ordnen(true);
  if (O.kerbholz) { const p = new T.Vector3(...O.kerbholz.p); k.ansprechen.neu({ p, r: 2.6, hoch: 0.1, text: 'Die Kerbhölzer ansehen', wenn: () => !E.offen() && !holz() && !fertig() && !k.waffen.imKampf?.(), los: () => E.starten('kerbholz', kerbholz, { rollen: {}, wer: null, ding: p }) }); }
  if (eskil) k.ansprechen.neu({ p: () => eskil.k.huelle.position, r: 3.4, hoch: 1.6, text: () => fertig() ? `Mit ${kurz('eskil')} handeln` : `Mit ${kurz('eskil')} reden`, wenn: () => !E.offen() && da(eskil),
    los: () => fertig() ? E.starten('waren', waren, { rollen: { eskil }, wer: 'eskil' }) : E.starten('hafen', hafen, { rollen: { eskil }, wer: 'eskil' }) });

  // Das Irrlicht: durch das schräge Schiff, die Gasse entlang ins Bootshaus, dann aufs Becken und zuletzt zum Feuer
  let ziel = 'hin', uhr = 0, t = 0, kampf = 0, wach = false;
  const naechstes = () => {
    const p = F(); if (!B) return 'hin';
    if (B.besiegt) return fertig() ? (L.merke('w23_bericht') ? 'norden' : 'steig') : B.feuerAn && !holz() && da(eskil) && L.gesagt('hafen.ohne') ? 'haus' : 'feuer';
    if (B.zustand !== 'ruht' || holz()) return 'becken'; if (p.y > 3.6 && p.z > -20 && p.z < 23) return 'oben';
    return p.z > 33 ? 'hin' : p.z > 22 && !B.lampeAn ? 'schiff' : p.z > 3 ? 'gasse' : 'haus';
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; uhr += dt; if (uhr > 3.5 && !fertig()) denken('ankunft');
    if (uhr > 8.5 && !L.stufe('anker')) E.folgen({ stufe: { anker: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); ordnen(); norden(L, M); if (!B) return; const p = F();
    if (!wach && B.lampeAn) { wach = true; denken('lampe'); }
    if (B.feuerAn && da(eskil) && !fertig() && (wartet += 0.4) > 3) denken('eskil');
    if (B.besiegt) { if (!L.merke('w22_anker')) merken('w22_anker'); if (!fertig() && !B.feuerAn) denken('klar'); if (B.feuerAn && !L.merke('w22_feuer')) merken('w22_feuer'); }
    else {
      if (nah(0.5, 60, 7)) denken('rinne'); if (nah(2.4, 32, 5) && !B.lampeAn) denken('schiff'); if (nah(1.6, 18, 5) && p.y < 2) denken('rahen');
      if (nah(-28, -17.5, 6)) denken('haus'); if (B.zustand === 'ruht' && nah(B.p.x, B.p.z, 27)) denken('becken');
      kampf = B.kampf ? kampf + 0.4 : 0; if (kampf > 22 && !B.traeger.eingebrochen) denken('schwer');
    }
    if (nah(18, -8, 4.5)) denken('loch'); if (nah(9.8, -4, 4) && p.y < 1.2) denken('kiel');
    if (B.besiegt && L.verderbnis >= 2 && !L.merke('w22_stimme')) { merken('w22_stimme'); E.sagen(STIMME22, 'Eine Stimme'); }
  };
  return H;
}

// ---------- Insel 23: der Rabenstieg ----------
function rabenstieg({ k, E, L, B, M, H, licht, F, denken }) {
  const ragna = k.figuren.find(f => f.art === 'ragna'), O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder), gesehen = blickfeld(k), fertig = () => L.merke('w23_bericht'), brennt = () => L.merke('w23_feuer');
  const nah = (x, z, r, y = null, hoch = 4) => Math.hypot(F().x - x, F().z - z) < r && (y == null || Math.abs(F().y - y) < hoch), da = f => f && f.k.huelle.position.y > -50;
  if (B) { B.belohnen = n => k.zustand?.erfahrung?.(n); B.hafen = L.merke('w22_feuer'); }

  // Hat die Wächterin aufgegeben, sitzt sie dort im Schnee, wo die Raben sie eingehüllt haben. Brennt das Steigfeuer, steht sie oben am Feuer
  let ort = '', wartet = 0;
  const setzen = (n, o) => { ort = n; wartet = 0; stellen(ragna, o); if (ragna.k.hat('Verwundet_Sitzen')) ragna.k.halte(n === 'unten' ? 'Verwundet_Sitzen' : null, { schleife: true, voll: true, ein: 0 }); };
  const ordnen = (gleich = false) => {
    if (!ragna || !B || E.offen() || ort === 'oben') return;
    if (brennt()) { const [x, y, z] = O.ragna_feuer.p; wartet += 0.4; if (gleich || (!nah(x, z, 1.7) && !gesehen(x, y + 1, z, 1.6) && !(da(ragna) && gesehen(...ragna.k.huelle.position.toArray(), 1.6))) || wartet > 12) setzen('oben', O.ragna_feuer); }
    else if (B.besiegt && ort !== 'unten') { const w = B.waechterin, p = !gleich && (w?.endP || (w?.p.y > 40 ? w.p : null)); if (gleich) setzen('unten', O.ragna); else if (B.uhr - (B.freiT ?? 0) > 1.45) setzen('unten', p ? { p: [p.x, B.hoehe(p.x, p.z), p.z], blick: Math.atan2(F().x - p.x, F().z - p.z) } : O.ragna); }
  };
  ordnen(true);
  E.aktion('schneewand', () => B?.verschuetten?.());
  if (ragna) k.ansprechen.neu({ p: () => ragna.k.huelle.position, r: 3.2, hoch: 1.4, text: () => `Mit ${kurz('ragna')} reden`, wenn: () => !E.offen() && da(ragna), los: () => E.starten('waechterin', waechterin, { rollen: { ragna }, wer: 'ragna' }) });
  if (O.buch) { const p = new T.Vector3(...O.buch.p); k.ansprechen.neu({ p, r: 2.4, hoch: 0.6, text: 'Den gedeckten Tisch ansehen', wenn: () => !E.offen() && !L.merke('w23_buch') && !k.waffen.imKampf?.(), los: () => E.starten('wachbuch', wachbuch, { rollen: {}, wer: null, ding: p }) }); }
  if (O.nest) { const p = new T.Vector3(...O.nest.p); k.ansprechen.neu({ p, r: 2.6, hoch: 0.4, text: 'In das Nest greifen', wenn: () => !E.offen() && !L.merke('w23_ring'), los: () => { E.folgen({ merke: 'w23_ring', geben: { xp: 120 }, chronik: 'Im Rabennest auf der Felsnadel lag ein eiserner Ring mit einer Kerbe.' }); denken('ring'); } }); }

  // Das Irrlicht steigt voraus, von Absatz zu Absatz
  let ziel = 'hin', uhr = 0, t = 0, trug = false;
  const naechstes = () => {
    const p = F(); if (fertig()) return p.z < -14 && p.y > 48 || L.merke('w24_offen') ? 'norden' : 'korb'; if (B?.besiegt) return 'feuer';
    if (p.y > 52) return 'fels'; if (p.x < -8 && p.y > 32) return p.z > 47 && !B?.kaminAn ? 'huette' : 'fall'; if (p.y > 21.4 && p.z < 9 || p.x < 7 && p.y > 21) return 'sims'; return p.z < 52 ? 'rinne' : 'hin';
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; uhr += dt; if (uhr > 3.5 && !fertig()) denken('ankunft');
    if (uhr > 8.5 && !L.stufe('steig')) E.folgen({ stufe: { steig: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); ordnen(); norden(L, M); if (!B) return; const p = F();
    if (B.feuerAn && !brennt()) { merken('w23_feuer'); denken(L.merke('w22_feuer') ? 'zwei' : 'eins'); }
    if (B.besiegt && !L.merke('w23_waechterin')) { merken('w23_waechterin'); denken('frei'); }
    if (!B.besiegt) {
      if (nah(M.orte.buch.p[0], M.orte.buch.p[2], 9)) denken('huette'); if (B.raben?.gruppen.some(([, g]) => g.auf && g.mitte.distanceTo(p) < 24)) denken('raben');
      if (B.traegt) trug = true; else if (trug) { trug = false; denken('lawine'); } if (B.mitgerissen) denken('mit');
      if (nah(4.5, 9, 5, 24)) denken('sims'); if (nah(-10, 53, 6, 35) && !B.kaminAn) denken('dunkel'); if (nah(-18.5, 45, 4.5, 35)) denken('fall'); if (p.y > 55.5 && p.y < 60) denken('fels');
    }
    if (B.kaminAn && nah(-17, 59, 7, 34)) denken('kamin'); if (p.y > 62.5 && nah(27.6, -11.6, 6)) denken('hof');
    if (B.besiegt && L.verderbnis >= 2 && !L.merke('w23_stimme')) { merken('w23_stimme'); E.sagen(STIMME23, 'Eine Stimme'); }
  };
  return H;
}

// ---------- Insel 24: der Küstenhof ----------
function kuestenhof({ k, E, L, B, M, H, licht, F, denken }) {
  const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder), gesehen = blickfeld(k), fertig = () => L.merke('w24_bericht'), vorbei = () => L.merke('w24_mitternacht');
  const nah = (x, z, r, y = null, hoch = 3) => Math.hypot(F().x - x, F().z - z) < r && (y == null || Math.abs(F().y - y) < hoch), da = f => f && f.k.huelle.position.y > -50, spuren = () => SPUREN.filter(m => L.merke(m)).length, LEUTE = ['hedda', 'mikkel', 'deserteur', 'weberin', 'berend'];
  if (!B) return H;

  // Am Abend sind alle da. Um Mitternacht gehen die Lichter aus, danach sind die Bänke leer
  const leeren = () => { for (const n of LEUTE) stellen(fig[n], null); k.gruppe?.userData.mengeFort?.(); if (!vorbei()) merken('w24_mitternacht'); };
  B.beiMitternacht = leise => { leeren(); if (!leise) denken('dunkel'); }; B.weniger = (L.merke('w23_verschuettet') ? 1 : 0) + (L.merke('archiv_feuer') ? 1 : 0) + (L.merke('w24_zwei') ? 1 : 0);
  if (vorbei() || fertig()) { leeren(); if (!B.besiegt) B.nachMitternacht?.(); } else for (const n of LEUTE) stellen(fig[n], O[n]);
  E.aktion('mitternacht', () => { B.weniger += L.merke('w24_zwei') ? 1 : 0; B.mitternacht(); });

  const reden = (n, P, name, wenn = () => true) => fig[n] && k.ansprechen.neu({ p: () => fig[n].k.huelle.position, r: 3, hoch: 1.5, text: () => `Mit ${name} reden`, wenn: () => !E.offen() && da(fig[n]) && !vorbei() && B.lage === 'fest' && wenn(), los: () => E.starten(n === 'berend' ? 'koch' : n, P, { rollen: { [n]: fig[n] }, wer: n }) });
  reden('hedda', erste, kurz('hedda')); reden('mikkel', sohn, kurz('mikkel')); reden('deserteur', deserteur, kurz('veit')); reden('weberin', weberin, kurz('aline')); reden('berend', koch, kurz('berend'));
  const spur = (n, ort, P, text, r = 2.6) => { const p = new T.Vector3(...ort.p); k.ansprechen.neu({ p, r, hoch: 0.2, text, wenn: () => !E.offen() && !L.merke('w24_' + n) && !vorbei(), los: () => E.starten(n, P, { rollen: {}, wer: null, ding: p }) }); };
  spur('kette', O.kette, kette, 'Den Amboss ansehen'); spur('betten', O.betten, betten, 'Die Betten ansehen'); spur('kerben', O.kerbpfosten, kerben, 'Den Kerbpfosten ansehen', 3);

  // Nach dem Duell kniet Mikkel dort, wo der letzte Ring gebrochen ist. Auf der Treppe versperrt er niemandem den Weg zum Turm und geht nach dem Gespräch zum Brunnen, sobald keiner hinsieht
  let kniet = false, treppe = false;
  const knien = (gleich = false) => {
    const f = fig.mikkel; if (!f || kniet || !B.besiegt || L.eins('w24_mikkel_fort', 'w24_mikkel_tot')) return; kniet = true; const w = B.mikkel, p = w?.endP; if (!gleich && w?.geschont >= 2 && !L.merke('w24_geschont')) merken('w24_geschont');
    stellen(f, !gleich && p ? { p: [p.x, p.y, p.z], blick: Math.atan2(F().x - p.x, F().z - p.z) } : O.brunnen); if (f.k.hat('Leute_Knien')) f.k.halte('Leute_Knien', { schleife: true, voll: true, ein: 0 });
    treppe = !gleich && !!p && p.y > O.brunnen.p[1] + 0.3; f.saeule?.setEnabled(!treppe);
  };
  const zumBrunnen = () => {
    const f = fig.mikkel, p = f.k.huelle.position, b = O.brunnen.p; if (!da(f) || E.offen() || gesehen(p.x, p.y + 1, p.z, 1.5) || gesehen(b[0], b[1] + 1, b[2], 1.5)) return;
    treppe = false; stellen(f, O.brunnen); f.saeule?.setEnabled(true);
  };
  if (B.besiegt) knien(true);
  if (fig.mikkel) k.ansprechen.neu({ p: () => fig.mikkel.k.huelle.position, r: 3.2, hoch: 1.2, text: () => L.merke('w24_entschieden') ? `Mit ${kurz('mikkel')} reden` : 'Zu ihm hinknien', wenn: () => !E.offen() && kniet && da(fig.mikkel), los: () => E.starten('danach', danach, { rollen: { mikkel: fig.mikkel }, wer: 'mikkel' }) });

  // Das Irrlicht zeigt erst die Halle, dann die Spuren, nach Mitternacht den Weg über die Dächer
  let ziel = M.start && F().x < -10 ? 'hin22' : 'hin', uhr = 0, t = 0, brach = 0, war = 0;
  const naechstes = () => {
    const p = F(); if (fertig()) return 'norden'; if (B.besiegt) return L.merke('w24_entschieden') ? (p.y > 8.6 && p.z < 4 ? 'turm' : 'dach') : 'hof';
    if (vorbei() || B.lage !== 'fest') return !B.halleFrei ? 'halle' : B.gelaeutet ? 'hof' : p.y > 8.8 && p.z < 4 && p.x > 11 ? 'turm' : p.z < 6 || p.y > 6.4 ? 'dach' : 'nord';
    if (!L.gesagt('hedda.erst') || spuren() >= 2) return p.z > 46 ? ziel : 'halle'; return !L.merke('w24_kette') ? 'schmiede' : !L.merke('w24_betten') ? 'betten' : 'halle';
  };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };
  if (ziel === 'hin22') licht?.weg(M.irrlichtWege.hin22);

  H.schritt = (dt, spielt) => {
    if (!spielt) return; uhr += dt; if (uhr > 3.5 && !vorbei()) denken('ankunft'); if (uhr > 8.5 && !L.stufe('hof')) E.folgen({ stufe: { hof: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); const p = F(), w = B.mikkel;
    if (!vorbei() && B.lage === 'fest') {
      if (nah(0, 38, 6)) denken('leer'); if (nah(-13, 33, 4)) denken('kette'); const n = spuren(); if (n !== war && !E.offen()) { if (n === 1 && war === 0) denken('spur'); if (n >= 2) denken('genug'); war = n; }
    } else if (!B.besiegt) {
      if (B.halleFrei && !L.merke('w24_halle')) merken('w24_halle'); if (B.gelaeutet && !L.merke('w24_glocke')) merken('w24_glocke');
      if (B.G(0)?.zustand === 'kampf') denken('tuer'); if (B.halleFrei && p.z < 3 && p.y < 6) denken('hof'); if (p.y > 9.6 && p.z > 4) denken('dach'); if (p.y > 12.2 && p.z < -20) denken('turm');
      if (B.gelaeutet && !B.G(3)?.wartet) denken('kommt'); if (w?.zustand && w.aktiv && !w.tot && B.gelaeutet && Math.hypot(w.p.x - p.x, w.p.z - p.z) < 9) denken('mikkel');
      if (w?.aktiv && !w.tot && w.brach > brach) { E.sagen(RINGE24[brach] || RINGE24[2], kurz('mikkel')); brach = w.brach; } if (L.verderbnis >= 2 && B.halleFrei && !L.merke('w24_stimme')) { merken('w24_stimme'); E.sagen(STIMME24(L), 'Eine Stimme'); }
    } else {
      if (!L.merke('w24_mikkel')) merken('w24_mikkel'); knien(); if (kniet && !L.merke('w24_entschieden')) denken('frei'); if (L.eins('w24_mikkel_fort', 'w24_mikkel_tot') && da(fig.mikkel) && !E.offen() && !L.merke('w24_mikkel_frei')) { stellen(fig.mikkel, null); kniet = true; }
      if (treppe && L.merke('w24_entschieden')) zumBrunnen();
      if (L.merke('w24_entschieden') && !B.feuerAn) denken('korb');
      if (B.feuerAn && !fertig()) { E.folgen({ merke: ['w24_feuer', 'w24_bericht'], stufe: { hof: 'frei' }, geben: { xp: 300 }, chronik: 'Auf dem Glockenturm des Küstenhofs brennt ein Feuer. Der Hof ist leer, sie sind alle zum Berg gegangen.' }); denken('feuer'); norden(L, M); }
    }
  };
  return H;
}

// ---------- Insel 25: die Felsgänge ----------
function felsgaenge({ k, E, L, B, M, H, licht, F, denken }) {
  const O = M.orte || {}, der = k.figuren.find(f => f.art === 'letzter'), fertig = () => L.merke('w25_bericht'), nah = (x, z, r, y = null, hoch = 3) => Math.hypot(F().x - x, F().z - z) < r && (y == null || Math.abs(F().y - y) < hoch); if (!B?.ringZeigen) return H;
  const ding = (ort, r, text, wenn, los, hoch = 0.4) => { const p = new T.Vector3(...ort.p); k.ansprechen.neu({ p, r, hoch, text, wenn: () => !E.offen() && !B.kampf && B.zieht < 0 && wenn(), los: () => los(p) }); };

  // Ringwand: Der eigene Ring hängt nur da, wenn der Held den Satz gesagt hat
  B.ringZeigen(!pakt(L) ? null : L.merke('w25_ring_gebrochen') ? 'bruch' : 'heil');
  ding(O.ringwand, 2.4, () => pakt(L) ? 'Den einen Ring ansehen' : 'Die Ringe ansehen', () => !ringFertig(L), () => E.starten('ringwand', ringwand, { rollen: {}, wer: null, ding: new T.Vector3(...B.M.ring.p) }), 1.4);
  E.aktion('w25_ring_brechen', () => { B.ringBrechen(); const Z = k.zustand, n = Math.min(Math.round(Z.max * 0.2), Math.floor(Z.leben) - 1); if (n > 0) Z.schaden(n); });
  // Steinplatte: der Ring aus dem Rabennest (Insel 23)
  ding(O.kammer, 2.3, () => L.merke('w23_ring') ? 'Den Ring in die Mulde legen' : 'Die Steinplatte ansehen', () => !B.kammer.auf && !(L.merke('gedanke_w25_mulde') && !L.merke('w23_ring')), () => { if (!L.merke('w23_ring')) { denken('mulde'); return; } B.kammerOeffnen(); E.folgen({ merke: 'w25_kammer', geben: { xp: 140 }, chronik: 'Der Ring aus dem Rabennest hat in den Felsgängen eine Kammer geöffnet.' }); denken('kammer'); }, 1.35);

  // Halle der Vorgänger
  ding(O.tafel, 2.0, 'Die Kerben ansehen', () => !L.merke('w25_tafel'), p => E.starten('tafel', tafel, { rollen: {}, wer: null, ding: p }), 0.2);
  const sitzen = () => der?.k.halte(der.k.hat('Lager_Sitzen') ? 'Lager_Sitzen' : 'Verwundet_Sitzen', { schleife: !L.merke('w25_erloest'), zeit: 1, tempo: 0.4, voll: true, ein: 0 }); sitzen();
  E.aktion('w25_umhang', () => { B.umhangAb(); sitzen(); });
  const vorIhm = (([x, y, z], a) => { const v = (vor, hoch, seit) => new T.Vector3(x + vor * Math.sin(a) + seit * Math.cos(a), y + hoch, z + vor * Math.cos(a) - seit * Math.sin(a)); return [v(1.75, 0.78, 0.5), v(0.42, 1.0, 0.05), 38]; })(B.M.letzter.p, B.M.letzter.blick);   // von vorn und etwas von unten, sonst verdeckt die Kapuze sein Gesicht
  if (der) k.ansprechen.neu({ p: () => new T.Vector3(...O.letzter.p), r: 2.5, hoch: 1.3, text: 'Zu ihm hinunterbeugen', wenn: () => !E.offen() && !B.kampf && B.zieht < 0 && !L.merke('w25_erloest'), los: () => E.starten('letzter', letzter, { rollen: { letzter: der }, wer: 'letzter', blicke: { letzter: vorIhm } }) });
  ding(O.zeichen, 5.5, 'Unter das Eis sehen', () => B.besiegt && !L.merke('w25_zeichen'), p => E.starten('zeichen', zeichen, { rollen: {}, wer: null, ding: p }), 0.1);

  // Das Irrlicht führt von Raum zu Raum
  let ziel = 'hin', uhr = 0, t = 0, war = -1, lebenVor = null, sieg = null;
  const naechstes = () => {
    const p = F(); if (p.z < -96) return fertig() ? 'hinab' : 'norden'; if (B.besiegt) return p.z < -53 ? (L.merke('w25_zeichen') || Math.hypot(p.x + 6, p.z + 76) < 9 && uhr - (sieg ?? uhr) > 25 ? 'norden' : 'eis') : p.y > 23 ? 'rund' : wegUnten(p);
    if (p.z < -52) return 'eis'; if (p.y > 23.2 && p.z < -36) return p.x > 3 || !L.merke('w25_letzter', 'w25_tafel') && !L.merke('w25_erloest') ? 'halle' : 'rund'; return wegUnten(p);
  };
  const wegUnten = p => p.z > 27 ? 'hin' : p.x < -7 && !ringFertig(L) ? 'ring' : p.x < 16 && p.z > 0 ? 'schleif' : p.z > -27 && p.x > 14 ? 'schacht' : 'hoch';
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };

  H.schritt = (dt, spielt) => {
    if (!spielt) return; uhr += dt; if (uhr > 3.5 && !fertig() && F().z > 60) denken('ankunft'); if (uhr > 8.5 && !L.stufe('gaenge')) E.folgen({ stufe: { gaenge: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); const p = F(), Z = k.zustand, zieht = B.zieht;
    if (nah(-0.8, 58, 4)) denken('spalt'); if (nah(-14, 29, 3.2)) denken('schuhe'); if (nah(-13, 22, 6)) denken('ringe');
    // Er zieht vorbei: danach weiß man, was es war
    if (zieht >= 0) { if (war !== zieht) lebenVor = Z.leben; war = zieht; } else if (war >= 0) { denken(war ? 'wand' : Z.leben < lebenVor - 15 ? 'getroffen' : 'vorbei'); war = -1; }
    if (nah(23, -29, 6, 13.5)) denken('schacht'); if (p.y > 23.2 && nah(1, -40, 6)) denken('halle'); if (!L.merke('w25_erloest') && nah(O.letzter.p[0], O.letzter.p[2], 7, 24)) denken('atem');
    if (!B.besiegt) { if (p.z < -44 && p.z > -53 && Math.abs(p.x + 6) < 4) denken('rund'); return; }
    if (sieg == null) { sieg = uhr; if (!L.merke('w25_zug')) merken('w25_zug'); }
    if (!fertig() && uhr - sieg > 4) denken('still'); if (!L.merke('w25_zeichen') && uhr - sieg > 11 && nah(-6, -76, 13)) denken('leuchtet'); if (p.z < -113) denken('fenster');
    if (L.eins('w25_ring_gelassen') || L.verderbnis >= 2) { if (!L.merke('w25_stimme') && p.z < -98) { merken('w25_stimme'); E.sagen(STIMME25(L), 'Eine Stimme'); } }
    if (B.feuerAn && !fertig()) { E.folgen({ merke: ['w25_feuer', 'w25_bericht'], stufe: { gaenge: 'frei' }, geben: { xp: 340 }, chronik: 'Im Felsfenster über dem Fjord brennt ein Feuer. Darunter steht das Tor.' }); denken('feuer'); norden(L, M); }
  };
  return H;
}

// ---------- Insel 26: der Steingang, das Ende des Akts ----------
function steingang({ k, E, L, B, M, H, licht, F, denken }) {
  if (!B) return H; const fig = Object.fromEntries(k.figuren.map(f => [f.art, f])), O = M.orte || {}, stellen = umstellen(k.gruppe?.userData.bilder), gesehen = blickfeld(k), fertig = () => L.merke('w26_bericht'), zu = () => L.merke('w26_tor'), ilkaIst = L.merke('ilka_weg');
  const nah = (x, z, r) => Math.hypot(F().x - x, F().z - z) < r, gast = () => k.netz?.rolle === 'gast'; B.haende = haende(L); B.pakt = L.merke('w25_ring_gelassen') || pakt(L) && !L.merke('w25_ring_gebrochen');

  // Am Ufer steht, wer im Akt etwas losgelassen hat. Ist das Tor zu, kommen sie aufs Eis zu den Zwölf. Umgestellt wird nur, solange keiner hinsieht
  const kommt = { torunn: true, eskil: true, mikkel: L.merke('w24_mikkel_frei'), ragna: L.merke('w23_offen'), yahya_wadi: L.merke('w16_bericht'), ilka: L.merke('kennt_ilka') && !ilkaIst };
  const gerettet = () => (L.eins('w26_stimme_frei', 'w26_gehalten') ? (ilkaIst ? 'ilka' : 'hedda') : null);
  let lage = ''; const ordnen = (gleich = false) => {
    if (E.offen() || B.ende && B.ende < 5) return; const n = zu() ? 'eis' : 'ufer'; if (n === lage) return; const R = n === 'eis' ? O.rat : O.ufer; if (!gleich && Object.values(O.rat).concat(Object.values(O.ufer)).some(o => gesehen(o.p[0], o.p[1] + 1, o.p[2], 1.2))) return; lage = n;
    for (const a in kommt) stellen(fig[a], kommt[a] ? R[a] : null); const g = gerettet(); if (n === 'eis' && g) { stellen(fig[g], O.rat[g]); B.stimmeWeg = true; } else if (!kommt.hedda) stellen(fig.hedda, null);
  };
  ordnen(true);
  const reden = { torunn: [torunn26, kurz('torunn')], eskil: [eskil26, kurz('eskil')], mikkel: [mikkel26, kurz('mikkel')], ragna: [ragna26, kurz('ragna')], ilka: [ilka26, 'Ilka'], yahya_wadi: [yahya26, 'Yahya'], hedda: [hedda26, kurz('hedda')] };
  for (const [a, [P, name]] of Object.entries(reden)) if (fig[a]) E.person(fig[a], P, name, { wenn: () => !E.offen() && !B.kampf && fig[a].k.huelle.position.y > -50 && (!zu() || lage === 'eis' && (fertig() || a !== 'torunn')) });
  const mitte = new T.Vector3(...O.rat_m.p); k.ansprechen.neu({ p: mitte, r: 5, hoch: 1.0, text: 'Über die Leute entscheiden', wenn: () => !E.offen() && lage === 'eis' && B.ende >= 5 && !fertig(), los: () => E.starten('leute', leute, { rollen: Object.fromEntries(Object.keys(reden).filter(a => fig[a] && fig[a].k.huelle.position.y > -50).map(a => [a, fig[a]])), wer: 'torunn' }) });

  // Die Kette hängt schlaff, die Stimme kniet auf dem Eis und hält noch fest
  const [mx, my, mz] = B.M.mitte, kniet = new T.Vector3(mx, my + 0.05, mz), S = { ...stimme, name: ilkaIst ? 'Ilka' : L.merke('kennt_hedda') ? kurz('hedda') : 'Eine Frau' };
  k.ansprechen.neu({ p: kniet, r: 3.4, hoch: 1.1, text: () => ilkaIst || L.merke('kennt_hedda') ? `Zu ${S.name} hinknien` : 'Zu ihr hinknien', wenn: () => !E.offen() && B.besiegt && !B.ende && !L.merke('w26_stimme') && B.stimmeDa, los: () => E.starten('stimme', S, { rollen: { stimme: { k: B.stimme.held, art: 'stimme', nach: true } }, wer: 'stimme', blicke: { stimme: [new T.Vector3(mx + 0.75, my + 1.0, mz + 2.0), new T.Vector3(mx, my + 0.92, mz), 38] } }) });
  const loslassen = () => { if (!L.merke('w26_stimme') || B.ende || !B.besiegt) return; B.stimmeGeht = L.merke('w26_stimme_tor'); B.schliessen(); }; E.beiEnde('stimme', loslassen);

  // Schlussbild: die Kamera steigt über dem Eis auf und sieht den Fjord hinunter in die Sonne
  const V = p => new T.Vector3(...p), C = M.schluss, schluss = C && new Schluss(k, { von: C.von.map(V), bis: C.bis.map(V) });
  const schlussZeigen = () => { if (!schluss || !fertig() || L.merke('akt3_ende')) return; merken('akt3_ende'); schluss.zeigen({ ort: L.name ? 'Kaltfjord · ' + L.name : 'Kaltfjord', titel: 'Nur eine Felswand', zeilen: SCHLUSS26(L), ende: 'Ende des dritten Akts' }); };
  E.beiEnde('leute', schlussZeigen); H.kamera = dt => schluss?.kamera(dt); H.pruef = { ...H.pruef, schluss, ordnen, loslassen };

  let ziel = 'hin', uhr = 0, t = 0, ringe = B.offeneRinge, gerufen = false, sieg = null, tag = null;
  const naechstes = () => { const p = F(); if (B.besiegt) return zu() ? (B.ende >= 5 && !fertig() ? 'rat' : 'still') : 'stimme'; return B.kampf ? 'still' : p.z > 49 ? 'hin' : p.z > 29 ? 'eis' : 'kampf'; };
  const fuehren = () => { const n = naechstes(); if (n === ziel) return; ziel = n; const w = M.irrlichtWege?.[n]; if (w) licht?.weg(w); };
  // Ist das Tor zu, hält nichts mehr zusammen, was noch auf dem Eis herumläuft
  const zerfallen = () => { if (gast()) return; for (const G of k.gegner?.gruppen || []) if (G.zustand !== 'besiegt') for (const g of G.glieder) for (let i = 0; i < 9 && !g.tot; i++) k.gegner.schaden(g, 900, {}); };
  H.schritt = (dt, spielt) => {
    B.stimmeRedet = E.offen(); if (!spielt) return; uhr += dt; if (uhr > 3.5 && !zu()) denken('ankunft'); if (uhr > 8.5 && !L.stufe('steingang')) E.folgen({ stufe: { steingang: 'gehoert' } });
    if ((t -= dt) > 0) return; t = 0.4; fuehren(); ordnen(); const p = F(), n = B.offeneRinge;
    if (!B.besiegt) {
      if (nah(2, 45, 5)) denken('tor'); if (nah(0, 34, 4)) denken('eis'); if (nah(2, 10, 9) || nah(-20, -16, 8) || nah(21, -12, 8)) denken('halten'); if (!B.kampf && p.z < 14) denken('schuhe'); if (!B.kampf) { gerufen = false; ringe = 0; return; }
      if (!gerufen) { gerufen = true; denken('kommt'); if (!L.merke('w26_gehoert')) { merken('w26_gehoert'); E.sagen(STIMME26.beginn(L), 'Eine Stimme'); } }
      if (n > ringe) { ringe = n; if (n === 1) { denken('eins'); E.sagen(STIMME26.eins, 'Eine Stimme'); } else if (n === 2) { denken('stimme'); E.sagen(STIMME26.herab(L), 'Eine Stimme'); } } if (B.zustand === 'ruft' && !L.merke('w26_gerufen')) { merken('w26_gerufen'); E.sagen(STIMME26.ruf, 'Eine Stimme'); } return;
    }
    if (sieg == null) { sieg = uhr; if (!L.merke('w26_kette')) merken('w26_kette'); if (L.merke('w26_stimme') && !zu()) loslassen(); } if (!L.merke('w26_stimme') && uhr - sieg > 3) denken('schlaff');
    if (B.ende >= 3 && !zu()) { merken('w26_tor'); zerfallen(); E.folgen({ geben: { xp: 300 }, chronik: 'Das Tor im Steingang ist zu. Dahinter ist nur Fels.' }); tag = uhr; }
    if (tag != null && uhr - tag > 2.5) { denken('zu'); if (uhr - tag > 8 && !L.merke('w26_letztes')) { merken('w26_letztes'); E.sagen(STIMME26.ende, 'Eine Stimme'); } if (uhr - tag > 15) denken('sonne'); }
    if (lage === 'eis' && B.ende >= 5 && !fertig()) denken('rat'); if (fertig() && !E.offen() && !L.merke('akt3_ende')) schlussZeigen();
  };
  return H;
}
