// Der Maskierte Läufer: leicht, schnell, zwei kurze krumme Klingen. Er umkreist den Helden im Lauf, bleibt stehen, zieht die Klingen übereinander
// (Kratzen, die Glasaugen glühen auf, am Boden liegt die Bahn) und schießt die Bahn entlang. Danach rutscht er aus und steht vornübergebeugt da:
// außer Atem, die Augen dunkel. Dann trifft ihn alles härter, das ist sein schwacher Augenblick. Hat er niemanden erwischt, dauert er länger.
//   Dicht am Helden schneidet er zweimal kurz zu oder springt zurück. Zwei Läufer stürmen nie im selben Augenblick.
//   Die Bahn endet vor Mauern, Brüstungen und Kanten; wer ihn festhält oder umwirft, bricht alles ab.
// gegner.js kennt ihn als Art mit eigen und fern (eigen.denken). Im Raum rechnet der Gastgeber; der Stand trägt Abschnitt (k), Zeit darin (t) und
// Bahn (w), Gäste zeigen daraus dieselbe Bahn, dieselben Schweife und denselben Staub.
import * as T from 'drei';
import { R, NUR_WELT } from '../physik.js?v=n0.124';
import * as toene from './toene_datei.js?v=n0.124';
import { FallWaffe } from './fallwaffe.js?v=n0.124';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100, UNTEN = { x: 0, y: -1, z: 0 };
const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), zw = (a, b) => a + Math.random() * (b - a);
export const WERTE = {
  sicht: 24, kreis: [4.4, 5.8], tempo: 5.2,       // so weit sieht er; Abstand und Tempo beim Umkreisen (m, m/s)
  pause: [1.1, 1.5],                              // zwischen zwei Angriffen läuft er mindestens so lange (s, dazu bis zu)
  ansage: { ab: 0.1, fest: 0.24, los: 0.76, weite: [2.6, 8.5], vorhalt: 0.7 },   // Bahn zu sehen, Richtung steht (vor los), Start; aus diesem Abstand; Anteil des Laufs, den er vorausahnt
  sturm: { tempo: 11, hinter: 2.8, laenge: [4.2, 9.5], halb: 0.8, schulter: 0.66, schaden: 1.15 },   // so weit läuft er am Helden vorbei; halbe Breite der Bahn; so nah an der Schulter vorbei; Schaden als Anteil
  bremsen: { rutsch: 1.5, zeit: 0.34, dauer: 0.75 },
  keuchen: { daneben: 1.7, getroffen: 0.8, mehr: 1.5 },   // so lange ist er außer Atem (s), so viel mehr trifft ihn
  schnitte: { nah: 2.1, vor: 1.65, hiebe: [0.42, 0.68], dauer: 1.2, weite: 2.0, bogen: 0.85, schaden: 0.62, pause: [2.4, 1.5] },
  satz: { ab: 0.08, bis: 0.40, tempo: 7.4, dauer: 0.62, nah: 2.7, pause: 4.2 },
  versatz: 1.1,                                   // Abstand zwischen den Stürmen zweier Läufer (s)
};
const RUHE = 0, ANSAGE = 1, STURM = 2, BREMSEN = 3, KEUCHEN = 4, SCHNITTE = 5, SATZ = 6;
const ZUSTAND = { [ANSAGE]: 'zielen', [STURM]: 'zielen', [BREMSEN]: 'zielen', [KEUCHEN]: 'laden', [SCHNITTE]: 'erholen', [SATZ]: 'erholen' }, EIGENE = new Set(Object.values(ZUSTAND));
const KEINE_FIGUR = c => !c.parent()?.userData?.kapsel;   // Helden zählen nicht als Hindernis
const SCHLEIFEN = new Set(['Laeufer_Sturm', 'Laeufer_Keuchen']);
const ENDEN = { a: V(0, 0, -0.10), b: V(0.10, 0, 0.49), flach: V(0, 1, 0) }, SCHNEIDE = [V(0.03, 0, 0.12), V(0.10, 0, 0.49)];
const LAUT = {}, STAUB = '#ecd8b0', STEIN = '#d6bf92';
function ton(G, g, name) { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, pegel: LAUT[name] ?? 1 }); }

const eigen = {
  vorsichtig: true,   // bleibt vor Kanten stehen, auch ohne vorsicht in der Gruppe (gegner.js kanteHalten)
  async laden(G, loader) {
    if (!G.sichel) try { G.sichel = (await loader.loadAsync(new URL('../../../modelle/waffen/sichel56.glb', import.meta.url).href)).scene; } catch (e) { console.warn('Klinge fehlt', e); }
  },
  bauen(G, g) {
    g.klingen = [];
    if (G.sichel) { for (const s of ['R', 'L']) { g.held.waffeAn('sichel' + s, G.sichel.clone(true), s); if (g.held.waffen['sichel' + s]) g.klingen.push(g.held.waffen['sichel' + s]); } g.held.waffeZeigen(['sichelR', 'sichelL']); }
    for (const t of g.held.tuecher || []) if (/^schal/.test(t.i.name)) t.hinten = true;   // die Tuchenden bleiben im Rücken
    g.schweife = [0, 1].map(() => G.effekte.schweif('#ff5a4a', 0.24)); g.kopfK = g.held.innen.getObjectByName('Head') || g.held.innen;
    for (const m of g.augen) { m.color.set('#7a1219'); m.emissiveMap = null; m.emissive.set('#a3141d'); m.roughness = 0.16; m.needsUpdate = true; }   // große Glasaugen: ganz rot
    g.bahn = G.effekte.zeichen?.neu({ art: 'bahn', farbe: '#c0202c', breite: WERTE.sturm.halb * 2 });
  },
  wecken(G, g) {
    this.klingenHeim(g); Object.assign(g, { ph: RUHE, pt: 0, phAlt: RUHE, sw: 0, sl: 5, sx: 0, sz: 0, matt: 0, getroffen: null, seite: Math.random() < 0.5 ? 1 : -1, seiteT: 0, wendeT: -9, kreisR: zw(...WERTE.kreis), stT: 0.7 + Math.random() * 1.2, snT: 1, satzT: 0, plan: 'sturm', willSatz: false, sichtT: 0, sicht: false, bahnT: 0, staubT: 0, hell: 1 });
    g.held.kopfZiel = null;
  },
  schlafen(G, g) { this.klingenHeim(g); g.ph = RUHE; g.kapsel.durch = g.ganz = false; if (g.bahn) g.bahn.an = false; for (const s of g.schweife) s.an = false; },
  klingenHeim(g) { for (const f of g.gefallen || []) f.zurueck(); g.gefallen = null; },
  erwacht(G, g) { ton(G, g, 'laeufer_atem'); },
  faktor(G, g) { return g.matt > 0 ? WERTE.keuchen.mehr : 1; },
  kontakt() {},
  // Leichte Treffer: kurz vor dem Start, im Sturm und außer Atem werfen sie ihn nicht aus dem Tritt (schwere immer)
  steht(g) { return g.ph === STURM || g.ph === BREMSEN || g.ph === KEUCHEN || g.ph === SATZ || (g.ph === ANSAGE && g.pt > 0.4); },
  treffer(G, g, n, info) { if (info.reaktion !== 'keine' && g.ph === RUHE) g.willSatz = true; return false; },
  sterben(G, g, r) {
    this.ruhe(g); g.matt = 0; g.held.kopfZiel = null; ton(G, g, 'laeufer_atem');
    // Die Klingen fliegen zu den Seiten weg; fällt er nach links, die linke nach vorn: so liegt keine unter ihm (gemessen)
    const vorn = V(Math.sin(g.blick), 0, Math.cos(g.blick)), wurf = i => { const q = V(vorn.z, 0, -vorn.x).multiplyScalar(i ? 1 : -1); if (i && r && q.dot(r) > 0.6 * Math.hypot(r.x, r.z)) q.multiplyScalar(-0.15).add(vorn); return q.multiplyScalar(zw(2.1, 2.7)); };
    this.klingenHeim(g); g.gefallen = g.klingen.map((k, i) => new FallWaffe(G.szene, k, G.welt, ENDEN, { fuss: g.p.y, nach: 0.1 + 0.1 * i + Math.random() * 0.06, wurf: wurf(i) }));
  },

  // ---------- Abschnitte ----------
  phase(G, g, ph) {
    g.ph = ph; g.pt = 0; g.t = 0; g.zustand = ZUSTAND[ph] || 'jagen'; const h = g.held, voll = true;
    if (ph === ANSAGE) { h.spiele('Laeufer_Ansage', { voll, ein: 0.1, aus: 0.08, halten: true }); ton(G, g, 'laeufer_klingen'); g.bahnT = 0; g.getroffen = new Set(); }
    else if (ph === STURM) { h.spiele('Laeufer_Sturm', { voll, ein: 0.06, aus: 0.08, schleife: true, tempo: 1.35 }); ton(G, g, 'laeufer_sturm'); g.sx = g.p.x; g.sz = g.p.z; g.anH = undefined; }
    else if (ph === BREMSEN) { h.spiele('Laeufer_Bremsen', { voll, ein: 0.05, aus: 0.12, halten: true }); ton(G, g, 'laeufer_rutscht'); }
    else if (ph === KEUCHEN) { h.spiele('Laeufer_Keuchen', { voll, ein: 0.12, aus: 0.3, schleife: true }); ton(G, g, 'laeufer_keucht'); g.matt = g.getroffen?.size ? WERTE.keuchen.getroffen : WERTE.keuchen.daneben; }
    else if (ph === SCHNITTE) { h.spiele('Laeufer_Schnitte', { voll, ein: 0.1, aus: 0.25 }); g.hieb = 0; }
    else if (ph === SATZ) { h.spiele('Laeufer_Satz', { voll, ein: 0.05, aus: 0.2 }); ton(G, g, 'laeufer_satz'); }
    else if (h.einmal && SCHLEIFEN.has(h.einmal.name)) h.einmalStop();
  },
  // Abbruch von außen (Taumeln, Festhalten, Tod): eine laufende Schleife loslassen
  ruhe(g) { if (g.ph === RUHE) return; g.ph = RUHE; g.pt = 0; if (g.held.einmal && (SCHLEIFEN.has(g.held.einmal.name) || g.held.einmal.halten && /^Laeufer_/.test(g.held.einmal.name))) g.held.einmalStop(); },

  // ---------- Boden und Wege ----------
  frei(G, a, r, max) { const h = G.welt.castRay(new R.Ray(a, r), max, true, undefined, NUR_WELT, undefined, undefined, KEINE_FIGUR); return h ? h.timeOfImpact ?? h.toi : max; },
  boden(G, x, y, z) { const t = this.frei(G, { x, y: y + 0.9, z }, UNTEN, 2.6); return t >= 2.6 || t < 0.05 ? null : y + 0.9 - t; },
  // Wie weit reicht eine gerade Bahn in Richtung a? Endet vor Mauern und Brüstungen, vor Kanten und Stufen über 45 cm
  bahnLang(G, g, a, max) {
    const x = Math.sin(a), z = Math.cos(a), r = g.radius + 0.25; let l = max, y = g.p.y;
    for (const h of [0.5, 1.1]) for (const s of [-0.28, 0.28]) l = Math.min(l, this.frei(G, { x: g.p.x + z * s, y: g.p.y + h, z: g.p.z - x * s }, { x, y: 0, z }, max + r) - r);
    for (let s = 0.5; s <= l + 0.6; s += 0.5) {
      const [b, c] = [-0.3, 0.3].map(q => this.boden(G, g.p.x + x * s + z * q, y, g.p.z + z * s - x * q));
      if (b == null || c == null || Math.abs(b - y) > 0.45 || Math.abs(c - y) > 0.45) return Math.max(0, Math.min(l, s - 1.1));
      y = (b + c) / 2;
    }
    return Math.max(0, l);
  },
  // Weg frei und dahinter Boden, höchstens 1,5 m tiefer (von der Brüstung kommt er wieder herunter); je Richtung höchstens alle 0,12 s neu geprüft
  gehbar(G, g, a, l = 1.3) {
    const C = g.gehC ||= new Map(), k = Math.round(a * 5) + '/' + l, c = C.get(k); if (c && G.uhr - c.u < 0.12) return c.ja; if (C.size > 80) C.clear();
    const q = V(g.p.x + Math.sin(a) * l, g.p.y, g.p.z + Math.cos(a) * l), y = this.boden(G, q.x, g.p.y, q.z), ja = y != null && y - g.p.y < 0.6 && y - g.p.y > -1.5 && G.gangFrei(g.p, q, g); C.set(k, { u: G.uhr, ja }); return ja;
  },

  // ---------- Denken (nur beim Gastgeber) ----------
  denken(G, g, dt, H, d, zuHeld, verloren) {
    const W = WERTE, w = g.w, A = W.ansage, S = W.sturm, B = W.bremsen, N = W.schnitte, Z = W.satz; g.gast_ = false;
    let ziel = null, tempo = 0, blick = zuHeld, dreh = w.dreh; const vor = (a, v) => { g.v.set(Math.sin(a) * v, 0, Math.cos(a) * v); ziel = V(g.p.x + Math.sin(a) * 6, g.p.y, g.p.z + Math.cos(a) * 6); tempo = Math.max(0.01, v); };
    if ((g.sichtT -= dt) <= 0) { g.sichtT = 0.15; g.sicht = !verloren && d < W.sicht && G.freiZu(g.p, H, 1.3); }
    g.stT -= dt; g.snT -= dt; g.satzT -= dt; if (g.zustand === 'jagen' && g.ph !== RUHE) this.phase(G, g, RUHE);
    if (g.ph !== RUHE) g.pt += dt;
    if (g.ph === ANSAGE) {
      dreh = 0; const los = g.pt >= A.los;
      if (g.pt < A.los - A.fest) {
        const hv = G.heldV(g.zielId), k = (A.fest + d / S.tempo) * A.vorhalt, a = Math.atan2(H.x + hv.x * k - g.p.x, H.z + hv.z * k - g.p.z); g.sw += klemm(wd(a, g.sw), -9 * dt, 9 * dt); dreh = 13;
        if ((g.bahnT -= dt) <= 0) { g.bahnT = 0.08; g.sl = this.bahnLang(G, g, g.sw, klemm(d + S.hinter, ...S.laenge)); }
      } else if (!g.fest) { g.fest = true; g.sl = this.bahnLang(G, g, g.sw, klemm(d + S.hinter, ...S.laenge)); }
      blick = g.sw; if (g.fest) dreh = 13;
      if (los) { g.fest = false; if (g.sl < 2.4) { g.stT = 0.5; this.phase(G, g, RUHE); } else this.phase(G, g, STURM); }
    } else if (g.ph === STURM) {
      blick = g.sw; const weg = Math.hypot(g.p.x - g.sx, g.p.z - g.sz); this.sturmTrifft(G, g);
      if (weg >= g.sl - B.rutsch || g.pt > g.sl / S.tempo + 0.25 || !this.vorFrei(G, g)) this.phase(G, g, BREMSEN); else { vor(g.sw, S.tempo); const q = this.vorbei(G, g); g.v.x += Math.cos(g.sw) * q; g.v.z -= Math.sin(g.sw) * q; ziel.x += Math.cos(g.sw) * q * 6 / S.tempo; ziel.z -= Math.sin(g.sw) * q * 6 / S.tempo; }
    } else if (g.ph === BREMSEN) {
      dreh = 0; if (g.pt < B.zeit && this.vorFrei(G, g)) { vor(g.sw, S.tempo * (1 - g.pt / B.zeit) ** 1.5); this.sturmTrifft(G, g); } else g.v.multiplyScalar(0.5);
      if (g.pt >= B.dauer) this.phase(G, g, KEUCHEN);
    } else if (g.ph === KEUCHEN) {
      dreh = 0; if (g.matt <= 0) { this.phase(G, g, RUHE); g.stT = W.pause[0] + Math.random() * W.pause[1]; g.plan = Math.random() < 0.3 ? 'schnitt' : 'sturm'; g.willSatz = d < Z.nah && Math.random() < 0.7; }
    } else if (g.ph === SCHNITTE) {
      dreh = g.pt < N.hiebe[0] - 0.14 ? 8 : 1.5; if (g.pt > 0.2 && g.pt < N.hiebe[1] && !verloren) { if (d > N.vor + 0.1) { ziel = H; tempo = 3.4; } else if (d < N.vor - 0.1) { ziel = V(2 * g.p.x - H.x, g.p.y, 2 * g.p.z - H.z); tempo = 2.4; } }   // hält Abstand, sonst steckt sein Kopf im Helden
      if (!g.warn && g.pt > 0.1) { g.warn = true; const p = this.warnOrt(G, g); G.effekte.blitz(p, '#ff3b2f', 0.75, 0.24); G.effekte.funken(p, '#ff6a4a', 5, 2, 0.3); }
      if (g.hieb < N.hiebe.length && g.pt >= N.hiebe[g.hieb] - 0.1 && g.tonN !== g.hieb) { g.tonN = g.hieb; ton(G, g, 'laeufer_schnitt'); }
      if (g.hieb < N.hiebe.length && g.pt >= N.hiebe[g.hieb]) { g.hieb++; this.hiebTrifft(G, g); }
      if (g.pt >= N.dauer) { this.phase(G, g, RUHE); g.snT = N.pause[0] + Math.random() * N.pause[1]; g.stT = Math.max(g.stT, 0.8); g.plan = 'sturm'; g.willSatz = Math.random() < 0.6; }
    } else if (g.ph === SATZ) {
      dreh = 3; if (g.pt > Z.ab && g.pt < Z.bis && this.gehbar(G, g, g.fluchtA, 0.9)) vor(g.fluchtA, Z.tempo * (1 - 0.35 * (g.pt - Z.ab) / (Z.bis - Z.ab))); else g.v.multiplyScalar(Math.max(0, 1 - 14 * dt));
      if (g.pt >= Z.dauer) this.phase(G, g, RUHE);
    } else ({ ziel, tempo, blick, dreh } = this.jagd(G, g, dt, H, d, zuHeld, verloren));
    const raus = g.kapsel.durch && g.ph !== STURM ? this.imHelden(G, g) : null; if (raus) vor(Math.atan2(raus.x, raus.z), 2.6);   // steht er noch in jemandem, rückt er zur Seite, bis beide frei sind
    return { ziel, tempo, blick, dreh };
  },
  jagd(G, g, dt, H, d, zuHeld, verloren) {
    const W = WERTE, N = W.schnitte, A = W.ansage, Z = W.satz; let ziel = null, tempo = W.tempo, blick = zuHeld, dreh = 10;
    const geh = a => { ziel = V(g.p.x + Math.sin(a) * 3, g.p.y, g.p.z + Math.cos(a) * 3); blick = a; }, ab = Math.abs(wd(zuHeld, g.blick)), eben = Math.abs(H.y - g.p.y) < 1;
    if (verloren) { ziel = g.platz?.p || null; tempo = 3; if (ziel && Math.hypot(ziel.x - g.p.x, ziel.z - g.p.z) < 1) ziel = null; else if (ziel) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); return { ziel, tempo, blick, dreh }; }
    if (g.willSatz && d < Z.nah && g.satzT <= 0) {
      const a = [0, 0.6, -0.6, 1.1, -1.1].map(k => zuHeld + Math.PI + k * g.seite).find(k => this.gehbar(G, g, k, 1.4) && this.gehbar(G, g, k, 2.7)); g.willSatz = false;
      if (a != null) { g.satzT = Z.pause; g.fluchtA = a; g.stT = klemm(g.stT, 0.7, 1.2); this.phase(G, g, SATZ); return { ziel, tempo: 0, blick, dreh }; }
    }
    if (d > Z.nah) g.willSatz = false;
    if (g.sicht && eben && d < N.nah && g.snT <= 0) { if (ab < 0.6) { g.warn = false; g.tonN = -1; this.phase(G, g, SCHNITTE); } else ziel = null; return { ziel, tempo: 0, blick, dreh: 13 }; }
    // Sieht er den Helden über ein Hindernis hinweg (Brüstung, Glasauge), läuft er außen daran entlang, bis der Weg zu ihm frei ist
    if (g.umT > G.uhr) {
      const a = G.gangFrei(g.p, H, g) ? null : [0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9].map(k => zuHeld + k * g.seite).find(k => this.gehbar(G, g, k));
      if (a != null) { g.gier = g.gier == null ? a : g.gier + klemm(wd(a, g.gier), -9 * dt, 9 * dt); g.gierU = G.uhr; geh(g.gier); return { ziel, tempo, blick, dreh }; } g.umT = 0;
    }
    if (!g.sicht || d > 10) { ziel = G.umweg(g, H, H); blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); return { ziel, tempo, blick, dreh }; }
    if (g.stT <= 0 && g.plan === 'schnitt' && g.snT <= 0) { ziel = G.umweg(g, H, H); blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); if (g.stT < -2.5) g.plan = 'sturm'; return { ziel, tempo, blick, dreh }; }
    if (g.stT <= 0 && eben && d > A.weite[0] && d < A.weite[1] && G.uhr - (G.sturmZuletzt ?? -9) > W.versatz && this.bahnLang(G, g, zuHeld, d + 1) > Math.min(3.4, d)) {
      G.sturmZuletzt = G.uhr; g.sw = zuHeld; g.fest = false; g.sl = W.sturm.laenge[0]; this.phase(G, g, ANSAGE); return { ziel: null, tempo: 0, blick, dreh: 13 };
    }
    // Umkreisen: quer zum Helden, dabei auf seinen Abstand hin; versperrt oder am Abgrund wendet er
    if ((g.seiteT -= dt) <= 0) { g.seiteT = zw(1.4, 3.2); if (Math.random() < 0.5) { g.seite *= -1; g.wendeT = G.uhr; } g.kreisR = zw(...W.kreis); }
    const quer = s => zuHeld + s * (Math.PI / 2 + klemm((g.kreisR - d) * 0.45, -1, 1)), such = s => [0, 0.45, -0.45, 0.9, -0.9].map(k => quer(s) + k * s).find(k => this.gehbar(G, g, k));
    let a = such(g.seite); if (a == null && G.uhr - g.wendeT > 0.35) { a = such(-g.seite); if (a != null) { g.seite *= -1; g.wendeT = G.uhr; g.seiteT = zw(1.2, 2.4); } }
    if (a != null) { g.gier = g.gier == null || G.uhr - (g.gierU ?? -9) > 0.3 ? a : g.gier + klemm(wd(a, g.gier), -7 * dt, 7 * dt); g.gierU = G.uhr; geh(g.gier); } else { tempo = 0; g.stT = Math.min(g.stT, 0.25); g.umT = G.uhr + 6; }
    return { ziel, tempo, blick, dreh };
  },
  // Boden und freier Weg gleich vor ihm (im Sturm jedes Mal neu, denn der Rand kann näher sein als gedacht)
  vorFrei(G, g) {
    const x = Math.sin(g.sw), z = Math.cos(g.sw), y = this.boden(G, g.p.x + x * 0.75, g.p.y, g.p.z + z * 0.75); if (y == null || Math.abs(y - g.p.y) > 0.5) return false;
    return this.frei(G, { x: g.p.x, y: g.p.y + 0.9, z: g.p.z }, { x, y: 0, z }, 0.9) > g.radius + 0.2;
  },
  // Er rennt nicht durch den Helden, sondern knapp an seiner Schulter vorbei und zieht die Klinge durch: Tempo zur Seite (m/s, + ist seine linke)
  vorbei(G, g) {
    const x = Math.sin(g.sw), z = Math.cos(g.sw), P = WERTE.sturm.schulter; let q = 0;
    for (const h of G._helden || []) {
      const dx = h.fuss.x - g.p.x, dz = h.fuss.z - g.p.z, l = dx * x + dz * z, s = dx * z - dz * x; if (h.tot || l < -0.3 || l > 2 || Math.abs(s) >= P) continue;
      if (g.anH !== h.id) { g.anH = h.id; g.anS = s > 0 ? -1 : 1; if (!this.platzNeben(G, g, h, g.anS)) g.anS = this.platzNeben(G, g, h, -g.anS) ? -g.anS : 0; }
      if (g.anS) q = klemm((s + g.anS * P) * WERTE.sturm.tempo / Math.max(0.35, l), -5.5, 5.5);
    }
    return q;
  },
  imHelden(G, g) {
    for (const h of G._helden || []) { const x = g.p.x - h.fuss.x, z = g.p.z - h.fuss.z, l = Math.hypot(x, z); if (h.tot || l > 0.68 || Math.abs(h.fuss.y - g.p.y) > 1.9) continue;
      const a = l > 0.02 ? Math.atan2(x, z) : g.sw + Math.PI, b = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI].map(k => a + k).find(k => this.gehbar(G, g, k, 0.8)) ?? a; return { x: Math.sin(b), z: Math.cos(b) }; }
    return null;
  },
  platzNeben(G, g, h, s) { const x = Math.cos(g.sw) * s, z = -Math.sin(g.sw) * s, f = h.fuss, y = this.boden(G, f.x + x * 1.05, g.p.y, f.z + z * 1.05); return y != null && Math.abs(y - g.p.y) < 0.5 && this.frei(G, { x: f.x, y: f.y + 0.9, z: f.z }, { x, y: 0, z }, 1.1) >= 1.1; },
  // Im Sturm trifft er jeden Helden auf der Bahn einmal
  sturmTrifft(G, g) {
    const S = WERTE.sturm, x = Math.sin(g.sw), z = Math.cos(g.sw);
    for (const h of G._helden || []) {
      const dx = h.fuss.x - g.p.x, dz = h.fuss.z - g.p.z, l = dx * x + dz * z, q = Math.abs(dx * z - dz * x), id = h.id ?? 'ich'; if (h.tot || l < -0.6 || l > 0.75 || q > S.halb || Math.abs(h.fuss.y - g.p.y) > 1.2 || g.getroffen?.has(id)) continue;
      (g.getroffen ||= new Set()).add(id); this.schlag(G, g, h, S.schaden, V(x, 0, z), 0.9);
    }
  },
  hiebTrifft(G, g) {
    const N = WERTE.schnitte;
    for (const h of G._helden || []) { const x = h.fuss.x - g.p.x, z = h.fuss.z - g.p.z, l = Math.hypot(x, z); if (h.tot || l > N.weite || Math.abs(wd(Math.atan2(x, z), g.blick)) > N.bogen || Math.abs(h.fuss.y - g.p.y) > 1) continue; this.schlag(G, g, h, N.schaden, l > 0.05 ? V(x / l, 0, z / l) : V(0, 0, 1), 0.45); }
  },
  schlag(G, g, h, k, richtung, wucht) { G.beiTreffer?.({ schaden: Math.round(g.w.schaden * k * (1 - (g.schwaechung || 0)) * zw(0.92, 1.08)), richtung, wucht, schwer: false, von: g, ziel: h.id ?? null }); },

  // ---------- je Bild (alle im Raum) ----------
  bild(G, g, dt) {
    if (g.gast_ && g.ph !== RUHE) g.pt += dt; g.matt = Math.max(0, g.matt - dt);
    if (g.ph !== RUHE && (g.tot || !EIGENE.has(g.zustand))) { this.ruhe(g); g.fest = false; } if (!g.gast_) g.kapsel.durch = !g.tot && (g.ph === STURM || g.ph === BREMSEN || g.kapsel.durch && !!this.imHelden(G, g));   // rennt an Helden vorbei, statt sie vor sich her zu schieben
    g.ganz = g.ph !== RUHE;   // auch die Beine folgen dem eigenen Clip, sonst liefen sie beim Rutschen und im Satz weiter
    if (g.gefallen) for (const f of g.gefallen) f.bild(dt, g.t > 3.2 ? 0.7 : 0);
    const A = WERTE.ansage, N = WERTE.schnitte, neu = g.ph !== g.phAlt, b = g.bahn, fx = G.effekte, x = Math.sin(g.sw), z = Math.cos(g.sw), P = g.held.huelle.position; g.phAlt = g.ph;
    if (b) { b.an = g.ph === ANSAGE && g.pt > A.ab || g.ph === STURM; if (b.an) { const s = g.ph === STURM; b.p.set((s ? g.sx : g.p.x) + x * 0.3, g.p.y, (s ? g.sz : g.p.z) + z * 0.3); b.blick = g.sw; b.laenge = Math.max(1, g.sl); b.u = klemm((g.pt - A.ab) / (A.los - A.ab), 0, 1); if (s) b.u = 1; b.kraft = s ? klemm(1.3 - g.pt * 2.4, 0.15, 1) : 1; } }
    // Augen: glühen in der Ansage auf und verlöschen, wenn er außer Atem ist (stetig, kein Blinken)
    const hell = g.tot ? 0 : g.ph === ANSAGE ? 1 + 4.5 * klemm(g.pt / 0.4, 0, 1) : g.ph === STURM ? 5.5 : g.matt > 0 || g.ph === BREMSEN ? 0.08 : 1; g.hell += (hell - g.hell) * Math.min(1, dt * 11); for (const m of g.augen) m.emissive.setRGB(0.37 * g.hell, 0.007 * g.hell, 0.012 * g.hell);
    // Kopf folgt dem Helden, während der Körper läuft
    let nah = null, nd = 14; if (!g.tot && g.ph === RUHE && g.zustand === 'jagen') for (const h of (g.gast_ ? G.sehen : G._helden) || []) { const l = Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z); if (!h.tot && l < nd) { nd = l; nah = h; } }
    g.held.kopfZiel = nah ? (g.kz ||= V()).set(nah.fuss.x - g.p.x, nah.fuss.y - g.p.y, nah.fuss.z - g.p.z) : null;
    // Schweife an beiden Klingen
    const an = !g.tot && (g.ph === STURM || g.ph === BREMSEN && g.pt < 0.16 || g.ph === SCHNITTE && N.hiebe.some(h => g.pt > h - 0.16 && g.pt < h + 0.08));
    g.schweife.forEach((s, i) => { s.an = an; const k = g.klingen[i]; if (an && k) { k.obj.updateWorldMatrix(true, false); s.lage(k.obj.localToWorld(SCHNEIDE[0].clone()), k.obj.localToWorld(SCHNEIDE[1].clone())); } s.bild(dt); });
    if (!(dt > 0) || G.kamera.position.distanceToSquared(P) > 1600) return;
    const fuss = (vor = 0, seit = 0) => V(P.x + x * vor + z * seit, g.p.y + 0.12, P.z + z * vor - x * seit);
    if (g.ph === ANSAGE && g.pt > 0.17 && g.pt < 0.4 && g.klingen.length === 2 && Math.random() < dt * 55) {   // Klinge zieht über Klinge: ein paar Funken
      const [a, c] = g.klingen.map(k => { k.obj.updateWorldMatrix(true, false); return k.obj.localToWorld(V(0.03, 0, zw(0.2, 0.36))); }); fx.funken(a.lerp(c, 0.5), '#ffb06a', 2, 1.8, 0.3);
    }
    if (neu && g.ph === STURM) { fx.rauch(fuss(-0.3), { n: 7, farbe: STAUB, groesse: 0.8, dauer: 0.9, tempo: 1.1, richtung: V(-x, 0.25, -z) }); fx.splitter(fuss(-0.2), { n: 9, farbe: STEIN, tempo: 3, richtung: V(-x, 0.6, -z), dauer: 0.6, groesse: 0.05 }); }
    if (neu && g.ph === SATZ) fx.rauch(fuss(), { n: 4, farbe: STAUB, groesse: 0.55, dauer: 0.7, tempo: 0.8 });
    if ((g.ph === STURM || g.ph === BREMSEN && g.pt < WERTE.bremsen.zeit) && (g.staubT -= dt) <= 0) {   // Staub hinter ihm, beim Rutschen mehr und Steinchen nach vorn
      const r = g.ph === BREMSEN; g.staubT = r ? 0.035 : 0.055; fx.rauch(fuss(r ? 0.2 : -0.3, zw(-0.2, 0.2)), { n: r ? 3 : 1, farbe: STAUB, groesse: r ? 0.7 : 0.5, dauer: r ? 1 : 0.65, tempo: 0.7, richtung: r ? V(x, 0.5, z) : null });
      if (r) fx.splitter(fuss(0.3, zw(-0.2, 0.2)), { n: 3, farbe: STEIN, tempo: 3.4, richtung: V(x, 0.35, z), dauer: 0.6, groesse: 0.05 });
    }
  },
  warnOrt(G, g) { const k = g.klingen?.[0]; if (!k) return V(g.p.x, g.p.y + 1.2, g.p.z); k.obj.updateWorldMatrix(true, false); return k.obj.localToWorld(SCHNEIDE[1].clone()); },

  stand(g) { const d = g.kapsel.durch ? { d: 1 } : null; return g.ph === RUHE ? { ...d, ...(g.matt > 0 ? { m: r2(g.matt) } : {}) } : { ...d, k: g.ph, t: r2(g.pt), ...(g.ph <= BREMSEN ? { w: [r2(g.sw), r2(g.sl), r2(g.sx), r2(g.sz)] } : {}), ...(g.matt > 0 ? { m: r2(g.matt) } : {}) }; },
  standNehmen(g, o) {
    g.gast_ = true; g.kapsel.durch = !!o.d; const k = o.k || RUHE; if (g.ph !== k) { g.ph = k; g.pt = o.t || 0; } else if (Math.abs(g.pt - (o.t || 0)) > 0.25) g.pt = o.t || 0; if (o.w) [g.sw, g.sl, g.sx, g.sz] = o.w; if (Math.abs(g.matt - (o.m || 0)) > 0.25) g.matt = o.m || 0;
  },
};
export const LAEUFER = {
  titel: 'Maskierter Läufer', figur: 'laeufer', eigen, leben: 95, lauf: WERTE.tempo, schaden: 17, groesse: 1.0, wucht: 0.5, xp: 55, standhaft: false, wehr: 2, reichweite: 2.0,
  waffe: false, dreh: 10, augen: '#c4222e', ton: 'wusch', pause: [1.0, 1.0],
  gang: { stand: 'Laeufer_Stand', gehen: 'Laeufer_Gang', laufen: 'Laeufer_Lauf', stufen: [1.6, 2.8] },
  hinweis: { text: 'Maskierter Läufer', unter: 'Geh aus der Bahn und schlag zu, wenn er außer Atem ist' },
  fern: { weite: WERTE.sicht },
  angriffe: [{ clip: 'Laeufer_Schnitte', von: 0, bis: 1.2, tempo: 1, kontakt: 0.42 }],
};
