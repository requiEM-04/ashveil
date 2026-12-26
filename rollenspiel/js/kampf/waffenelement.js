// Waffen-Elemente (Logik): Bei Krieger, Schurke und Schütze entscheidet das Element, was Hiebe, Schüsse, Q, E, R und Ulti tun.
// Namen, Texte und Zahlen stehen in waffenelement_daten.js, die Bilder in zauberbild.js und seinen Teilen (klingenbild, giftbild …).
// Aufbau: Bausteine (zuenden, knall, kette, gas, reissen, wunden …), darunter TUN[element][klasse][platz]: was nach dem Grundangriff
// passiert. klassen.js und waffen.js melden nur das Ereignis: tun(platz, x), kontakt(…), einschlag(…), anTreffer(…).
// Alles läuft in Welt-Zeit (steht im Einfrieren): w.spaeter, w.laeufe und bild(dW).
import * as T from 'drei';
import { KLASSEN } from './klassen_daten.js?v=n0.132';
import { WAFFEN_ELEMENT, waffenElement } from './waffenelement_daten.js?v=n0.132';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const NEUTRAL = { hieb: 1, schaden: 1, reichweite: 0, schuss: 1, laden: 1, flug: 170 };
const WAFFE = { krieger: 'schwert', schurke: 'schwert', schuetze: 'muskete' };
const WOLKEN_MAX = 6;   // so viele Giftwolken der Waffen stehen höchstens zugleich, die älteste verzieht sich

export class WaffenElement {
  constructor(fk) { this.fk = fk; this.ueberladung = 0.7; this.leeren(); }
  leeren() {
    for (const W of this.wolken || []) W.weg = true;
    this.wolken = []; this.feuer = []; this.feuerTakt = 0; this.brennende = new Set();
    this.huelle = null; this.nebel = null; this.tanz = null; this.band = null; this.takt = {};
  }
  get w() { return this.fk.w; }
  get zb() { return this.fk.w.zauberbild; }
  // Wirkt nur mit der Waffe der Klasse (auf dem Testgelände trägt eine Klasse auch andere)
  get an() { const w = this.fk.w; return WAFFE[w.klasse] !== undefined && w.waffe?.name === WAFFE[w.klasse]; }
  get blatt() { return TUN[this.w.element]?.[this.w.klasse] || {}; }
  get grund() { return (this.an && WAFFEN_ELEMENT[this.w.element]?.grund) || NEUTRAL; }
  // Zahlen des Platzes, null: Klasse ohne Waffen-Element oder noch nicht freigeschaltet
  // id: gewählte Fähigkeit auf Q, E, R. Eine eingetauschte bringt ihr Element selbst mit (fk.elementFolge), sie bekommt diese Zahlen nicht
  platz(k, id) {
    if (!this.an || !this.fk.elementFrei.has(k) || id && id !== KLASSEN[this.w.klasse]?.kit['qer'.indexOf(k)]) return null;
    return waffenElement(this.w.element, this.w.klasse, k);
  }
  tun(k, x) { return this.blatt[k]?.(this, x); }
  // höchstens alle s Sekunden (Welt-Zeit) einmal je Name
  selten(name, s) { const jetzt = this.w.weltZeit; if (this.takt[name] > jetzt) return false; this.takt[name] = jetzt + s; return true; }

  // ---------- Ereignisse ----------
  // Hinterlässt jeder Hieb und Schuss den Zustand des Elements? (Gift-Stapel, durchnässt)
  haftet(art) { return this.an && (art === 'hieb' || art === 'schuss'); }
  // nach jedem Treffer des Helden (waffen.js treffer)
  anTreffer(t, schaden, art, { bild = null, folge = null } = {}) {
    if (!this.an) return;
    if (this.band) this.bandTreffer(t, schaden);
    const E = this.w.E.art, blut = this.w.blutArt, tot = t.tot || folge?.besiegt;
    // Zunder: wer brennend fällt, explodiert und steckt an
    if (tot && t.brennt && this.w.klasse === 'schurke' && !t.zunder) {
      const d = this.platz('tipp'); t.zunder = true; t.brennt = null;
      const p = t.p.clone(); if (d) this.w.spaeter(0.12, () => { t.zunder = false; this.knall(p, d.r, d.schaden); });
    }
    if (tot || (art !== 'hieb' && art !== 'schuss')) return;
    if (E === 'feuer' && !blut) this.zuenden(t, bild === 'kit' ? 2 : 1.6);
    else if (E === 'blitz') this.w.ladungGeben(t, bild === 'kit' || art === 'schuss' ? 1 : 0.5);
    if (this.tanz && this.fk.buff.schatten > 0) this.blatt.tanz?.(this, { d: this.tanz, t, schaden });
  }
  // Was ein Treffer der Stärke st auslöst, für Fähigkeiten aus anderen Dateien (elementFolge in klassen.js)
  folge(t, st = 1, { von = this.fk.fuss() } = {}) {
    if (!t || t.tot) return;
    const w = this.w, n = Math.max(1, Math.round(st)), r = V(t.p.x - von.x, 0, t.p.z - von.z);
    if (r.lengthSq() < 1e-6) r.copy(this.fk.vorne()); r.normalize();
    if (w.blutArt) { this.wunden(t, n); this.trinken(t, 2 * st); }
    else if (w.E.art === 'feuer') this.zuenden(t, 1.5 + st);
    else if (w.blitzArt) { w.ladungGeben(t, n); if (this.selten('folge', 0.2)) this.kette(t.rumpf, [t], 1, 5, 7 * st); }
    else if (w.giftArt) w.stapelGeben(t, n);
    else if (w.wasserArt) { const nass = w.istNass(t); w.nassMachen(t); w.puppen.schub?.(t, r, (nass ? 2 : 1.2) * st); }
    else if (w.erdArt) { w.erschuettern(t); if (st >= 1.5) w.puppen.hoch?.(t, 0.5); }
  }
  // Kontakt eines Hiebs oder des Rundschlags (waffen.js nahTreffer), auch ohne Treffer
  kontakt(an, k, ziele, flaeche) {
    const x = { ziele, m: this.fk.aufBoden(this.fk.fuss()), blick: this.w.steuerung.blick };
    x.dir = V(Math.sin(x.blick), 0, Math.cos(x.blick));
    if (k.rund) { const d = this.platz('halten'); if (d) this.tun('halten', { ...x, d, l: k.ladung ?? 1, r: flaeche }); }
    else if (an.folge === 2) {
      const d = this.platz('tipp'); if (d) this.tun('tipp', { ...x, d });
      if (this.tanz && this.fk.buff.schatten > 0) this.blatt.tanzHieb?.(this, this.tanz, ziele);
    }
  }
  // Rundschlag und dritter Hieb: Reaktion des Getroffenen (umwerfen, erschüttern)
  hiebArt(t, H) {
    if (!this.an) return null;
    const w = this.w;
    if (w.wasserArt) return { reaktion: this.umwerfen(t) ? 'um' : 'schwer' };
    if (w.erdArt) return H ? { reaktion: w.umFrei(t) && this.schutz(t) ? 'um' : 'schwer', erde: true, kippen: false } : { erde: true };
    if (w.giftArt && H) return { stapel: H.stapel };
    return null;
  }
  schussReaktion(t) { return this.an && this.w.wasserArt && this.umwerfen(t) ? 'um' : null; }
  // Durchnässte fallen um, danach kurz Schutz
  umwerfen(t) { return this.w.istNass(t) && this.w.umFrei(t) && this.schutz(t); }
  schutz(t) { t.umSchutz = this.w.weltZeit + (this.w.E.zustand.umwerfen ?? 1.2) + 1.5; return true; }
  // Einschlag einer Kugel (waffen.js schiessen): t null = Wand oder Boden; voll: Ladeschuss
  einschlag({ t, p, r, von, voll }) {
    const k = voll ? 'halten' : 'tipp', d = this.platz(k);
    if (d) this.tun(k, { d, t: t && !t.tot ? t : null, war: t, p: p.clone(), dir: r, von });
  }
  // Bild des Schusses vom Lauf ins Ziel: die Kugel ist das Element (Blitz trifft sofort, alles andere fliegt mit grund.flug)
  schussBild(von, bis, voll) {
    if (!this.an) return;
    const r = bis.clone().sub(von).normalize(), st = voll ? 1.6 : 1;
    if (!voll) this.zb.kitMuendung(von.clone(), r, 0.55);
    if (this.w.blitzArt) this.zb.blitz(von.clone(), bis.clone(), { breite: voll ? 1.3 : 0.75, leben: voll ? 0.34 : 0.22 });
    else this.zb.schussSpur(von.clone(), bis.clone(), this.grund.flug, { st });
  }
  // Rundschlag lädt: Strudelschlag zieht alle heran
  beimLaden(dt, l) {
    const d = this.platz('halten'); if (!d?.tempo || !this.w.wasserArt || dt <= 0 || this.w.gefroren) return;
    if (this.selten('sog', 0.55)) this.zb.sogRing?.(this.fk.aufBoden(this.fk.fuss()), { r: d.r, dauer: 0.7 });
    this.ziehen(this.fk.fuss(), d.r, d.tempo * (0.4 + 0.6 * l), dt);
  }
  // Doppelschritt: binnen d.nochmal s ein zweiter Einsatz, erst dann läuft die Abklingzeit
  nochmal(k, d) {
    const w = this.w, name = 'nochmal' + k, bis = this.fk.bis;
    if (bis[name] > w.weltZeit) { bis[name] = 0; return d.abkling; }
    const ende = bis[name] = w.weltZeit + d.nochmal;
    w.spaeter(d.nochmal + 0.01, () => { if (bis[name] === ende) { bis[name] = 0; this.fk.cd[k] = Math.max(this.fk.cd[k], d.abkling - d.nochmal); } });
    return 0.4;
  }

  // ---------- Bausteine: Schwarzes Feuer ----------
  // Ziel brennt dauer s (erneuert sich, stapelt nicht): Schaden je Takt aus dem Element-Blatt
  zuenden(t, dauer = 1.6) {
    if (!t || t.tot) return;
    const jetzt = this.w.weltZeit, b = t.brennt;
    if (b && b.bis > jetzt) { b.bis = Math.max(b.bis, jetzt + dauer); return; }
    t.brennt = { bis: jetzt + dauer, tick: 0, bild: 0 }; this.brennende.add(t);
  }
  brandBild(dW) {
    const w = this.w, Z = w.E.zustand, jetzt = w.weltZeit;
    for (const t of this.brennende) {
      const b = t.brennt;
      if (!b || t.tot || b.bis <= jetzt || Z.art !== 'brand') { this.brennende.delete(t); if (b && !t.tot) t.brennt = null; continue; }
      // Flamme am Körper: läuft in Stücken, solange er brennt
      if (b.bild <= jetzt + 0.25) { const s = Math.max(0.9, b.bis - jetzt + 0.4); b.bild = jetzt + s; t.verkohlen?.brennen(Math.min(2.5, s)); this.zb.brandAm({ folgen: () => t.rumpf }, s); }
      b.tick += dW;
      if (b.tick >= Z.tick) { b.tick -= Z.tick; w.treffer(t, Z.schaden, { punkt: t.rumpf.clone(), wucht: 0, art: 'brand', reaktion: 'keine' }); }
    }
    // brennender Boden: zündet an, wer darin steht, dazu Schaden je Takt (nur einmal, auch wo sich Flächen überdecken)
    if (!this.feuer.length) return;
    for (const f of this.feuer) f.rest -= dW;
    this.feuer = this.feuer.filter(f => f.rest > 0);
    if ((this.feuerTakt += dW) < 0.5) return;
    this.feuerTakt = 0;
    for (const t of w.puppen.liste) {
      if (t.tot || !this.feuer.some(f => f.punkte.some(p => Math.hypot(t.p.x - p.x, t.p.z - p.z) < f.r + 0.25 && Math.abs(t.p.y - p.y) < 1.4))) continue;
      this.zuenden(t, 1.1); w.treffer(t, 2, { punkt: t.rumpf.clone(), wucht: 0.05, art: 'brand', reaktion: 'keine' });
    }
  }
  feuerBoden(punkte, r, dauer, nach = 0) {
    if (!punkte.length) return;
    const los = () => { const P = punkte.map(p => this.fk.aufBoden(p)); this.zb.feuerBoden(P, { r, dauer }); this.feuer.push({ punkte: P, r, rest: dauer }); };
    if (nach > 0) this.w.spaeter(nach, los); else los();
  }
  // Explosion um p: Schaden fällt nach außen auf 60 %. Feuer steckt an, Erde erschüttert (kommt über treffer)
  knall(p, r, schaden, { ausser = [], wucht = 0.9, reaktion = 'schwer', brand = 1.8, st = 1, bild = true } = {}) {
    const w = this.w, b = this.fk.aufBoden(p);
    if (bild) this.zb.einschlag(p.clone().setY(Math.max(p.y, b.y + 0.4)), V(0, -1, 0), { radius: r * 0.9 * st, boden: b });
    for (const t of this.fk.ziele(b, r)) {
      if (t.tot || ausser.includes(t)) continue;
      const q = V(t.p.x - b.x, 0, t.p.z - b.z), l = q.length(); if (l < 1e-3) q.copy(this.fk.vorne()); else q.divideScalar(l);
      w.treffer(t, Math.round(schaden * (1 - 0.4 * Math.min(1, l / r))), { punkt: t.rumpf.clone(), richtung: q, wucht, art: 'zauber', reaktion });
      if (w.E.art === 'feuer' && !w.blutArt) this.zuenden(t, brand);
    }
  }
  // Punkte entlang eines Wegs, alle abstand m
  weg(von, dir, weite, abstand = 1.2, ab = 0.8) { const P = []; for (let s = ab; s <= Math.max(ab, weite); s += abstand) P.push(von.clone().addScaledVector(dir, s)); return P; }

  // ---------- Dunkle Blitze ----------
  // Blitz springt von a auf bis zu n Ziele, eins nach dem anderen (faktor: Schaden je Sprung)
  kette(a, war, n, weite, schaden, { faktor = 1, ladung = 1, st = 0.5, takt = 0.06, ab = 0.05 } = {}) {
    const w = this.w, drin = [...war]; let von = a.clone(), i = 0;
    for (; i < n; i++) {
      const t = w.naechste(von, weite, drin, 1)[0]; if (!t) break;
      drin.push(t); const p = von.clone(), s = schaden * faktor ** i;
      w.spaeter(ab + i * takt, () => { if (t.tot) return; this.zb.blitz(p, t.rumpf.clone(), { breite: 0.6, leben: 0.25 }); w.blitzTreffer(t, s, { st, ladung }); });
      von = t.rumpf.clone();
    }
    return i;
  }

  // ---------- Pesthauch ----------
  gas(p, r, dauer, { jeS = 1, blind = 0, start = 0.5, wind = 0.12, richtung = this.fk.blick(), dicht = 1 } = {}) {
    const W = this.zb.giftWolke(this.fk.aufBoden(p), { r, dauer, wind, richtung, dicht });
    this.wolken = this.wolken.filter(x => !x.weg && x.u < 1); this.wolken.push(W);
    while (this.wolken.length > WOLKEN_MAX) this.wolken.shift().weg = true;
    this.w.wolkeNeu(W, jeS, { start, blind });
    return W;
  }
  stapel(t) { return Math.ceil(t?.gift?.n || 0); }
  // Stapel eines Ziels auf alle Nachbarn in r m
  anstecken(t, n, r) {
    const N = this.fk.ziele(t.p, r).filter(x => x !== t && !x.tot); if (!N.length || n <= 0) return;
    const h = this.zb.seuche([t.rumpf.clone(), ...N.slice(0, 3).map(x => x.rumpf.clone())], { ziele: N.slice(0, 3).map(x => ({ folgen: () => x.rumpf })) });
    N.forEach((x, i) => this.w.spaeter(h?.zeiten?.[i] ?? 0.2, () => this.w.stapelGeben(x, n)));
  }

  // ---------- Schwarzwasser ----------
  // alle in r m um m mit tempo m/s heranziehen, bis 1,5 m davor
  ziehen(m, r, tempo, dW, { fest = false, nah = 1.5, ausser = null } = {}) {
    for (const t of this.fk.ziele(m, r, 2.5)) {
      if (t === ausser || t.tot) continue;
      const dx = m.x - t.p.x, dz = m.z - t.p.z, l = Math.hypot(dx, dz), rest = l - nah; if (rest <= 0) continue;
      if (fest) this.w.puppen.halten?.(t, 0.15);
      const s = Math.min(rest, tempo * dW * (t.w?.standhaft ? 0.4 : 1)); this.w.puppen.zug?.(t, V(dx / l * s, 0, dz / l * s));
    }
  }
  // schieben: war das Ziel schon nass, fällt es um (der Treffer selbst hat das über reaktion gesetzt)
  schieben(t, dir, m) { if (t && !t.tot) this.w.puppen.schub?.(t, dir, m); }

  // ---------- Blut ----------
  wunden(t, n) { for (let i = 0; i < n && t && !t.tot; i++) this.w.blutTreffer(t, 0); }
  trinken(t, n) { if (!(n > 0)) return; this.fk.heilen(n, false); this.zb.blutFaden((t.rumpf ?? t.p).clone(), this.fk.brustF(), { dick: 1.3 + Math.min(1.2, n / 8), immer: true }); }
  // Der Treffer reißt durch: ein Blutstrahl schießt hinter dem Ziel weiter und fällt
  strahlAb(t, dir, st = 1) { if (t && !t.tot) this.zb.blutStrahl(t.rumpf.clone().addScaledVector(dir, 0.15), { richtung: Math.atan2(dir.x, dir.z), weite: 2.4 + 0.8 * st, st }); }
  // Blutsband: Schaden am Ziel trifft anteilig alle um es herum
  bandTreffer(t, schaden) {
    const B = this.band; if (B.laeuft || t !== B.t) return;
    if (B.bis < this.w.weltZeit || !this.w.blutArt) { this.band = null; return; }
    B.summe += schaden * B.anteil;
    if (B.summe < 3 || B.wartet) return;
    B.wartet = true;   // gesammelt, höchstens alle 0,15 s
    this.w.spaeter(0.15, () => {
      B.wartet = false; if (this.band !== B) return;
      const n = Math.round(B.summe); B.summe = 0; B.laeuft = true;
      for (const x of this.fk.ziele(t.p, B.r)) if (x !== t && !x.tot) { this.w.treffer(x, n, { punkt: x.rumpf.clone(), art: 'dot', wucht: 0.2, reaktion: 'leicht' }); this.zb.blutFaden(t.rumpf.clone(), { folgen: () => x.rumpf.clone() }, { dick: 1.2, immer: true }); }
      B.laeuft = false; if (t.tot) this.band = null;
    });
  }

  // ---------- Schurke: Verbergen, Schattenschritt, Schnitt, Tanz ----------
  verborgenAn(d) {
    this.nebel = null; this.huelle = d ? { d, t: 0, tick: 0, nass: new Set() } : null;
    if (d) this.blatt.r?.(this, { d, m: this.fk.aufBoden(this.fk.fuss()) });
  }
  // ziel: der Treffer, der ihn aufgedeckt hat; null: die Zeit ist um
  verborgenAus(ziel) {
    const H = this.huelle; this.huelle = null; this.fk.buff.fluss = 0;
    if (H) this.w.spaeter(0.02, () => this.blatt.rEnde?.(this, { d: H.d, ziel, m: this.fk.aufBoden(this.fk.fuss()) }));
  }
  // wieder unsichtbar (Nebelgestalt)
  verstecken(dauer) { this.fk.buff.verborgen = dauer; this.fk.unsichtbar(dauer); this.zb.geist(this.fk.brustF(), dauer); document.body.classList.add('verborgen'); }
  tanzAn(d) { this.tanz = d; this.tanzT = 0; }
  schrittVor(n, d, fk) { return this.blatt.schrittVor?.(this, { n, d, t: fk.ziel, fk }) ?? false; }
  schnittFern(d, x) { return this.blatt.schnittFern?.(this, { d, ...x }) ?? null; }

  // ---------- Je Schritt ----------
  bild(dW) {
    if (!dW) return;
    if (this.brennende.size || this.feuer.length) this.brandBild(dW);
    if (this.huelle && this.fk.verborgen) { this.huelle.t += dW; this.blatt.rBild?.(this, { ...this.huelle, H: this.huelle, dW }); }
    if (this.nebel) this.nebelBild();
    if (this.tanz) { if (this.fk.buff.schatten > 0) { this.tanzT += dW; this.blatt.tanzBild?.(this, { d: this.tanz, dW }); } else this.tanz = null; }
  }
  nebelBild() {
    const N = this.nebel, jetzt = this.w.weltZeit, f = this.w.steuerung.fuss;
    if (N.bis < jetzt || !this.w.giftArt) { this.nebel = null; return; }
    if (this.fk.verborgen) { N.ab = jetzt; return; }
    if (jetzt - N.ab > N.pause && Math.hypot(f.x - N.W.m.x, f.z - N.W.m.z) < N.W.r && N.bis - jetzt > 0.4) this.verstecken(N.bis - jetzt);
  }
}

// ---------- Was das Element nach dem Grundangriff tut ----------
// Krieger/Schurke: tipp (dritter Hieb), halten, q, e, r, f. Schurke dazu: tanz (jeder Treffer im Schattentanz), tanzBild, rBild (verborgen),
// rEnde (taucht auf), schrittVor (eigener Weg statt Schattenschritt), schnittFern (Schnitt fliegt). Schütze: q und e geben true zurück,
// wenn sie Bild und Treffer ganz übernehmen.
const TUN = {
  schwarzfeuer: {
    krieger: {
      // Flammensichel fliegt vom dritten Hieb weiter
      tipp(e, { d, ziele, m, dir, blick }) { e.sichel(d, { m, dir, blick, ausser: ziele }, t => e.zuenden(t, 2)); },
      halten(e, { d, ziele, m, dir, r, l }) {
        for (const t of ziele) e.zuenden(t, 2.4);
        if (l < 0.5) return;
        const q = V(dir.z, 0, -dir.x), P = [-1, -0.5, 0, 0.5, 1].map(a => m.clone().addScaledVector(dir, Math.cos(a) * r * 0.62).addScaledVector(q, Math.sin(a) * r * 0.62));
        e.feuerBoden(P, 0.9, d.brand);
      },
      q(e, { d, von, dir, weite, dauer }) { e.feuerBoden(e.weg(von, dir, weite - 0.6, 1.1, 1), 0.9, d.brand, dauer * 0.7); },
      e(e, { d, ziele, m, dir }) { const p = (ziele[0]?.p ?? m.clone().addScaledVector(dir, 1.4)).clone(); e.knall(p.setY(p.y + 0.8), d.r, d.schaden * 0.6, { ausser: ziele, wucht: 1.3, st: 1.2 }); for (const t of ziele) e.zuenden(t, d.brand); },
      r(e, { d, m, r, ziele }) { for (const t of ziele) e.zuenden(t, 3); e.feuerBoden([0, 1, 2, 3, 4].map(i => m.clone().add(V(Math.sin(i * 1.257) * r * 0.55, 0, Math.cos(i * 1.257) * r * 0.55))), 1.1, d.brand, 0.12); },
      f(e, { d, m, dir, weite, tempo, ziele }) {
        const P = e.weg(m, dir, weite, 1.3, 1.6), halb = Math.ceil(P.length / 2);
        e.feuerBoden(P.slice(0, halb), 1.3, d.brand, halb * 1.3 / tempo); e.feuerBoden(P.slice(halb), 1.3, d.brand, weite / tempo);
        for (const { t, entlang } of ziele) e.w.spaeter(entlang / tempo + 0.02, () => e.zuenden(t, 4));
      },
    },
    schurke: {
      halten(e, { d, von, dir, weite, dauer }) { e.feuerBoden(e.weg(von, dir, weite - 0.4, 1.1, 1), 0.8, d.brand, dauer); },
      // Aschenbild: bleibt stehen, sobald er springt (vor dem Treffer, im Einfrieren setzt die Welt keine Teilchen)
      schrittVor(e, { d }) {
        const p = e.fk.fuss(), bis = d.nach + 0.35;
        e.w.spaeter(0.05, () => e.zb.aschenbild(p.clone(), { dauer: bis - 0.05 })); e.w.spaeter(bis, () => e.knall(p.clone().setY(p.y + 0.9), d.r, d.schadenBild, { wucht: 1.1 }));
        return false;
      },
      e(e, { d, ziele }) {
        let wege = 0;   // höchstens drei Flammenwege zeichnen
        // die Wunde brennt bis auf den Boden, von dort läuft die Flamme zu jedem Nachbarn und springt auf ihn über
        for (const t of ziele) {
          const u = e.fk.aufBoden(t.p.clone());
          e.w.spaeter(0.02, () => { e.zuenden(t, d.brand); e.zb.feuerBoden([u], { r: 0.75, dauer: d.brand }); });
          for (const x of e.fk.ziele(t.p, d.sprung)) {
            if (x === t || ziele.includes(x)) continue;
            const r = x.p.clone().sub(t.p).setY(0), l = r.length(), P = e.weg(u, r.normalize(), l, 0.8, 0.8).map(p => e.fk.aufBoden(p));
            if (wege++ < 3) e.w.spaeter(0.15, () => e.zb.feuerBoden(P, { r: 0.5, dauer: 0.9 })); e.w.spaeter(0.4, () => { if (!x.tot) e.zuenden(x, d.brand * 0.7); });
          }
        }
      },
      rEnde(e, { d, ziel, m }) { e.knall(m.clone().setY(m.y + 0.8), d.rStoss, d.schadenStoss, { ausser: ziel ? [ziel] : [], wucht: 1.2, st: 1.1 }); if (ziel) e.zuenden(ziel, 3); },
      tanz(e, { d, t, schaden }) { if (e.selten('tanz', 0.35)) e.knall(t.rumpf.clone(), d.r, d.schaden, { ausser: [], wucht: 0.5, reaktion: 'leicht', st: 0.8 }); },
    },
    schuetze: {
      tipp(e, { d, p, war }) { e.knall(p, d.r, d.schaden, { ausser: war ? [war] : [], wucht: 0.7, reaktion: 'leicht', brand: d.brand }); if (war) e.zuenden(war, d.brand); },
      halten(e, { d, p, war }) { e.knall(p, d.r, d.schaden, { ausser: war ? [war] : [], wucht: 1.2, brand: 3, st: 1.3 }); },
      q(e, { d, a, r, L }) { e.feuerBoden(e.weg(a, r, L - 0.5, 1.4, 1.6), 0.8, d.brand, L / 90); },
      // Drachenatem: ein Flammenstoß aus dem Lauf, danach brennt der Boden im Kegel
      e(e, { d, a, m, dir, halb, ziele }) {
        const fk = e.fk, ende = m.clone().addScaledVector(dir, d.weite).setY(a.y - 0.2);
        for (const s of [-0.55, 0, 0.55]) { const b = V(ende.x - a.x, 0, ende.z - a.z).applyAxisAngle(V(0, 1, 0), halb * s).add(a).setY(a.y - 0.2); e.zb.elementStrahl(a.clone(), b, 0.4, s ? 0.9 : 1.3); }
        for (const { puppe: t, d: ab } of ziele) for (let i = 0; i < 2; i++) e.w.spaeter(ab / 22 + i * 0.16, () => { if (!t.tot) fk.hieb(t, d.schaden * 0.5, { art: 'schuss', wucht: 0.9, richtung: dir.clone(), reaktion: i ? 'schwer' : 'leicht', stopp: !i }); });
        const P = []; for (const [s, g] of [[2.4, 0], [4.2, -0.5], [4.2, 0.5], [6.2, -0.75], [6.2, 0], [6.2, 0.75]]) P.push(m.clone().add(dir.clone().applyAxisAngle(V(0, 1, 0), g * halb).multiplyScalar(s)));
        e.feuerBoden(P, 1, d.brand, 0.3);
        return true;
      },
      r(e, { d, t }) { e.zuenden(t, d.nach + 0.3); e.w.spaeter(d.nach, () => e.knall(t.rumpf.clone(), d.r, d.schadenNach, { wucht: 1.4, st: 1.3, brand: 3 })); },
      f(e, { d, a, r, L }) { e.feuerBoden(e.weg(a, r, Math.min(L, 26), 1.5, 2), 1, d.brand, 0.1); },
    },
  },

  dunkelblitz: {
    krieger: {
      tipp(e, { d, ziele }) { if (ziele[0]) e.kette(ziele[0].rumpf, ziele, d.n, d.weite, d.schaden); },
      halten(e, { ziele, m, r }) { for (const t of ziele) e.w.ladungGeben(t, 1); e.zb.donnerRing(m, { r }); },
      q(e, { d, von, dir, weite, dauer }) { const a = von.clone().setY(von.y + 1), b = a.clone().addScaledVector(dir, weite); e.zb.sprung(a, b); },
      e(e, { d, ziele }) { e.kette(e.fk.brust(), ziele, d.n, d.weite, d.schaden * 0.75, { st: 0.8, takt: 0.08 }); },
      r(e, { d, m, ziele }) { e.zb.blitzEinschlag(m.clone().setY(m.y + 14), m.clone().setY(m.y + 0.1), { st: 1, boden: m, figur: d.r * 0.55 }); for (const t of ziele) e.w.ladungGeben(t, d.ladung); },
      // Kettenwelle: springt im Vorbeiflug auf alle links und rechts
      f(e, { d, m, dir, weite, tempo, ziele }) {
        const drin = new Set(ziele.map(x => x.t));
        for (const { t, entlang } of e.fk.linie(m, dir, weite, d.weite)) if (!drin.has(t)) e.w.spaeter(Math.max(0, entlang) / tempo, () => { if (t.tot) return; e.zb.blitz(m.clone().addScaledVector(dir, entlang).setY(m.y + 1.4), t.rumpf.clone(), { breite: 0.9, leben: 0.3 }); e.w.blitzTreffer(t, d.schaden, { st: 0.8, ladung: 2 }); });
        for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / tempo + 0.03, () => e.w.ladungGeben(t, 1));
      },
    },
    schurke: {
      tipp(e, { d, ziele }) { if (ziele[0]) e.kette(ziele[0].rumpf, ziele, d.n, d.weite, d.schaden); },
      halten(e, { von, dir, weite }) { const a = von.clone().setY(von.y + 1); e.zb.sprung(a, a.clone().addScaledVector(dir, weite)); },
      // Blitzsprung: vom ersten Ziel weiter zum nächsten
      schrittVor(e, { t }) { if (t) { const f = e.fk.fuss(); e.zb.sprung(f.setY(f.y + 1), t.rumpf.clone()); } return false; },
      q(e, { d, t, m, war }) {
        if (!t) return; const W = [...war, t]; if (W.length >= d.ziele) return;
        const x = e.w.naechste(t.rumpf, d.sprung, W, 1)[0]; if (!x) return;
        e.w.spaeter(0.1, () => { if (x.tot || e.fk.ultiNun) return; const n = { id: 'schattenschritt', t: 0, dauer: 0.5, d }; e.fk.nun = n; e.zb.blitz(m.clone().setY(m.y + 1.1), x.rumpf.clone(), { breite: 0.8, leben: 0.3 }); e.fk.schattenschritt(n, d, { t: x, war: W }); });
      },
      // Blitzklinge: der Schnitt fliegt durch alle hindurch, am Ende entlädt sich die Bahn in einem Blitz
      schnittFern(e, { d, p, dir, blick }) { const a = e.fk.aufBoden(p).clone(); a.y += 0.9; e.w.spaeter(d.weite / 30, () => e.zb.sprung(a, a.clone().addScaledVector(dir, d.weite))); return e.fliegen(d, { p, dir, blick, breite: 1.2, tempo: 30 }, t => e.w.ladungGeben(t, d.ladung - 1)); },
      rEnde(e, { ziel }) { if (ziel && !ziel.tot) e.w.ueberladung(ziel, { betaeubung: 1.2 }); },
      // dritter Hieb im Tanz: weiter zum nächsten Gegner
      tanzHieb(e, d, ziele) {
        const x = e.w.naechste(e.fk.brust(), d.weite, ziele, 1)[0]; if (!x) return;
        const von = e.fk.fuss(), r = V(x.p.x - von.x, 0, x.p.z - von.z).normalize();
        e.w.spaeter(0.12, () => { if (x.tot || !(e.fk.buff.schatten > 0)) return; const b = e.fk.platzAm(x, r, 1.3), blick = Math.atan2(x.p.x - b.x, x.p.z - b.z); e.zb.sprung(von.clone().setY(von.y + 1), b.clone().setY(b.y + 1)); e.w.steuerung.zurueck(b, blick); e.w.kam.gier = blick - Math.PI; });
      },
    },
    schuetze: {
      tipp(e, { d, p, war }) { e.kette(p, war ? [war] : [], war ? d.n : 1, war ? d.weite : 3, d.schaden); },
      halten(e, { d, p, war }) { e.kette(p, war ? [war] : [], d.n, d.weite, d.schaden, { st: 0.8 }); },
      // Querschläger: trifft den Ersten und springt weiter
      q(e, { d, a, ende, dir, ziele }) {
        const erst = ziele[0]?.t ?? e.w.naechste(ende, 3, [], 1)[0]; e.zb.blitz(a.clone(), (erst?.rumpf ?? ende).clone(), { breite: 1.5, leben: 0.36 });
        if (!erst) return true;
        e.fk.hieb(erst, d.schaden, { art: 'schuss', richtung: dir.clone(), wucht: 1.0, reaktion: 'schwer' }); if (d.langsam) e.w.puppen.langsam?.(erst, d.langsam, 0.5);
        e.kette(erst.rumpf, [erst], d.n, d.sprung, d.schaden * d.faktor, { faktor: d.faktor, st: 0.9, takt: 0.09, ab: 0.08 });
        return true;
      },
      // Suchfunken: sieben Blitze, jeder sucht sich ein Ziel
      e(e, { d, a, m, dir, blick, halb }) {
        const Z = e.w.puppen.imBogen(m, blick, d.weite, halb).filter(x => e.fk.sicht(a, x.puppe)).map(x => x.puppe);
        for (let i = 0; i < 7; i++) e.w.spaeter(i * 0.045, () => {
          const L = Z.filter(t => !t.tot), t = L.length ? L[i % L.length] : null, p = e.fk.hand(), wi = (i / 6 - 0.5) * 2 * halb;
          const b = t ? t.rumpf.clone() : p.clone().addScaledVector(dir.clone().applyAxisAngle(V(0, 1, 0), wi), d.weite * 0.6);
          e.zb.blitz(p, b, { breite: 0.6, leben: 0.2 });
          if (t) e.w.blitzTreffer(t, d.schadenJe, { st: 0.45, ladung: 0.5 });
        });
        return true;
      },
      // Blitzableiter: das Ziel entlädt sich auf alle um sich
      r(e, { d, t }) {
        let zeit = 0, tick = d.takt * 0.6; const bis = d.betaeubung ?? 2.5;
        e.w.laeufe.push(dW => {
          zeit += dW; tick -= dW; if (zeit > bis || !e.w.blitzArt) return false; if (tick > 0) return true; tick += d.takt;
          const N = e.fk.ziele(t.p, d.r).filter(x => x !== t && !x.tot).slice(0, 5);
          for (const x of N) { e.zb.blitz(t.rumpf.clone(), x.rumpf.clone(), { breite: 0.5, leben: 0.22 }); e.w.blitzTreffer(x, d.schadenJe, { st: 0.35, ladung: 0.5 }); }
          if (!t.tot) e.w.treffer(t, d.schadenJe, { punkt: t.rumpf.clone(), art: 'blitz', wucht: 0.1, reaktion: 'keine' });
          if (!N.length) e.zb.blitz(t.rumpf.clone().add(V(0, 6, 0)), t.rumpf.clone(), { breite: 0.5, leben: 0.2 });
          return true;
        });
      },
    },
  },

  pesthauch: {
    krieger: {
      tipp(e, { d, m, dir, ziele }) { e.gas((ziele[0]?.p ?? m.clone().addScaledVector(dir, 1.7)).clone(), d.r, d.dauer, { jeS: 0.7 }); },
      halten(e, { d, m, dir, l }) { if (l >= 0.5) e.gas(m.clone().addScaledVector(dir, 1.6), d.r, d.dauer, { jeS: 0.8 }); },
      q(e, { d, von, dir, weite, dauer }) { for (let i = 0; i < d.wolken; i++) { const u = (i + 0.6) / d.wolken; e.w.spaeter(u * dauer, () => e.gas(von.clone().addScaledVector(dir, weite * u), d.r, d.dauer, { start: 0.2, jeS: 0.6 })); } },
      e(e, { d, ziele, m, dir }) { for (const t of ziele) { e.w.stapelGeben(t, d.stapel); if (t.w) t.blind = Math.max(t.blind || 0, d.blind); } e.gas((ziele[0]?.p ?? m.clone().addScaledVector(dir, 1.5)).clone(), d.r, d.dauer, { blind: 0.6 }); },
      r(e, { d, m, ziele }) { for (const t of ziele) e.w.stapelGeben(t, d.stapel); e.gas(m, d.rWolke, d.dauer, { jeS: 0.5, wind: 0.05 }); },
      f(e, { d, m, dir, weite, tempo, ziele }) {
        for (let i = 0; i < d.wolken; i++) { const s = weite * (i + 0.7) / d.wolken; e.w.spaeter(s / tempo, () => e.gas(m.clone().addScaledVector(dir, s), d.r, d.dauer, { wind: 0.05 })); }
        for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / tempo + 0.02, () => e.w.stapelGeben(t, 2));
      },
    },
    schurke: {
      tipp(e, { d, ziele }) { for (const t of ziele) e.w.stapelGeben(t, d.stapel - 1); },
      halten(e, { d, ziele, weite, dauer, krit }) { if (krit) for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / Math.max(0.1, weite) * dauer + 0.02, () => e.w.stapelGeben(t, d.stapel - 1)); },
      q(e, { d, t, m }) { if (t) e.w.stapelGeben(t, d.stapel - 1); e.gas((t?.p ?? m).clone(), d.r, d.dauer, { blind: d.blind, wind: 0, jeS: 0.7 }); },
      // Faulschnitt: alle Stapel wirken jetzt und springen weiter
      e(e, { d, ziele }) {
        for (const t of ziele) { const n = e.stapel(t); if (n > 0) e.w.spaeter(0.06, () => { if (t.tot) return; const s = Math.max(1, Math.round(n * 0.6)); e.anstecken(t, s, d.sprung); e.zb.kitTreffer({ folgen: () => t.rumpf.clone() }, V(0, 1, 0), 1.4, { schwer: true }); e.w.giftWeg(t); e.w.treffer(t, n * d.jeStapel, { punkt: t.rumpf.clone(), art: 'zauber', wucht: 0.8, reaktion: 'schwer', krit: n >= 4, stapel: 1 }); }); }
      },
      r(e, { d, m }) { const W = e.gas(m, d.rNebel, d.dauerNebel, { blind: 1.5, wind: 0, jeS: 0.5, dicht: 1.3 }); e.nebel = { W, bis: e.w.weltZeit + d.dauerNebel, ab: e.w.weltZeit, pause: 1.4 }; },
      tanzBild(e, { d }) { if (e.selten('tanz', 1.1)) e.gas(e.fk.fuss(), d.r * 0.62, 1.8, { jeS: d.jeS, wind: 0, dicht: 0.55 }); },
    },
    schuetze: {
      tipp(e, { d, p }) { e.gas(p, d.r, d.dauer, { jeS: 0.8 }); },
      halten(e, { d, p }) { e.gas(p, d.r, d.dauer, { jeS: 1 }); },
      q(e, { d, a, r, L, ziele }) { for (const { t, s } of ziele) e.w.spaeter(s / 90 + 0.02, () => e.w.stapelGeben(t, d.stapel - 1)); const n = Math.min(d.wolken, Math.max(1, Math.round(L / 4))); for (let i = 0; i < n; i++) { const s = L * (i + 0.7) / n; e.w.spaeter(s / 90 + 0.05 * i, () => e.gas(a.clone().addScaledVector(r, s), d.r, d.dauer, { jeS: 0.65 })); } },
      // Gasstoß: die Wolke rollt vom Lauf weg
      e(e, { d, a, m, dir, blick, ziele }) {
        e.zb.elementStrahl(a.clone(), a.clone().addScaledVector(dir, d.weite * 0.8), 0.35, 1.3);
        for (const { puppe: t, d: ab } of ziele) e.w.spaeter(ab / 20, () => { if (t.tot) return; e.fk.hieb(t, d.schaden, { art: 'schuss', wucht: 1, richtung: dir.clone(), reaktion: 'schwer' }); e.w.stapelGeben(t, d.stapel - 1); if (t.w) t.blind = Math.max(t.blind || 0, d.blind); });
        e.w.spaeter(0.15, () => e.gas(m.clone().addScaledVector(dir, 2.6), d.r, d.dauer, { wind: 1.4, richtung: blick, blind: d.blind, jeS: 0.5 }));
        return true;
      },
      r(e, { d, t }) { e.w.stapelGeben(t, d.stapel - 1); e.w.spaeter(d.betaeubung ?? 2.5, () => { const n = t.tot ? 2 : Math.max(2, e.stapel(t)); e.anstecken(t, n, d.r); }); },
      f(e, { d, a, r, L, ziele }) { for (const { t } of ziele) e.w.stapelGeben(t, 2); const W = Math.min(L, 24); for (let i = 0; i < d.wolken; i++) e.gas(a.clone().addScaledVector(r, W * (i + 0.8) / d.wolken), d.r, d.dauer, { wind: 0.05 }); },
    },
  },

  schwarzwasser: {
    krieger: {
      tipp(e, { d, m, blick, dir, ziele }) { for (const t of ziele) e.schieben(t, dir, d.stoss * 0.5); e.w.welle({ kegel: d.halb * 2 * 180 / Math.PI, weite: d.weite, hoehe: 1.2, schaden: d.schaden, stoss: d.stoss, um: false }, { m, richtung: blick, ausser: ziele }); },
      halten(e, { ziele, m }) { for (const t of ziele) e.schieben(t, V(t.p.x - m.x, 0, t.p.z - m.z), 1.2); },
      // Flutritt: Getroffene treiben vor ihm her bis ans Ende
      q(e, { d, von, dir, blick, weite, dauer, ziele }) { e.zb.flutritt?.(e.fk.heldF(), dauer, { richtung: blick }); for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / Math.max(0.1, weite) * dauer + 0.02, () => { e.mitreissen(t, dir, Math.max(0.5, weite - entlang + 1.3), dauer); }); },
      e(e, { d, m, blick, ziele, dir }) { for (const t of ziele) e.schieben(t, dir, d.stoss); e.w.welle({ kegel: d.halb * 2 * 180 / Math.PI, weite: d.weite, hoehe: 2, schaden: d.schaden * 0.5, stoss: d.stoss }, { m, richtung: blick, ausser: ziele }); },
      r(e, { d, m, ziele }) { for (const t of ziele) e.schieben(t, V(t.p.x - m.x, 0, t.p.z - m.z), d.stoss); },
      f(e, { d, m, dir, blick, weite, tempo, ziele }) {
        e.w.welle({ kegel: d.halb * 2 * 180 / Math.PI, weite, hoehe: 2.4, schaden: 26, stoss: d.stoss }, { m, richtung: blick, ausser: ziele.map(x => x.t) });
        for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / tempo + 0.02, () => e.schieben(t, dir, d.stoss));
      },
    },
    schurke: {
      tipp(e, { d, ziele, dir }) { for (const t of ziele) e.schieben(t, dir, d.stoss); },
      halten(e, { dir, weite, dauer, ziele }) { for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / Math.max(0.1, weite) * dauer + 0.02, () => e.mitreissen(t, dir, Math.max(0.5, weite - entlang + 1.4), dauer)); },
      // Flutgriff: reißt das Ziel heran, statt hinzugehen (schwere Gegner: normaler Schritt)
      schrittVor(e, { n, d, t }) {
        if (!t || t.w?.standhaft || t.wand || t.w?.eigen) return false;
        const fk = e.fk, w = e.w, f = fk.fuss(), r = V(t.p.x - f.x, 0, t.p.z - f.z), l = r.length(), blick = Math.atan2(r.x, r.z); r.normalize();
        n.blick = blick; n.tempo = 0; n.dauer = 0.6;
        if (fk.eigen('Schurke_K2')) w.held.spiele('Schurke_K2', { voll: true, ein: 0.04, aus: 0.2, tempo: 7 / 30 / 0.14, danach: 'Schurke_K2_Ende' }); else fk.clip('hieb', { tempo: 0.9 });   // reißt mit der Rückhand heran
        e.zb.peitsche(fk.hand(), t.rumpf.clone(), { folgen: () => t.rumpf });
        let zeit = 0; const DAUER = 0.24, weg = Math.max(0, l - 1.5);
        w.spaeter(0.14, () => { w.nassMachen(t); w.laeufe.push(dW => { zeit += dW; if (t.tot || zeit > DAUER) return false; w.puppen.halten?.(t, 0.4); w.puppen.zug?.(t, V(-r.x * weg * dW / DAUER, 0, -r.z * weg * dW / DAUER)); return true; }); });
        w.spaeter(0.4, () => {
          if (fk.eigen('Schurke_Schatten')) w.held.spiele('Schurke_Schatten', { voll: true, ein: 0.02, aus: 0.2, von: 3 / 30, tempo: 1.4 });
          w.spaeter(0.08, () => { if (!t.tot && t.p.distanceTo(fk.fuss()) < 3) { w.wasserStoss(t, d.schaden, r, 0.2, { um: true, wucht: 1.1 }); w.stopp = Math.max(w.stopp, 0.06); } fk.naechster = { mal: 1.5, krit: true, bis: w.weltZeit + 4 }; fk.bis.opfer = w.weltZeit + 4; });
        });
        return true;
      },
      q(e, { t, dir }) { if (t) e.schieben(t, dir, 0.6); },
      // Peitschenklinge: weiter Bogen aus Wasser
      schnittFern(e, { d, p, dir, blick }) { return e.fliegen(d, { p, dir, blick, breite: 1.6, tempo: 24 }, t => e.schieben(t, dir, d.stoss)); },
      r(e, { d }) { e.fk.buff.fluss = d.unverwundbar; },
      rBild(e, { d, H }) { for (const t of e.fk.ziele(e.fk.fuss(), d.r)) if (!H.nass.has(t)) { H.nass.add(t); e.w.nassMachen(t); e.w.puppen.halten?.(t, 0.5); } if (e.selten('fluss', 0.3)) e.zb.platsch(e.fk.fuss(), { st: 0.45 }); },
      tanzBild(e, { d, dW }) { if (e.selten('tanz', 0.6)) e.zb.sogRing?.(e.fk.aufBoden(e.fk.fuss()), { r: d.r, dauer: 0.75 }); e.ziehen(e.fk.fuss(), d.r, d.tempo, dW); },
    },
    schuetze: {
      tipp(e, { d, t, dir }) { e.schieben(t, dir, d.stoss); },
      halten(e, { d, t, war, p, dir }) { e.schieben(t, dir, d.stoss - 3); for (const x of e.fk.ziele(e.fk.aufBoden(p), d.r)) if (x !== war) e.w.wasserStoss(x, d.schaden, V(x.p.x - p.x, 0, x.p.z - p.z).add(dir), d.stoss * 0.7, { um: true }); },
      q(e, { d, a, ende, dir, ziele }) { e.zb.elementStrahl(a.clone(), ende.clone(), 0.32, 1.5); e.zb.schussSpur(a.clone(), ende.clone(), 90, { st: 1.7 }); for (const { t, s } of ziele) e.w.spaeter(s / 90 + 0.02, () => e.schieben(t, dir, d.stoss)); },
      // Druckwelle: Welle vor ihm, der Rückstoß trägt ihn weg
      e(e, { d, m, blick, dir }) {
        e.w.welle({ kegel: d.winkel * 180 / Math.PI, weite: d.weite, hoehe: 1.9, schaden: d.schaden, stoss: d.stoss }, { m, richtung: blick });
        const w = e.w, ab = dir.clone().negate(), z = Math.max(4, d.zurueck), weg = Math.max(0, Math.min(z, w.weltWeg(m.clone().setY(m.y + 1), ab, z, 0.3) - 0.4)); if (weg > 0.3) w.steuerung.dashStart(ab, weg, 0.28, true);
        d.zurueck = 0; return true;
      },
      r(e, { d, t }) {
        const w = e.w, m = e.fk.aufBoden(t.p); let zeit = 0; const bis = Math.min(1.6, d.betaeubung ?? 2.5); e.zb.sog(m, { r: d.r, dauer: bis, ziele: [{ folgen: () => t.rumpf }] });
        w.laeufe.push(dW => { zeit += dW; if (zeit < bis) { e.ziehen(m, d.r, 5.5, dW, { fest: true, nah: 0.9 }); return true; } for (const x of e.fk.ziele(m, 2.6)) w.wasserStoss(x, x === t ? 8 : 16, V(x.p.x - m.x, 0, x.p.z - m.z), 0, { um: true, hoch: 1 }); return false; });
      },
      f(e, { d, dir, ziele }) { for (const { t } of ziele) e.mitreissen(t, dir, d.stoss, 0.35); },
    },
  },

  grabeserde: {
    krieger: {
      tipp(e, { d, m, blick, ziele }) { e.w.spitzen(d, { m, richtung: blick, ausser: ziele }); },
      halten(e, { m, dir, l }) { e.zb.bodenSchlag(m.clone().addScaledVector(dir, 1.6), { st: 1 + 0.5 * l, r: 2 }); },
      q(e, { d }) { e.fk.buff.panzer = d.panzer; e.zb.steinPanzer?.(e.fk.heldF(), d.panzer); },
      e(e, { d, blick, ziele }) { for (const t of ziele) e.w.erschuettern(t); e.w.erdwall({ laenge: d.wall, hoehe: 1.9, dauer: 4, schaden: 14, stoss: 2.5 }, { richtung: blick }); },
      r(e, { d, ziele }) { for (const t of ziele) e.versenken(t, d.sinken); },
      f(e, { d, m, blick, weite, tempo, ziele }) { e.w.spitzen({ weite, breite: 2.8, schaden: 24, hoch: d.hoch }, { m, richtung: blick, ausser: ziele.map(x => x.t) }); for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / tempo + 0.02, () => { if (!t.tot) { e.w.erschuettern(t); e.w.puppen.hoch?.(t, d.hoch); } }); },
    },
    schurke: {
      halten(e, { d, von, dir, blick, weite, dauer, krit, ziele }) { e.w.spaeter(dauer + 0.04, () => { const m = e.fk.aufBoden(e.fk.fuss()); e.w.spitzen({ weite: d.weite * (krit ? 1 : 0.6), breite: 1.5, schaden: d.schaden, hoch: 0.5 }, { m, richtung: blick, ausser: ziele.map(x => x.t) }); }); },
      // Grabschritt: gräbt sich ein und bricht unter dem Ziel hervor
      schrittVor(e, { n, d, t }) {
        if (!t || t.wand) return false;
        const fk = e.fk, w = e.w, f = fk.fuss(), r = V(t.p.x - f.x, 0, t.p.z - f.z).normalize();
        n.dauer = d.dauerWeg + 0.45; n.tempo = 0; n.blick = Math.atan2(r.x, r.z); fk.buff.fluss = d.dauerWeg + 0.1;
        e.zb.bodenSchlag(fk.aufBoden(f), { st: 0.9, r: 1.3 }); fk.unsichtbar(d.dauerWeg + 0.02); fk.tonBass('druck', {}, fk.brust());
        fk.warte(n, d.dauerWeg, () => {
          const b = t.tot ? fk.fuss() : fk.platzAm(t, r, 1.2), blick = t.tot ? n.blick : Math.atan2(t.p.x - b.x, t.p.z - b.z), m = fk.aufBoden(t.tot ? b : t.p);
          w.steuerung.zurueck(b, blick); w.kam.gier = blick - Math.PI; n.blick = blick;
          if (fk.eigen('Schurke_Schnitt')) w.held.spiele('Schurke_Schnitt', { von: 4 / 30, voll: true, ein: 0.02, aus: 0.25, tempo: 1.2 }); else fk.clip('hieb', { tempo: 1.3 });   // aus der Hocke hervor
          e.zb.einschlag(m.clone().setY(m.y + 0.2), V(0, -1, 0), { radius: d.r, boden: m }); w.effekte.wucht?.({ wackeln: 9 });
          for (const x of fk.ziele(m, d.r)) w.erdStoss(x, d.schaden * (x === t ? 1 : 0.6), V(x.p.x - b.x, 0, x.p.z - b.z), 0.3, { hoch: d.hoch, um: true, wucht: 1.1 });
          if (d.blutung && !t.tot) fk.dot(t, d.blutung, d.blutDauer, { bild: true });
          fk.naechster = { mal: 1.5, krit: true, bis: w.weltZeit + 4 }; fk.bis.opfer = w.weltZeit + 4;
        });
        return true;
      },
      e(e, { d, ziele }) { for (const t of ziele) e.w.spaeter(0.03, () => { if (t.tot) return; e.w.erschuettern(t); e.w.puppen.betaeuben?.(t, d.halten, 0.5); }); },
      r(e, { d, m }) { e.fk.buff.fluss = d.dauer; e.zb.bodenSchlag(m, { st: 0.8, r: 1.4 }); },
      rBild(e) { if (e.selten('grab', 0.22) && e.w.steuerung.v?.lengthSq() > 1) e.zb.maulwurf?.(e.fk.aufBoden(e.fk.fuss())); },
      rEnde(e, { d, m, ziel }) { e.zb.einschlag(m.clone().setY(m.y + 0.2), V(0, -1, 0), { radius: d.rStoss, boden: m }); e.w.effekte.wucht?.({ wackeln: 9 }); for (const t of e.fk.ziele(m, d.rStoss)) if (t !== ziel) e.w.erdStoss(t, d.schadenStoss, V(t.p.x - m.x, 0, t.p.z - m.z), 0.8, { hoch: d.hoch, um: true }); },
      tanz(e, { d, t }) {
        if (!e.selten('tanz', 0.4)) return; const m = e.fk.aufBoden(t.p); e.zb.steinSprung(m);
        for (const x of e.fk.ziele(m, d.r)) e.w.treffer(x, d.schaden, { punkt: x.rumpf.clone(), richtung: V(0, 0, 1), art: 'zauber', wucht: 0.5, reaktion: 'leicht', kippen: false });
      },
    },
    schuetze: {
      tipp(e, { d, p, war }) { e.knall(p, d.r, d.schaden, { ausser: war ? [war] : [], wucht: 0.6, reaktion: 'leicht', st: 0.9 }); e.zb.steinSprung(e.fk.aufBoden(p)); },
      halten(e, { d, p, war }) { e.knall(p, d.r, d.schaden, { ausser: war ? [war] : [], wucht: 1.2, st: 1.3 }); for (let i = 0; i < 4; i++) e.w.spaeter(i * 0.03, () => e.zb.steinSprung(e.fk.aufBoden(p.clone().add(V(Math.sin(i * 1.6 + 0.4) * 1.1, 0, Math.cos(i * 1.6 + 0.4) * 1.1))))); },
      // Splitterhagel: Steinbrocken im Kegel, am Ende brechen Dornen auf (Treffer macht der Grundangriff)
      e(e, { d, a, m, dir, halb }) {
        const zu = u => m.clone().addScaledVector(dir.clone().applyAxisAngle(V(0, 1, 0), u * halb), d.weite);
        e.zb.dreckwurf(a.clone(), zu(0).setY(a.y - 0.5), { treffer: false, krumen: 12, streuung: halb * 50, weite: d.weite });
        for (const u of [-0.75, -0.25, 0.25, 0.75]) { e.zb.schussSpur(a.clone(), zu(u).setY(m.y + 0.6), 42, { st: 1.5 }); e.w.spaeter(d.weite / 42, () => e.zb.steinSprung(e.fk.aufBoden(zu(u)))); }
      },
      // Felsspieß: Spitzen brechen vom Schützen bis zum Ende der Linie auf
      q(e, { d, dir, blick }) { e.w.spitzen({ weite: d.weite, breite: d.breite, schaden: d.schaden, hoch: d.hoch }, { m: e.fk.aufBoden(e.fk.fuss().addScaledVector(dir, 0.3)), richtung: blick, art: 'schuss' }); return true; },
      r(e, { d, t }) { e.versenken(t, d.betaeubung ?? 2.5); for (const x of e.fk.ziele(t.p, d.r)) if (x !== t) e.versenken(x, d.nachbar); e.zb.bodenSchlag(e.fk.aufBoden(t.p), { st: 1.1, r: d.r }); },
      f(e, { a, dir, blick, L, ziele }) { const f = e.fk.fuss(); e.zb.spitzen(e.fk.aufBoden(f), { richtung: blick, weite: Math.min(L, 16), breite: 1.4, ziele: ziele.slice(0, 5).map(x => ({ folgen: () => x.t.rumpf })) }); for (const { t } of ziele) if (!t.tot) e.w.puppen.hoch?.(t, 1); },
    },
  },

  blut: {
    krieger: {
      tipp(e, { d, ziele }) { for (const t of ziele) { e.wunden(t, d.blut - 1); e.trinken(t, d.heil); } },
      halten(e, { d, ziele }) { for (const t of ziele) { e.wunden(t, 1); e.trinken(t, d.heil); } },
      q(e, { d, dir, ziele, weite, dauer }) { ziele.forEach(({ t, entlang }, i) => e.w.spaeter(Math.max(0, entlang) / Math.max(0.1, weite) * dauer + 0.02, () => { if (i < 4) e.strahlAb(t, dir, 1.2); e.wunden(t, d.blut - 1); e.trinken(t, d.heil); })); },
      e(e, { d, ziele }) { let n = 0; for (const t of ziele) { e.wunden(t, d.blut - 1); if (!n++) e.trinken(t, d.heil); } },
      // Blutsturz: alle Wunden platzen
      r(e, { d, ziele }) { for (const t of ziele) { const n = t.blut?.n || 0; if (!n || t.tot) continue; t.blut = null; e.zb.blutFontaene(t.rumpf.clone(), { boden: t.p.y }); e.w.treffer(t, n * d.jeStapel, { punkt: t.rumpf.clone(), wucht: 0.8, art: 'blut', krit: n > 2, reaktion: 'schwer' }); e.trinken(t, n * 1.5); } },
      // Blutmondwelle: kehrt um und trifft auf dem Rückweg noch einmal
      f(e, { d, m, dir, blick, weite, tempo, ziele }) {
        for (const { t, entlang } of ziele) e.w.spaeter(Math.max(0, entlang) / tempo + 0.02, () => e.trinken(t, d.heil));
        e.w.spaeter(weite / tempo + 0.35, () => {
          const a = m.clone().addScaledVector(dir, weite), zu = dir.clone().negate(); e.zb.klingenwelle(e.fk.aufBoden(a), { richtung: blick + Math.PI, weite: weite - 1, tempo, breite: 1.5, hoehe: 1.9, st: 0.7, ton: false });
          for (const { t, entlang } of e.fk.linie(a, zu, weite - 0.5, 1.6)) e.w.spaeter(Math.max(0, entlang) / tempo, () => { if (t.tot) return; e.fk.hieb(t, 24, { wucht: 0.9, krit: true, richtung: zu.clone() }); e.trinken(t, d.heil); });
        });
      },
    },
    schurke: {
      tipp(e, { d, ziele }) { for (const t of ziele) { e.wunden(t, d.blut - 1); e.trinken(t, d.heil); } },
      halten(e, { d, dir, ziele, weite, dauer }) { for (const { t, entlang } of ziele) { const blutet = t.blut?.n > 0; e.w.spaeter(Math.max(0, entlang) / Math.max(0.1, weite) * dauer + 0.02, () => { e.strahlAb(t, dir); if (blutet) e.trinken(t, d.heil); }); } },
      q(e, { d, t }) { if (!t) return; const f = e.fk.fuss(); e.strahlAb(t, V(t.p.x - f.x, 0, t.p.z - f.z).normalize(), 1.2); if ((t.blut?.n || 0) > 1) e.trinken(t, d.heil); e.wunden(t, d.blut - 1); },
      e(e, { d, ziele }) { const f = e.fk.fuss(); ziele.forEach((t, i) => e.w.spaeter(0.02, () => { if (i < 4) e.strahlAb(t, V(t.p.x - f.x, 0, t.p.z - f.z).normalize()); e.wunden(t, d.blut - 1); })); },
      rBild(e, { d, H, dW }) {
        if ((H.tick += dW) < 0.5) return; H.tick = 0;
        for (const t of e.fk.ziele(e.fk.fuss(), d.r)) { e.w.treffer(t, d.schadenJe, { punkt: t.rumpf.clone(), art: 'dot', wucht: 0.05, reaktion: 'keine' }); e.trinken(t, d.heilJe); }
      },
      tanz(e, { d, t, schaden }) { e.trinken(t, schaden * d.raub); },
    },
    schuetze: {
      tipp(e, { d, t }) { if (t) e.wunden(t, d.blut - 1); },
      halten(e, { d, war }) { if (war) e.trinken(war, d.heil); },
      q(e, { d, a, ende, dir, ziele }) { e.zb.schussSpur(a.clone(), ende.clone(), 90, { st: 2.4 }); ziele.forEach(({ t, s }, i) => e.w.spaeter(s / 90 + 0.02, () => { if (i < 4) e.strahlAb(t, dir, 1.2); e.wunden(t, d.blut - 1); e.trinken(t, d.heil); })); },
      // Nadelkranz: jede Nadel reißt eine eigene Wunde
      e(e, { d, a, m, dir, halb, ziele }) {
        const Z = ziele.map(x => x.puppe);
        for (let i = 0; i < 7; i++) {
          const t = Z.length ? Z[i % Z.length] : null, rd = dir.clone().applyAxisAngle(V(0, 1, 0), (i / 6 - 0.5) * 2 * halb), b = t ? t.rumpf.clone().add(V((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5, 0)) : a.clone().addScaledVector(rd, d.weite).setY(m.y + 0.4 + Math.random());
          e.w.spaeter(i * 0.03, () => { const flug = e.zb.elementGeschoss(a.clone(), b, 48, 0.75, { nadel: true, prall: !t }); if (t) e.w.spaeter(flug || 0.1, () => { if (!t.tot) e.fk.hieb(t, d.schadenJe, { art: 'schuss', wucht: 0.35, richtung: dir.clone(), reaktion: 'leicht', stopp: i === 0 }); }); });
        }
        return true;
      },
      r(e, { d, t }) { e.wunden(t, 1); e.band = { t, bis: e.w.weltZeit + d.dauer, r: d.r, anteil: d.anteil, summe: 0 }; for (const x of e.fk.ziele(t.p, d.r)) if (x !== t) e.zb.blutFaden(t.rumpf.clone(), { folgen: () => x.rumpf.clone() }, { dick: 1.6, immer: true }); },
      f(e, { d, ziele }) { for (const { t } of ziele) e.trinken(t, d.heil); },
    },
  },
};

// ---------- Bausteine, die mehrere Elemente teilen ----------
Object.assign(WaffenElement.prototype, {
  // Sichel, die vom Hieb weiterfliegt: trifft jeden auf der Bahn einmal, wenn sie ankommt
  sichel(d, { m, dir, blick, ausser = [], tempo = 20 }, fn) {
    this.zb.sichelwurf(m, { richtung: blick, weite: d.weite, tempo, breite: d.breite, hoehe: 1.5 });
    for (const { t, entlang } of this.fk.linie(m, dir, d.weite, d.breite)) if (!ausser.includes(t) && this.fk.sicht(this.fk.brust(), t)) this.w.spaeter(Math.max(0, entlang) / tempo, () => { if (t.tot) return; this.w.treffer(t, d.schaden, { punkt: t.rumpf.clone(), richtung: dir.clone(), wucht: 0.6, art: 'zauber', bild: 'kit', reaktion: 'leicht' }); fn?.(t); });
  },
  // Schurke E als fliegender Schnitt. Gibt die Ziele zurück (die Treffer macht er selbst)
  fliegen(d, { p, dir, blick, breite, tempo }, fn) {
    const Z = this.fk.linie(p, dir, d.weite, breite).filter(x => this.fk.sicht(this.fk.brust(), x.t));
    this.zb.sichelwurf(this.fk.aufBoden(p), { richtung: blick, weite: d.weite, tempo, breite, hoehe: 1.45 });
    for (const { t, entlang } of Z) this.w.spaeter(Math.max(0, entlang) / tempo, () => { if (t.tot) return; this.fk.hieb(t, d.schaden, { richtung: dir.clone(), wucht: 1.0, reaktion: this.schussReaktion(t) || 'schwer' }); fn?.(t); if (d.blutung) this.fk.dot(t, d.blutung, d.dauer, { bild: true }); });
    return Z.map(x => x.t);
  },
  // Ziel treibt weite m in dauer s mit (Flutritt, Sogstich, Wasserstrahl)
  mitreissen(t, dir, weite, dauer) {
    if (!t || t.tot) return; const w = this.w, v = weite * (t.w?.standhaft ? 0.35 : 1) / Math.max(0.15, dauer); let zeit = 0;
    w.laeufe.push(dW => { zeit += dW; if (t.tot || zeit > Math.max(0.15, dauer)) return false; w.puppen.halten?.(t, 0.35); w.puppen.zug?.(t, V(dir.x * v * dW, 0, dir.z * v * dW)); return true; });
  },
  // Ziel sinkt s Sekunden ein und kommt nicht weg
  versenken(t, s) {
    if (!t || t.tot) return; const w = this.w, dauer = s * (t.w?.standhaft ? 0.5 : 1);
    w.erschuettern(t); w.puppen.betaeuben?.(t, dauer, 1); if (!t.w || t.w.eigen) return;
    t.versenkt = true; w.puppen.versenken?.(t, 0.7, 0.25);
    w.spaeter(dauer, () => { if (t.versenkt) { t.versenkt = false; w.puppen.versenken?.(t, 0, 0.25); } });
  },
});
