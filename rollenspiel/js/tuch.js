// Stoff an der Figur: Umhang, Mantelschoß, Zopf. Die Figur bringt ein grobes Gitter aus Zusatzknochen mit (Tuch_<Name>_<Reihe>_<Spalte>,
// aus Blender, Daten in userData.info der ersten Knochen). Hier schwingen die Gitterpunkte: Schwerkraft, Fahrtwind, Trägheit,
// Kapseln an Beinen, Rumpf und Armen halten den Stoff vom Körper weg. Die oberste Reihe hängt am Körper.
// Ohne diese Datei bleiben die Knochen starr an Brust und Hüfte, die Figur bleibt also auch dann heil.
import * as T from 'drei';

const SCHRITT = 1 / 60, G = 9.81, RAND = 0.012;
// Innere Reibung gegen den mitgehenden Körper, wenn die Figur keine eigene mitbringt. Ohne sie blieb der Umhang beim Loslaufen und bei Hieben in der Luft
// stehen, flog waagrecht hoch und fiel in Lagen zusammen
const REIBUNG = { umhang: 0.13 }, REIBUNG_SONST = 0.04;
// Umhang: Die oberen Reihen halten die Form der Schultern (Zug zur Ruhelage je Schritt), sonst drückt er sich durch die Kapuze darüber
const SCHULTER = [0, 0.4, 0.15, 0.05];
// Der Fuß hält nur Stoff zurück, der quer zu ihm liegt (Ferse beim Laufen). Beim ruhigen Gehen zeigt er zum Saum hin, der spränge sonst bei jedem Schritt darüber
const FUSS = 0.85;
const M = new T.Matrix4(), V = new T.Vector3();
const rein = n => n.replace(/[\[\].:/]/g, '');

export class Tuch {
  constructor(wurzel, info, knochen, koerper) {
    this.i = info; this.R = info.R; this.C = info.C; this.n = this.R * this.C; this.knochen = knochen; this.wurzel = wurzel;
    this.p = new Float32Array(this.n * 3); this.alt = new Float32Array(this.n * 3); this.zeigt = new Float32Array(this.n * 3); this.heim = new Uint8Array(this.n);
    // Halterung der obersten Reihe: Orte in den Körperknochen (Ruhelage)
    const ruhe = knochen.map(b => new T.Vector3().fromArray(b.userData.ruhe)), inv = k => new T.Matrix4().fromArray(k.userData.ruheInv);
    this.ort = knochen.map(b => new T.Vector3().fromArray(b.userData.ort));
    this.halt = info.halt.map((h, c) => h.map(([n, w]) => ({ b: koerper[rein(n)], w, v: ruhe[c].clone().applyMatrix4(inv(koerper[rein(n)])) })));
    this.kapseln = info.kapseln.map(k => ({ a: koerper[rein(k[0])], b: koerper[rein(k[4])],
      va: new T.Vector3(k[1], k[2], k[3]).applyMatrix4(inv(koerper[rein(k[0])])), vb: new T.Vector3(k[5], k[6], k[7]).applyMatrix4(inv(koerper[rein(k[4])])),
      ra: k[8] + (info.name === 'umhang' && k[0] === 'Hips' && k[4] !== 'Hips' ? 0.03 : 0), rb: k[9],   // Umhang: Platz für den Rock ums Gesäß
      A: new T.Vector3(), B: new T.Vector3(), bein: /Leg|Foot/.test(k[0]), fuss: /Foot/.test(k[0]), schenkel: /UpperLeg/.test(k[0]) }));
    // Loses Tuchende am Nacken (hinten = true, setzt die Art selbst): bleibt beim Bremsen und Zurückspringen im Rücken, statt durch Hals und Schulter nach vorn zu schlagen
    const nk = this.halt[0][0].b; this.hinten = false; this.nacken = nk; this.vornR = new T.Vector3(0, 0, 1).transformDirection(inv(nk)); this.obenR = new T.Vector3(0, 1, 0).transformDirection(inv(nk));
    // Umhang: Die vorderen Kanten hängen an den Oberarmen. Hebt der Held beide Arme über den Kopf (Ulti-Sprung), schwang der Schulterkragen nach innen vor das Gesicht.
    // Darum bleibt vor der Brust und neben dem Kopf eine Gasse frei: seite = auf welcher Seite des Körpers die Spalte hängt
    const br = info.name === 'umhang' && (koerper.Chest || koerper.Torso); this.brust = br || null;
    if (br) { const im = inv(br); this.achsenB = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)].map(v => v.transformDirection(im)); this.seite = ruhe.map(v => Math.sign(v.x) || 1); }
    // Der Umhang liegt hinter den Beinen wie der Rock außen darum: je Spalte die Richtung nach außen (hinten, an den Kanten etwas zur Seite) und die
    // Achse des Rumpfs, beides am Becken fest. umlauf = Umlaufsinn des Gitters von hinten gesehen
    const bk = info.name === 'umhang' && koerper.Hips; this.becken = bk || null;
    if (bk) {
      const C = info.C, im = inv(bk), u = (info.R - 2) * C, i = u + (C >> 1); this.achseH = new T.Vector3(0, 1, 0).transformDirection(im);
      this.hintenH = ruhe.slice(u, u + C).map(v => { const l = Math.hypot(v.x, v.z) || 1; return new T.Vector3(v.x / l * 0.5, 0, Math.min(-0.2, v.z / l) - 0.4).normalize().transformDirection(im); });
      this.umlauf = ruhe[i + 1].clone().sub(ruhe[i]).cross(ruhe[i + C].clone().sub(ruhe[i])).z < 0 ? 1 : -1;
    }
    const feder = info.feder ?? 0.007; this.feder = Array.from({ length: info.R }, (_, r) => (bk && SCHULTER[r]) || feder); this.daempf = info.daempf ?? REIBUNG[info.name] ?? REIBUNG_SONST;
    this.rock = info.name === 'rock'; this.dreh = new Float32Array(this.C * 3); this.achse = new Float32Array(3); this.sinn = 1;
    if (this.rock) { let y = 0; for (let c = 0; c < info.C; c++) { const a = ruhe[c], b = ruhe[(c + 1) % info.C]; y += (a.z - b.z) * (a.x + b.x); } this.sinn = Math.sign(y) || 1; }
    this.aussen = new Float32Array(this.C * 2);   // Rock: je Spalte die Richtung nach außen (x, z)
    // Geschlitzter Rock (vorn und hinten offen, jede Hälfte fällt über ihr Bein): zwei Bahnen mit doppelter Spalte an den Schlitzen,
    // die Reihen darüber sind zusammengenäht. naht = Partnerspalte, li/re = Nachbarn (an der Naht jenseits des Partners)
    const S = this.S = info.schlitz || 0, H = info.C / 2; this.naht = new Int8Array(info.C).fill(-1);
    if (S) { this.naht[0] = info.C - 1; this.naht[info.C - 1] = 0; this.naht[H - 1] = H; this.naht[H] = H - 1; }
    const nb = (c, d) => { let e = (c + d + info.C) % info.C; if (e === this.naht[c]) e = (e + d + info.C) % info.C; return e; };
    this.li = Array.from({ length: info.C }, (_, c) => nb(c, -1)); this.re = Array.from({ length: info.C }, (_, c) => nb(c, 1));
    // Verbindungen: längs steif, quer weich (Falten gehen auf und zu), Diagonalen und Biegung
    const saum = r => this.rock ? 1 + 0.12 * r / (info.R - 1) : 1;   // Rock: zum Saum etwas mehr Weite, fällt in Falten statt sich zusammenzuziehen
    const L = [], R = this.R, C = this.C, q = (r, c) => r * C + c, d = (a, b) => ruhe[a].distanceTo(ruhe[b]);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (r + 1 < R) L.push([q(r, c), q(r + 1, c), info.laengs[r][c], 1, 1.02, 0.9]);
      const spalt = S && this.naht[c] === c + 1;   // zwischen den Hälften: oben zusammengenäht, darunter offen
      if (spalt) { if (r < S) L.push([q(r, c), q(r, c + 1), 0, 1, 1, 0.5]); }
      else if (c + 1 < C) L.push([q(r, c), q(r, c + 1), info.quer[r][c] * saum(r), 0.8, 1 + (info.dehn - 1) * r / (R - 1), 0.3]);
      if (r + 1 < R && c + 1 < C && !spalt) { L.push([q(r, c), q(r + 1, c + 1), d(q(r, c), q(r + 1, c + 1)), 0.8, 1.25, 0.05], [q(r, c + 1), q(r + 1, c), d(q(r, c + 1), q(r + 1, c)), 0.8, 1.25, 0.05]); }
      if (r + 2 < R) L.push([q(r, c), q(r + 2, c), info.laengs[r][c] + info.laengs[r + 1][c], 0.8, 1.02, 0.03]);
    }
    if (S) for (let r = 0; r < S; r++) L.push([q(r, C - 1), q(r, 0), 0, 1, 1, 0.5]);
    if (info.zu) for (let r = 0; r < R; r++) L.push([q(r, C - 1), q(r, 0), d(q(r, C - 1), q(r, 0)) * saum(r), 0.62, 1 + (info.dehn - 1) * r / (R - 1), 0.12]);
    this.L = L; this.rest = 0; this.lauf = 0; this.ruhe = ruhe;
    this.rahmenRuhe = knochen.map((_, i) => this.rahmen(i, j => ruhe[j], new T.Matrix4()).transpose());
    this.eltern = [...new Set(knochen.map(b => b.parent))].map(o => ({ o, inv: new T.Matrix4() }));
    for (const b of knochen) { b.matrixAutoUpdate = false; b.userData.elternNr = this.eltern.findIndex(e => e.o === b.parent); }
    this.start = false;
  }

  // Achsenkreuz eines Gitterpunkts aus seinen Nachbarn (nur Drehung)
  rahmen(i, ort, ziel) {
    const { R, C } = this, r = (i / C) | 0, c = i % C, X = Tuch.x, Y = Tuch.y, Z = Tuch.z;
    Y.copy(ort(Math.min(R - 1, r + 1) * C + c)).sub(V.copy(ort(Math.max(0, r - 1) * C + c))).normalize();
    if (C > 1) {
      const S = this.S, n = this.naht[c], vor = S && r < S;   // über dem Schlitz läuft die Bahn durch
      const li = vor ? this.li[c] : S && n === (c + C - 1) % C ? c : this.i.zu ? (c + C - 1) % C : Math.max(0, c - 1);
      const re = vor ? this.re[c] : S && n === (c + 1) % C ? c : this.i.zu ? (c + 1) % C : Math.min(C - 1, c + 1);
      X.copy(ort(r * C + re)).sub(V.copy(ort(r * C + li)));
    } else X.copy(this.quer || Tuch.ex);
    X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
    return ziel.makeBasis(X, Y, Z);
  }

  // Weltorte von Halterung und Kapseln
  koerper() {
    const p = this.p;
    this.halt.forEach((h, c) => {
      let x = 0, y = 0, z = 0;
      for (const q of h) { V.copy(q.v).applyMatrix4(q.b.matrixWorld); x += V.x * q.w; y += V.y * q.w; z += V.z * q.w; }
      this.ziel[c * 3] = x; this.ziel[c * 3 + 1] = y; this.ziel[c * 3 + 2] = z;
    });
    if (this.rock) {
      const z = this.ziel, C = this.C; let mx = 0, mz = 0;
      for (let c = 0; c < C; c++) { mx += z[c * 3] / C; mz += z[c * 3 + 2] / C; }
      for (let c = 0; c < C; c++) { const x = z[c * 3] - mx, y = z[c * 3 + 2] - mz, l = Math.hypot(x, y) || 1; this.aussen[c * 2] = x / l; this.aussen[c * 2 + 1] = y / l; }
      // Gürtelring im Raum: Achse (zeigt zum Rumpf) und je Spalte die Richtung nach außen. So stimmen die Seiten auch im Fallen und Liegen
      const D = this.dreh, a = this.achse, m3 = [0, 0, 0]; a[0] = a[1] = a[2] = 0;
      for (let c = 0; c < C; c++) {
        const i = c * 3, j = ((c + 1) % C) * 3; for (let q = 0; q < 3; q++) m3[q] += z[i + q] / C;
        a[0] += (z[i + 1] - z[j + 1]) * (z[i + 2] + z[j + 2]); a[1] += (z[i + 2] - z[j + 2]) * (z[i] + z[j]); a[2] += (z[i] - z[j]) * (z[i + 1] + z[j + 1]);
      }
      const al = (Math.hypot(a[0], a[1], a[2]) || 1) * this.sinn; a[0] /= al; a[1] /= al; a[2] /= al; this.liegt = a[1] < 0.4;
      for (let c = 0; c < C; c++) {
        const i = c * 3; let x = z[i] - m3[0], y = z[i + 1] - m3[1], w = z[i + 2] - m3[2]; const h = x * a[0] + y * a[1] + w * a[2]; x -= h * a[0]; y -= h * a[1]; w -= h * a[2];
        const l = Math.hypot(x, y, w) || 1; D[i] = x / l; D[i + 1] = y / l; D[i + 2] = w / l;
      }
    }
    if (this.becken) {
      const m = this.becken.matrixWorld, D = this.dreh, v = V.copy(this.achseH).transformDirection(m); this.achse[0] = v.x; this.achse[1] = v.y; this.achse[2] = v.z; this.liegt = v.y < 0.4;
      for (let c = 0; c < this.C; c++) { V.copy(this.hintenH[c]).transformDirection(m); D[c * 3] = V.x; D[c * 3 + 1] = V.y; D[c * 3 + 2] = V.z; }
    }
    for (const k of this.kapseln) { k.A.copy(k.va).applyMatrix4(k.a.matrixWorld); k.B.copy(k.vb).applyMatrix4(k.b.matrixWorld); }
    return p;
  }

  stossen(x, y, z) {   // schiebt einen Punkt aus allen Kapseln; Ergebnis in Tuch.aus
    const s = this.mass, o = Tuch.aus; o[0] = x; o[1] = y; o[2] = z; let traf = false;
    for (const k of this.kapseln) {
      const A = k.A, B = k.B, dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, l = dx * dx + dy * dy + dz * dz;
      const t = l > 1e-8 ? Math.min(1, Math.max(0, ((o[0] - A.x) * dx + (o[1] - A.y) * dy + (o[2] - A.z) * dz) / l)) : 0;
      const ex = o[0] - A.x - dx * t, ey = o[1] - A.y - dy * t, ez = o[2] - A.z - dz * t, r = (k.ra + (k.rb - k.ra) * t + RAND) * s, e = ex * ex + ey * ey + ez * ez;
      if (e < r * r && e > 1e-10) { const f = r / Math.sqrt(e) - 1; o[0] += ex * f; o[1] += ey * f; o[2] += ez * f; traf = true; }
    }
    return traf;
  }

  // Ein Bein, das hochschnellt (Schenkel, Wade und Fuß, beim Laufen vor allem die Ferse nach hinten), legt in einem Bild mehr Weg zurück, als es dick ist: Der Stoff bliebe hängen und wäre plötzlich dahinter.
  // Punkte, die es berührt oder übersprungen hätte, wandern deshalb mit ihm mit, an derselben Stelle des Glieds
  mitnehmen() {
    const { n, C, p, alt } = this, s = this.mass, D = this.dreh, [X, Y, Z] = this.achse;
    for (const k of this.kapseln) {
      if (!k.bein || !k.A0 || k.A0.distanceToSquared(k.A) > s * s) continue;
      const A = k.A, a = k.A0; let ox = k.B0.x - a.x, oy = k.B0.y - a.y, oz = k.B0.z - a.z, dx = k.B.x - A.x, dy = k.B.y - A.y, dz = k.B.z - A.z;
      const ol = Math.hypot(ox, oy, oz) || 1e-6, l = Math.hypot(dx, dy, dz) || 1e-6; ox /= ol; oy /= ol; oz /= ol; dx /= l; dy /= l; dz /= l;
      const vx = oy * dz - oz * dy, vy = oz * dx - ox * dz, vz = ox * dy - oy * dx, co = ox * dx + oy * dy + oz * dz; if (co < -0.5) continue; const h1 = 1 / (1 + co);   // Drehung von der alten zur neuen Richtung
      for (let i = C; i < n; i++) {
        const j = i * 3, c = (i % C) * 3, ex = p[j] - a.x, ey = p[j + 1] - a.y, ez = p[j + 2] - a.z, t = ex * ox + ey * oy + ez * oz; if (t < 0 || t > l) continue;
        const ve = (vx * ex + vy * ey + vz * ez) * h1, qx = ex * co + (vy * ez - vz * ey) + vx * ve, qy = ey * co + (vz * ex - vx * ez) + vy * ve, qz = ez * co + (vx * ey - vy * ex) + vz * ve;   // mit dem Bein mitgegangen
        const gx = D[c], gy = D[c + 1], gz = D[c + 2], vor = 0.3 * (gx * dx + gy * dy + gz * dz), mx = gx + vor * X, my = gy + vor * Y, mz = gz + vor * Z, w = mx * dx + my * dy + mz * dz;
        let nx = mx - w * dx, ny = my - w * dy, nz = mz - w * dz; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-3) continue; const an = k.fuss ? (nl - FUSS) / (1 - FUSS) : 1; if (an <= 0) continue; nx /= nl; ny /= nl; nz /= nl;
        const h0 = qx * nx + qy * ny + qz * nz, h = (p[j] - A.x) * nx + (p[j + 1] - A.y) * ny + (p[j + 2] - A.z) * nz; if (h0 <= 0 || h >= h0) continue;   // war schon dahinter, oder das Bein weicht zurück
        const r = (k.ra + (k.rb - k.ra) * t / l + RAND) * s, q = r * r - ((qx - t * dx) ** 2 + (qy - t * dy) ** 2 + (qz - t * dz) ** 2 - h0 * h0); if (q <= 0) continue;
        const auf = Math.sqrt(q); if (h > auf - 0.03 * s) continue;   // leichte Berührung regelt die Kollision
        const f = Math.max(0, h0 - auf), ux = (A.x + qx - nx * f - p[j]) * an, uy = (A.y + qy - ny * f - p[j + 1]) * an, uz = (A.z + qz - nz * f - p[j + 2]) * an;
        p[j] += ux; p[j + 1] += uy; p[j + 2] += uz; alt[j] += ux * 0.8; alt[j + 1] += uy * 0.8; alt[j + 2] += uz * 0.8;
      }
    }
  }

  // Rock und Umhang: Beine bleiben innen. Liegt ein Punkt auf der falschen Seite eines Beins (durchgerutscht nach Sprung, Tür, weitem Schritt),
  // wandert er je Durchgang ein Stück zu der Seite, die zu seiner Spalte gehört: vorn über den Schenkel, hinten darunter.
  // Solange er unterwegs ist (heim), lässt ihn die Kollision durch, sonst drückt sie ihn jedes Mal auf die falsche Seite zurück
  // Höchster erlaubter Punkt: der Gürtel, über einem angezogenen Knie der Schenkel (sonst drückt der Gürtel den Stoff durch das Bein)
  ueberKnie(x, z, oben) {
    const s = this.mass;
    for (const k of this.kapseln) {
      if (!k.bein) continue;
      const A = k.A, B = k.B, dx = B.x - A.x, dz = B.z - A.z, l = dx * dx + dz * dz; if (Math.max(A.y, B.y) + 0.12 * s < oben || l < 1e-6) continue;
      const t = Math.min(1, Math.max(0, ((x - A.x) * dx + (z - A.z) * dz) / l)), r = (k.ra + (k.rb - k.ra) * t + RAND) * s; if (Math.hypot(x - A.x - dx * t, z - A.z - dz * t) > r * 1.3) continue;
      oben = Math.max(oben, A.y + (B.y - A.y) * t + r + 0.02 * s);
    }
    return oben;
  }

  beineInnen() {
    const { n, C, p, alt } = this, s = this.mass, weit = (this.rock && !this.S ? 0.07 : 0.035) * s, heim = this.heim.fill(0);
    const D = this.dreh, [X, Y, Z] = this.achse, steht = !this.liegt && this.rock;
    for (let i = C; i < n; i++) {
      const a = i * 3, c = i % C, ox = this.aussen[c * 2], oz = this.aussen[c * 2 + 1], gx = D[c * 3], gy = D[c * 3 + 1], gz = D[c * 3 + 2]; let oben = this.ziel[c * 3 + 1] + 0.02 * s;
      if (steht && p[a + 1] > oben - 0.04 * s) oben = this.ueberKnie(p[a], p[a + 2], oben);
      if (steht && p[a + 1] > oben) { p[a + 1] = oben; alt[a + 1] = oben + 0.002; }   // nie über den Gürtel klappen
      if (steht && i >= C * 2) {   // unten nicht enger als darüber: schwerer Stoff fällt vom Schenkel gerade herab, der Saum zieht sich nicht zusammen
        const v = a - C * 3, f = ((p[v] - p[a]) * ox + (p[v + 2] - p[a + 2]) * oz) * 0.8;
        if (f > 0) { p[a] += ox * f; p[a + 2] += oz * f; alt[a] += ox * f; alt[a + 2] += oz * f; }
      }
      for (const k of this.kapseln) {
        if (!k.bein) continue;
        const A = k.A, B = k.B; let dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z; const l = Math.hypot(dx, dy, dz) || 1e-6; dx /= l; dy /= l; dz /= l;
        const t = (p[a] - A.x) * dx + (p[a + 1] - A.y) * dy + (p[a + 2] - A.z) * dz; if (t < 0 || t > l) continue;
        const ex = p[a] - A.x - dx * t, ey = p[a + 1] - A.y - dy * t, ez = p[a + 2] - A.z - dz * t;
        const vor = 0.3 * (gx * dx + gy * dy + gz * dz), mx = gx + vor * X, my = gy + vor * Y, mz = gz + vor * Z, w = mx * dx + my * dy + mz * dz;
        let nx = mx - w * dx, ny = my - w * dy, nz = mz - w * dz; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-3) continue; const an = k.fuss ? (nl - FUSS) / (1 - FUSS) : 1; if (an <= 0) continue; nx /= nl; ny /= nl; nz /= nl;
        const h = ex * nx + ey * ny + ez * nz; if (h >= 0) continue;
        const r = (k.ra + (k.rb - k.ra) * t / l + RAND) * s, q = r * r - (ex * ex + ey * ey + ez * ez - h * h); if (q <= 0) continue;
        const f = Math.min(weit, Math.sqrt(q) - h) * an; heim[i] = 1;
        p[a] += nx * f; p[a + 1] += ny * f; p[a + 2] += nz * f; alt[a] += nx * f; alt[a + 1] += ny * f; alt[a + 2] += nz * f;
      }
    }
    if (this.rock && !this.i.zu) this.kantenInnen();
    this.bahnenAussen(); this.stiche();
  }

  // Offener oder geschlitzter Rock: Hebt sich ein Bein zum Schlitz hin, bleibt die Kante seiner Bahn auf der Innenseite des Schenkels. Ohne das rutscht
  // die ganze Bahn nach außen ab und das Bein steht nackt neben dem Rock
  kantenInnen() {
    const { R, C, p, alt, ziel } = this, s = this.mass, D = this.dreh, [X, Y, Z] = this.achse;
    for (let c = 0; c < C; c++) {
      const n = this.S ? this.naht[c] : c === 0 ? C - 1 : c === C - 1 ? 0 : -1; if (n < 0) continue;   // n = Kante gegenüber (ohne Schlitz: vorn offen, erste und letzte Spalte)
      const e = n === (c + 1) % C ? c - 1 : c + 1, a = c * 3, b = ((e + C) % C) * 3, gx = D[a], gy = D[a + 1], gz = D[a + 2];
      let ix = ziel[a] - ziel[b], iy = ziel[a + 1] - ziel[b + 1], iz = ziel[a + 2] - ziel[b + 2]; const q = ix * gx + iy * gy + iz * gz; ix -= q * gx; iy -= q * gy; iz -= q * gz;   // zur Mitte hin
      for (const k of this.kapseln) {
        if (!k.schenkel) continue;
        const A = k.A, B = k.B; if ((A.x - ziel[a]) * ix + (A.y - ziel[a + 1]) * iy + (A.z - ziel[a + 2]) * iz > 0) continue;   // das andere Bein
        let dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z; const l = Math.hypot(dx, dy, dz) || 1e-6; dx /= l; dy /= l; dz /= l;
        const an = Math.min(1, (gx * dx + gy * dy + gz * dz - 0.3) / 0.35); if (an <= 0) continue;
        const w = ix * dx + iy * dy + iz * dz; let nx = ix - w * dx, ny = iy - w * dy, nz = iz - w * dz; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-5) continue; nx /= nl; ny /= nl; nz /= nl;   // quer zum Schenkel, zur Mitte
        let ux = dy * nz - dz * ny, uy = dz * nx - dx * nz, uz = dx * ny - dy * nx; if (ux * X + uy * Y + uz * Z < 0) { ux = -ux; uy = -uy; uz = -uz; }   // nach oben
        for (let r = 1; r < R; r++) {
          const i = (r * C + c) * 3, x = p[i] - A.x, y = p[i + 1] - A.y, z = p[i + 2] - A.z, t = x * dx + y * dy + z * dz; if (t < 0 || t > l * 1.15) continue;
          const ra = (k.ra + (k.rb - k.ra) * Math.min(1, t / l) + RAND) * s, q = x * nx + y * ny + z * nz, f = Math.min(0.04 * s, ra * 0.5 - q) * an; if (f <= 0) continue;
          const m = q + f, g = Math.abs(m) < ra ? Math.max(0, Math.min(0.06 * s, Math.sqrt(ra * ra - m * m) - (x * ux + y * uy + z * uz))) * an : 0;   // dabei über den Schenkel heben, nicht hindurch
          const vx = nx * f + ux * g, vy = ny * f + uy * g, vz = nz * f + uz * g; p[i] += vx; p[i + 1] += vy; p[i + 2] += vz; alt[i] += vx; alt[i + 1] += vy; alt[i + 2] += vz;
        }
      }
    }
  }

  // Dasselbe für die Bahn zwischen zwei Spalten: Ein Bein, das beim Ausfallschritt zwischen den Gitterpunkten hindurchsticht, trifft keinen
  // davon. Wo die Bahn das Bein kreuzt, muss sie auf der Seite liegen, die zu ihren Spalten gehört
  bahnenAussen() {
    const { R, C, p, alt, heim } = this, s = this.mass, weit = 0.08 * s, cn = this.i.zu || this.S ? C : C - 1, D = this.dreh, [X, Y, Z] = this.achse;
    for (let c = 0; c < cn; c++) {
      const e = (c + 1) % C, naht = this.S && this.naht[c] === e;
      let gx = D[c * 3] + D[e * 3], gy = D[c * 3 + 1] + D[e * 3 + 1], gz = D[c * 3 + 2] + D[e * 3 + 2]; const gl = Math.hypot(gx, gy, gz); if (gl < 0.2) continue; gx /= gl; gy /= gl; gz /= gl;
      for (const k of this.kapseln) {
        if (!k.bein) continue;
        const A = k.A, B = k.B; let dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z; const l = Math.hypot(dx, dy, dz) || 1e-6; dx /= l; dy /= l; dz /= l;
        const vor = 0.3 * (gx * dx + gy * dy + gz * dz), mx = gx + vor * X, my = gy + vor * Y, mz = gz + vor * Z, w = mx * dx + my * dy + mz * dz; let nx = mx - w * dx, ny = my - w * dy, nz = mz - w * dz; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-3) continue; const an = k.fuss ? (nl - FUSS) / (1 - FUSS) : 1; if (an <= 0) continue; nx /= nl; ny /= nl; nz /= nl;
        const bx = dy * nz - dz * ny, by = dz * nx - dx * nz, bz = dx * ny - dy * nx;   // quer zum Bein
        for (let r = 1; r < R; r++) {
          if (naht && r >= this.S) break;   // offener Schlitz
          const i = (r * C + c) * 3, j = (r * C + e) * 3, ix = p[i] - A.x, iy = p[i + 1] - A.y, iz = p[i + 2] - A.z, jx = p[j] - A.x, jy = p[j + 1] - A.y, jz = p[j + 2] - A.z;
          const qi = ix * bx + iy * by + iz * bz, qj = jx * bx + jy * by + jz * bz; if (qi * qj >= 0) continue;
          const m = qi / (qi - qj), t = (ix * dx + iy * dy + iz * dz) * (1 - m) + (jx * dx + jy * dy + jz * dz) * m; if (t < 0 || t > l) continue;
          const h = (ix * nx + iy * ny + iz * nz) * (1 - m) + (jx * nx + jy * ny + jz * nz) * m, ra = (k.ra + (k.rb - k.ra) * t / l + RAND) * s; if (h >= ra) continue;
          const f = Math.min(weit, ra - h) * an / ((1 - m) * (1 - m) + m * m), fi = f * (1 - m), fj = f * m;
          p[i] += nx * fi; p[i + 1] += ny * fi; p[i + 2] += nz * fi; alt[i] += nx * fi; alt[i + 1] += ny * fi; alt[i + 2] += nz * fi;
          p[j] += nx * fj; p[j + 1] += ny * fj; p[j + 2] += nz * fj; alt[j] += nx * fj; alt[j + 1] += ny * fj; alt[j + 2] += nz * fj;
          const g = h < 0 ? 1 : 2; for (const o of [r * C + c, r * C + e]) if (heim[o] !== 1) heim[o] = g;   // 1 = unterwegs, 2 = liegt an und braucht Weite
        }
      }
    }
  }

  // Bein, das mitten durch ein Feld sticht, ohne einen Gitterpunkt zu treffen (Ferse und Zehen beim Laufen): Kreuzt die Mittellinie eines Beinglieds
  // den Stoff, wandert das Feld nach außen, bis das vordere Ende des Glieds wieder darunter liegt. Außen ist durch die Reihenfolge der Spalten festgelegt
  stiche() {
    const { R, C, p, alt } = this, s = this.mass, weit = 0.07 * s, D = this.dreh, [X, Y, Z] = this.achse, sinn = this.rock ? this.sinn : this.umlauf, cn = this.i.zu ? C : C - 1;
    for (const k of this.kapseln) {
      if (!k.bein) continue;
      const A = k.A, B = k.B, dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, mz = (A.z + B.z) / 2, um = (Math.hypot(dx, dy, dz) / 2 + 0.16 * s) ** 2;
      for (let c = 0; c < cn; c++) {
        const e = (c + 1) % C, naht = this.S && this.naht[c] === e;
        for (let r = 0; r + 1 < R; r++) {
          if (naht && r >= this.S - 1) break;
          const a0 = (r * C + c) * 3, a1 = (r * C + e) * 3, a2 = a0 + C * 3, a3 = a1 + C * 3;
          if (((p[a0] + p[a3]) / 2 - mx) ** 2 + ((p[a0 + 1] + p[a3 + 1]) / 2 - my) ** 2 + ((p[a0 + 2] + p[a3 + 2]) / 2 - mz) ** 2 > um) continue;
          for (let d = 0; d < 2; d++) {
            const i = d ? a3 : a0, j = d ? a2 : a1, l = d ? a1 : a2;   // beide Dreiecke mit gleichem Umlaufsinn
            const ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2], vx = p[l] - p[i], vy = p[l + 1] - p[i + 1], vz = p[l + 2] - p[i + 2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-8) continue;
            const tx = A.x - p[i], ty = A.y - p[i + 1], tz = A.z - p[i + 2], de = dx * nx + dy * ny + dz * nz; if (Math.abs(de) < 1e-9) continue;
            const t = -(tx * nx + ty * ny + tz * nz) / de; if (t < 0 || t > 1.08) continue;
            const x = tx + dx * t, y = ty + dy * t, z = tz + dz * t, n2 = nl * nl;
            const w1 = ((y * vz - z * vy) * nx + (z * vx - x * vz) * ny + (x * vy - y * vx) * nz) / n2, w2 = ((uy * z - uz * y) * nx + (uz * x - ux * z) * ny + (ux * y - uy * x) * nz) / n2, w0 = 1 - w1 - w2;
            if (w1 < -0.02 || w2 < -0.02 || w0 < -0.02) continue;
            const f0 = sinn / nl; nx *= f0; ny *= f0; nz *= f0;
            const g = (D[c * 3] + D[e * 3]) * nx + (D[c * 3 + 1] + D[e * 3 + 1]) * ny + (D[c * 3 + 2] + D[e * 3 + 2]) * nz + 0.6 * (X * nx + Y * ny + Z * nz); if (g < -0.2) continue;   // umgeschlagener Stoff
            const aus = dx * nx + dy * ny + dz * nz, vorn = aus > 0 ? (1 - t) * aus + k.rb * s : -t * aus + k.ra * s, f = Math.min(weit, vorn) / Math.max(0.34, w0 * w0 + w1 * w1 + w2 * w2);
            for (const [q, w] of [[i, w0], [j, w1], [l, w2]]) { if (q < C * 3) continue; const h = f * Math.max(0, w); p[q] += nx * h; p[q + 1] += ny * h; p[q + 2] += nz * h; alt[q] += nx * h * 0.9; alt[q + 1] += ny * h * 0.9; alt[q + 2] += nz * h * 0.9; }
          }
        }
      }
    }
  }

  // Umhang: hängt außen über dem Rock, der Rock sticht nicht hindurch. Der Rock gilt als Mantelfläche um die Hüfte (je Spalte ein Umriss
  // über die Höhe, dazwischen gemittelt); geprüft werden Gitterpunkte und die Mitten dazwischen
  rockWeite(x, y, z) {   // Weite des Rocks in Richtung (x, z) auf Höhe y, -1 = dort ist kein Rock
    const U = this.unter, q = U.p, au = U.aussen, h = U.ziel, C = U.C, R = U.R, s = this.mass; let b = 0, bd = -1e9;
    for (let c = 0; c < C; c++) { const d = x * au[c * 2] + z * au[c * 2 + 1]; if (d > bd) { bd = d; b = c; } }
    const li = U.li[b], re = U.re[b], dl = x * au[li * 2] + z * au[li * 2 + 1], dr = x * au[re * 2] + z * au[re * 2 + 1];
    const n = dl > dr ? li : re, l = Math.hypot(x, z) || 1, wb = Math.acos(Math.min(1, bd / l)), wn = Math.acos(Math.max(-1, Math.min(1, Math.max(dl, dr) / l))), t = wb / (wb + wn || 1);
    let r = -1;
    for (const [c0, w] of [[b, 1 - t], [n, t]]) {
      let g = -1;
      for (const c of U.naht[c0] >= 0 ? [c0, U.naht[c0]] : [c0]) {
      const ox = au[c * 2], oz = au[c * 2 + 1], saum = q[((R - 1) * C + c) * 3 + 1]; if (y > h[c * 3 + 1] + 0.02 * s || y < saum - 0.12 * s) return -1;
      let m = 0;
      for (let k = 0; k < R; k++) {
        const j = (k * C + c) * 3, e = (q[j] - this.mx) * ox + (q[j + 2] - this.mz) * oz; if (Math.abs(q[j + 1] - y) < 0.07 * s || (k === R - 1 && y < q[j + 1])) m = Math.max(m, e);
        if (k + 1 < R) { const i = j + C * 3, f = (y - q[j + 1]) / (q[i + 1] - q[j + 1] || 1e-6); if (f >= 0 && f <= 1) m = Math.max(m, e + ((q[i] - this.mx) * ox + (q[i + 2] - this.mz) * oz - e) * f); }
      }
      g = Math.max(g, m);
      }
      r = Math.max(r, 0) + g * w;
    }
    return r;
  }

  // Bein, das nach hinten ausholt (Drehung, Ausfallschritt): der Umhang liegt außen darüber. Weite des Beins in Richtung (x, z) auf Höhe y
  beinWeite(x, y, z) {
    const l = Math.hypot(x, z) || 1, ux = x / l, uz = z / l, au = this.unter.aussen, h = this.unter.C - 1, a = Math.floor(h / 2) * 2, b = Math.ceil(h / 2) * 2, s = this.mass;
    if (ux * (au[a] + au[b]) + uz * (au[a + 1] + au[b + 1]) < 0.7) return -1;   // nur im Rücken
    let w = -1;
    for (const k of this.kapseln) {
      if (!k.bein) continue;
      for (let i = 0; i < 4; i++) {
        const t = i / 3, dy = k.A.y + (k.B.y - k.A.y) * t - y, r = (k.ra + (k.rb - k.ra) * t) * s, q = r * r - dy * dy; if (q <= 0) continue;
        const cx = k.A.x + (k.B.x - k.A.x) * t - this.mx, cz = k.A.z + (k.B.z - k.A.z) * t - this.mz, n = cx * uz - cz * ux, e = q - n * n; if (e <= 0) continue;
        w = Math.max(w, cx * ux + cz * uz + Math.sqrt(e));
      }
    }
    return w;
  }

  ueberRock() {
    const { C, R, p, alt } = this, U = this.unter, z = U.ziel, UC = U.C, s = this.mass, luft = 0.035 * s, M_ = Tuch.vier;
    this.mx = 0; this.mz = 0; for (let c = 0; c < UC; c++) { this.mx += z[c * 3] / UC; this.mz += z[c * 3 + 2] / UC; }
    const pruefen = (n, hoch) => {
      let x = 0, y = 0, w = 0; for (let k = 0; k < n; k++) { const a = M_[k] * 3; x += p[a]; y += p[a + 1]; w += p[a + 2]; }
      x = x / n - this.mx; y /= n; w = w / n - this.mz; const r = Math.max(this.rockWeite(x, y, w), n === 1 ? this.beinWeite(x, y, w) : -1); if (r < 0) return;
      const l = Math.hypot(x, w) || 1e-6, f = Math.min(hoch * s, r + luft - l); if (f <= 0) return; const dx = x / l * f, dz = w / l * f;
      for (let k = 0; k < n; k++) { const i = M_[k]; if (i < C) continue; const a = i * 3; p[a] += dx; p[a + 2] += dz; alt[a] += dx; alt[a + 2] += dz; }
    };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const i = r * C + c; M_[0] = i;
      if (r) pruefen(1, 0.05);
      if (r + 1 < R) { M_[1] = i + C; pruefen(2, 0.03); if (c + 1 < C) { M_[2] = i + 1; M_[3] = i + C + 1; pruefen(4, 0.03); } }
      if (r && c + 1 < C) { M_[1] = i + 1; pruefen(2, 0.03); }
    }
  }

  // dt in s, boden = Höhe des Bodens, wind = {x, z} in m/s
  bild(dt, boden = -1e9, wind = null) {
    const { C, p } = this;
    this.mass = this.wurzel.matrixWorld.getMaxScaleOnAxis(); this.ziel ||= new Float32Array(C * 3); this.quer ||= new T.Vector3();
    this.quer.setFromMatrixColumn(this.knochen[0].parent.matrixWorld, 0);
    this.koerper();
    // Zielform: so hängt der Stoff in der Ruhelage der Vorlage; eine schwache Feder zieht dahin zurück (kein Zusammenfallen im Stand)
    this.form ||= new Float32Array(this.n * 3);
    for (let i = C; i < this.n; i++) { V.copy(this.ort[i]).applyMatrix4(this.knochen[i].parent.matrixWorld); this.form[i * 3] = V.x; this.form[i * 3 + 1] = V.y; this.form[i * 3 + 2] = V.z; }
    // Oben hängt der Umhang seitlich an den Oberarmen: Dort wandert die Zielform mit der Halterung. Sonst hielte sie die Ruhelage mit abgespreizten Armen und
    // beulte neben der Schulter aus, sobald die Arme herabhängen
    if (this.becken) for (let c = 0; c < C; c++) {
      V.copy(this.ort[c]).applyMatrix4(this.knochen[c].parent.matrixWorld); const x = this.ziel[c * 3] - V.x, y = this.ziel[c * 3 + 1] - V.y, z = this.ziel[c * 3 + 2] - V.z;
      for (let r = 1; r < SCHULTER.length; r++) { const a = (r * C + c) * 3; this.form[a] += x; this.form[a + 1] += y; this.form[a + 2] += z; }
    }
    const weit = this.start ? Math.hypot(this.ziel[0] - p[0], this.ziel[1] - p[1], this.ziel[2] - p[2]) : 9;
    if (weit > 1.2 * this.mass) this.stellen();          // erster Aufruf, Sprung über eine Tür, Neustart: Stoff in Ruhelage mitnehmen
    else if (this.rock || this.becken) this.mitnehmen();
    for (const k of this.kapseln) { (k.A0 ||= new T.Vector3()).copy(k.A); (k.B0 ||= new T.Vector3()).copy(k.B); }
    this.rest = Math.min(this.rest + dt, SCHRITT * 3);
    const m = Math.floor(this.rest / SCHRITT + 1e-6);
    if (m > 0) {
      this.vor ||= new Float32Array(C * 3); this.vor.set(p.subarray(0, C * 3)); this.rest -= m * SCHRITT;
      if (this.daempf) { const g = this.gang ||= new Float32Array(3); g.fill(0); for (let c = 0; c < C * 3; c++) g[c % 3] += (this.ziel[c] - this.vor[c]) / (C * m); }   // Weg des Gürtels je Schritt
      for (let s = 1; s <= m; s++) this.schritt(s / m, boden, wind);
    }
    this.zeigen();
  }

  stellen() {
    const { n, p, alt } = this;
    // Ruhelage über den Elternknochen
    for (let i = 0; i < n; i++) { const b = this.knochen[i]; V.copy(this.ort[i]).applyMatrix4(b.parent.matrixWorld); p[i * 3] = V.x; p[i * 3 + 1] = V.y; p[i * 3 + 2] = V.z; }
    p.set(this.ziel, 0); alt.set(p); this.start = true; this.gang = null; this.rest = 0;
    for (let k = 0; k < 20; k++) this.schritt(1, -1e9, null);
    alt.set(p);
  }

  schritt(t, boden, wind) {
    const { n, C, p, alt, L, heim } = this, s = this.mass, h2 = SCHRITT * SCHRITT, zug = Math.exp(-this.i.luft * 1.6 * SCHRITT * 1.5);
    this.lauf += SCHRITT;
    const boe = 0.6 + 0.4 * Math.sin(this.lauf * 1.7) + 0.25 * Math.sin(this.lauf * 4.3), wx = (wind?.x || 0) * boe, wz = (wind?.z || 0) * boe;
    for (let c = 0; c < C * 3; c++) p[c] = alt[c] = this.vor ? this.vor[c] + (this.ziel[c] - this.vor[c]) * t : this.ziel[c];
    // Innere Reibung (schweres Geflecht): bremst gegen den mitgehenden Gürtel, nicht gegen die Luft, sonst wirbelt der Rock beim Drehen waagrecht auf
    const br = this.daempf, gx = br && this.gang ? this.gang[0] : 0, gy = br && this.gang ? this.gang[1] : 0, gz = br && this.gang ? this.gang[2] : 0;
    for (let i = C; i < n; i++) {
      const a = i * 3, fe = this.feder[(i / C) | 0], u = 1 + 0.12 * Math.sin(this.lauf * 5.1 + i * 1.9);
      let vx = (p[a] - alt[a]) * zug, vy = (p[a + 1] - alt[a + 1]) * zug, vz = (p[a + 2] - alt[a + 2]) * zug;
      const v = Math.hypot(vx, vy, vz), gr = 0.16 * s; if (v > gr) { const f = gr / v; vx *= f; vy *= f; vz *= f; }
      if (br) { vx += (gx - vx) * br; vy += (gy - vy) * (vy > gy && this.rock ? br * 4 : br); vz += (gz - vz) * br; }   // Kette steigt kaum auf, auch wenn der Held schnell fällt
      alt[a] = p[a]; alt[a + 1] = p[a + 1]; alt[a + 2] = p[a + 2];
      vx += (this.form[a] - p[a]) * fe; vy += (this.form[a + 1] - p[a + 1]) * fe; vz += (this.form[a + 2] - p[a + 2]) * fe;
      p[a] += vx + wx * u * this.i.luft * h2 * 3; p[a + 1] += vy - G * this.i.schwer * h2 * s; p[a + 2] += vz + wz * u * this.i.luft * h2 * 3;
    }
    for (let k = 0; k < 4; k++) {
      for (const [a, b, l, min, max0, w0] of L) {
        const gibt = w0 < 0.5 && (heim[a] || heim[b]), max = gibt ? 1 + (max0 - 1) * 2.5 : max0, w = gibt ? w0 * 0.3 : w0;   // Querfäden geben nach, wo ein Bein den Stoff verdrängt
        const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.hypot(x, y, z) || 1e-6, r = l * s;
        let f = (d - r) * w; if (d > r * max) f = d - r * max * (1 - w) - r * w; else if (d < r * min) f = (d - r * min) * 0.6;
        f /= d; const fa = a < C ? 0 : b < C ? 1 : 0.5, fb = b < C ? 0 : a < C ? 1 : 0.5;
        p[i] += x * f * fa; p[i + 1] += y * f * fa; p[i + 2] += z * f * fa; p[j] -= x * f * fb; p[j + 1] -= y * f * fb; p[j + 2] -= z * f * fb;
      }
      if (k & 1) { if (this.rock || this.becken) this.beineInnen(); if (this.hinten) this.imRuecken(); this.kollision(boden); if (this.unter?.start) this.ueberRock(); }
      if (this.brust && k > 1) this.kragen();
    }
  }

  kollision(boden) {
    const { n, C, R, p, alt, heim } = this, o = Tuch.aus, s = this.mass, u = boden + 0.03 * s;
    for (let i = C; i < n; i++) {
      const a = i * 3;
      if (heim[i] !== 1 && this.stossen(p[a], p[a + 1], p[a + 2])) { p[a] = o[0]; p[a + 1] = o[1]; p[a + 2] = o[2]; for (let k = 0; k < 3; k++) alt[a + k] += (p[a + k] - alt[a + k]) * 0.35; }
      if (p[a + 1] < u) { p[a + 1] = u; alt[a] += (p[a] - alt[a]) * 0.4; alt[a + 2] += (p[a + 2] - alt[a + 2]) * 0.4; }
    }
    // Feldmitten und Kantenmitten: dünne Waden zwischen zwei Gitterpunkten
    const cn = this.i.zu ? C : C - 1;
    for (let r = 0; r + 1 < R; r++) for (let c = 0; c < Math.max(cn, 1); c++) {
      if (this.S && r >= this.S - 1 && this.naht[c] === c + 1) continue;   // offener Schlitz
      const e = C === 1 ? c : (c + 1) % C, q = [r * C + c, r * C + e, (r + 1) * C + c, (r + 1) * C + e];
      if (heim[q[0]] === 1 || heim[q[1]] === 1 || heim[q[2]] === 1 || heim[q[3]] === 1) continue;
      for (let m = 0; m < 3; m++) {
        const ids = m === 0 ? q : m === 1 ? [q[0], q[2]] : [q[2], q[3]]; let x = 0, y = 0, z = 0;
        for (const i of ids) { x += p[i * 3]; y += p[i * 3 + 1]; z += p[i * 3 + 2]; }
        const k = 1 / ids.length; x *= k; y *= k; z *= k;
        if (this.stossen(x, y, z)) { const dx = o[0] - x, dy = o[1] - y, dz = o[2] - z; for (const i of ids) if (i >= C) { const a = i * 3; p[a] += dx; p[a + 1] += dy; p[a + 2] += dz; alt[a] += dx * 0.8; alt[a + 1] += dy * 0.8; alt[a + 2] += dz * 0.8; } }
      }
    }
  }

  // Gasse vor Brust und Gesicht: vordere Umhangkanten nach außen schieben, je weiter vorn, desto fester
  kragen() {
    const { C, p, alt } = this, s = this.mass, m = this.brust.matrixWorld, e = m.elements, q = Tuch.x.copy(this.achsenB[0]).transformDirection(m), o = Tuch.y.copy(this.achsenB[1]).transformDirection(m), f = Tuch.z.copy(this.achsenB[2]).transformDirection(m);
    for (let i = C; i < 4 * C && i < this.n; i++) {
      const a = i * 3, x = p[a] - e[12], y = p[a + 1] - e[13], z = p[a + 2] - e[14], h = (x * o.x + y * o.y + z * o.z) / s, w = (x * f.x + y * f.y + z * f.z) / s, v = this.seite[i], l = (x * q.x + y * q.y + z * q.z) / s * v;
      if (h < -0.05 || w < -0.04 || l > 0.21) continue;
      const d = (0.21 - l) * Math.min(1, (w + 0.04) / 0.08) * Math.min(1, (h + 0.05) / 0.1) * s * v;
      p[a] += q.x * d; p[a + 1] += q.y * d; p[a + 2] += q.z * d; alt[a] += q.x * d * 0.8; alt[a + 1] += q.y * d * 0.8; alt[a + 2] += q.z * d * 0.8;
    }
  }

  // Ebene durch die Halterung, quer zum Brustkorb: davor darf kein Punkt liegen; neben dem Kopf bleibt mehr Abstand (nach oben hin schräg nach hinten)
  imRuecken() {
    const { n, C, p, alt, ziel } = this, f = Tuch.x.copy(this.vornR).transformDirection(this.nacken.matrixWorld), o = Tuch.y.copy(this.obenR).transformDirection(this.nacken.matrixWorld), g = 0.7;
    let x = 0, y = 0, z = 0; for (let c = 0; c < C; c++) { x += ziel[c * 3] / C; y += ziel[c * 3 + 1] / C; z += ziel[c * 3 + 2] / C; }
    for (let i = C; i < n; i++) {
      const a = i * 3, ex = p[a] - x, ey = p[a + 1] - y, ez = p[a + 2] - z, h = ex * o.x + ey * o.y + ez * o.z, u = h > 0 ? g : 0, w = ex * f.x + ey * f.y + ez * f.z + u * h; if (w <= 0) continue;
      const k = w / (1 + u * u), dx = (f.x + u * o.x) * k, dy = (f.y + u * o.y) * k, dz = (f.z + u * o.z) * k;   // senkrecht auf die Ebene zurück, der Schwung hinein ist weg
      p[a] -= dx; p[a + 1] -= dy; p[a + 2] -= dz; alt[a] -= dx * 0.4; alt[a + 1] -= dy * 0.4; alt[a + 2] -= dz * 0.4;
    }
  }
  // Gitterpunkte auf die Knochen legen (im Raum des Elternknochens, damit nichts nachhinkt)
  zeigen() {
    const p = this.p, s = this.mass, ort = j => Tuch.o.set(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]);
    for (const e of this.eltern) e.inv.copy(e.o.matrixWorld).invert();
    for (let i = 0; i < this.n; i++) {
      const b = this.knochen[i]; this.rahmen(i, ort, M).multiply(this.rahmenRuhe[i]); M.scale(Tuch.s.set(s, s, s)); M.setPosition(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      b.matrix.multiplyMatrices(this.eltern[b.userData.elternNr].inv, M); b.matrixWorldNeedsUpdate = true;
    }
  }
}
Tuch.x = new T.Vector3(); Tuch.y = new T.Vector3(); Tuch.z = new T.Vector3(); Tuch.o = new T.Vector3(); Tuch.s = new T.Vector3(); Tuch.ex = new T.Vector3(1, 0, 0); Tuch.aus = new Float32Array(3); Tuch.vier = new Int32Array(4);

// Zusatzknochen aus einer Figuren-Datei an ein laufendes Skelett hängen: Stoff (tuch) und einzelne Körperteile, die eine Art selbst bewegt
// (zusatz, der Bauch des Siechers). bones/inv = Skelett der Datei; ziel = {Name: Knochen der Figur}
export function tuchKnochen(bones, inv, ziel) {
  const I = new T.Matrix4();
  bones.forEach((b, i) => { if (ziel[b.name] && !b.userData.tuch && !b.userData.zusatz) ziel[b.name].userData.ruheInv = inv[i].toArray(); });
  bones.forEach((b, i) => {
    if (!b.userData.tuch && !b.userData.zusatz) return;
    const n = new T.Bone(); n.name = b.name; n.position.copy(b.position); n.quaternion.copy(b.quaternion); n.scale.copy(b.scale); n.updateMatrix();
    n.userData = { ...b.userData, ruhe: new T.Vector3().setFromMatrixPosition(I.copy(inv[i]).invert()).toArray(), ort: b.position.toArray() };
    ziel[b.parent.name].add(n); ziel[b.name] = n;
  });
}

// Alle Tücher einer Figur (auch eines Klons) aus ihren Knochen aufbauen
export function tuecherFinden(wurzel) {
  const gruppen = {}, koerper = {};
  wurzel.traverse(o => { if (!o.isBone) return; if (o.userData.tuch) (gruppen[o.userData.tuch] ||= []).push(o); else koerper[o.name] ||= o; });
  const l = Object.values(gruppen).map(k => { k.sort((a, b) => a.userData.r - b.userData.r || a.userData.c - b.userData.c); return new Tuch(wurzel, k[0].userData.info, k, koerper); });
  const rock = l.find(t => t.rock); if (rock) for (const t of l) if (t.i.name === 'umhang') t.unter = rock;
  return l.sort((a, b) => b.rock - a.rock);   // erst der Rock, dann der Umhang, der darüber hängt
}
