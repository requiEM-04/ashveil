// Auftakt zum dritten Akt: Ist der zweite zu Ende, liegt das Lager (Insel 1) im Schnee und ist halb leer (leute.js, Winterlager). Zelte, Gespräche und der Aufbruch
// am Reisewagen, dazu die Fahrt zurück aus dem Kaltfjord. Texte in texte/nord.js. Steht in anschluss.js nach wadi und fjord, die Fahrt über die Karte macht reise.js.
import * as T from 'drei';
import { REGIONEN, regionVon } from '../regionen.js?v=n0.132';
import { merken } from './lage.js?v=n0.132';
import { langerWinter, WINTERZELTE } from './leute.js?v=n0.132';
import { WAGEN, aufbrechen } from './reise.js?v=n0.132';
import { beichtbar } from './texte/lager.js?v=n0.132';
import { zelt, zeltLeer, ilka_winter, konrad_winter, yahya_winter, feldherr_winter, jost_winter, konrad_taut, ilka_taut, yahya_taut, feldherr_taut, wagen, GEDANKEN_NORD } from './texte/nord.js?v=n0.132';

export function nord(k) {
  const E = k.dienste.erzaehlen; if (!E || k.heim || !REGIONEN.find(r => r.id === 'fjord')?.offen) return {};
  const I = String(k.insel), L = E.lage, auf = aufbrechen(k, E), hoch = () => auf(L.merke('w22_bericht') ? '22' : '21');   // Eskil legt an, wo er zuletzt stand
  E.aktion('reise_fjord', hoch); E.aktion('reise_wadi', () => auf('11')); E.aktion('reise_lager', () => auf('1'));
  // Ein Eisenring, aufgebogen: liegt auf der Decke im ersten Zelt
  const ringBauen = () => {
    const Z = k.marker.winterring; if (!Z || L.eins('ilka_weg', 'winter_ring')) return null; const G = new T.Group(), eisen = new T.MeshStandardMaterial({ name: 'ringeisen', color: '#5b5650', roughness: 0.42, metalness: 0.85 }), R = 0.1, auf = 1.15;
    const bogen = new T.Mesh(new T.TorusGeometry(R, 0.0135, 10, 44, Math.PI * 2 - auf), eisen); bogen.rotation.set(-Math.PI / 2, 0, auf / 2); G.add(bogen);
    for (const w of [auf / 2, -auf / 2, Math.PI]) { const n = new T.Mesh(new T.CylinderGeometry(0.019, 0.019, w === Math.PI ? 0.03 : 0.022, 10), eisen); n.position.set(R * Math.cos(w), 0, R * Math.sin(w)); n.rotation.set(Math.PI / 2, 0, w); G.add(n); }
    G.traverse(o => { o.castShadow = o.receiveShadow = true; }); G.name = 'winter_ring'; G.position.set(Z.p[0], Z.p[1] + 0.432, Z.p[2]); G.rotation.set(0.05, Z.dreh + 0.7, -0.04); return G;
  };
  const denken = n => { const m = 'gedanke_nord_' + n; if (!L.merke(m)) { merken(m); E.sagen(GEDANKEN_NORD[n]); } };
  const still = () => !E.offen() && !document.body.classList.contains('im-schluss');

  // Überall sonst: Nach dem Ende des zweiten Akts steht der Weg nach Hause im Tagebuch
  if (I !== '1') {
    if (regionVon(I).id === 'fjord') return {};
    let t = 0; return { schritt(dt, spielt) { if (!spielt || !still() || (t += dt) < 6) return; t = 0; if (L.merke('akt2_ende') && !L.stufe('winter')) E.folgen({ stufe: { winter: 'heim' } }); } };
  }

  // ---------- Das Lager ----------
  const winter = langerWinter(), reise = k.dienste.reise, p = new T.Vector3(WAGEN.x, 0.8, WAGEN.z);
  k.ansprechen.neu({ p, r: 4.4, hoch: 1.3, text: 'Am Reisewagen aufbrechen', wenn: () => !E.offen() && !reise?.an && L.merke('fjord_zusage'), los: () => E.starten('wagen', wagen, { rollen: {}, wer: null, ding: p }) });
  let ring = null; const beichte = f => () => beichtbar(L) ? null : f;   // wer noch zu beichten hat, kann das bei Konrad auch im Schnee
  const reden = winter ? { feldherr: () => feldherr_winter, jost: () => jost_winter, konrad: beichte(konrad_winter), ilka: () => ilka_winter, yahya: () => yahya_winter }
    : L.merke('akt3_ende') ? { feldherr: () => feldherr_taut, konrad: beichte(konrad_taut), ilka: () => ilka_taut, yahya: () => yahya_taut } : {};
  const vorher = { ...E.statt }; for (const [art, f] of Object.entries(reden)) E.statt[art] = l => f() || vorher[art]?.(l) || null;
  if (winter) {
    // Blick ins erste Zelt, über das Bettzeug mit dem Ring; die drei sind innen gleich
    const R = k.marker.winterring?.p || [WINTERZELTE[0].x, 0.8, WINTERZELTE[0].z], [bx, bz] = WINTERZELTE[0].ort(0.55, 1.75), [zx, zz] = WINTERZELTE[0].ort(-0.36, -0.1), blicke = { du: [new T.Vector3(bx, R[1] + 1.3, bz), new T.Vector3(zx, R[1] + 0.34, zz), 54] };
    for (const z of WINTERZELTE) {
      const v = new T.Vector3(z.vor[0], 0.75, z.vor[1]);
      k.ansprechen.neu({ p: v, r: 2.6, hoch: 0.5, text: 'In das offene Zelt sehen', wenn: () => !E.offen() && !L.merke('winter_zelt'),
        los: () => E.starten('zelt', L.merke('ilka_weg') ? zeltLeer : zelt, { rollen: {}, wer: null, blicke }) });
    }
    ring = ringBauen(); if (ring) k.gruppe?.add(ring);
  }
  let t = 0, da = 0; return {
    schritt(dt, spielt) {
      if (!spielt || !still()) return; da += dt;
      // Wer den Ring mitnimmt, sieht ihn nicht mehr liegen
      if (ring?.visible && L.merke('winter_ring')) ring.visible = false;
      if (winter && da > 3.2) denken('schnee'); if (!winter && L.merke('akt3_ende') && da > 3.2) denken('taut');
      if ((t += dt) < 1.5) return; t = 0;
      if (winter && da > 7.5 && !L.merke('winter_lager')) { merken('winter_lager'); E.folgen({ stufe: { winter: 'lager' } }); }
      if (L.merke('fjord_zusage')) { reise?.vorladen('karte_nord'); reise?.vorladen('karte'); const f = k.steuerung.fuss; if (!L.merke('besucht_21') && Math.hypot(f.x - p.x, f.z - p.z) < 6) denken('wagen'); }
    },
  };
}
