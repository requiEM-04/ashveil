// Zeichnet die Insel schräg von oben auf ein Canvas: Felder mit Höhe, Bäume, Hütten, Leute, Nebel und das Irrlicht.
import { hash } from './hex.js?v=0.1.1';
import { info, geschuetzt } from './logik.js?v=0.1.1';

const S = 46;            // Radius eines Hex-Felds
const K = 0.6;           // Stauchung für die Schrägsicht
const HP = 13;           // Pixel pro Höhenstufe
const SOCKEL = 18;       // Dicke unter der Höhe 0
const SY = S * 0.866 * K;

export const FARBE = {
  wiese: '#80997A', wald: '#5C7560', acker: '#A69467', fels: '#7B776C', wasser: '#5E7D84', moor: '#55614F',
  erde: ['#33322B', '#423F33', '#55513F'], stein: ['#3F3C35', '#504C43', '#625E53'], nebelSeite: ['#59605F', '#687170', '#79827F'],
  nebel: '#B4BEBE', baum: '#3D5646', baumLicht: '#58735C', stamm: '#5A4636',
  wand: '#D8CDB8', wandSchatten: '#A69D8B', dach: '#875D44', dachSchatten: '#6A4935', fenster: '#EDBD6A',
  licht: '#F2C877', rose: '#CF8E8E', salbei: '#9CC2AE',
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
    this.feuer = sprite(64, [[0, 'rgba(255,214,140,.7)'], [1, 'rgba(255,180,90,0)']]);
    this.hoehen = new Map();   // angezeigte Höhe je Feld, gleitet zur echten
    this.spur = [];
    this.irrlicht = null;      // Bildschirmposition des Irrlichts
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

  // Neuer Lauf: Reihenfolge zum Zeichnen und Kamera
  setzen(z) {
    this.z = z;
    this.reihe = z.felder.map((f, i) => i).sort((a, b) => {
      const pa = pos(z.felder[a].q, z.felder[a].r), pb = pos(z.felder[b].q, z.felder[b].r);
      return pa[1] - pb[1] || pa[0] - pb[0];
    });
    this.hoehen.clear();
    this.einpassen();
  }

  einpassen(rand = { oben: 90, unten: 150, seite: 40 }) {
    if (!this.z) return;
    this.groesse();
    const R = this.z.R;
    const breite = (2 * R) * 1.5 * S + 2 * S, hoehe = (2 * R + 1) * 1.7320508 * S * K + 3 * HP + 120;
    const zb = (this.b - 2 * rand.seite) / breite, zh = (this.h - rand.oben - rand.unten) / hoehe;
    this.cam.zoom = Math.max(0.45, Math.min(1.7, Math.min(zb, zh)));
    this.cam.x = 0;
    this.cam.y = 20 - (rand.oben - rand.unten) / 2 / this.cam.zoom;
  }

  zoomen(faktor, sx, sy) {
    const [wx, wy] = this.welt(sx, sy);
    this.cam.zoom = Math.max(0.4, Math.min(2.6, this.cam.zoom * faktor));
    const [nx, ny] = this.welt(sx, sy);
    this.cam.x += wx - nx; this.cam.y += wy - ny;
  }
  schieben(dx, dy) { this.cam.x -= dx / this.cam.zoom; this.cam.y -= dy / this.cam.zoom; }

  welt(sx, sy) { return [(sx - this.b / 2) / this.cam.zoom + this.cam.x, (sy - this.h / 2) / this.cam.zoom + this.cam.y]; }
  schirm(wx, wy) { return [(wx - this.cam.x) * this.cam.zoom + this.b / 2, (wy - this.cam.y) * this.cam.zoom + this.h / 2]; }

  hoeheVon(i) {
    const f = this.z.felder[i];
    const ziel = f.nebel ? 0 : f.typ === 'wasser' ? -4 : f.typ === 'moor' ? -1 : f.h * HP;
    return this.hoehen.has(i) ? this.hoehen.get(i) : ziel;
  }
  feldMitte(i) {
    const f = this.z.felder[i], [x, y] = pos(f.q, f.r);
    return [x, y - this.hoeheVon(i)];
  }

  // Welches Feld liegt unter dem Punkt? Erst Oberseiten von vorn nach hinten, dann Seitenwände
  feldUnter(sx, sy) {
    if (!this.z) return -1;
    const [wx, wy] = this.welt(sx, sy);
    const innen = (cx, cy) => {
      const dx = Math.abs(wx - cx), dy = Math.abs(wy - cy) / K;
      return dy <= S * 0.866 && 1.7320508 * dx + dy <= 1.7320508 * S;
    };
    for (let k = this.reihe.length - 1; k >= 0; k--) {
      const i = this.reihe[k], [cx, cy] = this.feldMitte(i);
      if (innen(cx, cy)) return i;
    }
    for (let k = this.reihe.length - 1; k >= 0; k--) {
      const i = this.reihe[k], [cx, cy] = this.feldMitte(i), tief = this.hoeheVon(i) + SOCKEL;
      if (Math.abs(wx - cx) <= S && wy >= cy && wy <= cy + SY + tief) return i;
    }
    return -1;
  }

  // ---------- Bild ----------
  zeichnen(z, zeit, ui = {}) {
    this.groesse();
    const g = this.ctx, F = z.felder;
    if (z !== this.z) this.setzen(z);
    const dt = Math.min(0.1, zeit - (this.letzte ?? zeit)); this.letzte = zeit;
    // Höhen gleiten nach
    F.forEach((f, i) => {
      const ziel = f.nebel ? 0 : f.typ === 'wasser' ? -4 : f.typ === 'moor' ? -1 : f.h * HP;
      const ist = this.hoehen.has(i) ? this.hoehen.get(i) : ziel;
      this.hoehen.set(i, Math.abs(ziel - ist) < 0.3 ? ziel : ist + (ziel - ist) * Math.min(1, dt * 9));
    });
    const I = info(z);
    const t = z.t + (z.rest || 0);

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Himmel
    const himmel = g.createRadialGradient(this.b * 0.55, this.h * 0.38, 0, this.b * 0.55, this.h * 0.45, Math.max(this.b, this.h) * 0.8);
    himmel.addColorStop(0, '#2B3433'); himmel.addColorStop(0.55, '#1C2223'); himmel.addColorStop(1, '#121617');
    g.fillStyle = himmel; g.fillRect(0, 0, this.b, this.h);
    this.nebelbaenke(g, zeit, 0);

    g.setTransform(this.dpr * this.cam.zoom, 0, 0, this.dpr * this.cam.zoom, this.dpr * (this.b / 2 - this.cam.x * this.cam.zoom), this.dpr * (this.h / 2 - this.cam.y * this.cam.zoom));
    this.unterseite(g, z);

    const warn = new Set(z.nebel?.warnung?.ziele || []);
    const warnZeit = z.nebel?.warnung ? Math.max(0, z.nebel.warnung.bis - z.t) : 0;
    for (const i of this.reihe) this.feld(g, z, i, t, zeit, I, warn, ui);
    this.leute(g, z, I, t);
    // Nebel über allem, was im Nebel liegt
    for (const i of this.reihe) {
      const f = F[i];
      if (!f.nebel) continue;
      const [x, y] = this.feldMitte(i);
      for (let k = 0; k < 3; k++) {
        const ph = hash(f.q, f.r, k) * 6.28, gr = S * (1.9 + k * 0.45);
        g.globalAlpha = 0.62 - k * 0.08;
        g.drawImage(this.nebelSprite, x - gr / 2 + Math.sin(zeit * 0.18 + ph) * 12, y - gr * 0.42 - 6 - k * 9 + Math.cos(zeit * 0.13 + ph) * 6, gr, gr * 0.72);
      }
    }
    g.globalAlpha = 1;
    // Nebelfinger auf bedrohten Feldern
    if (warn.size) {
      const naehe = 1 - Math.min(1, warnZeit / 12);
      for (const i of warn) {
        if (F[i].nebel) continue;
        const [x, y] = this.feldMitte(i), gr = S * (1.2 + naehe * 1.4);
        g.globalAlpha = 0.25 + naehe * 0.55;
        g.drawImage(this.nebelSprite, x - gr / 2, y - gr * 0.35, gr, gr * 0.7);
      }
      g.globalAlpha = 1;
    }
    // Umrandungen obenauf: Auswahl und Vorschau
    if (ui.hover >= 0 && ui.hover != null) {
      const farbe = ui.vorschau ? (ui.vorschau.ok ? FARBE.licht : FARBE.rose) : 'rgba(236,240,236,.75)';
      this.umriss(g, ui.hover, farbe, 2.5);
      if (ui.zauber === 'heben' || ui.zauber === 'senken') this.pfeil(g, ui.hover, ui.zauber === 'heben' ? -1 : 1, zeit, ui.vorschau?.ok);
    }
    if (ui.markiert >= 0 && ui.markiert != null && ui.markiert !== ui.hover) this.umriss(g, ui.markiert, 'rgba(236,240,236,.45)', 2);
    // Lichtblitz beim Wirken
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
    if (ui.irrlicht !== false) this.irrlichtZeichnen(g, z, zeit, ui);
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
    const zf = (k) => hash(k, z.seed % 1000, 3);
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = Math.PI * k / 24, x = rx * Math.cos(a), y = ry * Math.sin(a) * 0.98 + SOCKEL;
      k ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    for (let k = 24; k >= 0; k--) {
      const u = k / 24 * 2 - 1, x = u * rx * 0.92;
      const tief = ry * 0.9 + (1 - u * u) * ry * 1.4 + (zf(k) - 0.5) * 50;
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
  pfeil(g, i, richtung, zeit, ok) {
    const [x, y] = this.feldMitte(i), s = Math.sin(zeit * 4) * 3;
    g.save(); g.translate(x, y - 34 + s * richtung); g.scale(1, richtung < 0 ? 1 : -1);
    g.beginPath(); g.moveTo(0, -12); g.lineTo(10, 0); g.lineTo(4, 0); g.lineTo(4, 10); g.lineTo(-4, 10); g.lineTo(-4, 0); g.lineTo(-10, 0); g.closePath();
    g.fillStyle = ok ? FARBE.licht : FARBE.rose; g.globalAlpha = 0.9; g.fill(); g.restore(); g.globalAlpha = 1;
  }

  feld(g, z, i, t, zeit, I, warn, ui) {
    const f = z.felder[i], [x0, y0] = pos(f.q, f.r), hy = this.hoeheVon(i), x = x0, y = y0 - hy;
    const tief = hy + SOCKEL;
    const seite = f.nebel ? FARBE.nebelSeite : f.typ === 'fels' ? FARBE.stein : FARBE.erde;
    // Seitenwände: links dunkel, vorn mittel, rechts hell
    const flaeche = (a, b, farbe) => {
      g.beginPath();
      g.moveTo(x + ECKEN[a][0], y + ECKEN[a][1]); g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1]);
      g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1] + tief); g.lineTo(x + ECKEN[a][0], y + ECKEN[a][1] + tief);
      g.closePath(); g.fillStyle = farbe; g.fill();
    };
    if (f.nebel) {
      // Im Nebel: nur eine dunkle Ahnung vom Land, der Rest sind Schwaden (siehe unten)
      g.globalAlpha = 0.55;
      flaeche(3, 2, seite[0]); flaeche(2, 1, seite[1]); flaeche(1, 0, seite[2]);
      this.polygon(g, x, y); g.fillStyle = FARBE.nebel; g.globalAlpha = 0.42; g.fill();
      g.strokeStyle = 'rgba(220,228,225,.10)'; g.lineWidth = 1; g.globalAlpha = 1; g.stroke();
      return;
    }
    flaeche(3, 2, seite[0]); flaeche(2, 1, seite[1]); flaeche(1, 0, seite[2]);
    // Schichtlinien in der Erde
    if (!f.nebel && tief > 24) {
      g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1.2;
      for (let s = 14; s < tief - 4; s += 13) {
        g.beginPath(); g.moveTo(x + ECKEN[3][0], y + ECKEN[3][1] + s); g.lineTo(x + ECKEN[2][0], y + ECKEN[2][1] + s); g.lineTo(x + ECKEN[1][0], y + ECKEN[1][1] + s); g.lineTo(x + ECKEN[0][0], y + ECKEN[0][1] + s); g.stroke();
      }
    }
    // Oberseite
    this.polygon(g, x, y);
    const basis = FARBE[f.typ] || FARBE.wiese;
    const v = (hash(f.q, f.r) - 0.5) * 0.08 + f.h * (f.typ === 'fels' ? 0.015 : 0.035);
    g.fillStyle = v >= 0 ? heller(basis, v) : dunkler(basis, -v);
    g.fill();
    // heller Rand hinten, dunkler Rand vorn
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x + ECKEN[3][0], y + ECKEN[3][1]); g.lineTo(x + ECKEN[4][0], y + ECKEN[4][1]); g.lineTo(x + ECKEN[5][0], y + ECKEN[5][1]); g.lineTo(x + ECKEN[0][0], y + ECKEN[0][1]);
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.stroke();
    g.beginPath(); g.moveTo(x + ECKEN[3][0], y + ECKEN[3][1]); g.lineTo(x + ECKEN[2][0], y + ECKEN[2][1]); g.lineTo(x + ECKEN[1][0], y + ECKEN[1][1]); g.lineTo(x + ECKEN[0][0], y + ECKEN[0][1]);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.stroke();

    // Gerade frisch umgeformt oder gelichtet: kurz aufleuchten
    const frisch = Math.max(f.form ?? -9, f.licht ?? -9, f.baut ?? -9);
    if (t - frisch < 1.2) { g.globalAlpha = (1 - (t - frisch) / 1.2) * 0.35; this.polygon(g, x, y); g.fillStyle = FARBE.licht; g.fill(); g.globalAlpha = 1; }

    // Geschützte Felder: goldener Schimmer, bei Nebelwarnung alle sichtbar
    const zeigeSchutz = f.schutz > z.t || (warn.size && geschuetzt(z, I, i));
    if (zeigeSchutz) {
      g.save(); this.polygon(g, x, y); g.clip();
      g.globalAlpha = 0.16 + 0.06 * Math.sin(zeit * 2 + f.q); g.fillStyle = FARBE.licht; g.fillRect(x - S, y - S, 2 * S, 2 * S);
      g.restore(); g.globalAlpha = 1;
    }
    if (warn.has(i)) {
      const p = 0.5 + 0.5 * Math.sin(zeit * 3.2);
      this.polygon(g, x, y); g.strokeStyle = FARBE.rose; g.globalAlpha = 0.55 + p * 0.4; g.lineWidth = 2.5; g.stroke(); g.globalAlpha = 1;
    }

    this.deko(g, z, f, i, x, y, t, zeit);
  }

  deko(g, z, f, i, x, y, t, zeit) {
    const hz = (k) => hash(f.q * 7 + k, f.r * 13 - k, 5);
    const regen = z.t < z.regenBis;
    if (f.typ === 'wiese') {
      g.strokeStyle = dunkler(FARBE.wiese, 0.22); g.lineWidth = 1.4;
      for (let k = 0; k < 5; k++) {
        const px = x + (hz(k) - 0.5) * S * 1.1, py = y + (hz(k + 9) - 0.5) * SY * 1.3;
        g.beginPath(); g.moveTo(px - 3, py - 4); g.lineTo(px, py); g.lineTo(px + 3, py - 5); g.stroke();
      }
    } else if (f.typ === 'acker') {
      g.save(); this.polygon(g, x, y); g.clip();
      g.strokeStyle = dunkler(FARBE.acker, 0.2); g.lineWidth = 3;
      for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(x - S + k * 12, y + SY); g.lineTo(x + k * 12 + S * 0.4, y - SY); g.stroke(); }
      g.fillStyle = heller(FARBE.acker, 0.25);
      for (let k = 0; k < 14; k++) { const px = x + (hz(k) - 0.5) * S * 1.3, py = y + (hz(k + 20) - 0.5) * SY * 1.5; g.fillRect(px, py - 3, 2.2, 3); }
      g.restore();
    } else if (f.typ === 'wasser') {
      g.save(); this.polygon(g, x, y); g.clip();
      g.strokeStyle = 'rgba(210,228,228,.32)'; g.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) {
        const ph = (zeit * 0.25 + hz(k)) % 1, px = x + (hz(k + 3) - 0.5) * S, py = y + (hz(k + 6) - 0.5) * SY;
        g.globalAlpha = Math.sin(ph * Math.PI); g.beginPath(); g.ellipse(px, py, 6 + ph * 14, (6 + ph * 14) * K, 0, 0, Math.PI * 2); g.stroke();
      }
      g.restore(); g.globalAlpha = 1;
    } else if (f.typ === 'moor') {
      g.fillStyle = '#3E4B4C';
      for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + (hz(k) - 0.5) * S, y + (hz(k + 4) - 0.5) * SY, 9 + hz(k + 8) * 7, 4, 0, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = '#6F7A5A'; g.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) { const px = x + (hz(k + 11) - 0.5) * S * 1.2, py = y + (hz(k + 15) - 0.5) * SY * 1.2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(zeit + k) * 1.5, py - 10 - hz(k) * 6); g.stroke(); }
    } else if (f.typ === 'fels') {
      for (let k = 0; k < 3; k++) {
        const px = x + (hz(k) - 0.5) * S * 0.9, py = y + (hz(k + 4) - 0.5) * SY, s = 8 + hz(k + 8) * 9;
        g.beginPath(); g.moveTo(px - s, py + 2); g.lineTo(px - s * 0.4, py - s * 0.9); g.lineTo(px + s * 0.5, py - s * 0.7); g.lineTo(px + s, py + 2); g.closePath();
        g.fillStyle = '#968F80'; g.fill();
        g.beginPath(); g.moveTo(px + s * 0.05, py - s * 0.8); g.lineTo(px + s * 0.5, py - s * 0.7); g.lineTo(px + s, py + 2); g.lineTo(px + s * 0.1, py + 2); g.closePath();
        g.fillStyle = '#69645A'; g.fill();
      }
    } else if (f.typ === 'wald') {
      const n = f.holz > 30 ? 3 : f.holz > 14 ? 2 : 1;
      const plaetze = [[-14, -6], [12, -10], [0, 8]];
      const wuchs = f.form != null && t - f.form < 1 ? Math.min(1, (t - f.form) / 1) : 1;
      for (let k = 0; k < n; k++) this.baum(g, x + plaetze[k][0] + (hz(k) - 0.5) * 6, y + plaetze[k][1], (0.85 + hz(k + 3) * 0.3) * wuchs, Math.sin(zeit * (regen ? 2.2 : 1.1) + hz(k) * 6) * 0.04);
    }
    if (f.bau === 'herd') this.herd(g, x, y, zeit);
    else if (f.bau === 'huette') this.huette(g, x + 2, y + 4, Math.min(1, (t - (f.baut ?? -9)) / 0.6), f, zeit);
    else if (f.bau === 'laterne') this.laterne(g, x, y + 2, Math.min(1, (t - (f.baut ?? -9)) / 0.6), zeit);
  }

  baum(g, x, y, s, neig) {
    if (s <= 0.02) return;
    g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, 0, neig, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(4, 1, 15, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = FARBE.stamm; g.fillRect(-2.5, -8, 5, 9);
    g.beginPath(); g.moveTo(0, -52); g.lineTo(13, -31); g.lineTo(7, -31); g.lineTo(18, -15); g.lineTo(10, -15); g.lineTo(21, -4); g.lineTo(-21, -4); g.lineTo(-10, -15); g.lineTo(-18, -15); g.lineTo(-7, -31); g.lineTo(-13, -31); g.closePath();
    g.fillStyle = FARBE.baum; g.fill();
    g.beginPath(); g.moveTo(0, -52); g.lineTo(13, -31); g.lineTo(7, -31); g.lineTo(18, -15); g.lineTo(10, -15); g.lineTo(21, -4); g.lineTo(0, -4); g.closePath();
    g.fillStyle = FARBE.baumLicht; g.fill();
    g.restore();
  }

  huette(g, x, y, s, f, zeit) {
    if (s <= 0) return;
    const e = s < 1 ? 1 + Math.sin(s * Math.PI) * 0.12 : 1;
    g.save(); g.translate(x, y); g.scale(Math.min(1, s * 1.4) * e, Math.min(1, s * 1.2) * e);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(4, 1, 22, 7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = FARBE.wand; g.fillRect(-15, -20, 30, 20);
    g.fillStyle = FARBE.wandSchatten; g.fillRect(6, -20, 9, 20);
    g.beginPath(); g.moveTo(-20, -18); g.lineTo(0, -38); g.lineTo(20, -18); g.closePath(); g.fillStyle = FARBE.dach; g.fill();
    g.beginPath(); g.moveTo(0, -38); g.lineTo(20, -18); g.lineTo(0, -18); g.closePath(); g.fillStyle = FARBE.dachSchatten; g.fill();
    g.fillStyle = FARBE.dachSchatten; g.fillRect(-4, -10, 8, 10);
    const flacker = 0.8 + 0.2 * Math.sin(zeit * 3 + f.q * 2);
    g.globalAlpha = flacker; g.fillStyle = FARBE.fenster; g.fillRect(-12, -15, 5, 5); g.globalAlpha = 1;
    g.restore();
  }

  laterne(g, x, y, s, zeit) {
    if (s <= 0) return;
    g.save(); g.translate(x, y); g.scale(s, s);
    const fl = 0.85 + 0.15 * Math.sin(zeit * 5.3) * Math.sin(zeit * 2.1);
    g.globalAlpha = 0.55 * fl; g.drawImage(this.glanz, -36, -66, 72, 72); g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 1, 8, 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4A3B2E'; g.fillRect(-2, -34, 4, 34);
    g.fillRect(-2, -34, 12, 3);
    g.fillStyle = '#2E2822'; g.fillRect(5, -31, 8, 10);
    g.fillStyle = FARBE.licht; g.globalAlpha = fl; g.fillRect(6.5, -29.5, 5, 7); g.globalAlpha = 1;
    g.restore();
  }

  herd(g, x, y, zeit) {
    g.globalAlpha = 0.6 + 0.1 * Math.sin(zeit * 6); g.drawImage(this.glanz, x - 50, y - 46, 100, 70); g.globalAlpha = 1;
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2; g.fillStyle = k % 2 ? '#8E9089' : '#A3A59D';
      g.beginPath(); g.ellipse(x + Math.cos(a) * 12, y + Math.sin(a) * 6, 4.5, 3, 0, 0, Math.PI * 2); g.fill();
    }
    const fl = 1 + 0.12 * Math.sin(zeit * 9) + 0.08 * Math.sin(zeit * 13.7);
    g.save(); g.translate(x, y); g.scale(2 - fl, fl);
    g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(9, -10, 6, -2); g.quadraticCurveTo(0, 3, -6, -2); g.quadraticCurveTo(-9, -10, 0, -24); g.fillStyle = '#E79B4F'; g.fill();
    g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(5, -6, 3, -1); g.quadraticCurveTo(0, 1, -3, -1); g.quadraticCurveTo(-5, -6, 0, -13); g.fillStyle = '#FFE2A8'; g.fill();
    g.restore();
  }

  // ---------- Leute ----------
  leute(g, z, I, t) {
    const F = z.felder, liste = [];
    for (const p of z.leute) {
      const heim = p.heim ?? I.herd;
      if (heim == null || heim < 0) continue;
      const [hx, hy] = this.feldMitte(heim), off = (hash(p.id, 3) - 0.5) * 22, offy = (hash(p.id, 4) - 0.5) * 10;
      let x, y, last = null, geht = false, dir = 1;
      if (p.job == null) {
        // Ohne Arbeit: um das Heim schlendern oder am Herd stehen und beten
        const a = t * 0.35 + p.ph * 6.28;
        x = hx + off + Math.cos(a) * 10; y = hy + 10 + offy + Math.sin(a) * 5; geht = true; dir = -Math.sin(a) >= 0 ? 1 : -1;
      } else {
        let [jx, jy] = this.feldMitte(p.job);
        if (F[p.job].typ === 'wasser') { jx += (hx - jx) * 0.5; jy += (hy - jy) * 0.5; }
        const d = Math.hypot(jx - hx, (jy - hy) / K) / (S * 1.7) + 0.4;
        const weg = d * 2.4, C = weg * 2 + 6;
        const u = (t + p.ph * C) % C;
        const ax = hx + off, ay = hy + 10 + offy, bx = jx + off * 0.8, by = jy + 4 + offy;
        if (u < weg) { const k = u / weg; x = ax + (bx - ax) * k; y = ay + (by - ay) * k; geht = true; dir = bx >= ax ? 1 : -1; }
        else if (u < weg + 4) { x = bx; y = by; dir = hash(p.id, 5) > 0.5 ? 1 : -1; }
        else if (u < weg * 2 + 4) { const k = (u - weg - 4) / weg; x = bx + (ax - bx) * k; y = by + (ay - by) * k; geht = true; last = p.art; dir = ax >= bx ? 1 : -1; }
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
      if (last === 'holz') { g.fillStyle = '#8A6646'; g.fillRect(2, -11, 8, 3.2); }
      else if (last === 'nahrung') { g.fillStyle = '#C7A25E'; g.beginPath(); g.arc(5, -7, 3, 0, Math.PI * 2); g.fill(); }
      else if (last === 'stein') { g.fillStyle = '#A3A59D'; g.fillRect(2.5, -10, 5, 4); }
      g.restore();
    }
  }

  // ---------- Das Irrlicht ----------
  irrlichtZeichnen(g, z, zeit, ui) {
    let ziel = ui.zeiger;
    if (!ziel) {
      const herd = z.felder.findIndex(f => f.bau === 'herd');
      if (herd >= 0) { const [x, y] = this.feldMitte(herd); const [sx, sy] = this.schirm(x + Math.cos(zeit * 0.5) * 60, y - 80 + Math.sin(zeit * 0.8) * 12); ziel = { x: sx, y: sy }; }
      else ziel = { x: this.b / 2, y: this.h / 2 };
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
    if (ui.zauber) { g.strokeStyle = ui.vorschau?.ok === false ? FARBE.rose : FARBE.licht; g.globalAlpha = 0.7; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 13 + Math.sin(zeit * 4) * 1.5, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
  }
}
