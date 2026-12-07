// Regelbuch: Reiter links, rechts die Regeln in Abschnitten, dazu Beispielkämpfe auf dem Hexfeld,
// die langsam ablaufen und zeigen, wie eine Regel wirkt. Die Kämpfe rechnet die echte Regelmaschine (regelbuch-szenen.js).
import { GELAENDE, ZIEL, chance } from './regeln.js?v=2.13.1';
import { CHARAKTERE, OBER, OBER_REIHE, UNTER, UNTER_VON } from './welt.js?v=2.13.1';
import { SZENEN, szeneSeed, szeneSpielen, szeneBauen } from './regelbuch-szenen.js?v=2.13.1';
import { portraet } from './zeichnen.js?v=2.13.1';
import { Wuerfelbrett } from './wuerfel.js?v=2.13.1';
import { dialogAuf, esc, icon } from './oberflaeche.js?v=2.13.1';
import { KLASSEN, KLASSEN_REIHE, RELIQUIE, QUELLE } from './klassen.js?v=2.13.1';

const warte = ms => new Promise(ok => setTimeout(ok, ms));
const kurz = name => String(name).split(' ')[0];

// ---------- Würfel: ein Brett für das ganze Regelbuch, es wandert in die Szene, die gerade läuft ----------
let brett = null, brettEl = null;
function brettHolen() {
  if (!brettEl) {
    brettEl = document.createElement('div'); brettEl.className = 'wurf-brett rb-brett';
    brettEl.innerHTML = '<canvas></canvas><div class="wurf-zahlen"></div>';
    try { brett = new Wuerfelbrett(brettEl.querySelector('canvas'), brettEl.querySelector('.wurf-zahlen')); } catch { brett = null; }
  }
  return brettEl;
}
// Wirft und wartet, bis das Ergebnis steht. Ohne WebGL: kurz warten, die Zahlen stehen ja daneben.
async function wuerfeln(ort, werte, behalten, design, f, krit, patzer) {
  if (ort && brettHolen().parentNode !== ort) ort.appendChild(brettEl);
  if (!brett) { await warte(500 * f); return; }
  const z = brett.werfen({ werte, behalten, design, f, krit, patzer });
  await warte((z.fertig + 0.15) * 1000);
}

// ---------- Hexfeld ----------
const S = 30, HB = Math.sqrt(3) * S;
const mitte = (c, r) => [(c + (r & 1 ? 0.5 : 0)) * HB + HB / 2, r * 1.5 * S + S];
const hexPunkte = (x, y, s = S) => Array.from({ length: 6 }, (_, i) => { const a = (60 * i - 30) * Math.PI / 180; return `${(x + s * Math.cos(a)).toFixed(1)},${(y + s * Math.sin(a)).toFixed(1)}`; }).join(' ');
// Gelände als kleine Zeichnung im Feld
function deko(typ, x, y) {
  switch (typ) {
    case 'graben': return `<polygon points="${hexPunkte(x, y, S * 0.72)}" class="d-graben"/><path d="M${x - 15} ${y - 4} H${x + 15} M${x - 15} ${y + 4} H${x + 15}" class="d-linie"/>`;
    case 'krater': return `<ellipse cx="${x}" cy="${y + 2}" rx="15" ry="11" class="d-krater-rand"/><ellipse cx="${x}" cy="${y + 3}" rx="10" ry="7" class="d-krater"/>`;
    case 'deckung': return [-1, 0, 1].map(i => `<rect x="${x + i * 11 - 5}" y="${y - 2}" width="10" height="7" class="d-sack"/>`).join('') + [-0.5, 0.5].map(i => `<rect x="${x + i * 11 - 5}" y="${y - 9}" width="10" height="7" class="d-sack"/>`).join('');
    case 'draht': return `<path d="M${x - 18} ${y} l6 -6 l6 12 l6 -12 l6 12 l6 -6" class="d-draht"/><path d="M${x - 12} ${y - 9} l6 6 m0 -6 l-6 6 M${x + 6} ${y + 3} l6 6 m0 -6 l-6 6" class="d-draht"/>`;
    case 'wand': return `<rect x="${x - 17}" y="${y - 12}" width="34" height="24" class="d-wand"/><path d="M${x - 17} ${y - 4} H${x + 17} M${x - 17} ${y + 4} H${x + 17} M${x - 6} ${y - 12} V${y - 4} M${x + 8} ${y - 4} V${y + 4} M${x - 3} ${y + 4} V${y + 12}" class="d-fuge"/>`;
    case 'hoehe': return `<polygon points="${hexPunkte(x, y, S * 0.78)}" class="d-hoehe"/><polygon points="${hexPunkte(x, y, S * 0.5)}" class="d-hoehe2"/>`;
    case 'grube': return `<polygon points="${hexPunkte(x, y, S * 0.8)}" class="d-grube"/>`;
    case 'bruecke': return `<rect x="${x - 7}" y="${y - 20}" width="14" height="40" class="d-bruecke"/>`;
    default: return '';
  }
}
const FAHNE = (x, y) => `<path d="M${x - 2} ${y + 12} V${y - 16}" class="f-stock"/><path d="M${x - 1} ${y - 16} H${x + 15} L${x + 10} ${y - 10} L${x + 15} ${y - 4} H${x - 1} Z" class="f-tuch"/>`;

// ---------- Eine Szene: Feld, Figuren, Erklärung, Würfel, Steuerung ----------
class Szene {
  constructor(el, id, kontext) {
    this.el = el; this.id = id; this.sz = SZENEN[id]; this.k = kontext;
    this.lauf = 0; this.auto = true; this.tempo = kontext.tempo();
    this.seed = szeneSeed(id);
    this.p = szeneSpielen(this.sz, this.seed);
    this.bauen();
  }
  bauen() {
    const [c0, c1, r0, r1] = this.sz.sicht;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const [x, y] = mitte(c, r); x0 = Math.min(x0, x - HB / 2); x1 = Math.max(x1, x + HB / 2); y0 = Math.min(y0, y - S); y1 = Math.max(y1, y + S); }
    x0 -= 4; y0 -= 6; x1 += 4; y1 += 16; // unten Platz für Namen
    this.vb = { x: x0, y: y0, b: x1 - x0, h: y1 - y0 };
    const { g } = szeneBauen(this.sz, this.seed);
    let hexe = '', dekos = '';
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const [x, y] = mitte(c, r), typ = g.felder[r][c].typ;
      hexe += `<polygon points="${hexPunkte(x, y, S - 0.8)}" class="rb-hex t-${typ}" data-k="${c},${r}"><title>${esc(GELAENDE[typ].name)}</title></polygon>`;
      dekos += deko(typ, x, y);
    }
    const fahnen = (this.sz.feldzeichen || []).map(([c, r]) => { const [x, y] = mitte(c, r); return `<g class="rb-fahne" data-k="${c},${r}">${FAHNE(x, y)}</g>`; }).join('');
    const schritte = this.sz.schritte.map((_, i) => `<button class="rb-punkt" data-i="${i}" aria-label="Schritt ${i + 1}">${i + 1}</button>`).join('');
    this.el.innerHTML = `
      <div class="rb-feld" style="aspect-ratio:${this.vb.b.toFixed(1)} / ${this.vb.h.toFixed(1)};--ar:${(this.vb.b / this.vb.h).toFixed(3)}">
        <svg viewBox="${this.vb.x.toFixed(1)} ${this.vb.y.toFixed(1)} ${this.vb.b.toFixed(1)} ${this.vb.h.toFixed(1)}" class="rb-svg" aria-hidden="true">
          <g class="rb-hexe">${hexe}</g><g class="rb-front"></g><g class="rb-dekos">${dekos}</g><g class="rb-fahnen">${fahnen}</g><g class="rb-markier"></g>
        </svg>
        <div class="rb-figuren"></div><div class="rb-effekte"></div>
        <div class="rb-amzug" hidden></div><div class="rb-banner" hidden></div>
      </div>
      <div class="rb-erklaerung">
        <div class="rb-text-box"><div class="rb-schritte">${schritte}</div><p class="rb-satz"></p><div class="rb-rechnung"></div></div>
        <div class="rb-wurf"></div>
      <div class="rb-leiste">
        <button class="knopf leise rb-neu" title="Von vorn">${icon('dreh-links')}<span>Von vorn</span></button>
        <button class="knopf leise rb-zurueck" title="Schritt zurück" aria-label="Schritt zurück">‹</button>
        <button class="knopf haupt rb-spiel"></button>
        <button class="knopf leise rb-weiter" title="Nächster Schritt" aria-label="Nächster Schritt">›</button>
        <div class="segment rb-tempo" role="group" aria-label="Tempo"><button data-t="langsam">Langsam</button><button data-t="normal">Normal</button></div>
      </div></div>`;
    this.$ = s => this.el.querySelector(s);
    this.svg = this.$('.rb-svg'); this.markier = this.$('.rb-markier'); this.figurenEl = this.$('.rb-figuren'); this.effekte = this.$('.rb-effekte');
    this.$('.rb-neu').onclick = () => this.springe(0, true);
    this.$('.rb-zurueck').onclick = () => this.springe(Math.max(0, this.schritt - 1), false);
    this.$('.rb-weiter').onclick = () => this.springe(Math.min(this.sz.schritte.length - 1, this.schritt + 1), false, true);
    this.$('.rb-spiel').onclick = () => this.umschalten();
    // Ohne Angriff kein Würfelfeld
    if (!this.p.schritte.flat().some(e => e.art === 'angriff')) this.$('.rb-wurf').hidden = true;
    this.el.querySelectorAll('.rb-punkt').forEach(b => b.onclick = () => this.springe(+b.dataset.i, false));
    this.el.querySelectorAll('.rb-tempo button').forEach(b => b.onclick = () => { this.tempo = b.dataset.t; this.k.tempo(b.dataset.t); this.knoepfe(); });
    this.knoepfe();
  }
  // f: Zeitmaß, langsam dehnt alles
  get f() { return this.tempo === 'normal' ? 1 : 1.55; }
  knoepfe() {
    const s = this.$('.rb-spiel');
    s.innerHTML = this.auto && !this.fertig ? '<span class="rb-pause" aria-hidden="true"></span><span>Anhalten</span>' : this.fertig ? `${icon('dreh-links')}<span>Nochmal</span>` : '<span class="rb-play" aria-hidden="true"></span><span>Abspielen</span>';
    this.el.querySelectorAll('.rb-tempo button').forEach(b => b.classList.toggle('an', b.dataset.t === this.tempo));
    this.el.querySelectorAll('.rb-punkt').forEach((b, i) => { b.classList.toggle('an', i === this.schritt); b.classList.toggle('war', i < this.schritt); });
  }
  umschalten() {
    if (this.fertig) { this.springe(0, true); return; }
    this.auto = !this.auto;
    if (this.auto && !this.laeuftSchritt) this.springe(Math.min(this.sz.schritte.length - 1, this.schritt + (this.schrittFertig ? 1 : 0)), true);
    this.knoepfe();
  }
  stop() { this.lauf++; this.auto = false; }

  // ---------- Stand ----------
  anfang() {
    const { g, F } = szeneBauen(this.sz, this.seed);
    this.g = g; this.F = F;
    this.fig = g.figuren.map(f => ({ c: f.c, r: f.r, leben: f.leben, max: f.max, nieder: false, team: f.team, id: f.id, name: CHARAKTERE[f.id].name, ober: f.ober }));
    this.front = this.sz.mission === 'front' ? [5, 5, 5] : null;
    this.fahnen = {}; this.hieb = false;
    this.markier.innerHTML = ''; this.effekte.innerHTML = '';
    this.$('.rb-banner').hidden = true; this.$('.rb-amzug').hidden = true;
    this.figurenZeichnen(); this.frontZeichnen(); this.fahnenZeichnen();
  }
  pos(c, r) { const [x, y] = mitte(c, r); return [(x - this.vb.x) / this.vb.b * 100, (y - this.vb.y) / this.vb.h * 100]; }
  figurenZeichnen() {
    const breite = HB * 0.76 / this.vb.b * 100;
    this.figurenEl.innerHTML = this.fig.map((f, n) => `<div class="rb-fig team-${f.team}" data-n="${n}" style="width:${breite.toFixed(2)}%">
        <div class="rb-fig-rand"><canvas></canvas></div><div class="rb-fig-leben"><i></i></div><span class="rb-fig-name">${esc(kurz(f.name))}</span></div>`).join('');
    this.figurenEl.querySelectorAll('.rb-fig').forEach(el => {
      const f = this.fig[+el.dataset.n], unter = UNTER_VON[f.ober]?.[0];
      el.title = `${f.name} (${f.team === 'a' ? 'deine Seite' : 'Gegner'})`;
      try { portraet(el.querySelector('canvas'), f.id, this.g.figuren[+el.dataset.n].ausr, unter, f.team, true); } catch { /* ohne Bild */ }
      this.figurSetzen(+el.dataset.n, true);
    });
  }
  figEl(n) { return this.figurenEl.querySelector(`.rb-fig[data-n="${n}"]`); }
  figurSetzen(n, sofort = false) {
    const f = this.fig[n], el = this.figEl(n); if (!el) return;
    const [x, y] = this.pos(f.c, f.r);
    if (sofort) el.style.transition = 'none';
    el.style.left = x + '%'; el.style.top = y + '%';
    if (sofort) { el.offsetWidth; el.style.transition = ''; }
    el.querySelector('.rb-fig-leben i').style.width = Math.max(0, f.leben / f.max * 100) + '%';
    el.classList.toggle('nieder', f.nieder);
    el.style.setProperty('--schritt', (0.34 * this.f).toFixed(2) + 's');
  }
  frontZeichnen() {
    const g = this.$('.rb-front'); if (!this.front) { g.innerHTML = ''; return; }
    const [c0, c1, r0, r1] = this.sz.sicht; let s = '';
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const [x, y] = mitte(c, r), L = this.front[Math.min(2, Math.floor(c / 3))];
      s += `<polygon points="${hexPunkte(x, y, S - 0.8)}" class="${r >= L ? 'gebiet-a' : 'gebiet-b'}"/>`;
    }
    // Die Linie je Abschnitt zwischen Reihe L−1 und L
    for (let a = 0; a < 3; a++) {
      const L = this.front[a], yL = (mitte(0, L)[1] + mitte(0, L - 1)[1]) / 2;
      const xa = a === 0 ? this.vb.x : mitte(a * 3, 0)[0] - HB / 2, xb = a === 2 ? this.vb.x + this.vb.b : mitte(a * 3 + 3, 0)[0] - HB / 2;
      s += `<path d="M${xa.toFixed(1)} ${yL.toFixed(1)} H${xb.toFixed(1)}" class="rb-frontlinie"/>`;
    }
    for (let a = 1; a < 3; a++) { const x = mitte(a * 3, 0)[0] - HB / 2; s += `<path d="M${x.toFixed(1)} ${this.vb.y} V${this.vb.y + this.vb.h}" class="rb-teiler"/>`; }
    g.innerHTML = s;
  }
  fahnenZeichnen() { this.svg.querySelectorAll('.rb-fahne').forEach(el => { el.classList.remove('team-a', 'team-b'); const t = this.fahnen[el.dataset.k]; if (t) el.classList.add('team-' + t); }); }

  // ---------- Abspielen ----------
  async start() { this.springe(0, true); }
  // Zu Schritt i springen: alles davor sofort, dann i abspielen
  async springe(i, auto = this.auto, einzeln = false) {
    const lauf = ++this.lauf;
    this.auto = einzeln ? false : auto; this.fertig = false;
    this.anfang();
    for (const e of this.p.vorlauf) await this.ereignis(e, true, lauf);
    for (let j = 0; j < i; j++) for (const e of this.p.schritte[j]) await this.ereignis(e, true, lauf);
    this.markier.innerHTML = '';
    if (lauf !== this.lauf) return;
    this.abspielen(i, lauf);
  }
  async abspielen(i, lauf) {
    for (; i < this.sz.schritte.length; i++) {
      this.schritt = i; this.laeuftSchritt = true; this.schrittFertig = false; this.knoepfe();
      const s = this.sz.schritte[i];
      this.$('.rb-satz').textContent = s.text; this.rechnung('');
      this.zeigen(s.zeigen);
      await warte(900 * this.f); if (lauf !== this.lauf) return;
      for (const e of this.p.schritte[i]) { await this.ereignis(e, !!s.schnell && !['rundenende', 'front', 'gebiet', 'punkte', 'runde'].includes(e.art), lauf); if (lauf !== this.lauf) return; }
      this.laeuftSchritt = false; this.schrittFertig = true;
      if (!this.auto) { this.knoepfe(); return; }
      await warte(3200 * this.f); if (lauf !== this.lauf) return;
      this.markier.innerHTML = '';
    }
    this.fertig = true; this.auto = false; this.knoepfe();
  }
  // Hilfslinien eines Schritts: erreichbare Felder oder Sichtlinie
  zeigen(z) {
    this.markier.innerHTML = '';
    if (!z) return;
    if (z.wege != null) {
      const { g } = this.sichtStand(), fg = g.figuren[this.F[z.wege].n];
      const wege = g.wege(fg, g.bewegung(fg));
      let s = '';
      for (const [k, w] of wege) { const [c, r] = k.split(',').map(Number); if (w.weg.length < 2) continue; const [x, y] = mitte(c, r); s += `<polygon points="${hexPunkte(x, y, S - 3)}" class="rb-erreichbar"/><text x="${x}" y="${y + S * 0.62}" class="rb-kosten">${w.kosten}</text>`; }
      this.markier.innerHTML = s;
    }
    if (z.linie) {
      const [a, b] = z.linie.map(i => this.F[i].n), A = this.fig[a], B = this.fig[b];
      const { g } = this.sichtStand(), frei = g.sicht(A.c, A.r, B.c, B.r);
      const [x1, y1] = mitte(A.c, A.r), [x2, y2] = mitte(B.c, B.r);
      this.markier.innerHTML = `<path d="M${x1} ${y1} L${x2} ${y2}" class="rb-sichtlinie ${frei ? 'frei' : 'zu'}"/>`;
      if (!frei) this.schweben(b, 'Keine Sicht', 'schlecht');
    }
  }
  // Gefecht im Stand der Anzeige (für Wege und Sicht)
  sichtStand() {
    const { g, F } = szeneBauen(this.sz, this.seed);
    g.figuren.forEach((f, n) => { f.c = this.fig[n].c; f.r = this.fig[n].r; f.nieder = this.fig[n].nieder; });
    g.phase = 'kampf';
    return { g, F };
  }
  schweben(n, text, art = '') {
    const f = this.fig[n], [x, y] = this.pos(f.c, f.r), el = document.createElement('div');
    el.className = 'rb-schwebe ' + art; el.textContent = text; el.style.left = x + '%'; el.style.top = y + '%';
    el.style.animationDuration = (2.2 * this.f).toFixed(2) + 's';
    this.effekte.appendChild(el); setTimeout(() => el.remove(), 2300 * this.f);
  }
  banner(text, dauer) {
    const b = this.$('.rb-banner'); b.textContent = text; b.hidden = false; b.classList.remove('an'); b.offsetWidth; b.classList.add('an');
    clearTimeout(this.bannerZeit); this.bannerZeit = setTimeout(() => { b.hidden = true; }, dauer);
  }
  rechnung(html) { this.$('.rb-rechnung').innerHTML = html; }
  name(n) { const f = this.fig[n]; return `<b class="rb-name team-${f.team}">${esc(kurz(f.name))}</b>`; }

  async ereignis(e, schnell, lauf) {
    const f = this.f, w = ms => schnell ? Promise.resolve() : warte(ms * f);
    switch (e.art) {
      case 'runde': {
        this.figurenEl.querySelectorAll('.rb-fig').forEach(x => x.classList.remove('war'));
        if (schnell) break;
        const haupt = t => this.fig.some(x => x.team === t && !x.nieder && CHARAKTERE[x.id].klasse === 'anfuehrer');
        this.banner(`Runde ${e.runde}`, 1800 * f);
        this.rechnung(`<div class="rb-zeile"><span>Initiative</span><b class="team-a">Du ${e.wurf.a}</b><b class="team-b">Gegner ${e.wurf.b}</b></div>
          <p class="rb-klein">2W6${haupt('a') ? ', deine Seite +1 für den Anführer' : ''}${haupt('b') ? ', der Gegner +1 für den Anführer' : ''}. ${e.beginnt === 'a' ? 'Du fängst an.' : 'Der Gegner fängt an.'}</p>`);
        this.amZug(e.beginnt);
        await w(2200); break;
      }
      case 'zug': this.amZug(e.team); break;
      case 'aktiv': {
        this.figurenEl.querySelectorAll('.rb-fig.aktiv').forEach(x => x.classList.remove('aktiv'));
        this.figEl(e.n)?.classList.add('aktiv'); this.figEl(e.n)?.classList.remove('deckung');
        this.amZug(this.fig[e.n].team);
        await w(500); break;
      }
      case 'fertig': { const el = this.figEl(e.n); el?.classList.remove('aktiv'); el?.classList.add('war'); await w(250); break; }
      case 'laufen': {
        const fg = this.fig[e.n];
        if (!schnell) {
          const pfad = e.weg.map(([c, r]) => mitte(c, r).join(' ')).join(' L');
          this.markier.insertAdjacentHTML('beforeend', `<path d="M${pfad}" class="rb-pfad team-${fg.team}"/>`);
        }
        for (const [c, r] of e.weg.slice(1)) { fg.c = c; fg.r = r; this.figurSetzen(e.n, schnell); await w(340); if (lauf !== this.lauf) return; }
        if (!schnell && e.weg.length > 1) this.rechnung(`<p>${this.name(e.n)} ${e.weg.length - 1 === 1 ? 'geht ein Feld' : `geht ${e.weg.length - 1} Felder`}.</p>`);
        await w(200); break;
      }
      case 'text': {
        if (e.text === 'in Deckung') this.figEl(e.n)?.classList.add('deckung');
        if (!schnell) { this.schweben(e.n, e.text[0].toUpperCase() + e.text.slice(1)); if (e.text === 'Hieb beim Loslösen') this.hieb = true; await w(1100); }
        break;
      }
      case 'angriff': if (!schnell) await this.angriff(e, lauf); break;
      case 'schaden': {
        const fg = this.fig[e.n]; const vorher = fg.leben; fg.leben -= e.wert;
        if (fg.leben <= 0) fg.nieder = true;
        this.figurSetzen(e.n);
        if (schnell) break;
        this.schweben(e.n, '−' + e.wert, 'schaden');
        const roh = e.wert + (e.ruest || 0);
        const quelle = { draht: 'Stacheldraht', gas: 'Gas', brand: 'Feuer', blutung: 'Blutung', seuche: 'Fäulnis' }[e.quelle];
        const satz = quelle ? `${quelle}: ${e.wert} Schaden, Rüstung hilft nicht.` : `Schaden ${roh}${e.krit ? ' (mit +2 für den kritischen Treffer)' : ''} minus Rüstung ${e.ruest || 0} = <b>${e.wert}</b>.`;
        this.rechnung(this.$('.rb-rechnung').innerHTML + `<p class="rb-schaden">${satz} ${this.name(e.n)} hat noch ${Math.max(0, fg.leben)} von ${fg.max} Leben${fg.leben <= 0 ? ' und geht nieder' : ''}.</p>`);
        this.figEl(e.n)?.classList.add('getroffen'); setTimeout(() => this.figEl(e.n)?.classList.remove('getroffen'), 600);
        void vorher; await w(1800); break;
      }
      case 'heilung': { const fg = this.fig[e.n]; fg.leben += e.wert; this.figurSetzen(e.n); if (!schnell) { this.schweben(e.n, '+' + e.wert, 'heil'); await w(900); } break; }
      case 'rundenende': if (!schnell) { this.banner('Rundenende', 1600 * f); await w(1500); } break;
      case 'front': {
        this.front[e.abschnitt] = e.reihe; this.frontZeichnen();
        if (!schnell) { const wo = ['Links', 'In der Mitte', 'Rechts'][e.abschnitt]; this.rechnung(this.$('.rb-rechnung').innerHTML + `<p>${wo} schiebt ${e.team === 'a' ? '<b class="team-a">deine Seite</b>' : '<b class="team-b">der Gegner</b>'} die Front vor.</p>`); await w(1500); }
        break;
      }
      case 'gebiet': if (!schnell) { this.rechnung(this.$('.rb-rechnung').innerHTML + `<div class="rb-zeile"><span>Gebiet</span><b class="team-a">Du ${e.a} Reihen</b><b class="team-b">Gegner ${e.b}</b></div>`); await w(1600); } break;
      case 'stellung': {
        this.fahnen[`${e.c},${e.r}`] = e.team; this.fahnenZeichnen();
        if (!schnell) { this.rechnung(`<p>Feldzeichen ${e.team === 'a' ? 'gehört jetzt <b class="team-a">dir</b>' : 'gehört jetzt <b class="team-b">dem Gegner</b>'}.</p>`); await w(1300); }
        break;
      }
      case 'punkte': if (!schnell) { this.rechnung(this.$('.rb-rechnung').innerHTML + `<div class="rb-zeile"><span>Punkte</span><b class="team-a">Du ${e.a}</b><b class="team-b">Gegner ${e.b}</b></div>`); await w(1800); } break;
      case 'ende': if (!schnell) { this.banner(e.sieger === 'a' ? 'Sieg' : e.sieger === 'b' ? 'Niederlage' : 'Unentschieden', 2400 * f); await w(2000); } break;
      default: break;
    }
  }
  amZug(t) { const el = this.$('.rb-amzug'); el.hidden = false; el.className = 'rb-amzug team-' + t; el.textContent = t === 'a' ? 'Du bist dran' : 'Der Gegner ist dran'; }
  async angriff(e, lauf) {
    const A = this.fig[e.n], B = this.fig[e.an], f = this.f;
    const [x1, y1] = mitte(A.c, A.r), [x2, y2] = mitte(B.c, B.r);
    this.markier.insertAdjacentHTML('beforeend', `<path d="M${x1} ${y1} L${x2} ${y2}" class="rb-angriff ${e.nah ? 'nah' : 'fern'} team-${A.team}"/>`);
    const n = e.w.length, sortiert = [...e.w].sort((a, b) => a - b);
    const behalten = e.behalten.map(i => e.w[i]), hoch = n === 2 || Math.min(...behalten) >= sortiert[n - 2];
    const hieb = this.hieb; this.hieb = false;
    const wert = e.nah ? 'Nahkampf' : 'Fernkampf';
    const gruende = [...e.gruende, ...(hieb ? ['Hieb beim Loslösen −1'] : [])];
    const chips = gruende.map(g => `<span class="rb-chip ${/−/.test(g) ? 'minus' : 'plus'}">${esc(g)}</span>`).join('');
    const kopf = `<p>${this.name(e.n)} ${e.nah ? 'greift' : 'schießt auf'} ${this.name(e.an)}${e.nah ? ' an' : ''}.</p>
      <div class="rb-zeile"><span>Würfel</span><b>${n}</b>${n > 2 ? `<em>die zwei ${hoch ? 'höchsten' : 'niedrigsten'} zählen</em>` : ''}${chips}</div>`;
    this.rechnung(kopf + `<div class="rb-zeile"><span>Chance</span><b>${Math.round(e.chance * 100)} %</b></div>`);
    await warte(1300 * f); if (lauf !== this.lauf) return;
    await wuerfeln(this.$('.rb-wurf'), e.w, e.behalten, this.k.design(), 1.15 * f, e.krit, e.patzer);
    if (lauf !== this.lauf) return;
    const [a, b] = behalten, summe = a + b;
    let urteil = e.patzer ? 'Zwei Einsen: Patzer, das geht immer daneben.' : e.krit ? 'Zwei Sechsen: kritischer Treffer, 2 Schaden mehr.' : e.erfolg ? 'Treffer.' : 'Daneben.';
    let ohne = '';
    if (!hoch && n === 3 && gruende.length === 1) { const best = sortiert[2] + sortiert[1]; ohne = `<p class="rb-klein">Ohne den Strafwürfel hätten ${sortiert[2]} und ${sortiert[1]} gezählt: ${best} + ${e.bonus} = ${best + e.bonus}${best + e.bonus >= ZIEL ? ', ein Treffer' : ''}.</p>`; }
    this.rechnung(kopf + `<div class="rb-zeile"><span>Es zählen</span><b>${a} + ${b} = ${summe}</b></div>
      <div class="rb-zeile"><span>+ ${wert}</span><b>${e.bonus}</b><b class="rb-gesamt ${e.erfolg ? 'gut' : 'schlecht'}">= ${summe + e.bonus}</b><em>nötig ${ZIEL}</em></div>
      <p class="rb-urteil ${e.erfolg ? 'gut' : 'schlecht'}">${urteil}</p>${ohne}`);
    if (!e.erfolg) this.schweben(e.an, e.patzer ? 'Patzer' : 'Daneben', 'leise');
    await warte(1700 * f);
  }
}

// ---------- Würfelprobe zum Ausprobieren ----------
function verteilung(wuerfel, bonus) {
  const n = 2 + Math.abs(wuerfel), zahl = new Array(13).fill(0), w = new Array(n).fill(1);
  for (let i = 0; i < 6 ** n; i++) {
    let x = i; for (let j = 0; j < n; j++) { w[j] = (x % 6) + 1; x = Math.floor(x / 6); }
    const s = [...w].sort((p, q) => p - q), [a, b] = wuerfel >= 0 ? [s[n - 1], s[n - 2]] : [s[0], s[1]];
    zahl[a + b]++;
  }
  const max = Math.max(...zahl);
  return zahl.slice(2).map((z, i) => ({ summe: i + 2, anteil: z / 6 ** n, hoehe: z / max, gut: i + 2 !== 2 && i + 2 + bonus >= ZIEL }));
}
function probeWidget(el, kontext) {
  let wert = 2, wuerfel = 0;
  el.innerHTML = `<div class="rb-probe">
      <div class="rb-regler"><span>Wert der Figur</span><div class="rb-stufen"><button class="knopf leise" data-w="-1" aria-label="weniger">−</button><b class="rb-wert"></b><button class="knopf leise" data-w="1" aria-label="mehr">+</button></div></div>
      <div class="rb-regler"><span>Bonus- und Strafwürfel</span><div class="segment rb-zusatz">${[-2, -1, 0, 1, 2].map(z => `<button data-z="${z}">${z > 0 ? '+' + z : z < 0 ? '−' + -z : '0'}</button>`).join('')}</div></div>
      <div class="rb-chance"><b></b><span></span></div>
      <div class="rb-balken" aria-hidden="true"></div>
      <p class="rb-klein rb-balken-text">Wie oft welche Summe der zwei zählenden Würfel fällt. Hell: geschafft.</p>
      <div class="rb-wurf"></div>
      <div class="rb-probe-zeile"><button class="knopf haupt rb-werfen">${icon('wuerfel')}<span>Würfeln</span></button><p class="rb-ergebnis"></p></div>
    </div>`;
  const malen = () => {
    el.querySelector('.rb-wert').textContent = (wert > 0 ? '+' : '') + wert;
    el.querySelectorAll('.rb-zusatz button').forEach(b => b.classList.toggle('an', +b.dataset.z === wuerfel));
    const c = chance(wuerfel, wert), n = 2 + Math.abs(wuerfel);
    el.querySelector('.rb-chance b').textContent = Math.round(c * 100) + ' %';
    el.querySelector('.rb-chance span').textContent = `${n} Würfel${n > 2 ? `, die zwei ${wuerfel > 0 ? 'höchsten' : 'niedrigsten'} zählen` : ''}, dazu ${wert > 0 ? '+' + wert : wert}, nötig ${ZIEL}`;
    el.querySelector('.rb-balken').innerHTML = verteilung(wuerfel, wert).map(v => `<div class="rb-saeule ${v.gut ? 'gut' : ''} ${v.summe === 2 ? 'patzer' : ''} ${v.summe === 12 ? 'krit' : ''}" title="Summe ${v.summe}: ${Math.round(v.anteil * 1000) / 10} %"><i style="height:${Math.max(2, v.hoehe * 100).toFixed(1)}%"></i><span>${v.summe}</span></div>`).join('');
  };
  el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { wert = Math.max(-1, Math.min(5, wert + +b.dataset.w)); malen(); });
  el.querySelectorAll('.rb-zusatz button').forEach(b => b.onclick = () => { wuerfel = +b.dataset.z; malen(); });
  el.querySelector('.rb-werfen').onclick = async () => {
    const n = 2 + Math.abs(wuerfel), w = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
    const idx = w.map((_, i) => i).sort((a, b) => w[a] - w[b]), beh = wuerfel >= 0 ? [idx[n - 1], idx[n - 2]] : [idx[0], idx[1]];
    const a = w[beh[0]], b = w[beh[1]], patzer = a === 1 && b === 1, krit = a === 6 && b === 6, ok = !patzer && a + b + wert >= ZIEL;
    const erg = el.querySelector('.rb-ergebnis'); erg.innerHTML = ''; erg.className = 'rb-ergebnis';
    await wuerfeln(el.querySelector('.rb-wurf'), w, beh, kontext.design(), 1, krit, patzer);
    erg.className = 'rb-ergebnis ' + (ok ? 'gut' : 'schlecht');
    erg.innerHTML = `${a} + ${b} ${wert >= 0 ? '+' : '−'} ${Math.abs(wert)} = <b>${a + b + wert}</b>: ${patzer ? 'Patzer' : krit ? 'kritisch geschafft' : ok ? 'geschafft' : 'nicht geschafft'}`;
  };
  malen();
}

// ---------- Wurf nach dem Kampf ----------
const FOLGEN = [
  { von: 2, bis: 3, name: 'Tot', text: 'Die Figur ist gefallen. Ihre Ausrüstung kommt in die Truhe.', art: 'tot' },
  { von: 4, bis: 5, name: 'Verwundet mit Narbe', text: 'Ein Wert sinkt für immer um 1 (Leben um 2), und die Figur setzt aus, bis sie geheilt ist.', art: 'narbe' },
  { von: 6, bis: 8, name: 'Verwundet', text: 'Setzt das nächste Gefecht aus oder wird für 20 Taler geheilt.', art: 'wund' },
  { von: 9, bis: 12, name: 'Wieder auf den Beinen', text: 'Nichts passiert.', art: 'heil' },
];
function verwundungWidget(el, kontext) {
  el.innerHTML = `<div class="rb-verwundung">
      <p class="rb-klein">Wer im Gefecht niedergestreckt wurde, würfelt danach 2W6. ${esc(OBER.kalifat?.name || 'Das Kalifat')} rechnet 2 dazu.</p>
      <ul class="rb-folgen">${FOLGEN.map(x => `<li class="rb-folge ${x.art}" data-von="${x.von}" data-bis="${x.bis}"><b>${x.von}–${x.bis}</b><span><b>${x.name}</b>${x.text}</span></li>`).join('')}</ul>
      <div class="rb-wurf"></div>
      <div class="rb-probe-zeile"><button class="knopf haupt rb-werfen">${icon('wuerfel')}<span>Ausprobieren</span></button><p class="rb-ergebnis"></p></div>
    </div>`;
  el.querySelector('.rb-werfen').onclick = async () => {
    const w = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)], s = w[0] + w[1];
    el.querySelectorAll('.rb-folge').forEach(li => li.classList.remove('an'));
    el.querySelector('.rb-ergebnis').textContent = '';
    await wuerfeln(el.querySelector('.rb-wurf'), w, [0, 1], kontext.design(), 1, s === 12, s === 2);
    const x = FOLGEN.find(x => s >= x.von && s <= x.bis);
    el.querySelector(`.rb-folge[data-von="${x.von}"]`).classList.add('an');
    el.querySelector('.rb-ergebnis').innerHTML = `${w[0]} + ${w[1]} = <b>${s}</b>: ${x.name}`;
  };
}

// ---------- Inhalt der Reiter ----------
const T = (titel, ...absaetze) => `<section class="rb-abschnitt"><h3>${titel}</h3>${absaetze.join('')}</section>`;
const P = t => `<p>${t}</p>`;
const L = (...punkte) => `<ul>${punkte.map(x => `<li>${x}</li>`).join('')}</ul>`;
const GELAENDE_TABELLE = () => `<ul class="rb-gelaende">${['frei', 'graben', 'krater', 'deckung', 'draht', 'wand', 'hoehe', 'grube', 'bruecke'].map(t => {
  const [x, y] = [HB / 2 + 2, S + 2];
  return `<li><svg viewBox="0 0 ${(HB + 4).toFixed(1)} ${2 * S + 4}" class="rb-mini" aria-hidden="true"><polygon points="${hexPunkte(x, y, S - 0.8)}" class="rb-hex t-${t}"/>${deko(t, x, y)}</svg>
    <span><b>${GELAENDE[t].name}</b>${esc(GELAENDE[t].text || 'Kostet 1 Bewegung, keine Deckung.')}</span></li>`;
}).join('')}</ul>`;

export const REITER = [
  { id: 'ueberblick', titel: 'Überblick', unter: 'Worum es geht', icon: 'irrlicht',
    lead: 'Du führst eine Bande durch drei Akte des Niemandslands. Jeder Akt ist eine Karte mit Wegen, an jedem Ort wartet etwas: ein Gefecht, ein Händler, ein Lazarett oder ein Ereignis im Nebel.',
    html: () => `<div class="rb-kacheln">
        <div class="rb-kachel">${icon('gefecht')}<b>Gefechte</b><span>Abwechselnd ziehen, 2W6 würfeln, Front schieben oder Feldzeichen halten.</span></div>
        <div class="rb-kachel">${icon('lager')}<b>Lager</b><span>Zwischen den Kämpfen: anwerben, ausrüsten, heilen und Aufstiege wählen.</span></div>
        <div class="rb-kachel">${icon('karte')}<b>Feldzug</b><span>Drei Akte, je sechs Schritte, am Ende ein Endgegner.</span></div>
        <div class="rb-kachel">${icon('stufe')}<b>Ruf</b><span>Jeder Feldzug bringt Ruf, Ruf bringt Ränge und Blutsteine.</span></div>
      </div>` + T('So liest du das Regelbuch', P('Links wählst du ein Thema. Bei den meisten läuft rechts ein kleiner Beispielkampf ab, Schritt für Schritt und mit echten Würfeln. Du kannst ihn anhalten, zurückspringen oder schneller laufen lassen.'), P('Hell umrandete Figuren gehören zu dir, rot umrandete zum Gegner.')) },
  { id: 'runde', titel: 'Runde und Zug', unter: 'Initiative, Laufen, Rennen', icon: 'bew', szenen: ['zug'],
    lead: 'Ein Gefecht dauert 6 Runden (bei der Bergung 8). In jeder Runde kommt jede Figur genau einmal dran.',
    html: () => T('Initiative', P('Zu Beginn jeder Runde würfeln beide Seiten 2W6. Wer einen Anführer auf dem Feld hat, rechnet 1 dazu. Die höhere Seite fängt an, bei Gleichstand wird neu gewürfelt.'))
      + T('Abwechselnd', P('Wer dran ist, wählt eine eigene Figur, die in dieser Runde noch nicht dran war. Danach ist die andere Seite dran. Hat eine Seite keine Figuren mehr übrig, macht die andere ihre restlichen Züge nacheinander.'))
      + T('Ein Zug', L('<b>Laufen</b> so weit, wie die Bewegung reicht, und danach <b>eine Aktion</b>: Nahkampf, Schießen, eine Fähigkeit (kostet Kraft), Hilfsmittel oder in Deckung gehen.', '<b>Rennen</b>: doppelt so weit wie Laufen, aber dann ist der Zug vorbei. Wer aus dem Nahkampf wegrennt, kassiert keinen Hieb.', 'Man muss nicht alles nutzen: Ein Zug kann auch nur aus Laufen oder nur aus einer Aktion bestehen.')) },
  { id: 'wuerfel', titel: 'Würfelproben', unter: '2W6, nötig 7', icon: 'wuerfel', widget: probeWidget,
    lead: 'Jede Probe ist gleich: zwei Würfel plus der passende Wert der Figur. Ab 7 ist sie geschafft.',
    html: () => T('Die Probe', P('Für einen Angriff zählt der Wert für Nahkampf oder Fernkampf, für eine Willensprobe der Wille. Würfel plus Wert, nötig sind <b>7</b>.'))
      + T('Bonus- und Strafwürfel', L('<b>Bonuswürfel</b>: einen Würfel mehr werfen, die zwei höchsten zählen. Etwa beim Sturmangriff, von einer Anhöhe herab oder mit manchen Waffen.', '<b>Strafwürfel</b>: einen Würfel mehr werfen, die zwei niedrigsten zählen. Etwa gegen ein Ziel in Deckung oder beim Hieb, wenn sich jemand losreißt.', 'Bonus- und Strafwürfel heben sich gegenseitig auf. Mehr als drei in eine Richtung gibt es nicht.'))
      + T('Sechsen und Einsen', L('Zählen <b>zwei Sechsen</b>, ist es ein kritischer Treffer: 2 Schaden mehr.', 'Zählen <b>zwei Einsen</b>, ist es ein Patzer. Der geht immer daneben, egal wie hoch der Wert ist.'))
      + T('Vor dem Angriff', P('Im Gefecht siehst du vor jedem Angriff die Chance in Prozent und alle Gründe für Bonus- und Strafwürfel. Probier es rechts aus.')) },
  { id: 'nahkampf', titel: 'Nahkampf', unter: 'Sturm, Loslösen, Wegrennen', icon: 'nah', szenen: ['sturm', 'loesen'],
    lead: 'Nahkampf geht gegen eine Figur direkt nebenan. Gewürfelt wird mit dem Wert für Nahkampf, der Schaden kommt von der Waffe.',
    html: () => T('Sturmangriff', P('Wer in seinem Zug mindestens <b>zwei Felder</b> läuft und dann zuschlägt, bekommt einen Bonuswürfel.'))
      + T('Loslösen', P('Wer neben einem Gegner steht und <b>wegläuft</b>, kassiert einen Hieb: Der Gegner schlägt sofort zu, mit einem Strafwürfel. Wer <b>wegrennt</b>, kommt ohne Hieb davon, hat dann aber keinen Zug mehr übrig.'))
      + T('Waffen', L('Ohne Nahkampfwaffe kämpft eine Figur mit den Fäusten: 2 Schaden.', 'Schusswaffen mit Bajonett stechen im Nahkampf mit dem Bajonett zu.', 'Zweihändige Schusswaffen können nicht schießen, solange ein Gegner direkt daneben steht.')) },
  { id: 'fernkampf', titel: 'Fernkampf', unter: 'Deckung, Sicht, Anhöhe', icon: 'fern', szenen: ['deckung', 'sicht'],
    lead: 'Schießen geht auf jedes Ziel in Reichweite der Waffe, solange die Sicht frei ist.',
    html: () => T('Deckung', L('Ein Ziel in einem <b>Graben</b>, einem <b>Krater</b> oder auf <b>Sandsäcken</b> ist in Deckung. Ebenso, wenn direkt vor ihm auf der Schusslinie ein Graben, ein Krater oder Sandsäcke liegen.', 'Wer <b>in Deckung geht</b> (Taste D), ist es bis zu seinem nächsten Zug überall.', 'Deckung gibt dem Schützen einen Strafwürfel.'))
      + T('Sicht', L('Mauern und Rauch versperren die Sicht. Über eine Grube hinweg kann man schießen.', 'Eine Anhöhe versperrt die Sicht zwischen zwei Feldern, die beide darunter liegen.'))
      + T('Anhöhe', P('Von oben schießt man mit einem Bonuswürfel, von unten hinauf mit einem Strafwürfel. Hinauf kostet 1 Bewegung extra.')) },
  { id: 'schaden', titel: 'Schaden und Zustände', unter: 'Rüstung, Niedergehen, Gas', icon: 'leben',
    lead: 'Ein Treffer macht den Schaden der Waffe, die Rüstung des Ziels zieht davon ab.',
    html: () => T('Schaden', L('Schaden der Waffe minus Rüstung, aber immer <b>mindestens 1</b>.', 'Manche Waffen ignorieren 1 Rüstung, etwa Streitkolben, Spitzhacke und Nietbüchse.', 'Ein kritischer Treffer macht 2 Schaden mehr.'))
      + T('Niedergehen', P('Fällt eine Figur auf 0 Leben, ist sie niedergestreckt und für dieses Gefecht raus. Was danach passiert, entscheidet der Wurf nach dem Kampf.'))
      + T('Zustände', L('<b>Brand</b>: 2 Schaden zu Beginn der nächsten Züge, Rüstung hilft nicht.', '<b>Blutung</b>: 1 Schaden pro Zug für eine Weile.', '<b>Fäulnis</b>: 1 Schaden beim nächsten Zug.', '<b>Schwefel</b> (Gas): 2 Schaden für jeden, der darin steht oder durchläuft. <b>Ätzdunst</b> lässt bluten, <b>Blenddunst</b> kostet 2 Bewegung und gibt einen Strafwürfel.', '<b>Rauch</b> versperrt die Sicht.')) },
  { id: 'klassen', titel: 'Klassen und Kraft', unter: 'Was jede Figur kann', icon: 'faehigkeit',
    lead: 'Jede Figur gehört zu einer von acht Klassen. Die Klasse sagt, was sie kann, die Seite sagt, woher ihre Kraft kommt.',
    html: () => T('Kraft', L('Jede Figur hat Kraft für das ganze Gefecht, im nächsten Gefecht ist sie wieder voll.', 'Fähigkeiten kosten 1 bis 3 Kraft und verbrauchen die Aktion. Grundtechniken kosten nichts.', 'Jede Figur hat ihre <b>eigene Fähigkeit</b> und eine weitere ihrer Klasse, auf Stufe 3 und 5 kommt je eine dazu.', 'Zu schwere Rüstung für die Klasse kostet 1 Kraft.'))
      + T('Woher die Kraft kommt', `<ul class="rb-unter">${OBER_REIHE.map(o => `<li><b>${icon(QUELLE[o].icon)} ${esc(OBER[o].name)}: ${esc(QUELLE[o].kraft)}</b><span>${esc(QUELLE[o].name)}. ${esc(QUELLE[o].regel)}</span></li>`).join('')}</ul>`)
      + T('Die acht Klassen', `<ul class="rb-unter">${KLASSEN_REIHE.map(k => KLASSEN[k]).map(kd => `<li><b>${icon(kd.icon)} ${esc(kd.name)}</b><span>${esc(kd.aufgabe)} <i>${esc(kd.kern.name)}:</i> ${esc(kd.kern.text)}</span></li>`).join('')}<li><b>${icon(RELIQUIE.icon)} ${esc(RELIQUIE.name)}</b><span>So heißt der Hexer bei Kirche und Kalifat. ${esc(RELIQUIE.aufgabe)} <i>${esc(RELIQUIE.kern.name)}:</i> ${esc(RELIQUIE.kern.text)}</span></li></ul>`)
      + T('Kontrolle', P('Einschüchtern, Herausfordern, Fluch und Bann erlauben dem Ziel eine Willensprobe mit −1, ab Stufe 5 mit −2. Wer unter einem Schutzwort steht, ist dagegen gefeit.'))
      + T('In der Bande', P('Höchstens zwei Figuren derselben Klasse und nur ein Anführer.')) },
  { id: 'gelaende', titel: 'Gelände', unter: 'Was jedes Feld bewirkt', icon: 'deckung', szenen: ['gelaende'],
    lead: 'Jedes Schlachtfeld hat seine Form: Gräben, Anhöhen, Mauern, Gruben. Ein Klick auf ein Feld im Gefecht erklärt es.',
    html: () => GELAENDE_TABELLE() },
  { id: 'siegen', titel: 'Siegen', unter: 'Front, Feldzeichen, Bergung', icon: 'feldzeichen', szenen: ['front', 'feldzeichen'],
    lead: 'Wer alle Gegner niederstreckt, gewinnt immer sofort. Sonst entscheidet die Art des Gefechts.',
    html: () => T('Frontlinie', P('In normalen Gefechten hat das Feld drei Abschnitte mit je einer Front. Am Rundenende schiebt in jedem Abschnitt die Seite mit mehr Leuten an der Front sie eine Reihe vor. Wer in die gegnerische Aufstellung durchbricht, gewinnt sofort, sonst nach 6 Runden, wer mehr Gebiet hält.'))
      + T('Feldzeichen', P('Drei Feldzeichen stehen im Schlamm. Wer mehr Leute darauf oder direkt daneben hat, nimmt es, und es bleibt seins, bis der Gegner es zurückholt. Jedes gehaltene Feldzeichen bringt am Rundenende einen Punkt.'))
      + T('Bergung', P('Nachschubkisten liegen im Schlamm. Wer über eine läuft, hebt sie auf. Wer niedergeht, lässt seine Kisten fallen. Nach 8 Runden gewinnt, wer mehr trägt, und jede geborgene Kiste bringt Taler.')) },
  { id: 'danach', titel: 'Nach dem Kampf', unter: 'Verwundung, Erfahrung', icon: 'lazarett', widget: verwundungWidget,
    lead: 'Nach jedem Gefecht wird abgerechnet: Beute, Erfahrung und was aus den Niedergestreckten wird.',
    html: () => T('Erfahrung', L('Jede Figur, die bis zum Ende steht, bekommt 1 Erfahrung, dazu 1 für jeden Gegner, den sie niedergestreckt hat, 1 für einen Sieg und 1, wenn sie Kisten trägt.', 'Ab 2, 5, 9, 14 und 20 Erfahrung steigt sie eine Stufe auf. Jede Stufe bringt einen Aufstieg zur Wahl: +1 Nahkampf, +1 Fernkampf, +3 Leben, +1 Wille, +1 Bewegung oder +1 Rüstung. Dazu 1 Leben mehr, auf Stufe 3 und 5 mehr Kraft und eine weitere Fähigkeit.'))
      + T('Verwundete', P('Verwundete kämpfen erst wieder, wenn sie für 20 Taler geheilt sind oder ein Gefecht ausgesetzt haben. Im Feldlazarett heilt alles, und eine Narbe verschwindet.')) },
  { id: 'lager', titel: 'Lager und Feldzug', unter: 'Taler, Anwerben, Ruf', icon: 'lager',
    lead: 'Zwischen den Gefechten liegt dein Lager. Am Feuer sitzt deine Bande, am Wagen wartet der Händler.',
    html: () => T('Im Lager', L('<b>Anwerben</b>: bis zu 6 Leute in der Bande, mindestens 3 und höchstens 6 ziehen ins Gefecht.', '<b>Ausrüsten</b>: Waffen, Rüstung, Kopfschutz, Zweitwaffe und Hilfsmittel kaufst du mit Talern beim Händler.', '<b>Heilen</b> kostet 20 Taler je Verwundetem.', '<b>Aufstiege</b> wählst du, sobald jemand eine Stufe erreicht.'))
      + T('Auf der Karte', L(`${icon('gefecht')} Gefecht, Feldzeichen und Bergung: die drei Arten von Kämpfen.`, `${icon('elite')} Elite: eine starke Bande mit Anführer und mehr Beute.`, `${icon('haendler')} Händler: seltene Ware für Blutsteine.`, `${icon('lazarett')} Feldlazarett: Verwundungen heilen.`, `${icon('ereignis')} Ereignis: etwas im Nebel, oft mit einer Wahl.`, `${icon('boss')} Endgegner am Ende jedes Akts.`))
      + T('Ruf und Blutsteine', P('Jedes Gefecht und jeder Feldzug bringt Ruf, auch ein verlorener. Ruf-Stufen bringen Ränge, Abzeichen und Blutsteine. Blutsteine gibt es außerdem für erfüllte Aufträge, für Elite und Endgegner und bei manchen Ereignissen.')) },
  { id: 'banden', titel: 'Banden', unter: 'Was jede Seite besonders macht', icon: 'hauptmann',
    lead: 'Jede Bande gehört zu einer der vier Seiten und hat dazu eine eigene Ausrichtung. Beides bringt eigene Regeln.',
    html: () => OBER_REIHE.map(o => T(esc(OBER[o].name), `<p class="rb-regel"><b>${esc(OBER[o].regel.name)}</b>${esc(OBER[o].regel.text)}</p>`,
      `<ul class="rb-unter">${UNTER_VON[o].map(u => `<li><b>${esc(UNTER[u].name)}</b><span><i>${esc(UNTER[u].regel.name)}:</i> ${esc(UNTER[u].regel.text)}</span></li>`).join('')}</ul>`)).join('') },
  { id: 'steuerung', titel: 'Steuerung', unter: 'Maus und Tasten', icon: 'regler',
    lead: 'Alles geht mit der Maus, vieles schneller mit Tasten.',
    html: () => T('Maus', L('Linke Maustaste ziehen verschiebt die Karte, rechte dreht und neigt sie, das Mausrad zoomt. Mit zwei Fingern drehst und zoomst du.', 'Ein Klick auf ein Feld erklärt Gelände, Gas oder Feldzeichen. Links stehen die Werte und Züge der gewählten Figur.'))
      + T('Tasten im Gefecht', `<dl class="rb-tasten">${[['B', 'Laufen'], ['R', 'Rennen'], ['N', 'Nahkampf'], ['S', 'Schießen'], ['F', 'Fähigkeit'], ['1 bis 9', 'Fähigkeit wählen'], ['H', 'Hilfsmittel'], ['D', 'In Deckung gehen'], ['Leertaste', 'Zug beenden'], ['Q / E', 'Karte drehen'], ['+ / −', 'Zoomen'], ['Pfeiltasten', 'Karte schieben'], ['0', 'Ganzes Feld'], ['Esc', 'Menü']].map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl>`)
      + T('Im Menü', `<dl class="rb-tasten">${[['N', 'Neuer Feldzug'], ['K', 'Weltkarte'], ['R', 'Regeln'], ['P', 'Profil']].map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl>`) },
];
const SZENEN_NAME = Object.fromEntries(Object.entries(SZENEN).map(([k, v]) => [k, v.titel]));

// ---------- Das Fenster ----------
let aktuell = null;
export function regelnZeigen(d, { design = () => 'irrlicht', start = null, merken = null } = {}) {
  let tempo = 'langsam';
  try { tempo = localStorage.getItem('wisp.regeltempo') || 'langsam'; } catch { /* egal */ }
  const kontext = { design, tempo: t => { if (t) { tempo = t; try { localStorage.setItem('wisp.regeltempo', t); } catch { /* egal */ } } return tempo; } };
  d.classList.add('regel-dialog');
  d.innerHTML = `<button class="schliessen" data-schliessen aria-label="Schließen">×</button>
    <div class="rb">
      <nav class="rb-reiter" role="tablist" aria-label="Themen">
        <h2>Regeln</h2>
        ${REITER.map(r => `<button class="rb-tab" role="tab" data-id="${r.id}" aria-controls="rb-seite">${icon(r.icon)}<b>${esc(r.titel)}</b><span>${esc(r.unter)}</span></button>`).join('')}
      </nav>
      <section class="rb-seite" id="rb-seite" role="tabpanel" tabindex="-1"></section>
    </div>`;
  const seite = d.querySelector('.rb-seite');
  const zeige = id => {
    aktuell?.stop(); aktuell = null;
    const r = REITER.find(x => x.id === id) || REITER[0];
    merken?.(r.id);
    d.querySelectorAll('.rb-tab').forEach(b => { const an = b.dataset.id === r.id; b.classList.toggle('an', an); b.setAttribute('aria-selected', an); b.tabIndex = an ? 0 : -1; });
    d.querySelector('.rb-tab.an')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const mitBuehne = r.szenen || r.widget;
    seite.innerHTML = `<header class="rb-kopf"><h2>${esc(r.titel)}</h2><p>${r.lead}</p></header>
      <div class="rb-inhalt ${r.szenen ? 'mit-szene' : r.widget ? 'mit-widget' : ''}"><div class="rb-texte">${r.html()}</div>${mitBuehne ? '<div class="rb-buehne"></div>' : ''}</div>`;
    seite.scrollTop = 0;
    const buehne = seite.querySelector('.rb-buehne');
    if (r.widget) r.widget(buehne, kontext);
    if (r.szenen) {
      buehne.innerHTML = `${r.szenen.length > 1 ? `<div class="segment rb-szenenwahl">${r.szenen.map(s => `<button data-s="${s}">${esc(SZENEN_NAME[s])}</button>`).join('')}</div>` : `<h3 class="rb-szenen-titel">${esc(SZENEN_NAME[r.szenen[0]])}</h3>`}
        <p class="rb-szenen-text"></p><div class="rb-szene"></div>`;
      const wahl = s => {
        aktuell?.stop();
        buehne.querySelectorAll('.rb-szenenwahl button').forEach(b => b.classList.toggle('an', b.dataset.s === s));
        buehne.querySelector('.rb-szenen-text').textContent = SZENEN[s].text;
        aktuell = new Szene(buehne.querySelector('.rb-szene'), s, kontext);
        aktuell.start();
      };
      buehne.querySelectorAll('.rb-szenenwahl button').forEach(b => b.onclick = () => wahl(b.dataset.s));
      wahl(r.szenen[0]);
    }
  };
  d.querySelectorAll('.rb-tab').forEach(b => {
    b.onclick = () => zeige(b.dataset.id);
    b.onkeydown = e => {
      if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const alle = [...d.querySelectorAll('.rb-tab')], i = alle.indexOf(b), n = alle[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : alle.length - 1)) % alle.length];
      n.focus(); zeige(n.dataset.id);
    };
  });
  d.onclose = () => { aktuell?.stop(); aktuell = null; brett?.ruhen(); };
  zeige(start || REITER[0].id);
  dialogAuf(d);
}
