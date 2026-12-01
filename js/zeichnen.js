// Zeichnet das Inselreich: Regionen als Landstücke mit Küste, Gelände, Gebäuden auf Bauplätzen,
// Siedlerlagern, Nebelwolken über Unbekanntem und kleinen Schildern mit Namen. Leicht schräg von oben.
import { hash } from './hex.js?v=0.6.0';
import { karteVon, BAUTEN, arbeiterVerteilen, saison } from './regeln.js?v=0.6.0';
import { ORTE, punktInPoly } from './karte.js?v=0.6.0';

const K = 0.78;          // Stauchung für die Schrägsicht
const DICKE = 24;        // Dicke der Insel an der Küste

const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const css = (a, al = 1) => al >= 1 ? `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})` : `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const NACHT = hex('#1C262D'), WARM = hex('#F3C47A');

export const FARBE = {
  boden: { wiese: hex('#7F9A6C'), wald: hex('#4F6A49'), fels: hex('#878174'), see: hex('#4D7A84'), ufer: hex('#788A64') },
  schleier: hex('#363F45'),
  nadel: '#344B3D', nadelLicht: '#4C6750', laub: '#55704C', laubLicht: '#6E8A5D', stamm: '#4F3E30',
  holz: '#8A6646', holzHell: '#B48A60', wand: '#D6CAB2', wandS: '#A69C83', dach: '#7E5640', dachS: '#5F402F', fenster: '#F4C978',
  steinHell: '#ABA698', steinDunkel: '#706B61', schiefer: '#5B5852', schieferS: '#45433E', gold: '#EBC77E', rose: '#D99A96',
  koepfe: '#E6D6C2', maentel: ['#6E5B48', '#5B6B74', '#7A6A5A', '#5E6E5A', '#6D5F6E', '#77684B'],
};
const RES_FARBE = { holz: '#C29A6E', stein: '#B9B7AE', nahrung: '#DCC07E', muenzen: '#EBC77E' };

function sprite(groesse, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = groesse;
  const g = c.getContext('2d'), v = g.createRadialGradient(groesse / 2, groesse / 2, 0, groesse / 2, groesse / 2, groesse / 2);
  for (const [o, f] of stops) v.addColorStop(o, f);
  g.fillStyle = v; g.fillRect(0, 0, groesse, groesse);
  return c;
}
// Ein Wolkenballen im Bilderbuchstil: runde Kuppen, flacher Boden, Licht von oben links
function wolkenForm(w, seed) {
  const p = new Path2D(), hell = new Path2D();
  const n = 5 + Math.floor(hash(seed, 1, 5) * 3);
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), bog = Math.sin(Math.PI * t);
    const r = w * (0.12 + 0.15 * bog) * (0.86 + hash(seed, k, 6) * 0.28);
    const cx = (t - 0.5) * w * 0.76 + (hash(seed, k, 7) - 0.5) * w * 0.06, cy = -r * 0.6 - bog * w * 0.05;
    p.moveTo(cx + r, cy); p.arc(cx, cy, r, 0, Math.PI * 2);
    const hr = r * 0.66, hx = cx - r * 0.22, hy = cy - r * 0.3;
    hell.moveTo(hx + hr, hy); hell.arc(hx, hy, hr, 0, Math.PI * 2);
  }
  p.roundRect(-w * 0.41, -w * 0.13, w * 0.82, w * 0.13, w * 0.065);
  return { p, hell, w };
}
function randAbstand(x, y, pts) {
  let d = Infinity;
  for (let k = 0, n = pts.length; k < n; k++) {
    const a = pts[k], b = pts[(k + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l));
    d = Math.min(d, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
  }
  return d;
}
function rahmenVon(r) {
  if (r._rahmen) return r._rahmen;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of r.umriss) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  return (r._rahmen = [minX, minY, maxX, maxY]);
}
const pfadAus = (punkte, dy = 0) => { const p = new Path2D(); punkte.forEach(([x, y], k) => (k ? p.lineTo(x, y * K + dy) : p.moveTo(x, y * K + dy))); p.closePath(); return p; };

export class Zeichner {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.dpr = 1; this.b = 0; this.h = 0;
    this.dunst = sprite(128, [[0, 'rgba(190,200,202,.7)'], [0.5, 'rgba(176,188,190,.32)'], [1, 'rgba(170,182,185,0)']]);
    this.glanz = sprite(128, [[0, 'rgba(255,236,196,.95)'], [0.2, 'rgba(243,196,122,.5)'], [0.55, 'rgba(243,196,122,.12)'], [1, 'rgba(243,196,122,0)']]);
    this.z = null; this.karte = null;
    this.arbZeit = -9;
  }

  stufe() {
    const g = this.einst?.grafik || 'auto';
    if (g !== 'auto') return g;
    return (window.devicePixelRatio || 1) > 1.5 && Math.min(innerWidth, innerHeight) < 600 ? 'mittel' : 'hoch';
  }
  groesse() {
    const st = this.stufe();
    const dpr = Math.min(st === 'hoch' ? 2 : st === 'mittel' ? 1.5 : 1, window.devicePixelRatio || 1);
    const b = this.c.clientWidth, h = this.c.clientHeight;
    if (b !== this.b || h !== this.h || dpr !== this.dpr) {
      this.b = b; this.h = h; this.dpr = dpr;
      this.c.width = Math.round(b * dpr); this.c.height = Math.round(h * dpr);
    }
  }

  setzen(z) {
    this.z = z;
    const k = this.karte = karteVon(z);
    // Bodenbilder nur für die zwei zuletzt gezeigten Inseln behalten (Spiel und Menü)
    this.mitBild = (this.mitBild || []).filter(x => x !== k); this.mitBild.push(k);
    while (this.mitBild.length > 2) { const alt = this.mitBild.shift(); alt._boden = null; alt._meer = null; }
    this.pfade = k.regionen.map(r => pfadAus(r.umriss));
    this.pfadeUnten = k.regionen.map(r => pfadAus(r.umriss, DICKE));
    this.reihe = k.regionen.map(r => r.id).sort((a, b) => k.regionen[a].y - k.regionen[b].y);
    // Wolkendecke über Nebelregionen: Ballen, die ganz in ihrer Region bleiben, von hinten nach vorn
    this.wolkenAlle = [];
    k.regionen.forEach(r => {
      for (const [x, y, h] of this.streuen(r, 42, 3, 31)) {
        for (const w of [118, 94, 74, 56, 42]) {
          const ww = w * (0.9 + h * 0.2), hoch = ww * 0.5 / K;
          const passt = [[x - ww * 0.41, y], [x + ww * 0.41, y], [x, y - hoch], [x - ww * 0.3, y - hoch * 0.7], [x + ww * 0.3, y - hoch * 0.7]].every(([a, b]) => punktInPoly(a, b, r.poly));
          if (passt) { this.wolkenAlle.push({ i: r.id, x, y, f: wolkenForm(ww, r.id * 97 + this.wolkenAlle.length), ph: h * 6.28 }); break; }
        }
      }
    });
    this.wolkenAlle.sort((a, b) => a.y - b.y);
    this.aufloesen = new Map(); this.besitzVorher = null;
    // Glitzer auf Seen und im Meer rund um die Insel
    this.glitzerSee = [];
    k.regionen.forEach(r => { if (r.typ !== 'see') return; for (let n = 0; n < 7; n++) { const x = r.x + (hash(r.id, n, 41) - 0.5) * r.rin * 1.1, y = r.y + (hash(r.id, n, 42) - 0.5) * r.rin * 1.1; if (punktInPoly(x, y, r.poly)) this.glitzerSee.push({ i: r.id, x, y: y * K, l: 5 + hash(r.id, n, 43) * 7, ph: hash(r.id, n, 44) * 6.28 }); } });
    this.glitzerMeer = [];
    for (let n = 0; n < 60 && this.glitzerMeer.length < 34; n++) {
      const a = hash(n, 7, 51) * Math.PI * 2, d = k.R * (1.08 + hash(n, 8, 51) * 0.45), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.92;
      if (!k.regionen.some(r => punktInPoly(x, y, r.poly) || punktInPoly(x, y - DICKE / K - 10, r.poly))) this.glitzerMeer.push({ x, y: y * K + DICKE, l: 6 + hash(n, 9, 51) * 10, ph: hash(n, 10, 51) * 6.28 });
    }
    this.selbstBewegt = false;
    this.einpassen();
  }

  // Kamera auf die ganze Insel (oder das Bekannte) ausrichten
  einpassen(rand = this.rand || { oben: 90, unten: 150, seite: 40 }, sanft = false, nurBekannt = false) {
    if (!this.karte) return;
    this.rand = rand;
    this.groesse();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    this.karte.regionen.forEach((r, i) => {
      if (nurBekannt && this.z.regionen[i].besitz === 'nebel') return;
      for (const [x, y] of r.poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y * K); maxY = Math.max(maxY, y * K); }
    });
    if (!isFinite(minX)) { minX = -200; maxX = 200; minY = -150; maxY = 150; }
    const breite = maxX - minX + 60, hoehe = maxY - minY + DICKE + 60;
    const zb = (this.b - 2 * rand.seite) / breite, zh = (this.h - rand.oben - rand.unten) / hoehe;
    const zoom = Math.max(0.3, Math.min(1.8, Math.min(zb, zh)));
    const ziel = { zoom, x: (minX + maxX) / 2, y: (minY + maxY) / 2 + DICKE / 2 - (rand.oben - rand.unten) / 2 / zoom };
    if (sanft) this.kameraZiel = ziel;
    else { Object.assign(this.cam, ziel); this.kameraZiel = null; }
  }
  zoomen(faktor, sx, sy) {
    this.selbstBewegt = true; this.kameraZiel = null; this.zoomZeit = performance.now() / 1000;
    const [wx, wy] = this.welt(sx, sy);
    this.cam.zoom = Math.max(0.3, Math.min(3, this.cam.zoom * faktor));
    const [nx, ny] = this.welt(sx, sy);
    this.cam.x += wx - nx; this.cam.y += wy - ny;
  }
  schieben(dx, dy) { this.selbstBewegt = true; this.kameraZiel = null; this.cam.x -= dx / this.cam.zoom; this.cam.y -= dy / this.cam.zoom; }
  welt(sx, sy) { return [(sx - this.b / 2) / this.cam.zoom + this.cam.x, (sy - this.h / 2) / this.cam.zoom + this.cam.y]; }
  schirm(wx, wy) { return [(wx - this.cam.x) * this.cam.zoom + this.b / 2, (wy - this.cam.y) * this.cam.zoom + this.h / 2]; }
  zeigeRegion(i) { const r = this.karte.regionen[i]; this.kameraZiel = { x: r.x, y: r.y * K, zoom: Math.max(this.cam.zoom, 0.9) }; this.selbstBewegt = true; }
  regionMitte(i) { const r = this.karte.regionen[i]; return [r.x, r.y * K]; }
  platzPos(i, p) { const q = this.karte.regionen[i].plaetze[p]; return [q[0], q[1] * K]; }
  regionUnter(sx, sy) {
    if (!this.karte) return -1;
    const [wx, wy] = this.welt(sx, sy), y = wy / K;
    for (const r of this.karte.regionen) if (punktInPoly(wx, y, r.poly)) return r.id;
    return -1;
  }

  // ---------- Bild ----------
  // ui: { hover, auswahl, ziele: [regionen], moeglich: Map(region → 'erkunden'|'besiedeln'|…), pops: [{ i, p, res, v, t0 }] }
  zeichnen(z, zeit, ui = {}) {
    this.groesse();
    const g = this.ctx;
    if (karteVon(z) !== this.karte) this.setzen(z); else this.z = z;
    if (this.kameraZiel) {
      const k = 0.08, Z = this.kameraZiel;
      this.cam.x += (Z.x - this.cam.x) * k; this.cam.y += (Z.y - this.cam.y) * k; this.cam.zoom += (Z.zoom - this.cam.zoom) * k;
      if (Math.abs(Z.zoom - this.cam.zoom) < 0.002 && Math.abs(Z.x - this.cam.x) < 0.5) this.kameraZiel = null;
    }
    if (zeit - this.arbZeit > 0.5) { this.arbZeit = zeit; this.arb = arbeiterVerteilen(z); }
    const st = this.stufe(), KR = this.karte.regionen, R = z.regionen;
    this.si = (z.runde - 1) % 4;

    // Meer
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const meer = g.createRadialGradient(this.b / 2, this.h * 0.45, 0, this.b / 2, this.h * 0.45, Math.max(this.b, this.h) * 0.75);
    meer.addColorStop(0, '#1C2A31'); meer.addColorStop(0.55, '#162127'); meer.addColorStop(1, '#10171B');
    g.fillStyle = meer; g.fillRect(0, 0, this.b, this.h);
    const Z = this.cam.zoom;
    g.setTransform(this.dpr * Z, 0, 0, this.dpr * Z, this.dpr * (this.b / 2 - this.cam.x * Z), this.dpr * (this.h / 2 - this.cam.y * Z));
    // Schatten unter der Insel
    const Rk = this.karte.R;
    const sch = g.createRadialGradient(0, DICKE * 2.4, 0, 0, DICKE * 2.4, Rk * 1.3);
    sch.addColorStop(0, 'rgba(0,0,0,.42)'); sch.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sch; g.beginPath(); g.ellipse(0, DICKE * 2.4, Rk * 1.3, Rk * 1.3 * K, 0, 0, Math.PI * 2); g.fill();
    // Küste, Klippen, Gelände, Bäume und Felsen: einmal gezeichnet, solange sich nichts ändert
    if (this.kameraZiel) this.zoomZeit = zeit;
    const bo = this.boden(z, zeit);
    g.imageSmoothingQuality = 'high';
    g.drawImage(bo.c, bo.x0, bo.y0, bo.b, bo.h);
    if (st !== 'niedrig') this.glitzern(g, z, zeit);
    // Orte, Lager, Gebäude, Leute (von hinten nach vorn)
    for (const i of this.reihe) if (R[i].besitz !== 'nebel') this.deko(g, z, i, zeit);
    // Nebel
    this.nebel(g, z, zeit, st);
    // Licht
    if (st !== 'niedrig') this.licht(g, z, zeit);
    // Hervorhebungen
    if (ui.moeglich) for (const [i, art] of ui.moeglich) {
      g.save(); g.setLineDash([7, 6]); g.lineDashOffset = -zeit * 12;
      g.strokeStyle = art === 'vertreiben' ? 'rgba(217,154,150,.7)' : art === 'erkunden' ? 'rgba(235,199,126,.38)' : 'rgba(235,199,126,.62)'; g.lineWidth = 2 / Z + 0.4; g.stroke(this.pfade[i]); g.restore();
    }
    if (ui.hover >= 0 && ui.hover != null && ui.hover !== ui.auswahl) { g.fillStyle = 'rgba(255,250,235,.07)'; g.fill(this.pfade[ui.hover]); g.strokeStyle = 'rgba(240,236,224,.55)'; g.lineWidth = 2 / Z + 0.5; g.stroke(this.pfade[ui.hover]); }
    if (ui.auswahl >= 0 && ui.auswahl != null) { g.strokeStyle = 'rgba(255,248,230,.95)'; g.lineWidth = 3 / Z + 0.6; g.stroke(this.pfade[ui.auswahl]); }
    for (const i of ui.ziele || []) {
      const [x, y] = this.regionMitte(i), s = Math.sin(zeit * 3);
      g.fillStyle = FARBE.gold; g.globalAlpha = 0.9;
      g.beginPath(); g.moveTo(x, y - 46 + s * 4); g.lineTo(x + 9, y - 61 + s * 4); g.lineTo(x - 9, y - 61 + s * 4); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    if (ui.auswahl >= 0 && ui.auswahl != null && R[ui.auswahl]?.besitz === 'eigen') this.plaetzeZeigen(g, z, ui.auswahl);
    // Schilder
    if (ui.schilder !== false) for (const i of this.reihe) this.schildRegion(g, z, i, ui);
    if (ui.pops) this.popsZeichnen(g, ui.pops, zeit);

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (st !== 'niedrig') this.partikel(g, zeit);
    const v = g.createRadialGradient(this.b / 2, this.h / 2, Math.min(this.b, this.h) * 0.35, this.b / 2, this.h / 2, Math.max(this.b, this.h) * 0.78);
    v.addColorStop(0, 'rgba(8,11,13,0)'); v.addColorStop(1, 'rgba(8,11,13,.5)');
    g.fillStyle = v; g.fillRect(0, 0, this.b, this.h);
  }

  // Schneeflocken im Winter, Laub im Herbst, feine Pollen im Frühling, Glühwürmchen im Sommer
  partikel(g, zeit) {
    const si = this.si, n = si === 3 ? 90 : si === 2 ? 34 : 22;
    for (let k = 0; k < n; k++) {
      const h1 = hash(k, 11, 3), h2 = hash(k, 12, 3), h3 = hash(k, 13, 3);
      if (si === 3) {
        const fall = 18 + h3 * 26, x = ((h1 * this.b + Math.sin(zeit * 0.6 + k) * 18) % this.b + this.b) % this.b, y = ((h2 * this.h + zeit * fall) % (this.h + 20)) - 10;
        g.fillStyle = `rgba(240,244,246,${0.35 + h3 * 0.45})`; g.beginPath(); g.arc(x, y, 1 + h3 * 1.8, 0, Math.PI * 2); g.fill();
      } else if (si === 2) {
        const fall = 22 + h3 * 20, x = ((h1 * this.b + zeit * (14 + h2 * 10) + Math.sin(zeit + k) * 30) % (this.b + 40)) - 20, y = ((h2 * this.h + zeit * fall) % (this.h + 20)) - 10;
        g.save(); g.translate(x, y); g.rotate(zeit * (1 + h3) + k);
        g.fillStyle = h3 < 0.5 ? 'rgba(201,130,64,.75)' : 'rgba(214,170,84,.7)'; g.beginPath(); g.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2); g.fill(); g.restore();
      } else if (si === 1) {
        const x = h1 * this.b + Math.sin(zeit * 0.5 + k) * 30, y = h2 * this.h + Math.cos(zeit * 0.4 + k * 2) * 20, a = 0.3 + 0.3 * Math.sin(zeit * 2 + k * 3);
        g.fillStyle = `rgba(246,222,150,${Math.max(0, a)})`; g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill();
      } else {
        const x = ((h1 * this.b + zeit * 10 + Math.sin(zeit + k) * 20) % this.b), y = h2 * this.h + Math.sin(zeit * 0.7 + k) * 15;
        g.fillStyle = 'rgba(232,236,220,.35)'; g.beginPath(); g.arc(x, y, 1.2, 0, Math.PI * 2); g.fill();
      }
    }
  }

  // ---------- Boden: alles Unbewegliche in einem Bild ----------
  // Gejittertes Gitter in einer Region (Weltkoordinaten, y ungestaucht), mit Mindestabstand zum Rand
  streuen(r, abstand, rand, seed) {
    const key = abstand + ':' + rand + ':' + seed;
    r._streu = r._streu || {};
    if (r._streu[key]) return r._streu[key];
    const [minX, minY, maxX, maxY] = rahmenVon(r);
    const pts = [], dy = abstand * 0.87;
    let zeile = 0;
    for (let gy = minY; gy <= maxY; gy += dy, zeile++) {
      for (let gx = minX + (zeile % 2) * abstand / 2; gx <= maxX; gx += abstand) {
        const ix = Math.round(gx * 10), iy = Math.round(gy * 10);
        const x = gx + (hash(ix, iy, seed) - 0.5) * abstand * 0.8, y = gy + (hash(iy, ix, seed + 1) - 0.5) * dy * 0.8;
        if (!punktInPoly(x, y, r.umriss)) continue;
        if (rand > 0 && randAbstand(x, y, r.umriss) < rand) continue;
        pts.push([x, y, hash(ix, iy, seed + 2)]);
      }
    }
    return (r._streu[key] = pts);
  }
  // Platz lassen für Bauplätze, Schild, besonderen Ort und Lager
  frei(r, x, y) {
    const sy = y * K;
    const zone = (cx, cy, b, oben, unten) => Math.abs(x - cx) < b && sy > cy * K - oben && sy < cy * K + unten;
    for (const q of r.plaetze) if (zone(q[0], q[1], 36, 26, 30)) return false;
    if (zone(r.x, r.y + r.rin * 0.7, 64, 20, 50)) return false;
    if (r.ort && zone(r.x + r.rin * 0.05, r.y + r.rin * 0.55, 42, 46, 24)) return false;
    if (r.lager && zone(r.x, r.y + r.rin * 0.1, 54, 36, 34)) return false;
    if (zone(r.x + r.rin * 0.35, r.y + r.rin * 0.3, 44, 30, 26)) return false;
    return true;
  }
  bodenRahmen() {
    const k = this.karte;
    if (k._rahmen) return k._rahmen;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const r of k.regionen) for (const [x, y] of r.umriss) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y * K); maxY = Math.max(maxY, y * K); }
    const pad = 130;
    return (k._rahmen = { x0: minX - pad, y0: minY - pad, b: maxX - minX + 2 * pad, h: maxY - minY + DICKE + 2 * pad });
  }
  // Liefert das Bodenbild; neu gezeichnet bei anderem Besitz, anderer Jahreszeit oder (nach dem Zoomen) anderer Schärfe
  boden(z, zeit) {
    const k = this.karte, st = this.stufe(), B = this.bodenRahmen();
    const stufen = st === 'niedrig' ? [1] : st === 'mittel' ? [1, 1.5, 2] : [1, 1.5, 2, 2.5, 3];
    const wunsch = this.cam.zoom * this.dpr;
    let s = stufen.find(v => v >= wunsch * 0.9) ?? stufen[stufen.length - 1];
    s = Math.min(s, Math.sqrt(9e6 / (B.b * B.h)));
    const sig = z.regionen.map(x => x.besitz[0]).join('') + this.si;
    const alt = k._boden;
    if (alt && alt.sig === sig && (alt.s === s || zeit - (this.zoomZeit || 0) < 0.35)) return alt;
    return (k._boden = this.bodenZeichnen(z, s, sig));
  }
  bodenZeichnen(z, s, sig) {
    const k = this.karte, B = this.bodenRahmen(), KR = k.regionen, R = z.regionen;
    const c = document.createElement('canvas');
    c.width = Math.ceil(B.b * s); c.height = Math.ceil(B.h * s);
    const g = c.getContext('2d');
    g.drawImage(this.meerSchicht(s), 0, 0);
    g.setTransform(s, 0, 0, s, -B.x0 * s, -B.y0 * s);
    g.lineJoin = 'round'; g.lineCap = 'round';
    // Klippen in Gesteinsschichten, oben ein heller Saum
    const schichten = [[DICKE, '#28261F'], [DICKE * 0.72, '#35312A'], [DICKE * 0.45, '#443E34'], [DICKE * 0.2, '#555043'], [3.2, this.si === 3 ? '#D3D9DA' : '#9E937A']];
    for (const [d, f] of schichten) { g.fillStyle = f; for (const r of KR) g.fill(pfadAus(r.umriss, d)); }
    // Flächen
    for (const i of this.reihe) this.flaeche(g, z, i);
    // Licht von oben links über der ganzen Insel
    const Rk = k.R, lg = g.createLinearGradient(-Rk, -Rk * K, Rk, Rk * K);
    lg.addColorStop(0, 'rgba(255,240,210,.08)'); lg.addColorStop(0.5, 'rgba(255,240,210,0)'); lg.addColorStop(1, 'rgba(0,0,0,.1)');
    g.fillStyle = lg; for (const i of this.reihe) g.fill(this.pfade[i]);
    // Grenzen und warmer Saum ums eigene Land
    g.strokeStyle = 'rgba(16,22,18,.45)'; g.lineWidth = 1.3; for (const i of this.reihe) g.stroke(this.pfade[i]);
    for (const i of this.reihe) {
      if (R[i].besitz !== 'eigen') continue;
      g.save(); g.clip(this.pfade[i]);
      g.strokeStyle = 'rgba(240,205,135,.13)'; g.lineWidth = 18; g.stroke(this.pfade[i]);
      g.strokeStyle = 'rgba(240,205,135,.5)'; g.lineWidth = 4.5; g.stroke(this.pfade[i]);
      g.restore();
    }
    // Bäume, Büsche und Felsen über alle Regionen hinweg von hinten nach vorn
    const dinge = [];
    for (const r of KR) if (R[r.id].besitz !== 'nebel') this.hochDeko(r, dinge);
    dinge.sort((a, b) => a[1] - b[1]);
    for (const [art, y, x, gr, h] of dinge) this.dingZeichnen(g, art, x, y, gr, h);
    // Wolkendecke über dem Unbekannten
    const offen = R.map((x, i) => x.besitz === 'nebel' && KR[i].nachbarn.some(j => R[j].besitz !== 'nebel'));
    for (const w of this.wolkenAlle) if (R[w.i].besitz === 'nebel') this.wolke(g, w.f, w.x, w.y * K, offen[w.i] ? 0.94 : 1);
    return { c, s, sig, x0: B.x0, y0: B.y0, b: B.b, h: B.h };
  }
  // Flaches Wasser und Gischt rund um die Insel (hängt nur von der Form ab)
  meerSchicht(s) {
    const k = this.karte, B = this.bodenRahmen();
    if (k._meer?.s === s) return k._meer.c;
    const W = Math.ceil(B.b * s), H = Math.ceil(B.h * s);
    const neu = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const form = neu(), fg = form.getContext('2d');
    fg.setTransform(s, 0, 0, s, -B.x0 * s, -B.y0 * s); fg.fillStyle = '#fff';
    for (let i = 0; i < k.regionen.length; i++) fg.fill(this.pfadeUnten[i]);
    const hof = (farbe, blur, wdh) => {
      const c = neu(), g = c.getContext('2d');
      g.shadowColor = farbe; g.shadowBlur = blur * s;
      for (let n = 0; n < wdh; n++) g.drawImage(form, 0, 0);
      g.shadowColor = 'transparent'; g.globalCompositeOperation = 'destination-out'; g.drawImage(form, 0, 0);
      return c;
    };
    const c = neu(), g = c.getContext('2d');
    if (this.stufe() !== 'niedrig') { g.globalAlpha = 0.6; g.drawImage(hof('#3A5B60', 120, 2), 0, 0); }
    g.globalAlpha = 0.5; g.drawImage(hof('#5F8A8A', 30, 2), 0, 0);
    g.globalAlpha = 0.75; g.drawImage(hof('#DCE7E2', 4, 2), 0, 0);
    k._meer = { s, c };
    return c;
  }
  bodenFarbe(r, typ = r.typ) {
    let basis = FARBE.boden[typ];
    const si = this.si;
    if (si === 0 && typ !== 'see') basis = mix(basis, [124, 170, 100], 0.14);
    if (si === 2) basis = typ === 'wiese' || typ === 'ufer' ? mix(basis, [172, 150, 86], 0.34) : typ === 'wald' ? mix(basis, [128, 100, 62], 0.24) : basis;
    if (si === 3) basis = typ === 'see' ? mix(basis, [150, 178, 188], 0.45) : mix(basis, [224, 229, 231], typ === 'wald' ? 0.5 : 0.62);
    return basis;
  }
  flaeche(g, z, i) {
    const r = this.karte.regionen[i], besitz = z.regionen[i].besitz, pf = this.pfade[i];
    g.save(); g.clip(pf);
    if (besitz === 'nebel') {
      g.fillStyle = '#313C43'; g.fill(pf);
      const [minX, minY, maxX, maxY] = rahmenVon(r);
      g.strokeStyle = 'rgba(200,215,222,.04)'; g.lineWidth = 1.2; g.beginPath();
      for (let x = minX - (maxY - minY); x < maxX; x += 9) { g.moveTo(x, minY * K); g.lineTo(x + (maxY - minY), maxY * K); }
      g.stroke();
      g.strokeStyle = 'rgba(8,12,14,.3)'; g.lineWidth = 16; g.stroke(pf);
      g.restore(); return;
    }
    let f = this.bodenFarbe(r, r.typ === 'see' ? 'ufer' : r.typ);
    if (besitz === 'bekannt') f = mix(mix(f, [128, 128, 124], 0.16), NACHT, 0.2);
    else f = mix(f, WARM, 0.04);
    g.fillStyle = css(f); g.fill(pf);
    // Flecken: der Boden ist nie ganz gleichmäßig
    for (const [x, y, h] of this.streuen(r, 30, 0, 13)) {
      const rr = 9 + h * 22;
      g.fillStyle = h > 0.5 ? css(mix(f, [255, 250, 228], 0.55), 0.07) : css(mix(f, [8, 12, 8], 0.5), 0.09);
      g.beginPath(); g.ellipse(x, y * K, rr, rr * K, 0, 0, Math.PI * 2); g.fill();
    }
    if (r.typ === 'wiese') this.gras(g, r, f, 1);
    else if (r.typ === 'wald') this.waldboden(g, r, f);
    else if (r.typ === 'fels') this.steinboden(g, r, f);
    else if (r.typ === 'see') this.see(g, r, f, besitz);
    // Schatten an den Rändern: jede Region liegt wie ein eigenes Stück Land da
    g.strokeStyle = 'rgba(10,14,12,.11)'; g.lineWidth = 22; g.stroke(pf);
    g.strokeStyle = 'rgba(10,14,12,.12)'; g.lineWidth = 7; g.stroke(pf);
    g.restore();
  }
  gras(g, r, f, dichte) {
    const si = this.si, dunkel = new Path2D(), hell = new Path2D(), bl = [];
    for (const [x, y0, h] of this.streuen(r, 12 / dichte, 2, 17)) {
      if (si === 3 && h < 0.55) continue;
      const y = y0 * K, gr = 0.8 + h * 0.6, p = h < 0.5 ? dunkel : hell;
      p.moveTo(x - 2.6 * gr, y - 3 * gr); p.lineTo(x, y); p.lineTo(x + 0.5, y - 4.6 * gr); p.moveTo(x, y); p.lineTo(x + 3 * gr, y - 3.2 * gr);
      if (si < 2 && h > 0.91) bl.push([x, y, h]);
    }
    g.lineWidth = 1.1;
    g.strokeStyle = si === 3 ? 'rgba(104,110,96,.7)' : css(mix(f, [18, 30, 16], 0.5), 0.6); g.stroke(dunkel);
    g.strokeStyle = si === 3 ? 'rgba(130,134,118,.55)' : css(mix(f, [236, 240, 200], 0.3), 0.55); g.stroke(hell);
    const farben = ['#ECE4CC', '#DBA8A2', '#E6CB74', '#C9B8DA'];
    for (const [x, y, h] of bl) {
      g.fillStyle = farben[Math.floor(h * 1000) % farben.length];
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + 3 + (k - 1) * 3, y - 3 - (k % 2) * 2, 1.35, 0, Math.PI * 2); g.fill(); }
    }
  }
  waldboden(g, r, f) {
    const a = new Path2D(), b = new Path2D();
    for (const [x, y0, h] of this.streuen(r, 9, 0, 19)) (h < 0.5 ? a : b).rect(x, y0 * K, 1.7, 1.2);
    g.fillStyle = css(mix(f, [8, 14, 8], 0.45), 0.5); g.fill(a);
    g.fillStyle = css(mix(f, [210, 214, 170], 0.3), 0.32); g.fill(b);
  }
  steinboden(g, r, f) {
    const hell = css(mix(f, [236, 232, 218], 0.24), 0.42), dunkel = css(mix(f, [18, 16, 12], 0.4), 0.55);
    for (const [x, y0, h] of this.streuen(r, 24, 4, 23)) {
      const y = y0 * K;
      if (h < 0.42) {
        const w = 7 + h * 16;
        g.fillStyle = hell; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.4, y - w * 0.34); g.lineTo(x + w * 0.7, y - w * 0.28); g.lineTo(x + w, y + w * 0.1); g.lineTo(x, y + w * 0.3); g.closePath(); g.fill();
      } else if (h < 0.66) {
        g.strokeStyle = dunkel; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x - 3, y - 2); g.lineTo(x + 2, y + 1); g.lineTo(x + 9, y - 1.5); g.stroke();
      } else {
        g.fillStyle = dunkel; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + k * 4 - 4, y + (k % 2) * 2, 1.9, 1.15, 0, 0, Math.PI * 2); g.fill(); }
      }
    }
  }
  see(g, r, f, besitz) {
    const si = this.si, cx = r.x, cy = r.y;
    const innen = r.umriss.map(([x, y]) => [cx + (x - cx) * 0.8, cy + (y - cy) * 0.8]);
    const wp = pfadAus(innen);
    this.gras(g, r, f, 0.8);
    let wasser = this.bodenFarbe(r, 'see');
    if (besitz === 'bekannt') wasser = mix(wasser, NACHT, 0.2);
    const v = g.createRadialGradient(cx, cy * K, 0, cx, cy * K, r.rin * 1.05);
    if (si === 3) { v.addColorStop(0, css(mix(wasser, [150, 175, 182], 0.2))); v.addColorStop(1, css(mix(wasser, [225, 233, 235], 0.4))); }
    else { v.addColorStop(0, css(mix(wasser, NACHT, 0.42))); v.addColorStop(1, css(mix(wasser, [168, 200, 196], 0.16))); }
    g.fillStyle = v; g.fill(wp);
    g.save(); g.clip(wp);
    g.strokeStyle = 'rgba(8,16,18,.18)'; g.lineWidth = 10; g.stroke(wp);
    if (si === 3) {
      g.strokeStyle = 'rgba(245,250,250,.45)'; g.lineWidth = 1;
      for (let k = 0; k < 5; k++) { const a = hash(r.id, k, 81) * 6.28, x = cx + Math.cos(a) * r.rin * 0.3, y = (cy + Math.sin(a) * r.rin * 0.3) * K; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y + 3); g.lineTo(x + 20, y - 2); g.stroke(); }
    }
    g.restore();
    g.strokeStyle = si === 3 ? 'rgba(244,248,248,.65)' : 'rgba(208,224,212,.38)'; g.lineWidth = 1.6; g.stroke(wp);
    // Seerosen
    if (si < 2) for (const [x, y0, h] of this.streuen(r, 28, r.rin * 0.4, 29)) {
      if (h > 0.4) continue;
      const y = y0 * K;
      g.fillStyle = '#5B7A54'; g.beginPath(); g.ellipse(x, y, 5, 2.4, 0, 0.35, Math.PI * 2); g.lineTo(x, y); g.fill();
      if (h < 0.12) { g.fillStyle = '#E6D2D0'; g.beginPath(); g.arc(x + 1, y - 1, 1.6, 0, Math.PI * 2); g.fill(); }
    }
    // Schilf am Ufer
    g.lineWidth = 1.2;
    g.strokeStyle = si === 3 ? '#8E8B79' : si === 2 ? '#A08E55' : '#6E8053';
    const n = innen.length, schritt = Math.max(1, Math.floor(n / 18));
    for (let k = 0; k < n; k += schritt) {
      if (hash(r.id, k, 33) < 0.5) continue;
      const [x, y0] = innen[k], y = y0 * K;
      if (!this.frei(r, x, y0)) continue;
      g.beginPath();
      for (let m = 0; m < 4; m++) { g.moveTo(x + m * 2.2 - 3, y + 1); g.lineTo(x + m * 2.2 - 3 + (m - 1.5) * 0.8, y - 7 - (m % 2) * 3.5); }
      g.stroke();
    }
  }
  hochDeko(r, dinge) {
    if (r.typ === 'wald') {
      for (const [x, y, h] of this.streuen(r, 16, 5, 37)) if (this.frei(r, x, y)) dinge.push([h < 0.28 ? 'laub' : 'nadel', y * K, x, 0.5 + h * 0.42, h]);
    } else if (r.typ === 'wiese') {
      for (const [x, y, h] of this.streuen(r, 38, 9, 43)) { if (h > 0.3 || !this.frei(r, x, y)) continue; dinge.push(h < 0.06 ? ['laub', y * K, x, 0.6, h] : ['busch', y * K, x, 0.7 + h * 1.1, h]); }
    } else if (r.typ === 'fels') {
      for (const [x, y, h] of this.streuen(r, 27, 7, 47)) { if (h > 0.6 || !this.frei(r, x, y)) continue; dinge.push(h < 0.07 ? ['nadel', y * K, x, 0.52, h] : ['fels', y * K, x, 5 + h * 17, h]); }
    } else if (r.typ === 'see') {
      for (const [x, y, h] of this.streuen(r, 40, 4, 53)) { if (h > 0.2 || randAbstand(x, y, r.umriss) > r.rin * 0.16 || !this.frei(r, x, y)) continue; dinge.push(['busch', y * K, x, 0.8 + h * 2, h]); }
    }
  }
  dingZeichnen(g, art, x, y, gr, h) {
    if (art === 'nadel') this.baum(g, x, y, gr, 0);
    else if (art === 'laub') this.laubbaum(g, x, y, gr, 0);
    else if (art === 'busch') this.busch(g, x, y, gr, h);
    else this.felsbrocken(g, x, y, gr, Math.round(h * 1e4));
  }
  busch(g, x, y, s, h) {
    const si = this.si;
    const [d, l] = si === 3 ? ['#6E6C62', '#E4E9EA'] : si === 2 ? (h < 0.15 ? ['#9E6E3A', '#C2904F'] : ['#857740', '#AA9757']) : si === 0 ? ['#5A7C4A', '#7D9F61'] : ['#526E47', '#708C59'];
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x + 2 * s, y + 0.5, 8 * s, 2.6 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = d;
    for (const [cx, cy, rr] of [[-4.6, -4, 4.6], [4.2, -4.2, 4.4], [0, -7.2, 5]]) { g.beginPath(); g.arc(x + cx * s, y + cy * s, rr * s, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = l;
    for (const [cx, cy, rr] of [[-5.4, -6, 2.3], [-1, -9.6, 2.6]]) { g.beginPath(); g.arc(x + cx * s, y + cy * s, rr * s, 0, Math.PI * 2); g.fill(); }
    if (si === 0 && h > 0.18) { g.fillStyle = '#EADCE0'; for (const [cx, cy] of [[3, -6], [-2, -4], [1, -9]]) { g.beginPath(); g.arc(x + cx * s, y + cy * s, 1.1 * s, 0, Math.PI * 2); g.fill(); } }
  }
  // Glitzern auf Seen und im Meer
  glitzern(g, z, zeit) {
    g.lineCap = 'round'; g.lineWidth = 1.3;
    for (const p of this.glitzerSee) {
      if (z.regionen[p.i].besitz === 'nebel') continue;
      const a = Math.max(0, Math.sin(zeit * 0.9 + p.ph)) ** 3;
      if (a < 0.03) continue;
      g.strokeStyle = `rgba(234,244,242,${a * 0.6})`; g.beginPath(); g.moveTo(p.x - p.l / 2, p.y); g.lineTo(p.x + p.l / 2, p.y); g.stroke();
    }
    for (const p of this.glitzerMeer) {
      const a = Math.max(0, Math.sin(zeit * 0.6 + p.ph)) ** 3;
      if (a < 0.03) continue;
      const x = p.x + Math.sin(zeit * 0.2 + p.ph) * 5;
      g.strokeStyle = `rgba(190,214,214,${a * 0.28})`; g.beginPath(); g.moveTo(x - p.l / 2, p.y); g.lineTo(x + p.l / 2, p.y); g.stroke();
    }
  }

  deko(g, z, i, zeit) {
    const r = this.karte.regionen[i], R = z.regionen[i];
    g.save();
    // Besonderer Ort
    if (R.ort) this.ort(g, r, R.ort, zeit);
    // Lager von Siedlern oder Räubern
    if (R.lager && R.besitz === 'bekannt') this.lager(g, r, R.lager, zeit);
    g.restore();
    // Gebäude und Leute
    if (R.besitz === 'eigen') {
      R.bauten.forEach((b, p) => { if (b) { const [x, y] = this.platzPos(i, p); this.gebaeude(g, z, i, b, x, y, zeit); } });
      if (R.mitgebracht) this.zelte(g, r.x + r.rin * 0.35, r.y * K + r.rin * 0.3 * K, false, zeit);
      this.leute(g, z, i, zeit);
    }
  }

  ort(g, r, ort, zeit) {
    const x = r.x + r.rin * 0.05, y = (r.y + r.rin * 0.55) * K;
    if (ort === 'eiche') { this.eiche(g, x, y, zeit); return; }
    if (ort === 'ruine') {
      g.fillStyle = '#7A766B';
      for (const [dx, dy, w, h] of [[-14, 0, 8, 16], [-4, 2, 7, 9], [6, 0, 8, 13], [-10, 4, 24, 4]]) g.fillRect(x + dx, y + dy - h, w, h);
      g.fillStyle = '#9A958A'; g.fillRect(x - 14, y - 16, 8, 2); g.fillRect(x + 6, y - 13, 8, 2);
      return;
    }
    if (ort === 'ader') {
      this.felsbrocken(g, x, y, 16);
      g.strokeStyle = 'rgba(236,204,140,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 10, y - 2); g.lineTo(x - 2, y - 8); g.lineTo(x + 4, y - 5); g.lineTo(x + 10, y - 11); g.stroke();
    }
    if (ort === 'quelle' || ort === 'fischgrund') {
      g.fillStyle = 'rgba(190,230,235,.35)';
      for (let k = 0; k < 5; k++) { const a = zeit * 0.9 + k * 1.25; g.beginPath(); g.arc(x + Math.cos(a) * 12, y - 4 + Math.sin(a) * 5, 2.2, 0, Math.PI * 2); g.fill(); }
      if (ort === 'quelle') { g.fillStyle = '#6E9AA6'; g.beginPath(); g.ellipse(x, y - 4, 10, 5, 0, 0, Math.PI * 2); g.fill(); }
    }
    // Funken über besonderen Orten
    for (let k = 0; k < 3; k++) {
      const ph = (zeit * 0.3 + hash(r.id, k)) % 1;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      g.fillStyle = '#F6DDA0'; g.beginPath(); g.arc(x + (hash(r.id, k, 2) - 0.5) * 30, y - 6 - ph * 30, 1.4, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  lager(g, r, lager, zeit) {
    const x = r.x, y = (r.y + r.rin * 0.1) * K;
    this.zelte(g, x, y, lager.art === 'raeuber', zeit);
  }
  zelte(g, x, y, raeuber, zeit) {
    const stoff = raeuber ? ['#5A4A48', '#4A3B39'] : ['#B8A98C', '#968872'];
    for (const [dx, dy, s] of [[-18, 0, 1], [14, -6, 0.85], [-2, 10, 0.9]]) {
      g.save(); g.translate(x + dx, y + dy); g.scale(s, s);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(3, 1, 15, 4, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(-13, 0); g.lineTo(0, -20); g.lineTo(13, 0); g.closePath(); g.fillStyle = stoff[0]; g.fill();
      g.beginPath(); g.moveTo(0, -20); g.lineTo(13, 0); g.lineTo(2, 0); g.closePath(); g.fillStyle = stoff[1]; g.fill();
      g.fillStyle = 'rgba(30,25,20,.6)'; g.beginPath(); g.moveTo(-3, 0); g.lineTo(0, -8); g.lineTo(3, 0); g.closePath(); g.fill();
      g.restore();
    }
    if (raeuber) { g.strokeStyle = '#3A302D'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + 26, y + 2); g.lineTo(x + 26, y - 26); g.stroke(); g.fillStyle = '#9C4F45'; g.beginPath(); g.moveTo(x + 26, y - 26); g.lineTo(x + 37, y - 23 + Math.sin(zeit * 3) * 1.5); g.lineTo(x + 26, y - 19); g.closePath(); g.fill(); }
    // kleines Feuer
    const fl = 1 + 0.15 * Math.sin(zeit * 9);
    g.fillStyle = '#E58F48'; g.beginPath(); g.ellipse(x + 2, y + 18, 3 * fl, 5 * fl, 0, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35; g.drawImage(this.glanz, x - 18, y, 40, 36); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  // Wolkendecke über unbekanntem Land; frisch erkundete Regionen lösen ihre Wolken langsam auf
  nebel(g, z, zeit, st) {
    const R = z.regionen;
    const jetzt = R.map(x => x.besitz);
    if (this.besitzVorher && this.besitzVorher.length === jetzt.length) jetzt.forEach((b, i) => { if (this.besitzVorher[i] === 'nebel' && b !== 'nebel') this.aufloesen.set(i, zeit); });
    this.besitzVorher = jetzt;
    // Die Wolkendecke selbst liegt im Bodenbild; hier nur Wolken, die sich gerade auflösen
    if (!this.aufloesen.size) return;
    this.wolkenAlle.forEach((w, n) => {
      const t0 = this.aufloesen.get(w.i);
      if (t0 == null || R[w.i].besitz === 'nebel') return;
      const t = Math.max(0, (zeit - t0) / 1.3 - hash(n, 3, 61) * 0.25);
      if (t >= 1) return;
      this.wolke(g, w.f, w.x, w.y * K - t * 26, 1 - t, 1 + t * 0.25);
    });
    for (const [i, t0] of this.aufloesen) if (zeit - t0 > 2) this.aufloesen.delete(i);
  }
  wolke(g, f, x, y, alpha, gross = 1) {
    g.save(); g.translate(x, y); g.scale(gross, gross);
    g.globalAlpha = alpha * 0.35; g.fillStyle = '#0B1013'; g.beginPath(); g.ellipse(f.w * 0.05, 5, f.w * 0.46, f.w * 0.085, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = alpha;
    g.translate(0, 3.5); g.fillStyle = '#58656C'; g.fill(f.p); g.translate(0, -3.5);
    g.fillStyle = '#8B979D'; g.fill(f.p);
    g.clip(f.p); g.fillStyle = '#AEB8BC'; g.fill(f.hell);
    g.restore();
  }

  licht(g, z, zeit) {
    g.globalCompositeOperation = 'lighter';
    z.regionen.forEach((R, i) => {
      if (R.besitz !== 'eigen') return;
      R.bauten.forEach((b, p) => {
        if (!b) return;
        const [x, y] = this.platzPos(i, p);
        if (b.typ === 'feuer') { const w = 150 * (1 + 0.04 * Math.sin(zeit * 6)); g.globalAlpha = 0.22; g.drawImage(this.glanz, x - w / 2, y - w * 0.42, w, w * 0.8); }
        else if (b.typ === 'huette' || b.typ === 'rathaus' || b.typ === 'markt') { g.globalAlpha = 0.13; g.drawImage(this.glanz, x - 45, y - 50, 90, 75); }
      });
    });
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  schildRegion(g, z, i, ui) {
    const r = this.karte.regionen[i], R = z.regionen[i];
    const neben = R.besitz === 'nebel' && r.nachbarn.some(j => z.regionen[j].besitz !== 'nebel');
    if (R.besitz === 'nebel' && !neben) return;
    let titel = R.besitz === 'nebel' ? 'Nebel' : r.name, unter = '';
    if (R.besitz === 'eigen') unter = `${R.bauten.filter(Boolean).length}/${R.bauten.length} Plätze`;
    else if (R.besitz === 'bekannt') unter = R.lager ? (R.lager.art === 'raeuber' ? 'Räuber' : `${R.lager.leute} Siedler`) : R.ort ? ORTE[R.ort].name : 'frei';
    else unter = 'unerkundet';
    const [x, y] = [r.x, (r.y + r.rin * 0.7) * K];
    const z1 = 1 / Math.max(0.6, this.cam.zoom);
    g.save(); g.translate(x, y); g.scale(z1, z1);
    const gold = R.besitz === 'eigen', rot = R.lager?.art === 'raeuber' && R.besitz === 'bekannt', hell = ui.auswahl === i;
    g.font = '700 13.5px Alegreya, Georgia, serif';
    const b1 = g.measureText(titel).width;
    g.font = '600 10.5px Figtree, system-ui, sans-serif';
    const b2 = g.measureText(unter).width;
    const b = Math.max(b1, b2) + 22, h = 34;
    g.globalAlpha = R.besitz === 'nebel' ? 0.75 : 0.95;
    g.fillStyle = 'rgba(18,23,25,.84)'; g.strokeStyle = hell ? 'rgba(255,248,230,.8)' : rot ? 'rgba(217,154,150,.6)' : gold ? 'rgba(235,199,126,.5)' : 'rgba(226,232,229,.16)'; g.lineWidth = 1;
    g.beginPath(); g.roundRect(-b / 2, -h / 2, b, h, 11); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#EDEBE4'; g.font = '700 13.5px Alegreya, Georgia, serif'; g.fillText(titel, 0, -6);
    g.fillStyle = rot ? FARBE.rose : gold ? FARBE.gold : '#9AA39F'; g.font = '600 10.5px Figtree, system-ui, sans-serif'; g.fillText(unter, 0, 8);
    g.restore();
  }

  popsZeichnen(g, pops, zeit) {
    const zz = 1 / this.cam.zoom;
    for (const p of pops) {
      const a = (zeit - p.t0) / 2.2;
      if (a < 0 || a > 1) continue;
      const [x, y] = p.p != null ? this.platzPos(p.i, p.p) : this.regionMitte(p.i);
      g.save(); g.translate(x + (p.dx || 0), y - 34 - a * 30); g.scale(zz, zz);
      g.globalAlpha = a < 0.12 ? a / 0.12 : 1 - Math.max(0, (a - 0.6) / 0.4);
      this.glyphe(g, p.res, 14, RES_FARBE[p.res] || '#EEE');
      const t = (p.v > 0 ? '+' : '') + Math.round(p.v);
      g.font = '700 14px Figtree, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = 'rgba(14,18,20,.8)'; g.strokeText(t, 10, 0.5);
      g.fillStyle = p.v < 0 ? '#E8B4B0' : '#F2EEE4'; g.fillText(t, 10, 0.5);
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // Leere Bauplätze einer Region (für die Auswahl)
  plaetzeZeigen(g, z, i) {
    z.regionen[i].bauten.forEach((b, p) => {
      if (b) return;
      const [x, y] = this.platzPos(i, p);
      g.strokeStyle = 'rgba(235,199,126,.55)'; g.setLineDash([3, 3]); g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(x, y, 16, 16 * K * 0.7, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    });
  }

  // Leute laufen zwischen den Gebäuden ihrer Region
  leute(g, z, i, zeit) {
    const R = z.regionen[i], ziele = [];
    R.bauten.forEach((b, p) => { if (b) ziele.push(this.platzPos(i, p)); });
    if (ziele.length < 1) return;
    let n = 0;
    R.bauten.forEach((b, p) => { n += this.arb?.soll.get(i + ':' + p) || 0; });
    n = Math.min(6, n + (R.bauten.some(b => b?.typ === 'feuer') ? 2 : 0));
    const [mx, my] = this.regionMitte(i);
    for (let k = 0; k < n; k++) {
      const a = ziele[k % ziele.length], b = ziele.length > 1 ? ziele[(k + 1) % ziele.length] : this.karte.regionen[i].typ === 'see' ? [a[0] - 22, a[1] - 2] : [mx, my + 14];
      const C = 9 + hash(i, k) * 6, u = (zeit + hash(i, k, 3) * C) % C, w = C / 2 - 1.5;
      let x, y, geht = false, dir = 1;
      if (u < w) { const t = u / w; x = a[0] + (b[0] - a[0]) * t; y = a[1] + 10 + (b[1] - a[1]) * t; geht = true; dir = b[0] >= a[0] ? 1 : -1; }
      else if (u < w + 1.5) { x = b[0]; y = b[1] + 10; }
      else if (u < 2 * w + 1.5) { const t = (u - w - 1.5) / w; x = b[0] + (a[0] - b[0]) * t; y = b[1] + 10 + (a[1] - b[1]) * t; geht = true; dir = a[0] >= b[0] ? 1 : -1; }
      else { x = a[0]; y = a[1] + 10; }
      const sw = geht ? Math.sin(zeit * 9 + k) : 0;
      g.save(); g.translate(x + (hash(i, k, 4) - 0.5) * 8, y); g.scale(dir * 0.9, 0.9);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 0.5, 5, 1.8, 0, 0, Math.PI * 2); g.fill();
      g.translate(0, geht ? -Math.abs(sw) * 1.8 : 0); g.rotate(sw * 0.06);
      g.fillStyle = FARBE.maentel[(i * 3 + k) % FARBE.maentel.length];
      g.beginPath(); g.moveTo(-3.6, 0); g.lineTo(-4.2, -7); g.quadraticCurveTo(-4.2, -11, 0, -11.5); g.quadraticCurveTo(4.2, -11, 4.2, -7); g.lineTo(3.6, 0); g.closePath(); g.fill();
      g.fillStyle = FARBE.koepfe; g.beginPath(); g.arc(0, -14.2, 3, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }

  // Kleine Symbole für Rohstoffe, mittig um (0, 0)
  glyphe(g, art, s, farbe) {
    const h = s / 2;
    g.save();
    if (art === 'muenzen') {
      g.fillStyle = farbe; g.beginPath(); g.arc(0, 0, h, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(80,58,20,.55)'; g.lineWidth = s * 0.1; g.beginPath(); g.arc(0, 0, h * 0.62, 0, Math.PI * 2); g.stroke();
    } else if (art === 'holz') {
      g.fillStyle = farbe; g.beginPath(); g.roundRect(-h, -h * 0.5, s, h, h * 0.5); g.fill();
      g.fillStyle = '#E6CBA3'; g.beginPath(); g.ellipse(h * 0.6, 0, h * 0.38, h * 0.48, 0, 0, Math.PI * 2); g.fill();
    } else if (art === 'stein') {
      g.fillStyle = farbe; g.beginPath(); g.moveTo(-h, h * 0.7); g.lineTo(-h * 0.5, -h * 0.5); g.lineTo(h * 0.3, -h * 0.8); g.lineTo(h, h * 0.7); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(h * 0.3, -h * 0.8); g.lineTo(h, h * 0.7); g.lineTo(0, h * 0.7); g.closePath(); g.fill();
    } else if (art === 'nahrung') {
      g.fillStyle = farbe;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(-h * 0.28, -h * 0.55 + k * h * 0.5, h * 0.26, h * 0.42, -0.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(h * 0.28, -h * 0.55 + k * h * 0.5, h * 0.26, h * 0.42, 0.5, 0, Math.PI * 2); g.fill(); }
      g.fillRect(-s * 0.05, -h * 0.4, s * 0.1, h * 1.4);
    } else if (art === 'leute') {
      g.fillStyle = farbe; g.beginPath(); g.arc(0, -h * 0.45, h * 0.38, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(-h * 0.7, h); g.quadraticCurveTo(-h * 0.7, 0, 0, 0); g.quadraticCurveTo(h * 0.7, 0, h * 0.7, h); g.closePath(); g.fill();
    } else if (art === 'kiste') {
      g.fillStyle = farbe; g.fillRect(-h, -h * 0.8, s, h * 1.6);
      g.strokeStyle = 'rgba(30,25,15,.6)'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(-h, -h * 0.8); g.lineTo(h, h * 0.8); g.moveTo(h, -h * 0.8); g.lineTo(-h, h * 0.8); g.stroke();
    }
    g.restore();
  }

  felsbrocken(g, px, py, s, seed = 0) {
    const a = 0.72 + hash(seed, 1, 71) * 0.42, sp = (hash(seed, 2, 71) - 0.5) * 0.3;
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(px + s * 0.25, py + 1, s * 1.1, s * 0.3, 0, 0, Math.PI * 2); g.fill();
    const L = [px - s, py], LO = [px - s * 0.72, py - s * a * 0.62], O = [px + s * (sp - 0.05), py - s * a], RO = [px + s * 0.68, py - s * a * 0.6], Rr = [px + s, py], M = [px + s * (0.12 + sp * 0.5), py - s * a * 0.42], U = [px + s * 0.18, py];
    const poly = pts => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    g.fillStyle = '#857F72'; poly([L, LO, O, RO, Rr]);
    g.fillStyle = '#625D54'; poly([M, RO, Rr, U]);
    g.fillStyle = this.si === 3 ? '#E2E7E8' : '#A39D8E'; poly([LO, O, RO, M]);
  }

  schneeKappe(g, punkte) {
    if (this.si !== 3) return;
    g.fillStyle = 'rgba(238,242,244,.92)'; g.beginPath(); punkte.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
  }

  baum(g, x, y, s, neig) {
    g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, 0, neig, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(4, 1, 14, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = FARBE.stamm; g.fillRect(-2.5, -8, 5, 9);
    const krone = () => { g.beginPath(); g.moveTo(0, -50); g.lineTo(12, -32); g.lineTo(7, -32); g.lineTo(17, -17); g.lineTo(10, -17); g.lineTo(20, -5); g.lineTo(-20, -5); g.lineTo(-10, -17); g.lineTo(-17, -17); g.lineTo(-7, -32); g.lineTo(-12, -32); g.closePath(); };
    krone(); g.fillStyle = FARBE.nadel; g.fill();
    g.beginPath(); g.moveTo(0, -50); g.lineTo(12, -32); g.lineTo(7, -32); g.lineTo(17, -17); g.lineTo(10, -17); g.lineTo(20, -5); g.lineTo(0, -5); g.closePath();
    g.fillStyle = FARBE.nadelLicht; g.fill();
    this.schneeKappe(g, [[0, -50], [9, -36], [3, -38], [-3, -36], [-9, -37]]);
    this.schneeKappe(g, [[-12, -31], [-7, -31], [0, -29], [12, -31], [14, -27], [-14, -27]]);
    g.restore();
  }

  laubbaum(g, x, y, s, neig) {
    g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, 0, neig, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(4, 1, 14, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = FARBE.stamm; g.fillRect(-2.5, -14, 5, 15);
    const herbst = this.si === 2, winter = this.si === 3;
    g.fillStyle = winter ? '#5E5A52' : herbst ? (x % 2 < 1 ? '#B8733A' : '#C99A48') : FARBE.laub;
    for (const [cx, cy, r] of [[-7, -24, 10], [7, -26, 10], [0, -34, 11], [0, -20, 9]]) { g.beginPath(); g.arc(cx, cy, winter ? r * 0.7 : r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = winter ? 'rgba(238,242,244,.92)' : herbst ? '#D9AE5E' : FARBE.laubLicht;
    for (const [cx, cy, r] of [[-6, -29, 6], [3, -37, 6]]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }

  eiche(g, x, y, zeit) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(4, 2, 26, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4A3A2C'; g.beginPath(); g.moveTo(-5, 0); g.lineTo(-3, -22); g.lineTo(3, -22); g.lineTo(6, 0); g.closePath(); g.fill();
    const n = Math.sin(zeit * 0.9) * 1.2;
    g.fillStyle = '#4F6B47';
    for (const [cx, cy, r] of [[-14, -30, 13], [14, -31, 13], [0, -42, 15], [-4, -28, 12], [8, -38, 12]]) { g.beginPath(); g.arc(cx + n, cy, r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#6B8A5B';
    for (const [cx, cy, r] of [[-10, -38, 7], [4, -48, 8]]) { g.beginPath(); g.arc(cx + n, cy, r, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }

  // ---------- Gebäude ----------
  // Haus von vorn mit Seitenwand: Breite, Wandhöhe, Farben, Fenster leuchten warm
  haus(g, b, h, wand, wandS, dach, dachS, fenster = 1, kamin = false) {
    g.fillStyle = 'rgba(0,0,0,.24)'; g.beginPath(); g.ellipse(5, 1, b * 0.72, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = wand; g.fillRect(-b / 2, -h, b, h);
    g.fillStyle = wandS; g.fillRect(b / 2 - b * 0.3, -h, b * 0.3, h);
    if (kamin) { g.fillStyle = '#6A6259'; g.fillRect(b * 0.12, -h - b * 0.5, 5, b * 0.32); }
    g.beginPath(); g.moveTo(-b / 2 - 5, -h + 2); g.lineTo(0, -h - b * 0.6); g.lineTo(b / 2 + 5, -h + 2); g.closePath(); g.fillStyle = dach; g.fill();
    g.beginPath(); g.moveTo(0, -h - b * 0.6); g.lineTo(b / 2 + 5, -h + 2); g.lineTo(0, -h + 2); g.closePath(); g.fillStyle = dachS; g.fill();
    if (this.si === 3) { g.fillStyle = 'rgba(236,240,242,.9)'; g.beginPath(); g.moveTo(-b / 2 - 5, -h + 2); g.lineTo(0, -h - b * 0.6); g.lineTo(b / 2 + 5, -h + 2); g.lineTo(b / 2 - 2, -h - 3); g.lineTo(0, -h - b * 0.45); g.lineTo(-b / 2 + 2, -h - 3); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1;
    for (let k = 1; k < 4; k++) { const yy = -h + 2 - b * 0.6 * k / 4; g.beginPath(); g.moveTo(-(b / 2 + 5) * (1 - k / 4), yy); g.lineTo((b / 2 + 5) * (1 - k / 4), yy); g.stroke(); }
    g.fillStyle = '#4A3A2E'; g.fillRect(-4, -11, 8, 11);
    for (let k = 0; k < fenster; k++) { g.fillStyle = FARBE.fenster; g.fillRect(-b / 2 + 4, -h + 5 + k * 11, 5, 5); }
  }

  rauch(g, x, y, zeit, seed) {
    for (let k = 0; k < 4; k++) {
      const ph = (zeit * 0.28 + k / 4 + seed) % 1;
      g.globalAlpha = (1 - ph) * 0.3;
      g.fillStyle = '#C8CDCC';
      g.beginPath(); g.arc(x + Math.sin(ph * 4 + seed * 9) * 4 + ph * 6, y - ph * 30, 2.5 + ph * 5, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  gebaeude(g, z, i, b, x, y, zeit) {
    const st = b.stufe || 1, alpha = g.globalAlpha;
    g.save(); g.translate(x, y + 4);
    switch (b.typ) {
      case 'feuer': {
        for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; g.fillStyle = k % 2 ? '#86887F' : '#9FA197'; g.beginPath(); g.ellipse(Math.cos(a) * 13, Math.sin(a) * 6.5 - 4, 4.5, 3, 0, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#5A4232'; g.save(); g.translate(0, -5); g.rotate(0.5); g.fillRect(-9, -2, 18, 4); g.rotate(-1); g.fillRect(-9, -2, 18, 4); g.restore();
        g.fillStyle = '#6E543F'; g.fillRect(-30, 2, 14, 4); g.fillRect(17, -12, 14, 4);
        const fl = 1 + 0.12 * Math.sin(zeit * 9) + 0.08 * Math.sin(zeit * 13.7);
        g.save(); g.translate(0, -6); g.scale(2 - fl, fl);
        g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(9, -10, 6, -2); g.quadraticCurveTo(0, 3, -6, -2); g.quadraticCurveTo(-9, -10, 0, -24); g.fillStyle = '#E58F48'; g.fill();
        g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(5, -6, 3, -1); g.quadraticCurveTo(0, 1, -3, -1); g.quadraticCurveTo(-5, -6, 0, -13); g.fillStyle = '#FFE2A8'; g.fill();
        g.restore();
        for (let k = 0; k < 5; k++) { const ph = (zeit * 0.6 + k / 5) % 1; g.globalAlpha = alpha * (1 - ph); g.fillStyle = '#FFD28A'; g.fillRect(Math.sin(ph * 6 + k) * 6, -24 - ph * 34, 1.6, 1.6); }
        g.globalAlpha = alpha;
        break;
      }
      case 'huette': {
        const bb = 30 + Math.min(st, 5) * 2, h = 18 + Math.min(st, 5) * 3;
        this.haus(g, bb, h, FARBE.wand, FARBE.wandS, FARBE.dach, FARBE.dachS, st >= 3 ? 2 : 1, true);
        this.rauch(g, bb * 0.12 + 2.5, -h - bb * 0.5, zeit, hash(i, x | 0));
        break;
      }
      case 'acker': {
        // Ein kleines Feld mit Furchen und Korn, je nach Jahreszeit
        const sz = saison(z).name, w = 46 + st * 4, h = 24 + st * 2;
        g.fillStyle = sz === 'Winter' ? '#8E8A7C' : '#9C8858';
        g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2 + 8, -h); g.lineTo(w / 2, -h); g.lineTo(w / 2 - 8, 0); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(70,56,30,.4)'; g.lineWidth = 2;
        for (let k = 1; k < 5; k++) { const t = k / 5; g.beginPath(); g.moveTo(-w / 2 + 8 * (1 - t) + 0, -h * t); g.lineTo(w / 2 - 8 * t, -h * t); g.stroke(); }
        if (sz !== 'Winter') for (let k = 0; k < 14; k++) {
          const px = -w / 2 + 10 + (hash(i, k) * (w - 20)), py = -h * (0.1 + hash(i, k, 2) * 0.85), sw = Math.sin(zeit * 1.6 + px * 0.1) * 1.2, hoch = sz === 'Frühling' ? 4 : 8;
          g.strokeStyle = sz === 'Herbst' ? '#D2AE5E' : '#9DB06A'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px + sw, py - hoch); g.stroke();
        }
        if (st >= 2) { g.strokeStyle = '#5A4636'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2 - 6, -h + 4); g.lineTo(w / 2 - 6, -h - 16); g.moveTo(w / 2 - 12, -h - 10); g.lineTo(w / 2, -h - 10); g.stroke(); g.fillStyle = '#C7A25E'; g.beginPath(); g.arc(w / 2 - 6, -h - 19, 3, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'fischer': {
        g.fillStyle = FARBE.holz; g.fillRect(-26, -6, 40, 8);
        g.fillStyle = FARBE.holzHell; for (let k = 0; k < 6; k++) g.fillRect(-25 + k * 7, -6, 1.5, 8);
        g.fillStyle = '#4A3B2E'; g.fillRect(-24, 2, 3, 6); g.fillRect(8, 2, 3, 6);
        const w = Math.sin(zeit * 1.4) * 1.5;
        g.fillStyle = '#6E4F39'; g.beginPath(); g.moveTo(14, 6 + w); g.lineTo(32, 6 + w); g.lineTo(28, 12 + w); g.lineTo(17, 12 + w); g.closePath(); g.fill();
        g.translate(-14, -6); this.haus(g, 20, 12, '#B59D79', '#8A765A', '#6A4C37', '#523A2A', 0);
        break;
      }
      case 'holz': {
        g.translate(4, 6);
        this.haus(g, 24, 15, '#B59D79', '#8A765A', '#6A4C37', '#523A2A');
        const n = Math.min(6, 2 + st);
        for (let k = 0; k < n; k++) { const px = 16 + (k % 3) * 7, py = -4 - Math.floor(k / 3) * 6; g.fillStyle = FARBE.holz; g.beginPath(); g.ellipse(px, py, 3.6, 3.2, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = FARBE.holzHell; g.beginPath(); g.ellipse(px, py, 1.6, 1.4, 0, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#6E543F'; g.fillRect(-26, -6, 9, 6); g.fillStyle = '#A88A64'; g.fillRect(-26, -7, 9, 2);
        g.strokeStyle = '#5A4636'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-21, -7); g.lineTo(-17, -15); g.stroke();
        g.fillStyle = '#9EA19A'; g.fillRect(-19, -17, 5, 3);
        break;
      }
      case 'stein': {
        g.translate(6, 2);
        g.fillStyle = FARBE.steinDunkel; g.fillRect(-4, -12, 10, 8);
        g.fillStyle = FARBE.steinHell; g.fillRect(-16, -8, 10, 8); g.fillRect(-6, -4, 10, 8); g.fillRect(6, -6, 10, 8);
        g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(-16, -1, 10, 1.5); g.fillRect(-6, 3, 10, 1.5); g.fillRect(6, 1, 10, 1.5);
        g.strokeStyle = '#5A4636'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(18, 2); g.lineTo(18, -30); g.lineTo(2, -26); g.stroke();
        g.strokeStyle = 'rgba(40,35,30,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(4, -26); g.lineTo(4, -16 + Math.sin(zeit) * 2); g.stroke();
        g.fillStyle = FARBE.steinHell; g.fillRect(1, -16 + Math.sin(zeit) * 2, 6, 4);
        if (st >= 3) { g.fillStyle = FARBE.steinHell; g.fillRect(-12, -16, 10, 8); }
        break;
      }
      case 'markt': {
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(4, 1, 26, 7, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#6E543F'; g.fillRect(-20, -22, 3, 22); g.fillRect(17, -22, 3, 22);
        g.fillStyle = '#8A6A4C'; g.fillRect(-20, -9, 40, 9);
        g.fillStyle = '#A3825E'; g.fillRect(-20, -11, 40, 3);
        for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#D9CCB0' : '#9C5B4B'; g.beginPath(); g.moveTo(-24 + k * 9.6, -22); g.lineTo(-24 + (k + 1) * 9.6, -22); g.lineTo(-24 + (k + 1) * 9.6 + 1, -30); g.lineTo(-24 + k * 9.6 + 1, -30); g.closePath(); g.fill(); }
        g.fillStyle = '#7E4A3D'; g.fillRect(-24, -23, 48, 2);
        g.fillStyle = '#DCC07E'; g.beginPath(); g.arc(-10, -13, 3, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(-5, -13, 3, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#B48A60'; g.fillRect(4, -16, 8, 5);
        g.fillStyle = '#A88A64'; g.fillRect(22, -8, 9, 8); g.fillStyle = '#C9B48E'; g.beginPath(); g.ellipse(-27, -4, 5, 6, 0, 0, Math.PI * 2); g.fill();
        break;
      }
      case 'lager': {
        this.haus(g, 40, 22, '#9A8264', '#78644B', '#5B5750', '#45433D', 0);
        g.fillStyle = '#5A4636'; g.fillRect(-7, -16, 14, 16);
        g.strokeStyle = '#7A664D'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-7, -16); g.lineTo(7, 0); g.moveTo(7, -16); g.lineTo(-7, 0); g.stroke();
        g.fillStyle = FARBE.holzHell; g.fillRect(-30, -9, 9, 9); g.fillRect(-26, -17, 8, 8);
        break;
      }
      case 'brunnen': {
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(3, 2, 18, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#7C776C'; g.beginPath(); g.ellipse(0, -2, 13, 6, 0, 0, Math.PI * 2); g.fill(); g.fillRect(-13, -8, 26, 6);
        g.fillStyle = '#9A9486'; g.beginPath(); g.ellipse(0, -8, 13, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#2E4A52'; g.beginPath(); g.ellipse(0, -8, 9, 3.8, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#5A4636'; g.fillRect(-12, -30, 3, 22); g.fillRect(9, -30, 3, 22);
        g.beginPath(); g.moveTo(-16, -28); g.lineTo(0, -38); g.lineTo(16, -28); g.closePath(); g.fillStyle = FARBE.dach; g.fill();
        g.beginPath(); g.moveTo(0, -38); g.lineTo(16, -28); g.lineTo(0, -28); g.closePath(); g.fillStyle = FARBE.dachS; g.fill();
        break;
      }
      case 'wachturm': {
        g.fillStyle = 'rgba(0,0,0,.24)'; g.beginPath(); g.ellipse(3, 1, 14, 5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#5A4636';
        g.save(); g.lineWidth = 3; g.strokeStyle = '#5A4636';
        g.beginPath(); g.moveTo(-9, 0); g.lineTo(-6, -40); g.moveTo(9, 0); g.lineTo(6, -40); g.moveTo(-8, -12); g.lineTo(8, -26); g.moveTo(8, -12); g.lineTo(-8, -26); g.stroke(); g.restore();
        g.fillStyle = '#8A6A4C'; g.fillRect(-11, -50, 22, 11);
        g.beginPath(); g.moveTo(-14, -49); g.lineTo(0, -62); g.lineTo(14, -49); g.closePath(); g.fillStyle = FARBE.dach; g.fill();
        g.fillStyle = FARBE.fenster; g.fillRect(-3, -47, 6, 5);
        break;
      }
      case 'rathaus': {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(4, 2, 32, 8, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#C9C0AC'; g.fillRect(-26, -24, 40, 24);
        g.fillStyle = '#9D9583'; g.fillRect(4, -24, 10, 24);
        g.beginPath(); g.moveTo(-30, -22); g.lineTo(-6, -38); g.lineTo(18, -22); g.closePath(); g.fillStyle = FARBE.schiefer; g.fill();
        g.beginPath(); g.moveTo(-6, -38); g.lineTo(18, -22); g.lineTo(-6, -22); g.closePath(); g.fillStyle = FARBE.schieferS; g.fill();
        g.fillStyle = '#BDB49F'; g.fillRect(12, -44, 14, 44);
        g.fillStyle = '#958D7B'; g.fillRect(21, -44, 5, 44);
        g.beginPath(); g.moveTo(10, -44); g.lineTo(19, -60); g.lineTo(28, -44); g.closePath(); g.fillStyle = FARBE.schiefer; g.fill();
        g.fillStyle = '#E7DDC6'; g.beginPath(); g.arc(19, -36, 4, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#4A3B2E'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(19, -60); g.lineTo(19, -72); g.stroke();
        g.fillStyle = FARBE.gold; g.beginPath(); g.moveTo(19, -72); g.lineTo(29, -69 + Math.sin(zeit * 3) * 1.5); g.lineTo(19, -66); g.closePath(); g.fill();
        g.fillStyle = '#4A3A2E'; g.fillRect(-12, -12, 8, 12);
        g.fillStyle = FARBE.fenster; g.fillRect(-22, -18, 5, 5); g.fillRect(-1, -18, 5, 5);
        break;
      }
    }
    g.restore();
    if (st > 1 && b.typ !== 'feuer') for (let k = 0; k < st - 1; k++) { g.fillStyle = FARBE.gold; g.beginPath(); g.arc(x - (st - 2) * 3.5 + k * 7, y + 10, 2, 0, Math.PI * 2); g.fill(); }
  }
}
