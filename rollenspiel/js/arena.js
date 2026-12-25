// Arena (Wunsch 11.12.): große, ebene, runde Kampffläche im Schachbrett-Look des alten Testgeländes, mit Rängen, Feuerschalen
// und Strohmännern (start.js setzt eine zweite Gruppe auf plaetze). Sie liegt in derselben Szene weit weg von der Lichtung
// (ARENA, über 1 km): Sichtweite und Nebel trennen beide, es gibt nichts nachzuladen.
// Hin kommt man durch den Riss in der Krypta: wer unten in der Seitenkammer in den Riss läuft, wird ohne Halt versetzt
// (reine Verschiebung, Tempo und Blick bleiben) und tritt aus dem Riss-Tor am Ostrand der Arena. Ein karmesinroter
// Schleier zieht sich beim Näherkommen zu, beim Übertritt blitzt er voll auf (in dem Bild geschieht der Sprung), dann reißt
// er auf: Druckwelle und Funken am Tor, die Feuerschalen zünden der Reihe nach. Zurück durch das Riss-Tor der Arena.
// Gilt nur, solange die Krypta nicht gedreht ist (KRYPTA.dreh = 0): der Riss liegt nach −x, das Tor schaut nach −x.
import * as T from 'drei';
import { festerQuader, festesNetz, festeSaeule } from './physik.js?v=n0.124';
import { schachMaterial } from './grafik.js?v=n0.124';
import { feuerKoerper } from './kampf/feuer.js?v=n0.124';
import { Feuerstellen } from './kampf/feuerstellen.js?v=n0.124';
import * as toene from './kampf/toene_datei.js?v=n0.124';

export const ARENA = { x: 0, y: 0, z: -1100 };
const R_BODEN = 34;                          // Kampffläche
// Ränge: [Innenradius, Außenradius, Höhe der Stufe]; außen die Mauer bis 6,2 m
const RAENGE = [[34, 36.5, 1.4], [36.5, 39, 2.4], [39, 41.5, 3.4], [41.5, 44, 4.4]];
const MAUER = { r: 44, aussen: 44.8, h: 6.2 };
// Riss in der Krypta (lokal): Auslöser, wenn der Held davor x < RISS.x steht; Annäherung ab x < RISS.nah
const RISS = { x: -3.25, nah: -2.3, z0: -8.75, z1: -7.35, y: -3.0, boden: -3.94 };
// Riss-Tor der Arena am Ostrand (zur Mitte nach −x): Ankunft bei TOR.x, zurück ab TOR.x + TOR.rein
const TOR = { x: 33.3, rein: 0.2, halb: 1.4 };
const glatt = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export class Arena {
  constructor(szene, welt, { krypta, stufe = 'mittel', effekte = null, druck = null } = {}) {
    Object.assign(this, { szene, welt, krypta, effekte, druck });
    this.mitte = V(ARENA.x, ARENA.y, ARENA.z);
    this.gruppe = new T.Group(); this.gruppe.position.copy(this.mitte); szene.add(this.gruppe);
    this.feuer = []; this.zeit = 0;
    this.sperre = 0;          // s nach einem Übertritt, in denen nichts auslöst
    this.blitzT = 9;          // s seit dem letzten Übertritt (Schleier blendet aus)
    this.zuendT = 9;          // s seit der Ankunft (Feuerschalen zünden)
    this.naeh = 0;            // 0 … 1, wie nah der Held einem Riss ist (Schleier am Rand)
    this._q = V();
    this.bauen(stufe);
    this.schleierBauen();
    // Verschiebung Krypta-Riss → Arena-Tor (Fußpunkte auf dem jeweiligen Boden)
    const riss = krypta.gruppe.localToWorld(V(RISS.x, RISS.boden, -8.05));
    this.versatz = V(this.mitte.x + TOR.x, this.mitte.y + 0.02, this.mitte.z).sub(riss);
  }

  get drin() { return this._drin ?? false; }

  // ---------- Bauen ----------
  bauen(stufe) {
    const g = this.gruppe, W = this.welt, M = this.mitte;
    const boden = schachMaterial('#e2e2e2', '#a9a9a9', 2);
    const rang = schachMaterial('#cfcfcf', '#8a8a8a', 1);
    const stein = new T.MeshStandardMaterial({ color: '#2b2725', roughness: 0.92 });
    const steinHell = new T.MeshStandardMaterial({ color: '#4a4440', roughness: 0.88 });
    const netz = (geo, mat, { schatten = true, kollision = false } = {}) => {
      const m = new T.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = schatten; g.add(m);
      if (kollision) { m.updateWorldMatrix(true, false); const k = geo.clone(); k.applyMatrix4(m.matrixWorld); festesNetz(W, k); }
      return m;
    };
    // Kampffläche: Scheibe, darunter ein großer Quader als Boden (die Ränge schließen ihn ein)
    const scheibe = new T.CircleGeometry(R_BODEN + 0.05, 128); scheibe.rotateX(-Math.PI / 2);
    netz(scheibe, boden, { schatten: false });
    festerQuader(W, V(M.x, M.y - 0.5, M.z), { x: 50, y: 0.5, z: 50 });
    // Ränge: Setzstufe (nach innen) und Trittfläche je Stufe
    for (const [r0, r1, h] of RAENGE) {
      const hAlt = RAENGE.find(x => x[1] === r0)?.[2] ?? 0;
      const setz = new T.CylinderGeometry(r0, r0, h - hAlt, 128, 1, true); setz.translate(0, hAlt + (h - hAlt) / 2, 0);
      netz(setz, rang, { kollision: true }).material.side = T.DoubleSide;
      const tritt = new T.RingGeometry(r0, r1, 128, 1); tritt.rotateX(-Math.PI / 2); tritt.translate(0, h, 0);
      netz(tritt, rang, { kollision: true, schatten: false });
    }
    // Mauer außen mit Krone, dahinter dunkles Land bis in den Nebel (sonst hinge die Arena im Leeren)
    const mi = new T.CylinderGeometry(MAUER.r, MAUER.r, MAUER.h - RAENGE.at(-1)[2], 128, 1, true); mi.translate(0, RAENGE.at(-1)[2] + (MAUER.h - RAENGE.at(-1)[2]) / 2, 0);
    netz(mi, rang, { kollision: true }).material.side = T.DoubleSide;
    const krone = new T.RingGeometry(MAUER.r, MAUER.aussen, 128, 1); krone.rotateX(-Math.PI / 2); krone.translate(0, MAUER.h, 0);
    netz(krone, steinHell, { schatten: false });
    const ma = new T.CylinderGeometry(MAUER.aussen, MAUER.aussen, MAUER.h, 128, 1, true); ma.translate(0, MAUER.h / 2, 0);
    netz(ma, stein, { schatten: false });
    const land = new T.RingGeometry(MAUER.aussen, 520, 96, 1); land.rotateX(-Math.PI / 2);
    netz(land, new T.MeshStandardMaterial({ color: '#2c2a28', roughness: 1 }), { schatten: false });
    // unsichtbare Grenze bis 16 m (Doppelsprung von den oberen Rängen)
    const grenze = new T.CylinderGeometry(MAUER.r - 0.05, MAUER.r - 0.05, 16, 64, 1, true); grenze.translate(M.x, M.y + 8, M.z);
    festesNetz(W, grenze);

    // Riss-Tor am Ostrand: Torhaus aus dunklem Stein, zwei Pfeiler, Sturz, schwarze Öffnung mit glühendem Riss
    const tx = TOR.x;
    const kasten = (x, y, z, sx, sy, sz, mat, kol = true) => {
      const m = netz(new T.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z);
      if (kol) festerQuader(W, V(M.x + x, M.y + y, M.z + z), { x: sx / 2, y: sy / 2, z: sz / 2 });
      return m;
    };
    kasten(tx + 2.0, 3.3, 0, 2.6, 6.6, 6.2, stein);                 // Torhaus (Rückwand der Öffnung ist seine Vorderseite)
    for (const s of [-1, 1]) {
      kasten(tx + 0.55, 3.0, s * 2.15, 1.0, 6.0, 1.0, steinHell);   // Pfeiler
      kasten(tx + 0.55, 0.25, s * 2.15, 1.3, 0.5, 1.3, stein, false);   // Sockel
    }
    kasten(tx + 0.55, 6.25, 0, 1.2, 0.9, 5.6, steinHell);           // Sturz
    const dunkel = new T.Mesh(new T.PlaneGeometry(3.3, 5.5), new T.MeshBasicMaterial({ color: '#050203' }));
    dunkel.rotation.y = -Math.PI / 2; dunkel.position.set(tx + 0.68, 2.75, 0); g.add(dunkel);
    this.rissTor = this.rissBauen(); this.rissTor.rotation.y = -Math.PI / 2; this.rissTor.position.set(tx + 0.62, 2.6, 0); g.add(this.rissTor);
    this.torLicht = new T.PointLight('#c2262e', 6, 11, 1.6); this.torLicht.position.set(tx - 0.8, 2.2, 0); g.add(this.torLicht);

    // Feuerschalen auf dem obersten Rang: Säule, Schale, Flamme (zünden bei der Ankunft der Reihe nach, vom Tor aus)
    const klein = stufe === 'leicht', oben = RAENGE.at(-1)[2], rs = 42.9;
    this.stellen = new Feuerstellen(this.szene);
    for (let i = 0; i < 8; i++) {
      const w = (i + 0.5) / 8 * Math.PI * 2, x = Math.cos(w) * rs, z = Math.sin(w) * rs;
      const saeule = netz(new T.CylinderGeometry(0.32, 0.4, 1.7, 10), steinHell); saeule.position.set(x, oben + 0.85, z);
      festeSaeule(W, V(M.x + x, M.y + oben + 1.05, M.z + z), 1.05, 0.5);
      const schale = netz(new T.CylinderGeometry(0.62, 0.3, 0.38, 14, 1, true), stein); schale.position.set(x, oben + 1.85, z); schale.material.side = T.DoubleSide;
      const K = feuerKoerper('flamme', { palette: 'feuer', rauch: 0, tempo: 1.1, saat: i * 1.7, radius: 0.58, hoehe: 1.7, schritte: klein ? 14 : 22 });
      K.gruppe.position.set(x, oben + 1.95, z); K.gruppe.scale.setScalar(0.001); g.add(K.gruppe);
      // Reihenfolge: Winkelabstand zum Tor (0 rad)
      const ab = Math.abs(Math.atan2(Math.sin(w), Math.cos(w)));
      const m = { an: 0 };
      this.stellen.dazu({ p: V(M.x + x, M.y + oben + 1.95, M.z + z), gr: 0.8, m, funken: 5, rauch: 1.4, schein: { st: 8, weite: 11, hoch: 0.7 } });
      this.feuer.push({ K, m, warte: 0.25 + ab / Math.PI * 0.75, an: false, p: V(M.x + x, M.y + oben + 2.2, M.z + z) });
    }
    this.stellen.fertig();
    // Plätze der Strohmänner: Ringe in der Osthälfte (vom Tor aus vorn), Blick zur Mitte, nicht direkt vor dem Tor
    this.plaetze = [];
    for (const [r, ab] of [[8, 0.3], [14, 0], [20, 0.5], [26, 0.2]]) {
      const n = Math.round(Math.PI * 2 * r / 6);
      for (let i = 0; i < n; i++) {
        const w = (i + ab) / n * Math.PI * 2, x = Math.cos(w) * r, z = Math.sin(w) * r;
        if (x < -2 || (x > 20 && Math.abs(z) < 7)) continue;
        this.plaetze.push({ x: M.x + x, y: M.y, z: M.z + z, blick: Math.atan2(-x, -z) });
      }
    }
    this.schiessbahnBauen();
  }

  // Schießbahn in der Westhälfte wie auf dem alten Testgelände: Schusslinie, stehende Puppen in 10, 25 und 40 m, fahrende auf
  // Führungslinien quer zur Schussrichtung in 15, 30 und 45 m (2, 3, 4 m/s). Geschossen wird nach −z. start.js setzt die Puppen
  // (puppenPlaetze: x, z, Blick, Bahn wie testgelaende.js, alles in Weltlage).
  schiessbahnBauen() {
    const g = this.gruppe, M = this.mitte, rot = new T.MeshBasicMaterial({ color: '#9e1c26' });
    const liegt = (geo, x, z) => { const m = new T.Mesh(geo, rot); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); g.add(m); return m; };
    const schild = (text, x, z) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const k = c.getContext('2d'); k.fillStyle = '#2b2d2c'; k.font = '600 64px Figtree, system-ui, sans-serif';
      k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, 256, 68);
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      const m = new T.Mesh(new T.PlaneGeometry(2, 0.5), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
      m.rotation.set(-Math.PI / 2, 0, 0); m.position.set(x, 0.016, z); g.add(m);
    };
    const LZ = 24, LX = -14;
    liegt(new T.PlaneGeometry(10, 0.12), LX, LZ); schild('Schusslinie', LX, LZ + 0.8);
    this.puppenPlaetze = [];
    for (const [x, d] of [[-15.5, 10], [-12.5, 25], [-14.5, 40]]) {
      this.puppenPlaetze.push([M.x + x, M.z + LZ - d, 0]); schild(`${d} m`, x, LZ - d + 1.6);
    }
    for (const [d, tempo, start] of [[15, 2, 0.2], [30, 3, 0.55], [45, 4, 0.85]]) {
      const z = LZ - d, von = -22, bis = -6;
      liegt(new T.PlaneGeometry(bis - von + 1, 0.08), (von + bis) / 2, z);
      for (const x of [von - 0.5, bis + 0.5]) liegt(new T.PlaneGeometry(0.08, 0.7), x, z);
      this.puppenPlaetze.push([M.x + von + (bis - von) * start, M.z + z, 0, { von: M.x + von, bis: M.x + bis, tempo, start }]);
      schild(`${d} m · fährt`, bis + 2.6, z + 0.6);
    }
  }

  // Glühender Riss (wie in der Krypta): zackige Linie, karmesin mit heißem Kern, pulsiert
  rissBauen() {
    const { uv, uniform, vec3, float, abs, exp, mix, color, mx_noise_float, smoothstep, clamp } = T.TSL;
    this.rissZeit = uniform(0); this.rissKraft = uniform(1);
    const u = uv(), y = u.y, t = this.rissZeit;
    const linie = float(0.5).add(mx_noise_float(vec3(y.mul(2.6), t.mul(0.12), 1.7)).mul(0.17)).add(mx_noise_float(vec3(y.mul(9), t.mul(0.35), 4.1)).mul(0.045));
    const d = abs(u.x.sub(linie));
    const enden = smoothstep(0.02, 0.2, y).mul(smoothstep(0.99, 0.78, y));
    const w = float(0.022).add(mx_noise_float(vec3(y.mul(5), t.mul(0.3), 9.3)).mul(0.016)).mul(enden).max(0.002);
    const kern = exp(d.div(w).negate()), hof = exp(d.div(0.18).negate()).mul(enden).mul(0.55);
    const k = this.rissKraft;
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: T.AdditiveBlending });
    m.colorNode = mix(color('#7a0c14'), color('#ff6a4a'), kern.mul(kern)).mul(kern.mul(2.6).add(hof)).mul(k);
    m.opacityNode = clamp(kern.add(hof), 0, 1);
    return new T.Mesh(new T.PlaneGeometry(3.0, 5.2), m);
  }

  // Schleier über dem Bild: Rand beim Näherkommen, voller Blitz beim Übertritt
  schleierBauen() {
    const div = (bg) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '3', opacity: '0', background: bg }); document.body.appendChild(d); return d; };
    this.rand = div('radial-gradient(ellipse at 50% 50%, rgba(60,4,8,0) 30%, rgba(70,6,12,.75) 72%, rgba(10,1,2,.97) 100%)');
    this.blitz = div('radial-gradient(circle at 50% 50%, #e0453c 0%, #8e1520 22%, #2a0407 58%, #050102 100%)');
  }

  // ---------- Übertritt ----------
  // Nach den Physikschritten, vor dem Zeichnen: gibt die Verschiebung zurück (start.js versetzt Held und Kamera) oder null
  pruefen(fuss) {
    this._drin = fuss.distanceToSquared(this.mitte) < 60 * 60;
    if (this.sperre > 0) return null;
    if (this._drin) {
      const x = fuss.x - this.mitte.x, z = fuss.z - this.mitte.z, y = fuss.y - this.mitte.y;
      if (x > TOR.x + TOR.rein && Math.abs(z) < TOR.halb && y < 1.5) {
        // Zurück in die enge, niedrige Kammer: quer und in der Höhe auf die Kammer klemmen (das Tor ist breiter und man kann
        // im Sprung hindurch); sonst stünde die Kapsel in Wand oder Decke und fiele durch den Boden
        const lx = RISS.x + Math.min(0.6, x - TOR.x), lz = -8.05 + Math.max(-0.3, Math.min(0.3, z * 0.25));
        const ziel = this.krypta.gruppe.localToWorld(V(lx, RISS.boden, lz));
        return this.uebertritt(ziel.sub(fuss), false);
      }
      return null;
    }
    const q = this._q.copy(fuss).applyMatrix4(this.krypta._inv);
    if (q.x < RISS.x && q.z > RISS.z0 && q.z < RISS.z1 && q.y < RISS.y) return this.uebertritt(this.versatz.clone(), true);
    return null;
  }
  uebertritt(d, hin) {
    this.sperre = 1.0; this.blitzT = 0; this.hin = hin;
    this.blitz.style.opacity = '1';
    if (hin) { this.zuendT = 0; for (const f of this.feuer) { f.an = false; f.K.gruppe.scale.setScalar(0.001); } }
    this.ankunft = { p: null, d };
    return d;
  }
  // start.js nach dem Versetzen: Wucht am Ankunftsort
  angekommen(fuss, { kam = null } = {}) {
    const E = this.effekte, hin = this.hin;
    kam?.stoss({ sicht: hin ? 11 : 7, delle: 0.12 });
    E?.wucht({ wackeln: hin ? 12 : 7 });
    if (hin) {
      const tor = V(this.mitte.x + TOR.x + 0.4, this.mitte.y + 1.6, this.mitte.z);
      E?.funken(tor, '#ff5a3a', 46, 9, 0.9); E?.funken(tor, '#9e1c26', 30, 5, 1.3);
      E?.blitz(tor, '#ff4a3a', 4.5, 0.35);
      E?.ring(V(fuss.x, fuss.y + 0.05, fuss.z), '#9e1c26', 5.5, 0.6);
      this.druck?.landung(fuss, 0.8);
      toene.spiele('blut_explosion', { p: fuss, pegel: 0.7 });
    } else toene.spiele('luft_dash', { pegel: 0.8 });
  }

  // ---------- je Bild (nach krypta.bild) ----------
  bild(dt, fuss) {
    this.zeit += dt; this.sperre = Math.max(0, this.sperre - dt); this.blitzT += dt; this.zuendT += dt;
    this.rissZeit.value = this.zeit;
    // Nähe zu einem Riss: Rand-Schleier, Riss glüht auf, die Erde zittert
    let naeh = 0;
    if (this._drin) {
      const x = fuss.x - this.mitte.x, z = fuss.z - this.mitte.z;
      if (Math.abs(z) < 2.6 && x > TOR.x - 3) naeh = glatt((x - (TOR.x - 3)) / (3 + TOR.rein));
    } else if (this.krypta.drin) {
      const q = this._q.copy(fuss).applyMatrix4(this.krypta._inv);
      if (q.z > -9.1 && q.z < -7.0 && q.y < RISS.y) naeh = glatt((RISS.nah - q.x) / (RISS.nah - RISS.x));
    }
    this.naeh += (naeh - this.naeh) * (1 - Math.exp(-dt / 0.12));
    const pulsN = 0.85 + 0.15 * Math.sin(this.zeit * 1.7);
    this.krypta.riss.intensity *= 1 + 3.5 * (this._drin ? 0 : this.naeh);
    this.rissKraft.value = pulsN * (1 + 1.6 * (this._drin ? this.naeh : 0));
    this.torLicht.intensity = 6 * pulsN * (1 + 2 * (this._drin ? this.naeh : 0));
    if (this.naeh > 0.05) this.effekte?.wucht({ wackeln: 2.2 * this.naeh * this.naeh });
    // Schleier: Blitz 0,06 s voll, dann 0,85 s auf; Rand nach Nähe, nach dem Übertritt ausklingend
    const b = this.blitzT < 0.06 ? 1 : Math.max(0, 1 - glatt((this.blitzT - 0.06) / 0.85));
    this.blitz.style.opacity = b > 0.002 ? b.toFixed(3) : '0';
    const r = Math.max(0.8 * Math.pow(this.naeh, 1.4), b * 0.9);
    this.rand.style.opacity = r > 0.002 ? r.toFixed(3) : '0';
    // Feuerschalen: zünden der Reihe nach, flackern dann; nur in der Arena sichtbar
    if (this.stellen.schein) this.stellen.schein.visible = this._drin;
    for (const f of this.feuer) {
      f.K.gruppe.visible = this._drin;
      if (!this._drin) { f.m.an = 0; continue; }
      f.K.U.zeit.value += dt;
      const u = this.zuendT - f.warte;
      if (u > 0 && !f.an) { f.an = true; this.effekte?.funken(f.p, '#ffb15a', 22, 5, 0.8); this.effekte?.blitz(f.p, '#ffcf8a', 2.2, 0.25); }
      const s = u <= 0 ? 0.001 : glatt(u / 0.3) * (1 + 0.5 * Math.exp(-u * 5) * Math.sin(u * 20));
      f.K.gruppe.scale.setScalar(Math.max(0.001, s)); f.m.an = s < 0.01 ? 0 : s;
    }
    if (this._drin) this.stellen.schritt(dt, fuss);
  }

  // Prüfhilfe / ?arena: Lage am Tor (Blick zur Mitte)
  torPunkt() { return V(this.mitte.x + TOR.x - 1.5, this.mitte.y + 0.02, this.mitte.z); }
  zustand() { return { drin: this.drin, naeh: +this.naeh.toFixed(2), sperre: +this.sperre.toFixed(2), blitz: this.blitz.style.opacity }; }
}
