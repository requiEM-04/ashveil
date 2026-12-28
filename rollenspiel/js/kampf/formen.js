// Klassen-Kits: Element-Formen (Effekte-Paket 08.12., klassen-kits/kits_ansicht.js, als Mixin FORMEN in Zauberbild).
// Jede Form gibt es einmal; sie verzweigt über das Element (E.art: feuer, blitz, gift, wasser, erde; Gas-Helfer _gas/_tropfen/_wolke aus gift.js, Wasser-Helfer aus wasserbild.js, Erd-Helfer aus erdbild.js). Die Klasse kommt über Haltung, Clip und
// Wirkung dazu (klassen.js, waffen.js). Hier nur das Bild: Schaden, Reaktion und Trefferstopp setzt das Spiel.
//   import { FORMEN } from './formen.js?v=n0.134';  Object.assign(Zauberbild.prototype, FORMEN);
//   Konstruktor: this._formPools(szene);   bodenHoehe(x, z, y) setzt start.js (Strahl nach unten), sonst eben.
// Öffentlich (gespiegelt, spiegel.js ZAUBERBILD): warnung, kitTreffer, elementPrall, elementGeschoss, elementWelle,
// elementStrahl, elementZone, elementAura, elementSchild, elementSammeln, kitMuendung, durchschuss, heilFunken,
// lebenFluss, befehl, einstroemen, geist, fluchMal, huelle, wutAusbruch. Sie rufen keine andere öffentliche Methode auf,
// nur Werkzeuge (funkenRegen, rauchWolke, blitzLicht, ton, brennen …) und _Helfer. Bewegte Punkte kommen als { folgen }.
// Phasen (ChatGPT-Review 08.12., Pkt. 4/5/8): Vorwarnung als dünne Kontur, Kontakt als kurzer heller Kern, Nachwirkung ausgedünnt.
// Regeln: Feuer-Treffer ohne Explosionsball und ohne Aufleuchten; kein Punktlicht am Helden bei Befehl und Heilung;
// Mündung 0,45–0,8. Aura, Sammeln, Geist, Heilung, Blutfluss in Held-Zeit; Welle, Zone, Prall, Strahl in Welt-Zeit.
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.134';
import { wandMessen, wandHalten } from './bilderbuch.js?v=n0.134';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
// Klassenfarben, elementunabhängig: Heiler Altgold, Hexer Blut (Leben als Preis)
export const HEILER = { fleck: '#c8862a', funken: [4, 2.2, 0.6], kontur: '#d9a84a' };
export const BLUT = [0.55, 0.02, 0.03];
const punkt = q => (q && q.folgen ? q.folgen() : q)?.clone?.() ?? v3();
// Konturen der Wirkflächen (Vorwarnung, Zonen, Wolken) am Boden: aus, nur die Effekte selbst zeigen (Rückmeldung 11.12.)
const KONTUREN = false;
const koerper = (m, s = 1) => v3(m.x + zw(-0.22, 0.22) * s, m.y + zw(-0.75, 0.5) * s, m.z + zw(-0.22, 0.22) * s);

export const FORMEN = {
  // ---------- Pools ----------
  _formPools(szene) {
    // Vorwarnung/Wirkfläche: dünne Kontur (6 cm) + schwache Füllung, 6 Stück; Materialien bleiben, nur die Geometrie wird neu gebaut
    this.warnPool = Array.from({ length: 6 }, () => {
      const mat = o => new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: o, polygonOffsetUnits: o, toneMapped: false });
      const kontur = new T.Mesh(new T.BufferGeometry(), mat(-4)), fuell = new T.Mesh(new T.BufferGeometry(), mat(-3));
      kontur.renderOrder = 31; fuell.renderOrder = 30; kontur.frustumCulled = fuell.frustumCulled = false;
      const tief = new T.BufferGeometry(); tief.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -480, 0, 0.1, -480, 0, 0, -480, 0.1]), 3));
      kontur.geometry = tief; fuell.geometry = tief.clone();
      const gr = new T.Group(); gr.add(fuell, kontur); szene.add(gr);   // sichtbar bis bereit(): Shader werden mit gebaut
      return { gr, kontur, fuell, frei: true, seit: 0 };
    });
  },
  // Der Strahl beginnt gut 3 m über y. Unter einem Gewölbe trifft er dann dessen Decke: liegt der Fund so hoch, noch einmal von Hüfthöhe aus
  _bodenY(x, z, y) {
    let h = this.bodenHoehe?.(x, z, y); if (h == null || !isFinite(h)) return y;
    if (h > y + 0.7) for (const ab of [2.4, 3.2]) { const n = this.bodenHoehe(x, z, y - ab); if (n != null && n < y + 3.25 - ab) { h = n; break; } }   // zweiter Versuch noch tiefer: Treppen, deren Decke mit abfällt
    return h;
  },
  // Enge Räume: Platz für eine große Form, die in der Ulti vor dem Helden F in der Luft hängt: entlang des Gangs (zu), mindestens min und höchstens
  // max m vor ihm, in der Mitte zwischen den Wänden. C liegt am Boden, halb = halbe Breite, hoch = freie Höhe dort. Im Freien null
  _gang(F, M, max, min = 2.9) {
    if (!this.engerRaum?.() || !this.gangRichtung) return null;
    const w = this.gangRichtung(F, Math.atan2(M.x - F.x, M.z - F.z)), zu = v3(Math.sin(w), 0, Math.cos(w)), quer = v3(zu.z, 0, -zu.x), a = v3(F.x, F.y + 1.5, F.z);
    const d = Math.min(klemm(Math.hypot(M.x - F.x, M.z - F.z), min, max), Math.max(1.4, this.freieWeite(a, zu, max + 1) - 0.8)), C = F.clone().addScaledVector(zu, d), m = C.clone().setY(F.y + 1.5);
    const r = this.freieWeite(m, quer, 3), l = this.freieWeite(m, quer.clone().negate(), 3); C.addScaledVector(quer, (r - l) / 2); C.y = this._bodenY(C.x, C.z, F.y);
    return { zu, quer, C, halb: (l + r) / 2, hoch: this.freieHoehe(C, 6) };
  },
  // Enge Räume: b rückt von den Seitenwänden ab, damit ein Körper mit Radius r frei steht. Liefert den Faktor für seine Größe, im Freien 1
  _seiten(b, r) { const p = b.clone(); p.y += 0.6 * r; const w = wandMessen(p); if (!w || w.l + w.r < 0.8) return 1; const k = Math.max(0.45, wandHalten(w, p, r)); b.x = p.x; b.z = p.z; return k; },   // unter 0,8 m: der Punkt liegt in einer Mauer
  // Wie viel von h Metern über dem Bodenpunkt b Platz hat (0,3 … 1), damit hohe Formen nicht in der Decke stecken
  _platz(b, h) { const o = h > 1.2 ? this.freieHoehe?.(b, h + 0.3) : null; return o > 1 ? klemm((o - 0.15) / h, 0.3, 1) : 1; },   // unter 1 m: der Punkt liegt in einer Mauer
  _nimmFrei(name) { const k = this.POOL[name]?.find(x => x.frei); return k ? this.nimm(name) : null; },
  // Ein Hauch des Elements an einem Punkt (Held-Zeit): Feuer = Glutfunke + Rußfetzen, Blitz = kurzer Bogen
  _hauch(p, st = 1) {
    const E = this.element;
    if (E.art === 'blitz') { if (zuf() < 0.7 * st) this.blitze.setzen(p.clone(), p.clone().add(v3(zw(-0.22, 0.22), zw(-0.1, 0.3), zw(-0.22, 0.22))), { leben: 0.08, breite: 0.22, wild: 0.4, neu: [0] }); return; }
    if (E.art === 'wasser') {   // Wasser: Tropfen rinnen und fallen, kein Rauch
      if (zuf() < 0.7 * st) this.tropfenH.setzen({ p: p.clone(), v: v3(zw(-0.15, 0.15), zw(-0.4, 0.1), zw(-0.15, 0.15)), leben: zw(0.4, 0.7), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zw(0.008, 0.013), schwer: 1.6, luft: 0.4, streck: 0.06 });
      return;
    }
    if (E.art === 'erde') {   // Erde: Krumen rieseln, selten ein Hauch Staub
      if (zuf() < 0.6 * st) this.erd.krumenH.setzen({ p: p.clone().add(v3(zw(-0.05, 0.05), 0, zw(-0.05, 0.05))), v: v3(zw(-0.15, 0.15), zw(-0.3, 0.4), zw(-0.15, 0.15)), leben: zw(0.4, 0.7), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.01, schwer: 1.3, luft: 0.5, streck: 0.02 });
      if (zuf() < 0.05 * st) this._staubWolke(p, 1, { b: this.ballenH, g: 0.3, deck: 0.3, l: 0.6 });
      return;
    }
    if (E.art === 'gift') {   // Gift: Dunstfaden steigt, ab und zu fällt ein Tropfen
      if (zuf() < 0.6 * st) this._gas(p.clone(), { b: this.ballenH, v: v3(zw(-0.1, 0.1), zw(0.3, 0.7), zw(-0.1, 0.1)), leben: zw(0.6, 1.0), groesse: [0.04, 0.2], deck: 0.45, glut: 0.7, auftrieb: 0.2, luft: 1.2, ein: 0.06 });
      if (zuf() < 0.3 * st) this._tropfen(p.clone(), v3(zw(-0.1, 0.1), -0.2, zw(-0.1, 0.1)), { h: true, breite: 0.01 });
      return;
    }
    if (zuf() < 0.8 * st) this.funkenH.setzen({ p: p.clone().add(v3(zw(-0.05, 0.05), 0, zw(-0.05, 0.05))), v: v3(zw(-0.2, 0.2), zw(0.6, 1.4), zw(-0.2, 0.2)), leben: zw(0.3, 0.6), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.014, schwer: -0.1, luft: 1.2 });
    // selten, dafür größer und dünn: viele kleine Ballen sehen aus wie Kügelchen am Körper
    if (zuf() < 0.1 * st) this.ballenH.setzen({ p: p.clone(), v: v3(zw(-0.1, 0.1), zw(0.4, 0.8), zw(-0.1, 0.1)), leben: zw(0.8, 1.3), groesse: [0.05, zw(0.3, 0.45)], deck: 0.4, farbe: E.rauchT, glut: 1, glutAb: 3, auftrieb: 0.4, luft: 1.2 });
  },
  // Kontakt: 2–3 Bilder heller Kern (kurze, breite Funken, die sofort vergehen)
  _kern(p, st = 1) {
    const E = this.element, f = E.kern ?? E.glut.map(x => x * 1.8);
    for (let i = 0; i < 5; i++) this.funkenH.setzen({ p: p.clone(), v: v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)).normalize().multiplyScalar(zw(4, 9) * st), leben: zw(0.05, 0.09), farbe: f, breite: 0.05 * st, schwer: 0, luft: 0, streck: 0.03 });
    if (E.art === 'blitz') this._bogen(p.clone(), p.clone().add(v3(zw(-0.3, 0.3), zw(-0.2, 0.3), zw(-0.3, 0.3))), { leben: 0.07, breite: 0.35, held: true });
  },
  // Feuer schlägt aus einer Trefferstelle in Richtung r: kleine Flammen als Fächer, zwei Rußwolken ziehen nach (Welt-Zeit)
  _stichflamme(p, r, st = 1) {
    const E = this.element;
    for (let i = 0; i < 3 + Math.round(2 * st); i++) {
      const d = r.clone().add(v3(zw(-0.7, 0.7), zw(-0.4, 0.8), zw(-0.7, 0.7))).normalize();
      this.feuerballen.setzen({ p: p.clone().addScaledVector(d, 0.05), v: d.multiplyScalar(zw(2, 5) * (0.6 + 0.4 * st)), groesse: [0.07, zw(0.22, 0.38) * (0.5 + 0.5 * st)], leben: zw(0.22, 0.42), kraft: 1.2, von: 0.04, luft: 5, auftrieb: 1.6 });
    }
    for (let i = 0; i < 2; i++) this.ballen.setzen({ p: p.clone(), v: r.clone().multiplyScalar(zw(0.6, 1.6)).add(v3(zw(-0.3, 0.3), zw(0.3, 0.8), zw(-0.3, 0.3))), leben: zw(0.8, 1.3), groesse: [0.1, zw(0.35, 0.55) * (0.5 + 0.5 * st)], deck: 0.55, farbe: E.rauchT, glut: 1, glutAb: 3, auftrieb: 0.5, luft: 2.2, warte: 0.05 });
  },
  // Flamme aus dem Pool, die kurz aufsteht und vergeht (Welt-Zeit); ohne freie Flamme nur Funken
  _flammeKurz(p, r, h, dauer = 0.68) {
    const f = this._nimmFrei('flamme'); if (!f) return false;
    f.gruppe.position.copy(p); f.U.kraft.value = 2.0;
    this.lauf(e => { const s = glatt(e.t / 0.1) * (1 - glatt((e.t - dauer * 0.5) / (dauer * 0.45))); f.form({ radius: r, hoehe: h * s + 0.02 }); if (e.t > dauer) { this.gib(f); return false; } }, true);
    return true;
  },
  // Geometrie der Vorwarnung um m (Gruppe steht bei m), Höhe je Punkt vom Boden. art: kreis {r} | kegel {richtung, halb, r} | linie {richtung, breite, laenge}
  _warnGeo(art, o) {
    const B = 0.06, m = o.m, y0 = m.y, aussen = [], innen = [];
    const auf = (x, z) => [x - m.x, this._bodenY(x, z, y0) + 0.05 - y0, z - m.z];
    const um = (w, r) => [m.x + Math.sin(w) * r, m.z + Math.cos(w) * r];   // Winkel wie überall: 0 = +Z
    let fuellPkt = [], fuellIdx = [];
    if (art === 'linie') {
      const d = [Math.sin(o.richtung), Math.cos(o.richtung)], q = [d[1], -d[0]], w = o.breite / 2, L = o.laenge;
      const at = (s, t) => [m.x + d[0] * s + q[0] * t, m.z + d[1] * s + q[1] * t];
      const nL = Math.max(2, Math.ceil(L / 0.8)), seite = [];
      for (let i = 0; i <= nL; i++) seite.push(i / nL * L);
      for (const s of seite) aussen.push(at(s, -w)); for (const s of [...seite].reverse()) aussen.push(at(s, w));
      for (const s of seite) innen.push(at(klemm(s, B, L - B), -w + B)); for (const s of [...seite].reverse()) innen.push(at(klemm(s, B, L - B), w - B));
      const nQ = 3;
      for (let i = 0; i <= nL; i++) for (let j = 0; j <= nQ; j++) fuellPkt.push(at(seite[i], -w + 2 * w * j / nQ));
      for (let i = 0; i < nL; i++) for (let j = 0; j < nQ; j++) { const a = i * (nQ + 1) + j, b = a + nQ + 1; fuellIdx.push(a, b, a + 1, a + 1, b, b + 1); }
    } else {
      const voll = art === 'kreis', w0 = voll ? 0 : o.richtung - o.halb, w1 = voll ? Math.PI * 2 : o.richtung + o.halb, r = o.r;
      const nW = Math.max(8, Math.ceil((w1 - w0) * r / 0.45)), nR = Math.max(2, Math.ceil(r / 1.2));
      if (voll) {
        for (let i = 0; i < nW; i++) { const w = w0 + (w1 - w0) * i / nW; aussen.push(um(w, r)); innen.push(um(w, r - B)); }
      } else {
        // Kegel: Bogen außen, dann zurück über die Spitze (Kontur um die ganze Form)
        const spitze = [m.x, m.z], k = B / Math.sin(Math.max(0.05, o.halb)), si = um(o.richtung, k);
        aussen.push(spitze); innen.push(si);
        for (let i = 0; i <= nW; i++) { const w = w0 + (w1 - w0) * i / nW; aussen.push(um(w, r)); innen.push(um(klemm(w, w0 + B / r, w1 - B / r), r - B)); }
      }
      fuellPkt.push([m.x, m.z]);
      for (let k = 1; k <= nR; k++) for (let i = 0; i <= nW; i++) fuellPkt.push(um(w0 + (w1 - w0) * i / nW, r * k / nR));
      for (let i = 0; i < nW; i++) fuellIdx.push(0, 1 + i, 2 + i);
      for (let k = 1; k < nR; k++) for (let i = 0; i < nW; i++) { const a = 1 + (k - 1) * (nW + 1) + i, b = a + nW + 1; fuellIdx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    // Kontur: Band zwischen außen und innen, geschlossen
    const n = aussen.length, kp = new Float32Array(n * 6), ki = [];
    for (let i = 0; i < n; i++) { kp.set(auf(...aussen[i]), i * 6); kp.set(auf(...innen[i]), i * 6 + 3); const j = (i + 1) % n; ki.push(2 * i, 2 * j, 2 * i + 1, 2 * i + 1, 2 * j, 2 * j + 1); }
    const fp = new Float32Array(fuellPkt.length * 3); fuellPkt.forEach((q, i) => fp.set(auf(...q), i * 3));
    const geo = (pos, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
    return { kontur: geo(kp, ki), fuell: geo(fp, fuellIdx) };
  },
  _warn(art, o = {}) {
    if (!KONTUREN) return null;
    const W = this.warnPool.find(w => w.frei) || this.warnPool.reduce((a, b) => (a.seit < b.seit ? a : b));
    W.frei = false; W.seit = this.uhr; const nr = (W.nr = (W.nr || 0) + 1);
    const g = this._warnGeo(art, o);
    W.kontur.geometry.dispose(); W.fuell.geometry.dispose(); W.kontur.geometry = g.kontur; W.fuell.geometry = g.fuell;
    const farbe = new T.Color(o.farbe ?? this.element.einfrieren?.akzent ?? this.element.fleckRing);
    W.kontur.material.color.copy(farbe); W.fuell.material.color.copy(farbe); W.gr.visible = true;
    W.gr.position.copy(o.m);
    // folge: Kontur wandert mit (Gaswolke treibt im Wind); die Form bleibt, nur die Lage folgt in x/z
    const folge = o.folgen || o.folge || null;
    const vor = o.vor ?? 0.18, wirkt = o.wirkt ?? 0.4, ab = o.ab ?? 0.3;
    this.lauf(e => {
      if (W.nr !== nr) return false;   // Platz schon an eine neue Warnung vergeben
      if (folge) { const f = folge(); if (f) W.gr.position.set(f.x, o.m.y, f.z); }
      const t = e.t; let k, f;
      if (t < vor) { k = glatt(t / Math.max(0.01, vor * 0.6)); f = 0.025 + 0.012 * Math.sin(t * 30); }
      else if (t < vor + wirkt) { k = 1; f = 0.02 * (1 - (t - vor) / Math.max(0.01, wirkt)) + 0.005; }
      else { const u = (t - vor - wirkt) / ab; k = 1 - glatt(u); f = 0.005 * (1 - u); }
      W.kontur.material.opacity = 0.7 * k; W.fuell.material.opacity = Math.max(0, f) * k;
      if (t > vor + wirkt + ab) { W.gr.visible = false; W.frei = true; return false; }
    }, true);
    return W;
  },

  // ---------- öffentlich (gespiegelt) ----------
  // Vorwarnung: art 'kreis' {m, r} | 'kegel' {m, richtung, halb, r} | 'linie' {m, richtung, breite, laenge}; vor, wirkt, ab (s), farbe
  warnung(art, o = {}) { this._warn(art, o); },

  // Treffer am Körper. ziel: { folgen: () => Brust } oder Punkt; d: Schlagrichtung; schwer: größerer Kern
  kitTreffer(ziel, d = v3(0, 0, 1), st = 1, { schwer = false } = {}) {
    const E = this.element, p = punkt(ziel), r = d.clone().setY(Math.max(-0.3, d.y)).normalize();
    if (E.art === 'blitz') {
      // Entladung auf der Zielkontur, Licht nur 3 m und kurz, Körper nicht ganz eingefärbt
      this.blitzLicht(p, E.lichtHell, 8 * st, 12, 3);
      this._funkenB(p, Math.round(12 * st), { richtung: r, buendel: 0.4 });
      for (let i = 0; i < 3; i++) this._bogen(koerper(p), koerper(p), { leben: 0.12, breite: 0.26 });
      this.ton('blitz', { saat: 1 + Math.floor(zuf() * 9), gain: 0.5 }, p);
    } else if (E.art === 'wasser') {
      // Wasser: zerspritzt mit Klumpen und Schaum, danach tropft der Körper (kein Brennen)
      this._wasserSchlag(p, r, 0.7 * st);
      if (ziel?.folgen) this._wasserTropft(ziel.folgen, 1.2 + 0.8 * st);
    } else if (E.art === 'erde') {
      // Erde: Steine zerspringen, Krumen und Staub in Schlagrichtung, danach rieseln Krumen vom Körper (kein Brennen)
      this._steinTreffer(p, r, 0.7 * st);
      if (ziel?.folgen) this._erdBroeckelt(ziel.folgen, 1.2 + 0.8 * st);
    } else if (E.art === 'gift') {
      // Gift: Gasstoß und Tropfen in Schlagrichtung, danach dampft der Körper (kein Brennen)
      this._giftTreffer(p, r, 0.7 * st);
      if (ziel?.folgen) this._giftDampf(ziel.folgen, 1.2 + 0.8 * st);
    } else {
      // Feuer: Flammen schlagen in Schlagrichtung heraus, dazu Funken und Ruß, der Mantel fängt Feuer. Kein Explosionsball, kein Aufleuchten
      this._stichflamme(p, r, 0.7 * st);
      this.blitzLicht(p.clone().addScaledVector(r, -0.4), E.licht, 2.5 * st, 12, 3);
      this.funkenRegen(p, Math.round(20 * st), { richtung: r, buendel: 0.4, v0: 2, v1: 8, l0: 0.3, l1: 0.9, breite: 0.03, schwer: 0.5 });
      if (ziel?.folgen) this.brennen({ folgen: ziel.folgen }, 1.6 + 1.0 * st);
    }
    this._kern(p.clone().addScaledVector(r, -0.15), schwer ? st * 1.25 : st);
  },

  // Prall an einem Punkt (Schuss am Schild, Einschlag ins Leere): gegen die Richtung d
  elementPrall(p, d = v3(0, 0, 1), st = 1) {
    st *= this._ms(0.3);
    const E = this.element, gegen = d.clone().negate();
    if (E.art === 'blitz') { for (let i = 0; i < 3; i++) this._bogen(p.clone(), p.clone().add(v3(zw(-0.5, 0.5), zw(-0.3, 0.5), zw(-0.5, 0.5))), { leben: 0.14, breite: 0.3 * st }); this.blitzLicht(p, E.lichtFunke, 10 * st, 10, 3); this.ton('knistern', { dauer: 0.15, gain: 0.15 * st }, p); return; }
    if (E.art === 'wasser') {
      const by = this._bodenY(p.x, p.z, p.y);
      this._tropfenRegen(p, Math.round(30 * st), { richtung: gegen.clone().setY(0.4).normalize(), buendel: 0.45, v0: 1.5, v1: 5, l1: 0.8, boden: by });
      this._wKlumpen(p, Math.round(8 * st), { richtung: gegen, buendel: 0.5, v0: 1, v1: 3.5, boden: by });
      this._schaum(p, Math.max(1, Math.round(2 * st)), { richtung: gegen, buendel: 0.5, v0: 0.6, v1: 1.8, g: 0.6 * st });
      this.ton('platsch', { gain: 0.18 * st }, p);
      return;
    }
    if (E.art === 'erde') {
      const by = this._bodenY(p.x, p.z, p.y);
      this._splitterRegen(p, Math.round(4 * st), { richtung: gegen.clone().setY(0.4).normalize(), buendel: 0.5, v0: 1.5, v1: 4, g: 0.6, boden: by });
      this._krumenRegen(p, Math.round(20 * st), { richtung: gegen, buendel: 0.5, v0: 1, v1: 4, boden: by });
      this._staubWolke(p, 1, { v: gegen.clone(), g: 0.45 * st + 0.1, deck: 0.4, boden: by });
      this.ton('fels', { gain: 0.15 * st }, p);
      return;
    }
    if (E.art === 'gift') {
      for (let i = 0; i < 6 * st; i++) this._gas(p.clone(), { v: gegen.clone().add(v3(zw(-0.8, 0.8), zw(-0.2, 0.8), zw(-0.8, 0.8))).normalize().multiplyScalar(zw(1, 3)), leben: zw(0.6, 1.1), groesse: [0.08, 0.35], deck: 0.45, glut: 0.7, luft: 2.5, ein: 0.03 });
      this.funkenRegen(p, Math.round(10 * st), { richtung: gegen, buendel: 0.4, v0: 1, v1: 4, schwer: 1.2, breite: 0.014 });
      this.ton('blubb', { gain: 0.15 * st }, p);
      return;
    }
    this.funkenRegen(p, Math.round(28 * st), { richtung: gegen, buendel: 0.45, v0: 2, v1: 7, l0: 0.2, l1: 0.6, breite: 0.022, schwer: 0.5 });
    this._stichflamme(p, gegen, 0.8 * st);
    this.blitzLicht(p, E.lichtFunke, 4 * st, 10, 3);
  },

  // Geschoss von a nach b mit tempo m/s (Leuchtspur + Rauchfaden; Blitz: ein Kopf zieht einen Leitpfad nach). Welt-Zeit.
  // Der Treffer kommt vom Spiel nach a.distanceTo(b) / tempo Sekunden. nadel: dünner (Hexer, Streuladung)
  elementGeschoss(a, b, tempo = 40, st = 1, { nadel = false, prall = false } = {}) {
    st *= this._ms(0.2);
    const E = this.element, d = b.clone().sub(a).normalize(), flug = Math.max(0.04, a.distanceTo(b) / tempo);
    if (E.art === 'blitz') {
      const kopf = a.clone(), alt = a.clone();
      this.lauf(e => {
        const u = Math.min(1, e.t / flug); kopf.copy(a).lerp(b, u);
        if (kopf.distanceTo(alt) > 0.05) { this._strahl(alt.clone(), kopf.clone(), { breite: (nadel ? 0.22 : 0.35) * st + 0.1, leben: 0.1, wild: 0.3, neu: [0] }); alt.copy(kopf); }
        if (zuf() < 0.5) this._bogen(kopf.clone(), kopf.clone().add(v3(zw(-0.3, 0.3), zw(-0.3, 0.3), zw(-0.3, 0.3))), { leben: 0.06, breite: 0.2 });
        if (u >= 1) { if (prall) this._bogen(b.clone(), b.clone().add(v3(zw(-0.4, 0.4), zw(0, 0.4), zw(-0.4, 0.4))), { leben: 0.12, breite: 0.3 }); return false; }
      }, true);
      return flug;
    }
    // Wasser: Wasserschuss als Strang (gleiche Flugzeit), Nadeln dünner; kein Rauchfaden
    if (E.art === 'wasser') { this._wasserSchuss(a, b, tempo, prall ? (q, dd) => this._tropfenRegen(q, Math.round(14 * st), { richtung: dd.clone().negate().setY(0.3).normalize(), buendel: 0.45, v0: 1, v1: 4, l1: 0.6 }) : null, { r: (nadel ? 0.022 : 0.045) * st + 0.01, laenge: nadel ? 1.4 : 2.2 }); return flug; }
    // Erde: Stein dreht sich im Flug (gleiche Flugzeit), Krumen fallen ab; Nadeln kleiner
    if (E.art === 'erde') { this._steinWurf(a, b, tempo, prall ? (q, dd) => this._splitterRegen(q, 2, { richtung: dd.clone().negate().setY(0.4).normalize(), buendel: 0.5, v0: 1, v1: 3, g: 0.6 }) : null, { g: nadel ? 0.03 : 0.035 + 0.025 * st, lang: 1.4, drall: 24, leise: true }); return flug; }
    // Gift: Klumpen im flachen Bogen (gleiche Flugzeit), Nadeln bleiben Leuchtspur mit Dunstfaden
    if (E.art === 'gift' && !nadel) { this._klumpen(a, b, tempo, { radius: 0.06 + 0.03 * st, bogen: 0.12, an: prall ? (q, dd) => this.funkenRegen(q, Math.round(10 * st), { richtung: dd.clone().negate(), buendel: 0.45, v0: 1, v1: 4, l1: 0.6, schwer: 1.2, breite: 0.014 }) : null }); return flug; }
    for (let i = 0; i < 2; i++) this.funken.setzen({ p: a.clone(), v: d.clone().multiplyScalar(tempo), leben: flug, farbe: E.leuchtspur, breite: (nadel ? 0.011 : 0.016) * st + 0.006, schwer: 0, luft: 0, streck: 0.05 });
    this.lauf(e => {
      const u = Math.min(1, e.t / flug), p = a.clone().lerp(b, u);
      if (zuf() < (nadel ? 0.2 : 0.5)) this.ballen.setzen({ p, v: v3(zw(-0.1, 0.1), zw(0.1, 0.3), zw(-0.1, 0.1)).addScaledVector(d, 1.5), leben: zw(0.6, 1), groesse: [0.05, zw(0.2, 0.3) * st], deck: nadel ? 0.22 : 0.4, farbe: E.rauchT, glut: 1, glutAb: 4, auftrieb: 0.2, luft: 1.5 });
      if (!nadel && E.art === 'feuer' && e.t > 0) this.feuerballen.setzen({ p, v: d.clone().multiplyScalar(tempo * 0.12), groesse: [0.06 * st, 0.13 * st], leben: zw(0.12, 0.22), kraft: 1.2, von: 0.05, luft: 4, auftrieb: 0.6 });
      if (u >= 1) { if (prall) this.funkenRegen(b, Math.round(10 * st), { richtung: d.clone().negate(), buendel: 0.45, v0: 1.5, v1: 5, l1: 0.5, breite: 0.018 }); return false; }
    }, true);
    return flug;
  },

  // Welle am Boden: läuft von m in Richtung richtung (0 = +Z) im Kegel ±halb (Math.PI = Ring) bis weite m mit tempo m/s.
  // Wer getroffen wird, rechnet das Spiel (Front bei 0,5 + (weite − 0,5) · t / dauer). Welt-Zeit.
  // stoff: Feuer-Ring ohne Feuerring (Flammen), stattdessen stehender Rauchring aus dem Schweif-Stoff (Berserker Durchschlag)
  elementWelle(m, richtung = 0, halb = Math.PI, weite = 4, st = 1, { tempo = 13, stoff = false } = {}) {
    st *= this._ms(0.3);
    const E = this.element, dauer = weite / tempo, ring = halb >= Math.PI - 0.01, y0 = m.y;
    const punktAuf = (a, rr) => { const x = m.x + Math.sin(richtung + a) * rr, z = m.z + Math.cos(richtung + a) * rr; return v3(x, this._bodenY(x, z, y0), z); };
    const zufA = () => (ring ? zw(-Math.PI, Math.PI) : zw(-halb, halb));
    let fr = null, letzt = 0;
    if (E.art === 'wasser') { this._kitWelle(m, richtung, halb, weite, st, dauer); this.wackeln(3 * st, m); return; }
    if (E.art === 'erde') { this._kitErdWelle(m, richtung, halb, weite, st, dauer); this.wackeln(3 * st, m); return; }
    if (E.art === 'feuer' && ring && !stoff) { fr = this._nimmFrei('ring'); if (fr) fr.gruppe.position.copy(m); }
    if (E.art === 'blitz') this.ton('knistern', { dauer: dauer + 0.2, gain: 0.3 * st }, m);
    else this.ton('feuer', { dauer: dauer + 0.4, gain: 0.08 * st }, m);
    this.ton('druck', {}, m);
    // Feuer ohne Feuerring: Spur und Front aus dem Schweif-Stoff (klingenbild.js) statt Flämmchen und roter Brandflecken (Rückmeldung 09.12.)
    if (!fr && E.art !== 'blitz' && E.art !== 'gift') { this._wellenFront(m, richtung, halb, weite, st, dauer); this.wackeln(3 * st, m); return; }
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / dauer), r = 0.5 + (weite - 0.5) * u;
      if (fr) {
        const abkl = glatt((u - 0.7) / 0.3);
        fr.form({ radius: r, hoehe: (0.55 + 0.5 * st) * (1 - 0.6 * abkl) + 0.05, breite: 0.22 + 0.1 * u }); fr.U.kraft.value = 1.6 * (1 - 0.7 * abkl); fr.U.rauch.value = 0.4 + 0.6 * abkl; fr.U.deck.value = 1 - 0.8 * abkl;
        // hinter dem Ring brennt der Boden kurz nach (bis n0.126 einzelne Rußballen, sie standen als dunkle Kugeln in der Luft)
        if (dt > 0 && u < 1) for (let i = this.anzahl(e, 'b', 34 * st, dt); i > 0; i--) this.feld.setzen({ p: punktAuf(zufA(), r - 0.1), hoehe: zw(0.45, 0.95) * st, breit: zw(0.7, 1.1), dauer: zw(0.5, 0.95), ein: 0.06, aus: 0.4 });
      } else if (dt > 0 && r - letzt > (ring ? 0.8 : 0.55)) {
        letzt = r;
        const n = Math.min(ring ? 10 : 5, Math.max(1, Math.round((ring ? Math.PI * 2 : halb * 2) * r / 1.2)));
        for (let k = 0; k < n; k++) {
          const a = ring ? (k / n) * Math.PI * 2 + zw(-0.15, 0.15) : (n === 1 ? 0 : (k / (n - 1) - 0.5) * 2 * halb) + zw(-0.08, 0.08), p = punktAuf(a, r), dir = v3(Math.sin(richtung + a), 0, Math.cos(richtung + a));
          if (E.art === 'blitz') {
            const schritt = ring ? Math.PI * 2 / n : (n > 1 ? 2 * halb / (n - 1) : 0.3), q = punktAuf(a + schritt * zw(0.9, 1.15), r + zw(-0.2, 0.2));
            this._strahl(p.clone().setY(p.y + zw(0.05, 0.3)), q.setY(q.y + zw(0.05, 0.3)), { breite: 0.7 * st, leben: 0.2, wild: 0.25, neu: [0, 0.07] });
            if (zuf() < 0.35) this._bogen(p.clone().setY(p.y + 0.1), p.clone().add(v3(0, zw(0.4, 0.8), 0)), { leben: 0.12, breite: 0.3 });
            if (k % 3 === 0) this._figur(p, 0.7, { dauer: 3, glut: 1.4, glutDauer: 0.6 });
          } else if (E.art === 'gift') {
            for (let j = 0; j < 3; j++) this._gas(p.clone().setY(p.y + zw(0.1, 0.35)), { v: dir.clone().multiplyScalar(zw(1.5, 3.5)).add(v3(zw(-0.3, 0.3), zw(0.05, 0.35), zw(-0.3, 0.3))), luft: 1.6, leben: zw(1.4, 2.4), groesse: [0.2, zw(0.55, 0.85) * st], deck: 0.42, glut: 0.5, ein: 0.05, boden: p.y });
            if (k % 2 === 0) this.funkenRegen(p.clone().setY(p.y + 0.2), 4, { richtung: v3(dir.x, 1, dir.z).normalize(), buendel: 0.5, v0: 1.5, v1: 3.5, schwer: 1.3, boden: p.y, breite: 0.014 });
          }
        }
      }
      if (fr && u >= 1) { const ab = glatt((e.t - dauer) / 0.45); fr.U.deck.value = 0.2 * (1 - ab); fr.U.kraft.value = 0.5 * (1 - ab); if (e.t > dauer + 0.45) { this.gib(fr); return false; } return; }
      if (u >= 1) return false;
    }, true);
    this.wackeln(3 * st, m);
  },

  // Strahl von a nach b (beide { folgen }) für dauer s; Treffer im Takt setzt das Spiel. held: Blitze laufen mit dem Helden
  elementStrahl(a, b, dauer = 2, st = 1, { held = false } = {}) {
    const E = this.element; if (dauer >= 1) { this._strahlStufe(a, b, dauer); st *= this._schlicht(0.85) * this._ms(0.35); }   // R des Magiers: wächst mit der Stufe
    // Ton aus Datei je Element (R, etwa 2 s); spielt sie, kein gebauter Ton dazu (Blut seit Runde 13.12. mit eigener Datei;
    // fehlt sie, bleibt der gebaute Ton)
    const tn = E.blut ? 'blut_strahl' : { feuer: 'feuer_strahl', blitz: 'blitz_strahl', gift: 'gift_strahl', wasser: 'wasser_strahl', erde: 'erde_strahl' }[E.art];
    this._strahlDatei = !!(tn && this.datei(tn, { p: punkt(a), pegel: st >= 0.9 ? 1 : 0.8 }));
    if (E.art === 'wasser') { this._wasserStrahl(a, b, dauer, st, held); return; }
    if (E.art === 'erde') { this._erdStrahl(a, b, dauer, st, held); return; }
    if (this._strahlDatei) { /* Ton aus Datei */ }
    else if (E.art === 'blitz') this.ton('knistern', { dauer: dauer + 0.2, gain: 0.35 }, punkt(a));
    else this.ton('feuer', { dauer: dauer + 0.2, gain: 0.15 }, punkt(a));
    // Feuer: ein fauchender Flammenstrahl aus einem Stück (bilderbuch.js, Folge strahl), am Ziel leckt er breit auseinander
    const fs = E.art === 'feuer' ? this._nimmFrei('strahl') : null, licht = fs ? this.licht(E.licht, 7) : null, blick = v3();
    if (fs) fs.U.kraft.value = 1.25;
    const rabe = !!E.oel; if (rabe) this._rabenStrom(a, b, dauer, st);   // Schwarzes Feuer: ein Schwarm brennender Raben, der Flammenstrahl nur noch dünn darin (ideenwurf.js)
    this.lauf((e, dt) => {
      const t = e.t, A = punkt(a), Bp = punkt(b), d = Bp.clone().sub(A), L = Math.max(0.1, d.length()); d.normalize();
      const lauf_ = Math.min(1, t / 0.12), k = glatt(t / 0.12) * (1 - glatt((t - dauer) / 0.15)), ende = A.clone().addScaledVector(d, L * lauf_);
      if (dt > 0 && E.art === 'blitz') {
        // straffer Hauptstrang, der alle 0,06 s neu einschlägt; dazwischen bleibt er immer wieder als Glas stehen und zerspringt
        if ((e.ha = (e.ha ?? 0) - dt) <= 0) { e.ha = 0.06; this._strahl(A, ende, { held, breite: 1.35 * st * k + 0.1, leben: 0.1, wild: Math.min(0.12, 0.45 / L), neu: [0] }); }
        if (zuf() < 0.4) this._strahl(A, ende, { held, breite: 0.5 * st * k + 0.1, leben: 0.08, wild: Math.min(0.2, 1.2 / L), neu: [0] });
        if (lauf_ >= 1 && t < dauer && (e.gl = (e.gl ?? 0) - dt) <= 0) { e.gl = 0.3; if (L > 1.8) this._glasblitz(A.clone().addScaledVector(d, Math.min(1, L * 0.4)), ende.clone(), { dick: 0.075 * st, n: 5, wild: Math.min(0.12, 0.5 / L), aeste: st > 1 ? 1 : 0, steht: 0.22, blitz: 0, kraft: 2.4 }); this._glasstern(ende.clone().addScaledVector(d, -0.05), 0.5 * st, { n: 4, steht: 0.2 }); }
        if (zuf() < 0.25 * k) this._rissStern(ende, 0.8 * st, 1, { breite: 0.8, leben: 0.12 });
        if (zuf() < 0.5) this._funkenB(ende, 2, { v1: 7, l1: 0.35 });
        if (zuf() < 0.15) this.blitzLicht(ende, E.lichtFunke, 12 * st, 10, 3.5);   // Review 3.3: Violett sparsam, Boden nicht fluten
      } else if (dt > 0 && E.art === 'gift') {
        // Gift: Gasstrom mit Tropfen, ohne Hitzeflimmern
        for (let i = 0; i < 2; i++) this._gas(A.clone().addScaledVector(d, zw(0.1, 0.4)), { v: d.clone().multiplyScalar(zw(11, 14)).add(v3(zw(-0.4, 0.4), zw(-0.2, 0.4), zw(-0.4, 0.4))), luft: 0.6, leben: L / 12 + 0.4, groesse: [0.06, 0.45 * st * k + 0.05], deck: 0.45, glut: 0.9, auftrieb: 0, ein: 0.03 });
        if (zuf() < 0.6) this.funken.setzen({ p: A.clone(), v: d.clone().multiplyScalar(16), leben: L / 16, farbe: E.funken, breite: 0.012, schwer: 0.1, luft: 0 });
      } else if (dt > 0) {
        if (fs) {
          fs.gruppe.position.copy(A); fs.gruppe.lookAt(blick.copy(A).add(d)); fs.U.deck.value = Math.min(1, k * 1.2);
          fs.form({ schweif: Math.min(4.5, L * lauf_ * 1.05 + 0.3), radius: (0.4 + Math.min(L, 5) * 0.05) * st * (0.4 + 0.6 * k) * (rabe ? 0.55 : 1) });
          // aus der Düse schießen brennende Ballen, die im Flug aufquellen und am Ziel verrauchen
          if (t < dauer) for (let i = this.anzahl(e, 'fb', (rabe ? 34 : 75) * k, dt); i > 0; i--) {
            const tempo = zw(12, 17), breit = 0.8;
            this.feuerballen.setzen({ p: A.clone().addScaledVector(d, zw(0.15, 0.5)), v: d.clone().multiplyScalar(tempo).add(v3(zw(-breit, breit), zw(-0.6, 0.9), zw(-breit, breit))), leben: Math.min(1.2, L / tempo * 1.25 + zw(0.12, 0.25)), groesse: [0.08, zw(0.32, 0.55) * st * (0.6 + Math.min(L, 9) * 0.07)], kraft: 1.15, von: zw(0.1, 0.22), auftrieb: 2.2, luft: 0.7, boden: this._bodenY(Bp.x, Bp.z, Bp.y) });
          }
          licht.setzen(blick.copy(A).addScaledVector(d, L * lauf_ * 0.6).add(v3(0, 0.4, 0)), 9 * k * (0.85 + 0.15 * Math.sin(t * 37) * Math.sin(t * 23)) * this.nachtF());
        } else for (let i = 0; i < 3; i++) this.ballen.setzen({ p: A.clone().addScaledVector(d, zw(0.05, 0.3)), v: d.clone().multiplyScalar(zw(12, 15)).add(v3(zw(-0.5, 0.5), zw(-0.2, 0.6), zw(-0.5, 0.5))), leben: L / 13 + zw(0.1, 0.35), groesse: [0.05, zw(0.35, 0.55) * st], deck: 0.85, farbe: E.rauchT, glut: 1.6, glutAb: 1.4, auftrieb: 0.4, luft: 0.4, ein: 0.02 });
        for (let i = 0; i < 2; i++) this.funken.setzen({ p: A.clone(), v: d.clone().multiplyScalar(zw(14, 20)).add(v3(zw(-1, 1), zw(-0.5, 1), zw(-1, 1))), leben: L / 16, farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.018, schwer: 0.2, luft: 0.3 });
        this.hitze(3, ende, 1.2, 0.6 * k);
      }
      if (dt > 0 && Math.floor(t / 0.25) !== e.k && t < dauer && lauf_ >= 1) { e.k = Math.floor(t / 0.25); this._prallKlein(ende, d, 0.5); }
      if (t > dauer + 0.16) { if (E.art === 'feuer') this.hitze(3, v3(), 0, 0); if (fs) { this.gib(fs); licht.aus(); } return false; }
    }, true);
  },
  _prallKlein(p, d, st) {
    const E = this.element, gegen = d.clone().negate();
    if (E.art === 'blitz') { this._bogen(p.clone(), p.clone().add(v3(zw(-0.4, 0.4), zw(-0.2, 0.4), zw(-0.4, 0.4))), { leben: 0.1, breite: 0.22 }); return; }
    if (E.art === 'wasser') { this._tropfenRegen(p, Math.round(12 * st), { richtung: gegen.clone().setY(0.4).normalize(), buendel: 0.45, v0: 1.5, v1: 4, l0: 0.3, l1: 0.6 }); return; }
    if (E.art === 'erde') { this._splitterRegen(p, 2, { richtung: gegen.clone().setY(0.4).normalize(), buendel: 0.5, v0: 1, v1: 3, g: 0.6 }); this._krumenRegen(p, Math.round(10 * st), { richtung: gegen, buendel: 0.45, v0: 1.5, v1: 4, l0: 0.3, l1: 0.6 }); return; }
    if (E.art === 'gift') for (let i = 0; i < 2; i++) this._gas(p.clone(), { v: gegen.clone().add(v3(zw(-0.6, 0.6), zw(0, 0.6), zw(-0.6, 0.6))).multiplyScalar(zw(0.6, 1.5)), leben: zw(0.6, 1), groesse: [0.06, 0.3], deck: 0.45, glut: 0.7, luft: 2, ein: 0.03 });
    this.funkenRegen(p, Math.round(12 * st), { richtung: gegen, buendel: 0.45, v0: 2, v1: 6, l0: 0.2, l1: 0.5, breite: 0.02, schwer: E.art === 'gift' ? 1.2 : 0.5 });
  },

  // Zone am Boden: liegt dauer s, r m. heil: Altgold-Kontur außen um die Element-Kontur, goldene Funken (Heiler)
  elementZone(m, r = 3, dauer = 4, { heil = false, kontur = true } = {}) {
    const E = this.element, b = m.clone();
    if (kontur) this._warn('kreis', { m: b, r, vor: 0.05, wirkt: dauer, ab: 0.4 });
    if (heil) this._warn('kreis', { m: b, r: r + 0.12, vor: 0.05, wirkt: dauer, ab: 0.4, farbe: HEILER.kontur });
    const randFl = [];
    if (E.art === 'gift') this._wolke(b, { r, dauer, wind: 0, n0: 10, dicht: 0.7, kontur: false });   // Kontur kommt aus der Kit-Warnung oben
    if (E.art === 'wasser') this._wasserZone(b, r, dauer);
    if (E.art === 'erde') this._erdZone(b, r, dauer);
    if (E.art === 'feuer') for (let i = 0, n = Math.max(3, Math.min(7, Math.round(r * 1.3))); i < n; i++) {
      const f = this._nimmFrei('flamme'); if (!f) break;
      const w = i / n * Math.PI * 2 + zw(-0.2, 0.2), x = b.x + Math.cos(w) * r, z = b.z + Math.sin(w) * r;
      f.gruppe.position.set(x, this._bodenY(x, z, b.y), z); f.U.kraft.value = 1.4; randFl.push(f);
    }
    const amRand = () => { const w = zuf() * 6.28, x = b.x + Math.cos(w) * r, z = b.z + Math.sin(w) * r; return v3(x, this._bodenY(x, z, b.y) + 0.05, z); };
    const innen = () => { const w = zuf() * 6.28, rr = Math.sqrt(zuf()) * r, x = b.x + Math.cos(w) * rr, z = b.z + Math.sin(w) * rr; return v3(x, this._bodenY(x, z, b.y) + 0.05, z); };
    this.lauf((e, dt) => {
      const t = e.t, k = glatt(t / 0.35) * (1 - glatt((t - dauer) / 0.4));
      if (dt > 0 && E.art === 'blitz' && Math.floor(t / 0.16) !== e.b && k > 0.3) { e.b = Math.floor(t / 0.16); const p = amRand(), q = innen(); this._strahl(p, q, { breite: 0.4, leben: 0.12, wild: 0.3, neu: [0] }); if (e.b % 3 === 0) this._figur(q, zw(0.6, 1.0), { dauer: 2.5, glut: 1.1, glutDauer: 0.6 }); }
      if (dt > 0 && E.art === 'feuer') {
        if (zuf() < 0.6 * k) this.funken.setzen({ p: amRand(), v: v3(zw(-0.2, 0.2), zw(1, 2.5), zw(-0.2, 0.2)), leben: zw(0.5, 1), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.016, schwer: -0.1, luft: 1 });
        if (zuf() < 0.2 * k) this.ballen.setzen({ p: amRand().add(v3(0, 0.2, 0)), v: v3(0, zw(0.4, 0.9), 0), leben: zw(0.8, 1.4), groesse: [0.1, 0.5], deck: 0.7, farbe: E.rauchT, glut: 0.6, glutAb: 2.5, auftrieb: 0.4, luft: 1.2 });
      }
      if (dt > 0 && heil) for (let i = 0; i < 2 * k; i++) this.funken.setzen({ p: innen(), v: v3(0, zw(0.6, 1.4), 0), leben: zw(0.6, 1.1), farbe: HEILER.funken, breite: 0.016, schwer: -0.05, luft: 0.6 });
      randFl.forEach((f, i) => f.form({ radius: 0.16, hoehe: (0.32 + 0.12 * Math.sin(t * 4 + i * 2.3)) * k + 0.01 }));
      if (t > dauer + 0.45) { randFl.forEach(f => this.gib(f)); return false; }
    }, true);
  },

  // Aura: das Element liegt dauer s am Körper (held = { folgen: Brust }), Held-Zeit, ohne aufgemalten Rand
  elementAura(held, dauer = 1, st = 1, { n = 3, boden = false } = {}) {
    this.lauf(e => {
      if (e.t > dauer || held?.weg) return false;
      const k = st * glatt(e.t / 0.25) * (1 - glatt((e.t - dauer + 0.35) / 0.35)), m = punkt(held);
      for (let i = 0; i < n; i++) this._hauch(koerper(m), k);
      if (boden && zuf() < 0.4 * k) this._hauch(m.clone().add(v3(zw(-0.4, 0.4), -1.25, zw(-0.4, 0.4))), k);
    });
  },

  // Schild aus dem Element: Bogen 0,95 m vor dem Helden (held = { folgen: Fuß }, vor = { folgen: Punkt 1 m vor ihm }), dauer s
  elementSchild(held, vor, dauer = 4, { r = 0.95, bogen = 0.85 } = {}) {
    const E = this.element, fl = [], R = r, B = bogen;
    let pl = null;   // Erde: Platten (stehen fest, sinken, wenn der Schild endet)
    const lage = () => { const m = punkt(held), v = punkt(vor); return { m, w: Math.atan2(v.x - m.x, v.z - m.z) }; };
    const bogenPunkt = (L, a, y = 0) => v3(L.m.x + Math.sin(L.w + a) * R, L.m.y + y, L.m.z + Math.cos(L.w + a) * R);
    if (E.art === 'feuer') { for (let i = 0; i < 5; i++) { const f = this._nimmFrei('flamme'); if (!f) break; f.U.kraft.value = 1.8; fl.push(f); } this.ton('feuer', { dauer, gain: 0.06 }, punkt(held)); }
    else if (E.art === 'gift') this.ton('zisch', { dauer, gain: 0.12 }, punkt(held));
    else if (E.art === 'wasser') this._wasserVorhang(lage, R, B, dauer, held);
    else if (E.art === 'erde') { pl = this._erdPlatten(lage, R, B, dauer); this.ton('fels', { gain: 0.2 }, punkt(held)); }
    else this.ton('knistern', { dauer, gain: 0.2 }, punkt(held));
    this.lauf(e => {
      const t = e.t, k = glatt(t / 0.2) * (1 - glatt((t - dauer + 0.35) / 0.35)), L = lage();
      fl.forEach((f, i) => { f.gruppe.position.copy(bogenPunkt(L, (i / Math.max(1, fl.length - 1) - 0.5) * 2 * B)); f.form({ radius: 0.2, hoehe: (0.55 + 0.25 * Math.sin(t * 4 + i * 1.7)) * k + 0.01 }); });
      if (E.art === 'gift' && zuf() < 0.7 * k) this._gas(bogenPunkt(L, zw(-B, B), zw(0.1, 0.4)), { b: this.ballenH, v: v3(0, zw(0.5, 1.1), 0), leben: zw(0.9, 1.4), groesse: [0.15, 0.5], deck: 0.38, glut: 0.7, auftrieb: 0.2, luft: 1.4, ein: 0.06 });
      if (E.art === 'feuer' && zuf() < 0.5 * k) this.ballenH.setzen({ p: bogenPunkt(L, zw(-B, B), 0.7), v: v3(0, zw(0.5, 1.0), 0), leben: zw(0.8, 1.4), groesse: [0.1, 0.45], deck: 0.8, farbe: E.rauchT, glut: 0.5, glutAb: 2.5, auftrieb: 0.5, luft: 1.2 });
      if (E.art === 'blitz' && Math.floor(t / 0.07) !== e.b && k > 0.2) { e.b = Math.floor(t / 0.07); const a1 = zw(-B, B), a2 = klemm(a1 + zw(-0.5, 0.5), -B, B); this.blitze.setzen(bogenPunkt(L, a1, zw(0.1, 1.6)), bogenPunkt(L, a2, zw(0.1, 1.6)), { leben: 0.09, breite: 0.45, wild: 0.35, neu: [0] }); }
      if (E.art === 'erde' && pl && zuf() < 0.5 * k) this.erd.krumenH.setzen({ p: bogenPunkt(L, zw(-B, B), zw(0.3, 1.2)), v: v3(0, -0.2, 0), leben: 0.6, farbe: E.funken, breite: 0.009, schwer: 1.5, luft: 0.4, streck: 0.02, boden: L.m.y });
      if (t > dauer || held?.weg) { fl.forEach(f => this.gib(f)); if (pl && held?.weg) this._erdSenken(pl); return false; }
    });
  },

  // Sammeln: das Element wird in einen Punkt gezogen (Ladeschuss, Fluchkugel), p = { folgen }, Held-Zeit
  elementSammeln(p, dauer = 1.2, st = 1, { farbe = null } = {}) {
    const E = this.element;
    const ziel = v3();
    this.lauf(e => {
      if (e.t > dauer || p?.weg) return false;
      ziel.copy(punkt(p));
      const k = st * (0.6 + 1.0 * e.t / dauer), w = zuf() * 6.28, q = ziel.clone().add(v3(Math.cos(w) * 0.7, zw(-0.4, 0.5), Math.sin(w) * 0.7));
      for (let i = 0; i < 2; i++) this._hauch(ziel.clone().add(v3(zw(-0.05, 0.05), zw(-0.05, 0.05), zw(-0.05, 0.05))), k);
      if (E.art === 'blitz') { if (zuf() < 0.5 * k) this.blitze.setzen(q, ziel.clone(), { leben: 0.08, breite: 0.3, wild: 0.3, neu: [0] }); }
      else if (E.art === 'gift' && !farbe) { if (zuf() < 0.6 * k) this._gas(q, { b: this.ballenH, v: v3(), ziel, sog: 10, leben: 0.6, groesse: [0.2, 0.05], deck: 0.5, glut: 0.8, auftrieb: 0, luft: 0.5, ein: 0.08 }); }
      else { const F = E.art === 'erde' && !farbe ? this.erd.krumenH : this.funkenH; for (let i = 0; i < 3 * k; i++) F.setzen({ p: q.clone(), v: v3(0, 0.2, 0), ziel, sog: 20, leben: 0.6, farbe: farbe ?? (zuf() < 0.4 ? E.glut : E.funken), breite: 0.018, schwer: 0, luft: 0.6, streck: 0.03 }); }
      if (farbe && E.art === 'blitz' && zuf() < 0.6) this.funkenH.setzen({ p: q.clone(), v: v3(0, 0.2, 0), ziel, sog: 20, leben: 0.6, farbe, breite: 0.016, schwer: 0, luft: 0.6 });
    });
  },

  // Mündung in den Kits: ohne Explosionsball, nur Funken, Ruß und ein Hauch des Elements (st 0,45–0,8)
  kitMuendung(s, d, st = 0.6) {
    const E = this.element;
    if (E.art === 'erde') {   // Erde: Krumen und Staub schießen aus der Mündung, keine Funken
      this._krumenRegen(s, Math.round(26 * st), { f: this.erd.krumenH, richtung: d, buendel: 0.8, v0: 5, v1: 12, l0: 0.2, l1: 0.5 });
      this._staubWolke(s, 2, { v: d.clone().multiplyScalar(2), b: this.ballenH, g: 0.4, deck: 0.4, l: 0.6 });
      for (let i = 0; i < 3; i++) this._hauch(s.clone().addScaledVector(d, 0.1), 1.2);
      this.ton('fels', { gain: 0.15 }, s);
      return;
    }
    this.funkenRegen(s, Math.round(26 * st), { h: true, richtung: d, buendel: 0.8, v0: 6, v1: 16, l0: 0.1, l1: 0.35, schwer: 0.2, breite: 0.018 });
    if (E.art === 'blitz') for (let i = 0; i < 2; i++) this._bogen(s.clone(), s.clone().addScaledVector(d, zw(0.3, 0.6)).add(v3(zw(-0.15, 0.15), zw(-0.15, 0.15), zw(-0.15, 0.15))), { leben: 0.08, breite: 0.3, held: true });
    else if (E.art === 'wasser') { this._tropfenRegen(s.clone().addScaledVector(d, 0.1), Math.round(24 * st), { f: this.tropfenH, richtung: d, buendel: 0.7, v0: 3, v1: 9, l0: 0.25, l1: 0.5 }); this._schaum(s.clone().addScaledVector(d, 0.2), 2, { b: this.ballenH, richtung: d, buendel: 0.7, v0: 1, v1: 3, g: 0.5 * st }); }
    else if (E.art === 'gift') for (let i = 0; i < 4 * st; i++) this._gas(s.clone().addScaledVector(d, zw(0.15, 0.5)), { b: this.ballenH, v: d.clone().multiplyScalar(zw(1, 3)).add(v3(zw(-0.3, 0.3), zw(0, 0.4), zw(-0.3, 0.3))), leben: zw(0.8, 1.4), groesse: [0.05, zw(0.18, 0.32) * st], deck: 0.5, glut: 0.6, auftrieb: 0.1, luft: 2, ein: 0.03 });
    else if (E.art === 'feuer') {   // Stichflamme: hinten dick, vorn spitz, danach zwei Rußwolken
      for (let i = 0; i < 4 + 4 * st; i++) this.feuerballen.setzen({ p: s.clone().addScaledVector(d, 0.05 + i * 0.07), v: d.clone().multiplyScalar(3 + i * 1.6).add(v3(zw(-0.5, 0.5), zw(-0.3, 0.6), zw(-0.5, 0.5))), groesse: [0.07, zw(0.2, 0.3) * (0.5 + 0.6 * st)], leben: zw(0.14, 0.26), kraft: 1.3, von: 0.04, luft: 7, auftrieb: 0.8 });
      for (let i = 0; i < 2; i++) this.ballenH.setzen({ p: s.clone().addScaledVector(d, 0.3 + i * 0.3), v: d.clone().multiplyScalar(zw(1, 2)).add(v3(0, 0.3, 0)), leben: zw(0.9, 1.4), groesse: [0.1, zw(0.35, 0.5) * (0.5 + 0.5 * st)], deck: 0.5, farbe: E.rauchT, glut: 1, glutAb: 3, auftrieb: 0.35, luft: 2, warte: 0.05 });
    } else for (let i = 0; i < 4 * st; i++) this.ballenH.setzen({ p: s.clone().addScaledVector(d, zw(0.15, 0.5)), v: d.clone().multiplyScalar(zw(1, 3)).add(v3(zw(-0.3, 0.3), zw(0, 0.4), zw(-0.3, 0.3))), leben: zw(0.8, 1.4), groesse: [0.05, zw(0.18, 0.32) * st], deck: 0.7, farbe: E.rauchT, glut: 0.4, glutAb: 4, auftrieb: 0.3, luft: 2 });
    for (let i = 0; i < 3; i++) this._hauch(s.clone().addScaledVector(d, 0.1), 1.2);
  },

  // Durchschuss (Schütze Q): Spur läuft mit 90 m/s die ganze Linie entlang und bleibt als Element-Faden kurz stehen. Welt-Zeit
  durchschuss(a, b, st = 1) {
    const E = this.element, d = b.clone().sub(a), L = d.length(); d.normalize();
    // Feuer und Blut: brennendes Band aus dem Klingen-Nachlauf, das hinter der Kugel aufreißt, dazu kleine Flammen und Glut
    // Wasser und Erde ziehen dasselbe Band in ihrem Stoff, dazu Tropfen oder Krumen (unten)
    if (E.art !== 'blitz' && E.art !== 'gift') this._kugelBand?.(a, b, 90, { st: 4.2 * st, leben: 0.85, glut: 1.1, doppel: true });
    if (E.art === 'feuer' || E.blutBand) {
      for (let x = 0.5; x < Math.min(L, 24); x += zw(0.7, 1.3)) {
        const p = a.clone().addScaledVector(d, x), w = x / 90;
        if (E.art === 'feuer') this.feuerballen.setzen({ p, v: v3(zw(-0.3, 0.3), zw(-0.2, 0.3), zw(-0.3, 0.3)).addScaledVector(d, zw(3, 7)), groesse: [0.04, zw(0.1, 0.18) * st], leben: zw(0.16, 0.3), kraft: 1.2, von: 0.05, luft: 4, auftrieb: 0.5, warte: w });
        this.bei(w, () => this.funken.setzen({ p: p.clone(), v: v3(zw(-0.6, 0.6), zw(0, 1), zw(-0.6, 0.6)).addScaledVector(d, zw(0, 3)), leben: zw(0.4, 0.9), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.016, schwer: 0.25, luft: 1.4 }));
      }
      return;
    }
    // wild: auf langen Bahnen flacher, sonst schlägt der Blitz meterhoch aus
    if (E.art === 'blitz') { this._strahl(a, b, { breite: 1.0 * st, leben: 0.32, wild: Math.min(0.18, 1.6 / L), neu: [0, 0.06, 0.14] }); this.blitzLicht(a, E.lichtFunke, 14, 8, 4); return; }
    for (let i = 0; i < 3; i++) this.funken.setzen({ p: a.clone(), v: d.clone().multiplyScalar(90), leben: L / 90, farbe: E.leuchtspur, breite: 0.022, schwer: 0, luft: 0, streck: 0.06 });
    let w0 = 0;
    this.lauf(e => {
      const w1 = Math.min(L, e.t * 90);
      for (let x = w0; x < w1; x += 0.35) {
        const p = a.clone().addScaledVector(d, x).add(v3(zw(-0.03, 0.03), zw(-0.03, 0.03), zw(-0.03, 0.03)));
        if (E.art === 'wasser') { for (let j = 0; j < 2; j++) this.tropfen.setzen({ p: p.clone(), v: v3(zw(-0.6, 0.6), zw(-0.2, 1), zw(-0.6, 0.6)), leben: zw(0.4, 0.8), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.25 ? 0.025 : 0.011, schwer: 1.7, luft: 0.6, streck: 0.04 }); continue; }
        if (E.art === 'erde') { this.erd.krumen.setzen({ p, v: d.clone().multiplyScalar(zw(1, 3)).add(v3(0, zw(0, 0.6), 0)), leben: zw(0.4, 0.8), farbe: zuf() < 0.3 ? E.glut : E.funken, breite: 0.016, schwer: 1.4, luft: 0.5, streck: 0.02, boden: this._bodenY(p.x, p.z, p.y) }); if (zuf() < 0.3) this._staubWolke(p, 1, { g: 0.25, deck: 0.35, l: 0.5 }); continue; }
        if (E.art === 'gift') this._gas(p, { v: v3(zw(-0.2, 0.2), zw(0, 0.3), zw(-0.2, 0.2)), leben: zw(0.7, 1.2), groesse: [0.06, 0.3 * st], deck: 0.55, glut: 0.9, luft: 1.5, ein: 0.03 });
        else this.ballen.setzen({ p, v: v3(zw(-0.1, 0.1), zw(0.1, 0.4), zw(-0.1, 0.1)), leben: zw(0.7, 1.3), groesse: [0.04, zw(0.16, 0.28) * st], deck: 0.8, farbe: E.rauchT, glut: 1.1, glutAb: 2.2, auftrieb: 0.3, luft: 1.4, ein: 0.02 });
        if (zuf() < 0.4) this.funken.setzen({ p, v: v3(zw(-0.5, 0.5), zw(0, 1), zw(-0.5, 0.5)), leben: zw(0.3, 0.6), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.014, schwer: 0.3, luft: 1 });
      }
      w0 = w1; if (w1 >= L) return false;
    }, true);
  },

  // Heilung (Heiler, Altgold, elementunabhängig): Funken steigen spiralig am Helden hoch (held = { folgen: Fuß }). Kein Licht
  heilFunken(held, st = 1, dauer = 0.9) {
    this.ton('pochen', {}, punkt(held));
    this.lauf(e => {
      if (e.t > dauer || held?.weg) return false;
      const m = punkt(held);
      for (let i = 0; i < 3 * st; i++) { const w = e.t * 8 + i * 2.1, h = (e.t * 1.8 + i * 0.3) % 1.9; this.funkenH.setzen({ p: m.clone().add(v3(Math.cos(w) * 0.5, h, Math.sin(w) * 0.5)), v: v3(-Math.sin(w) * 0.5, 1.1, Math.cos(w) * 0.5), leben: 0.5, farbe: HEILER.funken, breite: 0.013, schwer: -0.1, luft: 0.8 }); }
    });
  },
  // Leben fließt von a zum Helden (held = { folgen: Brust }); farbe: Altgold (Heiler) oder Blut (Hexer)
  lebenFluss(a, held, farbe = HEILER.funken, n = 10) {
    const ziel = punkt(held);
    for (let i = 0; i < n; i++) this.funkenH.setzen({ p: a.clone().add(v3(zw(-0.15, 0.15), zw(-0.15, 0.15), zw(-0.15, 0.15))), v: v3(zw(-1, 1), zw(0.5, 1.5), zw(-1, 1)), ziel, sog: 22, leben: 1.1, farbe, breite: 0.013, schwer: 0, luft: 0.8 });
  },
  // Befehl (Anführer): ein Puls des Elements läuft 0,6 s vom Boden durch den Körper (held = { folgen: Fuß })
  befehl(held, st = 1) {
    this.lauf(e => {
      if (e.t > 0.6) return false;
      const m = punkt(held), h = e.t / 0.6 * 1.9;
      for (let i = 0; i < 3; i++) { const w = zuf() * 6.28; this._hauch(m.clone().add(v3(Math.cos(w) * 0.32, h, Math.sin(w) * 0.32)), st); }
    });
  },
  // Einströmen (Heiler Wundnaht): Element und Altgold strömen aus dem Umkreis in die Brust (held = { folgen: Fuß })
  einstroemen(held, dauer = 1.2) {
    const E = this.element;
    this.lauf(e => {
      if (e.t > dauer) return false;
      const m = punkt(held), b = m.clone().add(v3(0, 1.15, 0)), w = zuf() * 6.28, r = zw(1.4, 2.4), q = m.clone().add(v3(Math.cos(w) * r, zw(0.05, 0.4), Math.sin(w) * r));
      if (E.art === 'blitz') { if (zuf() < 0.5) this.blitze.setzen(q, b, { leben: 0.12, breite: 0.45, wild: 0.25, neu: [0] }); }
      else for (let i = 0; i < 2; i++) (E.art === 'erde' ? this.erd.krumenH : this.funkenH).setzen({ p: q.clone(), v: v3(0, 0.5, 0), ziel: b, sog: 18, leben: 0.9, farbe: zuf() < 0.5 ? E.glut : E.funken, breite: 0.016, schwer: 0, luft: 0.6 });
      if (zuf() < 0.5) this.funkenH.setzen({ p: q.clone(), v: v3(0, 0.6, 0), ziel: b, sog: 14, leben: 1.0, farbe: HEILER.funken, breite: 0.012, schwer: 0, luft: 0.6 });
    });
  },
  // Geist (Verbergen, Schattenschritt): nur der Hauch an den Knochen bleibt sichtbar (held = { folgen: Brust }), Held-Zeit
  geist(held, dauer = 1) {
    this.lauf(e => { if (e.t > dauer || held?.weg) return false; const m = punkt(held); for (let i = 0; i < 4; i++) this._hauch(koerper(m, 1.1), 0.8); });
  },
  // Mal am Ziel (ziel = { folgen: Brust }): das Element hängt an ihm (Fluch, Blutung, Festnageln) oder über dem Kopf
  // (ueber 0,75: Herausfordern). blut: Blut tropft über dem Kopf (Hexer). Welt-Zeit
  fluchMal(ziel, dauer = 4, { blut = true, ueber = 0 } = {}) {
    this.lauf((e, dt) => {
      if (e.t > dauer || ziel?.weg) return false;
      if (dt <= 0) return;
      const m = punkt(ziel);
      if (ueber) { if (zuf() < 0.5) this._hauch(m.clone().add(v3(zw(-0.12, 0.12), ueber, zw(-0.12, 0.12))), 0.7); }
      else for (let i = 0; i < 2; i++) this._hauch(koerper(m), 0.9);
      if (blut && zuf() < 0.25) this.funken.setzen({ p: m.clone().add(v3(zw(-0.2, 0.2), 0.7, zw(-0.2, 0.2))), v: v3(0, 0.2, 0), leben: 0.6, farbe: BLUT, breite: 0.012, schwer: -0.05, luft: 1 });
    }, true);
  },
  // Hülle (Heiler Schutzwort): das Element kreist dauer s um ihn (held = { folgen: Fuß }), Altgold-Funken dazwischen
  huelle(held, dauer = 4) {
    this.ton('laden', { dauer: 0.5, gain: 0.15 }, punkt(held));
    this.lauf(e => {
      if (e.t > dauer || held?.weg) return false;
      const m = punkt(held), k = glatt(e.t / 0.3) * (1 - glatt((e.t - dauer + 0.3) / 0.3));
      for (let i = 0; i < 4; i++) { const w = e.t * 2.4 + i * 1.571 + zuf() * 0.4, h = 0.2 + ((e.t * 0.7 + i * 0.27) % 1) * 1.7; this._hauch(m.clone().add(v3(Math.cos(w) * 0.85, h, Math.sin(w) * 0.85)), k); }
      if (zuf() < 0.5 * k) this.funkenH.setzen({ p: m.clone().add(v3(Math.cos(e.t * 3) * 0.85, zw(0.2, 1.8), Math.sin(e.t * 3) * 0.85)), v: v3(0, 0.3, 0), leben: 0.5, farbe: HEILER.funken, breite: 0.01, schwer: 0, luft: 1 });
    });
  },
  // Wut-Ausbruch (Berserker Raserei): das Element bricht aus dem Körper (held = { folgen: Fuß }), nicht aus dem Boden
  // ton: false, wenn das Spiel den Ton aus einer Datei spielt (raserei)
  wutAusbruch(held, st = 1, { ton = true } = {}) {
    const E = this.element, m = punkt(held), b = m.clone().add(v3(0, 1.1, 0));
    if (ton) { this.ton('knurren', { dauer: 1.0, gain: 0.32 }, b); this.ton('druck', {}, b); }
    this.wackeln(6 * st, b); this.pulsen(st);
    if (E.art === 'blitz') for (let i = 0; i < 6; i++) this._bogen(koerper(b), koerper(b).add(v3(zw(-0.6, 0.6), zw(0, 0.6), zw(-0.6, 0.6))), { leben: 0.16, breite: 0.35, held: true });
    else if (E.art === 'wasser') {
      // Wasser bricht aus dem Körper: Tropfen und Klumpen nach allen Seiten, Schaum (Held-Zeit), Platsch
      this._tropfenRegen(b, Math.round(80 * st), { f: this.tropfenH, unten: -0.3, v0: 3, v1: 8, l0: 0.4, l1: 0.9 });
      this._wKlumpen(b, Math.round(20 * st), { f: this.tropfenH, unten: -0.2, v0: 2, v1: 6 });
      this._schaum(b, Math.round(6 * st), { b: this.ballenH, unten: -0.2, v0: 1.5, v1: 4, g: 0.9 });
      this.ton('platsch', { gross: 1, gain: 0.4 * st }, b);
    } else if (E.art === 'erde') {
      // Erde bricht aus dem Körper: Krumen nach allen Seiten, Staub (Held-Zeit), dumpfes Bersten
      this._krumenRegen(b, Math.round(70 * st), { f: this.erd.krumenH, unten: -0.3, v0: 3, v1: 8, l0: 0.4, l1: 0.9, breite: 0.024 });
      this._staubWolke(b, Math.round(5 * st), { b: this.ballenH, v: v3(0, 0.3, 0), g: 0.8, deck: 0.45 });
      this.ton('bersten', { gain: 0.35 * st }, b);
    } else {
      this.funkenRegen(b, Math.round(40 * st), { h: true, unten: -0.3, v0: 3, v1: 9, l0: 0.3, l1: 0.8, breite: 0.024, schwer: 0.4 });
      for (let i = 0; i < 10 * st; i++) { const d = v3(zw(-1, 1), zw(-0.2, 0.8), zw(-1, 1)).normalize(); this.ballenH.setzen({ p: koerper(b), v: d.multiplyScalar(zw(1.5, 4)), leben: zw(0.6, 1.1), groesse: [0.1, zw(0.35, 0.6)], deck: 0.8, farbe: E.rauchT, glut: 0.9, glutAb: 2.5, auftrieb: 0.4, luft: 2.5 }); }
    }
  },
};
