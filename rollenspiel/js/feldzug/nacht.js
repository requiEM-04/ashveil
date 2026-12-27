// Was ein Vorzeichen auf der gerufenen Insel tut (ruf.js sagt, welche ruft; Zahlen in heim_daten.js, ZEICHEN; Namen und Sätze in texte/heim.js).
// heim.js lässt es laufen, solange die Insel nicht gebrochen ist.
import * as T from 'drei';
import { ZEICHEN } from './heim_daten.js?v=n0.133';
import { ELEMENTE } from '../kampf/elemente.js?v=n0.133';
import { JETZT, elementJetzt } from '../kampf/elementfarben.js?v=n0.133';
import * as toene from '../kampf/toene_datei.js?v=n0.133';

const zw = ([a, b]) => a + Math.random() * (b - a);

// Ascheregen: Glut fällt aus dem Himmel, im Kampf dichter. Sie trifft jeden, der im Kreis steht, also auch die Gegner. Unter einem Dach bricht sie aus
// dem Boden. Jeder im Raum hat seinen eigenen Regen und nimmt nur den eigenen Schaden
function regen(k, A) {
  const F = k.steuerung.fuss, W = k.waffen, fk = W.fk, G = k.gegner, fx = n => k.lokalFx(n), _h = new T.Vector3(0, 1, 0); let warte = 3;
  const einschlag = p => {
    const oben = p.clone().setY(p.y + 0.4);
    fx('feuer')(oben.clone(), 1.3, { dauer: 0.9, welle: 0, erde: false }); fx('ring')(p.clone().setY(p.y + 0.04), '#ff6a2a', A.r, 0.35);
    k.effekte.splitter?.(oben, { n: 12, farbe: '#3a2a22', tempo: 6, dauer: 0.9, groesse: 0.08, stoff: 'stein' }); toene.spiele('feuerball_einschlag', { p, pegel: 0.7 });
    fk.eigenart.still(() => fk.we.knall(p, A.r, A.feind, { wucht: 1, reaktion: 'schwer', brand: 0, bild: false }));
    const x = F.x - p.x, z = F.z - p.z, l = Math.hypot(x, z);
    if (l < A.r && Math.abs(F.y - p.y) < 1.7 && !k.zustand.tot) G.beiTreffer?.({ schaden: Math.round(A.held * (1 - 0.35 * l / A.r)), richtung: new T.Vector3(x, 0, z + 0.01).normalize(), wucht: 1.1, schwer: false });
  };
  const fallen = p => {
    const hoch = p.clone().setY(p.y + 0.6), frei = k.kam.frei(hoch, _h, 16) > 15, von = p.clone().add(new T.Vector3(zw([-5, 5]), 15, zw([-5, 5]))), flug = 0.75, v = p.clone().sub(von).divideScalar(flug); v.y += 4.9 * flug;
    const ort = t => von.clone().addScaledVector(v, t).add(new T.Vector3(0, -4.9 * t * t, 0));   // wo er nach t s ist (GlutBrocken fällt mit 9,8 m/s²)
    k.effekte.zeichen?.setzen({ art: 'warn', farbe: '#ff6a2a', p, r: A.r, dauer: A.warn, fn: (h, u) => { h.u = u; } });
    if (frei) W.spaeter(A.warn - flug, () => {   // ein glühender Brocken mit Schweif und Rußfahne
      const B = W.zauberbild.glutB, war = JETZT.E; elementJetzt(ELEMENTE.schwarzfeuer);
      B?.setzen({ p: von, v, groesse: 0.5, glut: 1.6, abkuehlen: 0, leben: flug, sinken: 0, boden: p.y - 3 }); elementJetzt(war);
      for (let i = 0; i < 14; i++) W.spaeter(flug * i / 14, () => { const t = flug * i / 14;   // etwas voraus: gezeichnet wird er erst im nächsten Bild
        fx('strahl')(ort(Math.max(0, t - 0.17)), ort(Math.min(flug, t + 0.05)), '#ff7a30', 0.16, 0.09, false); if (i % 3 === 1) fx('rauch')(ort(t), { n: 1, farbe: '#2a1a16', groesse: 0.5, dauer: 0.8, tempo: 0.3 }); });
    });
    W.spaeter(A.warn, () => einschlag(p));
  };
  return { fallen, schritt(dt) {
    if ((warte -= dt) > 0) return; const kampf = W.imKampf(); warte = zw(kampf ? A.kampf : A.ruhe);
    const ziele = kampf ? G.liste.filter(g => g.aktiv && !g.tot && g.gr?.zustand === 'kampf' && Math.hypot(g.p.x - F.x, g.p.z - F.z) < 14) : [], g = Math.random() < 0.6 && ziele[Math.floor(Math.random() * ziele.length)];
    const w = Math.random() * 6.28, d = g ? Math.random() : kampf ? Math.random() * 2 : zw([3, 8]), m = g ? g.p : F, q = new T.Vector3(m.x + Math.sin(w) * d, m.y + 0.8, m.z + Math.cos(w) * d);
    const p = W.boden(q, 3); if (p) fallen(p);
  } };
}

// Was das Vorzeichen auf der Insel tut. los(): einmal, wenn der Held da ist; schritt(dt): solange sie heimgesucht ist
export function vorzeichen(k, nr) {
  const N = ZEICHEN[nr]; if (!N) return null;
  const glut = N.regen && regen(k, N.regen);
  return {
    N, glut, los() { if (N.ulti) k.waffen.ulti = Math.max(k.waffen.ulti, N.ulti); },
    schritt(dt) { glut?.schritt(dt); },
    // Wer den frühen Verfolger besteht, ist danach geladen
    jaegerTot() { if (N.jagd && !k.waffen.ultiNun && !k.waffen.fk.ultiNun) k.waffen.ulti = 1; },
  };
}
