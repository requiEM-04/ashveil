// Pesthauch (Gift und Gas): Bild und Ton als Mixin GIFT in Zauberbild (Effekte-Paket „Pesthauch“, Element-Ansicht 08.12.).
// Formcode: schweres Gas liegt flach am Boden, quillt nach und treibt langsam mit dem Wind; aus der Schicht steigen dünne
// giftige Fäden. Treffer spritzen Tropfen statt Funken, Vergiftete dampfen, tropfen und würgen ab der Schwächung.
// Mechanik (Stapel, Tick-Schaden in Welt-Zeit, Schwächung, wer in einer Wolke steht) bleibt in waffen.js; hier nur Bild und Ton.
// Farben nur aus dem Element-Blatt (E.gas, E.funken, E.fleck, E.stapel, E.licht …), Zahlen aus E.zauber / E.zustand.
// Einbau (zauberbild.js): import { GIFT } …; Object.assign(Zauberbild.prototype, …, GIFT);
//   Konstruktor: this._giftPools(szene);  bild(): this._giftSchritt(welt, kam);  bereit(): this._giftLeeren();
//   handFeuer, geschoss, einschlag, treffer, brennen und ulti verzweigen bei E.art === 'gift' hierher (_gift…).
// Öffentlich (gespiegelt, spiegel.js ZAUBERBILD): giftWolke, seuche, faulnebel, vergiftet, platzen. Sie rufen keine andere
// öffentliche Methode auf, nur Werkzeuge (funkenRegen, explosion, blitzLicht, ton …) und _Helfer.
// Welt-Zeit: Gas, Wolken, Tropfen, Dunst an Vergifteten, Seuche (steht im Einfrieren, dann wird auch nichts Neues gesetzt).
// Held-Zeit: Sog in die Hand bei der Pestwolke (ballenH, funkenH).
import * as T from 'drei';
import { Ballen, zuf, zw } from './teilchen.js?v=n0.129';
import { UMGEBUNG } from './feuer.js?v=n0.129';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const mal = (f, k) => [f[0] * k, f[1] * k, f[2] * k];
const koerper = m => v3(m.x + zw(-0.22, 0.22), m.y + zw(-0.7, 0.45), m.z + zw(-0.22, 0.22));
const punkt = q => (q && q.folgen ? q.folgen() : q)?.clone?.() ?? v3();

// Seuche (Q): Klumpen fliegt mit tempo m/s zum ersten Ziel, start s danach springt der erste Schwaden, je ab s der nächste,
// ein Schwaden braucht flug s. seucheZeiten(punkte) = Ankunft an Ziel i (s nach dem Aufruf), damit waffen.js die Stapel
// genau dann setzt (spaeter in Welt-Zeit), wenn das Bild ankommt. punkte[0] = Hand, punkte[1…] = Ziele (Brust).
// Giftlache: dunkel und nass, die Adern glimmen nur schwach und kurz (sonst wirkt sie wie grüne Lava)
const HAUPT = v3(0, 0.25, 0);
const LACHE = { glut: 0.2, dauer: 1.5 };
export const SEUCHE = { tempo: 28, start: 0.2, ab: 0.35, flug: 0.3 };
export function seucheZeiten(punkte) {
  if (punkte.length < 2) return [];
  const t0 = Math.max(0.05, punkte[0].distanceTo(punkte[1]) / SEUCHE.tempo), z = [t0];
  for (let i = 2; i < punkte.length; i++) z.push(t0 + SEUCHE.start + (i - 2) * SEUCHE.ab + SEUCHE.flug);
  return z;
}

export const GIFT = {
  // ---------- Pools ----------
  _giftPools(szene) {
    const tief = v3(0, -480, 0);
    // Gas in Welt-Zeit (eigener Pool, damit Wolken nicht den Rauch der Treffer verdrängen)
    this.gasW = new Ballen(szene, Math.round(320 * (0.5 + 0.5 * this.Q.anzahl)));
    this.gasW.setzen({ p: tief, leben: 0.01 });
    // Stapel-Striche über dem Kopf (Review 3.3): stapelMax schmale Balken je Vergiftetem, voll/leer aus E.stapel
    const n = 6 * 12, mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, fog: false, toneMapped: false });
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(0.03, 0.13), mat, n);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    mesh.frustumCulled = false; mesh.renderOrder = 60;
    mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(0, -480, 0)); mesh.count = 1;   // einmal sichtbar zum Vorab-Bauen
    szene.add(mesh);
    this.stapelM = { mesh, n, m4: new T.Matrix4(), s: v3(1, 1, 1), c: new T.Color(), r: v3(), p: v3() };
    this._wm = v3(); this.giftAnz = new Set();   // laufende vergiftet()-Anzeigen
  },
  _giftLeeren() { this.gasW.leeren(); this.giftAnz.clear(); this.stapelM.mesh.count = 0; },
  // je Bild: Gas (Welt-Zeit) und Stapel-Striche
  _giftSchritt(welt, kam) {
    this.gasW.schritt(welt, kam);
    const S = this.stapelM, E = this.element;
    let i = 0;
    if (kam && this.giftAnz.size) {
      const max = E.zustand?.stapelMax ?? 5, voll = E.stapel?.voll ?? E.funken, leer = E.stapel?.leer ?? E.rauchT;
      S.r.set(1, 0, 0).applyQuaternion(kam.quaternion);
      for (const h of this.giftAnz) {
        if (i + max > S.n) break;
        const k = h.k ?? h.n; if (!(k > 0)) continue;
        const c = h.folgen(), d = Math.max(1, c.distanceTo(kam.position) / 7);   // weiter weg größer, damit lesbar
        S.s.setScalar(d);
        for (let j = 0; j < max; j++) {
          S.p.copy(c).addScaledVector(S.r, (j - (max - 1) / 2) * 0.055 * d); S.p.y += 0.78;
          S.m4.compose(S.p, kam.quaternion, S.s); S.mesh.setMatrixAt(i, S.m4);
          S.c.setRGB(...(k > j + 0.5 ? voll : leer)); S.mesh.setColorAt(i, S.c); i++;
        }
      }
    }
    S.mesh.count = i; S.mesh.instanceMatrix.needsUpdate = true; S.mesh.instanceColor.needsUpdate = true;
  },

  // ---------- Helfer (nicht gespiegelt) ----------
  // Ein Gasballen: schwer, flach, quillt langsam auf (b: anderer Pool, z. B. ballenH in Held-Zeit)
  _gas(p, o = {}) {
    // Tag: Gasfarbe Richtung G.tag (das dunkle Nacht-Gas wirkt vor hellem Himmel wie schwarzer Rauch)
    const G = this.element.gas, k = o.hell ?? zw(0.8, 1.25), u = G.tag ? klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1) : 0;
    const f = u > 0 ? G.farbe.map((x, i) => x + (G.tag[i] - x) * u) : G.farbe;
    (o.b ?? this.gasW).setzen({ p, v: o.v ?? v3(zw(-0.3, 0.3), zw(0, 0.15), zw(-0.3, 0.3)), leben: o.leben ?? zw(2.5, 4), groesse: o.groesse ?? [zw(0.5, 0.8), zw(1.4, 2.2)],
      deck: o.deck ?? G.deck, farbe: mal(f, k), glut: o.glut ?? G.glut, glutAb: o.glutAb ?? 0.35, auftrieb: o.auftrieb ?? -0.03, luft: o.luft ?? 0.9,
      ein: o.ein ?? 0.5, ziel: o.ziel ?? null, sog: o.sog ?? 0, drall: o.drall ?? 0, warte: o.warte ?? 0, boden: o.boden, gas: 1 });
  },
  // Tropfen: fallen, kein Glühen nach oben
  _tropfen(p, v, o = {}) {
    (o.h ? this.funkenH : this.funken).setzen({ p, v, leben: o.leben ?? zw(0.4, 0.7), farbe: mal(this.element.funken, o.hell ?? 0.6), breite: o.breite ?? 0.01, schwer: o.schwer ?? 1.3, luft: o.luft ?? 0.8, boden: o.boden });
  },
  // in Welt-Zeit nach t s (steht im Einfrieren)
  _weltBei(t, fn) { this.lauf(e => { if (e.t >= t) { fn(); return false; } }, true); },
  // Gasstoß: Ring aus Gas rollt flach vom Bodenpunkt m weg
  _gasStoss(m, n, v, o = {}) {
    for (let i = 0; i < n; i++) {
      const w = (i / n) * 6.28 + zw(-0.15, 0.15), d = v3(Math.cos(w), 0, Math.sin(w));
      this._gas(v3(m.x, m.y + 0.2, m.z).addScaledVector(d, o.r0 ?? 0.4), { b: o.b, v: d.multiplyScalar(v * zw(0.75, 1.2)).add(v3(0, zw(0.05, 0.4), 0)), luft: o.luft ?? 1.8, leben: zw(o.l0 ?? 2, o.l1 ?? 3.4), groesse: [zw(0.3, 0.5), zw(1.0, 1.7) * (o.g ?? 1)], ein: 0.1, boden: m.y });
    }
  },
  // Gaswolke am Bodenpunkt m: Ausbruch rollt flach nach außen, dann steht sie, quillt nach und treibt mit wind m/s in
  // Richtung richtung (0 = +Z). Ohne Kontur am Boden (Rückmeldung 10.12.: kein grüner Kreis). Gibt W { m, r, u, weg } zurück:
  // W.m ist die Mitte (treibt in Welt-Zeit), W.u läuft 0 → 1, W.weg = true beendet sie früher.
  _wolke(m, { r = 3, dauer = 5, wind = 0, richtung = 0, n0 = null, dicht = 1, g = 1, kontur = false } = {}) {
    const E = this.element, M = m.clone(); M.y = this._bodenY(M.x, M.z, M.y);
    const W = { m: M, r, dauer, u: 0, weg: false }, wv = v3(Math.sin(richtung) * wind, 0, Math.cos(richtung) * wind);
    if (kontur) this._warn('kreis', { m: M.clone(), r, vor: 0.12, wirkt: Math.max(0.5, dauer - 0.8), ab: 0.8, folge: () => W.m });
    const n = Math.round((n0 ?? 8 + r * 6) * (0.6 + 0.4 * this.Q.anzahl));
    for (let i = 0; i < n; i++) {
      const w = zuf() * 6.28, d = v3(Math.cos(w), 0, Math.sin(w));
      this._gas(M.clone().addScaledVector(d, zuf() * 0.35 * r).setY(M.y + zw(0.1, 0.35)), { v: d.clone().multiplyScalar(zw(r * 0.8, r * 1.5)).add(v3(0, zw(0.1, 0.5), 0)), luft: 1.6, leben: zw(dauer * 0.45, dauer * 0.75), groesse: [zw(0.35, 0.6), zw(1.0, 1.6) * g], ein: 0.12, warte: zw(0, 0.12), boden: M.y });
    }
    const fF = mal(E.funken, 0.7), S = this._schwarm({ folgen: () => this._wm.copy(W.m).setY(W.m.y + 0.75), r: Math.min(r * 0.75, 3.4), hoehe: Math.min(0.5, 0.75 / Math.min(r * 0.75, 3.4)), n: 1, tempo: 0.6, gross: 1.2, ein: 0.8, ab: 0.8 });
    this.lauf((e, dt) => {
      if (W.weg || e.t > dauer) { S.weg = true; W.u = 1; return false; }
      W.u = e.t / dauer;
      if (dt <= 0) return;
      if (wind > 0) { W.m.addScaledVector(wv, dt); if ((e.b = (e.b || 0) + dt) > 0.3) { e.b = 0; W.m.y = this._bodenY(W.m.x, W.m.z, W.m.y + 0.6); } }
      const rest = dauer - e.t, nach = r * 2.2 * dicht * (0.6 + 0.4 * this.Q.anzahl) * (rest > 2 ? 1 : rest / 2);
      for (let k = this.anzahl(e, 'n', nach, dt); k > 0; k--) {
        const w = zuf() * 6.28, rr = Math.sqrt(zuf()) * r * 0.85;
        this._gas(v3(W.m.x + Math.cos(w) * rr, W.m.y + zw(0.05, 0.22), W.m.z + Math.sin(w) * rr), { v: v3(zw(-0.25, 0.25), zw(-0.02, 0.05), zw(-0.25, 0.25)).add(wv), leben: zw(2.4, 3.8), groesse: [zw(0.45, 0.7), zw(1.0, 1.5) * g], luft: 0.5, boden: W.m.y });
      }
      // giftige Fäden steigen aus der Schicht auf
      if (zuf() < r * 1.4 * dt * Math.min(1, rest)) {
        const w = zuf() * 6.28, rr = Math.sqrt(zuf()) * r * 0.8;
        this.funken.setzen({ p: v3(W.m.x + Math.cos(w) * rr, W.m.y + 0.25, W.m.z + Math.sin(w) * rr), v: v3(zw(-0.08, 0.08), zw(0.5, 0.9), zw(-0.08, 0.08)).addScaledVector(wv, 0.5), leben: zw(1.4, 2.2), farbe: fF, breite: 0.008, schwer: -0.12, luft: 0.4, streck: 0.14 });
      }
    }, true);
    return W;
  },
  // Spritzer am Treffpunkt p (d = Flugrichtung): Tropfen spritzen, Dunst, kleine Lache am Boden darunter
  _spritzer(p, d, st = 1, boden = null, leise = false) {
    const E = this.element, by = boden ? boden.y : -1e9;
    this.funkenRegen(p, Math.round(36 * st), { richtung: d.clone().negate().setY(0.3).normalize(), buendel: 0.4, v0: 1.5, v1: 5.5, l0: 0.3, l1: 0.9, schwer: 1.5, luft: 1.2, glutAnteil: 0.3, breite: 0.016, boden: by });
    for (let i = 0; i < 6 * st; i++) this._gas(p.clone().add(v3(zw(-0.15, 0.15), zw(-0.15, 0.15), zw(-0.15, 0.15))), { v: d.clone().multiplyScalar(zw(0.3, 1.2)).add(v3(zw(-0.5, 0.5), zw(0, 0.5), zw(-0.5, 0.5))), leben: zw(1, 1.8), groesse: [0.1, zw(0.4, 0.7)], deck: 0.6, auftrieb: 0.05, ein: 0.04 });
    if (boden && p.y - boden.y < 2.2) this.flecken.setzen({ p: v3(p.x, boden.y, p.z).addScaledVector(v3(d.x, 0, d.z).normalize(), 0.35), radius: 0.7 * st, dauer: 10, glut: LACHE.glut, glutDauer: LACHE.dauer, farbe: E.fleck, wachsen: 0.3 });
    this.blitzLicht(p, E.lichtHell, 14 * st, 8, 5);
    if (!leise) { this.ton('blubb', { gain: 0.3 * st }, p); this.ton('treffer', { wucht: 0.3 * st }, p); }
  },
  // Klumpen fliegt von a nach b (Welt-Zeit, leichter Bogen), zieht Tropfen und Dunst nach; an(p, d) beim Aufprall
  _klumpen(a, b, tempo, { radius = 0.11, bogen = 0.35, an = null } = {}) {
    const k = this.nimm('kugel'); k.U.tempo.value = 3;
    const flug = Math.max(0.05, a.distanceTo(b) / tempo), p = v3(), blick = b.clone().add(b.clone().sub(a));
    this.ton('wusch', { schwer: 0.2, dauer: 0.2 }, a);
    p.copy(a); const S = radius > 0.1 ? this._schwarm({ folgen: () => p, r: 0.3, n: 0.8, tempo: 2, ein: 0.04, ab: 0.4 }) : null;
    this.lauf((e, dt) => {
      const u = klemm(e.t / flug, 0, 1);
      p.lerpVectors(a, b, u); p.y += Math.sin(u * Math.PI) * bogen;
      k.gruppe.position.copy(p); k.gruppe.lookAt(blick); k.form({ radius, schweif: Math.min(1, 0.3 + u * 2) });
      if (dt > 0 && zuf() < 0.8) this._tropfen(p.clone(), v3(zw(-0.4, 0.4), zw(-0.5, 0.3), zw(-0.4, 0.4)), { hell: 1, breite: 0.012, leben: zw(0.3, 0.6) });
      if (dt > 0 && zuf() < 0.6) this._gas(p.clone(), { v: v3(0, 0.1, 0), leben: zw(0.6, 1.1), groesse: [radius * 0.6, radius * 2.6], deck: 0.45, glut: 0.45, auftrieb: 0.05, ein: 0.05 });
      if (u >= 1) { if (S) S.weg = true; this.gib(k); an?.(p.clone(), b.clone().sub(a).normalize()); return false; }
    }, true);
    return flug;
  },
  // Schwaden von A zum Ziel (zu: { folgen } oder Punkt): Gas mit Sog ins Ziel, Tropfen im Bogen, Licht
  _schwaden(A, zu) {
    const E = this.element, B = punkt(zu), ziel = B.clone();
    if (zu?.folgen) this.lauf(e => { if (e.t > SEUCHE.flug + 0.4) return false; ziel.copy(zu.folgen()); }, true);
    const ort = A.clone(), S = this._schwarm({ folgen: () => ort, r: 0.38, n: 1, tempo: 2.2, ein: 0.05, ab: 0.6 });   // die Fliegen wechseln den Wirt
    this.lauf(e => { const u = klemm(e.t / SEUCHE.flug, 0, 1); ort.lerpVectors(A, ziel, glatt(u)); ort.y += Math.sin(u * Math.PI) * 0.5; if (u >= 1) { S.weg = true; return false; } }, true);
    const n = Math.round(12 + 8 * this.Q.anzahl);
    for (let i = 0; i < n; i++) this._gas(A.clone().add(v3(zw(-0.2, 0.2), zw(-0.2, 0.2), zw(-0.2, 0.2))), { v: B.clone().sub(A).normalize().multiplyScalar(zw(1, 3)).add(v3(0, zw(0.4, 1.2), 0)), ziel, sog: 26, drall: zw(-3, 3), leben: 0.8, groesse: [0.2, 0.5], deck: 0.75, glut: 1.1, auftrieb: 0, luft: 1.2, ein: 0.05, warte: i * 0.01 });
    this.blitzLicht(A.clone().lerp(B, 0.5).setY(Math.max(A.y, B.y) + 0.2), E.licht, 22, 3, 7);
    for (let i = 0; i < 10; i++) this._tropfen(A.clone().lerp(B, i / 10).add(v3(0, Math.sin(i / 10 * Math.PI) * 0.6, 0)), v3(zw(-0.2, 0.2), -0.3, zw(-0.2, 0.2)), { hell: 1, breite: 0.012, schwer: 1.2, luft: 1 });
    this.ton('wusch', { schwer: 0.3, dauer: 0.45 }, A);
  },

  // ---------- Verzweigungen aus zauberbild.js (E.art === 'gift') ----------
  // Hand: saugen = Gasbombe laden (Gas wird in einen wachsenden Kern gesogen, Brodeln), sonst ein kleiner tropfender Kern
  _giftHand(p, { folgen = null, art = 'feuer', radius = 0.19, wachsen = 0.27, dauer = 60, saugen = false } = {}) {
    const E = this.element, k = this.nimm('marke'); k.U.kraft.value = 0.45; k.form({ radius: 0.01, schweif: 0 });
    // Licht klein und schwach: der Held soll nicht grün angemalt werden (wie beim Glutbrocken des Feuers)
    const h = { weg: false, u: 0 }, q = p.clone(), L = this.licht(E.licht, 3);
    let ende = -1;
    if (saugen) this.ton('brodeln', { dauer: wachsen, gain: 0.08 }, q);   // Laden leise im Hintergrund (Rückmeldung 09.12.)
    const rMax = saugen ? Math.min(0.2, radius * 0.45) : Math.min(0.09, radius * 0.6);
    const S = art === 'irr' ? null : this._schwarm({ folgen: () => q, r: saugen ? 1.1 : 0.22, n: (saugen ? 0.15 : 0.35) * this._ms(1), tempo: saugen ? 1.6 : 1.2, hoehe: 0.8, ab: 0.25, ein: 0.15 });
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) ende = e.t;
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.08, 0, 1), u = klemm(e.t / wachsen, 0, 1);
      const r = (0.02 + rMax * glatt(u)) * zu * (1 + 0.05 * Math.sin(e.t * 19));
      if (S && saugen) { S.r = 1.1 - 0.68 * glatt(u); S.n = 0.15 + 0.85 * u; } if (S && ende >= 0) S.weg = true;
      k.gruppe.position.copy(q); k.form({ radius: Math.max(0.001, r), schweif: 0 });
      L.setzen(q, (saugen ? 0.5 + 1.5 * u : 1.2 * u) * zu * this.nachtF());
      if (ende < 0 && dt > 0 && !this.gefroren) {   // im Einfrieren nichts in die Welt-Teilchen
        if (saugen) for (let i = this.anzahl(e, 'g', 10 + 30 * u, dt); i > 0; i--) {
          const d = v3(zw(-1, 1), zw(-0.4, 1), zw(-1, 1)).normalize();
          this._gas(q.clone().addScaledVector(d, zw(0.5, 0.9)), { v: d.multiplyScalar(-0.5), ziel: q, sog: 7, drall: 2, leben: 0.9, groesse: [0.15, 0.06], deck: 0.5, glut: 0.6, auftrieb: 0, luft: 0.6, ein: 0.1 });
        }
        for (let i = this.anzahl(e, 'tr', saugen ? 6 + 10 * u : 8, dt); i > 0; i--) this._tropfen(q.clone().add(v3(zw(-0.06, 0.06), -r * 0.6, zw(-0.06, 0.06))), v3(zw(-0.1, 0.1), -0.2, zw(-0.1, 0.1)), { hell: 0.9, breite: 0.01 });
        if (!saugen && art !== 'irr' && zuf() < 0.3) this._gas(q.clone(), { v: v3(0, zw(0.2, 0.4), 0), leben: zw(0.6, 1), groesse: [0.04, 0.18], deck: 0.45, glut: 0.5, auftrieb: 0.1, ein: 0.05 });
      }
      if (zu <= 0) { this.gib(k); L.aus(); h.u = 1; return false; }
    });
    return h;
  },
  // Geschoss (Spritzer klein, Gasbombe gross): folgt der Spiel-Kugel, zieht Tropfen und Dunst nach
  _giftGeschoss(p, { folgen = null, radius = 0.2, gross = false } = {}) {
    const E = this.element, k = this.nimm(gross ? 'marke' : 'kugel'); k.U.tempo.value = 3; if (gross) k.U.kraft.value = 1;
    const h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), dir = v3(0, 0, 1), blick = v3();
    const L = this.licht(E.licht, gross ? 5 : 4), R = gross ? Math.min(0.16, 0.05 + radius * 0.35) : Math.min(0.13, radius * 0.5);
    if (!this.datei('gift_wurf', { p: q, pegel: gross ? 1 : 0.65 })) this.ton('wusch', { schwer: gross ? 0.6 : 0.2, dauer: gross ? 0.35 : 0.2 }, q);
    const S = this._schwarm({ folgen: () => q, r: gross ? 0.42 : 0.24, n: gross ? 1 : 0.4, tempo: 2, ein: 0.05, ab: gross ? 0.7 : 0.35 });
    this.lauf((e, dt) => {
      if (h.weg || e.t > 6) { S.weg = true; this.gib(k); L.aus(); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen());
      const d = blick.subVectors(q, alt); if (d.lengthSq() > 1e-6) dir.copy(d).normalize();
      k.gruppe.position.copy(q); k.gruppe.lookAt(blick.copy(q).add(dir)); k.form({ radius: R, schweif: gross ? 0 : Math.min(1, 0.3 + e.t * 6) });
      L.setzen(q, (gross ? 4 : 1.5) * this.nachtF());
      if (dt <= 0 || this.gefroren) return;   // im Einfrieren steht die Kugel, es kommt nichts Neues dazu
      for (let i = this.anzahl(e, 'tr', gross ? 36 : 40, dt); i > 0; i--) this._tropfen(q.clone(), v3(zw(-0.3, 0.3), zw(-0.4, 0.2), zw(-0.3, 0.3)), { hell: 1, breite: 0.012, leben: zw(0.35, 0.6) });
      // Dunstspur: Gas an jedem Stück der Strecke seit dem letzten Bild (bleibt stehen und quillt auf)
      const weg = q.distanceTo(alt), m = Math.min(gross ? 10 : 6, Math.max(1, Math.round(weg / (gross ? 0.25 : 0.4))));
      for (let i = 0; i < m; i++) if (zuf() < (gross ? 0.9 : 0.6)) this._gas(alt.clone().lerp(q, (i + zuf()) / m), { v: v3(zw(-0.1, 0.1), zw(0, 0.1), zw(-0.1, 0.1)), leben: zw(0.8, 1.4), groesse: [R * 0.8, R * (gross ? 4 : 3)], deck: 0.5, glut: 0.5, auftrieb: 0.02, ein: 0.05 });
    });
    return h;
  },
  // Einschlag: klein = Spritzer am Ziel, gross = Gasbombe platzt (die Wolke danach setzt waffen.js mit giftWolke)
  _giftEinschlag(p, r, { gross = false, radius = 1.8, boden = null } = {}) {
    if (!gross) { this._spritzer(p, r, klemm(radius / 1.8, 0.7, 1.3), boden, this.datei('gift_einschlag', { p, pegel: 0.6 })); return; }
    const E = this.element, s = klemm(radius / 3.5, 0.9, 1.7), amBoden = boden && p.y - boden.y < 2.5;
    const b = amBoden ? v3(p.x, boden.y, p.z) : p.clone().setY(p.y - 0.45 * s), by = amBoden ? boden.y : -1e9;
    // aus dem Ausbruch reißt ein Schädel das Maul auf, am Boden kriecht die Fäulnis los
    this._gasSchaedel(b.clone().add(v3(0, 1.25 * s, 0)), { groesse: 2.7 * s, dauer: 1.25, v: v3(0, 0.5, 0) });
    for (let i = 0, n = this._mz(0, 3), w0 = zuf() * 6.28; i < n; i++) { const w = w0 + i * 2.094; this._gasSchaedel(b.clone().add(v3(Math.sin(w) * 0.7 * s, 0.8 * s, Math.cos(w) * 0.7 * s)), { groesse: 1.25 * s, dauer: 1.0, v: v3(Math.sin(w) * 2.8 * s, 0.4, Math.cos(w) * 2.8 * s), warte: 0.12 + 0.06 * i }); }   // hohe Stufe: kleine Schädel fahren nach außen
    if (amBoden) this._faeule(b, 2.6 * s, { dauer: 10 });
    // der Ausbruch selbst ist Gas: Ballen schießen kuppelförmig hoch, reißen auf und sinken in die Wolke zurück
    for (let i = Math.round(8 + 8 * this.Q.anzahl); i > 0; i--) { const w = zuf() * 6.28, st = zw(0.3, 1); this._gas(b.clone().add(v3(Math.cos(w) * 0.3 * s, zw(0.2, 0.6) * s, Math.sin(w) * 0.3 * s)), { v: v3(Math.cos(w) * st * 4.5 * s, zw(1.5, 5.5) * s, Math.sin(w) * st * 4.5 * s), luft: 2.6, leben: zw(1.1, 2.0), groesse: [0.25 * s, zw(0.8, 1.35) * s], deck: 0.8, glut: zw(0.8, 1.6), glutAb: 2, auftrieb: -0.9, ein: 0.03, boden: by }); }
    this.funkenRegen(b.clone().add(v3(0, 0.3, 0)), 110, { v0: 2, v1: 8, l1: 1.1, schwer: 1.4, unten: 0.1, glutAnteil: 0.3, breite: 0.018, boden: by });
    if (amBoden) { this.flecken.setzen({ p: b, radius: 1.7 * s, dauer: 7, glut: LACHE.glut, glutDauer: LACHE.dauer, farbe: E.fleck, wachsen: 0.25 }); this._gasStoss(b, Math.round((9 + 9 * this.Q.anzahl) * s), 4.5 * s, { l0: 1.4, l1: 2.4 }); }
    this.blitzLicht(b.clone().add(v3(0, 1, 0)), E.lichtHell, 60, 2.5, 12);
    this.nachbild?.stoss(0.2); this.wackeln(5, b);
    // Bewertungsrunde 10.12.: Datei gift_explosion (Bass drin); ohne sie der gebaute Ton passend zum Laden, Druck darunter
    if (!this.datei('gift_explosion', { p: b }) && !this.datei('gift_einschlag', { p: b })) { this.ton('giftplatzen', { gain: 0.55 }, b); this.ton('druck', {}, b); }
  },
  // Treffer am Körper (Nahkampf, Schuss): Gasstoß und Tropfen in Schlagrichtung, schwaches Licht
  _giftTreffer(p, r, st) {
    const E = this.element;
    this.blitzLicht(p, E.lichtHell, 4 * st, 12, 3.5);
    for (let i = 0; i < 8 * st; i++) this._gas(p.clone(), { v: r.clone().add(v3(zw(-0.8, 0.8), zw(-0.4, 0.8), zw(-0.8, 0.8))).normalize().multiplyScalar(zw(1, 3.5)), leben: zw(0.6, 1.2), groesse: [0.08, zw(0.25, 0.45)], deck: 0.6, glut: 0.6, luft: 3, auftrieb: 0.1, ein: 0.02 });
    this.funkenRegen(p, Math.round(24 * st), { richtung: r, buendel: 0.4, v0: 1.5, v1: 6, l0: 0.3, l1: 0.9, breite: 0.02, schwer: 1.4, glutAnteil: 0.3 });
    this.ton('blubb', { gain: 0.18 * st }, p);
  },
  // statt Brennen: Dunst steigt vom Körper, Tropfen fallen (folgen: Brust), Welt-Zeit
  _giftDampf(folgen, dauer) {
    this.lauf((e, dt) => {
      if (e.t > dauer) return false;
      if (dt <= 0) return;
      const st = glatt(e.t / 0.25) * (1 - glatt((e.t - dauer + 0.8) / 0.8)), c = folgen();
      if (zuf() < 3.5 * st * dt * 6) this._gas(koerper(c), { v: v3(zw(-0.1, 0.1), zw(0.2, 0.45), zw(-0.1, 0.1)), leben: zw(1.0, 1.6), groesse: [0.05, zw(0.22, 0.36)], deck: 0.45, glut: 0.5, auftrieb: 0.12, ein: 0.15 });
      if (zuf() < 2.5 * st * dt * 6) this._tropfen(koerper(c), v3(zw(-0.1, 0.1), -0.2, zw(-0.1, 0.1)), { breite: 0.009, schwer: 1.4, luft: 0.5 });
    }, true);
  },
  // Ulti Pestwolke im Einfrieren: Gas aus der Luft wird in einen Kern über der Hand gesogen (Held-Zeit)
  _pestSog(hand, Z, dauer) {
    const E = this.element, kern = this.nimm('marke'); kern.U.kraft.value = 1.5; Z.kern = kern;
    this.ton('brodeln', { dauer, gain: 0.24 }); this.ton('wusch', { schwer: 0.5, dauer: Math.min(2.2, dauer) });
    const S = this._schwarm({ folgen: () => hand().add(HAUPT), r: t => 2.2 - 1.75 * glatt(t / dauer), n: 1, tempo: 2, hoehe: 0.6, gross: 1.1, ein: 0.5, ab: 0.5, welt: false });
    this.lauf((e, dt) => {
      if (Z.kern !== kern) { S.weg = true; return false; }
      const h = hand().add(v3(0, 0.12, 0)), u = glatt(e.t / dauer);
      kern.gruppe.position.copy(h); kern.form({ radius: 0.04 + 0.16 * u, schweif: 0 });
      // Sog: dünne Schlieren ziehen von weiter weg in die Hand, kleine Schwaden nur dicht an der Hand
      // (einzelne Ballen in 1–1,5 m wirken vor der nahen Kamera wie Watte am Himmel)
      for (let i = this.anzahl(e, 'l', 45, dt); i > 0; i--) { const d = v3(zw(-1, 1), zw(-0.4, 0.8), zw(-1, 1)).normalize(), a = zw(0.9, 1.8), v = zw(2.2, 3.4); this.funkenH.setzen({ p: h.clone().addScaledVector(d, a), v: d.clone().multiplyScalar(-v), leben: a / v * 0.92, farbe: E.funken.map(x => x * 0.55), breite: zw(0.006, 0.012), schwer: 0, luft: 0, streck: 0.12 }); }
      for (let i = this.anzahl(e, 's', 70, dt); i > 0; i--) { const d = v3(zw(-1, 1), zw(-0.3, 1), zw(-1, 1)).normalize(); this._gas(h.clone().addScaledVector(d, zw(0.25, 0.7)), { b: this.ballenH, v: d.clone().multiplyScalar(-0.3).add(v3(0, 0.1, 0)), ziel: h, sog: 8, drall: zw(2, 4), leben: zw(0.6, 0.9), groesse: [zw(0.07, 0.12), 0.03], deck: 0.45, glut: 0.7, auftrieb: 0, luft: 0.6, ein: 0.1 }); }
      if (zuf() < 0.4) this._tropfen(h.clone().add(v3(zw(-0.2, 0.2), zw(-0.1, 0.2), zw(-0.2, 0.2))), v3(zw(-0.2, 0.2), -0.4, zw(-0.2, 0.2)), { h: true, hell: 1, breite: 0.012, schwer: 1.2, luft: 0.6 });
    });
  },
  // Ulti Pestwolke beim Ruck: Schwall von der Hand zur Mitte, 0,22 s später Ausbruch und Wolke (Zahlen aus E.zauber.f).
  // Die Wolke liegt danach an Z.h.wolke (W wie bei giftWolke), damit waffen.js prüfen kann, wer darin steht.
  _pestLos(Z, M, r, A) {
    const E = this.element, F = E.zauber?.f || {};
    if (Z.kern) { this.gib(Z.kern); Z.kern = null; }
    const zuM = v3(M.x - A.x, 0, M.z - A.z); if (zuM.lengthSq() < 1e-4) zuM.set(0, 0, 1); zuM.normalize();
    for (let i = 0; i < 26; i++) { const u = i / 26, q = A.clone().lerp(M.clone().setY(M.y + 0.6), u); q.y += Math.sin(u * Math.PI) * 1.2; this._gas(q, { v: zuM.clone().multiplyScalar(2), leben: zw(0.6, 1.0), groesse: [0.2, 0.7], deck: 0.6, glut: 0.7, auftrieb: -0.1, ein: 0.04, warte: u * 0.22 }); }
    this._weltBei(0.22, () => {
      // kein Explosions-Volumen: dessen kühle Teile sind schwarz (Palette) und wirken am Tag wie schwarzer Rauch.
      // Der Ausbruch ist Gas: leuchtende Ballen schießen hoch und fallen in die Wolke, ein flacher Gasring rollt los
      for (let i = 0; i < 28; i++) { const w = zuf() * 6.28, rr = zuf() * 0.8; this._gas(v3(M.x + Math.cos(w) * rr, M.y + zw(0.3, 1.0), M.z + Math.sin(w) * rr), { v: v3(Math.cos(w) * zw(0.8, 2.2), zw(1.8, 4.2), Math.sin(w) * zw(0.8, 2.2)), luft: 1.6, leben: zw(1.4, 2.4), groesse: [zw(0.3, 0.5), zw(1.0, 1.6)], deck: 0.55, glut: zw(0.9, 1.4), glutAb: 1.6, auftrieb: -0.25, ein: 0.05, boden: M.y }); }
      this._gasStoss(M, 26, 6.5, { l0: 1.6, l1: 2.6, g: 1.3, r0: 0.8 });
      this._gasSchaedel(M.clone().add(v3(0, 4.1, 0)), { groesse: 8, dauer: 2.5, v: v3(0, 0.35, 0), glut: 1.25 });
      for (let i = 0, n = this._mz(3, 1); i < n; i++) { const w = Math.atan2(zuM.x, zuM.z) + Math.PI / n + i * 6.283 / n; this._gasSchaedel(M.clone().add(v3(Math.sin(w) * 1.6, 0.9, Math.cos(w) * 1.6)), { groesse: 1.7, dauer: 1.2, v: v3(Math.sin(w) * 3.4, 0.5, Math.cos(w) * 3.4), warte: 0.25 + 0.08 * i }); }
      this._faeule(M, r * 0.95, { dauer: 15, tempo: 0.9, glut: 0.2 });
      Z.h.wolke = this._wolke(M, { r, dauer: F.dauer ?? 7, wind: F.wind ?? 0.25, richtung: Math.atan2(zuM.x, zuM.z), n0: 110, g: 1.35, dicht: 1.2 });
      this.flecken.setzen({ p: M, radius: r * 0.7, dauer: 16, glut: LACHE.glut, glutDauer: LACHE.dauer + 1, farbe: E.fleck, wachsen: 0.4 });
      this.funkenRegen(M.clone().add(v3(0, 0.4, 0)), 220, { v0: 3, v1: 12, l1: 1.4, schwer: 1.3, unten: 0.05, glutAnteil: 0.3, breite: 0.02, boden: M.y });
      // Licht klein: die Ziele stehen mitten drin und würden sonst gelb angemalt
      this.blitzLicht(M.clone().add(v3(0, 1.2, 0)), E.lichtHell, 22, 2.5, 10);
      if (!this.datei('gift_ulti', { p: M })) { this.ton('druck', {}, M); this.ton('puff', { gain: 0.8 }, M); this.ton('blubb', { gain: 0.7 }, M); this.ton('wusch', { schwer: 1, dauer: 2 }, M); }
    });
  },

  // ---------- öffentlich (gespiegelt) ----------
  // Gaswolke (Gasbombe, Platzen, eigene Flächen): m = Bodenpunkt, r m, dauer s, wind m/s in Richtung richtung (0 = +Z).
  // Gibt W { m, r, u, weg } zurück: W.m treibt in Welt-Zeit mit, wer in r um W.m steht, bekommt die Stapel (waffen.js).
  giftWolke(m, o = {}) { return this._wolke(m, o); },
  // Seuche (Q): punkte[0] = Hand, punkte[1…] = Brust der Ziele (ziele[i] = { folgen }). Klumpen fliegt zum ersten,
  // dann springen Schwaden von Ziel zu Ziel. Ohne Ziel platzt der Klumpen am Endpunkt. h.zeiten = seucheZeiten(punkte).
  seuche(punkte, { ziele = [] } = {}) {
    const P = punkte.map(p => p.clone()), Z = seucheZeiten(P), h = { weg: false, u: 0, zeiten: Z };
    if (P.length < 2) { h.u = 1; return h; }
    const ort = i => (ziele[i - 1]?.folgen ? ziele[i - 1].folgen().clone() : P[i]);
    this._klumpen(P[0], P[1], SEUCHE.tempo, { radius: 0.13, an: (p, d) => {
      this._spritzer(p, d, 1, ziele.length ? null : v3(p.x, this._bodenY(p.x, p.z, p.y + 0.5), p.z), this.datei('gift_seuche', { p }));
      if (ziele[0]) this._giftDampf(ziele[0].folgen, 1.2);
    } });
    for (let i = 2; i < P.length; i++) {
      const tStart = Z[i - 1] - SEUCHE.flug;
      this._weltBei(tStart, () => { this._schwaden(ort(i - 1), ziele[i - 1] || P[i]); });
      this._weltBei(Z[i - 1], () => {
        const b = ort(i);
        if (!this.datei('gift_seuche', { p: b, pegel: 0.6 }) && !this.datei('gift_wolke', { p: b, pegel: 0.5 })) { this.ton('puff', { gain: 0.25 }, b); this.ton('blubb', { gain: 0.3 }, b); }
        this.blitzLicht(b, this.element.lichtHell, 14, 6, 5);
        if (ziele[i - 1]) this._giftDampf(ziele[i - 1].folgen, 1.2);
      });
    }
    this._weltBei((Z.at(-1) ?? 0) + 0.3, () => { h.u = 1; });
    return h;
  },
  // Faulnebel (E): Gas bricht um den Bodenpunkt m aus, Nebel r m liegt dauer s. Gibt W zurück (wie giftWolke, ohne Wind)
  faulnebel(m, { r = 4.5, dauer = 4 } = {}) {
    const E = this.element, M = m.clone(); M.y = this._bodenY(M.x, M.z, M.y);
    this._gasStoss(M, Math.round(26 + 20 * this.Q.anzahl), 7.5 * r / 6, { luft: 1.4, l0: 2.5, l1: 4, g: 1.2 });
    const W = this._wolke(M, { r, dauer, wind: 0, n0: 0, dicht: 1.6, g: 1.2 }), w0 = zuf() * 6.28;
    for (let i = 0; i < 4; i++) { const w = w0 + i * 1.571; this._gasSchaedel(M.clone().add(v3(Math.sin(w) * 0.9, 0.95, Math.cos(w) * 0.9)), { groesse: 1.75, mehr: 0.05, dauer: 1.15, v: v3(Math.sin(w) * 4.2 * r / 4.5, 0.15, Math.cos(w) * 4.2 * r / 4.5), wachsen: 0.5, warte: 0.05 * i }); }
    this._faeule(M, r * 0.9, { dauer: 9, tempo: 1.4 }); if (this.macht > 0.3) this._schwarm({ p: M.clone().setY(M.y + 0.9), r: r * 0.55, hoehe: 0.35, n: this.macht, tempo: 1.4, dauer: dauer - 0.4 });   // hohe Stufe: Fliegen über dem Nebel
    this.flecken.setzen({ p: M, radius: Math.min(2.4, r * 0.5), dauer: 10, glut: LACHE.glut, glutDauer: LACHE.dauer, farbe: E.fleck, wachsen: 0.3 });
    this.funkenRegen(M.clone().add(v3(0, 0.3, 0)), 60, { v0: 2, v1: 6, schwer: 1.4, l1: 0.9, unten: 0.05, glutAnteil: 0.3, boden: M.y });
    // Licht flach am Boden und schwach (sonst wird der Held grün angemalt)
    this.blitzLicht(M.clone().add(v3(0, 0.25, 0)), E.licht, 6, 3, 5);
    this.nachbild?.stoss(0.2); this.wackeln(5, M);
    if (!this.datei('gift_wolke', { p: M })) { this.ton('puff', { gain: 0.5 }, M); this.ton('wusch', { schwer: 0.95, dauer: 0.9 }, M); this.ton('zisch', { dauer: 1.2, gain: 0.2 }, M); }
    return W;
  },
  // Vergiftet (n Stapel): Dunst steigt vom Körper, Tropfen fallen, über dem Kopf n von stapelMax Strichen; ab der
  // Schwächung würgt er Dunst aus. Hält halten s, danach fällt je Sekunde ein Stapel weg (wie die Mechanik). Neu aufrufen,
  // wenn sich n ändert (alten Griff weg setzen), wie ladung(). folgen: Brust. Welt-Zeit.
  vergiftet({ folgen = null } = {}, n = 1, halten = 6) {
    if (!folgen) return null;
    const E = this.element, ab = E.zustand?.schwaechung?.ab ?? 3, h = { weg: false, u: 0, folgen, n, k: n };
    this.giftAnz.add(h);
    let wuerg = 0.15; const S = this._schwarm({ folgen: () => this._wm.copy(folgen()).add(HAUPT), r: 0.5, hoehe: 1, n: 0.15 + 0.13 * n, tempo: 1.1, ein: 0.4 });
    this.lauf((e, dt) => {
      const k = Math.ceil(n - Math.max(0, e.t - halten)); h.k = k;
      if (h.weg || k <= 0) { S.weg = true; h.u = 1; this.giftAnz.delete(h); return false; }
      if (dt <= 0) return;
      const c = folgen();
      if (zuf() < k * 1.6 * dt) this._gas(koerper(c), { v: v3(zw(-0.1, 0.1), zw(0.2, 0.45), zw(-0.1, 0.1)), leben: zw(1.0, 1.7), groesse: [0.05, zw(0.22, 0.38)], deck: 0.45, glut: 0.5, auftrieb: 0.12, ein: 0.15 });
      if (zuf() < k * 1.2 * dt) this._tropfen(koerper(c), v3(zw(-0.1, 0.1), -0.2, zw(-0.1, 0.1)), { breite: 0.009, schwer: 1.4, luft: 0.5 });
      if (k >= ab && (wuerg -= dt) <= 0) {
        wuerg = zw(1.2, 2);
        const mund = c.clone().add(v3(0, 0.42, 0));
        for (let i = 0; i < 5; i++) this._gas(mund.clone(), { v: v3(zw(-0.3, 0.3), zw(-0.25, 0.05), zw(-0.3, 0.3)), leben: 1.1, groesse: [0.05, 0.28], deck: 0.5, auftrieb: 0.03, ein: 0.05, warte: i * 0.04 });
      }
    }, true);
    return h;
  },
  // Platzen: ein Vergifteter fällt und platzt (p = Fußpunkt) zu einer kleinen Wolke. Gibt W zurück (wie giftWolke)
  platzen(p, { r = 2.5, dauer = 4, wind = 0.2, richtung = 0 } = {}) {
    const E = this.element, b = p.clone(); b.y = this._bodenY(b.x, b.z, b.y + 0.3);
    const bp = b.clone().add(v3(0, 0.5, 0));
    this._gasSchaedel(b.clone().add(v3(0, 1.5, 0)), { groesse: 2.2, dauer: 1.3, v: v3(0, 1.0, 0) });   // die Seele der Seuche fährt aus
    this._faeule(b, r * 0.75, { dauer: 8 });
    const W = this._wolke(b, { r, dauer, wind, richtung, n0: 28 });
    this.funkenRegen(bp, 70, { v0: 2, v1: 7, schwer: 1.4, l1: 0.9, unten: 0.1, glutAnteil: 0.3, boden: b.y });
    this.flecken.setzen({ p: b, radius: 1.8, dauer: 12, glut: LACHE.glut, glutDauer: LACHE.dauer, farbe: E.fleck, wachsen: 0.2 });
    this.blitzLicht(bp, E.lichtHell, 30, 4, 7);
    this.ton('blubb', { gain: 0.55 }, bp); this.ton('puff', { gain: 0.6 }, bp); this.ton('treffer', { wucht: 0.6 }, bp);
    return W;
  },
};
