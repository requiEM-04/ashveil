// Stoff an der Figur: Umhang, Mantelschoß, Zopf. Die Figur bringt ein grobes Gitter aus Zusatzknochen mit (Tuch_<Name>_<Reihe>_<Spalte>,
// aus Blender, Daten in userData.info der ersten Knochen). Hier schwingen die Gitterpunkte: Schwerkraft, Fahrtwind, Trägheit,
// Kapseln an Beinen, Rumpf und Armen halten den Stoff vom Körper weg. Die oberste Reihe hängt am Körper.
// Ohne diese Datei bleiben die Knochen starr an Brust und Hüfte, die Figur bleibt also auch dann heil.
import * as T from 'drei';

const SCHRITT = 1 / 60, G = 9.81, RAND = 0.012;
// Innere Reibung gegen den mitgehenden Körper, wenn die Figur keine eigene mitbringt
const REIBUNG = 0.04;
const M = new T.Matrix4(), V = new T.Vector3();
const rein = n => n.replace(/[\[\].:/]/g, '');

// ---------- Rock, Robe, Mantelschoß: über die Beine gelegt ----------
// Zuerst liegt der Stoff ohne Schwung dort, wo er hinfällt (legen): jede Spalte hängt vom Gürtel herab und gleitet über Schenkel, Wade und Fuß, die ihr im Weg sind.
// Die Seite, auf der sie das Bein berührt, steht aus der Ruhelage fest, darum rutscht keine Bahn vom Schenkel und kein Bein durch den Stoff. Schwung, Fahrtwind und Falten
// kommen als gedämpfte Feder um diese Lage dazu, mit kurzer Leine: Der Stoff weht, fliegt aber nie weg.
const RUCK = 0.06;    // stärkste Richtungsänderung der Lage je Bild (bei 60 Bildern), in m
const ART = { rock: { leine: [0.03, 0.17], feder: [0.30, 0.055], zaeh: 0.13, neig: 0.42, luft: 0 }, umhang: { leine: [0.04, 0.34], feder: [0.22, 0.03], zaeh: 0.10, neig: 0.95, luft: 0.035 } };
// Einzelne Strähnen: gehen stärker mit dem Körper mit und steigen nie über ihren Ansatz (hoch). Der Zopf liegt vorn auf der Schulter:
// tief = so weit darf er höchstens hinter seine Ruhelage, innen und aussen = so weit zur Seite. Beim Laufen flog er sonst durch Schulter und Kapuze in den Rücken
const STRAEHNE = { zopf: { feder: 0.03, daempf: 0.16, hoch: -0.02, tief: 0.01, innen: 0.05, aussen: 0.05 }, zipfel: { feder: 0.007, daempf: 0.09, hoch: 0.03 } };
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Tuch {
  constructor(wurzel, info, knochen, koerper) {
    this.i = info; this.R = info.R; this.C = info.C; this.n = this.R * this.C; this.knochen = knochen; this.wurzel = wurzel;
    this.p = new Float32Array(this.n * 3); this.alt = new Float32Array(this.n * 3);
    // Halterung der obersten Reihe: Orte in den Körperknochen (Ruhelage)
    const ruhe = knochen.map(b => new T.Vector3().fromArray(b.userData.ruhe)), inv = k => new T.Matrix4().fromArray(k.userData.ruheInv);
    this.ort = knochen.map(b => new T.Vector3().fromArray(b.userData.ort));
    this.halt = info.halt.map((h, c) => h.map(([n, w]) => ({ b: koerper[rein(n)], w, v: ruhe[c].clone().applyMatrix4(inv(koerper[rein(n)])) })));
    this.kapseln = info.kapseln.map(k => ({ a: koerper[rein(k[0])], b: koerper[rein(k[4])],
      va: new T.Vector3(k[1], k[2], k[3]).applyMatrix4(inv(koerper[rein(k[0])])), vb: new T.Vector3(k[5], k[6], k[7]).applyMatrix4(inv(koerper[rein(k[4])])),
      ra: k[8], rb: k[9],
      A: new T.Vector3(), B: new T.Vector3() }));
    // Loses Tuchende am Nacken (hinten = true, setzt die Art selbst): bleibt beim Bremsen und Zurückspringen im Rücken, statt durch Hals und Schulter nach vorn zu schlagen
    const nk = this.halt[0][0].b; this.hinten = false; this.nacken = nk; this.vornR = new T.Vector3(0, 0, 1).transformDirection(inv(nk)); this.obenR = new T.Vector3(0, 1, 0).transformDirection(inv(nk));
    // Umhang: Die vorderen Kanten hängen an den Oberarmen. Hebt der Held beide Arme über den Kopf (Ulti-Sprung), schwang der Schulterkragen nach innen vor das Gesicht.
    // Darum bleibt vor der Brust und neben dem Kopf eine Gasse frei: seite = auf welcher Seite des Körpers die Spalte hängt
    const br = info.name === 'umhang' && (koerper.Chest || koerper.Torso); this.brust = br || null;
    if (br) { const im = inv(br); this.achsenB = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)].map(v => v.transformDirection(im)); this.seite = ruhe.map(v => Math.sign(v.x) || 1); }
    const bk = info.name === 'umhang' && koerper.Hips; this.becken = bk || null; if (bk) this.achseH = new T.Vector3(0, 1, 0).transformDirection(inv(bk));
    const st = this.straehne = STRAEHNE[info.name] || null; if (st) this.ruheInv = inv(nk);
    this.feder = info.feder ?? st?.feder ?? 0.007; this.daempf = info.daempf ?? st?.daempf ?? REIBUNG;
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
    if (this.rock || this.becken) this.beineBauen(koerper);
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
      const al = (Math.hypot(a[0], a[1], a[2]) || 1) * this.sinn; a[0] /= al; a[1] /= al; a[2] /= al;
      for (let c = 0; c < C; c++) {
        const i = c * 3; let x = z[i] - m3[0], y = z[i + 1] - m3[1], w = z[i + 2] - m3[2]; const h = x * a[0] + y * a[1] + w * a[2]; x -= h * a[0]; y -= h * a[1]; w -= h * a[2];
        const l = Math.hypot(x, y, w) || 1; D[i] = x / l; D[i + 1] = y / l; D[i + 2] = w / l;
      }
    }
    if (this.becken) { V.copy(this.achseH).transformDirection(this.becken.matrixWorld); this.achse[0] = V.x; this.achse[1] = V.y; this.achse[2] = V.z; }
    if (this.beine) return;
    for (const k of this.kapseln) { k.A.copy(k.va).applyMatrix4(k.a.matrixWorld); k.B.copy(k.vb).applyMatrix4(k.b.matrixWorld); }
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

  // Der Umhang liegt über dem Rock: Kein Punkt und keine Mitte zwischen den Punkten bleibt (vom Becken aus gesehen) hinter dem Rock zurück
  ueberStoff(p, alt = null) {
    const { R, C, HX: H } = this, U = this.unter, UC = U.C, UR = U.R, q = U.p, D = U.dreh, s = this.mass, S = this.unten ||= new Float32Array(UC * UR * 6), luft = 0.03 * s, nah2 = (0.05 * s) ** 2, weit2 = (0.13 * s) ** 2;
    let n = 0; for (let c = 0; c < UC; c++) { if (D[c * 3] * H[6] + D[c * 3 + 1] * H[7] + D[c * 3 + 2] * H[8] > 0.35) continue; for (let r = 0; r < UR; r++) { const a = (r * UC + c) * 3; S[n++] = q[a]; S[n++] = q[a + 1]; S[n++] = q[a + 2]; if (r + 1 < UR) { const b = a + UC * 3; S[n++] = (q[a] + q[b]) / 2; S[n++] = (q[a + 1] + q[b + 1]) / 2; S[n++] = (q[a + 2] + q[b + 2]) / 2; } } }
    for (let c = 0; c < C; c++) {
      const [a, b] = this.gr[c], gx = H[0] * a + H[6] * b, gy = H[1] * a + H[7] * b, gz = H[2] * a + H[8] * b;
      for (let r = 0; r < R; r++) for (let m = r ? 0 : 1; m < 4; m++) {
        if (m & 1 && r + 1 >= R || m & 2 && c + 1 >= C || !r && m === 2) continue;
        const i = (r * C + c) * 3, j = i + (m & 1 ? C * 3 : 0), k = i + (m & 2 ? 3 : 0), l = j + (m & 2 ? 3 : 0), x = (p[i] + p[j] + p[k] + p[l]) / 4, y = (p[i + 1] + p[j + 1] + p[k + 1] + p[l + 1]) / 4, z = (p[i + 2] + p[j + 2] + p[k + 2] + p[l + 2]) / 4; let f = 0;
        for (let o = 0; o < n; o += 3) { const dx = S[o] - x, dy = S[o + 1] - y, dz = S[o + 2] - z, h = dx * gx + dy * gy + dz * gz + luft; if (h <= f || h > 0.3 * s) continue; const v = h - luft, w2 = dx * dx + dy * dy + dz * dz - v * v; if (w2 >= weit2) continue; f = Math.max(f, w2 <= nah2 ? h : h * (weit2 - w2) / (weit2 - nah2)); }
        if (!f) continue;
        for (const o of m === 3 ? [i, j, k, l] : m ? [i, m & 1 ? j : k] : [i]) if (o >= C * 3) { p[o] += gx * f; p[o + 1] += gy * f; p[o + 2] += gz * f; if (alt) { alt[o] += gx * f; alt[o + 1] += gy * f; alt[o + 2] += gz * f; } }
      }
    }
  }

  // Beine für legen(): Achse, Radien und je Gitterpunkt die Berührseite in der Ruhelage (quer zum Glied, x = seitlich, z = vorn; am Fuß z = Spann oder Sohle)
  beineBauen(koerper) {
    const liste = this.i.kapseln;
    const inv = k => new T.Matrix4().fromArray(k.userData.ruheInv), H = koerper.Hips, ih = inv(H);
    this.hueft = H; this.hx = new T.Vector3(1, 0, 0).transformDirection(ih); this.hy = new T.Vector3(0, 1, 0).transformDirection(ih); this.hz = new T.Vector3(0, 0, 1).transformDirection(ih);
    this.art = ART[this.rock ? 'rock' : 'umhang'];
    // Rumpf und Beine haben eine feste Berührseite, um Füße und Arme weicht der Stoff nach allen Seiten aus
    const rumpf = this.rock ? [] : this.i.kapseln.filter(k => k[0] === 'Hips' && k[4] !== 'Hips').map(k => [...k.slice(4, 8), ...k.slice(0, 4), k[9], k[8], true]);   // von oben nach unten
    this.beine = [...rumpf, ...liste.filter(k => /Leg|Foot/.test(k[0]) || !this.rock && /Arm|Wrist/.test(k[0]))].map(k => {
      const a = koerper[rein(k[0])], b = koerper[rein(k[4])], A = new T.Vector3(k[1], k[2], k[3]), B = new T.Vector3(k[5], k[6], k[7]), fuss = /Foot|Arm|Wrist/.test(k[0]), zu = /Leg/.test(k[0]) ? this.art.luft : 0, n = new Float32Array(this.n * 2);
      this.ruhe.forEach((v, i) => { const t = fuss ? 0.5 : Math.min(1, Math.max(0, (A.y - v.y) / (A.y - B.y || 1e-6))), x = v.x - A.x - (B.x - A.x) * t, z = v.z - A.z - (B.z - A.z) * t, l = Math.hypot(x, z) || 1; n[i * 2] = x / l; n[i * 2 + 1] = z / l; });
      return { a, b, va: A.clone().applyMatrix4(inv(a)), vb: B.clone().applyMatrix4(inv(b)), ra: k[8] + zu, rb: k[9] + zu, fuss, arm: /Arm|Wrist/.test(k[0]), rumpf: k[10] === true, schenkel: /Upper/.test(k[0]), bit: /R$/.test(k[0]) ? 2 : 1, d0: B.clone().sub(A).normalize(), n, A: new Float32Array(3), B: new Float32Array(3), D: new Float32Array(3), X: new Float32Array(3), Z: new Float32Array(3), l: 1 };
    });
    for (const k of this.beine) if (/LowerLeg/.test(k.a.name) && !k.rumpf) k.ober = this.beine.find(q => q.schenkel && !q.rumpf && q.bit === k.bit) || null;
    // Schritte der Ruhelage je Spalte: nach unten, nach außen, seitwärts
    const { R, C, ruhe } = this; this.gr = ruhe.slice(0, C).map(q => { let x = q.x, z = q.z; const l = Math.hypot(x, z) || 1; if (!this.rock) { x = x / l * 0.5; z = Math.min(-0.2, z / l) - 0.4; } const m = Math.hypot(x, z) || 1; return [x / m, z / m]; });
    if (!this.rock) { this.fest = [0, 1, 1, 0.5]; const b = this.brust || H, ib = inv(b); this.gb = b; this.gx = new T.Vector3(1, 0, 0).transformDirection(ib); this.gz = new T.Vector3(0, 0, 1).transformDirection(ib); }
    this.weg = new Float32Array(this.n * 3); this.lang = new Float32Array(this.n);
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) {
      const v = ruhe[r * C + c], w = ruhe[(r - 1) * C + c], [gx, gz] = this.gr[c], x = v.x - w.x, z = v.z - w.z, i = r * C + c;
      this.weg[i * 3] = v.y - w.y; this.weg[i * 3 + 1] = x * gx + z * gz; this.weg[i * 3 + 2] = x * gz - z * gx; this.lang[i] = v.distanceTo(w);
    }
    this.roh = new Float32Array(this.n * 3); this.nah = new Float32Array(this.n * 3); this.ruck = new Float32Array(this.n * 3); this.gang = new Float32Array(this.n * 3); this.lage = new Float32Array(this.n * 3); this.lageAlt = new Float32Array(this.n * 3);
  }

  // Beine im Raum, dazu Quer- und Vornachse der Ruhelage, mit dem Glied mitgeschwenkt (ohne Verdrehung)
  beineStellen() {
    const m = this.hueft.matrixWorld, U = this.hoch ||= new Float32Array(3), a = this.achse, q = V;
    const w = glatt(0.25, 0.65, a[1]); let x = a[0] * (1 - w), y = a[1] * (1 - w) + w, z = a[2] * (1 - w), l = Math.hypot(x, y, z); U[0] = x / l; U[1] = y / l; U[2] = z / l;   // steht die Figur, fällt der Stoff senkrecht; liegt sie, folgt er dem Becken
    const HX = this.HX ||= new Float32Array(9); [this.hx, this.hy, this.hz].forEach((v, i) => { q.copy(v).transformDirection(m); HX[i * 3] = q.x; HX[i * 3 + 1] = q.y; HX[i * 3 + 2] = q.z; });
    for (const k of this.beine) {
      q.copy(k.va).applyMatrix4(k.a.matrixWorld); k.A[0] = q.x; k.A[1] = q.y; k.A[2] = q.z; q.copy(k.vb).applyMatrix4(k.b.matrixWorld); k.B[0] = q.x; k.B[1] = q.y; k.B[2] = q.z;
      const D = k.D; for (let i = 0; i < 3; i++) D[i] = k.B[i] - k.A[i]; k.l = Math.hypot(D[0], D[1], D[2]) || 1e-6; for (let i = 0; i < 3; i++) D[i] /= k.l;
      const o = k.d0, ox = HX[0] * o.x + HX[3] * o.y + HX[6] * o.z, oy = HX[1] * o.x + HX[4] * o.y + HX[7] * o.z, oz = HX[2] * o.x + HX[5] * o.y + HX[8] * o.z;
      const vx = oy * D[2] - oz * D[1], vy = oz * D[0] - ox * D[2], vz = ox * D[1] - oy * D[0], co = ox * D[0] + oy * D[1] + oz * D[2], h = 1 / Math.max(0.15, 1 + co);
      const dreh = (Z, i) => { const ex = HX[i], ey = HX[i + 1], ez = HX[i + 2], e = (vx * ex + vy * ey + vz * ez) * h; Z[0] = ex * co + vy * ez - vz * ey + vx * e; Z[1] = ey * co + vz * ex - vx * ez + vy * e; Z[2] = ez * co + vx * ey - vy * ex + vz * e; const l = Math.hypot(Z[0], Z[1], Z[2]) || 1; Z[0] /= l; Z[1] /= l; Z[2] /= l; };
      dreh(k.X, 0); dreh(k.Z, k.fuss ? 3 : 6);
    }
  }

  // Liegt der Punkt o unter einem Glied (von seiner Seite aus gesehen), hebt ihn das hinaus; neben dem Glied fällt der Stoff schräg ab wie ein Zelt. Ergebnis in o, Rückgabe Weg.
  // nx, nz = Berührseite der Ruhelage, i = Gitterpunkt
  heben(k, o, nx, nz, luft, weit) {
    const s = this.mass, { A, D, X, Z, l } = k, ex = o[0] - A[0], ey = o[1] - A[1], ez = o[2] - A[2], a = ex * D[0] + ey * D[1] + ez * D[2], t = a < 0 ? 0 : a > l ? l : a, ue = Math.abs(a - t), r = (k.ra + (k.rb - k.ra) * t / l + luft) * s;
    if (ue > r) return 0; const qx = ex - D[0] * t, qy = ey - D[1] * t, qz = ez - D[2] * t;
    if (k.fuss) return this.draussen(k, o, luft);   // Fuß: nach allen Seiten
    let x = X[0] * nx + Z[0] * nz, y = X[1] * nx + Z[1] * nz, z = X[2] * nx + Z[2] * nz; const w = x * D[0] + y * D[1] + z * D[2]; x -= w * D[0]; y -= w * D[1]; z -= w * D[2]; const nl = Math.hypot(x, y, z); if (nl < 0.05) return 0; x /= nl; y /= nl; z /= nl;
    const h = qx * x + qy * y + qz * z, q = Math.sqrt(Math.max(0, qx * qx + qy * qy + qz * qz - h * h)), soll = q < r * 0.7071 ? Math.sqrt(r * r - q * q) : r * 1.41421 - q; if (h >= soll) return 0;
    let frei = 1; if (k.ober && h < 0) {   // Stark gebeugtes Knie: Was auf dem Schenkel liegt, liegt nicht unter dem Unterschenkel
      const O = k.ober, px = o[0] - O.B[0], py = o[1] - O.B[1], pz = o[2] - O.B[2], N = O.X, M = O.Z, auf = px * (N[0] * nx + M[0] * nz) + py * (N[1] * nx + M[1] * nz) + pz * (N[2] * nx + M[2] * nz), vorn = px * O.D[0] + py * O.D[1] + pz * O.D[2];
      frei -= glatt(0, r, -h) * glatt(0, r * 0.6, auf) * (1 - glatt(0, r, vorn)); }
    const tief = (soll - h) / s; if (tief > weit * 1.4) return 0; const f = (soll - h) * frei * (1 - glatt(weit, weit * 1.4, tief)) * (1 - glatt(0.25 * r, r, ue)) * glatt(0.05, 0.4, nl); o[0] += x * f; o[1] += y * f; o[2] += z * f; return f;
  }

  draussen(k, o, luft) {   // Punkt auf kürzestem Weg aus dem Glied
    const s = this.mass, { A, D, l } = k, ex = o[0] - A[0], ey = o[1] - A[1], ez = o[2] - A[2], a = ex * D[0] + ey * D[1] + ez * D[2], t = a < 0 ? 0 : a > l ? l : a, x = ex - D[0] * t, y = ey - D[1] * t, z = ez - D[2] * t, r = (k.ra + (k.rb - k.ra) * t / l + luft) * s, q = Math.hypot(x, y, z);
    if (q >= r || q < 1e-6) return 0; const f = r / q - 1; o[0] += x * f; o[1] += y * f; o[2] += z * f; return f * q;
  }

  // Wohin der Stoff ohne Schwung fällt
  legen(wind) {
    const { R, C, roh: L, weg, lang, hoch: U } = this, s = this.mass, o = Tuch.aus, au = this.aussen, steht = glatt(0.25, 0.65, this.achse[1]), D = this.dreh; L.set(this.ziel);
    const v = this.fahrt ||= new Float32Array(3), wx = (wind?.x || 0) * 0.25 - v[0], wz = (wind?.z || 0) * 0.25 - v[2], wl = Math.hypot(wx, wz) || 1e-6, GX = Tuch.x, GZ = Tuch.z, neig = this.art.neig * (1 - Math.exp(-wl * 0.16)) / wl;   // Fahrtwind: der Stoff neigt sich, höchstens rund 23 Grad
    if (!this.rock) { GX.copy(this.gx).transformDirection(this.gb.matrixWorld); GZ.copy(this.gz).transformDirection(this.gb.matrixWorld); Tuch.m2.fromArray(this.gb.userData.ruheInv).premultiply(this.gb.matrixWorld); }
    for (let c = 0; c < C; c++) {
      let gx, gy, gz; if (this.rock) { gx = au[c * 2] * steht + D[c * 3] * (1 - steht); gy = D[c * 3 + 1] * (1 - steht); gz = au[c * 2 + 1] * steht + D[c * 3 + 2] * (1 - steht); } else { const [a, b] = this.gr[c]; gx = GX.x * a + GZ.x * b; gy = (GX.y * a + GZ.y * b) * (1 - steht); gz = GX.z * a + GZ.z * b; } const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
      const tx = U[1] * gz - U[2] * gy, ty = U[2] * gx - U[0] * gz, tz = U[0] * gy - U[1] * gx;   // seitwärts
      const fest = this.fest; let vorbei = 0;   // Schenkel, über deren Knie die Bahn schon hinaus ist: was danach herabhängt, liegt nicht mehr darunter
      for (let r = 1; r < R; r++) {
        const i = r * C + c, a = i * 3, b = a - C * 3, l = lang[i] * s, dn = weg[a], ds = weg[a + 1], dt = weg[a + 2], q = neig * lang[i];
        let x = U[0] * dn + gx * ds + tx * dt + wx * q, y = U[1] * dn + gy * ds + ty * dt, z = U[2] * dn + gz * ds + tz * dt + wz * q, e = l / (Math.hypot(x, y, z) || 1); x *= e; y *= e; z *= e;
        if (fest && r < fest.length) { const w = fest[r], M = Tuch.m2.elements, A = this.ruhe[i], B = this.ruhe[i - C], X = A.x - B.x, Y = A.y - B.y, Z = A.z - B.z; x += (M[0] * X + M[4] * Y + M[8] * Z - x) * w; y += (M[1] * X + M[5] * Y + M[9] * Z - y) * w; z += (M[2] * X + M[6] * Y + M[10] * Z - z) * w; }
        o[0] = L[b] + x; o[1] = L[b + 1] + y; o[2] = L[b + 2] + z;
        for (let m = 0; m < 3; m++) {
          let traf = null; for (const k of this.beine) if (!k.arm && this.heben(k, o, k.n[i * 2], k.n[i * 2 + 1], RAND, k.schenkel && !(vorbei & k.bit) ? 0.45 : lang[i] * 1.15) > 1e-4) traf = k;
          if (!traf) break;
          x = o[0] - L[b]; y = o[1] - L[b + 1]; z = o[2] - L[b + 2]; const d = traf.D, p = x * d[0] + y * d[1] + z * d[2], h2 = x * x + y * y + z * z - p * p;   // Länge halten: entlang des Glieds weitergleiten
          if (h2 < l * l) { const f = Math.sqrt(l * l - h2) - p; o[0] += d[0] * f; o[1] += d[1] * f; o[2] += d[2] * f; } else if (m === 2) { e = Math.max(0.0, Math.min(1, l * 1.25 / Math.sqrt(h2 + p * p))); if (e < 1) { o[0] = L[b] + x * e; o[1] = L[b + 1] + y * e; o[2] = L[b + 2] + z * e; } }
        }
        x = o[0] - L[b]; y = o[1] - L[b + 1]; z = o[2] - L[b + 2]; e = Math.min(1, l * 1.06 / (Math.hypot(x, y, z) || 1)); L[a] = L[b] + x * e; L[a + 1] = L[b + 1] + y * e; L[a + 2] = L[b + 2] + z * e;
        for (const k of this.beine) if (k.schenkel && (L[a] - k.A[0]) * k.D[0] + (L[a + 1] - k.A[1]) * k.D[1] + (L[a + 2] - k.A[2]) * k.D[2] > k.l) vorbei |= k.bit;
      }
    }
    // Falten zwischen den Spalten glätten, Nähte schließen, dann noch einmal über die Beine
    const g = this.glaett ||= new Float32Array(this.n * 3);
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) {
      const i = r * C + c, a = i * 3, n = this.naht[c], zu = this.S && r < this.S, li = c > 0 && !(n === c - 1 && !zu) ? c - 1 : (zu || this.i.zu) ? (c + C - 1) % C : c, re = c < C - 1 && !(n === c + 1 && !zu) ? c + 1 : (zu || this.i.zu) ? (c + 1) % C : c;
      for (let q = 0; q < 3; q++) { const m = L[a + q], x = li !== c && re !== c ? (L[(r * C + li) * 3 + q] + L[(r * C + re) * 3 + q]) / 2 - m : 0; g[a + q] = x; }
    }
    for (let i = C; i < this.n; i++) for (let q = 0; q < 3; q++) L[i * 3 + q] += g[i * 3 + q] * 0.12;
    if (this.S) for (let r = 1; r < this.S; r++) for (let c = 0; c < C; c++) { const n = this.naht[c]; if (n > c) for (let q = 0; q < 3; q++) { const a = (r * C + c) * 3 + q, b = (r * C + n) * 3 + q, m = (L[a] + L[b]) / 2; L[a] = L[b] = m; } }
    this.anlegen(L); if (this.unter?.start) this.ueberStoff(L);
  }

  anlegen(p) {   // alle Punkte und die Mitten dazwischen aus den Beinen heben
    const { R, C, n } = this, o = Tuch.aus, B = this.beine;
    for (let i = C; i < n; i++) { const a = i * 3; o[0] = p[a]; o[1] = p[a + 1]; o[2] = p[a + 2]; for (const k of B) this.heben(k, o, k.n[i * 2], k.n[i * 2 + 1], RAND, k.schenkel ? 0.12 : 0.14); p[a] = o[0]; p[a + 1] = o[1]; p[a + 2] = o[2]; }
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) {
      const e = (c + 1) % C, i = r * C + c, zu = this.S && r < this.S; let j = -1;
      if (this.naht[c] === e ? zu : e || this.i.zu || zu) j = r * C + e;
      for (let m = 0; m < 2; m++) {
        const q = m ? (r + 1 < R ? i + C : -1) : j; if (q < 0) continue; const a = i * 3, b = q * 3; const x = (p[a] + p[b]) / 2, y = (p[a + 1] + p[b + 1]) / 2, z = (p[a + 2] + p[b + 2]) / 2; o[0] = x; o[1] = y; o[2] = z; let t = 0;
        for (const k of B) { const u = k.n[i * 2] + k.n[q * 2], w = k.n[i * 2 + 1] + k.n[q * 2 + 1], l = Math.hypot(u, w); if (l > 0.3) t += this.heben(k, o, u / l, w / l, RAND * 0.5, k.schenkel ? 0.2 : 0.12); }
        if (!t) continue; const dx = o[0] - x, dy = o[1] - y, dz = o[2] - z, w2 = dx * dx + dy * dy + dz * dz; if (w2 < 1e-12) continue;
        const f = Math.max(-1, Math.min(1, ((p[a] - p[b]) * dx + (p[a + 1] - p[b + 1]) * dy + (p[a + 2] - p[b + 2]) * dz) / (2 * w2))), fa = 1 - f, fb = 1 + f;   // Der Punkt, der weiter zurückhängt, rückt zuerst nach: Sonst hob die Mitte den Nachbarn vom Bein ab
        p[a] += dx * fa; p[a + 1] += dy * fa; p[a + 2] += dz * fa; p[b] += dx * fb; p[b + 1] += dy * fb; p[b + 2] += dz * fb;
      }
    }
  }

  // Schlägt der Stoff um (der Fuß kommt unter dem Saum hervor), springt die Lage: Den Sprung nimmt ein Versatz auf, der schnell ausklingt.
  // Gerechnet am Becken, damit schnelles Umdrehen nicht als Sprung zählt
  glaetten(dt, neu) {
    const { roh, ruck: O, gang: G, lage: Z, nah: N, HX: H, C, n } = this, h = Math.min(3, Math.max(0.3, dt * 60)), grenz = RUCK * this.mass * h * h, aus = Math.pow(0.8, h), o = Tuch.aus;
    let mx = 0, my = 0, mz = 0; for (let c = 0; c < C; c++) { mx += roh[c * 3] / C; my += roh[c * 3 + 1] / C; mz += roh[c * 3 + 2] / C; }
    for (let i = 0; i < n; i++) {
      const a = i * 3, x = roh[a] - mx, y = roh[a + 1] - my, z = roh[a + 2] - mz; for (let q = 0; q < 3; q++) o[q] = x * H[q * 3] + y * H[q * 3 + 1] + z * H[q * 3 + 2];
      if (neu || i < C) { for (let q = 0; q < 3; q++) { O[a + q] = G[a + q] = 0; N[a + q] = o[q]; Z[a + q] = roh[a + q]; } continue; }
      let d2 = 0; for (let q = 0; q < 3; q++) { O[a + q] *= aus; const d = o[q] + O[a + q] - N[a + q] - G[a + q] * h; d2 += d * d; }
      if (d2 > grenz * grenz) { const e = 1 - grenz / Math.sqrt(d2); for (let q = 0; q < 3; q++) O[a + q] -= (o[q] + O[a + q] - N[a + q] - G[a + q] * h) * e; }
      for (let q = 0; q < 3; q++) { const w = o[q] + O[a + q]; G[a + q] = (w - N[a + q]) / h; N[a + q] = w; }
      const u = N[a], v = N[a + 1], w = N[a + 2]; Z[a] = mx + u * H[0] + v * H[3] + w * H[6]; Z[a + 1] = my + u * H[1] + v * H[4] + w * H[7]; Z[a + 2] = mz + u * H[2] + v * H[5] + w * H[8];
    }
  }

  // Schwung um die Lage herum
  schwingen(t, boden) {
    const { n, C, R, p, alt, L: F, lage: Z, lageAlt: Y } = this, s = this.mass, u = boden + 0.02 * s, v = this.fahrt, K = this.art, E = this.fest; this.lauf += SCHRITT;
    for (let c = 0; c < C * 3; c++) p[c] = alt[c] = Y[c] + (Z[c] - Y[c]) * t;
    for (let i = C; i < n; i++) {
      const a = i * 3, f = ((i / C) | 0) / (R - 1), fe = K.feder[0] + (K.feder[1] - K.feder[0]) * Math.sqrt(f), leine = (K.leine[0] + (K.leine[1] - K.leine[0]) * (E ? f * f : f)) * (E ? 1 - 0.7 * (E[(i / C) | 0] || 0) : 1) * s, zi = 1 - K.zaeh; let d2 = 0;
      for (let q = 0; q < 3; q++) {
        const x = p[a + q], soll = Y[a + q] + (Z[a + q] - Y[a + q]) * t, g = v[q] * SCHRITT, w = (x - alt[a + q] - g) * zi + g; alt[a + q] = x; const y = x + w + (soll - x) * fe; p[a + q] = y; d2 += (y - soll) ** 2;
      }
      if (d2 > leine * leine) { const e = leine / Math.sqrt(d2); for (let q = 0; q < 3; q++) { const soll = Y[a + q] + (Z[a + q] - Y[a + q]) * t, y = soll + (p[a + q] - soll) * e; alt[a + q] += (y - p[a + q]) * 0.7; p[a + q] = y; } }
    }
    for (let k = 0; k < 2; k++) {
      for (const [a, b, l, min, , w0] of F) {
        const quer = w0 < 0.5, max = quer ? 1.45 : 1.04, i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.hypot(x, y, z) || 1e-6, r = l * s; let f = 0;
        if (d > r * max) f = (d - r * max) * (quer ? 0.5 : 0.9); else if (d < r * min * 0.9) f = (d - r * min * 0.9) * 0.4; else continue;
        f /= d; const fa = a < C ? 0 : b < C ? 1 : 0.5, fb = b < C ? 0 : a < C ? 1 : 0.5; p[i] += x * f * fa; p[i + 1] += y * f * fa; p[i + 2] += z * f * fa; p[j] -= x * f * fb; p[j + 1] -= y * f * fb; p[j + 2] -= z * f * fb;
      }
      this.anlegen(p); if (this.unter?.start) this.ueberStoff(p, alt); if (this.brust) this.kragen();
    }
    for (let i = C; i < n; i++) { const a = i * 3; if (p[a + 1] < u) { p[a + 1] = u; alt[a] += (p[a] - alt[a]) * 0.4; alt[a + 2] += (p[a + 2] - alt[a + 2]) * 0.4; } }
  }

  // Rock und Umhang: ein Bild weiter
  legenBild(dt, boden, wind) {
    const { C, p, alt } = this, Z = this.lage, Y = this.lageAlt, v = this.fahrt ||= new Float32Array(3), s = this.mass; this.beineStellen();
    let vx = 0, vy = 0, vz = 0; if (this.start) { for (let c = 0; c < C; c++) { vx += (this.ziel[c * 3] - Z[c * 3]) / C; vy += (this.ziel[c * 3 + 1] - Z[c * 3 + 1]) / C; vz += (this.ziel[c * 3 + 2] - Z[c * 3 + 2]) / C; } }
    const neu = !this.start || Math.hypot(vx, vy, vz) > 1.2 * s; if (neu) { v.fill(0); this.legen(wind); this.glaetten(dt, true); Y.set(Z); p.set(Z); alt.set(Z); this.start = true; this.rest = 0; return; }
    if (dt > 1e-4) { const w = 1 - Math.exp(-dt * 9), g = Math.min(1, 9 / (Math.hypot(vx, vy, vz) / dt || 1)); v[0] += (vx / dt * g - v[0]) * w; v[1] += (vy / dt * g - v[1]) * w; v[2] += (vz / dt * g - v[2]) * w; }
    Y.set(Z); this.legen(wind); this.glaetten(dt); this.rest = Math.min(this.rest + dt, SCHRITT * 3); const m = Math.floor(this.rest / SCHRITT + 1e-6);
    if (!m) { for (let c = 0; c < C * 3; c++) p[c] = this.ziel[c]; return; }
    this.rest -= m * SCHRITT; for (let k = 1; k <= m; k++) this.schwingen(k / m, boden);
  }

  // dt in s, boden = Höhe des Bodens, wind = {x, z} in m/s
  bild(dt, boden = -1e9, wind = null) {
    const { C, p } = this;
    this.mass = this.wurzel.matrixWorld.getMaxScaleOnAxis(); this.ziel ||= new Float32Array(C * 3); this.quer ||= new T.Vector3();
    this.quer.setFromMatrixColumn(this.knochen[0].parent.matrixWorld, 0);
    this.koerper();
    if (this.beine) { this.legenBild(dt, boden, wind); this.zeigen(); return; }
    // Zielform: so hängt der Stoff in der Ruhelage der Vorlage; eine schwache Feder zieht dahin zurück (kein Zusammenfallen im Stand)
    this.form ||= new Float32Array(this.n * 3);
    for (let i = C; i < this.n; i++) { V.copy(this.ort[i]).applyMatrix4(this.knochen[i].parent.matrixWorld); this.form[i * 3] = V.x; this.form[i * 3 + 1] = V.y; this.form[i * 3 + 2] = V.z; }
    const weit = this.start ? Math.hypot(this.ziel[0] - p[0], this.ziel[1] - p[1], this.ziel[2] - p[2]) : 9;
    if (weit > 1.2 * this.mass) this.stellen();          // erster Aufruf, Sprung über eine Tür, Neustart: Stoff in Ruhelage mitnehmen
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
    const { n, C, p, alt, L } = this, s = this.mass, h2 = SCHRITT * SCHRITT, zug = Math.exp(-this.i.luft * 1.6 * SCHRITT * 1.5);
    this.lauf += SCHRITT;
    const boe = 0.6 + 0.4 * Math.sin(this.lauf * 1.7) + 0.25 * Math.sin(this.lauf * 4.3), wx = (wind?.x || 0) * boe, wz = (wind?.z || 0) * boe;
    for (let c = 0; c < C * 3; c++) p[c] = alt[c] = this.vor ? this.vor[c] + (this.ziel[c] - this.vor[c]) * t : this.ziel[c];
    // Innere Reibung (schweres Geflecht): bremst gegen den mitgehenden Gürtel, nicht gegen die Luft, sonst wirbelt der Rock beim Drehen waagrecht auf
    const br = this.daempf, gx = br && this.gang ? this.gang[0] : 0, gy = br && this.gang ? this.gang[1] : 0, gz = br && this.gang ? this.gang[2] : 0;
    for (let i = C; i < n; i++) {
      const a = i * 3, fe = this.feder, u = 1 + 0.12 * Math.sin(this.lauf * 5.1 + i * 1.9);
      let vx = (p[a] - alt[a]) * zug, vy = (p[a + 1] - alt[a + 1]) * zug, vz = (p[a + 2] - alt[a + 2]) * zug;
      const v = Math.hypot(vx, vy, vz), gr = 0.16 * s; if (v > gr) { const f = gr / v; vx *= f; vy *= f; vz *= f; }
      if (br) { vx += (gx - vx) * br; vy += (gy - vy) * br; vz += (gz - vz) * br; }
      alt[a] = p[a]; alt[a + 1] = p[a + 1]; alt[a + 2] = p[a + 2];
      vx += (this.form[a] - p[a]) * fe; vy += (this.form[a + 1] - p[a + 1]) * fe; vz += (this.form[a + 2] - p[a + 2]) * fe;
      p[a] += vx + wx * u * this.i.luft * h2 * 3; p[a + 1] += vy - G * this.i.schwer * h2 * s; p[a + 2] += vz + wz * u * this.i.luft * h2 * 3;
    }
    for (let k = 0; k < 4; k++) {
      for (const [a, b, l, min, max, w] of L) {
        const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.hypot(x, y, z) || 1e-6, r = l * s;
        let f = (d - r) * w; if (d > r * max) f = d - r * max * (1 - w) - r * w; else if (d < r * min) f = (d - r * min) * 0.6;
        f /= d; const fa = a < C ? 0 : b < C ? 1 : 0.5, fb = b < C ? 0 : a < C ? 1 : 0.5;
        p[i] += x * f * fa; p[i + 1] += y * f * fa; p[i + 2] += z * f * fa; p[j] -= x * f * fb; p[j + 1] -= y * f * fb; p[j + 2] -= z * f * fb;
      }
      if (k & 1) { if (this.hinten) this.imRuecken(); if (this.straehne) this.halten(); this.kollision(boden); }
    }
  }

  kollision(boden) {
    const { n, C, R, p, alt } = this, o = Tuch.aus, s = this.mass, u = boden + 0.03 * s;
    for (let i = C; i < n; i++) {
      const a = i * 3;
      if (this.stossen(p[a], p[a + 1], p[a + 2])) { p[a] = o[0]; p[a + 1] = o[1]; p[a + 2] = o[2]; for (let k = 0; k < 3; k++) alt[a + k] += (p[a + k] - alt[a + k]) * 0.35; }
      if (p[a + 1] < u) { p[a + 1] = u; alt[a] += (p[a] - alt[a]) * 0.4; alt[a + 2] += (p[a + 2] - alt[a + 2]) * 0.4; }
    }
    // Feldmitten und Kantenmitten: dünne Waden zwischen zwei Gitterpunkten
    const cn = this.i.zu ? C : C - 1;
    for (let r = 0; r + 1 < R; r++) for (let c = 0; c < Math.max(cn, 1); c++) {
      if (this.S && r >= this.S - 1 && this.naht[c] === c + 1) continue;   // offener Schlitz
      const e = C === 1 ? c : (c + 1) % C, q = [r * C + c, r * C + e, (r + 1) * C + c, (r + 1) * C + e];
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

  // Strähne in ihrem Raum halten (STRAEHNE), der Schwung hinaus ist weg
  halten() {
    const { n, p, alt, ruhe, straehne: g } = this, s = this.mass, H = M.multiplyMatrices(this.nacken.matrixWorld, this.ruheInv), oben = p[1] + g.hoch * s;
    if (g.tief !== undefined) Tuch.m2.copy(H).invert();
    for (let i = 1; i < n; i++) {
      const a = i * 3; if (p[a + 1] > oben) { alt[a + 1] += (oben - p[a + 1]) * 0.7; p[a + 1] = oben; }
      if (g.tief === undefined) continue;
      V.set(p[a], p[a + 1], p[a + 2]).applyMatrix4(Tuch.m2); const r = ruhe[i], z = Math.max(V.z, r.z - g.tief), x = Math.min(r.x + g.aussen, Math.max(r.x - g.innen, V.x)); if (z === V.z && x === V.x) continue;
      V.x = x; V.z = z; V.applyMatrix4(H); for (const [q, w] of [[0, V.x], [1, V.y], [2, V.z]]) { alt[a + q] += (w - p[a + q]) * 0.7; p[a + q] = w; }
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
Tuch.m2 = new T.Matrix4(); Tuch.x = new T.Vector3(); Tuch.y = new T.Vector3(); Tuch.z = new T.Vector3(); Tuch.o = new T.Vector3(); Tuch.s = new T.Vector3(); Tuch.ex = new T.Vector3(1, 0, 0); Tuch.aus = new Float32Array(3);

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
