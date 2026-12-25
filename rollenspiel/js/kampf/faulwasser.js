// Faules Wasser, das liegen bleibt oder fliegt: die Lachen (Wasserträger, Krugwerfer, Siecher) und die geworfenen Tonkrüge.
//   Lachen – zeichnet eine Liste { x, z, r, t, dauer }; die Scheiben schmiegen sich dem Boden an, wachsen auf und trocknen weg.
//   Kruege – Krüge im Flug, Scherben, die Lachen danach und der Schaden. Eine je Insel (gegner.kruege), alle Werfer teilen sie sich:
//            wer in zwei Lachen zugleich steht, zahlt nur einmal. Schaden macht nur der Gastgeber (echt), Gäste sehen denselben Flug.
import * as T from 'drei';
import { R, OHNE_GEGNER } from '../physik.js?v=n0.127';
import * as toene from './toene_datei.js?v=n0.127';
import { Wasser, wasserSorte } from './wasser.js?v=n0.127';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), HOCH = V(0, 1, 0), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), r2 = x => Math.round(x * 100) / 100;
export const GISCHT = '#9aa04a', DUNST = '#8f8a58';
export const BRUEHE = { tief: '#0d0e04', mitte: '#3f3f16', gischt: '#a39c70', himmelTag: '#5f6054', licht: '#efeccb', kalt: '#a39a4a' };   // Farben für wasser.js

export class Lachen {
  constructor(szene, boden, fx, { zahl = 10, spiegel = 0.5 } = {}) { Object.assign(this, { szene, boden, fx, zahl, spiegel, bilder: null }); }
  verstecken() { for (const b of this.bilder || []) { b.m.visible = false; b.k = ''; } }
  bauen() {
    const B = globalThis.HANDY ? 256 : 512, c = document.createElement('canvas'); c.width = c.height = B; const x = c.getContext('2d'), m = B / 2; let sd = 7; const z = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const rand = (k, f) => { x.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * 6.2832, r = m * k * (0.86 + 0.06 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 5 + 2.2) + 0.03 * Math.sin(a * 9 + 0.6) + 0.018 * Math.sin(a * 17)); i ? x.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r) : x.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } x.fillStyle = f; x.fill(); };
    x.filter = `blur(${B / 90}px)`; rand(1.0, 'rgba(30,30,14,.55)'); x.filter = 'none'; rand(0.955, 'rgba(38,42,16,.94)'); rand(0.90, '#20260d'); x.save(); rand(0.88, '#1b210b'); x.clip();
    // trübe Schlieren, dünner Algenbelag, Schaum am Rand und in Nestern
    x.filter = `blur(${B / 42}px)`; for (let i = 0; i < 40; i++) { const a = z() * 6.28, r = m * 0.8 * z() ** 0.5, w = (0.03 + 0.08 * z()) * B; x.fillStyle = z() < 0.5 ? `rgba(84,82,34,${0.25 + 0.3 * z()})` : `rgba(12,14,5,${0.3 + 0.3 * z()})`; x.beginPath(); x.ellipse(m + Math.cos(a) * r, m + Math.sin(a) * r, w, w * (0.25 + 0.4 * z()), a + 1.3 + z(), 0, 7); x.fill(); }
    x.filter = `blur(${B / 300}px)`; for (let i = 0; i < 900; i++) { const g = i % 9, a = g * 0.7 + (z() - 0.5) * 1.1, r = m * (0.18 + 0.075 * g + (z() - 0.5) * 0.16), w = (0.002 + 0.006 * z()) * B; x.fillStyle = `rgba(${104 + 40 * z() | 0},${110 + 30 * z() | 0},${46 + 20 * z() | 0},${0.25 + 0.4 * z()})`; x.beginPath(); x.ellipse(m + Math.cos(a) * r, m + Math.sin(a) * r, w * 1.6, w, z() * 3, 0, 7); x.fill(); }
    x.filter = 'none'; for (let i = 0; i < 1100; i++) { const nest = i > 620, g = i % 7, a = nest ? g * 0.95 + 0.4 + (z() + z() - 1) * 0.34 : z() * 6.28, r = nest ? m * (0.24 + 0.08 * g + (z() + z() - 1) * 0.10) : m * (0.845 + 0.035 * Math.sin(a * 5 + 2.2) + 0.05 * Math.sin(a * 3 + 1) - 0.07 * z() ** 2), w = (0.0016 + 0.0052 * z() ** 3) * B; x.fillStyle = `rgba(196,190,140,${0.18 + 0.35 * z()})`; x.beginPath(); x.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, w, 0, 7); x.fill(); x.fillStyle = 'rgba(40,40,16,.4)'; x.beginPath(); x.arc(m + Math.cos(a) * r + w * 0.25, m + Math.sin(a) * r + w * 0.25, w * 0.6, 0, 7); x.fill(); } x.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const n = this.netz = [6, 26]; this.bilder = Array.from({ length: this.zahl }, (_, k) => {
      const g = new T.BufferGeometry(), P = new Float32Array((n[0] * n[1] + 1) * 3), U = new Float32Array((n[0] * n[1] + 1) * 2), N = new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), I = []; U[0] = U[1] = 0.5; const w0 = k * 2.4; for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) { const a = j / n[1] * 6.2832, r = (i + 1) / n[0], q = 1 + i * n[1] + j; U[q * 2] = 0.5 + Math.cos(a + w0) * r * 0.5; U[q * 2 + 1] = 0.5 + Math.sin(a + w0) * r * 0.5; const j2 = 1 + i * n[1] + (j + 1) % n[1]; if (!i) I.push(0, j2, q); else { const u = q - n[1], v = j2 - n[1]; I.push(u, v, q, v, j2, q); } }
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); const o = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.58, envMapIntensity: this.spiegel, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide })); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 2; o.visible = false; this.szene.add(o); return { m: o, k: '' };
    });
  }
  zeichnen(da, dt) {
    if (!this.bilder) { if (!da.length) return; this.bauen(); } const M = this.bilder, [nr, na] = this.netz, belegt = new Set();
    for (const q of da) {
      const k = [r2(q.x), r2(q.z)].join(); let b = M.find(e => e.k === k); if (!b) { b = M.find(e => !e.k); if (!b) continue; b.k = k; b.neu = true; } belegt.add(b);
      const auf = 1 - (1 - klemm(q.t / 0.55, 0, 1)) ** 3, ab = klemm((q.dauer - q.t) / 1.4, 0, 1), r = q.r * (0.25 + 0.75 * auf) * (0.75 + 0.25 * ab); b.m.visible = true; b.m.material.opacity = Math.min(1, auf * 1.6) * ab;
      if (b.neu || q.t < 0.7 || ab < 1) { b.neu = false; const p = b.m.geometry.attributes.position; p.setXYZ(0, q.x, this.boden(q.x, q.z, q) + 0.03, q.z); for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = j / na * 6.2832, x = q.x + Math.cos(a) * r * (i + 1) / nr, z = q.z + Math.sin(a) * r * (i + 1) / nr; p.setXYZ(1 + i * na + j, x, this.boden(x, z, q) + 0.03, z); } p.needsUpdate = true; }
      if (dt > 0 && ab >= 1 && Math.random() < dt * 1.6 * q.r) { const a = Math.random() * 6.28, f = q.r * 0.75 * Math.random() ** 0.5, o = V(q.x + Math.cos(a) * f, 0, q.z + Math.sin(a) * f); o.y = this.boden(o.x, o.z, q) + 0.06; if (Math.random() < 0.6) this.fx.splitter?.(o, { n: 3, farbe: GISCHT, tempo: 1.3, dauer: 0.4, groesse: 0.035, stoff: 'wasser', richtung: HOCH }); else this.fx.rauch?.(o, { n: 1, farbe: DUNST, groesse: 0.55, dauer: 1.8, tempo: 0.25 }); }
    }
    for (const b of M) if (!belegt.has(b) && b.k) { b.k = ''; b.m.visible = false; }
  }
}

// Wurf und Lache: Wirkradius (m), Schaden der Lache als Anteil am Schaden des Wurfs je takt s, Fallhöhe über der Wurflinie
export const WURF = { r: 1.4, lache: { r: 1.25, dauer: 5.5, takt: 0.5, anteil: 0.2 }, gross: 1.3, hoehen: [2.3, 1.5, 0.8, 0.35] };
const HOECHSTENS = 8, STUECKE = 7;
// Eine Fassung je Insel, egal welche Art sie zuerst braucht
export const kruegeLaden = (G, loader) => G._kruege ??= loader.loadAsync(new URL('../../../modelle/figuren56/krug.glb', import.meta.url).href).then(g => { G.kruege = new Kruege(G, g.scene); });
const KEINE_FIGUR = c => c.shapeType() !== R.ShapeType.Capsule;   // Helden, Gegner und Leute sind Kapseln: Flugbahn und Boden zählen nur die Welt

export class Kruege {
  constructor(G, vorlage) {
    Object.assign(this, { G, flug: [], teile: [], lachen: [], hand: [], marken: [], takt: 0 });
    // je Teil ein Netz mit mehreren Plätzen, leer sichtbar: so baut das Vorwärmen der Karte seinen Shader mit
    const netz = (name, zahl) => {
      let m = null; vorlage.getObjectByName(name)?.traverse(o => { if (o.isMesh) m ||= o; });
      if (!m) return null;
      const n = new T.InstancedMesh(m.geometry, m.material, zahl); n.count = 0; n.frustumCulled = false; n.castShadow = true; n.receiveShadow = true; n.instanceMatrix.setUsage(T.DynamicDrawUsage); G.szene.add(n); return n;
    };
    this.krug = netz('krug', HOECHSTENS); this.scherben = Array.from({ length: STUECKE }, (_, i) => netz('scherbe_' + i, 6));
    this.orte = this.scherben.map((_, i) => vorlage.getObjectByName('scherbe_' + i)?.position.clone().multiplyScalar(WURF.gross) || V());
    this.bild = new Lachen(G.szene, (x, z, q) => this.hoehe(x, z, q), G.effekte, { spiegel: 0.22 });
    this.zeichen = Array.from({ length: HOECHSTENS }, () => G.effekte.zeichen?.neu({ art: 'warn', farbe: '#c0202c', r: WURF.r }));
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._e = new T.Euler(); this._s = V();
  }
  // ---------- Welt ----------
  strahl(a, r, max) { const h = this.G.welt.castRay(new R.Ray(a, r), max, true, undefined, OHNE_GEGNER, undefined, undefined, KEINE_FIGUR); return h ? h.timeOfImpact ?? h.toi : null; }
  boden(x, y, z, ab = 0.8, tief = 3) { const t = this.strahl({ x, y: y + ab, z }, { x: 0, y: -1, z: 0 }, ab + tief); return t == null ? null : y + ab - t; }
  // Boden unter einer Lache: einmal je 8 cm abgetastet, über einer Kante bleibt sie auf der Höhe der Mitte
  hoehe(x, z, q) { const H = q.h ??= new Map(), k = Math.round(x * 12) + ',' + Math.round(z * 12); let y = H.get(k); if (y == null) { y = this.boden(x, q.y, z, 0.5, 0.5) ?? q.y; H.set(k, y); } return y; }
  bahn(a, b, h, u, p = V()) { p.lerpVectors(a, b, u); p.y += 4 * h * u * (1 - u); return p; }
  // Höchster Bogen, der unter der Decke und über die Mauern passt (null: kein Weg)
  bogen(a, b) {
    const p = V(), v = V(), r = V();
    for (const h of WURF.hoehen) {
      let frei = true; p.copy(a);
      for (let i = 1; i <= 9 && frei; i++) { this.bahn(a, b, h, i / 9.4, v); r.subVectors(v, p); const l = r.length(); if (l > 0.01 && this.strahl(p, r.divideScalar(l), l + 0.12) != null) frei = false; p.copy(v); }
      if (frei) return h;
    }
    return null;
  }

  // ---------- Wurf und Einschlag ----------
  // o: { a (Hand), b (Ziel am Boden), h, dauer, t (schon geflogen), schaden, von, echt }
  werfen(o) { if (this.flug.length < HOECHSTENS) this.flug.push({ t: 0, dreh: 5 + Math.random() * 3, achse: Math.random() * 6.28, ...o }); }
  // Krug zerbricht bei p, das Wasser liegt danach bei b. nach: so lange tut die Lache noch nichts
  zerbrechen(p, b, { schaden = 0, von = null, echt = false, r = WURF.lache.r, nach = 0.35, wucht = null } = {}) {
    const fx = this.G.effekte, unten = b.y - p.y < -0.6;
    toene.spiele('krug_bricht', { p }); toene.spiele('krug_spritzt', { p: b, nach: unten ? 0.28 : 0.03 });
    fx.splitter?.(p, { n: 30, farbe: GISCHT, tempo: 4.4, richtung: unten ? null : HOCH, dauer: 0.75, groesse: 0.075, stoff: 'wasser' });
    fx.splitter?.(p, { n: 12, farbe: '#8a5a3e', tempo: 3.2, richtung: HOCH, dauer: 0.7, groesse: 0.03 });
    fx.rauch?.(b.clone().setY(b.y + 0.2), { n: 6, farbe: DUNST, groesse: 0.8, dauer: 1.3, tempo: 1.1 });
    fx.ring?.(b.clone().setY(b.y + 0.04), GISCHT, WURF.r, 0.4);
    if (this.teile.length < 6 * STUECKE) {
      const satz = (this._satz = ((this._satz ?? -1) + 1) % 6);
      for (let i = 0; i < STUECKE; i++) {
        const o = this.orte[i], w = Math.random() * 6.28, k = 1.1 + Math.random() * 1.7; this.teile = this.teile.filter(q => q.satz !== satz || q.i !== i);
        this.teile.push({ i, satz, p: p.clone().add(o), v: V(Math.sin(w) * k + o.x * 9, unten ? 0.8 : 1.6 + Math.random() * 1.8, Math.cos(w) * k + o.z * 9), e: V(Math.random() * 6, Math.random() * 6, 0), w: V((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, 0), t: 0, y: b.y, liegt: false });
      }
    }
    this.lachen.push({ x: b.x, y: b.y, z: b.z, r, t: 0, dauer: WURF.lache.dauer, schaden: schaden * WURF.lache.anteil, ab: nach, echt }); if (this.lachen.length > 10) this.lachen.shift();
    if (!echt || wucht == null) return;
    for (const h of this.G._helden || []) {
      const x = h.fuss.x - b.x, z = h.fuss.z - b.z, l = Math.hypot(x, z);
      if (h.tot || l > WURF.r + 0.2 || Math.abs(h.fuss.y - b.y) > 1.2) continue;
      this.G.beiTreffer?.({ schaden: Math.round(schaden * (0.9 + Math.random() * 0.2)), richtung: l > 0.05 ? V(x / l, 0, z / l) : V(0, 0, 0.01), wucht, schwer: false, von, ziel: h.id ?? null });
    }
  }
  // Wer steht drin? Zwei Lachen übereinander schaden wie eine
  brennen() {
    for (const h of this.G._helden || []) {
      if (h.tot) continue; let n = 0;
      for (const q of this.lachen) if (q.echt && q.t > q.ab && q.dauer - q.t > 0.5 && Math.abs(h.fuss.y - q.y) < 0.45 && Math.hypot(h.fuss.x - q.x, h.fuss.z - q.z) < q.r * 0.88) n = Math.max(n, q.schaden);
      if (n > 0) this.G.beiTreffer?.({ schaden: Math.max(1, Math.round(n)), richtung: V(0, 0, 0.01), wucht: 0, schwer: false, von: null, ziel: h.id ?? null });
    }
  }

  // ---------- je Bild (alle im Raum), nach den Figuren ----------
  // hand: [{ p, q }] Krüge in den Händen, marken: [[x, y, z, u]] Ziele der Ausholenden; beide füllen die Werfer jedes Bild neu
  schritt(dt) {
    const m = this._m, q = this._q, e = this._e, s = this._s.setScalar(WURF.gross); let n = 0;
    const setz = (p, dreh) => { if (this.krug && n < HOECHSTENS) this.krug.setMatrixAt(n++, m.compose(p, dreh, s)); };
    for (const h of this.hand) setz(h.p, h.q);
    const da = []; for (const f of this.flug) {
      f.t += dt; const u = f.t / f.dauer;
      if (u >= 1) { this.zerbrechen(f.b.clone().setY(f.b.y + 0.12), f.b, f); continue; }
      da.push(f); this.marken.push([f.b.x, f.b.y, f.b.z, 0.55 + 0.45 * u]); setz(this.bahn(f.a, f.b, f.h, u), q.setFromEuler(e.set(Math.cos(f.achse) * f.dreh * f.t, f.achse, Math.sin(f.achse) * f.dreh * f.t)));
      if (dt > 0 && Math.random() < dt * 22) this.G.effekte.splitter?.(this.bahn(f.a, f.b, f.h, u), { n: 1, farbe: GISCHT, tempo: 0.5, dauer: 0.5, groesse: 0.04, stoff: 'wasser' });
    }
    this.flug = da;
    if (this.krug) { this.krug.count = n; this.krug.instanceMatrix.needsUpdate = n > 0; }
    this.scherbenBild(dt); this.G.guss?.schritt(dt);
    this.zeichen.forEach((z, i) => { if (!z) return; const k = this.marken[i]; if (k) { z.an = true; z.kraft = 1; z.p.set(k[0], k[1], k[2]); z.u = k[3]; } else if (z.an && (z.kraft -= dt * 6) <= 0) z.an = false; });
    this.hand.length = 0; this.marken.length = 0;
    for (const l of this.lachen) l.t += dt; this.lachen = this.lachen.filter(l => l.t < l.dauer); this.bild.zeichnen(this.lachen, dt);
    if (this.lachen.length && (this.takt -= dt) <= 0) { this.takt = WURF.lache.takt; this.brennen(); }
  }
  scherbenBild(dt) {
    if (!this.teile.length && !this._leer) return; this._leer = this.teile.length > 0; const zahl = Array(STUECKE).fill(0), m = this._m, q = this._q, e = this._e;
    this.teile = this.teile.filter(t => (t.t += dt) < 6);
    for (const t of this.teile) {
      if (!t.liegt) {
        t.v.y -= 11 * dt; t.p.addScaledVector(t.v, dt); t.e.addScaledVector(t.w, dt);
        if (t.p.y < t.y + 0.035 && t.v.y < 0) { t.p.y = t.y + 0.035; t.v.y *= -0.28; t.v.x *= 0.5; t.v.z *= 0.5; t.w.multiplyScalar(0.45); if (t.v.y < 0.35) { t.liegt = true; t.e.x = Math.round(t.e.x / Math.PI) * Math.PI + 1.35; } }
      }
      const n = this.scherben[t.i]; if (!n) continue;
      n.setMatrixAt(zahl[t.i]++, m.compose(t.p, q.setFromEuler(e.set(t.e.x, t.e.y, t.e.z)), this._s.setScalar(WURF.gross * klemm((6 - t.t) / 0.8, 0.001, 1))));
    }
    this.scherben.forEach((n, i) => { if (n) { n.count = zahl[i]; n.instanceMatrix.needsUpdate = true; } });
  }
  vorwaermen(p) { this.bild.zeichnen([{ x: p.x, y: p.y, z: p.z, r: 0.5, t: 1, dauer: 9 }], 0); }
  vorwaermenEnde() { this.bild.verstecken(); }
}

// Faules Wasser in Bewegung (Wasser des Spiels in eigener Farbe): Strahlen, Kronen und Gischt. Einer je Insel (gegner.guss)
const zw = (a, b) => a + Math.random() * (b - a);
export class Guss {
  constructor(G, strahlen = 2) {
    this.G = G; const B = this.wa = new Wasser(G.szene, { eigen: wasserSorte(BRUEHE, 0.45), straenge: strahlen, wellen: 0, strudel: 0, kugeln: 0, naesse: 1, kronen: 14, schlaege: globalThis.HANDY ? 36 : 64 }), tief = V(0, -40, 0);
    // einmal tief unter der Welt zeigen, damit die Shader beim Laden gebaut werden
    B.straenge[0].frei = false; B.straenge[0].form([tief, V(0, -39, 0), V(0, -38, 0)], 0.1); B.kronen.setzen({ p: tief, dauer: 0.01 }); B.schlaege.setzen({ p: tief, dauer: 0.01 }); B.kronen.schritt(0, 0); B.schlaege.schritt(0, 0); this.warm = B.straenge[0];
  }
  nimm() { const s = this.wa.straenge.find(k => k.frei); if (!s) return null; s.frei = false; s.mesh.visible = false; Object.assign(s.U.fluss, { value: 7 }); s.U.kante.value = 0.35; s.U.kopf.value = 0.8; s.U.schaum.value = 1; s.U.saat.value = Math.random() * 7; s.U.alpha.value = 1; s.U.von.value = 0; s.U.bis.value = 1; return s; }
  gib(s) { this.wa.gib(s); }
  // krone: Höhe der Krone am Boden (m); n Ballen Gischt der Größe gross, tropfen: Spritzer
  spritzen(p, { krone = 0, n = 8, gross = 1, tempo = 3, richtung = null, tropfen = 16, streu = 0.2, boden = null } = {}) {
    const B = this.wa, wenig = globalThis.HANDY ? 0.6 : 1;
    if (krone) B.kronen.setzen({ p: V(p.x, boden ?? p.y, p.z), groesse: krone, breit: 1.5, dauer: 0.7 + 0.12 * krone, deck: 1 });
    for (let i = 0; i < n * wenig; i++) { const v = V(zw(-1, 1), zw(0.1, 1.2), zw(-1, 1)).normalize().multiplyScalar(tempo * zw(0.5, 1.2)); if (richtung) v.addScaledVector(richtung, tempo * 0.9); B.schlaege.setzen({ p: p.clone().add(V(zw(-streu, streu), zw(-streu, streu), zw(-streu, streu))), v, groesse: gross * zw(0.7, 1.25), dauer: zw(0.35, 0.65), fall: 7, ab: 0.05, deck: 0.95, dreh: 6, frei: true }); }
    if (tropfen) this.G.effekte.splitter?.(p, { n: tropfen * wenig | 0, farbe: GISCHT, tempo: tempo * 1.6, dauer: 0.85, groesse: 0.10, stoff: 'wasser', richtung });
  }
  schritt(dt) { if (this.warm && dt > 0) { this.gib(this.warm); this.warm = null; } this.wa.kronen.schritt(dt, dt); this.wa.schlaege.schritt(dt, dt); }
}
