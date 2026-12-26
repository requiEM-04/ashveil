// Gesten im Gespräch: ein Ausschnitt aus den Clips der Leute je Zeile, dazu Kopfbewegungen (nicken, Kopf schütteln, wegsehen) als
// Zusatzdrehung. Nie dieselbe Geste zweimal hintereinander: dafür hat jede eine Ausweichform.
import * as T from 'drei';

// clip, von/bis (s im Clip), tempo; kopf: Zusatzdrehung; sonst: was stattdessen kommt, wenn sie eben schon dran war
const GESTEN = {
  ruhig: {},
  reden: { clip: 'Leute_Reden', von: 1.4, bis: 5.8, sonst: 'offen' },
  offen: { clip: 'Leute_Reden', von: 5.8, bis: 9.0, sonst: 'reden' },
  anbieten: { clip: 'Leute_Haendler', von: 3.4, bis: 8.6, sonst: 'offen' },
  zeigen: { clip: 'Leute_Haendler', von: 3.6, bis: 6.4, sonst: 'reden' },
  mahnen: { clip: 'Leute_Predigt', von: 4.2, bis: 7.4, sonst: 'offen' },
  feierlich: { clip: 'Leute_Predigt', von: 6.6, bis: 10.6, sonst: 'mahnen' },
  haende: { clip: 'Leute_Heiler', von: 4.6, bis: 9.6, sonst: 'reden' },
  arme: { clip: 'Leute_Verschraenkt', von: 0.5, bis: 6.5, sonst: 'nicken' },
  hueften: { clip: 'Leute_Hueften', von: 0.5, bis: 6.5, sonst: 'nicken' },
  streng: { clip: 'Leute_Feldherr', von: 0.5, bis: 7, sonst: 'nicken' },
  drohen: { clip: 'Feind_Drohen', von: 0.25, bis: 1.7, tempo: 0.8, sonst: 'mahnen' },
  nicken: { kopf: 'nicken' },
  nein: { kopf: 'nein' },
  weg: { kopf: 'weg' },       // sieht zur Seite
  senken: { kopf: 'senken' }, // senkt den Blick
};
// Kurve je Kopfbewegung: [Gier, Neigung] in Bogenmaß bei t (s); laenge: danach ist sie vorbei
const huelle = (t, d) => { const a = Math.min(1, t / 0.25), b = Math.min(1, (d - t) / 0.4), g = x => x * x * (3 - 2 * x); return g(Math.max(0, a)) * g(Math.max(0, b)); };
const KOPF = {
  nicken: { d: 1.5, f: t => [0, -0.11 * (1 - Math.cos(t * 8.4)) / 2 * 1.6] },
  nein: { d: 1.7, f: t => [0.17 * Math.sin(t * 8), -0.03] },
  weg: { d: 3.2, f: () => [0.5, -0.05] },
  senken: { d: 3.0, f: () => [0.06, -0.3] },
};

const _a = new T.Quaternion(), _b = new T.Quaternion(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), OBEN = new T.Vector3(0, 1, 0), _achse = new T.Vector3();
function drehen(k, q) {   // Drehung in Weltachsen auf einen Knochen
  k.updateWorldMatrix(true, false);
  const kw = k.getWorldQuaternion(_a), pw = k.parent.getWorldQuaternion(_b).invert();
  k.quaternion.copy(pw.multiply(q).multiply(kw)); k.updateMatrixWorld(true);
}

const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), kurz = w => Math.atan2(Math.sin(w), Math.cos(w));
const _v = new T.Vector3();
// Kopf und Hals drehen: gier um die Hochachse, neig hebt den Blick; Vorne liegt bei Winkel ry
function kopfDrehen(k, gier, neig, ry) {
  for (const [n, t] of [['Neck', 0.45], ['Head', 0.55]]) {
    const b = k.innen.getObjectByName(n); if (!b) continue;
    drehen(b, _q.setFromAxisAngle(OBEN, gier * t).multiply(_q2.setFromAxisAngle(_achse.set(-Math.cos(ry), 0, Math.sin(ry)), neig * t)));
  }
}

export class Gesten {
  constructor() { this.zuletzt = new WeakMap(); this.koepfe = new Map(); this.blicke = new Map(); }
  // f: { k: Held-Figur }
  spielen(f, name) {
    let g = GESTEN[name] ? name : 'reden';
    if (this.zuletzt.get(f.k) === g && GESTEN[g].sonst) g = GESTEN[g].sonst;
    // Steht die Figur ohnehin in diesem Clip (Händler, Feldscher), läuft er schon: derselbe Clip lässt sich nicht zweimal mischen
    if (GESTEN[g].clip && f.k.gang?.stand?.o === f.k.aktion(GESTEN[g].clip, 'oben')) g = GESTEN[g].sonst && GESTEN[GESTEN[g].sonst].clip !== GESTEN[g].clip ? GESTEN[g].sonst : 'nicken';
    this.zuletzt.set(f.k, g);
    const G = GESTEN[g];
    if (G.clip && f.k.hat(G.clip)) f.k.spiele(G.clip, { von: G.von, bis: G.bis, tempo: G.tempo || 1, ein: 0.35, aus: 0.5 });
    else if (!G.kopf) f.k.einmalStop(0.4);
    if (G.kopf) this.koepfe.set(f, { ...KOPF[G.kopf], t: 0 });
  }
  // Nach der Animation der Figur in diesem Bild. ziel: Punkt, den sie ansieht, oder null (der Kopf gehört wieder dem Clip)
  bild(f, dt, ziel) {
    if (!ziel && !this.blicke.has(f)) return false;
    const k = f.k, ry = k.huelle.rotation.y, B = this.blicke.get(f) || { w: 0, gier: 0, neig: 0 }; this.blicke.set(f, B);
    B.w = klemm(B.w + (ziel ? dt / 0.5 : -dt / 0.6), 0, 1);
    if (B.w <= 0) { this.blicke.delete(f); this.koepfe.delete(f); return false; }
    const kopf = k.innen.getObjectByName('Head'); if (!kopf) return false;
    kopf.updateWorldMatrix(true, false);
    // Wohin der Clip den Kopf gerade dreht, und was bis zum Gegenüber fehlt
    _v.set(0, 0, 1).applyQuaternion(kopf.getWorldQuaternion(_a)); const ist = kurz(Math.atan2(_v.x, _v.z) - ry), hoch = Math.asin(klemm(_v.y, -1, 1));
    if (ziel) {
      kopf.getWorldPosition(_v); _v.y += 0.09; _v.subVectors(ziel, _v);
      const soll = klemm(kurz(Math.atan2(_v.x, _v.z) - ry), -1.1, 1.1), auf = klemm(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.5, 0.6), z = Math.min(1, dt * 5);
      B.gier += (klemm(soll - ist, -1, 1) * 0.9 - B.gier) * z; B.neig += (klemm(auf - hoch, -0.6, 0.6) * 0.8 - B.neig) * z;
    }
    const w = B.w * B.w * (3 - 2 * B.w); let g = B.gier * w, n = B.neig * w;
    const K = this.koepfe.get(f);
    if (K) { K.t += dt; if (K.t >= K.d) this.koepfe.delete(f); else { const [kg, kn] = K.f(K.t), h = huelle(K.t, K.d); g += kg * h; n += kn * h; } }
    kopfDrehen(k, g, n, ry + ist);
    return true;
  }
}
