// Steuerung mit den Fingern (nur Handy und Tablet, handy.js). Links ein Daumenstick, der dort entsteht, wo der Daumen aufsetzt; rechts dreht
// jedes Ziehen den Blick, auch von den Knöpfen aus (Angriff halten und dabei zielen). Alles läuft über Eingabe: die Knöpfe setzen dieselben
// Tasten wie Tastatur und Maus, der Stick gibt zusätzlich eine stufenlose Richtung (eingabe.stick, steuerung.js).
// Die Kreise der Fähigkeiten und der Heiltrank sind die der Anzeige (anzeige.js, beutel.js), hier werden sie antippbar; Lage in handy.css.
// Zielhilfe: beim Angreifen dreht der Blick weich zum Gegner nahe der Bildmitte, mit dem Daumen trifft man sonst schlecht (Pause, Einstellungen).
import { W } from './werte.js?v=n0.132';

const R = 54;                   // px: Weg des Sticks bis zum vollen Lauf
const TOT = 7, RENNEN = 70, GEHEN = 58, LEINE = 86;   // toter Bereich, ab hier rennt er, darunter wieder nicht, so weit zieht der Daumen den Stick mit
const SPRUNG_MIN = 0.2;         // s: kurzes Tippen springt trotzdem voll (steuerung.js bremst frühes Loslassen)
const TIPP = 0.25;              // s: kürzer = Zielen umschalten, länger = nur solange gehalten
const BLICK = { langsam: 2.1, normal: 3, schnell: 4.2 };

const svg = d => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
const BILD = {
  nah: svg('<path d="M25 4l3 .2.2 3L14.6 20.800l-3.400-3.400z"/><path d="M8.400 15.800l7.800 7.800M11 21l-5.400 5.400M4.200 25l2.800 2.800"/>'),
  fern: svg('<circle cx="16" cy="16" r="9"/><path d="M16 3v7M16 22v7M3 16h7M22 16h7"/><circle class="voll" cx="16" cy="16" r="1.800"/>'),
  zauber: svg('<path d="M16 4c5 5.600 8.200 8.800 8.200 14a8.200 8.200 0 0 1-16.400 0c0-3 1.500-5 3.300-7 .3 2 1.200 3.200 2.500 3.800C13.200 11 14 7.500 16 4z"/><path d="M16 25a4 4 0 0 1-4-4c0-2 1.600-3.200 4-6 2.400 2.800 4 4 4 6a4 4 0 0 1-4 4z"/>'),
  sprung: svg('<path d="M7 17l9-9 9 9M7 25l9-9 9 9"/>'),
  dash: svg('<path d="M12 7l9 9-9 9M20 7l9 9-9 9"/><path d="M3 12h6M3 20h6"/>'),
  zielen: svg('<path d="M4 11V4h7M21 4h7v7M28 21v7h-7M11 28H4v-7"/><circle class="voll" cx="16" cy="16" r="2.200"/>'),
  pause: svg('<path d="M12 8v16M20 8v16"/>'),
  zu: svg('<path d="M8 8l16 16M24 8L8 24"/>'),
};
const lies = (k, d) => { try { return localStorage.getItem('ashveil.handy.' + k) || d; } catch (e) { return d; } };
const merke = (k, v) => { try { localStorage.setItem('ashveil.handy.' + k, v); } catch (e) { /* ohne Speicher */ } };
const wd = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Finger {
  constructor({ eingabe, kam, waffen, steuerung, tafeln, anzeige }) {
    Object.assign(this, { eingabe, kam, waffen, steuerung, tafeln, anzeige });
    this.finger = new Map();      // pointerId → { art: 'stick' | 'blick' | 'knopf', x, y, t, … }
    this.spaet = [];              // [Restzeit, Taste]: verzögert loslassen
    this.zielt = false; this.ruhe = 9; this.kampfUhr = 0; this.art = null;
    this.tempo = lies('blick', 'normal'); this.hilfe = lies('zielhilfe', 'an');
    this.gelernt = new Set(lies('gelernt', '').split(',').filter(Boolean));

    const F = this.el = document.createElement('div'); F.id = 'finger';
    F.innerHTML = '<div class="f-flaeche"></div><div class="f-stick"><i></i><b></b></div>'
      + '<p class="f-hilfe links"><b>Laufen</b>weiter hinaus: rennen</p><p class="f-hilfe rechts"><b>Umsehen</b>hier ziehen</p>';
    const K = this.knoepfe = document.createElement('div'); K.id = 'fingerKnoepfe';
    K.innerHTML = [['angriff', 'Angriff, halten lädt auf', BILD.nah], ['sprung', 'Springen', BILD.sprung], ['dash', 'Rutschen, in der Luft Dash', BILD.dash], ['zielen', 'Zielen', BILD.zielen], ['pause', 'Pause', BILD.pause]]
      .map(([k, t, b]) => `<div class="f-knopf ${k}" role="button" aria-label="${t}" data-k="${k}">${b}</div>`).join('');
    const Z = this.zu = document.createElement('button'); Z.type = 'button'; Z.id = 'tafelZu'; Z.hidden = true; Z.setAttribute('aria-label', 'Schließen'); Z.innerHTML = BILD.zu; Z.onclick = () => tafeln.zu();
    document.body.append(F, K, Z);
    this.flaeche = F.children[0]; this.stickEl = F.children[1]; this.nupsi = this.stickEl.children[1];
    this.angriffEl = K.querySelector('.angriff'); this.zielEl = K.querySelector('.zielen');
    for (const k of ['links', 'rechts']) F.querySelector('.f-hilfe.' + k).hidden = this.gelernt.has(k);

    this.lauschen(this.flaeche, null);
    for (const b of K.children) this.lauschen(b, b.dataset.k);
    // Klasse f-q, f-e, f-r, f-f, f-trank: ihr Platz in handy.css
    for (const c of document.querySelectorAll('#faehig .kreis')) { const k = c.classList.contains('trank') ? 'trank' : Object.keys(anzeige.kreise).find(k => anzeige.kreise[k] === c); if (k) { c.classList.add('f-' + k); this.lauschen(c, k); } }
    for (const [id, k] of [['#ansprechen', 'reden'], ['#heldhinweis', 'talent']]) { const e = document.querySelector(id); if (e) this.lauschen(e, k); }
    addEventListener('blur', () => this.alleLos());
    // App gewechselt oder Bildschirm aus: Pause
    document.addEventListener('visibilitychange', () => { if (document.hidden && eingabe.gefangen) eingabe.loesen(); });
    // iPhone nennt die neue Größe nach dem Drehen erst etwas später
    addEventListener('orientationchange', () => { for (const t of [250, 700]) setTimeout(() => dispatchEvent(new Event('resize')), t); });
    this.einstellungen();
  }

  // ---------- Finger ----------
  lauschen(el, k) {
    // touchstart absagen: sonst schickt der Browser Maus-Ereignisse und Klicks nach, zoomt beim Doppeltippen und blättert am Rand zurück
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (!this.eingabe.gefangen) return; try { el.setPointerCapture(e.pointerId); } catch (x) { /* Finger schon weg */ } this.runter(e, el, k); });
    el.addEventListener('pointermove', e => this.zieht(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, e => this.hoch(e.pointerId, t !== 'pointerup'));
  }
  runter(e, el, k) {
    const f = { art: k ? 'knopf' : 'blick', k, el, x: e.clientX, y: e.clientY, t: performance.now(), v: 0 };
    if (!k && this.linkeSeite(e.clientX, e.clientY) && ![...this.finger.values()].some(o => o.art === 'stick')) { f.art = 'stick'; f.mx = e.clientX; f.my = e.clientY; this.stickBild(f, 0, 0); }
    this.finger.set(e.pointerId, f);
    if (!k) return;
    el.classList.add('da');
    const E = this.eingabe, S = this.steuerung;
    if (k === 'pause') { this.alleLos(); E.loesen(); }
    else if (k === 'angriff') { E.druecken('Maus0'); this.kampfUhr = 0.6; }
    else if (k === 'sprung') { this.spaet = this.spaet.filter(s => s[1] !== 'Space'); E.loslassen('Space'); E.druecken('Space'); }
    else if (k === 'dash') E.tippen(S.amBoden ? 'KeyC' : 'ShiftLeft');
    else if (k === 'zielen') { f.war = this.zielt; this.zielen(true); }
    else { E.tippen({ q: 'KeyQ', e: 'KeyE', r: 'KeyR', f: 'KeyF', trank: 'Digit1', reden: 'KeyG', talent: 'KeyI' }[k]); if ('qerf'.includes(k)) this.kampfUhr = 0.6; }
  }
  linkeSeite(x, y) { return innerWidth > innerHeight ? x < innerWidth * 0.42 : x < innerWidth * 0.48 && y > innerHeight * 0.45; }
  zieht(e) {
    const f = this.finger.get(e.pointerId); if (!f) return;
    if (f.art === 'stick') return this.stickZieht(f, e.clientX, e.clientY);
    const dx = e.clientX - f.x, dy = e.clientY - f.y, t = performance.now(), dt = Math.max(1, t - (f.tz || f.t)); f.x = e.clientX; f.y = e.clientY; f.tz = t;
    // schnelles Wischen dreht weiter als langsames Nachführen
    f.v += (Math.hypot(dx, dy) / dt - f.v) * 0.4;
    const g = BLICK[this.tempo] * (0.8 + Math.min(1, f.v / 1.2) * 0.8) / (W.maus || 1);
    this.eingabe.dx += dx * g; this.eingabe.dy += dy * g * 0.75;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) { this.ruhe = 0; f.weg = (f.weg || 0) + Math.abs(dx) + Math.abs(dy); if (!f.k && f.weg > 60) this.lernen('rechts'); }
  }
  hoch(id, abbruch) {
    const f = this.finger.get(id); if (!f) return; this.finger.delete(id);
    if (f.art === 'stick') { this.stickAus(); return; }
    if (!f.k) return;
    f.el.classList.remove('da');
    const E = this.eingabe, t = (performance.now() - f.t) / 1000;
    if (f.k === 'angriff') E.loslassen('Maus0');
    else if (f.k === 'sprung') { if (t < SPRUNG_MIN) this.spaet.push([SPRUNG_MIN - t, 'Space']); else E.loslassen('Space'); }
    else if (f.k === 'zielen' && (t > TIPP || f.war || abbruch)) this.zielen(false);
  }
  zielen(an) { this.zielt = an; this.zielEl.classList.toggle('an', an); if (an) this.eingabe.druecken('Maus2'); else this.eingabe.loslassen('Maus2'); }
  alleLos() {
    for (const f of this.finger.values()) f.el.classList.remove('da');
    this.finger.clear(); this.spaet = []; this.stickAus(); if (this.zielt) this.zielen(false);
    for (const c of ['Maus0', 'Space']) this.eingabe.loslassen(c);
  }

  // ---------- Stick ----------
  stickZieht(f, x, y) {
    let dx = x - f.mx, dy = y - f.my, d = Math.hypot(dx, dy);
    if (d > LEINE) { const u = 1 - LEINE / d; f.mx += dx * u; f.my += dy * u; dx = x - f.mx; dy = y - f.my; d = LEINE; }
    const E = this.eingabe, m = Math.max(0, Math.min(1, (d - TOT) / (R - TOT)));
    f.rennt = d > (f.rennt ? GEHEN : RENNEN);
    this.stickBild(f, dx, dy);
    E.stick = m > 0 ? { x: dx / d * m, y: dy / d * m } : null;
    // dieselben Tasten wie die Tastatur, für alles, was nur nach „läuft er?“ fragt; ohne „neu gedrückt“ (Umschalt neu wäre in der Luft ein Dash)
    const S = E.stick || { x: 0, y: 0 };
    for (const [c, an] of [['KeyW', S.y < -0.38], ['KeyS', S.y > 0.38], ['KeyA', S.x < -0.38], ['KeyD', S.x > 0.38], ['ShiftLeft', f.rennt && m > 0]]) if (an) E.unten.add(c); else E.unten.delete(c);
    if (f.rennt) this.lernen('links');
  }
  stickBild(f, dx, dy) {
    const s = this.stickEl.style, d = Math.hypot(dx, dy), u = d > R ? R / d : 1;
    s.left = f.mx + 'px'; s.top = f.my + 'px'; this.stickEl.classList.add('da'); this.stickEl.classList.toggle('rennt', !!f.rennt);
    this.nupsi.style.transform = `translate(${(dx * u).toFixed(1)}px, ${(dy * u).toFixed(1)}px)`;
  }
  stickAus() {
    this.eingabe.stick = null; for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) this.eingabe.unten.delete(c);
    this.stickEl.classList.remove('da', 'rennt'); this.stickEl.style.left = this.stickEl.style.top = ''; this.nupsi.style.transform = '';
  }
  // Die beiden Worte zu Beginn verschwinden, sobald man es einmal getan hat, und kommen nicht wieder
  lernen(k) { if (this.gelernt.has(k)) return; this.gelernt.add(k); merke('gelernt', [...this.gelernt].join(',')); this.el.querySelector('.f-hilfe.' + k).hidden = true; }

  // ---------- je Bild ----------
  bild(dt) {
    const E = this.eingabe, w = this.waffen.waffe;
    const zu = !this.tafeln.offen?.esc; if (this.zu.hidden !== zu) this.zu.hidden = zu;
    if (!E.gefangen) { if (this.finger.size || E.stick || this.zielt) this.alleLos(); return; }
    if (w && w.art !== this.art) { this.art = w.art; this.angriffEl.innerHTML = BILD[w.art] || BILD.nah; this.zielEl.hidden = w.art === 'nah'; if (w.art === 'nah' && this.zielt) this.zielen(false); }
    if (this.spaet.length) this.spaet = this.spaet.filter(s => (s[0] -= dt) > 0 || (E.loslassen(s[1]), false));
    this.ruhe += dt; this.kampfUhr = Math.max(0, this.kampfUhr - dt);
    if (E.taste('Maus0')) this.kampfUhr = 0.35;
    if (this.kam.kino) return;
    // Wer in einer Nische steht, während draußen etwas vorbeizieht, sieht hinaus (Insel 25, kampf/gang.js): hinter dem Helden zeigt das kleine Bild sonst nur Fels.
    // Nur ohne Stick und ohne Blick-Finger, sonst liefe er plötzlich in eine andere Richtung
    const hin = !E.stick && this.ruhe > 0.5 && this.kampfUhr <= 0 ? this.hinaus?.(this.steuerung.fuss) : null;
    if (Number.isFinite(hin)) this.kam.gier += wd(hin - this.kam.gier) * (1 - Math.exp(-dt * 4));
    else if (this.hilfe === 'an' && (this.kampfUhr > 0 || this.zielt)) this.zielhilfe(dt);
    // Beim Laufen ohne Blick-Finger schwenkt die Kamera langsam in die Laufrichtung
    else if (E.stick && this.ruhe > 1 && E.stick.y < 0.5) this.kam.gier -= E.stick.x * 0.4 * dt;
  }
  // Nahkampf: Gegner bis 5 m im halben Blickfeld, nur waagerecht. Fernkampf und Zauber: enger Kegel um das Fadenkreuz, auch in der Höhe.
  // Zieht der Finger gerade selbst, hilft es nur wenig nach
  zielhilfe(dt) {
    const k = this.kam, nah = this.waffen.waffe?.art === 'nah', f = this.steuerung.fuss, o = nah ? f : k.k.position;
    let best = null, wert = 0;
    for (const z of this.waffen.puppen.liste) {
      if (z.tot || z.weg) continue;
      const r = z.rumpf ?? z.p, dx = r.x - o.x, dz = r.z - o.z, h = Math.hypot(dx, dz);
      if (h < 0.4 || h > (nah ? 5.5 : 40) || Math.abs(r.y - f.y) > (nah ? 2.5 : 25)) continue;
      const a = Math.abs(wd(Math.atan2(-dx, -dz) - k.gier)), kegel = nah ? 1.1 : Math.min(0.3, 0.07 + 1.6 / h);
      const s = (1 - a / kegel) * (nah ? 1 - h / 9 : 1); if (s > wert) { wert = s; best = { z, r, dx, dz, h }; }
    }
    if (!best) return;
    const zug = 1 - Math.exp(-dt * (nah ? 7 : 6) * (this.ruhe < 0.12 ? 0.25 : 1)), max = 5 * dt, eng = x => Math.max(-max, Math.min(max, x));
    k.gier += eng(wd(Math.atan2(-best.dx, -best.dz) - k.gier) * zug);
    if (nah) return;
    // Höhe: nur hinauf oder hinab, wenn das Kreuz über dem Kopf oder unter den Beinen liegt (der Kopf bleibt wählbar)
    const kopf = (best.z.kopf ?? best.r).y + 0.05, n = Math.atan2(Math.max(best.r.y - 0.4, Math.min(kopf, o.y + Math.tan(k.nick) * best.h)) - o.y, best.h);
    k.nick = Math.max(-1.25, Math.min(0.85, k.nick + eng((n - k.nick) * zug)));
  }

  // ---------- Pause, Einstellungen ----------
  einstellungen() {
    for (const [id, feld, name] of [['#handyBlick', 'tempo', 'blick'], ['#handyHilfe', 'hilfe', 'zielhilfe']]) {
      const l = [...document.querySelectorAll(id + ' button')], zeigen = () => l.forEach(b => b.classList.toggle('an', b.dataset.wert === this[feld]));
      l.forEach(b => { b.onclick = () => { this[feld] = b.dataset.wert; merke(name, b.dataset.wert); zeigen(); }; }); zeigen();
    }
    // Hochkant steht die Tafel unter den Menüpunkten: hinrollen, sonst sieht man nicht, dass sich etwas getan hat
    const pause = document.getElementById('pause');
    for (const b of pause.querySelectorAll('.pause-menue [data-reiter]')) b.addEventListener('click', () => { if (innerWidth < innerHeight) pause.querySelector('.pause-tafel').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  }
}
