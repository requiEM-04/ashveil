// Zeichnet die Insel schräg von oben auf ein Canvas: ein kleines Diorama in der Abenddämmerung.
// Flache Hex-Felder, Gebäude, Leute, Wolkennebel, warme Lichtinseln um Feuer und Fenster,
// dazu Hinweise direkt auf der Karte (Ertrag, Bonus beim Bauen, Zustand der Gebäude).
import { hash } from './hex.js?v=0.3.0';
import { GEBAEUDE, info, besetzung, leuteFuer, ertragVon, arbeitsplaetze, wohnplaetze, nachbarBonus, nachbarn, bonusFuer, marktWare, regionStand } from './logik.js?v=0.3.0';

const S = 46;            // Radius eines Hex-Felds
const K = 0.6;           // Stauchung für die Schrägsicht
const SOCKEL = 20;       // Dicke der Felder
const SY = S * 0.866 * K;

const pos = (q, r) => [S * 1.5 * q, S * 1.7320508 * (r + q / 2) * K];
const ECKEN = [0, 1, 2, 3, 4, 5].map(k => [S * Math.cos(k * Math.PI / 3), S * Math.sin(k * Math.PI / 3) * K]);
// Welcher Nachbar liegt hinter Kante k (zwischen Ecke k und k+1)
const KANTE = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

// ---------- Farben ----------
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const css = (a, al = 1) => al >= 1 ? `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})` : `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const NACHT = hex('#1A252D'), WARM = hex('#F3C47A');

export const FARBE = {
  boden: { wiese: hex('#7F9670'), wald: hex('#5A7458'), fels: hex('#827C70'), wasser: hex('#557880'), acker: hex('#A38F60') },
  seite: { erde: [hex('#2C2A23'), hex('#3A372D'), hex('#4A4638')], stein: [hex('#373530'), hex('#46433C'), hex('#56534A')], gras: hex('#4F6446'), sand: hex('#6E6A55') },
  schleier: { oben: hex('#3B444A'), seite: [hex('#1F2529'), hex('#272E32'), hex('#30383C')] },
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

// Eine Wolke aus weichen Ballen, oben hell, unten dunkler
function wolke(seed) {
  const B = 220, H = 150, c = document.createElement('canvas');
  c.width = B; c.height = H;
  const g = c.getContext('2d');
  for (let k = 0; k < 9; k++) {
    const x = B * (0.2 + hash(seed, k, 1) * 0.6), y = H * (0.42 + hash(seed, k, 2) * 0.3), r = 34 + hash(seed, k, 3) * 34;
    const v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, 'rgba(255,255,255,.95)'); v.addColorStop(0.55, 'rgba(255,255,255,.55)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = 'source-atop';
  const l = g.createLinearGradient(0, 0, 0, H);
  l.addColorStop(0, '#BFC8CA'); l.addColorStop(0.5, '#929EA2'); l.addColorStop(1, '#5A666B');
  g.fillStyle = l; g.fillRect(0, 0, B, H);
  return c;
}

export class Zeichner {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.dpr = 1; this.b = 0; this.h = 0;
    this.dunst = sprite(128, [[0, 'rgba(190,200,202,.7)'], [0.5, 'rgba(176,188,190,.32)'], [1, 'rgba(170,182,185,0)']]);
    this.glanz = sprite(128, [[0, 'rgba(255,236,196,.95)'], [0.2, 'rgba(243,196,122,.5)'], [0.55, 'rgba(243,196,122,.12)'], [1, 'rgba(243,196,122,0)']]);
    this.wolken = [1, 2, 3, 4].map(wolke);
    this.z = null;
    this.licht = [];
    this.lichtZeit = -9;
    this.akku = new Map();
    this.pops = [];
    this.ratenZeit = -9;
    this.raten = new Map();
    this.zustand = new Map();
    this.letzt = 0;
  }

  // Grafikstufe: hoch, mittel, niedrig (auto wählt nach Gerät)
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
    this.selbstBewegt = false;
    this.akku.clear(); this.pops = []; this.lichtZeit = -9; this.ratenZeit = -9;
    this.reihe = z.felder.map((f, i) => i).sort((a, b) => {
      const pa = pos(z.felder[a].q, z.felder[a].r), pb = pos(z.felder[b].q, z.felder[b].r);
      return pa[1] - pb[1] || pa[0] - pb[0];
    });
    // Nachbarn je Kante, Regionsgrenzen und Mittelpunkte der Regionen (ändern sich nie)
    const m = new Map(z.felder.map((f, i) => [f.q + ',' + f.r, i]));
    this.kanten = z.felder.map(f => KANTE.map(([dq, dr]) => m.get((f.q + dq) + ',' + (f.r + dr)) ?? -1));
    this.regMitte = (z.regionen || []).map(reg => {
      let x = 0, y = 0, n = 0;
      z.felder.forEach(f => { if (f.reg === reg.id) { const [px, py] = pos(f.q, f.r); x += px; y += py; n++; } });
      return n ? [x / n, y / n] : null;
    });
    this.einpassen();
  }

  // Kamera auf das Erkundete (plus etwas Nebel drumherum) ausrichten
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

  // ---------- Licht der Dämmerung: Feuer, bewohnte Hütten und andere Gebäude geben warmes Licht ----------
  lichtBerechnen(z, B) {
    const F = z.felder, quellen = [];
    F.forEach((f, i) => {
      if (!f.bau || f.nebel) return;
      const [x, y] = pos(f.q, f.r);
      if (f.bau === 'feuer') quellen.push([x, y, S * (3.4 + f.stufe * 0.3), 1]);
      else if (f.bau === 'huette' && B.bew.get(i)) quellen.push([x, y, S * 2.1, 0.75]);
      else if (f.bau === 'rathaus' || f.bau === 'markt') quellen.push([x, y, S * 2, 0.6]);
      else quellen.push([x, y, S * 1.3, 0.35]);
    });
    this.quellen = quellen;
    this.licht = F.map(f => {
      const [x, y] = pos(f.q, f.r);
      let l = 0;
      for (const [qx, qy, r, s] of quellen) {
        const d = Math.hypot(x - qx, (y - qy) / K) / r;
        if (d < 1) l = Math.max(l, s * (1 - d * d));
      }
      return l;
    });
  }

  // ---------- Erträge für die kleinen Zahlen über den Gebäuden ----------
  ertraegeBerechnen(z) {
    const I = info(z), B = besetzung(z), raten = new Map(), zustand = new Map();
    const ware = marktWare(z, I);
    for (const i of I.bauten) {
      const f = z.felder[i], g = GEBAEUDE[f.bau];
      const e = ertragVon(z, i, I, leuteFuer(z, i, B));
      raten.set(i, e);
      // Zustand: niemand da, Lager voll, nichts zu verkaufen
      if (g.arbeit) {
        const n = B.arb.get(i) || 0;
        if (g.handel && !ware) zustand.set(i, 'ruhe');
        else if (!n) zustand.set(i, 'leer');
        else if (g.prod && Object.keys(g.prod).every(r => z.vorrat[r] >= I.grenze[r] - 0.01)) zustand.set(i, 'voll');
      }
    }
    this.raten = raten; this.zustand = zustand; this.B = B;
  }

  // ---------- Bild ----------
  // ui: { hover, markiert, modus: { art, typ, gueltig(i) }, vorschau, effekte, ziele, zeigeRegionen }
  zeichnen(z, zeit, ui = {}) {
    this.groesse();
    const g = this.ctx, F = z.felder;
    if (z !== this.z) this.setzen(z);
    const t = z.t + (z.rest || 0);
    const dt = Math.min(0.25, Math.max(0, zeit - (this.letzt || zeit))); this.letzt = zeit;
    if (this.kameraZiel) {
      const k = 0.06, Z = this.kameraZiel;
      this.cam.x += (Z.x - this.cam.x) * k; this.cam.y += (Z.y - this.cam.y) * k; this.cam.zoom += (Z.zoom - this.cam.zoom) * k;
      if (Math.abs(Z.zoom - this.cam.zoom) < 0.002 && Math.abs(Z.x - this.cam.x) < 0.5) this.kameraZiel = null;
    }
    if (zeit - this.ratenZeit > 0.5) { this.ratenZeit = zeit; this.ertraegeBerechnen(z); }
    if (zeit - this.lichtZeit > 0.5) { this.lichtZeit = zeit; this.lichtBerechnen(z, this.B); }

    // Himmel
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const himmel = g.createLinearGradient(0, 0, 0, this.h);
    himmel.addColorStop(0, '#1B2228'); himmel.addColorStop(0.6, '#151B1F'); himmel.addColorStop(1, '#0F1316');
    g.fillStyle = himmel; g.fillRect(0, 0, this.b, this.h);
    const hof = g.createRadialGradient(this.b * 0.5, this.h * 0.45, 0, this.b * 0.5, this.h * 0.45, Math.max(this.b, this.h) * 0.6);
    hof.addColorStop(0, 'rgba(60,72,76,.35)'); hof.addColorStop(1, 'rgba(60,72,76,0)');
    g.fillStyle = hof; g.fillRect(0, 0, this.b, this.h);
    this.nebelbaenke(g, zeit, 0);

    const Z = this.cam.zoom;
    g.setTransform(this.dpr * Z, 0, 0, this.dpr * Z, this.dpr * (this.b / 2 - this.cam.x * Z), this.dpr * (this.h / 2 - this.cam.y * Z));
    this.unterseite(g, z);
    const st = this.stufe();
    for (const i of this.reihe) {
      this.feld(g, z, i, t, zeit, ui);
      if (F[i].nebel) this.nebelFeld(g, z, i, zeit, st);
    }
    this.leute(g, z, t);
    if (st === 'hoch') this.randDunst(g, z, zeit);
    if (st !== 'niedrig') this.lichtschein(g, z, zeit);
    const grenzen = ui.grenzen || 'immer';
    if (grenzen === 'immer' || (grenzen === 'erkunden' && (ui.modus?.art === 'lichten' || ui.zeigeRegionen))) this.regionsGrenzen(g, z, ui);

    // Werkzeug aktiv: gültige Felder hervorheben, beim Bauen den Bonus zeigen
    if (ui.modus) this.modusZeigen(g, z, zeit, ui);
    for (const i of (ui.ziele || [])) {
      const [x, y] = this.feldMitte(i), s = Math.sin(zeit * 3);
      g.fillStyle = FARBE.gold; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(x, y - 30 + s * 4); g.lineTo(x + 8, y - 44 + s * 4); g.lineTo(x - 8, y - 44 + s * 4); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    if (ui.markiert >= 0 && ui.markiert != null) this.auswahlZeigen(g, z, ui.markiert);
    if (ui.hover >= 0 && ui.hover != null) {
      const farbe = ui.vorschau ? (ui.vorschau.ok ? FARBE.gold : FARBE.rose) : 'rgba(236,240,236,.7)';
      this.umriss(g, ui.hover, farbe, 2.5);
      if (ui.modus?.art === 'bauen' && ui.vorschau?.ok) {
        const [x, y] = this.feldMitte(ui.hover);
        g.globalAlpha = 0.6; this.gebaeude(g, z, { ...F[ui.hover], bau: ui.modus.typ, stufe: 1, baut: -9 }, ui.hover, x, y, t, zeit); g.globalAlpha = 1;
      }
    }
    for (const e of (ui.effekte || [])) {
      const a = (zeit - e.t0) / 0.9;
      if (a < 0 || a > 1) continue;
      const [x, y] = this.feldMitte(e.i), gr = S * (1.5 + a * 3);
      g.globalAlpha = (1 - a) * 0.9;
      g.drawImage(this.glanz, x - gr / 2, y - gr / 2, gr, gr);
    }
    g.globalAlpha = 1;
    if (!ui.modus && ui.abzeichen !== false) this.abzeichen(g, z, zeit);
    if (ui.pops !== false) this.ertragsZahlen(g, z, zeit, dt);
    this.regionsNamen(g, z, ui);

    // Vordergrund: Dunstbänke und dunkle Ränder
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.nebelbaenke(g, zeit, 1);
    const v = g.createRadialGradient(this.b / 2, this.h / 2, Math.min(this.b, this.h) * 0.35, this.b / 2, this.h / 2, Math.max(this.b, this.h) * 0.78);
    v.addColorStop(0, 'rgba(8,11,13,0)'); v.addColorStop(1, 'rgba(8,11,13,.55)');
    g.fillStyle = v; g.fillRect(0, 0, this.b, this.h);
  }

  nebelbaenke(g, zeit, vorn) {
    const n = vorn ? 5 : 4;
    for (let k = 0; k < n; k++) {
      const ph = hash(k, vorn, 9);
      const w = this.b * (0.5 + ph * 0.5), hh = this.h * (vorn ? 0.22 : 0.3);
      const x = ((ph * this.b * 2 + zeit * (6 + ph * 8)) % (this.b + w)) - w;
      const y = vorn ? this.h - hh * (0.55 + ph * 0.4) : this.h * (0.25 + ph * 0.5);
      g.globalAlpha = vorn ? 0.28 : 0.14;
      g.drawImage(this.dunst, x, y, w, hh);
    }
    g.globalAlpha = 1;
  }

  // Felsen unter der Insel: an jedem äußeren Feld hängt ein Stück Fels nach unten
  unterseite(g, z) {
    const F = z.felder;
    // weicher Schatten unter der ganzen Insel
    const R = z.R, rx = (R * 1.5 + 1) * S, ry = (R + 0.5) * 1.7320508 * S * K;
    const sch = g.createRadialGradient(0, ry * 0.9, 0, 0, ry * 0.9, rx * 1.1);
    sch.addColorStop(0, 'rgba(0,0,0,.35)'); sch.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sch; g.beginPath(); g.ellipse(0, ry * 0.9, rx * 1.1, ry * 0.9, 0, 0, Math.PI * 2); g.fill();
    for (const i of this.reihe) {
      const f = F[i], [x, y] = pos(f.q, f.r);
      for (let k = 0; k < 3; k++) {
        if (this.kanten[i][k] >= 0) continue;
        const [ax, ay] = ECKEN[k], [bx, by] = ECKEN[(k + 1) % 6];
        const d1 = 14 + hash(f.q, f.r, k) * 26, d2 = 14 + hash(f.q, f.r, k + 7) * 26, mitte = Math.max(d1, d2) + 10 + hash(f.q, f.r, k + 3) * 26;
        const oy = y + SOCKEL;
        const v = g.createLinearGradient(0, oy, 0, oy + mitte);
        v.addColorStop(0, '#2A2B26'); v.addColorStop(0.55, 'rgba(30,32,29,.7)'); v.addColorStop(1, 'rgba(22,26,27,0)');
        g.fillStyle = v;
        g.beginPath();
        g.moveTo(x + ax, oy + ay); g.lineTo(x + bx, oy + by);
        g.lineTo(x + bx * 0.85, oy + by + d2);
        g.lineTo(x + (ax + bx) / 2 + (hash(f.q, k, 4) - 0.5) * 10, oy + (ay + by) / 2 + mitte);
        g.lineTo(x + ax * 0.85, oy + ay + d1);
        g.closePath(); g.fill();
      }
    }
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

  feld(g, z, i, t, zeit) {
    const f = z.felder[i], [x, y] = this.feldMitte(i), tief = SOCKEL - this.tiefe(f);
    const L = f.nebel ? 0 : (this.licht[i] || 0);
    const ton = c => mix(mix(c, NACHT, (1 - L) * 0.32), WARM, L * 0.1);
    const flaeche = (a, b, farbe) => {
      g.beginPath();
      g.moveTo(x + ECKEN[a][0], y + ECKEN[a][1]); g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1]);
      g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1] + tief); g.lineTo(x + ECKEN[a][0], y + ECKEN[a][1] + tief);
      g.closePath(); g.fillStyle = farbe; g.fill();
    };
    if (f.nebel) {
      const s = FARBE.schleier.seite;
      flaeche(3, 2, css(s[0])); flaeche(2, 1, css(s[1])); flaeche(1, 0, css(s[2]));
      this.polygon(g, x, y); g.fillStyle = css(FARBE.schleier.oben); g.fill();
      return;
    }
    const seite = f.typ === 'fels' ? FARBE.seite.stein : FARBE.seite.erde;
    flaeche(3, 2, css(ton(seite[0]))); flaeche(2, 1, css(ton(seite[1]))); flaeche(1, 0, css(ton(seite[2])));
    // Grasnarbe oben an der Seite
    if (f.typ === 'wiese' || f.typ === 'wald') {
      g.fillStyle = css(ton(FARBE.seite.gras));
      for (const [a, b] of [[3, 2], [2, 1], [1, 0]]) {
        g.beginPath();
        g.moveTo(x + ECKEN[a][0], y + ECKEN[a][1]); g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1]);
        g.lineTo(x + ECKEN[b][0], y + ECKEN[b][1] + 4); g.lineTo(x + ECKEN[a][0], y + ECKEN[a][1] + 4);
        g.closePath(); g.fill();
      }
    }
    this.polygon(g, x, y);
    const basis = f.bau === 'acker' ? FARBE.boden.acker : FARBE.boden[f.typ] || FARBE.boden.wiese;
    const v = (hash(f.q, f.r) - 0.5) * 0.07;
    g.fillStyle = css(ton(v >= 0 ? mix(basis, [255, 255, 255], v) : mix(basis, [0, 0, 0], -v)));
    g.fill();
    // Weicher Glanz von hinten links, Kanten
    const gl = g.createLinearGradient(x - S, y - SY, x + S * 0.3, y + SY);
    gl.addColorStop(0, 'rgba(255,255,240,.07)'); gl.addColorStop(1, 'rgba(255,255,240,0)');
    g.fillStyle = gl; g.fill();
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x + ECKEN[3][0], y + ECKEN[3][1]); g.lineTo(x + ECKEN[4][0], y + ECKEN[4][1]); g.lineTo(x + ECKEN[5][0], y + ECKEN[5][1]); g.lineTo(x + ECKEN[0][0], y + ECKEN[0][1]);
    g.strokeStyle = 'rgba(255,255,255,.09)'; g.stroke();
    g.beginPath(); g.moveTo(x + ECKEN[3][0], y + ECKEN[3][1]); g.lineTo(x + ECKEN[2][0], y + ECKEN[2][1]); g.lineTo(x + ECKEN[1][0], y + ECKEN[1][1]); g.lineTo(x + ECKEN[0][0], y + ECKEN[0][1]);
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.stroke();
    const frisch = Math.max(f.licht ?? -9, f.baut ?? -9, f.weg ?? -9);
    if (t - frisch < 1.2 && t >= frisch) { g.globalAlpha = (1 - (t - frisch) / 1.2) * 0.35; this.polygon(g, x, y); g.fillStyle = FARBE.gold; g.fill(); g.globalAlpha = 1; }
    if (f.besonders) this.besonders(g, f, x, y, zeit);
    this.gelaende(g, f, x, y, t, zeit);
    if (f.bau) this.gebaeude(g, z, f, i, x, y, t, zeit);
  }

  // Wolken über einem Nebelfeld; Funde glitzern durch
  nebelFeld(g, z, i, zeit, st = 'hoch') {
    const f = z.felder[i], [x, y] = this.feldMitte(i);
    for (let k = 0; k < (st === 'niedrig' ? 1 : 2); k++) {
      const ph = hash(f.q, f.r, k) * 6.28, w = S * (2.05 + k * 0.35 + hash(f.q, f.r, k + 5) * 0.3), h = w * 0.68;
      const wx = x - w / 2 + Math.sin(zeit * 0.15 + ph) * 7 + (k ? 10 : -6), wy = y - h * 0.62 - k * 6 + Math.cos(zeit * 0.12 + ph) * 4;
      g.globalAlpha = 0.86 - k * 0.14;
      g.drawImage(this.wolken[Math.floor(hash(f.q, f.r, k + 9) * 4)], wx, wy, w, h);
    }
    g.globalAlpha = 1;
    if (f.fund) {
      const p = 0.5 + 0.5 * Math.sin(zeit * 2 + f.q * 1.7);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.35 + 0.4 * p; g.drawImage(this.glanz, x - 16, y - 30, 32, 32);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
  }

  // Lichte Ränder: ein Hauch Dunst über Feldern direkt am Nebel
  randDunst(g, z, zeit) {
    const F = z.felder;
    for (const i of this.reihe) {
      if (F[i].nebel) continue;
      const [x, y] = this.feldMitte(i);
      this.kanten[i].forEach((j, k) => {
        if (j < 0 || !F[j].nebel) return;
        const [ax, ay] = ECKEN[k], [bx, by] = ECKEN[(k + 1) % 6];
        const mx = x + (ax + bx) / 2 * 0.8, my = y + (ay + by) / 2 * 0.8 - 6;
        g.globalAlpha = 0.32 + Math.sin(zeit * 0.4 + i + k) * 0.05;
        g.drawImage(this.dunst, mx - S * 0.8, my - S * 0.45, S * 1.6, S * 0.9);
      });
    }
    g.globalAlpha = 1;
  }

  // Warmer Schein um die Lichtquellen
  lichtschein(g, z, zeit) {
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, s] of this.quellen || []) {
      const fl = 1 + 0.04 * Math.sin(zeit * 5 + x);
      const w = r * 1.2 * fl;
      g.globalAlpha = 0.11 * s;
      g.drawImage(this.glanz, x - w, y - w * K - 10, w * 2, w * 2 * K);
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }

  // Feine Linien zwischen den Regionen
  regionsGrenzen(g, z, ui) {
    if (!z.regionen?.length) return;
    const F = z.felder, hreg = ui.hover >= 0 && ui.hover != null ? F[ui.hover]?.reg : -1;
    g.lineCap = 'round';
    for (const i of this.reihe) {
      const f = F[i], [x, y] = this.feldMitte(i);
      this.kanten[i].forEach((j, k) => {
        if (j < 0 || F[j].reg === f.reg || j < i) return;
        if (f.nebel && F[j].nebel) return;
        const [ax, ay] = ECKEN[k], [bx, by] = ECKEN[(k + 1) % 6];
        const hell = f.reg === hreg || F[j].reg === hreg;
        g.strokeStyle = hell ? 'rgba(245,226,180,.7)' : 'rgba(236,228,206,.26)';
        g.lineWidth = (hell ? 2.2 : 1.4) / this.cam.zoom;
        g.setLineDash([5 / this.cam.zoom, 5 / this.cam.zoom]);
        g.beginPath(); g.moveTo(x + ax, y + ay); g.lineTo(x + bx, y + by); g.stroke();
      });
    }
    g.setLineDash([]);
  }

  // Namen der Regionen: beim Erkunden alle, sonst die unter dem Zeiger
  regionsNamen(g, z, ui) {
    if (!z.regionen?.length || !this.regMitte) return;
    const F = z.felder, hreg = ui.hover >= 0 && ui.hover != null ? F[ui.hover]?.reg : -1;
    const alle = ui.modus?.art === 'lichten' || ui.zeigeRegionen;
    // Beim Erkunden nur Regionen zeigen, die man sieht oder gerade erreichen kann
    const sichtbar = new Set();
    if (alle) z.felder.forEach((f, i) => { if (!f.nebel || ui.modus?.gueltig?.(i)) sichtbar.add(f.reg); });
    for (const reg of z.regionen) {
      if (!(alle && (sichtbar.has(reg.id) || ui.zeigeRegionen)) && reg.id !== hreg) continue;
      const m = this.regMitte[reg.id];
      if (!m) continue;
      const st = regionStand(z, reg.id);
      const [x, y] = [m[0], m[1] - (reg.id === 0 ? 70 : 34)];
      this.schild(g, x, y, reg.name, reg.erschlossen ? 'erschlossen' : `${st.licht}/${st.alle}`, reg.erschlossen);
    }
  }

  schild(g, x, y, titel, unter, gold) {
    const z = 1 / this.cam.zoom;
    g.save(); g.translate(x, y); g.scale(z, z);
    g.font = '700 14px Alegreya, Georgia, serif';
    const b1 = g.measureText(titel).width;
    g.font = '600 11px Figtree, system-ui, sans-serif';
    const b2 = g.measureText(unter).width;
    const b = Math.max(b1, b2) + 24, h = 38;
    g.fillStyle = 'rgba(18,23,25,.82)'; g.strokeStyle = gold ? 'rgba(235,199,126,.55)' : 'rgba(226,232,229,.16)'; g.lineWidth = 1;
    g.beginPath(); g.roundRect(-b / 2, -h / 2, b, h, 12); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#EDEBE4'; g.font = '700 14px Alegreya, Georgia, serif'; g.fillText(titel, 0, -6);
    g.fillStyle = gold ? FARBE.gold : '#9AA39F'; g.font = '600 11px Figtree, system-ui, sans-serif'; g.fillText(unter, 0, 9);
    g.restore();
  }

  // Werkzeug aktiv: Felder hervorheben; beim Bauen steht der Bonus direkt auf dem Feld
  modusZeigen(g, z, zeit, ui) {
    const m = ui.modus, farbe = m.art === 'abreissen' ? FARBE.rose : FARBE.gold;
    const marken = [];
    let best = 0;
    for (const i of this.reihe) {
      if (!m.gueltig(i)) continue;
      const [x, y] = this.feldMitte(i);
      this.polygon(g, x, y);
      g.strokeStyle = farbe; g.globalAlpha = 0.4 + 0.15 * Math.sin(zeit * 3); g.lineWidth = 2 / this.cam.zoom; g.stroke();
      g.globalAlpha = 1;
      if (m.art === 'bauen') {
        const b = bonusFuer(z, m.typ, i);
        const prozent = b.prozent + b.region;
        const text = [];
        if (prozent > 0.001) text.push(`+${Math.round(prozent * 100)} %`);
        if (b.besonders) text.push('×2');
        if (b.betten) text.push(`+${b.betten} Bett`);
        const wert = (1 + prozent) * (b.besonders ? 2 : 1) + b.betten * 0.3;
        if (text.length) marken.push({ x, y, text: text.join(' '), wert });
        best = Math.max(best, wert);
      }
    }
    for (const mk of marken) this.marke(g, mk.x, mk.y - 2, mk.text, mk.wert >= best - 0.001 && best > 1);
  }

  marke(g, x, y, text, hervor) {
    const z = 1 / this.cam.zoom;
    g.save(); g.translate(x, y); g.scale(z, z);
    g.font = '700 12px Figtree, system-ui, sans-serif';
    const b = g.measureText(text).width + 14;
    g.fillStyle = hervor ? FARBE.gold : 'rgba(18,23,25,.85)';
    g.beginPath(); g.roundRect(-b / 2, -10, b, 20, 10); g.fill();
    if (!hervor) { g.strokeStyle = 'rgba(235,199,126,.45)'; g.lineWidth = 1; g.stroke(); }
    g.fillStyle = hervor ? '#1E2122' : FARBE.gold; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 0, 0.5);
    g.restore();
  }

  // Ausgewähltes Gebäude: Umriss und welche Nachbarn ihm helfen
  auswahlZeigen(g, z, i) {
    const f = z.felder[i];
    this.umriss(g, i, 'rgba(245,232,200,.9)', 2.5);
    if (!f.bau) return;
    const gd = GEBAEUDE[f.bau];
    for (const j of nachbarn(z, i)) {
      const h = z.felder[j];
      if (h.nebel) continue;
      let b = 0;
      for (const [was, wert] of Object.entries(gd.nachbar || {})) if (h.typ === was || h.bau === was) b += was === 'brunnen' ? wert * h.stufe * (h.besonders ? 2 : 1) : wert;
      if (f.bau === 'huette' && h.bau === 'brunnen') { const [x, y] = this.feldMitte(j); this.umriss(g, j, 'rgba(156,194,174,.85)', 2); this.marke(g, x, y, '+1 Bett', false); continue; }
      if (!b) continue;
      const [x, y] = this.feldMitte(j);
      this.umriss(g, j, 'rgba(156,194,174,.85)', 2);
      this.marke(g, x, y, `+${Math.round(b * 100)} %`, false);
    }
  }

  // Kleine Abzeichen über Gebäuden, die gerade nicht arbeiten
  abzeichen(g, z, zeit) {
    for (const [i, art] of this.zustand) {
      const f = z.felder[i];
      if (!f?.bau || f.nebel) continue;
      const [x, y] = this.feldMitte(i), zz = 1 / this.cam.zoom, hoch = y - 58 + Math.sin(zeit * 2 + i) * 1.5;
      g.save(); g.translate(x, hoch); g.scale(zz, zz);
      const text = art === 'voll' ? 'Lager voll' : art === 'ruhe' ? 'nichts zu verkaufen' : 'niemand da';
      g.font = '600 11px Figtree, system-ui, sans-serif';
      const b = g.measureText(text).width + 30;
      g.fillStyle = 'rgba(18,23,25,.86)'; g.strokeStyle = art === 'leer' ? 'rgba(217,154,150,.6)' : 'rgba(235,199,126,.5)'; g.lineWidth = 1;
      g.beginPath(); g.roundRect(-b / 2, -10, b, 20, 10); g.fill(); g.stroke();
      g.translate(-b / 2 + 12, 0);
      if (art === 'leer') this.glyphe(g, 'leute', 12, '#D99A96');
      else if (art === 'voll') this.glyphe(g, 'kiste', 12, FARBE.gold);
      else this.glyphe(g, 'muenzen', 11, '#9AA39F');
      g.fillStyle = '#DAD8D0'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, 9, 0.5);
      g.restore();
    }
  }

  // Ertrag sichtbar machen: kleine Zahlen steigen von den Gebäuden auf
  ertragsZahlen(g, z, zeit, dt) {
    if (z.ende) return;
    for (const [i, e] of this.raten) {
      const f = z.felder[i];
      if (!f?.bau) continue;
      let a = this.akku.get(i);
      if (!a) { a = { m: {}, t: zeit + hash(i, 3) * 3 }; this.akku.set(i, a); }
      for (const [r, v] of Object.entries(e)) if (v > 0) a.m[r] = (a.m[r] || 0) + v * dt;
      if (zeit - a.t < 3.6) continue;
      a.t = zeit;
      for (const [r, v] of Object.entries(a.m)) {
        if (v < 1) continue;
        const n = Math.floor(v);
        a.m[r] -= n;
        if (this.pops.length < 40) this.pops.push({ i, r, n, t0: zeit, dx: (hash(i, this.pops.length) - 0.5) * 16 });
      }
    }
    const zz = 1 / this.cam.zoom;
    this.pops = this.pops.filter(p => zeit - p.t0 < 1.8);
    for (const p of this.pops) {
      const a = (zeit - p.t0) / 1.8, [x, y] = this.feldMitte(p.i);
      g.save(); g.translate(x + p.dx, y - 30 - a * 26); g.scale(zz, zz);
      g.globalAlpha = a < 0.15 ? a / 0.15 : 1 - Math.max(0, (a - 0.6) / 0.4);
      this.glyphe(g, p.r, 13, RES_FARBE[p.r]);
      g.font = '700 13px Figtree, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = 'rgba(14,18,20,.75)'; g.strokeText(`+${p.n}`, 9, 0.5);
      g.fillStyle = '#F2EEE4'; g.fillText(`+${p.n}`, 9, 0.5);
      g.restore();
    }
    g.globalAlpha = 1;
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

  // ---------- Gelände ----------
  besonders(g, f, x, y, zeit) {
    // Ein feiner goldener Ring und aufsteigende Funken zeigen das besondere Feld
    g.save();
    this.polygon(g, x, y); g.clip();
    const v = g.createRadialGradient(x, y, 0, x, y, S);
    v.addColorStop(0, 'rgba(240,200,120,.22)'); v.addColorStop(1, 'rgba(240,200,120,0)');
    g.fillStyle = v; g.fillRect(x - S, y - S, S * 2, S * 2);
    g.restore();
    for (let k = 0; k < 4; k++) {
      const ph = (zeit * 0.3 + hash(f.q, f.r, k)) % 1;
      const px = x + (hash(f.q, k, 2) - 0.5) * S * 1.1, py = y + (hash(f.r, k, 3) - 0.5) * SY - ph * 34;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      g.fillStyle = '#F6DDA0'; g.beginPath(); g.arc(px, py, 1.4, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  gelaende(g, f, x, y, t, zeit) {
    const hz = (k) => hash(f.q * 7 + k, f.r * 13 - k, 5);
    if (f.bau === 'acker') {
      g.save(); this.polygon(g, x, y); g.clip();
      g.strokeStyle = 'rgba(70,56,30,.35)'; g.lineWidth = 3;
      for (let k = -5; k <= 5; k++) { g.beginPath(); g.moveTo(x - S + k * 11, y + SY); g.lineTo(x + k * 11 + S * 0.4, y - SY); g.stroke(); }
      // wogendes Korn
      for (let k = 0; k < 22; k++) {
        const px = x + (hz(k) - 0.5) * S * 1.4, py = y + (hz(k + 20) - 0.5) * SY * 1.6, w = Math.sin(zeit * 1.6 + px * 0.08) * 1.2;
        g.strokeStyle = '#C9AE6A'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + w, py - 6); g.stroke();
        g.fillStyle = '#E2C987'; g.beginPath(); g.ellipse(px + w, py - 7, 1.3, 2.4, 0, 0, Math.PI * 2); g.fill();
      }
      g.restore();
      return;
    }
    if (f.typ === 'wiese') {
      if (f.bau) return;
      g.strokeStyle = 'rgba(52,70,44,.55)'; g.lineWidth = 1.3;
      for (let k = 0; k < 6; k++) {
        const px = x + (hz(k) - 0.5) * S * 1.2, py = y + (hz(k + 9) - 0.5) * SY * 1.4;
        g.beginPath(); g.moveTo(px - 3, py - 4); g.lineTo(px, py); g.lineTo(px + 3, py - 5); g.stroke();
      }
      if (hz(30) < 0.6) for (let k = 0; k < 3; k++) {
        const px = x + (hz(k + 40) - 0.5) * S, py = y + (hz(k + 50) - 0.5) * SY;
        g.fillStyle = k % 2 ? '#D8CFB4' : '#C9A7A0'; g.beginPath(); g.arc(px, py - 2, 1.5, 0, Math.PI * 2); g.fill();
      }
      if (f.besonders) { g.fillStyle = 'rgba(40,30,20,.35)'; g.beginPath(); g.ellipse(x, y + 2, S * 0.45, SY * 0.45, 0, 0, Math.PI * 2); g.fill(); }
    } else if (f.typ === 'wasser') {
      g.save(); this.polygon(g, x, y); g.clip();
      const sp = g.createLinearGradient(x, y - SY, x, y + SY);
      sp.addColorStop(0, 'rgba(160,190,195,.18)'); sp.addColorStop(1, 'rgba(20,40,50,.15)');
      g.fillStyle = sp; g.fillRect(x - S, y - SY, S * 2, SY * 2);
      g.strokeStyle = 'rgba(210,228,228,.3)'; g.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) {
        const ph = (zeit * 0.22 + hz(k)) % 1, px = x + (hz(k + 3) - 0.5) * S, py = y + (hz(k + 6) - 0.5) * SY;
        g.globalAlpha = Math.sin(ph * Math.PI); g.beginPath(); g.ellipse(px, py, 6 + ph * 14, (6 + ph * 14) * K, 0, 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 1;
      if (f.besonders) {
        g.fillStyle = 'rgba(200,235,235,.35)';
        for (let k = 0; k < 5; k++) { const a = zeit * 0.8 + k * 1.25; g.beginPath(); g.arc(x + Math.cos(a) * 12, y + Math.sin(a) * 6, 2, 0, Math.PI * 2); g.fill(); }
      }
      g.restore();
      if (!f.bau && !f.besonders) {
        // Seerosen und Schilf
        if (hz(31) < 0.5) { g.fillStyle = '#5E7A5A'; g.beginPath(); g.ellipse(x + (hz(32) - 0.5) * 30, y + (hz(33) - 0.5) * 12, 5, 2.6, 0, 0, Math.PI * 2); g.fill(); }
        if (hz(34) < 0.5) { g.strokeStyle = '#6F7F55'; g.lineWidth = 1.4; const sx = x - 22 + hz(35) * 10, sy = y + 6; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(sx + k * 2.5, sy); g.lineTo(sx + k * 2.5 + Math.sin(zeit + k) * 1.2, sy - 10 - k % 2 * 3); g.stroke(); } }
      }
    } else if (f.typ === 'fels') {
      if (f.besonders && !f.bau) {
        // Erzader: helle Adern im Stein
        g.strokeStyle = 'rgba(236,204,140,.6)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x - 20, y + 4); g.lineTo(x - 6, y - 2); g.lineTo(x + 4, y + 3); g.lineTo(x + 18, y - 4); g.stroke();
      }
      const n = f.bau ? 1 : 3;
      for (let k = 0; k < n; k++) {
        const px = x + (f.bau ? -26 : (hz(k) - 0.5) * S * 0.9), py = y + (f.bau ? -2 : (hz(k + 4) - 0.5) * SY), s = 8 + hz(k + 8) * 9;
        this.felsbrocken(g, px, py, s);
      }
    } else if (f.typ === 'wald') {
      const plaetze = f.bau ? [[-24, -6], [22, -12]] : [[-16, -6], [13, -11], [-1, 9], [20, 6]];
      const anz = f.bau ? 2 : 3 + (hz(40) < 0.5 ? 1 : 0);
      for (let k = 0; k < anz; k++) {
        const [px, py] = plaetze[k], s = 0.82 + hz(k + 3) * 0.3, n = Math.sin(zeit * 1.1 + hz(k) * 6) * 0.035;
        if (hz(k + 60) < 0.3) this.laubbaum(g, x + px + (hz(k) - 0.5) * 6, y + py, s, n);
        else this.baum(g, x + px + (hz(k) - 0.5) * 6, y + py, s, n);
      }
      if (f.besonders && !f.bau) this.eiche(g, x + 2, y + 2, zeit);
    }
  }

  felsbrocken(g, px, py, s) {
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(px + 2, py + 2, s * 1.05, s * 0.32, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(px - s, py + 2); g.lineTo(px - s * 0.45, py - s * 0.85); g.lineTo(px + s * 0.45, py - s * 0.75); g.lineTo(px + s, py + 2); g.closePath();
    g.fillStyle = '#9A9384'; g.fill();
    g.beginPath(); g.moveTo(px + s * 0.05, py - s * 0.8); g.lineTo(px + s * 0.45, py - s * 0.75); g.lineTo(px + s, py + 2); g.lineTo(px + s * 0.1, py + 2); g.closePath();
    g.fillStyle = '#6C675D'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px - s, py + 2); g.lineTo(px - s * 0.45, py - s * 0.85); g.lineTo(px + s * 0.05, py - s * 0.8); g.stroke();
  }

  baum(g, x, y, s, neig) {
    g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, 0, neig, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(4, 1, 14, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = FARBE.stamm; g.fillRect(-2.5, -8, 5, 9);
    const krone = () => { g.beginPath(); g.moveTo(0, -50); g.lineTo(12, -32); g.lineTo(7, -32); g.lineTo(17, -17); g.lineTo(10, -17); g.lineTo(20, -5); g.lineTo(-20, -5); g.lineTo(-10, -17); g.lineTo(-17, -17); g.lineTo(-7, -32); g.lineTo(-12, -32); g.closePath(); };
    krone(); g.fillStyle = FARBE.nadel; g.fill();
    g.beginPath(); g.moveTo(0, -50); g.lineTo(12, -32); g.lineTo(7, -32); g.lineTo(17, -17); g.lineTo(10, -17); g.lineTo(20, -5); g.lineTo(0, -5); g.closePath();
    g.fillStyle = FARBE.nadelLicht; g.fill();
    g.restore();
  }

  laubbaum(g, x, y, s, neig) {
    g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, 0, neig, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(4, 1, 14, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = FARBE.stamm; g.fillRect(-2.5, -14, 5, 15);
    g.fillStyle = FARBE.laub;
    for (const [cx, cy, r] of [[-7, -24, 10], [7, -26, 10], [0, -34, 11], [0, -20, 9]]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = FARBE.laubLicht;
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

  gebaeude(g, z, f, i, x, y, t, zeit) {
    const s = Math.min(1, (t - (f.baut ?? -9)) / 0.6);
    if (s <= 0) return;
    const e = s < 1 ? 1 + Math.sin(s * Math.PI) * 0.12 : 1;
    const st = f.stufe || 1, alpha = g.globalAlpha;
    g.save(); g.translate(x, y + 4); g.scale(Math.min(1, s * 1.4) * e, Math.min(1, s * 1.2) * e);
    switch (f.bau) {
      case 'feuer': {
        for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; g.fillStyle = k % 2 ? '#86887F' : '#9FA197'; g.beginPath(); g.ellipse(Math.cos(a) * 13, Math.sin(a) * 6.5 - 4, 4.5, 3, 0, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#5A4232'; g.save(); g.translate(0, -5); g.rotate(0.5); g.fillRect(-9, -2, 18, 4); g.rotate(-1); g.fillRect(-9, -2, 18, 4); g.restore();
        // Bänke
        g.fillStyle = '#6E543F'; g.fillRect(-30, 2, 14, 4); g.fillRect(17, -12, 14, 4);
        const fl = (1 + 0.12 * Math.sin(zeit * 9) + 0.08 * Math.sin(zeit * 13.7)) * (1 + (st - 1) * 0.06);
        g.save(); g.translate(0, -6); g.scale(2 - fl, fl);
        g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(9, -10, 6, -2); g.quadraticCurveTo(0, 3, -6, -2); g.quadraticCurveTo(-9, -10, 0, -24); g.fillStyle = '#E58F48'; g.fill();
        g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(5, -6, 3, -1); g.quadraticCurveTo(0, 1, -3, -1); g.quadraticCurveTo(-5, -6, 0, -13); g.fillStyle = '#FFE2A8'; g.fill();
        g.restore();
        for (let k = 0; k < 5; k++) { const ph = (zeit * 0.6 + k / 5) % 1; g.globalAlpha = alpha * (1 - ph); g.fillStyle = '#FFD28A'; g.fillRect(Math.sin(ph * 6 + k) * 6, -24 - ph * 34, 1.6, 1.6); }
        g.globalAlpha = alpha;
        break;
      }
      case 'huette': {
        const b = 30 + Math.min(st, 5) * 1.5, h = 18 + Math.min(st, 6) * 2.5;
        this.haus(g, b, h, FARBE.wand, FARBE.wandS, FARBE.dach, FARBE.dachS, st >= 4 ? 2 : 1, true);
        if (this.B?.bew.get(i)) this.rauch(g, b * 0.12 + 2.5, -h - b * 0.5, zeit, hash(i, 1));
        if (st >= 3) { g.fillStyle = '#6E543F'; g.fillRect(-b / 2 - 10, -6, 8, 6); g.fillStyle = '#8FA36F'; g.beginPath(); g.arc(-b / 2 - 6, -8, 4, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'holz': {
        g.translate(4, 6);
        this.haus(g, 24, 15, '#B59D79', '#8A765A', '#6A4C37', '#523A2A');
        g.fillStyle = FARBE.holz;
        const n = Math.min(6, 2 + st);
        for (let k = 0; k < n; k++) { const px = 16 + (k % 3) * 7, py = -4 - Math.floor(k / 3) * 6; g.fillStyle = FARBE.holz; g.beginPath(); g.ellipse(px, py, 3.6, 3.2, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = FARBE.holzHell; g.beginPath(); g.ellipse(px, py, 1.6, 1.4, 0, 0, Math.PI * 2); g.fill(); }
        // Hackklotz mit Axt
        g.fillStyle = '#6E543F'; g.fillRect(-26, -6, 9, 6); g.fillStyle = '#A88A64'; g.fillRect(-26, -7, 9, 2);
        g.strokeStyle = '#5A4636'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-21, -7); g.lineTo(-17, -15); g.stroke();
        g.fillStyle = '#9EA19A'; g.fillRect(-19, -17, 5, 3);
        break;
      }
      case 'acker': {
        if (st >= 2) { g.strokeStyle = '#5A4636'; g.lineWidth = 2; g.beginPath(); g.moveTo(16, 0); g.lineTo(16, -22); g.moveTo(9, -16); g.lineTo(23, -16); g.stroke(); g.fillStyle = '#C7A25E'; g.beginPath(); g.arc(16, -25, 3.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#7A6A5A'; g.fillRect(12, -18, 8, 7); }
        if (st >= 4) { g.fillStyle = '#C9AE6A'; g.beginPath(); g.ellipse(-20, -4, 6, 7, 0, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'stein': {
        g.translate(6, 2);
        g.fillStyle = FARBE.steinDunkel; g.fillRect(-4, -12, 10, 8);
        g.fillStyle = FARBE.steinHell; g.fillRect(-16, -8, 10, 8); g.fillRect(-6, -4, 10, 8); g.fillRect(6, -6, 10, 8);
        g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(-16, -1, 10, 1.5); g.fillRect(-6, 3, 10, 1.5); g.fillRect(6, 1, 10, 1.5);
        // Kran
        g.strokeStyle = '#5A4636'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(18, 2); g.lineTo(18, -30); g.lineTo(2, -26); g.stroke();
        g.strokeStyle = 'rgba(40,35,30,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(4, -26); g.lineTo(4, -16 + Math.sin(zeit) * 2); g.stroke();
        g.fillStyle = FARBE.steinHell; g.fillRect(1, -16 + Math.sin(zeit) * 2, 6, 4);
        if (st >= 3) { g.fillStyle = FARBE.steinHell; g.fillRect(-12, -16, 10, 8); }
        break;
      }
      case 'steg': {
        g.fillStyle = FARBE.holz; g.fillRect(-26, -6, 40, 8);
        g.fillStyle = FARBE.holzHell; for (let k = 0; k < 6; k++) g.fillRect(-25 + k * 7, -6, 1.5, 8);
        g.fillStyle = '#4A3B2E'; g.fillRect(-24, 2, 3, 6); g.fillRect(8, 2, 3, 6);
        const w = Math.sin(zeit * 1.4) * 1.5;
        g.fillStyle = '#6E4F39'; g.beginPath(); g.moveTo(14, 6 + w); g.lineTo(32, 6 + w); g.lineTo(28, 12 + w); g.lineTo(17, 12 + w); g.closePath(); g.fill();
        g.fillStyle = '#8A8F86'; g.fillRect(-22, -14, 2, 8); g.strokeStyle = 'rgba(220,220,210,.4)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-21, -14); g.quadraticCurveTo(-12, -16, -8, 4); g.stroke();
        break;
      }
      case 'markt': {
        // Stand mit gestreiftem Dach, Kisten und Säcken
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(4, 1, 26, 7, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#6E543F'; g.fillRect(-20, -22, 3, 22); g.fillRect(17, -22, 3, 22);
        g.fillStyle = '#8A6A4C'; g.fillRect(-20, -9, 40, 9);
        g.fillStyle = '#A3825E'; g.fillRect(-20, -11, 40, 3);
        for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#D9CCB0' : '#9C5B4B'; g.beginPath(); g.moveTo(-24 + k * 9.6, -22); g.lineTo(-24 + (k + 1) * 9.6, -22); g.lineTo(-24 + (k + 1) * 9.6 + 1, -30); g.lineTo(-24 + k * 9.6 + 1, -30); g.closePath(); g.fill(); }
        g.fillStyle = '#7E4A3D'; g.fillRect(-24, -23, 48, 2);
        g.fillStyle = '#DCC07E'; g.beginPath(); g.arc(-10, -13, 3, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(-5, -13, 3, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#B48A60'; g.fillRect(4, -16, 8, 5);
        g.fillStyle = '#A88A64'; g.fillRect(22, -8, 9, 8); g.fillStyle = '#C9B48E'; g.beginPath(); g.ellipse(-27, -4, 5, 6, 0, 0, Math.PI * 2); g.fill();
        if (st >= 3) { g.fillStyle = FARBE.gold; g.beginPath(); g.arc(0, -34, 3, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'lager': {
        this.haus(g, 40, 22, '#9A8264', '#78644B', '#5B5750', '#45433D', 0);
        g.fillStyle = '#5A4636'; g.fillRect(-7, -16, 14, 16);
        g.strokeStyle = '#7A664D'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-7, -16); g.lineTo(7, 0); g.moveTo(7, -16); g.lineTo(-7, 0); g.stroke();
        g.fillStyle = FARBE.holzHell; g.fillRect(-30, -9, 9, 9); g.fillRect(-26, -17, 8, 8);
        if (st >= 2) { g.fillStyle = '#C9B48E'; g.beginPath(); g.ellipse(28, -5, 5, 6, 0, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case 'brunnen': {
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(3, 2, 18, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#7C776C'; g.beginPath(); g.ellipse(0, -2, 13, 6, 0, 0, Math.PI * 2); g.fill(); g.fillRect(-13, -8, 26, 6);
        g.fillStyle = '#9A9486'; g.beginPath(); g.ellipse(0, -8, 13, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#2E4A52'; g.beginPath(); g.ellipse(0, -8, 9, 3.8, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(200,230,230,.35)'; g.beginPath(); g.ellipse(-2, -9, 3, 1, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#5A4636'; g.fillRect(-12, -30, 3, 22); g.fillRect(9, -30, 3, 22);
        g.beginPath(); g.moveTo(-16, -28); g.lineTo(0, -38); g.lineTo(16, -28); g.closePath(); g.fillStyle = FARBE.dach; g.fill();
        g.beginPath(); g.moveTo(0, -38); g.lineTo(16, -28); g.lineTo(0, -28); g.closePath(); g.fillStyle = FARBE.dachS; g.fill();
        g.strokeStyle = 'rgba(60,50,40,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -28); g.lineTo(0, -18 + Math.sin(zeit * 0.7) * 2); g.stroke();
        g.fillStyle = '#7A5A40'; g.fillRect(-2.5, -18 + Math.sin(zeit * 0.7) * 2, 5, 4);
        break;
      }
      case 'rathaus': {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(4, 2, 32, 8, 0, 0, Math.PI * 2); g.fill();
        // Haupthaus
        g.fillStyle = '#C9C0AC'; g.fillRect(-26, -24, 40, 24);
        g.fillStyle = '#9D9583'; g.fillRect(4, -24, 10, 24);
        g.beginPath(); g.moveTo(-30, -22); g.lineTo(-6, -38); g.lineTo(18, -22); g.closePath(); g.fillStyle = FARBE.schiefer; g.fill();
        g.beginPath(); g.moveTo(-6, -38); g.lineTo(18, -22); g.lineTo(-6, -22); g.closePath(); g.fillStyle = FARBE.schieferS; g.fill();
        // Turm
        g.fillStyle = '#BDB49F'; g.fillRect(12, -44, 14, 44);
        g.fillStyle = '#958D7B'; g.fillRect(21, -44, 5, 44);
        g.beginPath(); g.moveTo(10, -44); g.lineTo(19, -60); g.lineTo(28, -44); g.closePath(); g.fillStyle = FARBE.schiefer; g.fill();
        g.fillStyle = '#E7DDC6'; g.beginPath(); g.arc(19, -36, 4, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#4A443C'; g.lineWidth = 1; g.beginPath(); g.moveTo(19, -36); g.lineTo(19, -39); g.moveTo(19, -36); g.lineTo(21, -36); g.stroke();
        // Fahne
        g.strokeStyle = '#4A3B2E'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(19, -60); g.lineTo(19, -72); g.stroke();
        const w = Math.sin(zeit * 3) * 1.5;
        g.fillStyle = FARBE.gold; g.beginPath(); g.moveTo(19, -72); g.lineTo(29, -69 + w); g.lineTo(19, -66); g.closePath(); g.fill();
        g.fillStyle = '#4A3A2E'; g.fillRect(-12, -12, 8, 12);
        g.fillStyle = FARBE.fenster; g.fillRect(-22, -18, 5, 5); g.fillRect(-1, -18, 5, 5); g.fillRect(16, -26, 4, 5);
        break;
      }
    }
    g.restore();
    // Fenster leuchten in der Dämmerung
    if ((f.bau === 'huette' && this.B?.bew.get(i)) || f.bau === 'rathaus') {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (0.45 + 0.08 * Math.sin(zeit * 2 + i));
      g.drawImage(this.glanz, x - 30, y - 40, 34, 34);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
    }
    // Ausbaustufe als kleine Punkte vorn am Feld
    if (st > 1 && f.bau !== 'feuer') {
      for (let k = 0; k < st - 1; k++) { g.fillStyle = FARBE.gold; g.beginPath(); g.arc(x - (st - 2) * 3.5 + k * 7, y + SY - 5, 2, 0, Math.PI * 2); g.fill(); }
    }
  }

  // ---------- Leute ----------
  leute(g, z, t) {
    const F = z.felder, liste = [];
    const feuer = F.findIndex(f => f.bau === 'feuer');
    for (const p of z.leute) {
      const heim = p.heim ?? feuer;
      if (heim < 0 || !F[heim]) continue;
      const [hx, hy] = this.feldMitte(heim), off = (hash(p.id, 3) - 0.5) * 22, offy = (hash(p.id, 4) - 0.5) * 10;
      let x, y, last = null, geht = false, dir = 1;
      if (p.job == null || !F[p.job]?.bau) {
        if (F[heim].bau === 'feuer') {
          // Am Feuer sitzen
          const [fx, fy] = this.feldMitte(feuer), a = p.ph * 6.28 + t * 0.04;
          x = fx + Math.cos(a) * 25; y = fy + 6 + Math.sin(a) * 12; dir = Math.cos(a) > 0 ? -1 : 1;
        } else {
          // Ohne Arbeit: vor dem eigenen Haus herumgehen und Brennholz sammeln
          const u = (t * 0.12 + p.ph * 7) % 2, k = u < 1 ? u : 2 - u;
          x = hx - 16 + k * 30 + off * 0.3; y = hy + 12 + offy * 0.5; geht = Math.abs(((t * 0.12 + p.ph * 7) % 1) - 0.5) < 0.42; dir = u < 1 ? 1 : -1;
          last = k > 0.7 ? 'holz' : null;
        }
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
      else if (last === 'markt') { g.fillStyle = FARBE.gold; g.beginPath(); g.arc(5, -8, 2.2, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
  }
}
