// Gespräche: ein Knotenbaum aus texte/, Untertitel unten im Bild, zwei bis sechs Antworten, Proben mit Würfeln. Die Welt läuft weiter,
// der Held steht. Schaden, Kampf oder Tod brechen ab, Esc verlässt das Gespräch.
// Person: { name, rolle, anfang: [[L => wahr, 'knoten'], …, 'knoten'], knoten: { id: { z, a, zu, tu } } }
//   z   Zeilen [geste, text | L => text, wer?, ort?]   wer: Rolle einer anderen Figur, 'du' = der Held; ort: die Kamera zeigt orte[ort]   (ohne z: nur die Antworten, die letzte Zeile bleibt stehen)
//   zu  nächster Knoten, wenn es keine Antworten gibt; null oder fehlt = Ende
//   tu  Folgen beim Betreten (Lage.wirken), nur beim ersten Mal
//   a   Antworten { t, zu, wenn, probe: ['wille', 9], dazu: [[name, n, wenn]], gut, schlecht, tu, einmal, immer, marke, dann }
//       eigen: gibt es nur wegen der Vergangenheit des Helden, steht oben und in Gold
//       tu wirkt nur beim ersten Mal, mit immer jedes Mal; einmal: verschwindet danach. marke: fester Name für das Gedächtnis
//       probe: ein Wurf, nur einmal je Feldzug, danach geht es zu gut oder schlecht. dann: Name einer Handlung (aktionen), wenn das Gespräch zu ist
import * as T from 'drei';
import { DURCHSICHT } from '../durchsicht.js?v=n0.134';
import { PROBEN } from './lage.js?v=n0.134';
import { Gesten } from './gesten.js?v=n0.134';
import { ProbeBild, aussicht, wuerfeln, vorladen } from './probe.js?v=n0.134';
import { GespraechKamera } from './gespraech_kamera.js?v=n0.134';

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const wert = (x, L) => typeof x === 'function' ? x(L) : x;

export class Gespraech {
  // k: das Spiel (anschluss.js), lage: Lage, folgen: Folgen → [{ text, art }], aktionen: { name: () => … }
  constructor(k, lage, { folgen, aktionen = {}, beiEnde = null }) {
    Object.assign(this, { k, lage, folgenListe: folgen, aktionen, beiEnde });
    this.gesten = new Gesten(); this.kamera = new GespraechKamera(k.kam); this.an = null;
    this.fest = null;   // für Prüfungen: nächster Wurf [a, b]
    DURCHSICHT.aus = false; this.bauen();
    addEventListener('keydown', e => this.taste(e));
  }
  bauen() {
    const F = this.f = el('div', 'gespraech'); F.id = 'gespraech'; F.hidden = true; F.setAttribute('role', 'dialog');
    this.folgenEl = el('div', 'gs-folgen'); this.probeEl = el('div', 'gs-probe');
    const B = el('div', 'gs-blatt'); this.nameEl = el('p', 'gs-name'); this.zeileEl = el('p', 'gs-zeile'); this.zeileEl.setAttribute('aria-live', 'polite');
    this.wahlEl = el('div', 'gs-wahl'); this.weiterEl = el('p', 'gs-weiter', globalThis.HANDY?.an ? 'Tippen' : 'Leertaste');
    B.append(this.nameEl, this.zeileEl, this.wahlEl, this.weiterEl); F.append(this.folgenEl, this.probeEl, B);
    F.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.waehlen(+b.dataset.nr); else this.weiter(); });
    F.addEventListener('pointermove', e => { const b = e.target.closest?.('button'); if (b) this.markieren(+b.dataset.nr); });
    this.probe = new ProbeBild(this.probeEl);
    document.body.append(F);
  }
  get offen() { return !!this.an; }

  // id: Kennung der Person (für das Gedächtnis), P: Person, rollen: { rolle: Figur { k } }, wer: Rolle, die spricht, wenn nichts dabeisteht
  // ding: Punkt in der Welt, um den es geht, wenn der Held allein ist (Pforte, Spuren)
  // blicke: { rolle: [Platz, Blickpunkt, Sichtfeld] } statt des Brustbilds, für Leute, die sitzen oder liegen
  starten(id, P, { rollen, wer, ab = null, ding = null, orte = null, blicke = null }) {
    if (this.an) return false;
    const erste = ab || P.anfang.map(a => Array.isArray(a) ? (a[0](this.lage) ? a[1] : null) : a).find(Boolean);
    if (!erste) return false;
    this.an = { id, P, rollen, wer, knoten: null, i: 0, stand: '', leben: this.k.zustand.leben, zuletzt: null, dann: null, wahlen: [], ding, orte, blicke };
    this.tafel = this.k.tafeln.auf({ el: this.f, beiZu: () => this.beendet() });
    DURCHSICHT.aus = true;   // das Aufrastern um den Helden stört, wenn die Kamera andere zeigt
    document.body.classList.add('im-gespraech'); this.folgenEl.replaceChildren(); this.nameEl.textContent = this.zeileEl.textContent = '';
    if (Object.values(P.knoten).some(n => n.a?.some(a => a.probe))) vorladen();
    this.gehe(erste);
    return true;
  }
  ende() { if (this.an) this.tafel.zu(); }
  beendet() {
    const A = this.an; if (!A) return; this.an = null;
    DURCHSICHT.aus = false; this.probe.zu(); this.kamera.loesen(); document.body.classList.remove('im-gespraech');
    for (const f of Object.values(A.rollen)) f.k.einmalStop(0.4);
    this.beiEnde?.(A.id);
    if (A.dann) this.aktionen[A.dann]?.();
  }

  // ---------- Ablauf ----------
  gehe(id) {
    const A = this.an, K = id && A.P.knoten[id];
    if (!K) { if (id) console.warn('Gespräch ' + A.id + ': Knoten ' + id + ' fehlt'); this.ende(); return; }
    A.knoten = id; A.K = K; A.i = 0; this.probe.zu();
    if (K.tu) this.folgen(wert(K.tu, this.lage), A.id + '.' + id);
    A.z = (wert(K.z, this.lage) || []).filter(z => wert(z[1], this.lage));
    A.z.length ? this.sagen() : this.wahl();
  }
  folgen(tu, marke) {
    if (!tu || this.lage.gesagt(marke)) return;
    this.lage.sagen(marke);
    this.zeigen(this.lage.wirken(tu, tu.geben && !tu.geben.sache ? marke : null));   // Erfahrung und Taler nur einmal je Held, Sachen bei jedem Feldzug
  }
  zeigen(folgen) {
    for (const t of this.folgenListe(folgen)) {
      const e = el('p', 'gs-folge ' + (t.art || ''), t.text); this.folgenEl.append(e); setTimeout(() => e.remove(), 5200);
    }
  }
  sagen() {
    const A = this.an, [geste, text, wer, ort] = A.z[A.i], rolle = wer || A.wer;
    A.stand = 'zeile'; A.seit = performance.now(); this.wahlEl.replaceChildren(); this.f.dataset.stand = 'zeile';
    this.sprecher(rolle, geste, false, ort && A.orte?.[ort]);
    this.zeileEl.textContent = wert(text, this.lage); this.zeileEl.classList.remove('neu'); void this.zeileEl.offsetWidth; this.zeileEl.classList.add('neu');
    if (A.i < A.z.length - 1) return;
    // Letzte Zeile: die Antworten stehen gleich darunter, auch die eines folgenden Knotens, der nur aus Antworten besteht
    const N = !A.K.a && A.P.knoten[A.K.zu];
    if (N && !N.z && N.a) { A.knoten = A.K.zu; A.K = N; }
    if (this.antworten().length) this.wahl(true);
  }
  sprecher(rolle, geste, wurf = false, ort = null) {
    const A = this.an, du = rolle === 'du', f = A.rollen[rolle], P = A.P.leute?.[rolle] || (rolle === A.wer ? A.P : null);
    if (A.sprecher !== rolle || A.wurfBild !== wurf || A.ort !== ort) {
      A.sprecher = rolle; A.wurfBild = wurf; A.ort = ort; this.nameEl.replaceChildren(du ? 'Du' : P?.name || ''); if (!du && P?.rolle) this.nameEl.append(el('i', '', P.rolle));
      if ((ort || A.ding) && !wurf) this.kamera.ding(this.kopf('du'), ort || A.ding);
      else if (A.blicke?.[rolle]) this.kamera.fest(...A.blicke[rolle]);
      else this.kamera.schneiden(this.kopf(rolle), du ? this.gegenueber() : this.kopf('du'), wurf ? { versatz: -0.36, abstand: 1.95 } : {});
    }
    if (f && geste) this.gesten.spielen(f, geste);
  }
  // Wen der Held ansieht: die Hauptfigur des Gesprächs, sonst geradeaus
  gegenueber() { if (this.an.rollen[this.an.wer]) return this.kopf(this.an.wer); if (this.an.ding) return this.an.ding.clone(); const p = this.kopf('du'), b = this.k.steuerung.blick; p.x += Math.sin(b) * 2; p.z += Math.cos(b) * 2; return p; }
  // Augenhöhe einer Rolle in der Welt
  kopf(rolle) {
    const f = rolle === 'du' ? { k: this.k.held } : this.an.rollen[rolle], p = f && f.k.punkt('Head');
    if (p) { p.y += 0.09; return p; }
    const h = (f?.k || this.k.held).huelle.position; return new T.Vector3(h.x, h.y + 1.6, h.z);
  }
  antworten() {
    const A = this.an, L = this.lage;
    return (A.K.a || []).map((a, nr) => ({ a, marke: A.id + '.' + (a.marke || A.knoten + '.' + nr) }))
      .filter(({ a, marke }) => (!a.wenn || a.wenn(L)) && !((a.einmal || a.probe) && L.gesagt(marke)))
      .sort((x, y) => (y.a.eigen ? 1 : 0) - (x.a.eigen ? 1 : 0));
  }
  wahl(sofort = false) {
    const A = this.an, W = A.wahlen = this.antworten();
    if (!W.length) return this.gehe(A.K.zu);
    A.stand = 'wahl'; A.seit = performance.now(); A.nr = -1; this.f.dataset.stand = 'wahl';
    this.wahlEl.classList.toggle('spaet', sofort);
    this.wahlEl.replaceChildren(...W.map(({ a, marke }, nr) => {
      const b = el('button', 'gs-antwort' + (a.eigen ? ' eigen' : '')); b.type = 'button'; b.dataset.nr = nr; b.append(el('kbd', '', nr + 1), el('span', '', wert(a.t, this.lage)));
      if (a.probe) {
        const [art, ziel] = a.probe, plus = this.lage.probeWerte(art, a.dazu).reduce((s, t) => s + t.n, 0);
        b.append(el('em', '', `${PROBEN[art]} gegen ${ziel}, ${aussicht(plus, ziel)} %`));
      } else if (!a.einmal && this.lage.gesagt(marke)) b.classList.add('alt');
      return b;
    }));
  }
  markieren(nr) { const A = this.an; if (A?.stand !== 'wahl' || A.nr === nr) return; A.nr = nr; [...this.wahlEl.children].forEach((b, i) => b.classList.toggle('da', i === nr)); }
  waehlen(nr) {
    const A = this.an, w = A?.stand === 'wahl' && A.wahlen[nr]; if (!w || performance.now() - A.seit < 220) return;
    const { a, marke } = w;
    if (a.probe) { if (a.dann) A.dann = a.dann; return this.wurf(a, marke); }
    if (a.immer) this.zeigen(this.lage.wirken(wert(a.tu, this.lage)));
    else this.lage.gesagt(marke) || (a.tu ? this.folgen(wert(a.tu, this.lage), marke) : this.lage.sagen(marke));
    if (a.dann) A.dann = a.dann;
    this.gehe(a.zu);
  }
  async wurf(a, marke) {
    const A = this.an, [art, ziel] = a.probe;
    this.lage.sagen(marke);   // vor dem Wurf: neu laden würfelt nicht noch einmal
    const p = wuerfeln(this.lage.probeWerte(art, a.dazu), ziel, this.fest); this.fest = null;
    A.stand = 'wuerfeln'; this.f.dataset.stand = 'wuerfeln'; this.wahlEl.replaceChildren();
    this.sprecher('du', null, true); this.zeileEl.textContent = wert(a.t, this.lage);
    const da = await this.probe.zeigen(p, `${PROBEN[art]} gegen ${ziel}`);
    if (!da || this.an !== A) return;
    A.stand = 'urteil'; A.seit = performance.now(); this.f.dataset.stand = 'urteil'; A.nachWurf = p.gut ? a.gut : a.schlecht;
  }
  weiter() {
    const A = this.an; if (!A || performance.now() - A.seit < 180) return;
    if (A.stand === 'urteil') return this.gehe(A.nachWurf);
    if (A.stand !== 'zeile') return;
    if (++A.i < A.z.length) this.sagen(); else this.wahl();
  }
  taste(e) {
    if (!this.an || e.repeat) return;
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1], A = this.an;
    if (n) { e.preventDefault(); this.waehlen(n - 1); return; }
    const hoch = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code];
    if (hoch && A.stand === 'wahl') { e.preventDefault(); const z = A.wahlen.length; this.markieren(A.nr < 0 ? (hoch > 0 ? 0 : z - 1) : (A.nr + hoch + z) % z); return; }
    if (['Space', 'Enter', 'NumpadEnter', 'KeyG', 'KeyE'].includes(e.code)) { e.preventDefault(); if (A.stand === 'wahl') { if (A.nr >= 0) this.waehlen(A.nr); } else this.weiter(); }
  }

  // ---------- je Schritt und Bild ----------
  schritt(dt) {
    const A = this.an; if (!A) return;
    const Z = this.k.zustand;
    if (Z.tot || Z.leben < A.leben - 0.01 || this.k.waffen.imKampf()) { this.ende(); return; }
    A.leben = Z.leben;
    // Der Held dreht sich zu dem, der spricht
    const f = A.rollen[A.sprecher] || A.rollen[A.wer], p = A.ort || (f && f.k !== this.k.held ? f.k.huelle.position : A.ding); if (!p) return;
    const S = this.k.steuerung, d = Math.atan2(p.x - S.fuss.x, p.z - S.fuss.z) - S.blick, w = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(w) > 0.02) S.blick += Math.max(-4.5 * dt, Math.min(4.5 * dt, w * Math.min(1, dt * 7)));
  }
  // Nach der Animation der Figur (elbfurt.js ruft f.nach je gezeigtem Bild): wer spricht, sieht den Helden an, die anderen den Sprecher
  figurBild(f, dt) {
    const A = this.an, r = A && Object.keys(A.rollen).find(n => A.rollen[n] === f);
    this.gesten.bild(f, dt, r ? this.kopf(r === A.sprecher || !A.sprecher ? 'du' : A.sprecher) : null);
  }
  kameraBild(dt) {
    const A = this.an; if (A) for (const f of Object.values(A.rollen)) if (!f.nach) this.figurBild(f, dt);   // Gegner haben keinen eigenen Haken
    if (A) this.kamera.folgen(this.kopf(A.sprecher || A.wer || 'du'), dt);
    this.kamera.bild(dt);
    // Der Held steht oft dicht neben der Linse: dann lag er als gerasterter Schatten über dem halben Bild
    const h = this.k.held, K = this.kamera, weg = !!A && A.sprecher !== 'du' && K.w > 0.55 && !K.schuss?.punkt && Math.hypot(K.k.position.x - h.huelle.position.x, K.k.position.z - h.huelle.position.z) < 1.5;
    if (h.innen.visible === weg) h.innen.visible = !weg;
  }
}
