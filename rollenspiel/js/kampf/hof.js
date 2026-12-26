// Der Küstenhof (Akt III, Insel 24): Zuerst ein Fest, an dem niemand kämpft. Um Mitternacht gehen alle Lichter aus. Die Hülle führt, was der Hof selbst tut:
//   Fest       Herde, Kerzen und Schalen brennen, alle Gruppen schlafen. Die Geschichte (feldzug/fjord.js) ruft mitternacht()
//   Mitternacht Kerzen gehen reihum aus, dann die Herde, dann die Schalen im Hof. Die Bänke sind leer, die Südtür fällt zu, Nachtgänger kommen aus den Wänden (Gruppe 0)
//   Herde und Schalen lassen sich wieder anzünden wie die Leuchtfeuer: im Kreis stehen. In ihren Schein geht kein Nachtgänger
//   Weg        Ist die Halle frei, geht die Nordtür auf. Aus dem Innenhof führt der Holzstapel auf den Stall, über die Dächer auf den Trockenboden und zum Turm
//   Glocke     Im Kreis unter der Glocke stehen, dann läutet sie. Das ruft den Entfesselten in den Hof (Gruppe 3, entfesselter.js), das Gatter der Treppe geht auf
//   Leuchtfeuer Der Korb auf dem Turm, erst wenn der Entfesselte besiegt ist. Danach steht das Nordtor offen
//   Kette      Der ganze Hof hängt an ihr. Steht ein Held im Kampf auf einem Dach, wo ihn keiner erreicht, schlägt sie nach S.kette.erst Sekunden von unten durch (wie die Raben in steig.js)
// marker.boss: { art: 'hof', datei, titel, mitte, merke, gruppe, halle: [x0, x1, z0, z1], hofy, herde: [{ name, p, stand, r }], schalen: [Name], schalenP: [[x, y, z]], kraenze: [[x, y, z]], kerzen: [[x, y, z]],
//   tueren: [{ name, art, p, halb: [x, z], hoch, blatt, dreh, zu, stand }], glocke: { p, stand }, feuer: { name, p, stand, merke } }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.130';
import { R } from '../physik.js?v=n0.130';
import * as toene from './toene_datei.js?v=n0.130';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => Math.round(x * 100) / 100;
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const S = {
  bei: 2.1, dauer: 2.6, sinken: 9, nah: 13, glocke: 1.8,          // Kreis neben einem Feuer (m), so lange (s), so langsam verliert er sich, Anzeige ab hier; so lange bis die Glocke läutet
  kerzen: [1.2, 3.4], herde: 3.9, schalen: 4.8, tuer: 5.2, wach: 6.0,   // Mitternacht (s): Kerzen von … bis, Herde, Schalen, Südtür, Nachtgänger
  kette: { erst: 4, takt: 2.4, warn: 1.2, r: 1.5, schaden: 14, hoch: 3.2, bleibt: 0.95, dick: 2.6 },   // unerreichbar so lange (s), dann alle … s, Vorwarnung, Kreis, Schaden, Höhe der Kette (m), so lange steht sie
  abend: 19.2, schwarz: 0.72, tor: 1.5, winkel: 1.75, kommt: 3.2, geduld: 13,                                // Türen: Dauer, Öffnung; so lange nach dem Läuten kommt er; so lange wartet er höchstens unten im Hof
};
const ZUSTAND = ['fest', 'mitternacht', 'nacht', 'fertig'];
const WORTE = {
  warte: ['Noch nicht', 'Mitternacht kommt, sobald der Gastgeber so weit ist'], aus: ['Die Kerzen gehen aus', 'Bleib, wo du etwas siehst'], herd: ['Unter der Asche ist noch Glut', 'Bleib im Kreis, bis das Irrlicht sie anfacht'], hell: ['Der Herd brennt wieder', 'In seinen Schein geht kein Nachtgänger'], voll: ['Zuerst der Kreis', 'Solange ein Gegner darin steht, fängt nichts Feuer'],
  tuer: ['Die Nordtür geht auf', 'Dahinter liegt der Innenhof'], zu: ['Das Hoftor ist verriegelt', 'Oben auf dem Turm hängt eine Glocke. Der Weg führt über die Dächer'], glocke: ['Die Glocke', 'Bleib darunter, dann läutet sie'], laeutet: ['Die Glocke läutet', 'Unten im Hof hat sie jemand gehört'],
  kette: ['Die Kette findet dich', 'Bleib nicht stehen, wo dich sonst keiner erreicht'], gatter: ['Das Gatter ist offen', 'Von unten kommst du jetzt hier herauf'], korb: ['Der Feuerkorb', 'Bleib im Kreis, bis das Irrlicht ihn anzündet'], feuer: ['Das Hoffeuer brennt', 'Das Nordtor steht offen'],
};

export class Hof {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe }); this.fx = effekte; this.Z = effekte.zeichen; this.M = marker; this.karte = karte; this.mitte = V(...marker.mitte); this.netz = null; this.element = () => null; this.steuerung = null;
    this.handles = new Map(); this.liste = []; this.alle = []; this.ziel = {}; this.uhr = 0; this.zt = 0; this.zustand = 'ruht'; this.lage = 'fest'; this.kampf = false; this.gesagt = new Set(); this.kerzenAn = 1; this.gelaeutet = false; this.glockeT = -1; this.beiMitternacht = null;
    this.gruppe = new T.Group(); this.gruppe.name = 'kuestenhof';
  }
  get gast() { return this.netz?.rolle === 'gast'; }
  get mikkel() { return this.G(this.M.gruppe)?.glieder[0] || null; }
  get besiegt() { return !!this.frei; }
  get feuerAn() { return !!this.F?.an; }
  get halleFrei() { return this.nacht && this.G(0)?.zustand === 'besiegt'; }
  get nacht() { return this.lage === 'nacht' || this.lage === 'fertig'; }
  // Am Hof ist immer Abend, um Mitternacht läuft die Uhr weiter bis zur vollen Nacht
  get tageszeit() { return this.zeit_; } set tageszeit(v) { this.zeit_ = v; if (v?.stimmung) v.stimmung = { ...v.stimmung }; if (v && !v.fest) v.festhalten(this.lage === 'fest' ? S.abend : 0); }
  G(i) { return this.gegner.gruppen?.[i]; }
  melden(w) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter }; }
  einmal(w) { if (this.gesagt.has(w)) return; this.gesagt.add(w); this.melden(w); }
  inHalle(p, m = 0) { const [a, b, c, d] = this.M.halle; return p.x > a - m && p.x < b + m && p.z > c - m && p.z < d + m && p.y < this.M.hofy + 3; }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const teil = n => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); const g = new T.Group(); g.add(k); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
    const lampen = {}; for (const l of this.karte?.lichter || []) if (l.name) (lampen[l.name] ||= []).push(l); const feuer = n => this.karte?.feuer?.find(f => f.name === n) || {};
    this.lampen = lampen; this.gegner.armring = teil('armring');
    const stelle = (m, i, art) => ({ m, i, art, p: V(...m.p), stand: V(...m.stand), f: 0, da: false, an: art !== 'korb', schein: art === 'korb' ? 0 : 1, licht: lampen[m.name] || [], korb: feuer(m.name), schutz: { p: V(m.p[0], m.stand[1], m.p[2]), r: m.r || 6, an: art !== 'korb' }, kreis: this.Z?.neu({ art: 'warn', r: S.bei, farbe: '#2fc9b4', p: V(...m.stand) }) || {} });
    this.herde = M.herde.map((m, i) => stelle(m, i, 'herd')); this.schalen = M.schalen.map((m, i) => stelle(m, i, 'schale')); this.F = stelle(M.feuer, 0, 'korb'); this.Q = [...this.herde, ...this.schalen, this.F]; this.gegner.lichter = this.Q.map(q => q.schutz);
    const korb = teil('feuerkorb'); korb.position.set(...M.feuer.p); this.gruppe.add(korb);
    // Türen: ein Blatt oder zwei, Angel am Rand der Öffnung
    this.tueren = Object.fromEntries(M.tueren.map(m => {
      const g = new T.Group(), L = []; g.position.set(...m.p); g.rotation.y = m.dreh || 0; for (const s of m.zwei ? [-1, 1] : [-1]) { const b = teil(m.art); b.position.x = s * m.halb[0]; b.userData.s = s; b.rotation.y = s < 0 ? 0 : Math.PI; g.add(b); L.push(b); }
      const c = this.welt.createCollider(R.ColliderDesc.cuboid(m.halb[0], m.hoch / 2, m.halb[1]).setTranslation(m.p[0], m.p[1] + m.hoch / 2, m.p[2])); this.gruppe.add(g); const t = { m, g, L, c, auf: !m.zu, u: m.zu ? 0 : 1 }; this.tuerBild(t); c.setEnabled(!!m.zu); return [m.name, t];
    }));
    this.glocke = teil('glocke'); this.glocke.position.set(...M.glocke.p); this.gruppe.add(this.glocke); this.glockeK = this.Z?.neu({ art: 'warn', r: 1.5, farbe: '#d8a24a', p: V(...M.glocke.stand) }) || {}; this.glockeF = 0; this.glockeP = V(...M.glocke.stand);
    this.kerzenBauen([...M.kraenze.flatMap(([x, y, z]) => Array.from({ length: 10 }, (_, i) => [x + 0.95 * Math.cos(x + i * Math.PI / 5), y + 0.21, z - 0.95 * Math.sin(x + i * Math.PI / 5)])), ...M.kerzen]);
    this.kettenBauen(); this.fensterBauen(M.fenster || []); this.szene.add(this.gruppe); this.lichtStellen(); return this;
  }

  // Beim Wiederkommen: Der Hof ist leer und still, das Leuchtfeuer brennt, wenn es schon angezündet wurde
  endzustand() {
    this.lage = 'fertig'; this.frei = true; this.kerzenAn = 0; this.gelaeutet = true; for (const q of [...this.herde, ...this.schalen]) this.loeschen(q, true); if (this.gemerkt?.(this.M.feuer.merke)) this.zuenden(this.F, true);
    for (const [n, t] of Object.entries(this.tueren)) this.tuerStellen(n, n !== 'nordtor' || this.F.an, true); if (this.karte) this.karte[this.M.merke] = true; if (!this.gast) this.gegner.gruppen.forEach(G => { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; }); this.lichtStellen(); this.beiMitternacht?.(true);
  }

  // ---------- Mitternacht ----------
  mitternacht(t = 0) {
    if (this.lage !== 'fest') return false; if (this.gast && !this.folgt) { this.melden('warte'); return false; } this.zeit_?.loesen(0);
    this.lage = 'mitternacht'; this.zt = t; if (t < 1) { toene.spiele('hofglocke', { p: V(...this.M.glocke.p), pegel: 0.7 }); this.melden('aus'); } return true;
  }
  // Wer nach Mitternacht wiederkommt und den Entfesselten noch nicht besiegt hat, findet den Hof dunkel vor
  nachMitternacht() { if (this.lage !== 'fest') return; this.lage = 'nacht'; this.kerzenAn = 0; this.zeit_?.festhalten(0); for (const q of [...this.herde, ...this.schalen]) this.loeschen(q, true); this.lampenAus(); this.lichtStellen(); }
  mitternachtSchritt(alt, t) {
    const ab = (x, f) => { if (alt < x && t >= x) f(); }; this.kerzenAn = klemm(1 - (t - S.kerzen[0]) / (S.kerzen[1] - S.kerzen[0]), 0, 1);
    this.herde.forEach((q, i) => ab(S.herde + 0.28 * i, () => this.loeschen(q))); this.schalen.forEach((q, i) => ab(S.schalen + 0.2 * i, () => this.loeschen(q))); ab(S.herde + 0.8, () => this.beiMitternacht?.(false)); for (const [n, l] of Object.entries(this.lampen)) if (n === 'hof' || n === 'esse') for (const q of l) q.an = klemm(1 - (t - S.schalen) / 0.8, 0, 1);
    const e = this.karte?.feuer?.find(f => f.name === 'esse'); if (e) e.an = klemm(1 - (t - S.schalen) / 0.8, 0, 1);
    if (t < S.wach) return; this.lage = 'nacht'; this.zt = 0; const G = this.G(0); if (!G || this.gast) return; this.gegner.lauern(G); this.gegner.gruppeWecken(G); for (const g of G.glieder) this.fx.rauch?.(g.p.clone().setY(g.p.y + 0.8), { n: 9, farbe: '#14161b', groesse: 1.3, dauer: 1.5, tempo: 1.2 });
  }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.Q) return; this.uhr += dt; const alt = this.zt; this.zt += dt; const ich = this.ich = { fuss: ctx.fuss, tot: ctx.heldTot }; this.H = this.gast ? [{ id: null, ...ich }] : this.gegner._helden || [{ id: null, ...ich }];
    if (this.gast) this.folgen(); if (this.lage === 'mitternacht') this.mitternachtSchritt(alt, this.zt); const w = this.mikkel;
    if (!this.frei && this.gelaeutet && w?.zustand === 'tot') { this.frei = true; this.freiT = this.uhr; if (this.karte) this.karte[this.M.merke] = true; this.zerfallen(); }
    this.kettenHiebe(dt); if (!this.gast) this.rechnen(dt); if (this.lage === 'nacht') this.kampf = this.gegner.gruppen.some(G => G.zustand === 'kampf'); this.bild(dt);
  }
  schlafend(i, ja) { const G = this.G(i); if (G && ja && G.glieder.some(g => g.aktiv)) { for (const g of G.glieder) this.gegner.schlafen(g); G.zustand = 'lauern'; } G && (G.sperre = ja ? () => true : null); G && (G.wartet = ja); }
  // Eine Gruppe, die bis hierher geschlafen hat, steht an ihren Plätzen auf
  wecken(i) { const G = this.G(i); if (!G?.wartet) return; this.schlafend(i, false); this.gegner.lauern(G); if (i === 1) G.glieder.slice(0, Math.min(2, this.weniger || 0)).forEach(g => this.gegner.schlafen(g)); }   // weniger: Wer am Hof nicht mehr ankommt oder ihn verlassen hat, steht hier nicht (feldzug/fjord.js)
  // Mit dem letzten Ring reißt die Kette: Was vom Hof noch steht, zerfällt
  zerfallen() {
    if (this.gast) return; this.gegner.gruppen.forEach((G, i) => { if (i === this.M.gruppe) return; for (const g of G.glieder) if (g.aktiv && !g.tot) { this.fx.rauch?.(g.p.clone().setY(g.p.y + 0.8), { n: 10, farbe: '#14161b', groesse: 1.3, dauer: 1.6, tempo: 1.4 }); this.gegner.schlafen(g); } G.zustand = 'besiegt'; G.sperre = null; G.wartet = false; });
  }
  rechnen(dt) {
    const lebend = this.H.filter(h => !h.tot), frei = this.halleFrei; if (frei) this.kettenSuchen(dt, lebend); if (this.lage === 'fertig') { this.stellen(dt, lebend); return; }
    this.schlafend(0, !this.nacht && this.lage !== 'nacht'); if (this.nacht) { const G = this.G(0); if (G) { G.sperre = null; G.wartet = false; } }
    for (const i of [1, 2]) if (!frei) this.schlafend(i, true); else this.wecken(i);
    const g3 = this.M.gruppe; if (!this.gelaeutet) this.schlafend(g3, true); else if (this.uhr > (this.kommtT ?? 0) && this.G(g3)?.wartet) { this.wecken(g3); const w = this.mikkel; if (w) { this.fx.rauch?.(w.p.clone().setY(w.p.y + 0.4), { n: 16, farbe: '#dfe9f0', groesse: 1.4, dauer: 1.6, tempo: 1.8 }); toene.spiele('kette_schlag', { p: w.p, pegel: 1 }); } }
    // Er steht unten und wartet. Er kommt, sobald jemand in den Hof tritt, spätestens nach S.geduld Sekunden
    const D3 = this.G(g3), m = this.mikkel; if (this.gelaeutet && D3?.zustand === 'lauern' && !D3.wartet && m?.aktiv && (this.uhr > this.kommtT + S.geduld || this.uhr > this.kommtT + 1.5 && lebend.some(h => Math.hypot(h.fuss.x - m.p.x, h.fuss.z - m.p.z) < 15 && h.fuss.y - m.p.y < 3))) this.gegner.gruppeWecken(D3);
    // Türen: Die Südtür ist nur zu, solange drinnen noch gekämpft wird und jemand drinnen ist
    if (this.nacht || this.lage === 'mitternacht' && this.zt > S.tuer) this.tuerStellen('suedtuer', frei || !lebend.some(h => this.inHalle(h.fuss, -0.4)));
    if (frei && !this.tueren.nordtuer.auf) { this.tuerStellen('nordtuer', true); this.melden('tuer'); }
    const T_ = this.tueren.gatter; if (!T_.auf && (this.gelaeutet || lebend.some(h => Math.hypot(h.fuss.x - T_.m.stand[0], h.fuss.z - T_.m.stand[2]) < 1.5 && Math.abs(h.fuss.y - T_.m.stand[1]) < 1.4 && h.fuss.z > T_.m.p[2]))) { this.tuerStellen('gatter', true); if (!this.gelaeutet) this.melden('gatter'); }
    if (frei && lebend.some(h => Math.hypot(h.fuss.x, h.fuss.z - this.tueren.nordtor.m.p[2]) < 3.6) && !this.F.an) this.einmal('zu');
    // Glocke
    const G = this.glockeP, da = this.nacht && frei && !this.gelaeutet && lebend.some(h => Math.hypot(h.fuss.x - G.x, h.fuss.z - G.z) < 1.5 && Math.abs(h.fuss.y - G.y) < 1.4); if (da && !this.glockeDa) this.einmal('glocke'); this.glockeDa = da; this.glockeF = klemm(this.glockeF + (da ? dt / S.glocke : -dt / 4), 0, 1); if (this.glockeF >= 1 && !this.gelaeutet) this.laeuten();
    this.stellen(dt, lebend);
  }
  // ---------- Die Kette schlägt durchs Dach ----------
  kettenBauen() {
    this.hiebe = []; this.fern = new Map(); this.hiebK = Array.from({ length: 4 }, () => this.Z?.neu({ art: 'warn', r: S.kette.r, farbe: '#c0202c' }) || {}); let m = null; this.gegner.fjord?.glied?.traverse(o => { if (o.isMesh) m ||= o; }); if (!m) return;
    m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.getSize(V()); this.gliedL = Math.max(b.x, b.y, b.z) * 0.74 * S.kette.dick; this.gliedA = b.x > b.y ? b.x > b.z ? 0 : 2 : b.y > b.z ? 1 : 2; this.ketteN = new T.InstancedMesh(m.geometry, m.material, 4 * 26); this.ketteN.count = 0; this.ketteN.frustumCulled = false; this.ketteN.castShadow = true; this.gruppe.add(this.ketteN);
  }
  kettenSuchen(dt, lebend) {
    const B = S.kette; for (const h of lebend) {
      const id = h.id ?? 'ich', p = h.fuss, wer = this.gegner.gruppen.filter(G => G.zustand === 'kampf').flatMap(G => G.glieder).filter(g => g.aktiv && !g.tot && Math.hypot(g.p.x - p.x, g.p.z - p.z) < 26), nah = wer.some(g => g === this.mikkel || Math.abs(g.p.y - p.y) < 1.7 && Math.hypot(g.p.x - p.x, g.p.z - p.z) < 9 || ['zielen', 'laden'].includes(g.zustand) && Math.abs(g.p.y - p.y) < 5);
      let t = this.fern.get(id) || 0; t = wer.length && !nah ? t + dt : Math.max(0, Math.min(t, B.erst) - 1.5 * dt); if (t > B.erst + B.takt) { t = B.erst; const v = this.gegner.heldV?.(h.id) || V(); this.hieb(V(p.x + 0.5 * v.x, p.y, p.z + 0.5 * v.z)); } this.fern.set(id, t);
    }
  }
  hieb(p, t = 0) { this.hiebe.push({ p, t, a: Math.random() * 6.28 }); toene.spiele('kette_hebt', { p, pegel: 0.9 }); if (this.ich && p.distanceTo(this.ich.fuss) < 5) this.einmal('kette'); }
  kettenHiebe(dt) {
    const B = S.kette; for (const s of this.hiebe) {
      const alt = s.t; s.t += dt; if (alt >= B.warn || s.t < B.warn) continue; toene.spiele('kette_schlag', { p: s.p, pegel: 1 }); this.fx.splitter?.(s.p.clone().setY(s.p.y + 0.1), { n: 16, farbe: '#4a3a2a', tempo: 4.2, richtung: V(0, 1, 0), dauer: 0.9, groesse: 0.07 }); this.fx.rauch?.(s.p.clone().setY(s.p.y + 0.2), { n: 6, farbe: '#dfe9f0', groesse: 0.9, dauer: 0.8, tempo: 1.6 }); if (this.gast) continue;
      for (const h of this.H) { const x = h.fuss.x - s.p.x, z = h.fuss.z - s.p.z, l = Math.hypot(x, z); if (!h.tot && l < B.r && Math.abs(h.fuss.y - s.p.y) < 2) this.gegner.beiTreffer?.({ schaden: B.schaden, richtung: V(x / (l || 1), 0, z / (l || 1)), wucht: 0.6, schwer: false, von: null, ziel: h.id ?? null }); }
    }
    this.hiebe = this.hiebe.filter(s => s.t < B.warn + B.bleibt); this.hiebK.forEach((k, i) => { const s = this.hiebe[i]; k.an = !!s && s.t < B.warn; if (k.an) { k.p.copy(s.p); k.u = klemm(s.t / B.warn, 0, 1); } });
    // Bild: Die Glieder schießen senkrecht hoch, neigen sich und fallen zurück
    const N = this.ketteN; if (!N) return; let n = 0; const M_ = this.m4 ||= new T.Matrix4(), q = this.q4 ||= new T.Quaternion(), hoch = this.h3 ||= V(), eins = this.e3 ||= V(1, 1, 1).multiplyScalar(B.dick), achse = V(+(this.gliedA === 0), +(this.gliedA === 1), +(this.gliedA === 2)), dq = this.d4 ||= new T.Quaternion();
    for (const s of this.hiebe) {
      const u = s.t - B.warn + 0.1; if (u < 0) continue; const auf = glatt(u / 0.12), ab = glatt((u - 0.5) / (B.bleibt - 0.42)), l = B.hoch * auf * (1 - ab), kipp = 0.25 + 1.15 * ab, dx = Math.cos(s.a), dz = Math.sin(s.a);
      for (let i = 0, w = 0, x = 0, y = -0.2; i < 26 && n < 104 && i * this.gliedL < l + 0.2; i++) { w = kipp * Math.pow(i * this.gliedL / B.hoch, 1.5); x += Math.sin(w) * this.gliedL; y += Math.cos(w) * this.gliedL; hoch.set(Math.sin(w) * dx, Math.cos(w), Math.sin(w) * dz); q.setFromUnitVectors(achse, hoch); dq.setFromAxisAngle(achse, i % 2 ? Math.PI / 2 : 0); q.multiply(dq); M_.compose(V(s.p.x + x * dx, s.p.y + y, s.p.z + x * dz), q, eins); N.setMatrixAt(n++, M_); }
    }
    if (n || N.count) { N.count = n; N.instanceMatrix.needsUpdate = true; }
  }
  laeuten(leise = false) { if (this.gelaeutet) return; this.gelaeutet = true; this.glockeF = 0; this.kommtT = this.uhr + S.kommt; if (leise) return; this.glockeT = 0; toene.spiele('hofglocke', { p: V(...this.M.glocke.p), pegel: 1.3 }); toene.spiele('hofglocke', { p: V(...this.M.glocke.p), pegel: 0.9, nach: 1.7 }); this.melden('laeutet'); }
  // Feuerstellen: im Kreis stehen, dann zündet das Irrlicht an (wie anker.js und steig.js)
  stellen(dt, lebend) {
    for (const q of this.Q) {
      if (q.an || !this.nacht || q.art === 'korb' && !this.frei) { q.da = false; continue; } const im = (p, m = 0) => Math.hypot(p.x - q.stand.x, p.z - q.stand.z) < S.bei + m && Math.abs(p.y - q.stand.y) < 1.4, da = lebend.some(h => im(h.fuss)), voll = da && this.gegner.liste.some(g => g.aktiv && !g.tot && !g.liegt && g.zustand !== 'lauern' && im(g.p, 0.3));
      if (da && !q.da) this.einmal(q.art === 'korb' ? 'korb' : 'herd'); if (voll && !(this.vollT > this.uhr)) { this.vollT = this.uhr + 12; this.melden('voll'); } q.da = da; q.f = klemm(q.f + (voll ? 0 : da ? dt / S.dauer : -dt / S.sinken), 0, 1); if (q.f >= 1) this.zuenden(q);
    }
  }
  zuenden(q, leise = false) {
    if (q.an) return; q.an = true; q.f = 1; q.da = false; q.schutz.an = true; if (leise) { q.schein = 1; if (q === this.F) this.tuerStellen('nordtor', true, true); return; } const gross = q === this.F, p = q.p.clone(); if (gross) p.y += 1.2;
    this.fx.funken?.(p, { n: gross ? 60 : 22, farbe: '#ffb45a', tempo: gross ? 6 : 3 }); this.fx.ring?.(q.stand.clone().setY(q.stand.y + 0.04), '#ffcf8a', q.schutz.r * 0.7, 0.8); if (gross) this.fx.wucht?.({ wackeln: 7 }); toene.spiele('feuer_wurf', { p, pegel: gross ? 1.1 : 0.7, tief: gross ? 5 : 1 }); if (gross) { this.tuerStellen('nordtor', true); this.melden('feuer'); } else this.einmal('hell');
  }
  loeschen(q, leise = false) { if (!q.an) return; q.an = false; q.f = 0; q.schutz.an = false; if (leise) { q.schein = 0; return; } this.fx.rauch?.(q.p.clone().setY(q.p.y + 0.4), { n: 8, farbe: '#3a3632', groesse: 1, dauer: 2, tempo: 0.9 }); toene.spiele('kerze_aus', { p: q.p, pegel: 0.9 }); }

  // ---------- Türen ----------
  tuerStellen(n, auf, gleich = false) {
    const t = this.tueren[n]; if (!t || t.auf === auf && !gleich) return; t.auf = auf; if (gleich) { t.u = auf ? 1 : 0; this.tuerBild(t); t.c.setEnabled(!auf); return; } const p = V(...t.m.p).setY(t.m.p[1] + 1);
    if (auf) toene.spiele('einschlag_holz', { p, pegel: 0.6, tief: 5 }); else { t.c.setEnabled(true); this.zuschlagen = t; }
  }
  tuerBild(t) { const a = (t.m.winkel ?? S.winkel) * glatt(t.u); for (const b of t.L) b.rotation.y = b.userData.s < 0 ? -a * (t.m.seite ?? 1) : Math.PI + a * (t.m.seite ?? 1); }

  // ---------- Kerzen: ein Aufruf, je Kerze eine Karte zur Kamera mit Flamme und Schein ----------
  kerzenBauen(P) {
    const { positionGeometry, cameraPosition, attribute, varying, uv, length, smoothstep, vec2, vec3, normalize, cross, color, exp, mix } = T.TSL, n = P.length, g = new T.InstancedBufferGeometry(), k = new T.PlaneGeometry(1, 1); g.index = k.index; g.setAttribute('position', k.attributes.position); g.setAttribute('uv', k.attributes.uv);
    this.kerzeA = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('ort', this.kerzeA); g.instanceCount = n; const m = new T.MeshBasicNodeMaterial({ name: 'kerzen', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), o = attribute('ort', 'vec4'), zu = normalize(o.xyz.sub(cameraPosition)), re = normalize(cross(vec3(0, 1, 0), zu)), ho = cross(re, zu).negate();
    m.positionNode = o.xyz.add(re.mul(positionGeometry.x.mul(0.7))).sub(ho.mul(positionGeometry.y.mul(0.7))); const q = uv().sub(0.5).mul(2), w = varying(o.w), schein = exp(length(q).mul(-5)).mul(smoothstep(1, 0.5, length(q))), f = vec2(q.x.mul(mix(13, 24, smoothstep(-0.06, 0.2, q.y))), q.y.sub(0.04).mul(8)), flamme = smoothstep(1, 0.35, length(f)); m.colorNode = color('#ff9a3c').mul(schein).mul(0.55).add(color('#ffd98a').mul(flamme).mul(2.4)).mul(w); m.toneMapped = false;
    this.kerzen = P.map((p, i) => ({ p, i, w: (p[0] - this.M.halle[0]) / (this.M.halle[1] - this.M.halle[0]), an: true })); this.kerzenN = new T.Mesh(g, m); this.kerzenN.frustumCulled = false; this.kerzenN.renderOrder = 4; this.gruppe.add(this.kerzenN);
  }
  // Die Lederfenster leuchten nach außen, solange drinnen Feuer brennt
  fensterBauen(P) {
    this.fensterU = T.TSL.uniform(1); const { uv, color, length, smoothstep, vec2 } = T.TSL, m = new T.MeshBasicNodeMaterial({ name: 'hoffenster' }), q = uv().sub(vec2(0.5, 0.42)).mul(vec2(1.7, 2)); m.colorNode = color('#1a0f07').add(color('#ff9d3e').mul(smoothstep(1.35, 0.1, length(q)).mul(1.9).add(0.25)).mul(this.fensterU));
    const g = new T.PlaneGeometry(0.9, 0.8); for (const [x, y, z, s] of P) { const k = new T.Mesh(g, m); k.position.set(x, y, z); if (s < 0) k.rotation.y = Math.PI; this.gruppe.add(k); }
  }
  kerzenBild() {
    const an = this.kerzenAn, p = this.ich?.fuss; this.kerzenN.visible = an > 0 && !!p && Math.hypot(p.x, p.z - this.M.halle[2] - 6) < 46; if (!this.kerzenN.visible) return;
    for (const k of this.kerzen) { const da = k.w < an || an >= 1; if (k.an && !da) { k.an = false; if (k.i % 3 === 0) toene.spiele('kerze_aus', { p: V(...k.p), pegel: 0.6 }); if (k.i % 2) this.fx.rauch?.(V(...k.p), { n: 1, farbe: '#8a8680', groesse: 0.25, dauer: 1.6, tempo: 0.35 }); } this.kerzeA.setXYZW(k.i, k.p[0], k.p[1] + 0.03, k.p[2], da ? 0.85 + 0.13 * Math.sin(this.uhr * 9 + k.i * 2.3) + 0.07 * Math.sin(this.uhr * 23 + k.i) : 0); } this.kerzeA.needsUpdate = true;
  }

  // ---------- Schaden: es gibt kein eigenes Ziel ----------
  schaden() {} aktion() {} stoss() {} zug() {} schub() {} hoch() {} nass() {} betaeuben() {} halten() {} versenken() {} langsam() {} erwachen() {} gefahren() { return []; }

  // ---------- Netz ----------
  stand() { return { s: ZUSTAND.indexOf(this.lage), t: r2(this.zt), f: this.Q.map(q => q.an ? 2 : r2(q.f) * (q.da ? 1 : -1)), d: Object.values(this.tueren).map(t => t.auf ? 1 : 0), g: this.gelaeutet ? 1 : r2(this.glockeF) * 0.99, ...(this.frei ? { m: 1 } : {}), ...(this.hiebe.length ? { r: this.hiebe.map(s => [r2(s.p.x), r2(s.p.y), r2(s.p.z), r2(s.t)]) } : {}) }; }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); }
  folgen() {
    const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; const erst = !this.gefolgt; this.gefolgt = true; e._neu = this.standZeit; const s = ZUSTAND[e.s];
    if (s === 'mitternacht' && this.lage === 'fest') { this.folgt = true; this.mitternacht(e.t); } else if ((s === 'nacht' || s === 'fertig') && this.lage === 'fest') { this.lage = s; this.kerzenAn = 0; for (const q of [...this.herde, ...this.schalen]) this.loeschen(q, true); this.lampenAus(); this.beiMitternacht?.(true); }
    for (const [x, y, z, t] of e.r || []) if (t < S.kette.warn && !this.hiebe.some(s => Math.hypot(s.p.x - x, s.p.y - y, s.p.z - z) < 0.3)) this.hieb(V(x, y, z), t);
    if (this.lage !== 'mitternacht') this.Q.forEach((q, i) => { if (e.f[i] === 2) this.zuenden(q, erst); else { if (q.an && this.nacht) this.loeschen(q); q.f = Math.abs(e.f[i]); q.da = e.f[i] > 0; } });
    Object.keys(this.tueren).forEach((n, i) => this.tuerStellen(n, !!e.d[i], erst)); if (e.g === 1) this.laeuten(erst); else this.glockeF = e.g; if (e.m && !this.frei) { this.frei = true; this.freiT = this.uhr; if (this.karte) this.karte[this.M.merke] = true; }
  }
  lampenAus() { for (const n of ['hof', 'esse']) for (const q of this.lampen[n] || []) q.an = 0; const e = this.karte?.feuer?.find(f => f.name === 'esse'); if (e) e.an = 0; }

  // ---------- Bild ----------
  lichtStellen() { for (const q of this.Q) { for (const l of q.licht) l.an = q.schein; q.korb.an = q.schein; } const hell = this.herde.reduce((s, q) => s + q.schein, 0) / this.herde.length; if (this.fensterU) this.fensterU.value = hell * (0.4 + 0.6 * this.kerzenAn); if (this.karte) this.karte.hell = hell * (0.55 + 0.45 * this.kerzenAn); if (this.lage === 'fertig') this.lampenAus(); }
  bild(dt) {
    // Nach Mitternacht wird es draußen schwarz, bis das Hoffeuer brennt. In der Halle bleibt das Auge an die Dunkelheit gewöhnt
    const st = this.zeit_?.stimmung, soll_ = !this.nacht || this.F.an || this.inHalle(this.ich.fuss, 0.5) ? 1 : S.schwarz; if (st) st.belichtung = (this.hellT = (this.hellT ?? soll_) + (soll_ - (this.hellT ?? soll_)) * (1 - Math.exp(-dt / 0.9)));
    let neu = this.lage === 'mitternacht'; const p = this.ich.fuss; for (const q of this.Q) {
      const soll = q.an ? 1 : q.f * 0.12; if (Math.abs(q.schein - soll) > 0.001) { q.schein = q.schein < soll ? Math.min(soll, q.schein + dt / 1.1) : Math.max(soll, q.schein - dt / 0.7); neu = true; }
      const k = q.kreis; k.an = !q.an && this.nacht && (q !== this.F || this.frei) && q.stand.distanceTo(p) < S.nah * (q === this.F ? 1.4 : 1); if (k.an) { k.u = q.f; k.kraft = q.da ? 1 : 0.5; }
    }
    if (neu) this.lichtStellen(); this.kerzenBild(); const K = this.glockeK; K.an = !this.gelaeutet && this.halleFrei && this.glockeP.distanceTo(p) < S.nah; if (K.an) { K.u = this.glockeF; K.kraft = this.glockeDa ? 1 : 0.6; }
    for (const t of Object.values(this.tueren)) { const s = t.auf ? 1 : 0; if (t.u === s) continue; t.u = klemm(t.u + Math.sign(s - t.u) * dt / (t.auf ? S.tor : 0.35), 0, 1); this.tuerBild(t); if (t.auf && t.u > 0.5) t.c.setEnabled(false); if (!t.auf && t.u === 0 && this.zuschlagen === t) { this.zuschlagen = null; toene.spiele('tuer_faellt', { p: V(...t.m.p).setY(t.m.p[1] + 1), pegel: 1 }); if (this.inHalle(p, 3)) this.fx.wucht?.({ wackeln: 6 }); } }
    if (this.glockeT >= 0) { this.glockeT += dt; const t = this.glockeT; this.glocke.rotation.z = 0.62 * Math.exp(-t / 3.4) * Math.sin(t * 3.6); if (t > 14) { this.glockeT = -1; this.glocke.rotation.z = 0; } }
  }
}
