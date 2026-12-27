// Die Reise von einer Region in die nächste: die Lore-Karte als dunkles Bild, ein Licht zieht den Weg entlang, dazu ein paar Zeilen.
// Sie hängt sich vor uebergang.folgen, sobald das Ziel in einer anderen Region liegt, und gilt darum auch für Gäste, die dem Ersteller
// des Raums folgen. Die Maus bleibt gefangen, das Spiel steht still (uebergang.unterwegs, start.js). Leertaste oder Klick: gleich weiter.
// Die Karte ist vom Kartenblock der Lore gerechnet (modelle/weltkarte), Punkte in Anteilen des Bildes (x nach rechts, y nach unten).
import { REGIONEN, regionVon, datei } from '../regionen.js?v=n0.132';

const DAUER = 11.5, BILD = [2240, 1260], ZOOM = 1.42;
const ORTE = {
  elbfurt: ['Elbfurt', 0.6135, 0.1387, 'rechts'], mersa: ['Mersa', 0.3486, 0.7918, 'links'], wadi: ['Wadi Zahir', 0.3558, 0.8586, 'rechts'],
  elbfurt_n: ['Elbfurt', 0.7136, 0.9569, 'rechts'], muendung: ['Elbmündung', 0.5777, 0.7423, 'rechts'], fjord: ['Kaltfjord', 0.5422, 0.166, 'rechts'],   // dieselbe Welt auf der Karte des Nordens
};
// Wege je Paar von Regionen, von der ersten aus gesehen; zurück geht es denselben Weg. bild: Karte in menue/reise/. Ohne Weg (vom Wadi gleich in den Fjord,
// übers Tagebuch) bleibt es beim gewöhnlichen Wechsel
const WEGE = {
  'elbfurt-wadi': { bild: 'karte', orte: ['elbfurt', 'mersa', 'wadi'], punkte: [[0.6135, 0.1387], [0.5736, 0.2252], [0.5263, 0.303], [0.4745, 0.3896], [0.4819, 0.471], [0.4794, 0.5434], [0.4704, 0.643], [0.4094, 0.7277], [0.3486, 0.7918], [0.3558, 0.8586]] },
  'elbfurt-fjord': { bild: 'karte_nord', orte: ['elbfurt_n', 'muendung', 'fjord'], punkte: [[0.7136, 0.9569], [0.6634, 0.8496], [0.6214, 0.7797], [0.5777, 0.7423], [0.5366, 0.669], [0.4825, 0.5279], [0.4537, 0.3706], [0.4596, 0.242], [0.4904, 0.1822], [0.5422, 0.166]] },
};

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const svg = (tag, o) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [n, w] of Object.entries(o)) e.setAttribute(n, w); return e; };
const weich = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
const KARTEN = { karte: new URL('../../menue/reise/karte.webp?v=n0.132', import.meta.url).href, karte_nord: new URL('../../menue/reise/karte_nord.webp?v=n0.132', import.meta.url).href };

// Weicher Linienzug durch die Punkte (Catmull-Rom als Bézier-Stücke)
function linie(p) {
  const q = p.map(([x, y]) => [x * BILD[0], y * BILD[1]]), a = i => q[Math.max(0, Math.min(q.length - 1, i))]; let d = `M${q[0]}`;
  for (let i = 0; i + 1 < q.length; i++) { const [p0, p1, p2, p3] = [a(i - 1), a(i), a(i + 1), a(i + 2)]; d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2}`; }
  return d;
}

export class Reise {
  // texte: (vonRegion, nachRegion) => { ort, titel, zeilen, ende }
  constructor(k, texte) {
    Object.assign(this, { k, texte, an: false, t: 0 }); const U = k.uebergang; if (!U) return;
    const weiter = U.folgen, hier = regionVon(k.insel).id;
    U.folgen = (ziel, text = '', an = null, heim = 0) => {
      if (this.an) return; const dort = regionVon(ziel).id, W = dort !== hier && (WEGE[hier + '-' + dort] || WEGE[dort + '-' + hier]);
      if (!W) { weiter(ziel, text, an, heim); return; }
      this.zeigen(W, !!WEGE[dort + '-' + hier], texte(hier, dort), ziel, () => weiter(ziel, '', an, heim));
    };
    addEventListener('keydown', e => { if (this.an && !e.repeat && ['Space', 'Enter', 'NumpadEnter', 'KeyG', 'KeyE'].includes(e.code)) { e.preventDefault(); this.ab(); } });
  }
  vorladen(name = 'karte') { this.bilder ||= {}; if (!this.bilder[name]) { this.bilder[name] = new Image(); this.bilder[name].src = KARTEN[name]; } }

  zeigen(W, zurueck, { ort, titel, zeilen, ende }, ziel, fertig) {
    this.an = true; this.t = 0; this.ab_ = performance.now(); this.fertig = fertig; this.k.uebergang.unterwegs = true;
    const punkte = zurueck ? [...W.punkte].reverse() : W.punkte, orte = zurueck ? [...W.orte].reverse() : W.orte;
    const F = this.f = el('div'); F.id = 'reise'; F.setAttribute('role', 'dialog'); F.addEventListener('pointerdown', () => this.ab());
    const K = this.karte = el('div', 'rk-karte'); K.style.backgroundImage = `url("${KARTEN[W.bild]}")`;
    const S = svg('svg', { viewBox: `0 0 ${BILD[0]} ${BILD[1]}` }), d = linie(punkte);
    this.schein = svg('path', { class: 'rk-schein', d }); this.weg = svg('path', { class: 'rk-weg', d }); this.licht = svg('g', { class: 'rk-licht' });
    this.licht.append(svg('circle', { r: 26, fill: 'url(#rkGlanz)' }), svg('circle', { r: 4.2, fill: '#f2fffb' }));
    const D = svg('defs', {}), G = svg('radialGradient', { id: 'rkGlanz' }); for (const [o, f, a] of [[0, '#b9ffe9', 0.95], [0.25, '#5fe9c4', 0.5], [1, '#2fbf9f', 0]]) G.append(svg('stop', { offset: o, 'stop-color': f, 'stop-opacity': a })); D.append(G);
    S.append(D, this.schein, this.weg);
    this.orte = orte.map(o => { const [name, x, y, seite] = ORTE[o], g = svg('g', { class: 'rk-ort ' + seite, transform: `translate(${x * BILD[0]} ${y * BILD[1]})` }), t = svg('text', { x: seite === 'links' ? -20 : 20, y: 7 }); t.textContent = name; g.append(svg('path', { d: 'M0-7L7 0L0 7L-7 0Z' }), t); S.append(g); return { g, x, y, da: false }; });
    S.append(this.licht); K.append(S);
    const B = el('div', 'sl-blatt'), l = [el('p', 'sl-ort', ort), el('h2', '', titel), ...zeilen.map(z => el('p', 'sl-zeile', z)), el('p', 'sl-ende', ende)];
    l.forEach((e, i) => { e.style.animationDelay = 0.7 + i * 1.55 + 's'; }); B.append(...l);
    F.append(K, el('div', 'rk-rand'), B, el('p', 'sl-weiter', globalThis.HANDY?.an ? 'Tippen' : 'Leertaste')); document.body.append(F); document.body.classList.add('im-schluss');
    this.lang = this.weg.getTotalLength(); // ein Ort erscheint, wenn das Licht ihm am nächsten ist
    const proben = Array.from({ length: 161 }, (_, i) => { const p = this.weg.getPointAtLength(this.lang * i / 160); return [i / 160, p.x / BILD[0], p.y / BILD[1]]; });
    for (const o of this.orte) o.u = proben.reduce((b, q) => { const d = Math.hypot(o.x - q[1], (o.y - q[2]) * 9 / 16); return d < b[1] ? [q[0], d] : b; }, [0, 9])[0] - 0.01;
    for (const p of [this.weg, this.schein]) p.style.strokeDasharray = `0 ${this.lang}`;
    this.von = [punkte[0], punkte[punkte.length - 1]]; this.stellen(0);
    vorausladen(ziel);
  }
  // u: Anteil des Wegs. Der Ausschnitt fährt mit, das Licht bleibt rechts der Bildmitte (links stehen die Zeilen)
  stellen(u) {
    const p = this.weg.getPointAtLength(this.lang * u), x = p.x / BILD[0], y = p.y / BILD[1], [a, b] = this.von, v = weich(this.t / DAUER);
    this.weg.style.strokeDasharray = this.schein.style.strokeDasharray = `${this.lang * u} ${this.lang}`; this.licht.setAttribute('transform', `translate(${p.x} ${p.y})`);
    const mx = a[0] + (b[0] - a[0]) * v, my = a[1] + (b[1] - a[1]) * v, z = ZOOM - 0.1 * Math.sin(v * Math.PI), W = innerWidth, H = innerHeight, hoch = W < H;
    // Alles in Anteilen der Karte: halber Ausschnitt (rx, ry) und seine Mitte, begrenzt auf das Bild. Im Hochformat folgt er dem Licht selbst, es bleibt über den Zeilen (unter dem Bildrand ist es dort dunkel, .rk-rand)
    const rx = W / Math.max(W, H * 16 / 9) / 2 / z, ry = H / Math.max(H, W * 9 / 16) / 2 / z, eng = (m, r, unten = 1 - r) => Math.max(r, Math.min(unten, m)), cx = eng(hoch ? x : mx - 0.12, rx), cy = hoch ? eng(y + 0.25 * ry, ry, 1 - 0.5 * ry) : eng(my, ry);
    this.karte.style.transform = `translate(-50%, -50%) scale(${z}) translate(${(0.5 - cx) * 100}%, ${(0.5 - cy) * 100}%)`;
    for (const o of this.orte) if (!o.da && u >= o.u) { o.da = true; o.g.classList.add('da'); }
  }
  // nach der Uhr, nicht nach Bildern: im Raum kommen so alle zugleich an, auch wer weniger Bilder hat
  bild() {
    if (!this.an) return; this.t = (performance.now() - this.ab_) / 1000; this.stellen(weich((this.t - 0.6) / (DAUER - 2)));
    if (this.t > DAUER) this.ab();
  }
  ab() { if (!this.an || this.weg_ || this.t < 0.5) return; this.weg_ = true; this.fertig(); }
}

// Aufbrechen führt im Raum der Ersteller, die anderen folgen ihm. E: k.dienste.erzaehlen
export const aufbrechen = (k, E) => (ziel, text = '') => {
  if (k.uebergang?.darf() === false) { E.sagen('Der Ersteller des Raums führt weiter.'); return; }
  k.uebergang.beiWechsel?.(ziel, null); k.uebergang.folgen(ziel, text);
};

// Während die Karte läuft, kommen die großen Dateien der Zielinsel schon in den Speicher des Browsers
export function vorausladen(ziel) {
  fetch(datei(ziel, 'insel' + ziel + '.json')).then(r => r.json()).then(async D => {
    for (const n of [D.hoehe?.datei, D.maske?.datei, ...[].concat(D.bausatz || [])].filter(Boolean)) await fetch(datei(ziel, n)).then(r => r.arrayBuffer());
  }).catch(() => {});
}

// Der Reisewagen im Lager (Insel 1), bei dem es losgeht, sobald der erste Akt zu Ende ist. D: Inseldaten, vor dem Bau
export const WAGEN = { x: 46.6, z: 139.2, dreh: 0.18 };
export function wagenDazu(D, insel) {
  if (insel !== '1' || !REGIONEN.some(r => r.offen)) return D;
  const v = D.teile.find(t => t.art === 'trosswagen'); if (v) D.teile.push({ ...v, ...WAGEN, y: 0.72 });
  return D;
}
