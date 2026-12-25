// Gemeinsame Gegner im Raum (bis zu vier Spieler). Der Ersteller des Raums ist Gastgeber und rechnet die Gegner für alle.
//  Gastgeber: jeder Gegner wählt den nächsten lebenden Helden (auch Mitspieler, gegner.js). Trifft er einen Mitspieler,
//    geht der Schaden als Nachricht an dessen Browser (dort wirkt er wie ein eigener Gegner-Hieb). 20-mal pro Sekunde gehen
//    Lage, Leben und Zustand aller Gegner raus (unzuverlässig, im eigenen Stand des Gastgebers), Clip-Wechsel, Aufwachen, Tod, Töne und Meldungen als
//    Ereignisse (zuverlässig, in Reihenfolge). Warn-Blitze und Rauch kommen über den Spiegel wie alle Effekte.
//  Gäste: rechnen keine Gegner, sie zeigen sie 0,11 s versetzt weich (wie Mitspieler). Eigene Treffer zeigen sie sofort
//    (Leiste, Aufleuchten, Erfahrung) und schicken sie an den Gastgeber, der sie anwendet und den Tod meldet.
//  Geht der Gastgeber, übernimmt der nächste nach Eintrittszeit mit dem Stand, den er gerade zeigt.
//  Auf den Inseln (kein Kampfplatz) treffen sich die Spieler nie, auf der Lichtung nicht, solange eine Welle läuft (mitspieler.friedlich).
// Allein im Raum (oder ohne Verbindung) läuft alles wie vorher.
import * as T from 'drei';
import * as toene from '../kampf/toene_datei.js?v=n0.129';
import { einmalAbtasten, clipAnwenden } from './spiegel.js?v=n0.129';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const ZUSTAND = ['jagen', 'angriff', 'erholen', 'taumeln', 'betaeubt', 'tot', 'aus', 'lauern', 'aufstehen', 'zielen', 'laden', 'wirken', 'rufen', 'weichen'];   // zielen, laden: Fernkämpfer (Adept); wirken, rufen: Zirkelmagister; weichen: Zurücktreten vor einem Hieb
const GRUPPE = ['lauern', 'kampf', 'besiegt'];   // Zustand der festen Gruppen: Wellen und große Gegner warten darauf (nach), auch nach einer Übernahme
const STUMM = { rauch() {}, ring() {}, blitz() {}, funken() {} };
const VERSATZ = 110;
// Treffer-Arten, die ein Gast an den Gastgeber weitergibt (gleiche Namen wie in gegner.js und ziele.js)
const AKTIONEN = ['schaden', 'stoss', 'zug', 'schub', 'halten', 'hoch', 'nass', 'versenken', 'betaeuben', 'langsam'];
// Felder, die die Waffen direkt am Gegner setzen (Faulnebel: blind, Gift: schwaechung)
const FELDER = ['blind', 'schwaechung'];

// Werte für die Leitung: Vektoren als {v:[x,y,z]}, Funktionen weg
const packen = x => x == null || typeof x !== 'object' ? (typeof x === 'function' ? undefined : x)
  : x.isVector3 ? { v: [r3(x.x), r3(x.y), r3(x.z)] } : Array.isArray(x) ? x.map(packen)
  : Object.fromEntries(Object.entries(x).map(([k, w]) => [k, packen(w)]).filter(([, w]) => w !== undefined));
const auspacken = x => x == null || typeof x !== 'object' ? x
  : Array.isArray(x) ? x.map(auspacken) : x.v && Object.keys(x).length === 1 ? V(...x.v)
  : Object.fromEntries(Object.entries(x).map(([k, w]) => [k, auspacken(w)]));

export class GegnerNetz {
  constructor({ gegner, raum, mitspieler, ich }) {
    Object.assign(this, { gegner, raum, mitspieler, ich });
    this.rolle = 'allein';    // allein | wirt (Gastgeber) | gast
    this.ev = [];             // Ereignisse für die Gäste bis zum nächsten Senden
    this.ort = '';            // Karte und Insel (start.js): Nachrichten von einem anderen Ort gelten nicht (andere Gegner-Liste)
    this.aktionen = [];       // Treffer eines Gastes bis zum nächsten Senden
    this.merk = gegner.liste.map(() => ({}));    // Clip-Abtastung je Gegner
    this.puffer = gegner.liste.map(() => []);    // Lage-Stände je Gegner (Gast)
    this.alleTot = 0;
    this.boss = null;         // großer Gegner der Insel (glockenleib.js, start.js): Stand gb, Treffer der Gäste als Aktion mit gb
    this.packen = packen; this.auspacken = auspacken;
    this.o = {};
    this.haken();
  }
  i(g) { return this.gegner.liste.indexOf(g); }

  // ---------- Einhängen in die Gegner (ohne gegner.js umzubauen) ----------
  haken() {
    const G = this.gegner, o = this.o;
    for (const n of ['bewegen', 'wecken', 'schlafen', 'sterben', 'abholen', ...AKTIONEN]) o[n] = G[n].bind(G);
    // Treffer der Gegner: am eigenen Helden wie bisher, an Mitspielern als Nachricht (auch wenn start.js beiTreffer später setzt)
    let bt = G.beiTreffer;
    const treffer = t => {
      if (t.ziel && t.ziel !== this.ich) {
        this.raum.senden({ a: 'treffer', g: 1, n: Math.round(t.schaden), r: [r3(t.richtung.x), r3(t.richtung.y), r3(t.richtung.z)], w: r2(t.wucht), s: t.schwer ? 1 : 0 }, true, t.ziel);
        return;
      }
      bt?.(t);
    };
    Object.defineProperty(G, 'beiTreffer', { get: () => treffer, set: f => { bt = f; }, configurable: true });
    G.beiTon = (g, n) => { if (this.rolle === 'wirt') this.ev.push({ a: 't', i: this.i(g), n }); };

    G.bewegen = (dt, ctx) => {
      this.rolleNeu();
      if (this.rolle === 'gast') { G.sehen = this.helden(ctx); G.spieler = G.sehen.length; return this.folgen(dt); }   // sehen: nur fürs Bild (wohin ein Gegner schaut)
      if (this.rolle === 'wirt') { ctx = { ...ctx, helden: this.helden(ctx) }; this.gruppeBesiegt(dt, ctx.helden); }
      return o.bewegen(dt, ctx);
    };
    // leise: Gruppen der Karte stellen sich ohne Rauch an ihre Plätze (lauern); Gäste legen liegende Leiber dann wieder hin
    G.wecken = (g, p, blick, leise = false) => { o.wecken(g, p, blick, leise); if (this.rolle === 'wirt') this.ev.push({ a: 'w', i: this.i(g), p: [r3(p.x), r3(p.y), r3(p.z)], b: r3(blick), ...(leise ? { l: 1 } : {}) }); };
    G.schlafen = g => { o.schlafen(g); if (this.rolle === 'wirt') this.ev.push({ a: 's', i: this.i(g) }); };
    G.sterben = (g, r) => {
      o.sterben(g, r);
      g.todR = [r3(r.x), r3(r.z)];
      if (this.rolle === 'wirt') this.ev.push({ a: 'x', i: this.i(g), r: g.todR });
    };
    G.abholen = () => { const m = o.abholen(); if (m && this.rolle === 'wirt') this.ev.push({ a: 'm', m }); return m; };
    // verweht: ein Schuss auf eine Welle, die weit weg noch lauert, tut im Sturm nichts, auch kein Festhalten und kein Ziehen (sturmbruecke.js)
    for (const n of AKTIONEN) G[n] = (g, ...args) => g.gr?.verweht?.(g) ? null : this.rolle === 'gast' ? this.gastAktion(n, g, args) : o[n](g, ...args);
  }

  // Helden für die Gegner des Gastgebers: der eigene und alle Mitspieler, die man schon sieht (neueste Lage, nicht die versetzte)
  helden(ctx) {
    const H = [{ id: this.ich, fuss: ctx.fuss, tot: !!ctx.heldTot, blick: ctx.blick, angriff: ctx.angriff }];
    for (const f of this.mitspieler.aktive) if (f.gesehen) H.push({ id: f.id, fuss: f.fussNeu, tot: f.z.tot || f.verborgen });
    return H;
  }
  // Alle gefallen: nach 2 s ist die Welle vorbei (allein setzt das der eigene Tod zurück, zu mehreren erst der letzte)
  gruppeBesiegt(dt, H) {
    if (this.gegner.phase === 'ruhe' || !H.every(h => h.tot)) { this.alleTot = 0; return; }
    this.alleTot += dt;
    if (this.alleTot > 2) {
      this.alleTot = 0;
      this.gegner.allesZurueck();
      this.gegner.meldung = { text: 'Gruppe besiegt', unter: 'Die Welle beginnt von vorn' };
    }
  }
  // Nach dem eigenen Tod: Gegner nur zurücksetzen, wenn sonst niemand mehr kämpft (und nie als Gast)
  get bleiben() {
    if (this.rolle === 'gast') return true;
    return this.rolle === 'wirt' && this.mitspieler.aktive.some(f => f.gesehen && !f.z.tot);
  }

  // ---------- Rolle: allein, Gastgeber oder Gast ----------
  rolleNeu() {
    const r = this.raum;
    const mit = this.mitspieler.aktive.some(f => r.verbundenMit(f.id));
    const neu = !mit ? 'allein' : r.binErsteller ? 'wirt' : 'gast';
    if (neu === this.rolle) return;
    const alt = this.rolle;
    this.rolle = neu;
    if (neu === 'gast') {
      // Ab jetzt zeigt man, was der Gastgeber rechnet: eigene Stände verwerfen, der erste Stand von ihm ordnet alles neu
      this.puffer = this.gegner.liste.map(() => []);
      for (const g of this.gegner.liste) { g.token = false; g.schweif.an = false; }
    } else if (alt === 'gast') {
      // Übernehmen (der Gastgeber ist gegangen): was man gerade sieht, rechnet man ab jetzt selbst
      for (const g of this.gegner.liste) {
        if (!g.aktiv || g.tot) continue;
        if (g.zustand === 'lauern') { g.t = Math.random() * 3; g.wander = null; g.wegI = 0; g.halt = 0; g.verdacht = 0; g.v.set(0, 0, 0); g.stoss.set(0, 0, 0); g.vorhersage = null; continue; }   // bleibt an seinem Platz
        if (g.zustand !== 'betaeubt' && g.zustand !== 'taumeln') g.zustand = 'jagen';
        g.angriff = null; g.token = false; g.pause = 0.6; g.v.set(0, 0, 0); g.stoss.set(0, 0, 0); g.vorhersage = null;
        g.schweif.an = false; g.held.einmalStop(); g.kapsel.bodenfang(true);
      }
      if (neu === 'wirt') this.gegner.meldung = { text: 'Du führst die Gegner', unter: 'Der Ersteller ist gegangen' };
    }
    for (const m of this.merk) for (const k in m) delete m[k];
  }
  get friedlich() { return this.rolle !== 'allein' && (this.gegner.phase !== 'ruhe' || !(this.gegner.platz.radius > 0)); }

  // ---------- Gast: Gegner folgen den Ständen des Gastgebers ----------
  folgen(dt) {
    const G = this.gegner, t = performance.now() - VERSATZ;
    for (const [i, g] of G.liste.entries()) {
      if (!g.aktiv) continue;
      if (g.tot) { G.totBild(g, dt); continue; }
      const b = this.puffer[i];
      if (!b.length) continue;
      let j = b.length - 1;
      while (j > 0 && b[j - 1].t > t) j--;
      const p = V(); let blick;
      if (j > 0 && b[j].t >= t) {
        const a = b[j - 1], c = b[j], u = (t - a.t) / Math.max(1, c.t - a.t);
        p.lerpVectors(a.p, c.p, u); blick = a.b + wd(c.b, a.b) * u;
      } else { p.copy(b[b.length - 1].p); blick = b[b.length - 1].b; }
      if (dt > 0) g.blick = blick;   // Welt eingefroren (Ulti): stehen bleiben
      if (dt > 0) g.kapsel.setzen(p.setY(p.y - 0.06));   // setzen hebt um 6 cm, lesen() holt den Fußpunkt zurück
    }
  }

  // gr: je fester Gruppe eine Ziffer (GRUPPE). l: Stand vom Gastgeber: [i, x, y, z, blick, leben, zustand, eingesunken, zeitfaktor, schweif, todX, todZ]; lebender Magier statt
  // todX: { s: Schild-Anteil, b: offener Bannkreis [x, y, z, t, dauer] oder 0 } (gegner.magierZeichnen), andere Lebende dort
  // { z: 1 } (zaeh schon verbraucht) und/oder { st: Stufe } (wachsen)
  standNehmen(m, von) {
    if (von !== this.raum.ersterId || this.rolle !== 'gast') return;
    if (m.o != null && m.o !== this.ort) return;
    const G = this.gegner, jetzt = performance.now(), da = new Set();
    G.phase = m.ph; G.welle = m.w;
    if (m.gb && this.boss) this.boss.standNehmen(m.gb);
    for (let i = 0; i < (m.gr?.length || 0); i++) { const Gr = G.gruppen[i], z = GRUPPE[m.gr[i]]; if (Gr && z && Gr.zustand !== z) { Gr.zustand = z; Gr.t = Gr.nachT = Gr.fernT = 0; } }
    for (const e of m.l) {
      const [i, x, y, z, b, leben, zi, sink, f, sw, tx, tz] = e;
      const g = G.liste[i];
      if (!g) continue;
      da.add(i);
      if (ZUSTAND[zi] === 'tot') {
        if (g.aktiv && !g.tot) this.o.sterben(g, V(tx ?? -Math.sin(b), 0, tz ?? -Math.cos(b)));
        continue;
      }
      if (!g.aktiv || g.tot) this.aufwachen(g, V(x, y, z), b);
      const buf = this.puffer[i];
      buf.push({ t: jetzt, p: V(x, y, z), b });
      if (buf.length > 30) buf.shift();
      // Leben: eigene Treffer gelten sofort (Vorhersage), bis der Gastgeber sie bestätigt hat
      const v = g.vorhersage, neu = v && jetzt < v.bis ? Math.min(leben, v.leben) : leben;
      if (neu < g.leben - 0.5) { g.zeigen = Math.max(g.zeigen, 3.5); if (!(v && jetzt < v.bis)) g.leuchten = Math.max(g.leuchten, 0.6); }
      g.leben = neu;
      // liegender Leib (Gruppe der Karte): beim Gast steht er auf, sobald der Gastgeber ihn weckt
      if (g.liegt && ZUSTAND[zi] !== 'lauern') {
        g.liegt = false; g.held.halte(null);
        if (ZUSTAND[zi] === 'aufstehen') g.held.spiele(g.w.auf || 'Leib_Aufstehen', { voll: true, ein: 0.02, aus: 0.35 });
      }
      g.zustand = ZUSTAND[zi] || 'jagen';
      g.sinkZiel = sink || 0; g.sinkTempo = 3;
      g.langsam = f < 0.999 ? 0.25 : 0; g.langsamF = f; g.nass = 0;
      g.schweif.an = !!sw;
      const ob = tx && typeof tx === 'object' ? tx : null;
      if (ob && g.w.magier) { g.mfx = ob; g.mfxT = jetzt; g.mfxNeu = true; }
      if (ob) g.w.eigen?.standNehmen(g, ob);   // Konstrukt: heile Flaschen
      if (ob?.z && g.w.zaeh) g.zaehWeg = true;   // Höllengefäß ist (auch durch fremde Treffer) schon einmal aufgestanden; zurück nur mit wecken
      // Vorstadt (wachsen): Stufe vom Gastgeber; der Körper dunkelt nach, die Augen glühen heller (Ring und Rauch kommen über den Spiegel)
      if (g.gr?.wachsen) {
        const st = ob?.st || 0;
        g.gr.stufe = st;
        if (st && g.verkohlen) g.verkohlen.kohle.value = Math.max(g.verkohlen.kohle.value, 0.09 * st);
      }
    }
    // Nicht mehr dabei: der Gastgeber hat ihn zurückgesetzt
    for (const [i, g] of G.liste.entries()) if (g.aktiv && !g.tot && !da.has(i)) { this.o.schlafen(g); this.puffer[i] = []; }
  }

  aufwachen(g, p, b, leise = false) {
    const G = this.gegner, e = G.effekte;
    G.effekte = STUMM;       // Rauch und Ring kommen schon vom Gastgeber (Spiegel)
    try { this.o.wecken(g, p, b, leise); } finally { G.effekte = e; }
    // Gruppe der Karte zurück an die Plätze: wie beim Gastgeber lauern, liegende Leiber wieder hinlegen
    if (leise && g.platz) {
      g.zustand = 'lauern'; g.liegt = !!g.platz.liegt && g.held.hat(g.w.auf || 'Leib_Aufstehen');
      g.held.halte(g.liegt ? g.w.auf || 'Leib_Aufstehen' : null, { zeit: 0, voll: true, ein: 0.01 });
      g.wach = g.liegt ? 0 : 0.3;
    }
    g.pause = 0; g.vorhersage = null;
    this.puffer[this.i(g)] = [];
  }

  ereignisse(l, von) {
    if (von !== this.raum.ersterId || this.rolle !== 'gast') return;
    const G = this.gegner;
    for (const e of l) {
      const g = G.liste[e.i];
      if (e.a === 'm') { G.meldung = e.m; continue; }
      if (!g) continue;
      if (e.a === 'w') this.aufwachen(g, V(...e.p), e.b, !!e.l);
      else if (e.a === 'x') { if (g.aktiv && !g.tot) this.o.sterben(g, V(e.r[0], 0, e.r[1])); }
      else if (e.a === 's') { if (g.aktiv) this.o.schlafen(g); this.puffer[e.i] = []; }
      else if (e.a === 'c') { if (g.aktiv && !g.tot) for (const c of e.l) clipAnwenden(g.held, c); }
      else if (e.a === 't') toene.spiele(e.n, { p: g.p, tief: 1, pegel: 0.85 });
    }
  }

  // Treffer eines Gastes: sofort zeigen, beim Gastgeber anwenden
  gastAktion(n, g, args) {
    const i = this.i(g);
    if (i < 0 || g.tot || !g.aktiv) return null;
    const letzte = this.aktionen[this.aktionen.length - 1];
    // Sog (Zug) kommt jedes Bild: zu einem je Gegner und Senden zusammenfassen
    if (n === 'zug' && letzte?.m === 'zug' && letzte.i === i) { const v = letzte.l[0].v; v[0] = r3(v[0] + args[0].x); v[1] = r3(v[1] + args[0].y); v[2] = r3(v[2] + args[0].z); return null; }
    this.aktionen.push({ i, m: n, l: packen(args) });
    if (n !== 'schaden') return null;
    const [roh, info = {}] = args;
    const zahl = roh * (this.gegner.schadenFaktor?.(g, info) ?? 1);   // gestärkte Glieder (staerken): wie beim Gastgeber weniger
    if (g.leben <= 0 && g.w.eigen?.unbeirrt?.(g)) return { xp: 0 };   // schon besiegt, platzt gleich
    const echt = Math.min(zahl, Math.max(0, g.leben));
    g.leben -= zahl;
    // Höllengefäß (zaeh): der erste tödliche Treffer wirft es nur nieder, wie beim Gastgeber (kein Sieg, keine Sieg-Erfahrung)
    if (g.leben <= 0 && g.w.zaeh && !g.zaehWeg) { g.zaehWeg = true; g.leben = g.w.leben * g.w.zaeh; }
    g.vorhersage = { leben: g.leben, bis: performance.now() + 900 };
    g.zeigen = Math.max(g.zeigen, 3.5);
    g.leuchten = Math.max(g.leuchten, info.leuchten ?? 1);
    return g.leben <= 0 ? { xp: echt + g.w.xp, besiegt: true } : { xp: echt };
  }

  // Gastgeber: Treffer eines Gastes anwenden
  aktionNehmen(l, von) {
    if (this.rolle !== 'wirt') return;
    for (const a of l) {
      if (a.gb) { this.boss?.aktion(a); continue; }
      const g = this.gegner.liste[a.i];
      if (!g || !g.aktiv || g.tot) continue;
      if (a.m === 'feld') { g[a.k] = a.k === 'blind' ? Math.max(g.blind || 0, a.v) : a.v; continue; }
      if (AKTIONEN.includes(a.m) && !g.gr?.verweht?.(g)) this.o[a.m](g, ...auspacken(a.l));
    }
  }

  // Neuer Mitspieler: Stand kommt mit dem nächsten Takt; laufende Clips gleich mit
  neu() { for (const m of this.merk) for (const k in m) delete m[k]; }

  daten(m, von) {
    if (m.o != null && m.o !== this.ort) return;   // Mitspieler auf einer anderen Karte oder Insel (Wechsel läuft)
    if (m.a === 'gz') this.standNehmen(m, von);   // (der Stand reist sonst im Stand des Gastgebers mit: netz.js)
    else if (m.a === 'ge') this.ereignisse(m.l, von);
    else if (m.a === 'ga') this.aktionNehmen(m.l, von);
  }

  // ---------- Je Bild (aus netz.bild): senden ----------
  bild() {
    this.mitspieler.friedlich = this.friedlich; this.mitspieler.welle = this.gegner.phase !== 'ruhe';
    const G = this.gegner, r = this.raum;
    if (this.rolle === 'gast') {
      // Felder, die die eigenen Waffen gesetzt haben, an den Gastgeber (danach zurück, damit ein neuer Wert wieder auffällt)
      for (const [i, g] of G.liste.entries()) {
        if (!g.aktiv || g.tot) continue;
        for (const k of FELDER) {
          const w = g[k] || 0, alt = (g.feldAlt ||= {})[k] || 0;
          if (w !== alt) { this.aktionen.push({ i, m: 'feld', k, v: w }); g.feldAlt[k] = k === 'blind' ? 0 : w; if (k === 'blind') g.blind = 0; }
        }
      }
      if (this.aktionen.length) { r.senden({ a: 'ga', l: this.aktionen, o: this.ort }, true, r.ersterId); this.aktionen = []; }
      return;
    }
    this.aktionen = [];
    if (this.rolle !== 'wirt') { this.ev = []; return; }
    for (const [i, g] of G.liste.entries()) {
      if (!g.aktiv || g.tot) { this.merk[i].e = g.held.einmal; continue; }
      const c = einmalAbtasten(g.held, this.merk[i]);
      if (c.length) this.ev.push({ a: 'c', i, l: c });
    }
    if (this.ev.length) { r.senden({ a: 'ge', l: this.ev, o: this.ort }, true); this.ev = []; }
  }
  // Lage aller Gegner für den Takt (nur Gastgeber): reist im eigenen Stand mit (eine Lage-Nachricht je Takt, auch über den Umweg)
  standTeil() {
    if (this.rolle !== 'wirt') return null;
    const G = this.gegner, l = [];
    for (const [i, g] of G.liste.entries()) {
      if (!g.aktiv) continue;
      const f = (g.langsam > 0 ? g.langsamF ?? 0.5 : 1) * (g.nass > 0 ? g.nassF ?? 0.7 : 1);
      const e = [i, r3(g.p.x), r3(g.p.y), r3(g.p.z), r3(g.blick), Math.round(g.leben), Math.max(0, ZUSTAND.indexOf(g.tot ? 'tot' : g.zustand)), r2(g.sink || 0), r2(f), g.schweif.an ? 1 : 0];
      if (g.tot && g.todR) e.push(...g.todR);
      else if (g.w.magier && !g.tot) e.push({ s: r2(Math.max(0, g.schild) / g.w.magier.schild.leben), b: g.bann ? [r2(g.bann.p.x), r2(g.bann.p.y), r2(g.bann.p.z), r2(g.bann.t), r2(g.bann.dauer)] : 0 });
      else if (!g.tot && ((g.w.zaeh && g.zaehWeg) || g.gr?.stufe || g.w.eigen)) {
        // Höllengefäß: erster tödlicher Treffer schon verbraucht (Vorhersage der Gäste); Vorstadt: Stufe des Besessenen (wachsen)
        e.push({ ...(g.w.zaeh && g.zaehWeg ? { z: 1 } : {}), ...(g.gr?.stufe ? { st: g.gr.stufe } : {}), ...g.w.eigen?.stand(g) });
      }
      l.push(e);
    }
    const gb = this.boss?.stand();
    const gr = G.gruppen.map(Gr => GRUPPE.indexOf(Gr.zustand)).join('');
    return { ph: G.phase, w: G.welle, l, o: this.ort, ...(gr ? { gr } : {}), ...(gb ? { gb } : {}) };
  }
}
