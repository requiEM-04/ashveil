// Kamera im Gespräch: Brustbild dessen, der spricht, leicht seitlich an der Blicklinie vorbei. Sitzt nach kam.folgen() im Haken kamera(dt)
// und gibt die Kamera am Ende weich an den Verfolger zurück. Zwischen Sprechern wird geschnitten, nur Anfang und Ende gleiten.
import * as T from 'drei';
import { gesichtBild } from '../gespraechslicht.js?v=n0.136';

const ABSTAND = 1.75, FOV = 33;   // m, Sichtfeld
const SEITEN = [0.36, 0.62, 0.92, 1.25, 1.6];   // Winkel neben der Blicklinie: der erste, von dem aus man ihn frei sieht
const weich = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const _d = new T.Vector3(), _z = new T.Vector3(), _r = new T.Vector3(), _m = new T.Matrix4(), OBEN = new T.Vector3(0, 1, 0);

export class GespraechKamera {
  constructor(kam) { this.kam = kam; this.k = kam.k; this.w = 0; this.an = false; this.schuss = null; this.p = new T.Vector3(); this.q = new T.Quaternion(); }
  // wen: Kopf-Lage dessen, der im Bild ist; zu: Kopf-Lage dessen, zu dem er spricht. seite: null = die freiere Seite
  // versatz: so weit (m) sieht die Kamera an ihm vorbei; negativ rückt ihn nach rechts ins Bild
  schneiden(wen, zu, { abstand = ABSTAND, seite = null, fov = FOV, versatz = null } = {}) {
    _d.copy(zu).sub(wen); _d.y = 0; if (_d.lengthSq() < 1e-4) _d.set(0, 0, 1); _d.normalize();
    const lage = (s, winkel) => {
      const w = winkel * s, r = new T.Vector3(_d.x * Math.cos(w) + _d.z * Math.sin(w), 0.03, _d.z * Math.cos(w) - _d.x * Math.sin(w)).normalize();
      const frei = Math.min(abstand, this.kam.frei(wen, r, abstand, true));
      // Der Weg bis zur Kamera kann durch einen Spalt zwischen zwei Zeltbahnen führen: beide Schultern und die Brust müssen auch zu sehen sein
      let zu = 0; const von = wen.clone().addScaledVector(r, Math.max(0.6, frei - 0.05));
      for (const [q, h] of [[0.34, -0.25], [-0.34, -0.25], [0, -0.5], [0.22, 0.1], [-0.22, 0.1]]) {
        const ziel = new T.Vector3(wen.x + r.z * q, wen.y + h, wen.z - r.x * q).sub(von), l = ziel.length() - 0.3;
        if (l > 0.1 && this.kam.frei(von, ziel.normalize(), l, true) < l - 0.05) zu++;
      }
      return { s, r, winkel, frei, wert: frei - zu * 0.35 - winkel * 0.2, gut: frei > abstand * 0.85 && !zu };
    };
    // Dieselbe Seite behalten, solange sie frei ist: sonst springen die Blickrichtungen beim Hin und Her. Steht etwas im Weg (Zeltstange, Pfosten),
    // weiter herum suchen statt heranzurücken: aus weniger als einem Meter sah man dem Feldherrn in den Kragen
    const alt = seite ?? this.schuss?.s ?? 1; let L = null;
    for (const w of SEITEN) { for (const s of [alt, -alt]) { const a = lage(s, w); if (a.gut) { L = a; break; } if (!L || a.wert > L.wert) L = a; } if (L.gut) break; }
    // Im Querformat steht er rechts im Bild und die Schrift links; hochkant steht sie unter ihm
    const l = Math.max(1.05, L.frei - 0.05);   // ganz eng: lieber durch eine Stange als ins Gesicht; der Ausschnitt bleibt gleich
    this.schuss = { s: L.s, wen: wen.clone(), r: L.r, l, fov: Math.min(52, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.max(1, (abstand - 0.05) / l)) * 180 / Math.PI), versatz: versatz ?? (this.k.aspect > 1.45 ? (L.s > 0 ? -0.28 : -0.2) : 0.1 * L.s), t: 0, licht: new T.Vector3(_d.x * Math.cos(-0.75 * L.s) + _d.z * Math.sin(-0.75 * L.s), 0.34, _d.z * Math.cos(-0.75 * L.s) - _d.x * Math.sin(-0.75 * L.s)).normalize() };
    this.an = true;
  }
  // Über die Schulter auf ein Ding (Pforte, Spuren): der Held steht links im Bild, das Ding rechts oben
  ding(kopf, punkt, { fov = 42 } = {}) {
    _d.copy(kopf).sub(punkt); const tief = _d.y > 0.8; _d.y = 0; if (_d.lengthSq() < 1e-4) _d.set(0, 0, 1); _d.normalize();
    // Am Boden (Spuren): über die Schulter stünde nur sein Mantel im Bild. Von der Seite, flach über den Boden, er selbst rechts
    if (tief) {
      const boden = Math.min(punkt.y, kopf.y - 1.55), auge = punkt.clone().setY(boden + 0.7), wahl = [-1.05, -1.4, -0.7, 1.05, 1.4].map(w => { const r = new T.Vector3(_d.x * Math.cos(w) + _d.z * Math.sin(w), 0.62, _d.z * Math.cos(w) - _d.x * Math.sin(w)).normalize(); return { r, frei: Math.min(3.5, this.kam.frei(auge, r, 3.5, true)) }; });
      const L = wahl.find(l => l.frei > 3.1) || wahl.sort((a, b) => b.frei - a.frei)[0];
      return this.fest(auge.clone().addScaledVector(L.r, Math.max(1.1, L.frei - 0.05)), punkt.clone().addScaledVector(_d, this.k.aspect < 0.85 ? 1.2 : 0.55).setY(boden + 0.78), 50);
    }
    const lage = s => { const r = new T.Vector3(_d.x * 1.15 + _d.z * 0.8 * s, 0.12, _d.z * 1.15 - _d.x * 0.8 * s), l = r.length(); r.normalize(); return { s, r, l, frei: Math.min(l, this.kam.frei(kopf, r, l, true)) }; };
    const a = lage(1), L = a.frei > a.l * 0.85 ? a : [a, lage(-1)].sort((x, y) => y.frei - x.frei)[0];
    this.schuss = { s: L.s, wen: kopf.clone(), r: L.r, l: Math.max(0.6, L.frei - 0.05), fov, versatz: 0, t: 0, punkt: punkt.clone() }; this.an = true;
  }
  // Fester Blick für Leute, deren Kopf keine Höhe hergibt (sitzend, unter einer Kapuze): Platz, Blickpunkt, Sichtfeld
  fest(p, ziel, fov = FOV) { this.schuss = { s: this.schuss?.s ?? 1, fest: p.clone(), wen: ziel.clone(), fov, t: 0 }; this.an = true; }
  // wen folgt dem Kopf nur träge, damit das Bild bei Gesten ruhig bleibt
  folgen(wen, dt) { if (this.schuss && !this.schuss.fest && wen) this.schuss.wen.lerp(wen, Math.min(1, dt * 1.6)); }
  loesen() { this.an = false; }
  bild(dt) {
    this.w = Math.max(0, Math.min(1, this.w + (this.an ? dt / 0.7 : -dt / 0.55)));
    const S = this.schuss; if (!S || this.w <= 0) { if (!this.an) this.schuss = null; gesichtBild(this.k, null, null, 0); return; }
    S.t += dt;
    const nah = 1 - 0.05 * Math.min(1, S.t / 9);   // ganz langsam heran
    if (S.fest) this.p.copy(S.wen).lerp(S.fest, nah); else { this.p.copy(S.wen).addScaledVector(S.r, S.l * nah); this.p.y -= 0.05; }
    // Gesicht ins obere Drittel und etwas aus der Mitte; hochkant (Handy) mittiger und mit weiterem Blick, sonst bleibt ein halbes Gesicht
    const hoch = this.k.aspect < 0.85;
    if (S.fest) _z.copy(S.wen); else { _r.crossVectors(OBEN, S.r).normalize(); _z.copy(S.wen).addScaledVector(_r, S.versatz * (hoch ? 0.35 : 1)); _z.y -= 0.19; }
    if (S.punkt) { _z.copy(S.punkt); _z.y -= 0.12 * S.punkt.distanceTo(this.p); }
    this.q.setFromRotationMatrix(_m.lookAt(this.p, _z, OBEN));
    const u = weich(this.w), k = this.k;
    k.position.lerp(this.p, u); k.quaternion.slerp(this.q, u);
    const f = k.fov + (S.fov * (hoch ? 1.5 : 1) - k.fov) * u; if (Math.abs(f - k.fov) > 0.01) { k.fov = f; k.updateProjectionMatrix(); }
    k.updateMatrixWorld(); gesichtBild(k, S.wen, S.licht, S.licht ? u : 0);
  }
}
