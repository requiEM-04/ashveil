// Das Konstrukt (Schwarzer Zirkel): ein Toter in einem Eisengeschirr, der rechte Unterarm ist ein Hammer. Drei Flaschen mit Blut auf
// dem Rücken treiben ihn an. Das ist seine Schwachstelle, man zielt selbst darauf:
//   Von vorn hält das Eisen viel ab, der Käfig schützt den Kopf. Von hinten, oder wer eine Flasche direkt trifft (sie ragen über die
//   Schulter), zählt mehr und zerschlägt das Glas. Bricht eine Flasche, geht er in die Knie und zeigt den Rücken. Ohne Flaschen fällt er.
//   Wer weit weg bleibt, den holt er sich: er duckt sich, der Boden glüht, wo er landen wird, dann springt er dorthin.
//   Der Schlag von oben ist schmal und bleibt kurz im Boden stecken (zur Seite, dann um ihn herum), das Fegen ist weit und trifft alle davor.
// gegner.js kennt ihn als Art mit eigen: diese Datei hängt sich an wenigen Stellen ein (bauen, wecken, faktor, treffer, kontakt, bild …).
// Im Raum rechnet wie immer der Gastgeber; die Zahl der heilen Flaschen reist im Stand mit (netz/gegnernetz.js).
import * as T from 'drei';
import { R, GRUPPE_GEGNER } from '../physik.js?v=n0.130';
import * as toene from './toene_datei.js?v=n0.130';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
// Flaschenmitten in der Bauhaltung (m, Figur 1,8 m) und Reihenfolge, in der sie brechen, wenn man keine einzeln trifft
const FLASCHEN = [[-0.19, 1.65, -0.33], [0, 1.73, -0.345], [0.19, 1.65, -0.33]], REIHE = [2, 0, 1];
export const WERTE = {
  vorn: 0.7, seite: 0.9, hinten: 1.4,   // Anteil des Schadens je nach Seite; ein Schuss genau auf eine Flasche zählt schon als Kopftreffer
  glas: 80,                             // so viel hält eine Flasche aus
  bruch: 35,                            // so viel Leben kostet ihn jede Flasche zusätzlich
  knien: 2.7,                           // so lange liegt danach der Rücken frei (Konstrukt_Taumeln)
  // Sprungschlag: ab und bis zu welchem Abstand, so lange muss er vorher vergeblich nachgelaufen sein, Pause bis zum nächsten,
  // Absprung und Landung (s im Clip), so weit vor seinen Füßen schlägt der Hammer ein, Wirkradius, Leben
  satz: { ab: 3.6, bis: 8.5, warten: 1.4, pause: 6, los: 0.87, an: 1.47, vor: 1.25, r: 1.7 },
};
const LAUT = { konstrukt_tritt: 0.55, konstrukt_eisen: 0.7 };

function ton(G, g, name, o = {}) { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, pegel: LAUT[name] ?? 1, ...o }); }
const heil = g => g.flaschen.filter(f => f.heil);
const flascheBei = (g, p) => p && g.flaschen.find(f => f.heil && f.p.distanceTo(p) < 0.34 * g.w.groesse) || null;
// Trifft der Schlag den Rücken? richtung = vom Angreifer zu ihm; Brand und Gift zählen nicht
function vonHinten(G, g, info) {
  if (!info || info.reaktion === 'keine' || !heil(g).length) return false;
  return !!flascheBei(g, info.punkt) || !!info.richtung && G.seite(g, info.richtung) === 'Hinten';
}

const eigen = {
  bauen(G, g) {
    let haut = null; const netz = {};
    g.held.innen.traverse(o => { if (!o.isSkinnedMesh) return; haut ||= o.name === 'Eisen' ? o : null; if (/^Flasche_\d$/.test(o.name)) netz[o.name.slice(8)] = o; });
    const sk = haut?.skeleton, i = sk ? sk.bones.findIndex(b => b.name === 'Chest') : -1, um = i < 0 ? new T.Matrix4() : sk.boneInverses[i].clone().multiply(haut.bindMatrix);
    g.brust = i < 0 ? g.held.innen : sk.bones[i];
    g.fuesse = ['FootL', 'FootR'].map(n => ({ k: g.held.innen.getObjectByName(n), oben: false }));
    g.flaschen = FLASCHEN.map((q, k) => {
      const c = G.welt.createCollider(R.ColliderDesc.ball(0.15 * g.w.groesse).setTranslation(0, -60, 0).setCollisionGroups(GRUPPE_GEGNER));
      c.setEnabled(false); G.handles.set(c.handle, { puppe: g, teil: 'kopf', fest: true });   // fest: zählt immer als dieses Teil, egal wie hoch
      return { k, netz: netz[k], ort: V(...q).applyMatrix4(um), p: V(), c, heil: true };
    });
    g.kopfAb = Infinity;   // der Käfig schützt den Kopf
  },
  wecken(G, g) { g.fernT = 0; g.satzT = 0; g.satzU = null; for (const f of g.flaschen) { f.heil = true; if (f.netz) f.netz.visible = true; } g.glas = WERTE.glas; g.glasZu = 0; },
  schlafen(G, g) { for (const f of g.flaschen) f.c.setEnabled(false); g.satzU = null; if (g.satzZ) g.satzZ.an = false; },
  erwacht(G, g) { ton(G, g, 'konstrukt_erwacht'); },

  // Anteil des Schadens (auch für die Vorhersage der Gäste und die Zahl am Treffer)
  faktor(G, g, info) {
    if (!info || info.reaktion === 'keine') return 1;
    if (flascheBei(g, info.punkt) && info.krit) return 1;
    if (vonHinten(G, g, info)) return WERTE.hinten;
    const s = info.richtung ? G.seite(g, info.richtung) : 'Vorn';
    return s === 'Vorn' ? WERTE.vorn : s === 'Hinten' ? 1 : WERTE.seite;
  },
  // nach dem Abzug vom Leben (n: schon mit Anteil). true: ohne Flaschen fällt er
  treffer(G, g, n, info) {
    if (info.reaktion === 'keine') return false;
    if (!vonHinten(G, g, info)) {   // Eisen: Funken und ein kurzer Klang, damit man hört, dass es dort wenig bringt
      const p = info.punkt || g.rumpf;
      if (G.uhr - (g.eisenT ?? -9) > 0.16) { g.eisenT = G.uhr; G.effekte.funken(p, '#ffc890', 5, 2.4, 0.28); ton(G, g, 'konstrukt_eisen'); }
      return false;
    }
    if (G.uhr < g.glasZu) return false;
    const f = flascheBei(g, info.punkt) || g.flaschen[REIHE.find(k => g.flaschen[k].heil)];
    G.effekte.splitter(f.p, { n: 7, farbe: '#7e0f18', tempo: 2, dauer: 0.5, groesse: 0.03 });
    if ((g.glas -= n) > 0) return false;
    return this.bricht(G, g, f);
  },
  bricht(G, g, f) {
    f.heil = false; if (f.netz) f.netz.visible = false; f.c.setEnabled(false);
    g.glas = WERTE.glas; g.glasZu = G.uhr + WERTE.knien; g.leben -= WERTE.bruch; g.zeigen = Math.max(g.zeigen, 4);
    const weg = V(-Math.sin(g.blick), 0.7, -Math.cos(g.blick));
    G.effekte.splitter(f.p, { n: 34, farbe: '#8e141e', tempo: 4.2, richtung: weg, dauer: 0.9, groesse: 0.05 });
    G.effekte.rauch(f.p, { n: 8, farbe: '#4a0d13', groesse: 0.7, dauer: 1.0, tempo: 1.5 });
    G.effekte.blitz(f.p, '#9e1c26', 1.1, 0.25);
    ton(G, g, 'konstrukt_glas');
    if (!heil(g).length || g.leben <= 0) return true;
    G.abbrechen(g); g.betaeubt = 0;
    g.held.spiele('Konstrukt_Taumeln', { voll: true, ein: 0.05, aus: 0.35 }); g.wurzel = null;
    g.zustand = 'taumeln'; g.t = WERTE.knien; g.token = false; g.pause = 0.3;
    toene.spiele('konstrukt_aechzen', { p: g.p, nach: 0.25 }); G.beiTon?.(g, 'konstrukt_aechzen');
    return false;
  },

  // Läuft der Held ihm davon: Sprung an die Stelle, an der er beim Absprung steht (gegner.js fragt je Bild, solange er angreifen darf)
  weit(G, g, H, d, ab, dt) {
    const S = WERTE.satz; if (d < S.ab || d > S.bis || Math.abs(ab) > 0.4 || Math.abs(H.y - g.p.y) > 0.9) return false;
    if ((g.fernT += dt) < S.warten || G.uhr < g.satzT || !G.gangFrei(g.p, H, g)) return false;
    g.fernT = 0; g.satzT = G.uhr + S.pause; ton(G, g, 'konstrukt_aechzen'); return true;
  },
  satz(G, g, a, H, dt) {
    const S = WERTE.satz;
    if (a.t < S.los) {   // zielt noch: das Zeichen am Boden wandert mit und steht ab dem Absprung fest
      const x = H.x - g.p.x, z = H.z - g.p.z, d = Math.hypot(x, z) || 1, l = Math.min(d, S.bis + 0.5);
      a.mitte = (a.mitte || V()).set(g.p.x + x / d * l, H.y, g.p.z + z / d * l);
    } else if (a.t < S.an && a.mitte) {
      const x = a.mitte.x - g.p.x, z = a.mitte.z - g.p.z, d = Math.hypot(x, z), l = d - S.vor, k = Math.min(1, dt / Math.max(dt, S.an - a.t));
      if (l > 0) g.zug = { x: x / d * l * k, z: z / d * l * k };
    }
    if (a.erledigt) { g.satzU = null; return; }
    if (a.mitte) g.satzU = [a.mitte.x, a.mitte.y, a.mitte.z, klemm(a.t / S.an, 0, 1)];
  },

  // Augenblick des Kontakts: der Schlag geht in den Boden
  kontakt(G, g, a) {
    if (!a.def.boden) return;
    const p = a.mitte?.clone() || G.spitze(g); if (!p) return; p.y = g.p.y + 0.05;
    G.effekte.splitter(p, { n: 26, farbe: '#7d766a', tempo: 3.8, richtung: V(0, 1, 0), dauer: 0.8, groesse: 0.06 });
    G.effekte.rauch(p, { n: 9, farbe: '#8f8474', groesse: 0.9, dauer: 1.2, tempo: 1.6 });
    G.effekte.ring(p, '#b8a080', a.mitte ? 2.4 : 1.7, 0.4); G.effekte.funken(p, '#ffc890', 9, 3, 0.35);
    ton(G, g, 'konstrukt_schlag');
  },
  // was noch heil ist, platzt beim Fallen (die Gäste blenden es in bild aus)
  sterben(G, g) {
    const l = heil(g); for (const f of l) { G.effekte.splitter(f.p, { n: 14, farbe: '#8e141e', tempo: 3.4, richtung: V(0, 1, 0), dauer: 0.8, groesse: 0.045 }); f.c.setEnabled(false); }
    if (l.length) ton(G, g, 'konstrukt_glas'); ton(G, g, 'konstrukt_aechzen', { tief: 3 });
  },

  // je Bild (alle im Raum): Flaschen nachführen, Schritte
  bild(G, g, dt) {
    g.brust.updateWorldMatrix(true, false);
    for (const f of g.flaschen) {
      g.brust.localToWorld(f.p.copy(f.ort)); const an = f.heil && !g.tot;
      if (f.c.isEnabled() !== an) f.c.setEnabled(an);
      if (g.tot && f.netz?.visible) f.netz.visible = false;
      if (an) f.c.setTranslation(f.p);
    }
    // Zeichen am Boden vor dem Sprungschlag (der Stand trägt es zu den Gästen)
    if (g.tot || g.zustand !== 'angriff') g.satzU = null;
    const u = g.satzU, z = g.satzZ ??= G.effekte.zeichen?.neu({ art: 'warn', farbe: '#c0202c', r: WERTE.satz.r });
    if (z && u) { z.an = true; z.kraft = 1; z.p.set(u[0], u[1], u[2]); z.u = u[3]; } else if (z?.an && (z.kraft -= dt * 5) <= 0) z.an = false;
    if (g.tot || g.liegt) return;
    for (const f of g.fuesse) {
      if (!f.k) continue; const y = f.k.getWorldPosition(this._v ||= V()).y - g.held.huelle.position.y;
      if (y > 0.13 * g.w.groesse) f.oben = true;
      else if (f.oben && y < 0.095 * g.w.groesse) {
        f.oben = false; if (g.tempo < 0.4) continue;
        const x = G.kamera.position.distanceTo(g.p); if (x > 32) continue;
        toene.spiele('konstrukt_tritt', { p: g.p, pegel: LAUT.konstrukt_tritt * klemm(0.7 + g.tempo * 0.12, 0.7, 1.2) });
      }
    }
  },

  stand(g) { return { f: g.flaschen.reduce((s, f) => s | (f.heil ? 1 << f.k : 0), 0), ...(g.satzU ? { s: g.satzU.map(v => +v.toFixed(2)) } : {}) }; },
  standNehmen(g, o) { if (o.f == null) return; g.satzU = o.s || null; for (const f of g.flaschen) { f.heil = !!(o.f & 1 << f.k); if (f.netz) f.netz.visible = f.heil; } },
};

export const KONSTRUKT = {
  titel: 'Konstrukt', figur: 'konstrukt', eigen, leben: 480, lauf: 1.7, hast: 3.9, schaden: 20, groesse: 1.2, wucht: 1.2, xp: 160, standhaft: true, haelt: 90, reichweite: 2.7,
  waffe: false, dreh: 2.6, lauerAbstand: 3.6, augen: '#c4222e', ton: 'konstrukt_schwung', gross: true, pause: [0.7, 0.9], kette: 0.35, ketteMax: 2,
  gang: { stand: 'Konstrukt_Stand', gehen: 'Konstrukt_Gang', laufen: 'Konstrukt_Hast', stufen: [1.8, 2.5] },
  auf: 'Konstrukt_Erwachen',              // liegend heißt bei ihm: kniet zusammengesunken, die Flaschen dunkel
  spitze: ['LowerArmR', 0.35, 0.76],      // Hammer: Knochen und Anfang und Ende des Schweifs an seiner Achse (m)
  hinweis: { text: 'Das Konstrukt', unter: 'Eisen hält viel ab. Ziel auf die Flaschen am Rücken' },
  sprung: { clip: 'Konstrukt_Sprung', von: 0, bis: 3.45, tempo: 1, kontakt: WERTE.satz.an, schwer: true, boden: true, satz: true, alle: true, dreh: 3.4, fest: WERTE.satz.an - WERTE.satz.los, weite: WERTE.satz.r - 0.25, warn: 0.62, ausfall: false },
  // dreh: so schnell folgt er dem Helden beim Ausholen, fest: so lange vor dem Kontakt steht der Hieb fest, bogen: halber Winkel, alle: trifft jeden davor
  angriffe: [
    { clip: 'Konstrukt_Schlag', von: 0, bis: 3.0, tempo: 1, kontakt: 1.3, schwer: true, boden: true, dreh: 2.4, fest: 0.34, bogen: 0.5, ausfall: false },
    { clip: 'Konstrukt_Fegen', von: 0, bis: 2.4, tempo: 1, kontakt: 1.1, warn: 0.5, alle: true, dreh: 2.6, fest: 0.3, bogen: 1.35, weite: 2.9 },
  ],
};
