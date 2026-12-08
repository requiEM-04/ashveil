// Klassen: Waffen-Pool, drei Fähigkeiten (Q, E, R) und Ulti (F). Alle Namen sind Vorschläge.
// Magier: Q, E und F kommen aus dem Element-Blatt (Zauber in waffen.js), R Strahl von hier.
// Ulti: die Klasse gibt die Wirkung, die Waffe die Form. Jede Ulti friert die Welt kurz ein und färbt sie grau (auch beim Mitspieler).
// Farben der Wirkungen kommen aus dem Element-Blatt (kante); nur Heilung und Segen leuchten golden.
import * as T from 'drei';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const GOLD = '#e2b85a';

export const KLASSEN = {
  krieger: { titel: 'Krieger', farbe: '#c4303b', rolle: 'Hält stand, stößt vor', waffen: ['schwert', 'hammer'], kit: ['sturmschritt', 'schildwall', 'herausfordern'], ulti: 'unbeugsam',
    zeichen: '<path d="M16 3v19M10 21h12M16 22v6M13.5 28h5M16 3l-2.2 3.6v15.4h4.4V6.6z"/>' },
  berserker: { titel: 'Berserker', farbe: '#d0662c', rolle: 'Ansturm und Raserei', waffen: ['hammer', 'schwert'], kit: ['ansturm', 'durchschlag', 'raserei'], ulti: 'wutausbruch',
    zeichen: '<path d="M8 27l12-12M17 6l9 9-4 2-7-7zM6 20l6 6"/><path d="M24 22c2 1 3 3 3 5M21 25c1 1 1 2 1 3"/>' },
  schurke: { titel: 'Schurke', farbe: '#7d8c94', rolle: 'Aus dem Schatten, Blutung', waffen: ['schwert', 'pistole'], kit: ['schattenschritt', 'tieferSchnitt', 'verbergen'], ulti: 'schattentanz',
    zeichen: '<path d="M6 26L22 6l3 3L9 26z"/><path d="M5 9c4-3 9-3 12 0M18 25c3 2 7 2 9-1"/>' },
  schuetze: { titel: 'Schütze', farbe: '#bfa168', rolle: 'Zielen, Streuen, Festnageln', waffen: ['muskete', 'pistole'], kit: ['gezielt', 'streuladung', 'festnageln'], ulti: 'feuerFrei',
    zeichen: '<circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="2.4"/><path d="M16 3v6M16 23v6M3 16h6M23 16h6"/>' },
  heiler: { titel: 'Heiler', farbe: '#d9b25a', rolle: 'Heilt und stärkt sich selbst', waffen: ['buch', 'hammer'], kit: ['wundnaht', 'segen', 'schutzwort'], ulti: 'wiedergeburt',
    zeichen: '<path d="M13 5h6v8h8v6h-8v8h-6v-8H5v-6h8z"/>' },
  magier: { titel: 'Magier', farbe: '#2fb39a', rolle: 'Zauber des Elements', waffen: ['buch'], kit: ['element_q', 'element_e', 'strahl'], ulti: 'element',
    zeichen: '<path d="M16 9c-3-2.2-7-2.6-11-1.6v16c4-1 8-.6 11 1.6 3-2.2 7-2.6 11-1.6v-16c-4-1-8-.6-11 1.6zM16 9v16"/><path d="M21 4.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z"/>' },
  hexer: { titel: 'Hexer', farbe: '#8d47b0', rolle: 'Leben statt Abklingzeit, Flüche', waffen: ['buch'], kit: ['blutschuld', 'fluch', 'entfesselt'], ulti: 'pakt',
    zeichen: '<path d="M16 4c5 5 8 9 8 14a8 8 0 0 1-16 0c0-5 3-9 8-14z"/><path d="M12 19c1 2 3 3 5 2"/>' },
  anfuehrer: { titel: 'Anführer', farbe: '#9e1c26', rolle: 'Befehle, Zonen, Banner', waffen: ['schwert', 'pistole'], kit: ['sammeln', 'nochEinmal', 'feuerleitung'], ulti: 'banner',
    zeichen: '<path d="M8 29V4"/><path d="M8 5h16l-4 5 4 5H8"/>' },
  // zum Testen (nicht in der Heldenwahl): alle Waffen, Zauber wie beim Magier
  alle: { titel: 'Alle Waffen', farbe: '#a49d8e', rolle: 'zum Testen', test: true, waffen: ['schwert', 'hammer', 'pistole', 'muskete', 'buch'], kit: ['element_q', 'element_e', 'strahl'], ulti: 'element', zeichen: '<path d="M6 6h8v8H6zM18 6h8v8h-8zM6 18h8v8H6zM18 18h8v8h-8z"/>' },
};

// Fähigkeiten: titel, zeichen (Bild im HUD, anzeige.js), abkling (s), Zahlen
export const FAEHIG = {
  sturmschritt: { titel: 'Sturmschritt', zeichen: 'dash', abkling: 6, weite: 7, dauer: 0.24, schaden: 16, wucht: 0.9, text: 'Stürmt 7 m vor, trifft alles auf dem Weg' },
  schildwall: { titel: 'Schildwall', zeichen: 'schild', abkling: 12, dauer: 4, text: '4 s halber Schaden, etwas langsamer' },
  herausfordern: { titel: 'Herausfordern', zeichen: 'ruf', abkling: 14, r: 8, betaeubung: 0.8, dauer: 6, mal: 1.25, text: 'Gegner im Umkreis stocken und nehmen 6 s mehr Schaden' },
  ansturm: { titel: 'Ansturm', zeichen: 'dash', abkling: 7, weite: 10, dauer: 0.3, schaden: 22, wucht: 1.3, text: 'Rennt 10 m durch alles hindurch und wirft um' },
  durchschlag: { titel: 'Durchschlag', zeichen: 'schlag', abkling: 8, r: 3, schaden: 45, betaeubung: 0.6, text: 'Sprung und Schlag von oben mit Aufschlag' },
  raserei: { titel: 'Raserei', zeichen: 'wut', abkling: 16, dauer: 6, text: '6 s schnellere Hiebe, mehr Schaden, Treffer heilen' },
  schattenschritt: { titel: 'Schattenschritt', zeichen: 'schatten', abkling: 7, weite: 12, text: 'Hinter das Ziel am Fadenkreuz, nächster Treffer kritisch' },
  tieferSchnitt: { titel: 'Tiefer Schnitt', zeichen: 'schnitt', abkling: 6, schaden: 18, blutung: 6, dauer: 6, text: 'Schnitt nach vorn, Blutung 6 s' },
  verbergen: { titel: 'Verbergen', zeichen: 'nebel', abkling: 15, dauer: 5, text: '5 s unbemerkt, erster Treffer doppelt' },
  gezielt: { titel: 'Gezielter Schuss', zeichen: 'zielen', abkling: 8, mal: 2.5, text: 'Nächster Schuss zweieinhalbfach' },
  streuladung: { titel: 'Streuladung', zeichen: 'streu', abkling: 7, weite: 9, winkel: 1.2, schaden: 26, text: 'Kegel 9 m, stößt zurück' },
  festnageln: { titel: 'Festnageln', zeichen: 'nagel', abkling: 12, schaden: 20, betaeubung: 2.5, text: 'Schuss am Fadenkreuz hält das Ziel 2,5 s fest' },
  wundnaht: { titel: 'Wundnaht', zeichen: 'heil', abkling: 8, heil: 35, text: 'Heilt 35 Leben' },
  segen: { titel: 'Segen', zeichen: 'segen', abkling: 16, dauer: 8, text: '8 s schneller und stärker' },
  schutzwort: { titel: 'Schutzwort', zeichen: 'huelle', abkling: 14, dauer: 6, huelle: 45, text: 'Hülle fängt 45 Schaden ab' },
  strahl: { titel: 'Strahl', zeichen: 'strahl', abkling: 7, weite: 18, schaden: 14, ticks: 3, text: 'Strahl 18 m bis zum Fadenkreuz' },
  blutschuld: { titel: 'Blutschuld', zeichen: 'blut', abkling: 7, weite: 14, schaden: 8, ticks: 4, heil: 0.6, text: 'Saugt das Ziel aus, heilt dich' },
  fluch: { titel: 'Fluch', zeichen: 'fluch', abkling: 9, dauer: 6, mal: 1.3, blutung: 5, text: 'Ziel nimmt 6 s mehr Schaden und siecht' },
  entfesselt: { titel: 'Entfesselter Schlag', zeichen: 'spitzen', abkling: 3, kosten: 12, weite: 10, schaden: 36, text: 'Kostet 12 Leben statt Abklingzeit: Spitzen in einer Linie' },
  sammeln: { titel: 'Sammeln', zeichen: 'sammeln', abkling: 9, r: 4.5, schaden: 20, heil: 15, text: 'Druckwelle um dich, heilt 15' },
  nochEinmal: { titel: 'Noch einmal!', zeichen: 'zurueck', abkling: 16, text: 'Q und R sofort wieder bereit' },
  feuerleitung: { titel: 'Feuerleitung', zeichen: 'zone', abkling: 14, r: 5, dauer: 6, mal: 1.35, text: 'Zone am Fadenkreuz: Gegner darin nehmen mehr Schaden' },
};

// Ulti: Wirkung je Klasse, Form je Waffe
export const ULTI_WIRKUNG = {
  unbeugsam: { titel: 'Unbeugsam', text: '6 s kaum Schaden, heilt 25' },
  wutausbruch: { titel: 'Wutausbruch', text: '8 s Raserei, heilt 20' },
  schattentanz: { titel: 'Schattentanz', text: '6 s jeder Treffer kritisch' },
  feuerFrei: { titel: 'Feuer frei', text: '8 s ohne Nachladen' },
  wiedergeburt: { titel: 'Wiedergeburt', text: 'Volles Leben, 8 s Segen' },
  pakt: { titel: 'Pakt', text: '8 s ohne Abklingzeit, Fähigkeiten kosten Leben' },
  banner: { titel: 'Lebendes Banner', text: 'Banner 10 s: mehr Schaden und Leben, drei Stöße' },
};
export const ULTI_FORM = {
  schwert: { titel: 'Klingenwelle', zeichen: 'klinge', clip: 'Schwert_Sprung', treff: 35 / 30 },
  hammer: { titel: 'Erdstoß', zeichen: 'erde', clip: 'Hammer_Hieb3', treff: 25 / 30 },
  pistole: { titel: 'Schnellfeuer', zeichen: 'salve', clip: 'Pistole_Zielen', treff: 0 },
  muskete: { titel: 'Durchschuss', zeichen: 'durchschuss', clip: 'Muskete_Zielen', treff: 0 },
  buch: { titel: 'Siegel', zeichen: 'siegel', clip: 'Zauber_Glutring', treff: 23 / 30 },
};
const U = { frost: 0.12, los: 1.15 };   // Ulti der Klassen: Einfrieren ab frost, Entladung bei los (s ab F)

export class Faehigkeiten {
  constructor(w) {
    this.w = w;
    this.cd = { q: 0, e: 0, r: 0 };
    this.nun = null;          // laufende Fähigkeit (sperrt die Waffe)
    this.ultiNun = null;      // laufende Ulti der Klasse
    this.buff = {};           // Name → Rest (s)
    this.huelle = 0;          // Schutzwort: fängt so viel Schaden ab
    this.marken = new Map();  // Ziel → { gefordert, fluch, zone } bis (Welt-Zeit)
    this.dots = [];           // Blutung, Fluch: { ziel, rest, proS, takt }
    this.zonen = [];          // Feuerleitung, Banner
    this.naechster = null;    // nächster Treffer stärker: { mal, krit, bis }
    this.takt = 0;
  }
  get K() { return KLASSEN[this.w.klasse]; }
  get magier() { return this.K?.ulti === 'element'; }
  def(k) { const id = this.K?.kit['qer'.indexOf(k)]; return id && FAEHIG[id] ? { id, ...FAEHIG[id] } : null; }
  get verborgen() { return (this.buff.verborgen || 0) > 0; }
  get farbe() { return this.w.E.kante; }

  // ---------- Werte für Waffen, Steuerung und Treffer ----------
  get hiebMal() { return (this.buff.raserei > 0 ? 1.35 : 1) * (this.buff.segen > 0 ? 1.15 : 1); }
  get laufMal() { return (this.buff.segen > 0 ? 1.3 : 1) * (this.buff.schildwall > 0 ? 0.75 : 1); }
  imBanner() { const f = this.w.steuerung.fuss; return this.zonen.some(z => z.art === 'banner' && Math.hypot(f.x - z.p.x, f.z - z.p.z) < z.r); }
  // Schaden des Helden an ziel (art: hieb, schuss, zauber, dot)
  mal(ziel, art) {
    let m = 1, krit = false;
    if (this.buff.segen > 0) m *= 1.25;
    if (this.buff.raserei > 0) m *= 1.15;
    if (this.imBanner()) m *= 1.4;
    if (this.buff.schatten > 0 && art !== 'dot') { m *= 1.5; krit = true; }
    const mk = this.marken.get(ziel), jetzt = this.w.weltZeit;
    if (mk) {
      if (mk.gefordert > jetzt) m *= FAEHIG.herausfordern.mal;
      if (mk.fluch > jetzt) m *= FAEHIG.fluch.mal;
    }
    if (this.zonen.some(z => z.art === 'leitung' && Math.hypot(ziel.p.x - z.p.x, ziel.p.z - z.p.z) < z.r)) m *= FAEHIG.feuerleitung.mal;
    if (art !== 'dot' && this.naechster && (!this.naechster.art || this.naechster.art === art)) { m *= this.naechster.mal; krit = krit || this.naechster.krit; this.naechster = null; }
    if (this.verborgen && art !== 'dot') { m *= 2; krit = true; this.buff.verborgen = 0; this.verbergenEnde(); }
    return { m, krit };
  }
  // nach einem Treffer: Raserei heilt
  nachTreffer(ziel, n) { if (this.buff.raserei > 0) this.heilen(n * 0.2, false); }
  // Schaden am Helden: Schildwall, Unbeugsam, Hülle
  abfangen(n) {
    if (this.buff.unbeugsam > 0) n *= 0.4;
    if (this.buff.schildwall > 0) n *= 0.5;
    if (this.huelle > 0) { const a = Math.min(this.huelle, n); this.huelle -= a; n -= a; if (this.huelle <= 0) this.buff.schutzwort = 0; }
    return Math.round(n);
  }
  heilen(n, zahl = true) {
    const z = this.w.zustand; if (!z || z.tot) return;
    const vorher = z.leben;
    z.leben = Math.min(z.max, z.leben + n);
    if (zahl && z.leben - vorher >= 1) this.w.zahlen.zeige(this.brust(), z.leben - vorher, { text: '+' + Math.round(z.leben - vorher), farbe: '#9be07a' });
  }
  kosten(n) { const z = this.w.zustand; if (z && !z.tot) { z.leben = Math.max(1, z.leben - n); this.w.zahlen.zeige(this.brust(), n, { eigen: true }); } }
  brust() { return this.w.steuerung.fuss.clone().setY(this.w.steuerung.fuss.y + 1.3); }
  fuss() { return this.w.steuerung.fuss.clone(); }
  blick() { return this.w.kam.gier + Math.PI; }
  vorne() { const b = this.blick(); return V(Math.sin(b), 0, Math.cos(b)); }
  ziele(p, r, dy = 2) { return this.w.puppen.liste.filter(t => Math.hypot(t.p.x - p.x, t.p.z - p.z) < r + (t.radius ?? 0.3) && Math.abs(t.p.y - p.y) < dy); }
  // Ziele entlang einer Linie ab p in Richtung d (eben), bis weite, halbe Breite b
  linie(p, d, weite, b = 1) {
    const out = [];
    for (const t of this.w.puppen.liste) {
      const rx = t.p.x - p.x, rz = t.p.z - p.z, entlang = rx * d.x + rz * d.z, quer = Math.abs(rx * d.z - rz * d.x);
      if (entlang > -0.3 && entlang < weite + 0.5 && quer < b + (t.radius ?? 0.3) && Math.abs(t.p.y - p.y) < 2.5) out.push({ t, entlang });
    }
    return out.sort((a, b2) => a.entlang - b2.entlang);
  }
  fadenkreuz(max = 30) { const z = this.w.zielpunkt(max); return { punkt: z.punkt, richtung: z.richtung, ziel: this.w.zielFuer(z, 0.12, max) }; }
  hand() { return this.w.held.punkt(this.w.waffe.art === 'zauber' ? 'Middle1L' : 'Middle1R') || this.brust(); }
  hieb(t, n, o = {}) { if (!t.tot) this.w.treffer(t, Math.round(n), { punkt: t.rumpf.clone(), art: 'hieb', wucht: 0.6, ...o }); }

  // Clip passend zur Waffe: hieb (schneller Schlag), boden (Schlag in den Boden), schuss, zauber
  clip(art, o = {}) {
    const w = this.w.waffe, h = this.w.held;
    const name = art === 'schuss' ? (w.name === 'muskete' ? 'Muskete_Schuss' : 'Pistole_Schuss')
      : art === 'zauber' ? 'Zauber_Feuerkugel'
      : art === 'boden' ? (w.name === 'hammer' ? 'Hammer_Hieb3' : w.art === 'nah' ? 'Schwert_Sprung' : 'Zauber_Glutring')
      : w.art === 'nah' ? (w.name === 'hammer' ? 'Hammer_Hieb1' : 'Schwert_Hieb1') : w.art === 'fern' ? (w.name === 'muskete' ? 'Muskete_Schuss' : 'Pistole_Schuss') : 'Zauber_Feuerkugel';
    if (!h.hat(name)) return { name, dauer: 0.4 };
    return { name, dauer: h.spiele(name, { voll: true, ein: 0.05, aus: 0.2, ...o }) };
  }

  // ---------- Je Schritt ----------
  // gibt true zurück, solange eine Fähigkeit oder die Ulti die Waffe sperrt
  bild(dt, e) {
    const w = this.w, dW = w.gefroren ? 0 : dt;
    for (const k of ['q', 'e', 'r']) this.cd[k] = Math.max(0, this.cd[k] - dt);
    for (const b of Object.keys(this.buff)) { const vorher = this.buff[b]; this.buff[b] = Math.max(0, this.buff[b] - dW); if (vorher > 0 && this.buff[b] <= 0) this.buffEnde(b); }
    if (this.buff.feuerFrei > 0) for (const k of Object.keys(w.laden)) w.laden[k] = 0;
    if (this.naechster && this.naechster.bis < w.weltZeit) this.naechster = null;
    this.dotsBild(dW);
    this.zonenBild(dW);
    this.auraBild(dW);
    const K = this.K;
    // Taste während eines laufenden Angriffs oder Zaubers: 0,5 s vormerken, dann auslösen
    if (this.vorgemerkt && (this.vorgemerkt.t -= dt) <= 0) this.vorgemerkt = null;
    const frei = !this.nun && !this.ultiNun && !w.angriff && !w.zauberNun;
    if (K && e && !frei) for (const [k, code] of [['q', 'KeyQ'], ['e', 'KeyE'], ['r', 'KeyR']]) if (e.neu(code) && this.def(k)) this.vorgemerkt = { k, t: 0.5 };
    if (K && e && frei) {
      for (const [k, code] of [['q', 'KeyQ'], ['e', 'KeyE'], ['r', 'KeyR']]) {
        if (!e.neu(code) && this.vorgemerkt?.k !== k) continue;
        this.vorgemerkt = null;
        const d = this.def(k); if (!d) continue;
        if (this.buff.pakt > 0) { if (d.id !== 'entfesselt') this.kosten(6); }
        else if (this.cd[k] > 0) { w.zuFrueh(k); continue; }
        this.start(k, d);
        break;
      }
      if (!this.magier && !this.nun && e.neu('KeyF')) { if (w.ulti >= 1) this.ultiStart(); else w.zuFrueh('f'); }
    }
    if (this.ultiNun) { this.ultiBild(dt, e); if (this.ultiNun?.sperrt) return true; }
    if (this.nun) {
      const n = this.nun;
      n.t += dt;
      if (n.blick != null) { w.steuerung.mod.blick = n.blick; w.steuerung.mod.tempo = n.tempo ?? 0.5; }
      n.schritt?.(n, dt);
      if (n.t >= n.dauer) this.nun = null;
      return !!this.nun && !n.frei;
    }
    return false;
  }

  start(k, d) {
    const w = this.w;
    this.cd[k] = d.abkling;
    const n = { id: d.id, t: 0, dauer: 0.3, d };
    this.nun = n;
    const f = this[d.id];
    if (f) f.call(this, n, d); else this.nun = null;
  }

  // ---------- Fähigkeiten ----------
  dashTreffer(n, d) {
    const w = this.w, s = w.steuerung, dir = this.vorne(), p = this.fuss();
    const frei = Math.max(0, Math.min(d.weite, w.weltWeg(p.clone().setY(p.y + 1), dir, d.weite, 0.3) - 0.4));
    s.dashStart(dir, frei, d.dauer);
    n.blick = Math.atan2(dir.x, dir.z); n.tempo = 0; n.dauer = d.dauer + 0.25;
    for (const { t, entlang } of this.linie(p, dir, frei, 1.1)) w.spaeter(Math.max(0, entlang / frei * d.dauer), () => { this.hieb(t, d.schaden, { wucht: d.wucht, richtung: dir.clone() }); });
    this.clip('hieb', { tempo: 1.5 });
    w.effekte.wucht?.({ wackeln: 4 });
    let spur = 0;
    n.schritt = (n2, dt) => {
      spur -= dt;
      if (spur <= 0 && n2.t < d.dauer) { spur = 0.03; w.effekte.spur(this.brust(), this.farbe, 0.9); }
      if (!n2.ende && n2.t >= d.dauer) { n2.ende = true; w.effekte.hiebBogen(this.brust(), n2.blick, this.farbe, 1.8, true); w.effekte.ring(this.fuss(), this.farbe, 1.6, 0.35); }
    };
  }
  sturmschritt(n, d) { this.dashTreffer(n, d); }
  ansturm(n, d) { this.dashTreffer(n, d); this.w.effekte.funken(this.brust(), this.farbe, 16, 6, 0.5); }

  schildwall(n, d) {
    this.buff.schildwall = d.dauer; n.dauer = 0.15;
    this.w.effekte.ring(this.fuss(), this.farbe, 1.4, 0.5);
    this.w.effekte.blitz(this.brust(), this.farbe, 1.8, 0.25);
  }
  herausfordern(n, d) {
    const w = this.w, p = this.fuss();
    n.dauer = 0.35; n.blick = this.blick(); n.tempo = 0.3;
    w.effekte.ring(p, this.farbe, d.r, 0.6); w.effekte.ring(p, '#ffffff', d.r * 0.6, 0.4);
    w.effekte.blitz(this.brust(), this.farbe, 3, 0.3); w.effekte.wucht?.({ wackeln: 8 });
    for (const t of this.ziele(p, d.r)) {
      w.puppen.betaeuben(t, d.betaeubung, 0.5);
      this.marke(t, 'gefordert', d.dauer);
      w.effekte.strahl(this.brust(), t.rumpf.clone(), this.farbe, 0.12, 0.25, false);
    }
  }
  durchschlag(n, d) {
    const w = this.w, dir = this.vorne(), nah = w.waffe.art === 'nah';
    const c = this.clip('boden', { tempo: nah ? 1.15 : 1.2 });
    const treff = (c.name === 'Schwert_Sprung' ? 35 / 30 : c.name === 'Hammer_Hieb3' ? 25 / 30 : 23 / 30) / (nah ? 1.15 : 1.2);
    n.blick = Math.atan2(dir.x, dir.z); n.tempo = 0; n.dauer = treff + 0.3;
    w.steuerung.dashStart(dir, 2.5, treff * 0.8, true);
    n.schritt = n2 => {
      if (n2.fertig || n2.t < treff) return;
      n2.fertig = true;
      const p = this.fuss().addScaledVector(dir, 1.4);
      const b = w.boden(p.clone().setY(p.y + 1), 3) || p;
      w.zauberbild.bodenStoss(b, { radius: d.r });
      w.effekte.ring(b, this.farbe, d.r, 0.45); w.effekte.wucht?.({ wackeln: 14 }); w.stopp = 0.08;
      for (const t of this.ziele(b, d.r)) { this.hieb(t, d.schaden, { wucht: 1.1, richtung: V(t.p.x - b.x, 0, t.p.z - b.z).normalize() }); w.puppen.betaeuben(t, d.betaeubung, 0.5); }
    };
  }
  raserei(n, d) {
    this.buff.raserei = d.dauer; n.dauer = 0.1;
    this.w.effekte.blitz(this.brust(), this.farbe, 2.6, 0.3); this.w.effekte.ring(this.fuss(), this.farbe, 2.4, 0.4);
  }
  schattenschritt(n, d) {
    const w = this.w, s = w.steuerung, fk = this.fadenkreuz(d.weite);
    const von = this.fuss();
    let ziel, blick;
    if (fk.ziel) {
      const t = fk.ziel, r = V(t.p.x - von.x, 0, t.p.z - von.z).normalize();
      ziel = t.p.clone().addScaledVector(r, 1.2); blick = Math.atan2(-r.x, -r.z);
    } else {
      const dir = this.vorne(), frei = Math.max(0, Math.min(8, w.weltWeg(von.clone().setY(von.y + 1), dir, 8, 0.3) - 0.4));
      ziel = von.clone().addScaledVector(dir, frei); blick = Math.atan2(dir.x, dir.z);
    }
    const b = w.boden(ziel.clone().setY(ziel.y + 1.5), 4) || ziel;
    w.effekte.rauch(this.brust(), { n: 8, farbe: '#141015', groesse: 0.9, dauer: 0.8 });
    s.zurueck(b, blick);
    w.kam.gier = blick - Math.PI;
    w.effekte.rauch(b.clone().setY(b.y + 1), { n: 8, farbe: '#141015', groesse: 0.9, dauer: 0.8 });
    w.effekte.blitz(b.clone().setY(b.y + 1.1), this.farbe, 1.6, 0.2);
    this.naechster = { mal: 1.5, krit: true, bis: w.weltZeit + 4 };
    n.dauer = 0.1;
  }
  tieferSchnitt(n, d) {
    const w = this.w, dir = this.vorne(), p = this.fuss();
    n.blick = Math.atan2(dir.x, dir.z); n.tempo = 0.4; n.dauer = 0.35;
    this.clip('hieb', { tempo: 1.6 });
    w.spaeter(0.15, () => {
      w.effekte.hiebBogen(this.brust(), n.blick, this.farbe, 2, false);
      for (const { puppe: t } of w.puppen.imBogen(p, n.blick, 2.6, 1.0)) { this.hieb(t, d.schaden, { richtung: dir.clone() }); this.dot(t, d.blutung, d.dauer); }
    });
  }
  verbergen(n, d) {
    this.buff.verborgen = d.dauer; n.dauer = 0.1;
    this.w.effekte.rauch(this.brust(), { n: 12, farbe: '#100c10', groesse: 1.1, dauer: 1.2 });
    document.body.classList.add('verborgen');
  }
  verbergenEnde() { document.body.classList.remove('verborgen'); this.w.effekte.rauch(this.brust(), { n: 5, farbe: '#100c10', groesse: 0.8, dauer: 0.7 }); }
  gezielt(n, d) {
    this.naechster = { mal: d.mal, krit: true, art: 'schuss', bis: this.w.weltZeit + 8 };
    this.w.effekte.blitz(this.hand(), this.farbe, 1.2, 0.3); this.w.effekte.ring(this.fuss(), this.farbe, 1.2, 0.35);
    n.dauer = 0.1;
  }
  streuladung(n, d) {
    const w = this.w, dir = this.vorne(), p = this.fuss(), a = this.hand();
    n.blick = Math.atan2(dir.x, dir.z); n.tempo = 0.3; n.dauer = 0.4;
    this.clip('schuss', { tempo: 1.3 });
    w.effekte.kegel(a, dir, d.weite, d.winkel, this.farbe);
    w.effekte.funken(a, '#ffd08a', 14, 7, 0.35); w.effekte.blitz(a, '#ffe2b0', 1.6, 0.12); w.effekte.wucht?.({ wackeln: 9 });
    for (const { puppe: t, d: ab } of w.puppen.imBogen(p, n.blick, d.weite, d.winkel / 2)) this.hieb(t, d.schaden * (1 - 0.5 * ab / d.weite), { art: 'schuss', wucht: 1.1, richtung: dir.clone() });
  }
  festnageln(n, d) {
    const w = this.w, fk = this.fadenkreuz(40), a = this.hand();
    n.blick = Math.atan2(fk.richtung.x, fk.richtung.z); n.tempo = 0.3; n.dauer = 0.35;
    this.clip('schuss', { tempo: 1.3 });
    const b = fk.ziel ? fk.ziel.rumpf.clone() : fk.punkt;
    w.effekte.strahl(a, b, this.farbe, 0.16, 0.3, false); w.effekte.blitz(a, '#ffe2b0', 1.2, 0.1);
    if (fk.ziel) {
      const t = fk.ziel;
      this.hieb(t, d.schaden, { art: 'schuss', wucht: 0.4, richtung: fk.richtung.clone() });
      w.puppen.betaeuben(t, d.betaeubung, 0.6);
      w.effekte.ring(t.p.clone(), this.farbe, 1.2, 0.5);
    }
  }
  wundnaht(n, d) {
    this.heilen(d.heil); n.dauer = 0.2;
    this.w.effekte.ring(this.fuss(), GOLD, 1.6, 0.5); this.w.effekte.funken(this.brust(), GOLD, 18, 3, 0.9); this.w.effekte.blitz(this.brust(), GOLD, 2.2, 0.35);
  }
  segen(n, d) {
    this.buff.segen = d.dauer; n.dauer = 0.15;
    this.w.effekte.ring(this.fuss(), GOLD, 2.6, 0.6); this.w.effekte.blitz(this.brust(), GOLD, 2.6, 0.3);
  }
  schutzwort(n, d) {
    this.buff.schutzwort = d.dauer; this.huelle = d.huelle; n.dauer = 0.15;
    this.w.effekte.ring(this.fuss(), GOLD, 1.3, 0.5); this.w.effekte.blitz(this.brust(), '#fff1c8', 2.8, 0.3);
  }
  strahl(n, d) {
    const w = this.w;
    n.blick = this.blick(); n.tempo = 0.3; n.dauer = 0.7;
    this.clip('zauber', { tempo: 1.2 });
    let tick = 0;
    n.schritt = n2 => {
      if (n2.t < 0.12 || tick >= d.ticks || n2.t < 0.12 + tick * 0.18) return;
      tick++;
      const fk = this.fadenkreuz(d.weite), a = this.hand(), b = fk.punkt;
      const dir = b.clone().sub(a); const l = Math.min(d.weite, dir.length()); dir.normalize();
      w.effekte.strahl(a, a.clone().addScaledVector(dir, l), this.farbe, 0.5, 0.22, tick % 2 === 0);
      const eben = V(dir.x, 0, dir.z).normalize();
      for (const { t } of this.linie(this.fuss(), eben, l, 0.9)) this.hieb(t, d.schaden, { art: 'zauber', wucht: 0.3, richtung: eben.clone() });
    };
  }
  blutschuld(n, d) {
    const w = this.w, fk = this.fadenkreuz(d.weite);
    n.blick = this.blick(); n.tempo = 0.3; n.dauer = 1.05;
    this.clip('zauber', { tempo: 0.9 });
    const t = fk.ziel;
    if (!t) { n.dauer = 0.3; this.cd.q = 1; return; }
    let tick = 0;
    n.schritt = n2 => {
      if (tick >= d.ticks || n2.t < 0.15 + tick * 0.25 || t.tot) return;
      tick++;
      w.effekte.strahl(t.rumpf.clone(), this.hand(), this.farbe, 0.35, 0.28, true);
      this.hieb(t, d.schaden, { art: 'zauber', wucht: 0.15 });
      this.heilen(d.schaden * d.heil);
    };
  }
  fluch(n, d) {
    const w = this.w, fk = this.fadenkreuz(30);
    n.dauer = 0.3; n.blick = this.blick(); n.tempo = 0.5;
    this.clip('zauber', { tempo: 1.3 });
    if (!fk.ziel) { this.cd.e = 1; return; }
    const t = fk.ziel;
    this.marke(t, 'fluch', d.dauer); this.dot(t, d.blutung, d.dauer);
    w.effekte.strahl(this.hand(), t.rumpf.clone(), this.farbe, 0.18, 0.3, true);
    w.effekte.ring(t.p.clone(), this.farbe, 1.3, 0.6);
  }
  entfesselt(n, d) {
    const w = this.w, dir = this.vorne(), p = this.fuss();
    this.kosten(d.kosten);
    n.blick = Math.atan2(dir.x, dir.z); n.tempo = 0.2; n.dauer = 0.5;
    this.clip('boden', { tempo: 1.3 });
    const getroffen = new Set();
    for (let i = 1; i <= 6; i++) w.spaeter(0.18 + i * 0.05, () => {
      const q = p.clone().addScaledVector(dir, i * d.weite / 6);
      const b = w.boden(q.clone().setY(q.y + 1.5), 4) || q;
      w.zauberbild.bodenStoss(b, { radius: 1.1 });
      w.effekte.strahl(b, b.clone().setY(b.y + 1.6), this.farbe, 0.35, 0.3, false);
      for (const t of this.ziele(b, 1.3)) if (!getroffen.has(t)) { getroffen.add(t); this.hieb(t, d.schaden, { art: 'zauber', wucht: 0.9, richtung: V(0, 1, 0).add(dir).normalize() }); }
    });
  }
  sammeln(n, d) {
    const w = this.w, p = this.fuss();
    n.dauer = 0.3; n.blick = this.blick(); n.tempo = 0.3;
    w.zauberbild.bodenStoss(p, { radius: d.r }); w.effekte.ring(p, this.farbe, d.r, 0.45); w.effekte.ring(p, GOLD, d.r * 0.5, 0.5);
    w.effekte.wucht?.({ wackeln: 9 });
    for (const t of this.ziele(p, d.r)) this.hieb(t, d.schaden, { wucht: 1.0, richtung: V(t.p.x - p.x, 0, t.p.z - p.z).normalize() });
    this.heilen(d.heil);
  }
  nochEinmal(n, d) {
    this.cd.q = 0; this.cd.r = 0; n.dauer = 0.1;
    this.w.effekte.blitz(this.brust(), GOLD, 2.4, 0.3); this.w.effekte.ring(this.fuss(), GOLD, 2, 0.45);
  }
  feuerleitung(n, d) {
    const w = this.w, fk = this.fadenkreuz(30);
    const b = w.boden(fk.punkt.clone().setY(fk.punkt.y + 1.5), 6) || fk.punkt;
    const kreis = w.effekte.bodenKreis(this.farbe, d.r, 0.12, 0.1); kreis.position.copy(b).y += 0.05;
    this.zonen.push({ art: 'leitung', p: b.clone(), r: d.r, rest: d.dauer, obj: kreis, takt: 0 });
    w.effekte.ring(b, this.farbe, d.r, 0.5);
    n.dauer = 0.2;
  }

  // ---------- Zustände ----------
  marke(t, art, dauer) { const m = this.marken.get(t) || {}; m[art] = this.w.weltZeit + dauer; this.marken.set(t, m); }
  dot(t, proS, dauer) { this.dots.push({ t, rest: dauer, proS, takt: 0 }); }
  dotsBild(dW) {
    if (!dW) return;
    for (const x of this.dots) {
      x.rest -= dW; x.takt -= dW;
      if (x.takt <= 0 && !x.t.tot) { x.takt = 1; this.w.treffer(x.t, x.proS, { punkt: x.t.rumpf.clone(), art: 'dot', wucht: 0 }); }
    }
    this.dots = this.dots.filter(x => x.rest > 0 && !x.t.tot);
    for (const [t, m] of this.marken) if (t.tot || Object.values(m).every(b => b < this.w.weltZeit)) this.marken.delete(t);
  }
  zonenBild(dW) {
    if (!dW && this.zonen.length === 0) return;
    for (const z of this.zonen) {
      z.rest -= dW; z.takt -= dW;
      if (z.takt <= 0) { z.takt = 0.8; this.w.effekte.ring(z.p, this.farbe, z.r, 0.6); }
      if (z.art === 'banner') {
        const f = this.w.steuerung.fuss;
        if (Math.hypot(f.x - z.p.x, f.z - z.p.z) < z.r) this.heilen(6 * dW, false);
        while (z.stoesse < 3 && z.alter() >= z.stoesse * 1.5) { z.stoesse++; this.bannerStoss(z); }
      }
    }
    for (const z of this.zonen) if (z.rest <= 0) this.w.effekte.entfernen(z.obj);
    this.zonen = this.zonen.filter(z => z.rest > 0);
  }
  // Leuchten am Helden, solange ein Buff wirkt
  auraBild(dW) {
    this.takt -= dW; if (this.takt > 0) return;
    this.takt = 0.18;
    const w = this.w, f = this.fuss();
    const um = r => f.clone().add(V((Math.random() - 0.5) * r, 0.3 + Math.random() * 1.4, (Math.random() - 0.5) * r));
    if (this.buff.raserei > 0) w.effekte.flamme(um(0.8), this.farbe, 1.2);
    if (this.buff.segen > 0) w.effekte.funken(um(0.7), GOLD, 2, 1.5, 0.6);
    if (this.buff.schildwall > 0 || this.buff.unbeugsam > 0) w.effekte.ring(f, this.farbe, 1.1, 0.3);
    if (this.buff.schutzwort > 0) w.effekte.blitz(um(0.6), '#fff1c8', 0.5, 0.25);
    if (this.buff.schatten > 0 || this.verborgen) w.effekte.rauch(um(0.6), { n: 1, farbe: '#100c10', groesse: 0.5, dauer: 0.6 });
    for (const [t, m] of this.marken) if (Object.values(m).some(b => b > w.weltZeit)) w.effekte.ring(t.p.clone(), this.farbe, 0.9, 0.3);
  }
  buffEnde(b) { if (b === 'verborgen') this.verbergenEnde(); if (b === 'schutzwort') this.huelle = 0; }

  // ---------- Ulti der Klassen ----------
  ultiTitel() { const W = ULTI_WIRKUNG[this.K?.ulti], F = ULTI_FORM[this.w.waffe.name]; return W ? W.titel + ' · ' + (F?.titel || '') : ''; }
  ultiStart() {
    const w = this.w, h = w.held, F = ULTI_FORM[w.waffe.name];
    const fk = this.fadenkreuz(32), dir = this.vorne();
    const blick = Math.atan2(dir.x, dir.z);
    let clipT = 0;
    if (F && h.hat(F.clip)) {
      if (F.treff) { const tempo = F.treff / U.los; h.spiele(F.clip, { voll: true, ein: 0.08, aus: 0.3, tempo }); clipT = tempo; }
      else h.halte(F.clip, { schleife: true, voll: true, ein: 0.1 });
    }
    this.ultiNun = { t: 0, blick, dir, mitte: fk.punkt, ziel: fk.ziel, sperrt: true, los: false, F, clipT };
    w.ulti = 0;
    w.beiUlti?.({ frost: U.frost, los: U.los });
    w.held.zielKorrektur && (w.held.zielKorrektur.an = false);
    // Kamera: von vorn seitlich um den Helden, kurz vor der Entladung hinter ihn
    const A = [-1.6, 1.1, 2.4], B = [1.5, 1.3, 2.0], C = [0.9, 1.9, -2.2], D = [-0.6, 2.3, -4.2];
    w.kam.kinoStart([[0, A, [0, 1.3, 0]], [U.los * 0.55, B, [0, 1.4, 0]], [U.los - 0.12, C, [0, 1.2, 6], 'halten'], [U.los - 0.1, D, [0, 1, 10], 'halten'], [U.los + 1.1, D, [0, 1, 10]]],
      () => ({ p: w.steuerung.fuss, blick }));
    w.effekte.ring(this.fuss(), this.farbe, 1.6, U.los);
  }
  ultiBild(dt, e) {
    const u = this.ultiNun, w = this.w;
    u.t += dt;
    w.gefroren = u.t >= U.frost && u.t < U.los;
    w.frost = u.t < U.los ? glatt((u.t - U.frost) / 0.16) : 1 - glatt((u.t - U.los) / 0.12);
    if (u.sperrt) { w.steuerung.mod.tempo = 0; w.steuerung.mod.blick = u.blick; }
    if (u.t < U.los && u.t > 0.2 && Math.random() < 0.3) w.effekte.funken(this.brust(), this.farbe, 2, 2, 0.4);
    if (!u.los && u.t >= U.los) {
      u.los = true;
      w.effekte.wucht?.({ wackeln: 20 }); w.stopp = 0; w.beiEinschlag?.(2);
      this.form(u); this.wirkung(u);
    }
    if (u.los && u.t >= U.los + 0.3) { u.sperrt = false; if (w.kam.kino) w.kam.kino.frei = true; }
    if (u.t >= U.los + 0.6) { this.ultiNun = null; if (!w.ultiNun && !w.fremd) { w.gefroren = false; w.frost = 0; } }
  }
  // Form je Waffe
  form(u) {
    const w = this.w, p = this.fuss(), dir = u.dir, name = w.waffe.name;
    if (name === 'schwert') {
      // Klingenwelle: Bogen läuft 12 m nach vorn
      for (let i = 0; i < 8; i++) w.spaeter(i * 0.04, () => {
        const q = p.clone().addScaledVector(dir, 1 + i * 1.5).setY(p.y + 1);
        w.effekte.hiebBogen(q, u.blick, this.farbe, 2.4, true);
        if (i % 2 === 0) { const b = w.boden(q.clone().setY(q.y + 1), 4); if (b) w.zauberbild.bodenStoss(b, { radius: 1.2 }); }
      });
      for (const { t, entlang } of this.linie(p, dir, 12, 1.6)) w.spaeter(entlang / 30, () => this.hieb(t, 60, { wucht: 1.3, krit: true, richtung: dir.clone() }));
    } else if (name === 'hammer') {
      w.zauberbild.bodenStoss(p, { radius: 7 }); w.effekte.ring(p, this.farbe, 7, 0.6); w.effekte.ring(p, '#ffffff', 4, 0.4);
      for (const t of this.ziele(p, 7)) {
        const ab = Math.hypot(t.p.x - p.x, t.p.z - p.z);
        w.spaeter(ab / 20, () => { this.hieb(t, 70 * (1 - 0.5 * ab / 7), { wucht: 1.4, krit: ab < 3, richtung: V(t.p.x - p.x, 0, t.p.z - p.z).normalize() }); w.puppen.betaeuben(t, 1.2, 0.5); });
      }
    } else if (name === 'pistole') {
      const vorn = this.w.puppen.imBogen(p, u.blick, 25, 0.9).map(x => x.puppe);
      for (let i = 0; i < 6; i++) w.spaeter(i * 0.12, () => {
        const a = this.hand(), t = vorn.filter(x => !x.tot)[i % Math.max(1, vorn.filter(x => !x.tot).length)];
        const b = t ? t.rumpf.clone() : a.clone().addScaledVector(dir, 20);
        w.effekte.strahl(a, b, this.farbe, 0.12, 0.15, false); w.effekte.blitz(a, '#ffe2b0', 0.9, 0.08);
        if (t) this.hieb(t, 20, { art: 'schuss', wucht: 0.5, richtung: dir.clone() });
        if (w.held.hat('Pistole_Schuss')) w.held.spiele('Pistole_Schuss', { voll: false, ein: 0.02, aus: 0.1, tempo: 2 });
      });
    } else if (name === 'muskete') {
      const a = this.hand(), fk = this.fadenkreuz(45), r = fk.punkt.clone().sub(a).normalize(), b = a.clone().addScaledVector(r, 45);
      w.effekte.strahl(a, b, this.farbe, 0.6, 0.45, false); w.effekte.strahl(a, b, '#ffffff', 0.15, 0.3, false);
      w.effekte.blitz(a, '#ffe2b0', 2.4, 0.15); w.effekte.funken(a, this.farbe, 20, 8, 0.4);
      if (w.held.hat('Muskete_Schuss')) w.held.spiele('Muskete_Schuss', { voll: true, ein: 0.02, aus: 0.2, tempo: 1.2 });
      const eben = V(r.x, 0, r.z).normalize();
      for (const { t } of this.linie(p, eben, 45, 0.9)) this.hieb(t, 110, { art: 'schuss', wucht: 1.4, krit: true, richtung: eben.clone() });
    } else {
      // Buch: Siegel am Fadenkreuz; ist ein Gegner eingerastet, unter ihm
      const m0 = u.ziel && !u.ziel.tot ? u.ziel.p : u.mitte;
      const m = w.boden(m0.clone().setY(m0.y + 2), 8) || m0;
      w.zauberbild.bodenStoss(m, { radius: 6 }); w.effekte.ring(m, this.farbe, 6, 0.7); w.effekte.ring(m, '#ffffff', 3, 0.5);
      w.effekte.strahl(m, m.clone().setY(m.y + 8), this.farbe, 1.2, 0.5, false);
      for (const t of this.ziele(m, 6)) this.hieb(t, 55, { art: 'zauber', wucht: 1.1, richtung: V(t.p.x - m.x, 0, t.p.z - m.z).normalize() });
    }
  }
  // Wirkung je Klasse
  wirkung(u) {
    const w = this.w, art = this.K?.ulti;
    if (art === 'unbeugsam') { this.buff.unbeugsam = 6; this.heilen(25); }
    else if (art === 'wutausbruch') { this.buff.raserei = 8; this.heilen(20); w.effekte.funken(this.brust(), this.farbe, 30, 7, 0.7); }
    else if (art === 'schattentanz') { this.buff.schatten = 6; }
    else if (art === 'feuerFrei') { this.buff.feuerFrei = 8; }
    else if (art === 'wiedergeburt') { this.heilen(999); this.buff.segen = 8; w.effekte.ring(this.fuss(), GOLD, 4, 0.8); w.effekte.funken(this.brust(), GOLD, 30, 4, 1); }
    else if (art === 'pakt') { this.buff.pakt = 8; this.cd.q = this.cd.e = this.cd.r = 0; }
    else if (art === 'banner') {
      const p = this.fuss();
      const kreis = w.effekte.bodenKreis(GOLD, 7, 0.08, 0.1); kreis.position.copy(p).y += 0.05;
      w.effekte.strahl(p, p.clone().setY(p.y + 3.2), this.farbe, 0.3, 10, false);
      const t0 = w.weltZeit;
      this.zonen.push({ art: 'banner', p: p.clone(), r: 7, rest: 10, obj: kreis, takt: 0, stoesse: 0, alter: () => w.weltZeit - t0 });
    }
  }
  bannerStoss(z) {
    const w = this.w;
    w.zauberbild.bodenStoss(z.p, { radius: 6 }); w.effekte.ring(z.p, this.farbe, 6, 0.5);
    for (const t of this.ziele(z.p, 6)) this.hieb(t, 25, { wucht: 0.9, richtung: V(t.p.x - z.p.x, 0, t.p.z - z.p.z).normalize() });
  }

  // Klasse gewechselt oder Held zurückgesetzt: alles Laufende weg
  zuruecksetzen() {
    for (const z of this.zonen) this.w.effekte.entfernen(z.obj);
    this.zonen = []; this.dots = []; this.marken.clear(); this.buff = {}; this.huelle = 0; this.naechster = null; this.nun = null; this.ultiNun = null;
    this.cd = { q: 0, e: 0, r: 0 };
    document.body.classList.remove('verborgen');
  }

  // Für das HUD: Q, E, R und F
  stand() {
    const w = this.w, K = this.K; if (!K) return null;
    const out = [];
    for (const k of ['q', 'e', 'r']) {
      const d = this.def(k); if (!d) continue;
      out.push({ k, taste: k.toUpperCase(), titel: d.titel, rest: this.buff.pakt > 0 ? 0 : this.cd[k], max: d.abkling, zeichen: d.zeichen });
    }
    const F = ULTI_FORM[w.waffe.name];
    out.push({ k: 'f', taste: 'F', titel: this.ultiTitel(), ladung: w.ulti, zeichen: F?.zeichen || 'siegel', ulti: true, farbe: w.E.kante });
    return out;
  }
}
