// Spiegel: was der eigene Held gerade tut, als kleine Nachrichten, und das Gleiche beim anderen wieder abspielen.
// Abtaster (eigene Seite): liest Lage, Gang-Werte und Clips vom Helden ab (keine Änderung an held.js oder waffen.js nötig)
// und hängt sich an Effekte und gezeichnete Effekte, damit der andere Feuerkugeln, Funken und Ringe genauso sieht.
// Abspieler (andere Seite, einer je Mitspieler, weil die Nummern der verfolgten Effekte je Absender zählen):
// spielt die Effekte mit den Originalfunktionen ab (kein Echo zurück).
import * as T from 'drei';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r3 = v => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
const EFFEKTE = ['blitz', 'funken', 'ring', 'strahl', 'rauch', 'splitter', 'feuer', 'feuerspur', 'muendung', 'leuchtspur'];
const GEZEICHNET = ['flamme', 'scheibe', 'rauch', 'ring', 'blitz', 'schlund'];
const ZAUBERBILD = ['handFeuer', 'geschoss', 'einschlag', 'kette', 'glutring', 'ulti', 'treffer', 'bodenStoss',
  'blitz', 'figur', 'funke', 'blitzTreffer', 'ueberladung', 'betaeubt', 'ladung', 'kugelblitz', 'kugelEnde', 'gabelAst', 'sprungLaden', 'sprung', 'sprungEntladung', 'blitzEinschlag', 'bodenriss', 'druckwelle', 'himmelsturz', 'bodenSchlag', 'luftSchlag', 'trefferStoff',
  'warnung', 'kitTreffer', 'elementPrall', 'elementGeschoss', 'elementWelle', 'elementStrahl', 'elementZone', 'elementAura', 'elementSchild', 'elementSammeln',
  'kitMuendung', 'durchschuss', 'heilFunken', 'lebenFluss', 'befehl', 'einstroemen', 'geist', 'fluchMal', 'huelle', 'wutAusbruch',
  'giftWolke', 'seuche', 'faulnebel', 'vergiftet', 'platzen',
  'peitsche', 'sog', 'welle', 'nass', 'platsch',
  'dreckwurf', 'spitzen', 'erdwall', 'steinhagel', 'erschuettert', 'hinfallen',
  'rundschlag', 'sturmspur', 'klingenwelle', 'ultiAufladen', 'unbeugsam', 'raserei', 'hammerStoss', 'stichspur', 'schattenweg', 'schattentanz', 'verschwinden', 'auftauchen', 'hinterhalt', 'kugelSpur', 'railStrahl', 'railZiel', 'blutung', 'blutFontaene', 'blutFaden', 'blutLache',
  'brandAm', 'feuerBoden', 'schussSpur', 'sichelwurf', 'aschenbild', 'blutStrahl', 'donnerRing', 'steinSprung', 'maulwurf', 'steinPanzer', 'sogRing', 'flutritt'];

// Werte für die Leitung: Vektoren als {v:[x,y,z]}, folgen-Funktionen als {f:id}, Funktionen sonst weg
function packen(x, folge) {
  if (x == null || typeof x === 'number' || typeof x === 'string' || typeof x === 'boolean') return x;
  if (x.isVector3) return { v: r3(x) };
  if (x.isColor) return '#' + x.getHexString();
  if (Array.isArray(x)) return x.map(e => packen(e, folge));
  if (typeof x === 'function') return undefined;
  if (typeof x === 'object') {
    const o = {};
    for (const [k, w] of Object.entries(x)) {
      if (k === 'folgen' && typeof w === 'function') { o.folgen = { f: folge(w) }; continue; }
      const p = packen(w, folge);
      if (p !== undefined) o[k] = p;
    }
    return o;
  }
  return undefined;
}
function auspacken(x, folgen) {
  if (x == null || typeof x !== 'object') return x;
  if (Array.isArray(x)) return x.map(e => auspacken(e, folgen));
  if (x.v && Array.isArray(x.v) && Object.keys(x).length === 1) return V(...x.v);
  if (x.f != null && Object.keys(x).length === 1) return folgen(x.f);
  const o = {};
  for (const [k, w] of Object.entries(x)) o[k] = auspacken(w, folgen);
  return o;
}

// Einmal-Clips einer Figur als Ereignisse (auch für die Gegner beim Gastgeber): neu, weiter (gleicher Clip, neue Stelle), stop
export function einmalAbtasten(h, m, ev = []) {
  const e = h.einmal;
  if ((h.neuPlatz || 0) !== (m.neuPlatz || 0)) { m.neuPlatz = h.neuPlatz; ev.push({ a: 'neu' }); if (!e) m.e = null; }
  if (e !== m.e) {
    const vorher = m.e; m.e = e; m.eVon = e?.von;
    ev.push(e ? { a: 'spiel', n: e.name, o: { von: e.von, bis: e.ende, tempo: e.tempo, ein: e.ein, aus: e.aus, voll: e.voll, halten: e.halten, ...(e.schleife && { schleife: true }) }, t: e.t } : { a: 'stop', ...(vorher?.weg > 0.12 && { weg: vorher.weg }) });
  } else if (e && (e.von !== m.eVon || e.t < m.eT - 1e-6)) {
    m.eVon = e.von;
    ev.push({ a: 'weiter', n: e.name, von: e.von, o: { bis: e.ende, tempo: e.tempo, halten: e.halten } });
  }
  m.eT = e ? e.t : 0;
  return ev;
}

// Ein Clip-Ereignis an einer Figur abspielen (Mitspieler und Gegner bei den Gästen)
export function clipAnwenden(h, m) {
  if (m.a === 'gang') h.gangSetzen(m.g);
  else if (m.a === 'halt') { h.halte(m.n, m.o || {}); h.buchArm = !!m.o?.buch; }
  else if (m.a === 'spiel') { h.spiele(m.n, m.o); if (h.einmal && m.t) h.einmal.t = m.t; }
  else if (m.a === 'weiter') { if (h.einmal?.name === m.n) Object.assign(h.einmal, { von: m.von, t: 0, ende: m.o.bis ?? h.dauer(m.n), tempo: m.o.tempo, halten: m.o.halten, fertig: false }); }
  else if (m.a === 'stop') h.einmalStop(m.weg);
  else if (m.a === 'neu') h.neuStellen();
  else if (m.a === 'waffen') h.waffeZeigen(m.n);
  else if (m.a === 'umh') h.umhaengen(m.n, m.r, m.lage);
  else return false;
  return true;
}

export class Abtaster {
  constructor({ held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild = null }) {
    Object.assign(this, { held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild });
    this.original = { e: {}, g: {}, z: {} };
    this.fx = [];               // gesammelte Effekt-Aufrufe bis zum nächsten Takt
    this.enden = [];            // beendete verfolgte Effekte: gehen zuverlässig mit den Effekten raus (die Lage kann verloren gehen)
    this.folger = new Map();    // id -> { fn, griff }
    this.naechste = 1;
    this.aktiv = false;         // nur sammeln, wenn jemand zusieht
    this.letztesEreignis = null;
    this.klinge = null;
    this.merk = {};
    this.haken();
  }

  haken() {
    const folge = fn => { const id = this.naechste++; this.folger.set(id, { fn, griff: null }); this._ids.push(id); return id; };
    this._ids = [];
    const wickeln = (obj, art, namen) => {
      for (const n of namen) {
        if (typeof obj?.[n] !== 'function') continue;
        const orig = obj[n].bind(obj);
        this.original[art][n] = orig;
        obj[n] = (...args) => {
          const r = orig(...args);
          if (this.aktiv && this.fx.length < 80) {
            this._ids = [];
            const a = packen(args, folge);
            for (const id of this._ids) this.folger.get(id).griff = r;
            // Zauber im eigenen Element des Werfers zeigen (Mehrspieler 11.12.: der andere sah sie in seinem Element)
            this.fx.push(art === 'z' ? { k: art, m: n, a, e: this.zauberbild.elementKennung?.(), s: Math.round((this.zauberbild.macht || 0) * 14) } : { k: art, m: n, a });
          }
          return r;
        };
      }
    };
    wickeln(this.effekte, 'e', EFFEKTE);
    wickeln(this.gezeichnet, 'g', GEZEICHNET);
    if (this.zauberbild) wickeln(this.zauberbild, 'z', ZAUBERBILD);
    // Schweif an der Klinge: Lage der Klinge auf der Waffe merken (der andere rechnet sie an seiner Figur nach)
    const sw = this.waffen.schweif;
    if (sw) {
      const lage = sw.lage.bind(sw), farbe = sw.farbe.bind(sw);
      sw.lage = (w, s) => {
        lage(w, s);
        const ws = this.sichtbareWaffe();
        if (sw.an && ws) { ws.obj.updateWorldMatrix(true, false); this.klinge = [+ws.obj.worldToLocal(w.clone()).z.toFixed(3), +ws.obj.worldToLocal(s.clone()).z.toFixed(3)]; }
      };
      sw.farbe = c => { farbe(c); this.schweifFarbe = c; };
    }
  }

  sichtbareWaffe() { return Object.values(this.held.waffen).find(w => w.halter.visible) || null; }
  sichtbareNamen() { return Object.entries(this.held.waffen).filter(([, w]) => w.halter.visible).map(([n]) => n); }

  // Je Bild: Clip-Wechsel als Ereignisse (zuverlässig, sofort)
  clips() {
    const h = this.held, m = this.merk, ev = [];
    const g = JSON.stringify(h.gangNamen || {});
    if (g !== m.gang) { m.gang = g; ev.push({ a: 'gang', g: h.gangNamen }); }
    const ha = h.haltung;
    const hk = ha ? [ha.name, ha.schleife, +(+ha.tempo).toFixed(2), ha.voll, +(+ha.lauf).toFixed(2), +(+ha.zeit).toFixed(2)].join('|') : '-';
    if (hk !== m.halt) { m.halt = hk; ev.push(ha ? { a: 'halt', n: ha.name, o: { zeit: ha.zeit, schleife: ha.schleife, tempo: ha.tempo, ein: ha.ein, voll: ha.voll, lauf: ha.lauf, luft: ha.luft, nurStand: ha.nurStand, buch: h.buchArm } } : { a: 'halt', n: null }); }
    einmalAbtasten(h, m, ev);
    const w = this.sichtbareNamen().join(',');
    if (w !== m.waffen) { m.waffen = w; ev.push({ a: 'waffen', n: this.sichtbareNamen() }); }
    for (const [n, wf] of Object.entries(h.waffen)) {
      const r = wf.obj.parent === wf.halter ? '' : (Object.entries(wf.neben).find(([, hh]) => hh === wf.obj.parent)?.[0] || '');
      const k = r + '|' + r3(wf.obj.position).join(',');
      if (k !== m['u' + n]) { m['u' + n] = k; ev.push({ a: 'umh', n, r: r || null, lage: r ? r3(wf.obj.position) : null }); }
    }
    if (this.schweifFarbe !== m.swf) { m.swf = this.schweifFarbe; ev.push({ a: 'swf', c: this.schweifFarbe || '#ffffff' }); }
    if (this.steuerung.ereignis) this.letztesEreignis = this.steuerung.ereignis;
    return ev;
  }

  // Im Takt (20/s): Lage und Zustand, unzuverlässig
  stand() {
    const h = this.held, s = this.steuerung, z = this.zustand, zk = h.zielKorrektur, sw = this.waffen.schweif;
    const f = [], fe = [];
    for (const [id, o] of this.folger) {
      const weg = o.griff && (o.griff.weg || (o.griff.u ?? 0) >= 1);
      let p = null;
      if (!weg) { try { p = o.fn(); } catch (e) { p = null; } }
      if (weg || !p) { fe.push(id); this.folger.delete(id); } else f.push([id, ...r3(p)]);
    }
    const m = {
      a: 's', p: r3(h.huelle.position), r: +h.huelle.rotation.y.toFixed(3),
      tp: +s.tempoEcht.toFixed(2), ab: s.amBoden ? 1 : 0, st: s.vy > 0 ? 1 : 0, fa: +(s.fallTempo || 0).toFixed(1), rk: +(s.rueck || 0).toFixed(2), kl: s.klettern ? 1 : 0, ru: s.rutschBild ? 1 : 0, da: s.luftDash ? 1 : 0,
      ev: this.letztesEreignis, l: Math.round(z.leben), mx: z.max, tot: z.tot ? 1 : 0, vb: this.waffen.fk?.verborgen ? 1 : 0,
      z: zk?.an && zk.richtung ? r3(zk.richtung.clone().normalize()) : 0,
      sw: sw?.an && this.klinge ? this.klinge : 0,
    };
    if (f.length) m.f = f;
    if (fe.length) { m.fe = fe; this.enden.push(...fe); }
    this.letztesEreignis = null;
    return m;
  }

  effekteAbholen() { const l = this.fx; this.fx = []; return l; }
  endenAbholen() { const l = this.enden; this.enden = []; return l; }
  // Volle Liste der Clip-Zustände (für jemanden, der neu dazukommt)
  allesNeu() { this.merk = {}; }
}

// Verfolgte Effekte ohne neue Lage enden nach so vielen ms (Mehrspieler 11.12.: ging das Ende verloren, hing die Kugel
// in der Luft, und die Vorräte liefen voll, bis man keine Kugeln mehr sah)
const STILL_MS = 1500;

export class Abspieler {
  constructor({ effekte, gezeichnet, original, zauberbild = null }) {
    Object.assign(this, { effekte, gezeichnet, original, zauberbild });
    this.folgen = new Map();    // id -> { p, v, t, griffe: [] }
  }
  // Je Bild: verfolgte Effekte ohne Lage seit STILL_MS beenden
  aufraeumen() {
    if (!this.folgen.size) return;
    const jetzt = performance.now(), alt = [];
    for (const [id, o] of this.folgen) if (jetzt - o.t > STILL_MS) alt.push(id);
    if (alt.length) this.lage(null, alt);
  }
  punkt(id) {
    let o = this.folgen.get(id);
    if (!o) { o = { p: V(0, -99, 0), v: V(), t: performance.now(), griffe: [], neu: true }; this.folgen.set(id, o); }
    const ziel = V();
    return () => {
      const dt = Math.min(0.15, (performance.now() - o.t) / 1000);
      return ziel.copy(o.p).addScaledVector(o.v, dt);
    };
  }
  abspielen(liste) {
    for (const c of liste || []) {
      const f = this.original[c.k]?.[c.m];
      if (!f) continue;
      const ids = [];
      const args = auspacken(c.a, id => { ids.push(id); return this.punkt(id); });
      if (args[0]?.isVector3) for (const id of ids) { const o = this.folgen.get(id); if (o?.neu) { o.p.copy(args[0]); o.t = performance.now(); } }
      try {
        const zb = this.zauberbild, E = c.k === 'z' && c.e && zb?._mitElement ? zb.elementBlatt(c.e) : null;
        const griff = E ? zb._mitElement(E, () => f(...args), (c.s || 0) / 14) : f(...args);
        for (const id of ids) this.folgen.get(id)?.griffe.push(griff);
      } catch (e) { console.warn('Netz: Effekt', c.m, e); }
    }
  }
  // Lage verfolgter Effekte (Feuerkugel-Kern) und Ende
  lage(f, fe) {
    const jetzt = performance.now();
    for (const [id, x, y, z] of f || []) {
      const o = this.folgen.get(id);
      if (!o) { this.punkt(id); this.folgen.get(id).p.set(x, y, z); continue; }
      const dt = (jetzt - o.t) / 1000;
      if (!o.neu && dt > 0.01) o.v.set((x - o.p.x) / dt, (y - o.p.y) / dt, (z - o.p.z) / dt).clampLength(0, 80);
      o.neu = false; o.p.set(x, y, z); o.t = jetzt;
    }
    for (const id of fe || []) { const o = this.folgen.get(id); if (o) { for (const g of o.griffe) if (g) g.weg = true; this.folgen.delete(id); } }
  }
}
