// Wegweiser: Der Held soll jederzeit wissen, was er gerade will und wo es langgeht, auch wenn er das Spiel am Handy eine Stunde weggelegt hat.
// 1. Zielzeile: Das Ziel des wichtigsten offenen Auftrags steht außerhalb der Kämpfe leise am Rand (#zielzeile, feldzug.css und handy.css). Sie
//    macht Platz, sobald dort etwas anderes steht (Randnotizen, große Gegner, Tafeln; am Handy auch Meldungen und Untertitel).
// 2. Das Irrlicht führt auf den Inseln der Elbfurt dorthin, wo der Auftrag weitergeht: erst zum Feldherrn, dann in den Wald, nach der Apsis zurück
//    ins Lager, im Winter zu den Zelten. Vorher zeigte es dort immer nur den Weg nach draußen. Zweiter und dritter Akt führen selbst (wadi.js, fjord.js).
// Wege: Punkte [x, y, z] (y = Schwebehöhe) und wer mit wem verbunden ist, im Spiel mit Strahlen auf 0,5 m vermessen; der kürzeste Weg gewinnt.
import * as T from 'drei';

const NETZE = {
  1: {
    punkte: { feuer: [44.2, 2.2, 120.3], suedwest: [45.3, 2.2, 122.9], anfang: [47.8, 2.2, 124.8], sued: [52.3, 2.2, 124.8], tor: [55.3, 2.2, 122.3], platz: [59.8, 2.2, 122.3], tisch: [63.6, 2.2, 118.5], feld: [66, 2.2, 117.1],
      ost: [52.6, 2.2, 117.3], bank: [51.4, 2.2, 115.4], ilka: [49.3, 2.2, 122], suedost: [55.3, 2.2, 128.5], hang: [51.3, 2.2, 131.8], weide: [43.8, 2.2, 132.8], wagen: [46.4, 2.6, 136], hinten: [62, 2.2, 111.6], zeltgasse: [69, 2.2, 110.6], zelte: [76.3, 2.2, 108.2],
      nordwest: [53.8, 2.2, 102.5], pfad: [41.3, 2.2, 89.3], norden: [41.3, 1.4, 69], westen: [34.3, 2.2, 122.6] },
    kanten: 'feuer-suedwest suedwest-anfang suedwest-westen suedwest-weide suedwest-ilka anfang-sued anfang-ilka sued-tor sued-ilka tor-platz platz-tisch tisch-feld tisch-ost ost-feld ost-ilka ost-bank tor-suedost suedost-hang hang-wagen weide-wagen feuer-weide hinten-tisch hinten-feld hinten-bank hinten-zeltgasse zeltgasse-zelte zeltgasse-feld hinten-nordwest nordwest-pfad pfad-norden feuer-pfad',
    faden: 'westen',   // hier schließt der Weg der Karte an (marker.irrlicht ohne den ersten Punkt am Feuer): durch den Wald zur Furt
  },
  4: {
    weit: 12,   // weiter weg vom Weg gilt der Held als verlaufen, dann kommt das Licht zu ihm (sonst 22 m)
    punkte: { tor: [-80, 15.3, -73], hof: [-80, 15.3, -82], mitte: [-79.8, 15.3, -98], magister: [-81, 15.4, -104], seite: [-97.4, 15.3, -98.3], gang: [-98.3, 15.3, -109.6], schwelle: [-101.8, 15.2, -110.4], archiv: [-105, 15.5, -111.6],
      saeulen: [-75, 15.3, -92.5], ecke: [-74.6, 15.3, -88.3], hinaus: [-68.6, 15.3, -84], krypta: [-90.4, 15.4, -122.6], chor: [-97.8, 15.4, -122.8], altar: [-86.8, 15.4, -121.8], schiff: [-86, 15.4, -110], mauer: [-100, 15.3, -76], hofweg: [-88, 15.3, -76] },
    kanten: 'tor-hof hof-mitte hof-seite mitte-magister mitte-seite seite-gang gang-schwelle schwelle-archiv mitte-saeulen saeulen-ecke ecke-hinaus hof-hinaus krypta-chor chor-gang krypta-altar altar-schiff schiff-magister mauer-hofweg hofweg-hof tor-hofweg',
  },
  7: { punkte: { chor: [-64, 15.4, -131], schutt: [-62.4, 15.6, -128.6], pforte: [-60.5, 15.4, -126.4], vorn: [-57.8, 15.3, -121.4], bogen: [-60.4, 15.3, -123.6] }, kanten: 'chor-schutt schutt-pforte vorn-bogen bogen-pforte' },
};
const ENDE1 = ['rom', 'stadt', 'weisheit', 'collegium', 'feuer', 'geteilt', 'ohne'].map(w => 'akt1_ende_' + w);

// Wohin es auf dieser Insel gerade geht: Name eines Punkts, 'faden' (Weg der Karte bis zum Ende), 'zurueck' (derselbe rückwärts) oder { bei: Figur }
function wohin(I, k, L) {
  const m = (...x) => L.merke(...x), bei = art => { const f = k.figuren.find(f => f.art === art); return f ? { bei: f } : null; };
  if (I === '1') {
    if (m('akt3_ende')) return 'feuer';
    if (m('akt2_ende')) return m('fjord_zusage') ? 'wagen' : m('winter_gehoert') ? bei('yahya') : m('winter_zelt') ? (m('kennt_ilka') && !m('ilka_weg') && bei('ilka')) || bei('konrad') : 'zelte';
    if (m('wadi_zusage')) return 'wagen';
    if (L.eins(...ENDE1)) return bei('yahya');
    if (m('torZu')) return m('tor_bericht') && m('archiv') && !m('archiv_fertig') ? 'feld' : bei('feldherr');
    return L.stufe('tor') ? 'faden' : bei('feldherr');
  }
  if (I === '4') {
    if (m('archiv') || L.eins('besucht_6', 'besucht_7')) return 'hinaus';
    const G = k.gegner?.gruppen?.find(g => g.glieder.some(x => x.w.magier)); return G && G.zustand !== 'besiegt' && !G.glieder.every(x => x.tot) ? 'magister' : 'archiv';
  }
  if (I === '7') return m('torZu') ? 'pforte' : 'faden';
  if (I === '8') return k.von === '9' ? 'zurueck' : 'faden';
  if (I === '9') return m('bruecke_fertig') && k.gegner?.gruppen?.every(g => g.zustand === 'besiegt') && (!k.boss || k.boss.besiegt) ? 'zurueck' : 'faden';
  return 'faden';
}

export function wegweiser(k) {
  const E = k.dienste.erzaehlen, I = String(k.insel); if (!E || k.heim) return {};
  const L = E.lage, F = () => k.steuerung.fuss, handy = !!globalThis.HANDY?.an, an = (id, k = 'an') => !!document.getElementById(id)?.classList.contains(k);

  // ---------- Zielzeile ----------
  const zeile = document.createElement('p'); zeile.id = 'zielzeile'; document.body.append(zeile);
  let ruhe = 0, text = '', frisch = 0;
  const zielText = () => {
    const a = k.dienste.auftrag?.() || [], o = a.find(x => !x.fertig); if (o) return o.ziel;
    if (a.length || L.merke('torZu')) return '';
    return I === '1' ? 'Sprich mit dem Feldherrn am Zelt mit den roten Fahnen' : I === '2' ? 'Geh zum Friedhof' : '';   // wer ohne den Feldherrn loszieht, bekommt seinen Auftrag erst auf Insel 3
  };
  const besetzt = () => E.offen() || an('bossleiste') || !!document.querySelector('#feldzugRand > *') || (handy && (an('meldung') || an('gelernt') || !E.still()));
  const zeileZeigen = (dt, spielt) => {
    const z = zielText(); if (z !== text) { text = z; frisch = 0; if (z) zeile.textContent = z; }
    ruhe = !spielt || !text || k.waffen.imKampf() || k.zustand.tot || besetzt() ? 0 : ruhe + dt; const da = ruhe > 1.6;
    zeile.classList.toggle('da', da); if (da) frisch += dt; zeile.classList.toggle('leise', frisch > 9);
  };

  // ---------- Irrlicht ----------
  const licht = k.gruppe?.userData.irrlicht, N = NETZE[I], faden = k.marker?.irrlicht || [], eigen = licht && (N || I === '8' || I === '9');
  const P = {}, K = {}, kante = (a, b) => { const d = Math.hypot(...P[a].map((c, i) => c - P[b][i])); (K[a] ||= []).push([b, d]); (K[b] ||= []).push([a, d]); };
  if (eigen) {
    if (N) { Object.assign(P, N.punkte); for (const l of N.kanten.split(' ')) kante(...l.split('-')); }
    if (!N || N.faden) { const f = N ? faden.slice(1) : faden; f.forEach((p, i) => { P['f' + i] = p; if (i) kante('f' + (i - 1), 'f' + i); }); if (N) kante(N.faden, 'f0'); P.faden = P['f' + (f.length - 1)]; P.zurueck = P.f0; if (f.length > 1) { kante('faden', 'f' + (f.length - 2)); kante('zurueck', 'f1'); } }
  }
  const _a = new T.Vector3(), _r = new T.Vector3();
  const naechster = (p, sicht) => {   // nächster Punkt des Netzes, wenn möglich einer, den man von dort aus sieht
    const l = Object.keys(P).filter(n => n !== 'faden' && n !== 'zurueck').map(n => [n, Math.hypot(P[n][0] - p.x, P[n][2] - p.z)]).sort((a, b) => a[1] - b[1]).slice(0, 6);
    if (sicht) for (const [n, d] of l) { if (d < 0.6) return n; _a.set(p.x, p.y + 1.3, p.z); _r.set(P[n][0] - p.x, 0, P[n][2] - p.z).normalize(); if (k.kam.frei(_a, _r, d) > d - 0.4) return n; }
    return l[0][0];
  };
  const suche = (a, b) => {
    const D = { [a]: 0 }, vor = {}, offen = new Set([a]);
    while (offen.size) { let n = null; for (const x of offen) if (n === null || D[x] < D[n]) n = x; offen.delete(n); if (n === b) break; for (const [x, d] of K[n] || []) if (!(D[x] <= D[n] + d)) { D[x] = D[n] + d; vor[x] = n; offen.add(x); } }
    const l = [b]; while (vor[l[0]]) l.unshift(vor[l[0]]); return l[0] === a ? l : null;
  };
  const fuehren = (ziel, erst = false) => {
    const p = F(), start = naechster(p, true), s = ziel.bei?.k.huelle.position, ende = s ? naechster(s) : ziel; if (!P[ende]) return;
    const l = suche(start, ende); if (!l) return; const w = l.map(n => P[n]);
    if (s) { const q = P[ende], d = Math.hypot(q[0] - s.x, q[2] - s.z) || 1; w.push([s.x + (q[0] - s.x) / d * 0.5, s.y + 2.25, s.z + (q[2] - s.z) / d * 0.5]); }   // über dem, der gemeint ist
    if (w.length > 1 && Math.hypot(w[0][0] - p.x, w[0][2] - p.z) < 2.5) w.shift();   // nicht erst auf der Stelle kreisen
    // Ist es weit weg oder nicht im Bild, taucht es erst vor dem Helden auf und zieht dann los: so sieht man, wohin
    const o = licht.obj.position, g = k.kam.gier, vx = -Math.sin(g), vz = -Math.cos(g), dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), sieht = d < 16 && d > 2 && (dx * vx + dz * vz) / d > 0.75;
    if (sieht && !erst) { licht.weg(w); return; }
    const frei = Math.min(6, k.kam.frei(_a.set(p.x, p.y + 1.4, p.z), _r.set(vx, 0, vz), 6)) - 0.7; _a.set(p.x + vx * frei, p.y + 1.5, p.z + vz * frei);
    licht.weg(w, { von: _a, warten: erst ? 3 : 1.3 });
  };
  let war = null, takt = 0, fern = 0, da = 0;
  const lichtSchritt = (dt, spielt) => {
    if (!eigen) return; licht.leise = E.offen(); if (!spielt || (da += dt) < 0.6 || (takt -= dt) > 0) return; takt = 0.5;
    const z = wohin(I, k, L); if (!z) return; const name = z.bei?.art || z;
    // Verlaufen oder umgekehrt: nach kurzer Zeit kommt es und zeigt den Weg von hier
    const w = licht.aufWeg(F()); fern = w.d > (N?.weit || 22) || licht.s - w.s > 34 ? fern + 0.5 : 0;
    if (name === war && fern < 3) return; fern = 0;
    if (war === null && name === 'faden' && w.d < 24) { war = name; return; }   // steht schon richtig
    const erst = war === null; war = name; fuehren(z, erst);
  };

  return {
    schritt(dt, spielt) { zeileZeigen(dt, spielt); lichtSchritt(dt, spielt); },
    pruef: { wegweiser: { wohin: () => wohin(I, k, L), P, K, suche, fuehren, zeile, get war() { return war; } } },
  };
}
