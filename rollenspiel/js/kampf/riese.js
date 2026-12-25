// Gerüst für große Gegner auf mehreren Beinen: alles, was sie gemeinsam haben. Der einzelne Gegner (brueckenbrecher.js, kanonentraeger.js)
// bringt Werte, Zustände, Schwachstellen, Angriffe und Kurven mit. Hier liegen:
//   Ziele je Schwachstelle (kampf/ziele.js), Collider an den Knoten, Leiste oben, Treffer mit Gast-Vorhersage, abreißende Teile,
//   Gang mit gesetzten Füßen (Zwei-Glieder-IK, zwei oder vier Beine, Hände können frei greifen; W.gross streckt die Schritte, W.trab: ab welchem Tempo je zwei Glieder zusammen gehen), Stand für die Gäste.
// Rechnen: allein oder Gastgeber; Gäste zeigen den Stand (gb, netz/gegnernetz.js) und schicken ihre Treffer als Aktion mit gb.
// Modell: starre Teile in einem Knotenbaum, Namen mit Vorsatz (bb_, kt_); Blick nach +z, Wurzel am Boden, <vorsatz>koerper bewegt sich.
// marker.boss: { art, p, blick, feld: { x0, x1, z0, z1 }, wach (m), rand (m um das Feld, in dem er wach wird), boden (feste Höhe, z. B. auf einer Brücke; sonst karte.hoehe),
//   nach + pause (kommt erst, wenn Gruppe i der Insel besiegt ist), sperrt (Gruppe, die so lange liegen bleibt), ausloeser }
import * as T from 'drei';
import { R, GRUPPE_GEGNER } from '../physik.js?v=n0.122';
import * as toene from './toene_datei.js?v=n0.122';
import { trefferGlut } from './verkohlen.js?v=n0.122';
import { lebenEinmal } from './teiltreffer.js?v=n0.122';
import { fussNick, fussHoch } from './riesenpose.js?v=n0.122';
import { grosserKleiner } from '../figuren56.js?v=n0.122';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const r2 = x => +(+x).toFixed(2);
export const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
export const glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const X = V(1, 0, 0), HOCH = V(0, 1, 0);
// Drehung, bei der −y entlang v zeigt
const entlang = v => { const y = v.clone().normalize().negate(), z = V().crossVectors(X, y); if (z.lengthSq() < 0.02) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); };

export class Riese {
  // art: { W (Werte), zustaende, teile, vorsatz, modell, glanz: { schluessel: Knoten }, huelle: RegExp der Werkstoffe, punkte: HTML der Leiste }
  constructor({ szene, welt, gegner, effekte, marker, hoehe }, art) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe, artDaten: art, W: art.W, M: marker });
    this.fx = effekte;               // start.js: Effekte ohne Netz-Spiegel (jeder zeichnet seine Schritte und Warnzeichen selbst)
    this.start = V(...marker.p); this.startBlick = marker.blick ?? 0;
    this.feld = marker.feld; this.ausloeser = marker.ausloeser || [];
    this.netz = null; this.element = () => null;   // start.js: GegnerNetz, eigenes Element
    this.spieler = 1; this.handles = new Map(); this.liste = []; this.alle = []; this.gruppen = {};
    this.ev = [];                    // Töne für die Gäste (reisen im Stand)
    this.p = this.start.clone(); this.pAlt = this.p.clone(); this.blick = this.startBlick; this.v = V(); this.vGlatt = V(); this.uhr = 0;
    // Diese Gruppe der Insel bleibt liegen, bis er gefallen ist. Wer an allem vorbeiläuft (seine eigene Vorgruppe steht noch), trifft sie wie immer
    const G = marker.sperrt != null ? gegner.gruppen[marker.sperrt] : null; if (G) G.sperre = () => !this.besiegt && (this.kampf || !this.uebergangen);
  }

  async laden(loader) {
    const A = this.artDaten, s = (await loader.loadAsync(A.modell)).scene, N = this.N = {};
    this.obj = s; await grosserKleiner(s);
    s.traverse(o => { if (o.name.startsWith(A.vorsatz)) N[o.name.slice(A.vorsatz.length)] = o; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.szene.add(s);
    // Leuchtende Werkstoffe je Teil eigen, damit sie einzeln dimmen; Hüllen glühen bei Treffern
    this.glanz = {};
    for (const [n, k] of Object.entries(A.glanz)) {
      const l = this.glanz[n] = [];
      N[k]?.traverse(o => { if (o.isMesh && o.material.emissive && o.material.emissive.r + o.material.emissive.g + o.material.emissive.b > 0.01) { const m = o.material = o.material.clone(); o.castShadow = false; l.push({ m, basis: m.emissive.clone(), st: m.emissiveIntensity ?? 1 }); } });
    }
    this.huelle = []; const da = new Set();
    s.traverse(o => { if (o.isMesh && !da.has(o.material) && A.huelle.test(o.material.name)) { da.add(o.material); o.material.emissive ||= new T.Color(); this.huelle.push(trefferGlut(o.material)); } });
    this.ruheLage = {};
    for (const n of A.lose || []) this.ruheLage[n] = { eltern: N[n].parent, p: N[n].position.clone(), q: N[n].quaternion.clone() };
    this.zieleBauen(); this.coll = []; this.colliderBauen(); this.leisteBauen(); this.glieder = this.gliederBauen(); this.warnBauen();
    this.zuruecksetzen(true);
    return this;
  }

  // ---------- Ziele, Collider, Leiste ----------
  zieleBauen() {
    const w = { standhaft: true, titel: this.W.titel, xp: 0, boss: true, leben: this.W.leben }; this.ziel = {};
    for (const [n, radius] of Object.entries(this.artDaten.teile)) this.alle.push(this.ziel[n] = { name: n, gruppe: this, art: this.M.art, w, p: V(), rumpf: V(), kopf: V(), radius, tot: false, leuchten: 0, wert: 1, voll: 1 });
  }
  // Kapsel (a bis b) oder Kugel (nur a) an einem Knoten, gehört zu einer Schwachstelle; ohne Körper, jedes Bild nachgeführt
  form(ziel, knoten, r, a, b = null, wenn = null) {
    const d = { ziel, knoten, r, a: V(...a), b: b && V(...b), wenn }, desc = (b ? R.ColliderDesc.capsule(d.a.distanceTo(d.b) / 2, r) : R.ColliderDesc.ball(r)).setTranslation(0, -60, 0).setCollisionGroups(GRUPPE_GEGNER);
    d.c = this.welt.createCollider(desc); this.handles.set(d.c.handle, { puppe: this.ziel[ziel], teil: 'rumpf' }); this.coll.push(d);
  }
  colliderNachfuehren() {
    const A = V(), B = V(), q = new T.Quaternion();
    for (const d of this.coll) {
      const an = !this.tot && !this.ziel[d.ziel].tot && this.sichtbar && (!d.wenn || d.wenn());
      d.c.setEnabled(an); if (!an) continue;
      d.knoten.localToWorld(A.copy(d.a));
      if (d.b) {
        d.knoten.localToWorld(B.copy(d.b)); const m = A.clone().add(B).multiplyScalar(0.5); q.setFromUnitVectors(HOCH, B.sub(A).normalize());
        d.c.setTranslation({ x: m.x, y: m.y, z: m.z }); d.c.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      } else d.c.setTranslation({ x: A.x, y: A.y, z: A.z });
    }
  }
  leisteBauen() {
    const d = this.leiste = document.createElement('div'); d.id = 'bossleiste';
    d.innerHTML = `<span>${this.W.titel}</span><b><i class="nach"></i><i class="wert"></i><em></em></b><div class="punkte">${this.artDaten.punkte}</div>`;
    document.body.appendChild(d); this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach'); this.punkte = [...d.querySelectorAll('q')]; this.anzeige = this.nach = 1;
  }

  // ---------- Zurücksetzen und Hilfen ----------
  zuruecksetzen(erst = false) {
    this.leben = this.lebenMax = this.W.leben * (1 + this.W.mehrSpieler * Math.max(0, this.spieler - 1)); this.anzeige = this.nach = 1; this.gruppen = {};
    Object.assign(this, { zustand: 'ruht', zt: 0, phase2: false, tot: false, kampf: false, fernT: 0, totT: 0, wachT: 0, langsamBis: 0, offenBis: 0, nassBis: 0, zielH: null, zielP: null, letzterStand: erst ? this.letzterStand : null });
    this.p.copy(this.start); this.pAlt.copy(this.p); this.blick = this.startBlick; this.v.set(0, 0, 0); this.vGlatt.set(0, 0, 0);
    for (const z of this.alle) { z.tot = false; z.leuchten = 0; }
    for (const [n, r] of Object.entries(this.ruheLage)) { const k = this.N[n]; if (k.parent !== r.eltern) r.eltern.add(k); k.position.copy(r.p); k.quaternion.copy(r.q); k.userData.fall = null; k.visible = true; }
    for (const g of this.glieder) { this.heim(g, g.p); g.von.copy(g.p); g.nach.copy(g.p); g.t = 1; }
    this.leiste.classList.remove('an'); this.neu?.(); this.haltung.neu(); this.posieren(0);
  }
  // Er schläft noch, weil die Gruppe vor ihm nicht besiegt ist
  get uebergangen() { return this.zustand === 'ruht' && this.M.nach != null && this.gegner.gruppen[this.M.nach]?.zustand !== 'besiegt'; }
  get besiegt() { return this.tot || this.zustand === 'fertig'; }
  get gast() { return this.netz?.rolle === 'gast'; }
  get sichtbar() { return this.zustand !== 'fertig'; }
  // Schon früher besiegt (grosse.js): er kommt nicht wieder
  endzustand() { this.tot = true; this.zustand = 'fertig'; for (const z of this.alle) z.tot = true; this.liste = []; this.obj.visible = false; this.colliderNachfuehren(); }
  boden(x, z) { return this.M.boden ?? this.hoehe(x, z); }
  vorn(b = this.blick) { return V(Math.sin(b), 0, Math.cos(b)); }
  welt2(lx, lz, b = this.blick, p = this.p) { const c = Math.cos(b), s = Math.sin(b); return V(p.x + lx * c + lz * s, p.y, p.z - lx * s + lz * c); }
  imFeld(x, z, rand = 0) { const F = this.feld; return x > F.x0 + rand && x < F.x1 - rand && z > F.z0 + rand && z < F.z1 - rand; }
  setze(z, t = 0) { if (this.zustand !== z) { this.zustand = z; this.zt = t; } }
  ab(h) { return Math.hypot(h.fuss.x - this.p.x, h.fuss.z - this.p.z); }
  zu(p) { return Math.atan2(p.x - this.p.x, p.z - this.p.z); }
  melden(text, unter = '') { this.gegner.meldung = { text, unter }; }
  ton(n, o = {}) {
    toene.spiele(n, { p: this.p, ...o }); const p = o.p;
    if (!this.gast && this.netz?.rolle === 'wirt') this.ev.push([n, r2(o.pegel ?? 1), r2(o.tief ?? 0), ...(p ? [r2(p.x), r2(p.y), r2(p.z)] : [])]);
  }
  helden(ctx) { return this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }]; }
  treffen(h, schaden, richtung, wucht) { this.gegner.beiTreffer?.({ schaden: Math.round(schaden * (0.9 + Math.random() * 0.2)), richtung: richtung.clone().setY(0).normalize(), wucht, schwer: true, von: null, ziel: h.id ?? null }); }
  amBoden(h) { return h.fuss.y - this.boden(h.fuss.x, h.fuss.z) < 0.45; }
  // Wer auf Schutt, Treppe oder Beckenrand steht, ist nicht sicher: bis zur Höhe W.greift treffen ihn Hieb, Strahl und Regen. Ein Sprung (die Höhe ändert sich) weicht weiter aus.
  stehtStill(h) { return this.uhr - (this.steh?.get(h.id ?? 'ich')?.seit ?? this.uhr) > 0.12; }
  stehenMerken(H) { this.steh ||= new Map(); for (const h of H) { const k = h.id ?? 'ich', s = this.steh.get(k); if (!s || Math.abs(h.fuss.y - s.y) > 0.02) this.steh.set(k, { y: h.fuss.y, seit: this.uhr }); } }
  stehtErhoeht(h) { return h.fuss.y - this.boden(h.fuss.x, h.fuss.z) < (this.W.greift ?? 0) && this.stehtStill(h); }
  // alle Helden im Kreis treffen, vom Mittelpunkt weg
  kreis(o, r, schaden, wucht, lebend, schub = null) {
    let n = 0; for (const h of lebend) if (Math.hypot(h.fuss.x - o.x, h.fuss.z - o.z) < r + 0.3 && (this.amBoden(h) || this.stehtErhoeht(h))) { n++; this.treffen(h, schaden, V(h.fuss.x - o.x, 0, h.fuss.z - o.z).add(schub || V()), wucht); } return n;
  }
  // alle Helden in einem Streifen ab a in Richtung r (halbe Breite b); schon Getroffene merkt sich set
  streifen(a, r, laenge, b, schaden, wucht, lebend, set = null, hoch = 2.2) {
    for (const h of lebend) {
      const k = h.id ?? 'ich', dx = h.fuss.x - a.x, dz = h.fuss.z - a.z, l = dx * r.x + dz * r.z, q = dx * r.z - dz * r.x; if (set?.has(k) || l < -0.3 || l > laenge || Math.abs(q) > b + 0.25 || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > hoch && !this.stehtErhoeht(h)) continue;
      set?.add(k); this.treffen(h, schaden, r.clone().multiplyScalar(1.2).add(V(r.z * Math.sign(q), 0, -r.x * Math.sign(q))), wucht);
    }
  }
  // Druckwelle am Boden: Ring läuft von rA mit tempo nach außen, wer springt, ist sicher. ring = { mitte, getroffen }
  welle(ring, r, breite, schaden, wucht, lebend) {
    for (const h of lebend) {
      const k = h.id ?? 'ich', dx = h.fuss.x - ring.mitte.x, dz = h.fuss.z - ring.mitte.z; if (ring.getroffen.has(k) || Math.abs(Math.hypot(dx, dz) - r) > breite / 2 + 0.3 || !this.amBoden(h)) continue;
      ring.getroffen.add(k); this.treffen(h, schaden, V(dx, 0, dz), wucht);
    }
  }
  staub(p, n = 8, groesse = 1.4, farbe = '#8f8474') { this.fx.rauch?.(p.clone().setY(p.y + 0.25), { n, farbe, groesse, dauer: 1.5, tempo: 2 }); }
  wackeln(p, w, weit = 18) { const k = this.gegner._helden?.[0]?.fuss; if (!k || k.distanceTo(p) < weit) this.fx.wucht?.({ wackeln: w }); }

  // ---------- Je Schritt (vor welt.step) ----------
  bewegen(dt, ctx) {
    if (!this.obj || this.zustand === 'fertig') return;
    this.uhr += dt; this.pAlt.copy(this.p);
    if (this.gast) this.folgen(dt); else this.rechnen(dt, ctx);
    if (dt > 0) { this.v.copy(this.p).sub(this.pAlt).divideScalar(dt); if (this.v.lengthSq() < 900) this.vGlatt.lerp(this.v, Math.min(1, dt * 6)); }
    this.posieren(dt); this.colliderNachfuehren(); this.zieleNachfuehren(); this.liste = this.sichtbar ? this.alle.filter(z => !z.tot && !z.zu) : [];
  }
  rechnen(dt, ctx) {
    const H = this.helden(ctx), lebend = H.filter(h => !h.tot); this.spielerZahl(H.length); this.zt += dt; this.stehenMerken(H);
    if (this.zustand === 'tot') return;
    if (this.zustand === 'ruht') {
      const M = this.M, G = M.nach != null ? this.gegner.gruppen[M.nach] : null; if (G && G.zustand !== 'besiegt') { this.wachT = 0; return; }
      if ((this.wachT += dt) < (M.pause ?? 0)) return;
      if (lebend.some(h => this.ausloeser.some(a => Math.hypot(h.fuss.x - a.p[0], h.fuss.z - a.p[2]) < a.r && Math.abs(h.fuss.y - a.p[1]) < 5) || (this.imFeld(h.fuss.x, h.fuss.z, -(M.rand ?? 1)) && this.ab(h) < (M.wach ?? 15)))) this.erwachen(); else return;
    }
    // zurück: alle gefallen (2,5 s) oder alle weit weg (6 s)
    if (!lebend.length) { if ((this.totT += dt) > 2.5) { this.zuruecksetzen(); this.melden(this.W.titel, this.W.ruht || 'ruht wieder'); } return; }
    this.totT = 0;
    if (lebend.every(h => !this.imFeld(h.fuss.x, h.fuss.z, -14))) { if ((this.fernT += dt) > 6) { this.zuruecksetzen(); return; } } else this.fernT = 0;
    // Ziel: der nächste lebende Held; bleibt, solange kein anderer deutlich näher ist
    const alt = this.zielH && lebend.find(h => h.id === this.zielH.id), nah = lebend.reduce((a, b) => (this.ab(a) <= this.ab(b) ? a : b)), ziel = this.zielH = !alt || this.ab(nah) < this.ab(alt) - 4 ? nah : alt;
    this.zielP = ziel.fuss; this.denken(dt, { lebend, ziel, d: this.ab(ziel), winkel: wd(this.zu(ziel.fuss), this.blick) });
  }
  drehen(dt, soll, faktor = 1) { const m = this.W.drehen * faktor * dt; this.blick += klemm(wd(soll, this.blick), -m, m); }
  // ein Stück in Richtung r gehen, am Rand des Felds je Achse gleiten (nach innen geht es immer)
  schieben(vor, rx, rz = rx) {
    const F = this.feld, gut = (neu, alt, a, b) => (neu > a && neu < b) || Math.abs(neu - (a + b) / 2) < Math.abs(alt - (a + b) / 2);
    if (gut(this.p.x + vor.x, this.p.x, F.x0 + rx, F.x1 - rx)) this.p.x += vor.x; if (gut(this.p.z + vor.z, this.p.z, F.z0 + rz, F.z1 - rz)) this.p.z += vor.z; this.p.y = this.boden(this.p.x, this.p.z);
  }
  spielerZahl(n) { if (n === this.spieler) return; const a = this.leben / this.lebenMax; this.spieler = n; this.lebenMax = this.W.leben * (1 + this.W.mehrSpieler * Math.max(0, n - 1)); this.leben = a * this.lebenMax; }

  // ---------- Treffer (Ziele-Schnittstelle) ----------
  schaden(z, n, info = {}) { return this.gast ? this.gastAktion('schaden', z, [n, info]) : this.schadenRechnen(z, n, info, this.element()); }
  betaeuben(z, s, boss) { if (this.gast) return this.gastAktion('betaeuben', z, [s, boss]); if (!this.tot && s >= 1) this.beiBlitz?.(z, s); }
  nass(z, dauer, faktor) { if (this.gast) return this.gastAktion('nass', z, [dauer, faktor]); if (dauer > 0 && !this.tot) { this.beiWasser?.(z); this.nassBis = this.uhr + (this.W.nass ?? 6); } }
  versenken(z, tief, dauer) { if (this.gast) return this.gastAktion('versenken', z, [tief, dauer]); if (tief > 0 && !this.tot) this.festhalten?.(); }
  halten(z, s) { if (this.gast) return this.gastAktion('halten', z, [s]); if (!this.tot) this.festhalten?.(); }
  langsam(z, dauer) { if (this.gast) return this.gastAktion('langsam', z, [dauer]); this.langsamBis = Math.max(this.langsamBis, this.uhr + dauer); }
  stoss() {} zug() {} schub() {} hoch() {}
  // Gast: Treffer sofort zeigen, beim Gastgeber anwenden (gegnernetz.aktionNehmen → aktion)
  gastAktion(m, z, args) {
    const N = this.netz; if (!N?.packen || this.tot) return null;
    N.aktionen.push({ gb: 1, m, z: z.name, l: N.packen(args), e: this.element() }); if (m !== 'schaden') return null;
    const [n, info = {}] = args, xp = this.lebenAb(z, n, info, this.element(), true); this.leben -= xp; this.vorhersage = { leben: this.leben, bis: performance.now() + 900 };
    z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1); return { xp };
  }
  aktion(a) {
    const z = this.ziel[a.z]; if (!z || !['schaden', 'betaeuben', 'nass', 'versenken', 'halten', 'langsam'].includes(a.m)) return;
    const l = this.netz.auspacken(a.l); if (a.m === 'schaden') this.schadenRechnen(z, l[0], l[1] || {}, a.e); else this[a.m](z, ...l);
  }
  // was vom Leben abgeht: teilSchaden(z, n, info, element) → [Leben, Wert der Stelle] rechnet der Gegner
  lebenAb(z, n, info, element, vorher) {
    const [leben, wert] = this.teilSchaden(z, n, info, element, info.art === 'gift' || (info.art === 'brand' && element === 'gift')); if (!vorher) z.wert -= wert;
    return lebenEinmal(this.gruppen, z.name, n, info.art, leben, this.uhr);
  }
  schadenRechnen(z, n, info, element) {
    if (this.tot || z.tot || this.unverwundbar) return null;
    const leben = this.lebenAb(z, n, info, element, false), echt = Math.min(leben, Math.max(0, this.leben)); z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1); this.leben -= leben; this.beiSchaden?.(z, leben, info);
    if (z.wert <= 0 && !z.tot) this.bricht(z, element);
    return this.pruefen() ? { xp: echt + this.W.xp, besiegt: true } : { xp: echt };
  }
  // nach jedem Verlust: Tod oder zweite Hälfte
  pruefen() {
    if (this.tot) return true;
    if (this.leben <= 0) { this.leben = 0; this.tot = true; this.setze('tot'); for (const z of this.alle) z.tot = true; this.sterben(); return true; }
    if (!this.phase2 && this.leben <= this.lebenMax * (this.W.zweite ?? 0.5)) { this.phase2 = true; this.phaseZwei(); }
    return false;
  }

  // ---------- Abreißende Teile ----------
  // Teil n löst sich, kippt in Richtung r (waagrecht) um kipp rad und landet weite m weiter, sein Ursprung dann hoch m über dem Boden;
  // fort: er fliegt über den Rand des Felds und ist danach weg
  abfallen(n, r, kipp, weite, hoch, { ton = 'einschlag_stein', bogen = 0.25, dreh = 0, fort = false, flach = false } = {}) {
    const k = this.N[n]; if (k.userData.fall) return; this.szene.attach(k);
    const von = k.position.clone(), q0 = k.quaternion.clone(), nach = von.clone().addScaledVector(r, weite); nach.y = this.boden(nach.x, nach.z) + hoch;
    const q1 = new T.Quaternion().setFromAxisAngle(HOCH, dreh).multiply(new T.Quaternion().setFromAxisAngle(V(r.z, 0, -r.x).normalize(), kipp)).multiply(q0);
    if (flach) { const a = (flach.isVector3 ? flach : X).clone().applyQuaternion(q1), b = a.clone().setY(0).normalize(); q1.premultiply(new T.Quaternion().setFromUnitVectors(a, b)); }   // langes Teil (Achse x oder die genannte) liegt am Ende waagrecht
    k.userData.fall = { von, nach, q0, q1, t: 0, dauer: klemm(Math.sqrt(Math.max(0.1, von.y - nach.y) / 4.9), 0.3, 1.1), ton, bogen, fort };
  }
  fallen(dt) {
    for (const n in this.ruheLage) {
      const k = this.N[n], f = k.userData.fall; if (!f || f.liegt) continue;
      f.t += dt / f.dauer; const u = Math.min(1, f.t), w = f.t < 1 ? 0 : f.t - 1, prall = w > 0 ? Math.abs(Math.sin(w * 7)) * 0.12 * Math.exp(-w * 3.4) : 0;
      k.position.lerpVectors(f.von, f.nach, u); k.position.y = f.von.y + (f.nach.y - f.von.y) * u * u + Math.sin(Math.PI * u) * f.bogen + prall; k.quaternion.slerpQuaternions(f.q0, f.q1, u ** 1.4);
      if (f.fort) { if (f.t >= 1) { f.liegt = true; k.visible = false; } continue; }   // über den Rand des Felds: weg
      if (f.t >= 1 && !f.da) { f.da = true; this.staub(k.position, 8, 1.2); toene.spiele(f.ton, { p: k.position, pegel: 0.9, tief: 3 }); this.wackeln(k.position, 6); }
      if (f.t > 2.2) f.liegt = true;
    }
  }

  // ---------- Stand für die Gäste und Übernahme ----------
  stand() {
    const e = { s: this.artDaten.zustaende.indexOf(this.zustand), t: r2(this.zt), p: [r2(this.p.x), r2(this.p.y), r2(this.p.z)], b: r2(this.blick), l: Math.round(this.leben), lm: Math.round(this.lebenMax),
      k: this.alle.map(z => (z.tot ? 0 : Math.max(1, Math.round(z.wert / z.voll * 100)))), f: (this.phase2 ? 1 : 0) | (this.kampf ? 2 : 0) | (this.offenBis > this.uhr ? 4 : 0) | (this.nassBis > this.uhr ? 8 : 0), ...this.standMehr() };
    if (this.ev.length) { e.e = this.ev; this.ev = []; }
    return e;
  }
  standNehmen(e) {
    this.letzterStand = e; e._neu = true;
    for (const t of e.e || []) toene.spiele(t[0], { p: t[3] != null ? V(t[3], t[4], t[5]) : this.p, pegel: t[1], tief: t[2] });
  }
  folgen(dt) {
    const e = this.letzterStand; if (!e) return;
    if (e._neu) {
      e._neu = false; const z = this.artDaten.zustaende[e.s] || 'ruht';
      if (this.kampf && !(e.f & 2) && z === 'ruht') { this.zuruecksetzen(true); }
      if (z !== this.zustand || Math.abs(e.t - this.zt) > 0.25) { this.zustand = z; this.zt = e.t; }
      this.kampf = !!(e.f & 2); this.phase2 = !!(e.f & 1); this.offenBis = e.f & 4 ? this.uhr + 0.5 : 0; this.nassBis = e.f & 8 ? this.uhr + 0.5 : 0;
      this.alle.forEach((q, i) => { const w = e.k[i]; q.wert = w / 100 * q.voll; if (w === 0 && !q.tot && z !== 'tot') this.gastBricht?.(q); q.tot = w === 0; });
      const v = this.vorhersage; this.lebenMax = e.lm; this.leben = v && performance.now() < v.bis ? Math.min(e.l, v.leben) : e.l;
      if (z === 'tot' && !this.tot) { this.tot = true; this.gastTot?.(); }
      this.standLesen(e); this.sollP = V(...e.p); this.sollB = e.b;
    } else this.zt += dt;
    if (this.sollP) { if (this.p.distanceToSquared(this.sollP) > 36) this.p.copy(this.sollP); this.p.lerp(this.sollP, Math.min(1, dt * 10)); this.blick += wd(this.sollB, this.blick) * Math.min(1, dt * 10); }
  }

  // ---------- Glieder: Füße setzen Schritte, Hände können frei greifen ----------
  // { n (Name), o, u, f (Knoten), l1, l2 (fehlen sie, gilt die Ruhelage des Modells, auch wenn das Glied dort schräg liegt), heim [x, z], sohle (Gelenk über dem Boden), pol [x, y, z] (wohin Knie oder Ellbogen zeigt), vorn, hand ('l' | 'r') }
  glied(o) {
    const N = this.N, U = N[o.n + '_u'].position, F = N[o.fuss].position; if (!o.l1) o = { ...o, l1: U.length(), l2: F.length(), ruheO: entlang(U).invert(), ruheU: entlang(F).invert() };
    return { ...o, o: N[o.n + '_o'], u: N[o.n + '_u'], f: N[o.fuss], sitz: N[o.n + '_o'].position.clone(), pol: V(...o.pol), p: V(), von: V(), nach: V(), t: 1, dauer: 0.5, seite: Math.sign(o.heim[0]) };
  }
  heim(g, aus = V(), vor = null) { const q = this.welt2(...g.heim); if (vor) q.add(vor); return aus.set(q.x, this.boden(q.x, q.z), q.z); }
  schritte(dt) { this.gang(dt, true); }
  gang(dt, neu, schnell = 1) {
    const gr = this.W.gross ?? 1, tempo = this.vGlatt.length() / gr, G = this.glieder, dauer = klemm(0.95 / (0.8 + tempo * 0.75), 0.2, 0.75) * Math.sqrt(gr) / schnell; let hub = 0, schwer = 0;
    for (const g of G) {
      if (g.frei > 0.95) { this.heim(g, g.p); g.t = 1; continue; }   // die freie Hand setzt danach wieder an ihrem Platz auf
      const q = this.heim(g, V()); if (Math.hypot(q.x - g.p.x, q.z - g.p.z) > 2.8 * gr) { g.p.copy(q); g.t = 1; }   // versetzt (Gast, neuer Anlauf): Fuß gleich an seinen Platz
      if (g.t >= 1) continue;
      g.t = Math.min(1, g.t + dt / g.dauer); if (g.t < 0) continue; g.p.lerpVectors(g.von, g.nach, glatt(g.t)); g.p.y += fussHoch(g.t) * (0.26 + Math.min(0.5, tempo * 0.07)) * gr; hub += Math.sin(Math.PI * g.t) / 2; schwer -= g.seite * Math.sin(Math.PI * g.t) / 2;
      if (g.t >= 1) { g.p.copy(g.nach); this.haltung.tritt(g.seite, 0.4 + Math.min(0.7, tempo * 0.1), g.vorn); this.tritt(g, tempo); }
    }
    this.hub = hub; this.schwer = schwer;
    if (!neu) return;
    // nächster Schritt: wer am weitesten von seinem (vorausgesagten) Platz steht. Auf vier Beinen gehen im Trab je zwei schräg gegenüber
    // zusammen, das hintere etwas später; langsam setzt er ein Glied nach dem anderen
    if (G.some(g => g.t < 1)) return;
    const vor = this.vGlatt.clone().multiplyScalar(dauer * 1.45), vorH = vor.clone().multiplyScalar(1.35), trab = G.length > 2 && tempo > (this.W.trab ?? 0.9), weit = (0.34 + Math.min(0.16, tempo * 0.03)) * gr; let best = null, max = weit;
    for (const g of G) { if (g.frei) continue; const h = this.heim(g, V(), g.vorn ? vor : vorH), d = g.fern = Math.hypot(h.x - g.p.x, h.z - g.p.z) * (g === this.letztes ? 0.6 : 1); if (d > max) { max = d; best = g; } }
    if (!best) return;
    for (const g of trab ? G.filter(g => g === best || (g.seite !== best.seite && !!g.vorn !== !!best.vorn && !g.frei && g.fern > 0.15)) : [best]) { g.von.copy(g.p); this.heim(g, g.nach, g.vorn ? vor : vorH); g.t = trab && !g.vorn ? -0.14 : 0; g.dauer = dauer; this.letztes = g; }
  }
  tritt(g, tempo) {
    const W = this.W; this.fx.rauch?.(g.p.clone().setY(g.p.y + 0.15), { n: 3, farbe: '#8f8474', groesse: 0.7, dauer: 1.0, tempo: 0.9 });
    toene.spiele(W.trittTon || 'erdstoss', { p: g.p, pegel: (0.4 + Math.min(0.4, tempo * 0.05)) * (g.vorn ? 1 : 0.7), tief: W.trittTief ?? 6, abstand: 0.09 }); this.wackeln(g.p, 1.8, 12);
  }
  // Zwei-Glieder-IK im Raum des Körpers. Ziel ist der Fuß am Boden oder die freie Hand (Q[hand + 'f'] = 0…1 mit Ort x y z im Raum des Gegners)
  beugen(g, Q) {
    const K = g.o.parent, ziel = g.p.clone(); ziel.y += g.sohle; let frei = 0;
    if (g.hand && (frei = g.frei = klemm(Q[g.hand + 'f'], 0, 1)) > 0.001) ziel.lerp(this.obj.localToWorld(V(Q[g.hand + 'x'], Q[g.hand + 'y'], Q[g.hand + 'z'])), frei); else g.frei = 0;
    K.worldToLocal(ziel).sub(g.sitz); const d = klemm(ziel.length(), 0.45, g.l1 + g.l2 - 0.004), r = ziel.normalize(), c = klemm((g.l1 * g.l1 + d * d - g.l2 * g.l2) / (2 * g.l1 * d), -1, 1);
    const P = g.pol.clone().addScaledVector(r, -g.pol.dot(r)); if (P.lengthSq() < 1e-6) P.set(0, 0, 1); P.normalize();
    const knie = r.clone().multiplyScalar(c * g.l1).addScaledVector(P, Math.sqrt(1 - c * c) * g.l1);
    const qo = entlang(knie), qu = entlang(r.multiplyScalar(d).sub(knie)); if (g.ruheO) { qo.multiply(g.ruheO); qu.multiply(g.ruheU); } g.o.quaternion.copy(qo); g.u.quaternion.copy(qo.clone().invert().multiply(qu)); g.o.updateMatrixWorld(true);
    // Fuß flach in Blickrichtung, im Schritt nickt er; die freie Hand folgt dem Unterarm
    const flach = g.u.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(fussNick(g.t) + (Q[g.vorn ? 'fv' : 'fh'] || 0), this.blick, 0, 'YXZ'))); g.f.quaternion.copy(flach); if (frei) g.f.quaternion.slerp(new T.Quaternion(), frei * 0.85); g.f.updateMatrixWorld(true);
  }

  // ---------- Bild ----------
  posieren(dt) {
    const N = this.N; this.obj.visible = this.sichtbar; if (!this.sichtbar) return;
    this.obj.position.copy(this.p); this.obj.rotation.set(0, this.blick, 0); this.obj.updateMatrixWorld(true);
    if (dt > 0) { this.schritte(dt); let s = 0; for (const z of this.alle) s = Math.max(s, z.leuchten); if (s > (this.leuchtVor || 0) + 0.15) this.haltung.ruck(klemm(s, 0.3, 1) * 0.7); this.leuchtVor = s; }
    const dreh = dt > 0 && this.blickVor != null ? wd(this.blick, this.blickVor) / dt : 0; this.blickVor = this.blick; this.dreh = (this.dreh || 0) + (dreh - (this.dreh || 0)) * Math.min(1, dt * 5);
    const Q = this.Q = this.haltung.rechnen(dt, { Z: this.zustand, t: this.zt, uhr: this.uhr, tempo: this.vGlatt.length(), dreh: this.dreh, schwer: this.schwer, hub: this.hub, aendern: P => this.poseAendern?.(P) });
    N.koerper.position.set(Q.x, Q.h, Q.z); N.koerper.rotation.set(Q.n, Q.g, Q.r, 'YXZ'); this.vorGliedern?.(dt, Q); N.koerper.updateMatrixWorld(true);
    for (const g of this.glieder) this.beugen(g, Q);
    this.teilePosieren?.(dt, Q); this.fallen(dt); this.zeichnen(dt);
  }
  // Stoffbahn oder Kette, die nachschwingt: träge gegen die Bewegung des Aufhängepunkts, Fahrtwind, wenig Wind
  wehen(n, dt, { traeg = 0.16, max = 0.7, ruhe = 0, dreh = 0, nur = 0 } = {}) {
    const k = this.N[n], M = (this.wehT ||= {}), s = M[n] ||= { x: [0, 0], z: [0, 0], p: null, v: V() }, p = k.getWorldPosition(V());
    if (dt > 0) {
      if (s.p && p.distanceToSquared(s.p) < 9) { const v = p.clone().sub(s.p).divideScalar(dt); s.a = v.clone().sub(s.v).divideScalar(Math.max(dt, 1 / 120)).clampLength(0, 30); s.v.lerp(v, Math.min(1, dt * 14)); } s.p = p;
      const q = k.parent.getWorldQuaternion(new T.Quaternion()).invert(), l = V().copy(s.v).multiplyScalar(0.5).addScaledVector(s.a || V(), 0.10).applyQuaternion(q), unten = V(0, -1, 0).applyQuaternion(q);
      const c = Math.cos(dreh), si = Math.sin(dreh), lx = l.x * c - l.z * si, lz = l.x * si + l.z * c, ux = unten.x * c - unten.z * si, uz = unten.x * si + unten.z * c, wind = Math.sin(this.uhr * 1.7 + p.x) * 0.03 + Math.sin(this.uhr * 2.9 + p.z) * 0.02;
      const f = (a, soll) => { a[1] += (soll * 34 - a[0] * 34 - a[1] * 3.2) * Math.min(dt, 0.04); a[0] = klemm(a[0] + a[1] * Math.min(dt, 0.04), -max, max); };
      f(s.x, klemm(Math.asin(klemm(-uz, -1, 1)) + lz * traeg + wind, -max, max)); f(s.z, klemm(Math.asin(klemm(ux, -1, 1)) - lx * traeg, -max, max)); if (nur) s.x[0] = nur > 0 ? Math.max(0, s.x[0]) : Math.min(0, s.x[0]);
    }
    k.rotation.set(s.x[0] + ruhe, dreh, s.z[0], 'YXZ');
  }
  setzGlanz(n, st) { for (const g of this.glanz[n] || []) { g.m.emissive.copy(g.basis); g.m.emissiveIntensity = g.st * st; } }
  leisteZeichnen(dt) {
    const l = Math.max(...this.alle.map(z => (z.huelle === false ? 0 : z.leuchten))) ** 2 * 0.32; for (const m of this.huelle) m.emissive.setRGB(l, l * 0.55, l * 0.3); for (const z of this.alle) z.leuchten = Math.max(0, z.leuchten - dt * 4);
    if (this.kampf && !this.tot) this.leiste.classList.add('an');
    const a = klemm(this.leben / this.lebenMax, 0, 1); this.anzeige += (a - this.anzeige) * Math.min(1, dt * 12); this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige;
    this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`; this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`;
    for (const q of this.punkte) { const z = this.ziel[q.dataset.t]; q.className = z.tot || this.tot ? 'weg' : z.wert < z.voll * 0.5 ? 'halb' : ''; }
    if (this.tot && (this.totBild = (this.totBild || 0) + dt) > 4) this.leiste.classList.remove('an'); else if (!this.tot) this.totBild = 0;
  }
}
