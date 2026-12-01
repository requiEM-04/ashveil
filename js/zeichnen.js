// Zeichnet die Insel schräg von oben auf ein Canvas: flache Hex-Felder, Gebäude, Leute, Nebel und das Irrlicht.
import { hash } from './hex.js?v=0.2.2';
import { GEBAEUDE } from './logik.js?v=0.2.2';

const S = 46;            // Radius eines Hex-Felds
const K = 0.6;           // Stauchung für die Schrägsicht
const SOCKEL = 20;       // Dicke der Felder
const SY = S * 0.866 * K;

export const FARBE = {
  wiese: '#80997A', wald: '#5C7560', acker: '#A69467', fels: '#7B776C', wasser: '#5E7D84',
  erde: ['#33322B', '#423F33', '#55513F'], stein: ['#3F3C35', '#504C43', '#625E53'], nebelSeite: ['#59605F', '#687170', '#79827F'],
  nebel: '#B4BEBE', baum: '#3D5646', baumLicht: '#58735C', stamm: '#5A4636', holz: '#8A6646', holzHell: '#A9825C',
  wand: '#D8CDB8', wandSchatten: '#A69D8B', dach: '#875D44', dachSchatten: '#6A4935', fenster: '#EDBD6A',
  steinHell: '#A39E91', steinDunkel: '#6E6A60', licht: '#F2C877', rose: '#CF8E8E', salbei: '#9CC2AE',
  koepfe: '#E6D6C2', maentel: ['#6E5B48', '#5B6B74', '#7A6A5A', '#5E6E5A', '#6D5F6E', '#77684B'],
};

const pos = (q, r) => [S * 1.5 * q, S * 1.7320508 * (r + q / 2) * K];
const ECKEN = [0, 1, 2, 3, 4, 5].map(k => [S * Math.cos(k * Math.PI / 3), S * Math.sin(k * Math.PI / 3) * K]);

function mischen(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const m = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}
const heller = (c, t) => mischen(c, '#FFFFFF', t);
const dunkler = (c, t) => mischen(c, '#000000', t);

function sprite(groesse, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = groesse;
  const g = c.getContext('2d'), v = g.createRadialGradient(groesse / 2, groesse / 2, 0, groesse / 2, groesse / 2, groesse / 2);
  for (const [o, f] of stops) v.addColorStop(o, f);
  g.fillStyle = v; g.fillRect(0, 0, groesse, groesse);
  return c;
}

export class Zeichner {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.dpr = 1; this.b = 0; this.h = 0;
    this.nebelSprite = sprite(128, [[0, 'rgba(206,214,211,.72)'], [0.45, 'rgba(196,205,202,.38)'], [1, 'rgba(190,200,197,0)']]);
    this.glanz = sprite(128, [[0, 'rgba(255,240,205,.95)'], [0.18, 'rgba(242,200,119,.55)'], [0.5, 'rgba(242,200,119,.14)'], [1, 'rgba(242,200,119,0)']]);
    this.spur = [];
    this.irrlicht = null;
    this.z = null;
  }

  groesse() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const b = this.c.clientWidth, h = this.c.clientHeight;
    if (b !== this.b || h !== this.h || dpr !== this.dpr) {
      this.b = b; this.h = h; this.dpr = dpr;
      this.c.width = Math.round(b * dpr); this.c.height = Math.round(h * dpr);
    }
  }

  setzen(z) {
    this.z = z;
    this.selbstBewegt = false;
    this.reihe = z.felder.map((f, i) => i).sort((a, b) => {
      const pa = pos(z.felder[a].q, z.felder[a].r), pb = pos(z.felder[b].q, z.felder[b].r);
      return pa[1] - pb[1] || pa[0] - pb[0];
    });
    this.einpassen();
  }

  // Kamera auf das Gelichtete (plus etwas Nebel drumherum) ausrichten
  einpassen(rand = this.rand || { oben: 90, unten: 150, seite: 40 }, sanft = false) {
    if (!this.z) return;
    this.rand = rand;
    this.groesse();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const f of this.z.felder) {
      if (f.nebel && !this.z.felder.some(g => !g.nebel && Math.abs(g.q - f.q) <= 1 && Math.abs(g.r - f.r) <= 1 && Math.abs(g.q + g.r - f.q - f.r) <= 1)) continue;
      const [x, y] = pos(f.q, f.r);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const breite = Math.max(maxX - minX + 3 * S, 10 * S), hoehe = Math.max(maxY - minY + 3 * SY + SOCKEL + 30, 7 * S);
    const zb = (this.b - 2 * rand.seite) / breite, zh = (this.h - rand.oben - rand.unten) / hoehe;
    const zoom = Math.max(0.4, Math.min(1.35, Math.min(zb, zh)));
    const ziel = { zoom, x: (minX + maxX) / 2, y: (minY + maxY) / 2 + 10 - (rand.oben - rand.unten) / 2 / zoom };
    if (sanft) this.kameraZiel = ziel;
    else { Object.assign(this.cam, ziel); this.kameraZiel = null; }
  }
  // Nach dem Lichten: Kamera gleitet mit, solange der Spieler sie nicht selbst bewegt hat
  nachfuehren() { if (!this.selbstBewegt) this.einpassen(this.rand, true); }

  zoomen(faktor, sx, sy) {
    this.selbstBewegt = true; this.kameraZiel = null;
    const [wx, wy] = this.welt(sx, sy);
    this.cam.zoom = Math.max(0.35, Math.min(2.6, this.cam.zoom * faktor));
    const [nx, ny] = this.welt(sx, sy);
    this.cam.x += wx - nx; this.cam.y += wy - ny;
  }
  schieben(dx, dy) { this.selbstBewegt = true; this.kameraZiel = null; this.cam.x -= dx / this.cam.zoom; this.cam.y -= dy / this.cam.zoom; }
  welt(sx, sy) { return [(sx - this.b / 2) / this.cam.zoom + this.cam.x, (sy - this.h / 2) / this.cam.zoom + this.cam.y]; }
  schirm(wx, wy) { return [(wx - this.cam.x) * this.cam.zoom + this.b / 2, (wy - this.cam.y) * this.cam.zoom + this.h / 2]; }

  tiefe(f) { return !f.nebel && f.typ === 'wasser' ? 4 : 0; }
  feldMitte(i) {
    const f = this.z.felder[i], [x, y] = pos(f.q, f.r);
    return [x, y + this.tiefe(f)];
  }

  feldUnter(sx, sy) {
    if (!this.z) return -1;
    const [wx, wy] = this.welt(sx, sy);
    for (let k = this.reihe.length - 1; k >= 0; k--) {
      const i = this.reihe[k], [cx, cy] = this.feldMitte(i);
      const dx = Math.abs(wx - cx), dy = Math.abs(wy - cy) / K;
      if (dy <= S * 0.866 && 1.7320508 * dx + dy <= 1.7320508 * S) return i;
    }
    for (let k = this.reihe.length - 1; k >= 0; k--) {
      const i = this.reihe[k], [cx, cy] = this.feldMitte(i);
      if (Math.abs(wx - cx) <= S && wy >= cy && wy <= cy + SY + SOCKEL) return i;
    }
    return -1;
  }

  // ---------- Bild ----------
  // ui: { hover, markiert, modus: { art: 'lichten'|'bauen', typ, gueltig(i) }, zeiger, effekte, ziele }
  zeichnen(z, zeit, ui = {}) {
    this.groesse();
    const g = this.ctx, F = z.felder;
    if (z !== this.z) this.setzen(z);
    const t = z.t + (z.rest || 0);
    if (this.kameraZiel) {
      const k = 0.06, Z = this.kameraZiel;
      this.cam.x += (Z.x - this.cam.x) * k; this.cam.y += (Z.y - this.cam.y) * k; this.cam.zoom += (Z.zoom - this.cam.zoom) * k;
      if (Math.abs(Z.zoom - this.cam.zoom) < 0.002 && Math.abs(Z.x - this.cam.x) < 0.5) this.kameraZiel = null;
    }

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const himmel = g.createRadialGradient(this.b * 0.55, this.h * 0.38, 0, this.b * 0.55, this.h * 0.45, Math.max(this.b, this.h) * 0.8);
    himmel.addColorStop(0, '#2B3433'); himmel.addColorStop(0.55, '#1C2223'); himmel.addColorStop(1, '#121617');
    g.fillStyle = himmel; g.fillRect(0, 0, this.b, this.h);
    this.nebelbaenke(g, zeit, 0);

    g.setTransform(this.dpr * this.cam.zoom, 0, 0, this.dpr * this.cam.zoom, this.dpr * (this.b / 2 - this.cam.x * this.cam.zoom), this.dpr * (this.h / 2 - this.cam.y * this.cam.zoom));
    this.unterseite(g, z);
    for (const i of this.reihe) this.feld(g, z, i, t, zeit, ui);
    this.leute(g, z, t);
    // Nebel über allem, was im Nebel liegt; Funde glimmen durch
    for (const i of this.reihe) {
      const f = F[i];
      if (!f.nebel) continue;
      const [x, y] = this.feldMitte(i);
      for (let k = 0; k < 3; k++) {
        const ph = hash(f.q, f.r, k) * 6.28, gr = S * (1.9 + k * 0.45);
        g.globalAlpha = 0.5 - k * 0.07;
        g.drawImage(this.nebelSprite, x - gr / 2 + Math.sin(zeit * 0.18 + ph) * 12, y - gr * 0.42 - 6 - k * 9 + Math.cos(zeit * 0.13 + ph) * 6, gr, gr * 0.72);
      }
      if (f.fund) {
        g.globalAlpha = 0.35 + 0.25 * Math.sin(zeit * 2 + f.q);
        g.drawImage(this.glanz, x - 14, y - 22, 28, 28);
      }
    }
    g.globalAlpha = 1;
    // Bau- oder Lichtmodus: gültige Felder hervorheben
    if (ui.modus) {
      for (const i of this.reihe) {
        if (!ui.modus.gueltig(i)) continue;
        const [x, y] = this.feldMitte(i);
        this.polygon(g, x, y);
        g.strokeStyle = FARBE.licht; g.globalAlpha = 0.35 + 0.15 * Math.sin(zeit * 3); g.lineWidth = 2 / this.cam.zoom; g.stroke();
      }
      g.globalAlpha = 1;
    }
    for (const i of (ui.ziele || [])) {
      const [x, y] = this.feldMitte(i), s = Math.sin(zeit * 3);
      g.fillStyle = FARBE.licht; g.globalAlpha = 0.8;
      g.beginPath(); g.moveTo(x, y - 30 + s * 4); g.lineTo(x + 8, y - 44 + s * 4); g.lineTo(x - 8, y - 44 + s * 4); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    if (ui.hover >= 0 && ui.hover != null) {
      const farbe = ui.vorschau ? (ui.vorschau.ok ? FARBE.licht : FARBE.rose) : 'rgba(236,240,236,.75)';
      this.umriss(g, ui.hover, farbe, 2.5);
      // Geisterbild beim Bauen
      if (ui.modus?.art === 'bauen' && ui.vorschau?.ok) {
        const [x, y] = this.feldMitte(ui.hover);
        g.globalAlpha = 0.55; this.gebaeude(g, z, { ...F[ui.hover], bau: ui.modus.typ, stufe: 1, baut: -9 }, x, y, t, zeit); g.globalAlpha = 1;
      }
    }
    if (ui.markiert >= 0 && ui.markiert != null && ui.markiert !== ui.hover) this.umriss(g, ui.markiert, 'rgba(236,240,236,.55)', 2);
    for (const e of (ui.effekte || [])) {
      const a = (zeit - e.t0) / 0.9;
      if (a < 0 || a > 1) continue;
      const [x, y] = this.feldMitte(e.i), gr = S * (1.5 + a * 3);
      g.globalAlpha = (1 - a) * 0.9;
      g.drawImage(this.glanz, x - gr / 2, y - gr / 2, gr, gr);
    }
    g.globalAlpha = 1;

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.nebelbaenke(g, zeit, 1);
    this.irrlichtZeichnen(g, z, zeit, ui);
  }

  nebelbaenke(g, zeit, vorn) {
    const n = vorn ? 5 : 4;
    for (let k = 0; k < n; k++) {
      const ph = hash(k, vorn, 9);
      const w = this.b * (0.5 + ph * 0.5), hh = this.h * (vorn ? 0.22 : 0.3);
      const x = ((ph * this.b * 2 + zeit * (8 + ph * 10)) % (this.b + w)) - w;
      const y = vorn ? this.h - hh * (0.55 + ph * 0.4) : this.h * (0.25 + ph * 0.5);
      g.globalAlpha = vorn ? 0.32 : 0.16;
      g.drawImage(this.nebelSprite, x, y, w, hh);
    }
    g.globalAlpha = 1;
  }

  unterseite(g, z) {
    const R = z.R, rx = (R * 1.5 + 1) * S, ry = (R + 0.5) * 1.7320508 * S * K;
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = Math.PI * k / 24, x = rx * Math.cos(a), y = ry * Math.sin(a) * 0.98 + SOCKEL;
      k ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    for (let k = 24; k >= 0; k--) {
      const u = k / 24 * 2 - 1, x = u * rx * 0.92;
      const tief = ry * 0.9 + (1 - u * u) * ry * 1.4 + (hash(k, z.seed % 1000, 3) - 0.5) * 50;
      g.lineTo(x, ry * Math.sqrt(Math.max(0, 1 - u * u)) * 0.6 + tief * (1 - Math.abs(u) * 0.4));
    }
    g.closePath();
    const v = g.createLinearGradient(0, 0, 0, ry * 3.2);
    v.addColorStop(0, '#302F28'); v.addColorStop(0.35, '#22231D'); v.addColorStop(0.8, 'rgba(24,28,27,0)');
    g.fillStyle = v; g.fill();
  }

  polygon(g, x, y) {
    g.beginPath();
    ECKEN.forEach(([ex, ey], k) => (k ? g.lineTo(x + ex, y + ey) : g.moveTo(x + ex, y + ey)));
    g.closePath();
  }
  umriss(g, i, farbe, breite) {
    const [x, y] = this.feldMitte(i);
    this.polygon(g, x, y);
    g.strokeStyle = farbe; g.lineWidth = breite / this.cam.zoom; g.stroke();
  }

  feld(g, z, i, t, zeit, ui) {
    const f = z.felder[i], [x, y] = this.feldMitte(i), tief = SOCKEL - this.tiefe(f);
    const seite = f.nebel ? FARBE.nebelSeite : f.typ === 'fels' ? FARBE.stein : FARBE.erde;
    const flaeche = (a, b, farbe) => {
      g.beginPath();
      g.moveTo(x + ECKEN[a][0], y + ECKEN[a][1]); g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1]);
      g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1] + tief); g.lineTo(x + ECKEN[a][0], y + ECKEN[a][1] + tief);
      g.closePath(); g.fillStyle = farbe; g.fill();
    };
    if (f.nebel) {
      g.globalAlpha = 0.4;
      flaeche(3, 2, seite[0]); flaeche(2, 1, seite[1]); flaeche(1, 0, seite[2]);
      this.polygon(g, x, y); g.fillStyle = FARBE.nebel; g.globalAlpha = 0.3; g.fill();
      g.strokeStyle = 'rgba(220,228,225,.10)'; g.lineWidth = 1; g.globalAlpha = 1; g.stroke();
      return;
    }
    flaeche(3, 2, seite[0]); flaeche(2, 1, seite[1]); flaeche(1, 0, seite[2]);
    this.polygon(g, x, y);
    const basis = f.bau === 'acker' ? FARBE.acker : FARBE[f.typ] || FARBE.wiese;
    const v = (hash(f.q, f.r) - 0.5) * 0.08;
    g.fillStyle = v >= 0 ? heller(basis, v) : dunkler(basis, -v);
    g.fill();
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x + ECKEN[3][0], y + ECKEN[3][1]); g.lineTo(x + ECKEN[4][0], y + ECKEN[4][1]); g.lineTo(x + ECKEN[5][0], y + ECKEN[5][1]); g.lineTo(x + ECKEN[0][0], y + ECKEN[0][1]);
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.stroke();
    g.beginPath(); g.moveTo(x + ECKEN[3][0], y + ECKEN[3][1]); g.lineTo(x + ECKEN[2][0], y + ECKEN[2][1]); g.lineTo(x + ECKEN[1][0], y + ECKEN[1][1]); g.lineTo(x + ECKEN[0][0], y + ECKEN[0][1]);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.stroke();
    const frisch = Math.max(f.licht ?? -9, f.baut ?? -9);
    if (t - frisch < 1.2) { g.globalAlpha = (1 - (t - frisch) / 1.2) * 0.35; this.polygon(g, x, y); g.fillStyle = FARBE.licht; g.fill(); g.globalAlpha = 1; }
    this.gelaende(g, f, x, y, t, zeit);
    if (f.bau) this.gebaeude(g, z, f, x, y, t, zeit);
  }

  gelaende(g, f, x, y, t, zeit) {
    const hz = (k) => hash(f.q * 7 + k, f.r * 13 - k, 5);
    if (f.bau === 'acker') {
      g.save(); this.polygon(g, x, y); g.clip();
      g.strokeStyle = dunkler(FARBE.acker, 0.2); g.lineWidth = 3;
      for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(x - S + k * 12, y + SY); g.lineTo(x + k * 12 + S * 0.4, y - SY); g.stroke(); }
      g.fillStyle = heller(FARBE.acker, 0.25);
      for (let k = 0; k < 16; k++) { const px = x + (hz(k) - 0.5) * S * 1.3, py = y + (hz(k + 20) - 0.5) * SY * 1.5; g.fillRect(px, py - 4, 2.2, 4); }
      g.restore();
      return;
    }
    if (f.typ === 'wiese') {
      if (f.bau) return;
      g.strokeStyle = dunkler(FARBE.wiese, 0.22); g.lineWidth = 1.4;
      for (let k = 0; k < 5; k++) {
        const px = x + (hz(k) - 0.5) * S * 1.1, py = y + (hz(k + 9) - 0.5) * SY * 1.3;
        g.beginPath(); g.moveTo(px - 3, py - 4); g.lineTo(px, py); g.lineTo(px + 3, py - 5); g.stroke();
      }
    } else if (f.typ === 'wasser') {
      g.save(); this.polygon(g, x, y); g.clip();
      g.strokeStyle = 'rgba(210,228,228,.32)'; g.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) {
        const ph = (zeit * 0.25 + hz(k)) % 1, px = x + (hz(k + 3) - 0.5) * S, py = y + (hz(k + 6) - 0.5) * SY;
        g.globalAlpha = Math.sin(ph * Math.PI); g.beginPath(); g.ellipse(px, py, 6 + ph * 14, (6 + ph * 14) * K, 0, 0, Math.PI * 2); g.stroke();
      }
      g.restore(); g.globalAlpha = 1;
    } else if (f.typ === 'fels') {
      const n = f.bau ? 1 : 3;
      for (let k = 0; k < n; k++) {
        const px = x + (f.bau ? -24 : (hz(k) - 0.5) * S * 0.9), py = y + (f.bau ? -4 : (hz(k + 4) - 0.5) * SY), s = 8 + hz(k + 8) * 9;
        this.felsbrocken(g, px, py, s);
      }
    } else if (f.typ === 'wald') {
      const plaetze = f.bau ? [[-22, -8], [20, -12]] : [[-14, -6], [12, -10], [0, 8]];
      for (let k = 0; k < plaetze.length; k++) this.baum(g, x + plaetze[k][0] + (hz(k) - 0.5) * 6, y + plaetze[k][1], 0.85 + hz(k + 3) * 0.3, Math.sin(zeit * 1.1 + hz(k) * 6) * 0.04);
    }
  }

  felsbrocken(g, px, py, s) {
    g.beginPath(); g.moveTo(px - s, py + 2); g.lineTo(px - s * 0.4, py - s * 0.9); g.lineTo(px + s * 0.5, py - s * 0.7); g.lineTo(px + s, py + 2); g.closePath();
    g.fillStyle = '#968F80'; g.fill();
    g.beginPath(); g.moveTo(px + s * 0.05, py - s * 0.8); g.lineTo(px + s * 0.5, py - s * 0.7); g.lineTo(px + s, py + 2); g.lineTo(px + s * 0.1, py + 2); g.closePath();
    g.fillStyle = '#69645A'; g.fill();
  }

  baum(g, x, y, s, neig) {
    g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, 0, neig, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(4, 1, 15, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = FARBE.stamm; g.fillRect(-2.5, -8, 5, 9);
    g.beginPath(); g.moveTo(0, -52); g.lineTo(13, -31); g.lineTo(7, -31); g.lineTo(18, -15); g.lineTo(10, -15); g.lineTo(21, -4); g.lineTo(-21, -4); g.lineTo(-10, -15); g.lineTo(-18, -15); g.lineTo(-7, -31); g.lineTo(-13, -31); g.closePath();
    g.fillStyle = FARBE.baum; g.fill();
    g.beginPath(); g.moveTo(0, -52); g.lineTo(13, -31); g.lineTo(7, -31); g.lineTo(18, -15); g.lineTo(10, -15); g.lineTo(21, -4); g.lineTo(0, -4); g.closePath();
    g.fillStyle = FARBE.baumLicht; g.fill();
    g.restore();
  }

  // Ein kleines Haus: Breite, Wandhöhe, Farben, Fenster
  haus(g, b, h, wand, wandS, dach, dachS, fenster = 1) {
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(4, 1, b * 0.7, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = wand; g.fillRect(-b / 2, -h, b, h);
    g.fillStyle = wandS; g.fillRect(b / 2 - b * 0.28, -h, b * 0.28, h);
    g.beginPath(); g.moveTo(-b / 2 - 5, -h + 2); g.lineTo(0, -h - b * 0.6); g.lineTo(b / 2 + 5, -h + 2); g.closePath(); g.fillStyle = dach; g.fill();
    g.beginPath(); g.moveTo(0, -h - b * 0.6); g.lineTo(b / 2 + 5, -h + 2); g.lineTo(0, -h + 2); g.closePath(); g.fillStyle = dachS; g.fill();
    g.fillStyle = dachS; g.fillRect(-4, -10, 8, 10);
    for (let k = 0; k < fenster; k++) { g.fillStyle = FARBE.fenster; g.fillRect(-b / 2 + 4, -h + 5 + k * 12, 5, 5); }
  }

  gebaeude(g, z, f, x, y, t, zeit) {
    const s = Math.min(1, (t - (f.baut ?? -9)) / 0.6);
    if (s <= 0) return;
    const e = s < 1 ? 1 + Math.sin(s * Math.PI) * 0.12 : 1;
    const st = f.stufe || 1;
    g.save(); g.translate(x, y + 4); g.scale(Math.min(1, s * 1.4) * e, Math.min(1, s * 1.2) * e);
    switch (f.bau) {
      case 'feuer': {
        g.globalAlpha *= 0.6 + 0.1 * Math.sin(zeit * 6); g.drawImage(this.glanz, -50 - st * 6, -50 - st * 3, 100 + st * 12, 70 + st * 6); g.globalAlpha = 1;
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.fillStyle = k % 2 ? '#8E9089' : '#A3A59D'; g.beginPath(); g.ellipse(Math.cos(a) * 12, Math.sin(a) * 6 - 4, 4.5, 3, 0, 0, Math.PI * 2); g.fill(); }
        const fl = (1 + 0.12 * Math.sin(zeit * 9) + 0.08 * Math.sin(zeit * 13.7)) * (1 + (st - 1) * 0.08);
        g.translate(0, -4); g.scale(2 - fl, fl);
        g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(9, -10, 6, -2); g.quadraticCurveTo(0, 3, -6, -2); g.quadraticCurveTo(-9, -10, 0, -24); g.fillStyle = '#E79B4F'; g.fill();
        g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(5, -6, 3, -1); g.quadraticCurveTo(0, 1, -3, -1); g.quadraticCurveTo(-5, -6, 0, -13); g.fillStyle = '#FFE2A8'; g.fill();
        break;
      }
      case 'huette':
        this.haus(g, 30 + Math.min(st, 5) * 1.5, 18 + Math.min(st, 6) * 2.5, FARBE.wand, FARBE.wandSchatten, FARBE.dach, FARBE.dachSchatten, st >= 4 ? 2 : 1);
        break;
      case 'holz': {
        // Hütte des Holzfällers mit Holzstapel
        g.translate(4, 6);
        this.haus(g, 24, 15, '#B9A27F', '#8E7A5E', '#6E4F39', '#563D2C');
        g.fillStyle = FARBE.holz;
        const n = Math.min(6, 2 + st);
        for (let k = 0; k < n; k++) { const px = 16 + (k % 3) * 7, py = -4 - Math.floor(k / 3) * 6; g.beginPath(); g.ellipse(px, py, 3.6, 3.2, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = FARBE.holzHell; g.beginPath(); g.ellipse(px, py, 1.6, 1.4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = FARBE.holz; }
        break;
      }
      case 'acker': {
        // Vogelscheuche ab Stufe 2, sonst nur das Feld
        if (st >= 2) { g.strokeStyle = '#5A4636'; g.lineWidth = 2; g.beginPath(); g.moveTo(16, 0); g.lineTo(16, -22); g.moveTo(9, -16); g.lineTo(23, -16); g.stroke(); g.fillStyle = '#C7A25E'; g.beginPath(); g.arc(16, -25, 3.5, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'stein': {
        g.translate(6, 2);
        g.fillStyle = FARBE.steinDunkel; g.fillRect(-4, -12, 10, 8);
        g.fillStyle = FARBE.steinHell; g.fillRect(-16, -8, 10, 8); g.fillRect(-6, -4, 10, 8); g.fillRect(6, -6, 10, 8);
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-16, -1, 10, 1.5); g.fillRect(-6, 3, 10, 1.5); g.fillRect(6, 1, 10, 1.5);
        g.strokeStyle = '#5A4636'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, -10); g.lineTo(22, -22); g.stroke();
        g.strokeStyle = '#9EA19A'; g.beginPath(); g.moveTo(17, -23); g.lineTo(26, -19); g.stroke();
        if (st >= 3) { g.fillStyle = FARBE.steinHell; g.fillRect(-12, -16, 10, 8); }
        break;
      }
      case 'steg': {
        g.fillStyle = FARBE.holz;
        g.fillRect(-26, -6, 40, 8);
        g.fillStyle = FARBE.holzHell; for (let k = 0; k < 6; k++) g.fillRect(-25 + k * 7, -6, 1.5, 8);
        g.fillStyle = '#4A3B2E'; g.fillRect(-24, 2, 3, 6); g.fillRect(8, 2, 3, 6);
        const w = Math.sin(zeit * 1.4) * 1.5;
        g.fillStyle = '#6E4F39'; g.beginPath(); g.moveTo(14, 6 + w); g.lineTo(32, 6 + w); g.lineTo(28, 12 + w); g.lineTo(17, 12 + w); g.closePath(); g.fill();
        break;
      }
      case 'laterne': {
        const fl = 0.85 + 0.15 * Math.sin(zeit * 5.3) * Math.sin(zeit * 2.1);
        g.globalAlpha *= 0.55 * fl; g.drawImage(this.glanz, -36 - st * 3, -66 - st * 2, 72 + st * 6, 72 + st * 6); g.globalAlpha = Math.min(1, g.globalAlpha / (0.55 * fl));
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 1, 8, 3, 0, 0, Math.PI * 2); g.fill();
        const hoch = 30 + Math.min(st, 6) * 2;
        g.fillStyle = '#4A3B2E'; g.fillRect(-2, -hoch, 4, hoch); g.fillRect(-2, -hoch, 12, 3);
        g.fillStyle = '#2E2822'; g.fillRect(5, -hoch + 3, 8, 10);
        g.fillStyle = FARBE.licht; g.globalAlpha *= fl; g.fillRect(6.5, -hoch + 4.5, 5, 7);
        break;
      }
      case 'lager': {
        this.haus(g, 40, 22, '#9C8466', '#7A664D', '#5E5A52', '#47443E', 0);
        g.fillStyle = '#5A4636'; g.fillRect(-7, -16, 14, 16);
        g.strokeStyle = '#7A664D'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-7, -16); g.lineTo(7, 0); g.moveTo(7, -16); g.lineTo(-7, 0); g.stroke();
        g.fillStyle = FARBE.holzHell; g.fillRect(-30, -9, 9, 9); g.fillRect(-26, -17, 8, 8);
        break;
      }
      case 'schrein': {
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(3, 1, 18, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = FARBE.steinDunkel; g.fillRect(-14, -8, 28, 8);
        g.fillStyle = FARBE.steinHell; g.fillRect(-9, -26, 18, 18);
        g.fillStyle = FARBE.steinDunkel; g.fillRect(3, -26, 6, 18);
        const p = 1 + 0.08 * Math.sin(zeit * 2.2);
        g.globalAlpha *= 0.8; g.drawImage(this.glanz, -22 * p, -56 - 22 * p, 44 * p, 44 * p); g.globalAlpha = 1;
        g.fillStyle = '#FFF6E2'; g.beginPath(); g.arc(0, -36 + Math.sin(zeit * 1.5) * 2, 4, 0, Math.PI * 2); g.fill();
        break;
      }
    }
    g.restore();
    // Ausbaustufe als kleine Punkte vorn am Feld
    if (st > 1 && f.bau !== 'feuer') {
      for (let k = 0; k < st - 1; k++) { g.fillStyle = FARBE.licht; g.beginPath(); g.arc(x - (st - 2) * 3.5 + k * 7, y + SY - 5, 2, 0, Math.PI * 2); g.fill(); }
    }
  }

  // ---------- Leute ----------
  leute(g, z, t) {
    const F = z.felder, liste = [];
    const feuer = F.findIndex(f => f.bau === 'feuer');
    for (const p of z.leute) {
      const heim = p.heim ?? feuer;
      if (heim < 0) continue;
      const [hx, hy] = this.feldMitte(heim), off = (hash(p.id, 3) - 0.5) * 22, offy = (hash(p.id, 4) - 0.5) * 10;
      let x, y, last = null, geht = false, dir = 1;
      if (p.job == null || !F[p.job]?.bau) {
        // Ohne Arbeit: am Feuer sitzen und schauen
        const [fx, fy] = this.feldMitte(feuer), a = p.ph * 6.28 + t * 0.05;
        x = fx + Math.cos(a) * 24; y = fy + 6 + Math.sin(a) * 12; dir = Math.cos(a) > 0 ? -1 : 1;
      } else {
        let [jx, jy] = this.feldMitte(p.job);
        if (F[p.job].typ === 'wasser') { jx -= 10; jy -= 2; }
        const d = Math.hypot(jx - hx, (jy - hy) / K) / (S * 1.7) + 0.4;
        const weg = d * 2.4, C = weg * 2 + 6;
        const u = (t + p.ph * C) % C;
        const ax = hx + off, ay = hy + 10 + offy, bx = jx + off * 0.8, by = jy + 6 + offy * 0.6;
        if (u < weg) { const k = u / weg; x = ax + (bx - ax) * k; y = ay + (by - ay) * k; geht = true; dir = bx >= ax ? 1 : -1; }
        else if (u < weg + 4) { x = bx; y = by; dir = hash(p.id, 5) > 0.5 ? 1 : -1; }
        else if (u < weg * 2 + 4) { const k = (u - weg - 4) / weg; x = bx + (ax - bx) * k; y = by + (ay - by) * k; geht = true; last = F[p.job].bau; dir = ax >= bx ? 1 : -1; }
        else { x = ax; y = ay; }
      }
      liste.push({ p, x, y, last, geht, dir });
    }
    liste.sort((a, b) => a.y - b.y);
    for (const { p, x, y, last, geht, dir } of liste) {
      const w = geht ? Math.sin(t * 9 + p.id) : 0, bob = geht ? -Math.abs(w) * 1.8 : 0;
      g.save(); g.translate(x, y); g.scale(dir, 1);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 0.5, 5, 1.8, 0, 0, Math.PI * 2); g.fill();
      g.translate(0, bob); g.rotate(w * 0.06);
      g.fillStyle = FARBE.maentel[p.id % FARBE.maentel.length];
      g.beginPath(); g.moveTo(-3.6, 0); g.lineTo(-4.2, -7); g.quadraticCurveTo(-4.2, -11, 0, -11.5); g.quadraticCurveTo(4.2, -11, 4.2, -7); g.lineTo(3.6, 0); g.closePath(); g.fill();
      g.fillStyle = FARBE.koepfe; g.beginPath(); g.arc(0, -14.2, 3, 0, Math.PI * 2); g.fill();
      if (last === 'holz') { g.fillStyle = FARBE.holz; g.fillRect(2, -11, 8, 3.2); }
      else if (last === 'acker' || last === 'steg') { g.fillStyle = '#C7A25E'; g.beginPath(); g.arc(5, -7, 3, 0, Math.PI * 2); g.fill(); }
      else if (last === 'stein') { g.fillStyle = FARBE.steinHell; g.fillRect(2.5, -10, 5, 4); }
      else if (last === 'laterne') { g.fillStyle = FARBE.licht; g.beginPath(); g.arc(5, -9, 2, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
  }

  // ---------- Das Irrlicht ----------
  irrlichtZeichnen(g, z, zeit, ui) {
    let ziel = ui.zeiger;
    if (!ziel) {
      const feuer = z.felder.findIndex(f => f.bau === 'feuer');
      const [x, y] = this.feldMitte(feuer);
      const [sx, sy] = this.schirm(x + Math.cos(zeit * 0.5) * 60, y - 80 + Math.sin(zeit * 0.8) * 12);
      ziel = { x: sx, y: sy };
    }
    if (!this.irrlicht) this.irrlicht = { ...ziel };
    const k = ui.zeiger ? 0.35 : 0.05;
    this.irrlicht.x += (ziel.x - this.irrlicht.x) * k;
    this.irrlicht.y += (ziel.y - this.irrlicht.y) * k;
    const x = this.irrlicht.x + Math.sin(zeit * 2.3) * 3, y = this.irrlicht.y - 18 + Math.cos(zeit * 1.9) * 3;
    this.spur.push({ x, y, t: zeit });
    while (this.spur.length && zeit - this.spur[0].t > 0.5) this.spur.shift();
    g.globalCompositeOperation = 'lighter';
    for (const s of this.spur) {
      const a = 1 - (zeit - s.t) / 0.5, r = 6 + a * 10;
      g.globalAlpha = a * 0.25; g.drawImage(this.glanz, s.x - r, s.y - r, r * 2, r * 2);
    }
    const puls = 1 + 0.08 * Math.sin(zeit * 3.1);
    g.globalAlpha = 0.85; g.drawImage(this.glanz, x - 42 * puls, y - 42 * puls, 84 * puls, 84 * puls);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#FFF6E2'; g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fill();
    if (ui.modus) { g.strokeStyle = ui.vorschau?.ok === false ? FARBE.rose : FARBE.licht; g.globalAlpha = 0.7; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 13 + Math.sin(zeit * 4) * 1.5, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
  }
}

export const GEBAEUDE_NAMEN = Object.fromEntries(Object.entries(GEBAEUDE).map(([k, v]) => [k, v.name]));
