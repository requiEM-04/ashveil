// Schwarzwasser: was in der Tiefe lebt. Fangarme aus schwarzem Wasser schnellen aus Einschlag, Strudel, Welle und Sturzflut,
// schlagen zu oder greifen und zerfallen wieder zu Wasser. Die Körper liegen in wasser.js (Arme, ein Aufruf für alle), hier die Bewegung.
// Nicht gespiegelt: nur von den Zaubern in wasserbild.js gerufen, die selbst gespiegelt werden.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, FANGARME); der Vorrat kommt mit new Wasser(szene, { arme }).
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.130';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const m = (a, b, u) => a + (b - a) * u;
// Haltungen: Neigung am Fuß, Krümmung unten, Krümmung oben (Bogenmaß je Armlänge)
const HOLT = [-0.25, -0.9, -2.6], LIEGT = [0.55, 2.15, 1.05], GREIFT = [-0.2, 1.5, 6.0], STEHT = [0.0, 0.35, 1.8];
const mische = (x, A, B, u) => { x.w0 = m(A[0], B[0], u); x.k1 = m(A[1], B[1], u); x.k2 = m(A[2], B[2], u); };

export const FANGARME = {
  // Ein Arm am Bodenpunkt p in Richtung az. art: 'schlag' (holt aus und klatscht auf den Boden) oder 'greifen' (krümmt sich um sein Ziel, bis
  // halten um ist oder h.weg). L Länge, r Dicke (m); ort(): Fuß läuft mit; held: Held-Zeit bis h.los, danach Welt-Zeit. Gibt h { weg, los, arm } zurück
  _arm(p, az, { L = 2, r = 0.13, art = 'schlag', auf = 0.2, halten = 0.12, ende = 0.4, warte = 0, ort = null, held = false, wucht = 1 } = {}) {
    const x = this.wasser.arme?.nimm(), h = { weg: false, los: !held, arm: x }; if (!x) return h;
    x.p.copy(p); x.az = az; x.r = 0.001; const ruhe = art === 'schlag' ? HOLT : GREIFT, SCHLAG = 0.13; let t = -warte, schlagT = -1, endeT = -1, nass = false;
    const spitze = v3();
    this.lauf((e, dt) => {
      if (x.frei) return false;
      const d = h.los && this.gefroren ? 0 : dt; t += d; if (t < 0) return;
      if (ort && schlagT < 0) x.p.copy(ort());   // im Schlag bleibt der Fuß stehen
      if (!nass) { nass = true; if (L > 1.2) this._krone(x.p.clone(), r * 2.2, L * 0.22, { n: 10, held }); }
      const u = aus(t / auf), wind = Math.sin(t * 5.1 + x.ph) * 0.35, wind2 = Math.sin(t * 7.3 + x.ph * 2) * 0.9;
      if (schlagT < 0 && endeT < 0 && (h.weg || (h.los && t > auf + halten))) { if (art === 'schlag') schlagT = t; else endeT = t; }
      const s = schlagT < 0 ? 0 : klemm((t - schlagT) / SCHLAG, 0, 1);
      if (endeT < 0) { mische(x, ruhe, LIEGT, s * s); x.k1 += wind * (1 - s); x.k2 += wind2 * (1 - s); if (art !== 'schlag') mische(x, STEHT, [GREIFT[0], GREIFT[1] + wind, GREIFT[2] + wind2], glatt(t / (auf * 2.2))); }
      if (s >= 1 && endeT < 0) {
        endeT = t;
        for (const v of [0.55, 0.9]) { const q = this.wasser.arme.punkt(x, v, spitze).clone(); q.y = this._bodenY(q.x, q.z, q.y + 0.5); this._krone(q, r * 2, L * 0.3 * wucht, { n: Math.round(16 * wucht) }); }
        if (L > 1.6) this._pfuetze(spitze.clone(), L * 0.3, 7); if (L > 4) this.wackeln(6, spitze);
      }
      const z = endeT < 0 ? 0 : klemm((t - endeT) / ende, 0, 1);
      if (art !== 'schlag' && z > 0) mische(x, GREIFT, STEHT, glatt(z * 1.5));
      x.L = L * (0.15 + 0.85 * u) * (1 - 0.35 * z * z) * (s > 0 ? 1.08 : 1); x.r = r * Math.sqrt(u) * (1 - 0.3 * z); x.weg = glatt((z - 0.15) / 0.85);
      if (dt > 0 && z > 0.1 && z < 0.9 && !this.gefroren) for (let i = this.anzahl(e, 'z', 30 * L, dt); i > 0; i--) { const q = this.wasser.arme.punkt(x, zw(0.1, 1), spitze); this.tropfen.setzen({ p: q.clone(), v: v3(zw(-0.6, 0.6), zw(-0.4, 0.5), zw(-0.6, 0.6)), leben: 0.6, farbe: this.element.ausbruchFunken, breite: zw(0.012, 0.035), schwer: 1.8, luft: 0.4, streck: 0.03 }); }
      if (z >= 1) { this.wasser.arme.gib(x); return false; }
    });
    return h;
  },
  // n Arme im Kreis um m: aussen (schlagen nach außen) oder nach innen (greifen)
  _arme(mi, n, { ring = 0.4, innen = false, L = 2, r = 0.13, ...o } = {}) {
    const w0 = zuf() * 6.28, liste = [];
    for (let i = 0; i < n; i++) {
      const w = w0 + (i + zw(-0.2, 0.2)) / n * 6.283, p = v3(mi.x + Math.sin(w) * ring, 0, mi.z + Math.cos(w) * ring), g = zw(0.75, 1.15); p.y = this._bodenY(p.x, p.z, mi.y + 0.5) - 0.05;
      liste.push(this._arm(p, innen ? w + Math.PI + zw(-0.3, 0.3) : w, { L: L * g, r: r * g, warte: zw(0, 0.08), art: innen ? 'greifen' : 'schlag', ...o }));
    }
    return liste;
  },
};
