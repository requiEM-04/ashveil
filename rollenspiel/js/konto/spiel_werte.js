// Werte aus dem laufenden Spiel abgreifen (start.js schließt es einmal an): Besiegte, Schaden, Tode, Ultis, Fähigkeiten,
// Strecke, Sprünge, Spielzeit, Inseln, Räume. Hängt sich an vorhandene Haken (beiSchaden, beiUlti, erfahrung), ändert nichts am Spiel.
// Zählt nur echtes Spiel: Übungspuppen und Strohmänner geben Erfahrung, aber keine Besiegten; Treffer am Mitspieler zählen nicht.
import * as Z from './zaehler.js?v=n0.129';
import { regionVon } from '../regionen.js?v=n0.129';

// bossArt: marker.boss.art der Insel ('glockenleib' zählt als großer Gegner; 'apsis' sind Pfeiler, keine Gegner)
export function werteAnschliessen({ waffen, zustand, steuerung, gegner, boss = null, bossArt = null, mitspieler = null, netz = null, ort = {}, heldGilt = () => true }) {
  Z.starten();
  // Insel besucht; Regionen, die noch geschlossen sind (Vorschau über die Adresse), zählen nicht
  if (ort.karte === 'elbfurt' && regionVon(ort.insel || 1).offen !== false) { Z.insel(+ort.insel || 1); Z.feldzugSetzen('insel', +ort.insel || 1); }
  Z.feldzugSetzen('stufe', zustand.stufe);

  // Treffer und Besiegte (nach dem Haken von start.js, der die Erfahrung vergibt)
  const altSchaden = waffen.beiSchaden;
  waffen.beiSchaden = (ziel, n, folge) => {
    altSchaden?.(ziel, n, folge);
    const g = ziel?.gruppe;
    if (!g || g === mitspieler) return;
    Z.hoch('treffer', Math.round(n));
    if (g !== gegner && g !== boss) return;
    Z.plus('schaden', Math.round(n));
    if (!folge?.besiegt || (g === boss && bossArt === 'apsis')) return;
    Z.plus('besiegt'); Z.feldzugPlus('besiegt');
    if (g === boss || ziel.w?.standhaft) Z.plus('gross');   // Glockenleib und die Standhaften (Hauptmann, Höllengefäß, Zirkelmagister)
  };
  // Ulti (Element und Klasse rufen beide beiUlti)
  const altUlti = waffen.beiUlti;
  waffen.beiUlti = u => { altUlti?.(u); Z.plus('ultis'); };
  // Erfahrung (Gegner, Puppen ein Viertel, Beute)
  const altXp = zustand.erfahrung.bind(zustand);
  zustand.erfahrung = n => { if (!zustand.tot && n > 0) { Z.plus('xp', n); Z.feldzugPlus('xp', n); } altXp(n); };

  // Fähigkeiten: Abklingzeit springt hoch = gerade ausgelöst (Magier: waffen.cd, alle Klassen: waffen.fk.cd)
  const cdAlt = { w: { ...(waffen.cd || {}) }, f: { ...(waffen.fk?.cd || {}) } };
  const cdPruefen = (quelle, alt) => {
    if (!quelle) return;
    for (const k of Object.keys(quelle)) {
      const v = quelle[k] || 0;
      if (v > (alt[k] || 0) + 0.5) Z.faehig(waffen.stand()?.faehig?.find(f => f.k === k)?.titel || k.toUpperCase());
      alt[k] = v;
    }
  };

  let fussAlt = steuerung.fuss.clone(), raumCode = null, stand = { stufe: zustand.stufe, xp: zustand.xp };
  const raeumeGezaehlt = () => { try { return JSON.parse(sessionStorage.getItem('ashveil.raeumeGezaehlt')) || []; } catch (e) { return []; } };
  return {
    // start.js: je Ereignis aus zustand.abholen()
    ereignis(ev) {
      if (ev === 'tod') { Z.plus('tode'); Z.feldzugPlus('tode'); }
      if (ev === 'stufe') { Z.feldzugSetzen('stufe', zustand.stufe); if (heldGilt()) Z.heldStand(zustand.stufe, zustand.xp); else Z.hoch('stufe', zustand.stufe); }
    },
    beute() { Z.plus('beute'); },
    // je Bild nach den festen Schritten; spielt = Maus gefangen (nicht in der Pause), dtEcht in echter Zeit
    bild(dtEcht, spielt) {
      const dt = Math.min(0.25, dtEcht);
      cdPruefen(waffen.cd, cdAlt.w); cdPruefen(waffen.fk?.cd, cdAlt.f);
      const e = steuerung.ereignis;
      if (e === 'sprung' || e === 'doppel') Z.plus('spruenge');
      else if (e === 'luftdash') Z.plus('dashes');
      // Strecke auf dem Boden und in der Luft, ohne Versetzen (Kontrollpunkt, Riss): mehr als 3 m in einem Bild zählt nicht
      const f = steuerung.fuss, d = Math.hypot(f.x - fussAlt.x, f.z - fussAlt.z);
      if (d < 3 && !zustand.tot) Z.plus('strecke', d);
      fussAlt.copy(f);
      // Stand des Helden (Stufe, Erfahrung in der Stufe): zaehler.js legt ihn alle 5 s in den Browser und ins nächste Paket
      if (heldGilt() && (zustand.stufe !== stand.stufe || Math.abs(zustand.xp - stand.xp) >= 1)) {
        stand = { stufe: zustand.stufe, xp: zustand.xp };
        Z.heldStand(stand.stufe, stand.xp);
      }
      if (!spielt || document.hidden) return;
      Z.plus('spielzeit', dt); Z.feldzugPlus('dauer', dt);
      if (netz?.verbunden) {
        Z.plus('gemeinsam', dt); Z.feldzugSetzen('gemeinsam', 1);
        const c = netz.raum?.code;
        if (c && c !== raumCode) {
          raumCode = c;
          const l = raeumeGezaehlt();
          if (!l.includes(c)) { Z.plus('raeume'); try { sessionStorage.setItem('ashveil.raeumeGezaehlt', JSON.stringify([...l, c].slice(-20))); } catch (x) { /* egal */ } }
        }
      }
    },
  };
}
