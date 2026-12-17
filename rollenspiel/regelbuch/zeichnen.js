// Zeichen-Werkzeuge der Erklär-Tafel (Stil Reel Nr. 336): weißer Grund, gelbe Marker-Titel, dünne Linien, Strichfiguren,
// Lila für das Wichtige, schwarze Schilder mit gelber Schrift. Alles SVG + Web Animations (fill: 'both'), eckig statt rund.
// Jede Szene baut ihre Teile neu; leeren() bricht alle Animationen ab. Kein Ton.

export const NS = 'http://www.w3.org/2000/svg';
export const C = {
  ink: '#141416', mute: '#6b6f7a', line: '#b4c6e2', node: '#8eaedb', purple: '#7a3cf0', green: '#1aa66a', red: '#e5352d',
  orange: '#ff8a1f', y: '#ffd60a', track: '#eceef2', grau: '#a3a9b5', gold: '#d9a520', blass: '#dde2ea',
};
const SCHRIFT = 'Figtree, "Segoe UI", system-ui, sans-serif';

let sv = null, anims = [], uid = 0;
export function tafelSetzen(svg) { sv = svg; }
export const laufende = () => anims;
export function leeren() {
  anims.forEach(a => a.cancel()); anims = [];
  for (const k of [...sv.children]) if (k.tagName !== 'title') k.remove();
}

// ---------- Grundteile ----------
export const mk = (tag, a, p) => {
  const e = document.createElementNS(NS, tag);
  for (const k in a) e.setAttribute(k, a[k]);
  // feste Drehung/Skalierung als Attribut: um den Ursprung wie in SVG üblich (die Tafel stellt sonst alles auf die Mitte)
  if (a.transform && /scale|rotate/.test(a.transform)) { e.style.transformBox = 'view-box'; e.style.transformOrigin = '0 0'; }
  (p || sv).appendChild(e); return e;
};
// at: äußere Gruppe mit fester Lage, innere Gruppe für Animationen (transform der Animation überschreibt sonst die Lage)
export const at = (x, y, p) => mk('g', {}, mk('g', { transform: `translate(${x} ${y})` }, p));
const KURVE = 'cubic-bezier(.2,.8,.2,1)';
// Mehr als zwei Bilder: die Kurve gilt je Abschnitt, nicht für die ganze Animation (sonst verrutschen die Haltepunkte)
export const an = (e, kf, o = {}) => {
  if (kf.length > 2 && !o.easing) { kf = kf.map(k => (k.easing ? k : { ...k, easing: KURVE })); o = { ...o, easing: 'linear' }; }
  const a = e.animate(kf, Object.assign({ fill: 'both', easing: KURVE }, o)); anims.push(a); return a;
};
export const pop = (e, t, d = 420) => an(e, [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'scale(1.06)', offset: .7 }, { opacity: 1, transform: 'scale(1)' }], { delay: t, duration: d });
export const fade = (e, t, d = 320, dy = 14) => an(e, [{ opacity: 0, transform: `translate(0px,${dy}px)` }, { opacity: 1, transform: 'translate(0px,0px)' }], { delay: t, duration: d });
// nur Deckkraft (für Gruppen, deren Lage im transform-Attribut steht)
export const sicht = (e, t, d = 320) => an(e, [{ opacity: 0 }, { opacity: 1 }], { delay: t, duration: d });
export const aus = (e, t, d = 300) => an(e, [{ opacity: 1 }, { opacity: 0 }], { delay: t, duration: d });
export const blink = (e, t, d = 600) => an(e, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { delay: t, duration: d });
// ab t sichtbar (harter Schnitt)
export const ab = (e, t) => an(e, [{ opacity: 0, easing: 'steps(1, end)' }, { opacity: 1 }], { delay: t, duration: 1, easing: 'linear' });
export const drawOn = (p, t, d = 520) => { const L = p.getTotalLength(); p.setAttribute('stroke-dasharray', L + ' ' + L); return an(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { delay: t, duration: d, easing: 'ease-in-out' }); };
export const grow = (e, t, von, bis, d = 500, ease) => { e.style.transformOrigin = '0 50%'; return an(e, [{ transform: `scaleX(${von})` }, { transform: `scaleX(${bis})` }], { delay: t, duration: d, easing: ease || 'cubic-bezier(.3,.7,.2,1)' }); };
export const growY = (e, t, von, bis, d = 500, ease) => { e.style.transformOrigin = '50% 100%'; return an(e, [{ transform: `scaleY(${von})` }, { transform: `scaleY(${bis})` }], { delay: t, duration: d, easing: ease || 'cubic-bezier(.3,.7,.2,1)' }); };
export const txt = (x, y, s, o = {}, p) => {
  const e = mk('text', { x, y, 'font-family': SCHRIFT, 'font-size': o.size || 24, 'font-weight': o.w || 500, fill: o.fill || C.ink, 'text-anchor': o.anchor || 'start' }, p);
  if (o.italic) e.setAttribute('font-style', 'italic');
  e.textContent = s; return e;
};
export const schatten = (x, y, w, h, p, a = .07) => mk('rect', { x: x + 4, y: y + 6, width: w, height: h, fill: `rgba(40,60,110,${a})` }, p);
// Zahl mit Komma (deutsch), ohne unnötige Nullen
export const zahl = (n, stellen = 2) => String(+(+n).toFixed(stellen)).replace('.', ',');
export const prozent = a => zahl(Math.round(a * 1000) / 10, 1) + ' %';
export const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

// ---------- Bausteine im Reel-Stil ----------
export function marker(s, unter = null) {
  const g = at(56, 44);
  const t = txt(18, 37, s, { size: 30, w: 700 }, g);
  const w = t.getComputedTextLength() + 36;
  const r = mk('rect', { x: 0, y: 0, width: w, height: 52, fill: C.y }, g);
  g.appendChild(t);
  grow(r, 0, 0, 1, 380);
  an(t, [{ opacity: 0 }, { opacity: 1 }], { delay: 160, duration: 260 });
  if (unter) fade(txt(w + 22, 36, unter, { size: 22, w: 500, fill: C.mute }, g), 300, 320, 0);
  return g;
}
export function card(x, y, w, h, p, o = {}) {
  const g = at(x, y, p);
  if (!o.flat) schatten(0, 0, w, h, g);
  mk('rect', { x: 0, y: 0, width: w, height: h, fill: o.fill || '#fff', stroke: o.stroke || C.node, 'stroke-width': o.sw || 2 }, g);
  return g;
}
export function pill(x, y, s, bg, o = {}, p) {
  const size = o.size || 28, g = at(x, y, p);
  const t = txt(0, size * .36, s, { size, w: 600, fill: o.fg || '#fff', anchor: 'middle' }, g);
  const w = t.getComputedTextLength() + size * 1.3, h = size * 1.85;
  if (o.sh) mk('rect', { x: -w / 2 + 4, y: -h / 2 + 7, width: w, height: h, fill: o.sh }, g);
  mk('rect', { x: -w / 2, y: -h / 2, width: w, height: h, fill: bg, stroke: o.stroke || 'none', 'stroke-width': 3 }, g);
  g.appendChild(t);
  return g;
}
export const tag = (x, y, s, p, size = 22) => pill(x, y, s, '#151515', { fg: C.y, size }, p);
export function check(x, y, p, col = C.green) {
  const g = at(x, y, p);
  mk('rect', { x: -17, y: -17, width: 34, height: 34, fill: col }, g);
  mk('path', { d: 'M-8,0 L-2,6 L9,-6', fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'square' }, g);
  return g;
}
export function dashArrow(d, t, col = C.orange, dauer = 620) {
  const id = 'rbm' + (++uid);
  const m = mk('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1600, height: 900 }, mk('defs', {}));
  const mp = mk('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': 16, 'stroke-linecap': 'round' }, m);
  const p = mk('path', { d, fill: 'none', stroke: col, 'stroke-width': 4, 'stroke-dasharray': '11 10', 'stroke-linecap': 'round', mask: `url(#${id})` });
  drawOn(mp, t, dauer);
  const L = p.getTotalLength(), a = p.getPointAtLength(L), b = p.getPointAtLength(L - 14);
  const hd = at(a.x, a.y);
  mk('path', { d: 'M-15,-10 L0,0 L-15,10', fill: 'none', stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `rotate(${Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI})` }, hd);
  pop(hd, t + dauer - 60, 260);
  return p;
}
export const boden = (x1, x2, y, t = 80) => fade(mk('line', { x1, y1: y, x2, y2: y, stroke: C.blass, 'stroke-width': 3 }), t, 300, 0);
// Zeichen aus dem Spiel (32 × 32, Pfade aus heldenwahl.js / klassen_daten.js): voll (Elemente) oder als Linie (Klassen, Waffen)
export function zeichen(x, y, gr, inhalt, col, o = {}, p) {
  const g = at(x, y, p), s = gr / 32;
  const z = mk('g', { transform: `translate(${-gr / 2} ${-gr / 2}) scale(${s})` }, g);
  z.innerHTML = inhalt;
  if (o.linie) { z.setAttribute('fill', 'none'); z.setAttribute('stroke', col); z.setAttribute('stroke-width', o.dicke || 2.2); z.setAttribute('stroke-linecap', 'round'); z.setAttribute('stroke-linejoin', 'round'); }
  else { z.setAttribute('fill', col); if (o.kontur) { z.setAttribute('stroke', col); z.setAttribute('stroke-width', 1.4); z.setAttribute('stroke-linejoin', 'round'); } }
  // zweiter Pfad der Element-Zeichen (Innenflamme, Glanz) heller
  if (!o.linie && z.children.length > 1) for (const k of [...z.children].slice(1)) { k.setAttribute('fill', 'rgba(255,255,255,.45)'); k.setAttribute('stroke', 'none'); }
  return g;
}

// ---------- Strichfiguren ----------
// Gelenke: Füße, Knie, Hüfte, Hals, Ellbogen, Hände, Kopf. w: Spitze der Klinge relativ zur rechten Hand.
const P = {
  stand: { fl: [-11, 0], kl: [-6, -24], h: [0, -48], kr: [6, -24], fr: [11, 0], n: [0, -86], el: [-10, -68], hl: [-14, -52], er: [10, -68], hr: [14, -52], k: [0, -102], w: [8, 34] },
  lauf: { fl: [-26, -8], kl: [-12, -24], h: [0, -48], kr: [16, -34], fr: [12, -12], n: [9, -85], el: [-6, -66], hl: [-18, -60], er: [22, -72], hr: [30, -60], k: [13, -101], w: [-12, 34] },
  gehen: { fl: [-12, 0], kl: [-7, -24], h: [0, -48], kr: [7, -25], fr: [14, 0], n: [2, -86], el: [-8, -68], hl: [-10, -52], er: [12, -68], hr: [16, -53], k: [3, -102], w: [8, 34] },
  sprung: { fl: [-16, -20], kl: [-4, -32], h: [0, -52], kr: [14, -36], fr: [6, -16], n: [3, -90], el: [-18, -82], hl: [-30, -90], er: [20, -82], hr: [32, -90], k: [4, -106], w: [20, -30] },
  rutsch: { fl: [40, -10], kl: [20, -14], h: [0, -16], kr: [24, -6], fr: [46, -2], n: [-22, -52], el: [-30, -30], hl: [-36, -6], er: [-6, -46], hr: [10, -50], k: [-30, -66], w: [30, 10] },
  hieb: { fl: [-18, 0], kl: [-12, -24], h: [0, -46], kr: [12, -26], fr: [22, 0], n: [4, -84], el: [-12, -66], hl: [-22, -60], er: [16, -80], hr: [30, -90], k: [6, -100], w: [22, -40] },
  schlag: { fl: [-20, 0], kl: [-12, -22], h: [0, -42], kr: [14, -22], fr: [26, 0], n: [10, -78], el: [-4, -62], hl: [-14, -54], er: [24, -64], hr: [38, -56], k: [14, -93], w: [46, 8] },
  ziel: { fl: [-14, 0], kl: [-8, -24], h: [0, -48], kr: [8, -24], fr: [14, 0], n: [0, -86], el: [10, -70], hl: [24, -76], er: [16, -76], hr: [32, -80], k: [3, -102], w: [8, 34] },
  zauber: { fl: [-18, 0], kl: [-10, -24], h: [0, -48], kr: [8, -24], fr: [16, 0], n: [0, -84], el: [-12, -66], hl: [-19, -50], er: [24, -80], hr: [46, -87], k: [3, -101], w: [8, 34] },
  duck: { fl: [-22, 0], kl: [-18, -20], h: [-4, -34], kr: [14, -22], fr: [18, 0], n: [6, -70], el: [-6, -54], hl: [-16, -44], er: [18, -56], hr: [30, -58], k: [12, -85], w: [-30, -10] },
  parade: { fl: [-16, 0], kl: [-10, -24], h: [0, -48], kr: [8, -24], fr: [16, 0], n: [-2, -86], el: [8, -70], hl: [20, -78], er: [12, -72], hr: [24, -80], k: [0, -102], w: [4, -50] },
  jubel: { fl: [-12, 0], kl: [-7, -24], h: [0, -48], kr: [7, -24], fr: [12, 0], n: [0, -86], el: [-16, -100], hl: [-20, -118], er: [16, -100], hr: [20, -118], k: [0, -102], w: [4, -40] },
};
export const POSEN = Object.keys(P);
// figur: Strichfigur; o.waffe 'schwert' | 'muskete' | 'buch' zeichnet die Waffe mit
export function figur(x, y, s, pose, col, p, o = {}) {
  const g = at(x, y, p), J = P[pose], c = col || C.ink, sw = 2.4 * s, pt = a => `${a[0] * s},${a[1] * s}`;
  const linie = pts => mk('polyline', { points: pts.map(pt).join(' '), fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  if (o.waffe === 'muskete') {
    const a = pose === 'ziel' ? [-4, -77] : [-16, -36], b = pose === 'ziel' ? [76, -84] : [24, -100];
    mk('line', { x1: a[0] * s, y1: a[1] * s, x2: b[0] * s, y2: b[1] * s, stroke: o.wfarbe || '#5a4632', 'stroke-width': 4.2 * s, 'stroke-linecap': 'round' }, g);
  }
  linie([J.fl, J.kl, J.h, J.kr, J.fr]);
  linie([J.h, J.n]);
  linie([J.hl, J.el, J.n, J.er, J.hr]);
  mk('circle', { cx: J.k[0] * s, cy: J.k[1] * s, r: 11 * s, fill: c }, g);
  if (o.waffe === 'schwert') {
    const [hx, hy] = J.hr, [wx, wy] = J.w, L = Math.hypot(wx, wy), qx = -wy / L * 6, qy = wx / L * 6;
    mk('line', { x1: hx * s, y1: hy * s, x2: (hx + wx) * s, y2: (hy + wy) * s, stroke: o.wfarbe || c, 'stroke-width': 3.2 * s, 'stroke-linecap': 'round' }, g);
    mk('line', { x1: (hx + wx * .12 - qx) * s, y1: (hy + wy * .12 - qy) * s, x2: (hx + wx * .12 + qx) * s, y2: (hy + wy * .12 + qy) * s, stroke: c, 'stroke-width': 2.4 * s, 'stroke-linecap': 'round' }, g);
  }
  if (o.waffe === 'buch') {
    const [hx, hy] = J.hl;
    mk('rect', { x: (hx - 8) * s, y: (hy - 6) * s, width: 16 * s, height: 12 * s, fill: o.wfarbe || c }, g);
  }
  return g;
}
// Figur mit mehreren Posen in einer beweglichen Gruppe: pose(name, t) schaltet um
export function darsteller(x, y, s, posen, col, p, o = {}) {
  const g = at(x, y, p), bilder = {};
  for (const n of posen) { bilder[n] = figur(0, 0, s, n, col, g, o).parentNode; bilder[n].style.opacity = n === posen[0] ? 1 : 0; }
  const wechsel = [];   // [t, name]
  return {
    g,
    pose(n, t) { wechsel.push([t, n]); },
    fertig(ende) {
      // je Pose eine Sichtbarkeits-Animation mit harten Schritten über die ganze Szene
      wechsel.sort((a, b) => a[0] - b[0]);
      for (const n of posen) {
        const kf = [{ opacity: n === posen[0] ? 1 : 0, offset: 0, easing: 'steps(1, end)' }];
        for (const [t, w] of wechsel) kf.push({ opacity: w === n ? 1 : 0, offset: Math.min(1, t / ende), easing: 'steps(1, end)' });
        kf.push({ opacity: kf[kf.length - 1].opacity, offset: 1 });
        an(bilder[n], kf, { duration: ende, easing: 'linear' });
      }
    },
  };
}
// Strohmann: graue Figur auf Pfahl; aussen = Stoß/Fahrt, innen = Kippen um den Fuß
export function puppe(x, y, s, p, col = C.grau) {
  const aussen = at(x, y, p), innen = mk('g', {}, aussen);
  mk('line', { x1: 0, y1: 0, x2: 0, y2: -40 * s, stroke: '#c9ced8', 'stroke-width': 3.2 * s }, innen);
  const f = figur(0, -8 * s, s * .94, 'stand', col, innen);
  mk('line', { x1: -18 * s, y1: -66 * s, x2: 18 * s, y2: -66 * s, stroke: col, 'stroke-width': 2.4 * s, 'stroke-linecap': 'round' }, f);
  innen.style.transformOrigin = '50% 100%';
  return { aussen, innen, x, y, s, rumpf: [x, y - 70 * s], kopf: [x, y - 104 * s] };
}
export const stoss = (d, t, dx = 16, dauer = 360) => an(d.aussen, [{ transform: 'translate(0px,0px)' }, { transform: `translate(${dx}px,0px)`, offset: .35 }, { transform: 'translate(0px,0px)' }], { delay: t, duration: dauer, composite: 'add' });
export const kippen = (d, t, grad = 80, dauer = 460, zurueck = null) => {
  const kf = zurueck == null ? [{ transform: 'rotate(0deg)' }, { transform: `rotate(${grad}deg)` }]
    : [{ transform: 'rotate(0deg)' }, { transform: `rotate(${grad}deg)`, offset: dauer / zurueck }, { transform: `rotate(${grad}deg)`, offset: Math.max(dauer / zurueck, 1 - 400 / zurueck) }, { transform: 'rotate(0deg)' }];
  return an(d.innen, kf, { delay: t, duration: zurueck ?? dauer, easing: 'cubic-bezier(.4,1.4,.5,1)' });
};

// ---------- Wirkungen ----------
// Schadenszahl steigt auf und verblasst
export function zahlFliegt(x, y, s, t, col = C.orange, gr = 34) {
  const e = txt(x, y, s, { size: gr, w: 700, fill: col, anchor: 'middle' });
  an(e, [{ opacity: 0, transform: 'translate(0px,0px)' }, { opacity: 1, transform: 'translate(0px,-26px)', offset: .25 }, { opacity: 1, transform: 'translate(0px,-46px)', offset: .7 }, { opacity: 0, transform: 'translate(0px,-70px)' }], { delay: t, duration: 1100 });
  return e;
}
// Einschlag: kurze Striche strahlen aus
export function funke(x, y, t, col = C.orange, r = 34, n = 8) {
  const g = at(x, y);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + .3;
    mk('line', { x1: Math.cos(a) * r * .45, y1: Math.sin(a) * r * .45, x2: Math.cos(a) * r, y2: Math.sin(a) * r, stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  }
  an(g, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)', offset: .35 }, { opacity: 0, transform: 'scale(1.25)' }], { delay: t, duration: 480 });
  return g;
}
// Ring breitet sich aus (Druckwelle, Aufschlag)
export function ring(x, y, r, t, col = C.ink, dauer = 600, flach = .32) {
  const g = at(x, y), e = mk('ellipse', { cx: 0, cy: 0, rx: r, ry: r * flach, fill: 'none', stroke: col, 'stroke-width': 4 }, g);
  an(e, [{ opacity: 0, transform: 'scale(.15)' }, { opacity: 1, transform: 'scale(.6)', offset: .3 }, { opacity: 0, transform: 'scale(1)' }], { delay: t, duration: dauer, easing: 'ease-out' });
  return g;
}
// Blitz-Zickzack von a nach b
export function zickzack(a, b, n = 9, amp = 24, saat = 1) {
  const r = rnd(saat * 7919 + 13);
  let d = `M${a[0]},${a[1]}`;
  for (let j = 1; j < n; j++) {
    const u = j / n, nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny) || 1, k = (r() * 2 - 1) * amp;
    d += ` L${(a[0] + (b[0] - a[0]) * u + nx / L * k).toFixed(1)},${(a[1] + (b[1] - a[1]) * u + ny / L * k).toFixed(1)}`;
  }
  return d + ` L${b[0]},${b[1]}`;
}
export function blitz(a, b, t, col = C.purple, saat = 1, breite = 6) {
  const p = mk('path', { d: zickzack(a, b, 9, 24, saat), fill: 'none', stroke: col, 'stroke-width': breite, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  drawOn(p, t, 200);
  an(p, [{ opacity: 1 }, { opacity: 0 }], { delay: t + 380, duration: 300 });
  return p;
}
// Geschoss (kleines Quadrat) fliegt von a nach b, optional im Bogen
export function geschoss(a, b, t, dauer, col = C.ink, gr = 12, bogen = 0) {
  const g = at(a[0], a[1]), e = mk('rect', { x: -gr / 2, y: -gr / 2, width: gr, height: gr, fill: col }, g);
  const kf = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8; kf.push({ transform: `translate(${(b[0] - a[0]) * u}px,${(b[1] - a[1]) * u - Math.sin(u * Math.PI) * bogen}px) rotate(${u * 180}deg)` }); }
  an(e, [{ opacity: 0 }, { opacity: 1, offset: .02 }, { opacity: 1, offset: .98 }, { opacity: 0 }], { delay: t, duration: dauer, easing: 'linear' });
  an(g, kf, { delay: t, duration: dauer, easing: 'linear' });
  return g;
}
// Linie zieht sich auf und verblasst (Hieb, Schuss, Strahl)
export function strich(d, t, col, breite = 5, zeichnen = 160, bleiben = 260) {
  const p = mk('path', { d, fill: 'none', stroke: col, 'stroke-width': breite, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  drawOn(p, t, zeichnen);
  an(p, [{ opacity: 1 }, { opacity: 0 }], { delay: t + zeichnen + bleiben, duration: 260 });
  return p;
}
// Hieb-Bogen vor der Figur
export const hiebBogen = (x, y, r, t, col = C.ink, von = -70, bis = 40) => {
  const a = von * Math.PI / 180, b = bis * Math.PI / 180;
  return strich(`M${x + Math.cos(a) * r},${y + Math.sin(a) * r} A${r},${r} 0 0 ${bis > von ? 1 : 0} ${x + Math.cos(b) * r},${y + Math.sin(b) * r}`, t, col, 6, 150, 160);
};
// Abklingkreis (die Kreise im HUD dürfen rund bleiben): füllt sich in dauer ms
export function abklingKreis(x, y, r, t, dauer, col = C.ink, p) {
  const g = at(x, y, p);
  mk('circle', { cx: 0, cy: 0, r, fill: '#fff', stroke: C.blass, 'stroke-width': 5 }, g);
  const c = mk('circle', { cx: 0, cy: 0, r, fill: 'none', stroke: col, 'stroke-width': 5, transform: 'rotate(-90)' }, g);
  const L = 2 * Math.PI * r;
  c.setAttribute('stroke-dasharray', `${L} ${L}`);
  an(c, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { delay: t, duration: dauer, easing: 'linear' });
  return g;
}
// Taste: eckige Tastenkappe; druecken(t) leuchtet gelb auf
export function taste(x, y, s, o = {}, p) {
  const w = o.w || 64, h = o.h || 60, g = at(x, y, p);
  mk('rect', { x: -w / 2, y: -h / 2 + 6, width: w, height: h, fill: '#c9ced8' }, g);
  const kappe = mk('g', {}, g);
  const f = mk('rect', { x: -w / 2, y: -h / 2, width: w, height: h, fill: '#fff', stroke: C.ink, 'stroke-width': 3 }, kappe);
  txt(0, 9, s, { size: o.size || 24, w: 700, anchor: 'middle' }, kappe);
  return {
    g,
    druecken(t, dauer = 380) {
      an(kappe, [{ transform: 'translate(0px,0px)' }, { transform: 'translate(0px,5px)', offset: .15 }, { transform: 'translate(0px,5px)', offset: .85 }, { transform: 'translate(0px,0px)' }], { delay: t, duration: dauer, easing: 'linear' });
      an(f, [{ fill: '#fff' }, { fill: C.y, offset: .12 }, { fill: C.y, offset: .85 }, { fill: '#fff' }], { delay: t, duration: dauer, easing: 'linear' });
    },
  };
}
// Maus mit zwei Tasten
export function maus(x, y, s = 1, p) {
  const g = at(x, y, p), w = 92 * s, h = 136 * s;
  mk('rect', { x: -w / 2 + 4, y: -h / 2 + 6, width: w, height: h, fill: '#c9ced8' }, g);
  mk('rect', { x: -w / 2, y: -h / 2, width: w, height: h, fill: '#fff', stroke: C.ink, 'stroke-width': 3 }, g);
  const l = mk('rect', { x: -w / 2, y: -h / 2, width: w / 2, height: h * .42, fill: '#fff', stroke: C.ink, 'stroke-width': 3 }, g);
  const r = mk('rect', { x: 0, y: -h / 2, width: w / 2, height: h * .42, fill: '#fff', stroke: C.ink, 'stroke-width': 3 }, g);
  mk('rect', { x: -5 * s, y: -h / 2 + 14 * s, width: 10 * s, height: 22 * s, fill: C.ink }, g);
  const leuchten = (e, t, dauer) => an(e, [{ fill: '#fff' }, { fill: C.y, offset: .08 }, { fill: C.y, offset: .9 }, { fill: '#fff' }], { delay: t, duration: dauer, easing: 'linear' });
  return { g, links: (t, d = 380) => leuchten(l, t, d), rechts: (t, d = 380) => leuchten(r, t, d) };
}
// Balken mit Hintergrund; gibt die Füllung zurück (scaleX von links)
export function balken(x, y, w, h, col, p, o = {}) {
  mk('rect', { x, y, width: w, height: h, fill: o.grund || C.track, stroke: o.rand || '#d6dbe4', 'stroke-width': 2 }, p);
  const f = mk('rect', { x, y, width: w, height: h, fill: col }, p);
  f.style.transformOrigin = '0 50%';
  return f;
}
// Tempo-Striche hinter einer Bewegung
export function tempoStriche(x, y, t, dauer = 420, col = C.mute, n = 3, lang = 60) {
  const g = at(x, y);
  for (let i = 0; i < n; i++) mk('line', { x1: -lang - i * 10, y1: -20 - i * 26, x2: -8 - i * 6, y2: -20 - i * 26, stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  an(g, [{ opacity: 0, transform: 'translate(20px,0px)' }, { opacity: 1, offset: .3 }, { opacity: 0, transform: 'translate(-30px,0px)' }], { delay: t, duration: dauer });
  return g;
}
// Fahrt einer Gruppe über Stützpunkte [t, x, y] (ms, Versatz in px)
export function fahrt(e, punkte, ende, ease = 'ease-in-out') {
  const kf = punkte.map(([t, x, y]) => ({ offset: Math.min(1, t / ende), transform: `translate(${x}px,${y}px)`, easing: ease }));
  if (kf[0].offset > 0) kf.unshift({ offset: 0, transform: kf[0].transform });
  if (kf[kf.length - 1].offset < 1) kf.push({ offset: 1, transform: kf[kf.length - 1].transform });
  return an(e, kf, { duration: ende, easing: 'linear' });
}
// Grauschleier der Ulti: die Welt hält kurz inne
export function einfrieren(x, y, w, h, t, dauer = 900, p) {
  const r = mk('rect', { x, y, width: w, height: h, fill: '#8d939c' }, p);
  if (!p) sv.insertBefore(r, sv.querySelector(':scope > title')?.nextSibling || sv.firstChild);   // hinter alles: Figuren bleiben farbig
  an(r, [{ opacity: 0 }, { opacity: .38, offset: .12 }, { opacity: .38, offset: .82 }, { opacity: 0 }], { delay: t, duration: dauer, easing: 'linear' });
  return r;
}
