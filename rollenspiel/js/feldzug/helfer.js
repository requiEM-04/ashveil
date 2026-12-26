// Mitkämpfer auf der Brücke (Insel 8): Rottmeister, Wachtmeister und je ein Mann. Sie rücken von Welle zu Welle vor, laufen auf den nächsten Gegner
// zu und schlagen mit dem Schwert. Die Gegner zielen weiter nur auf Helden, die Mitkämpfer stehen ihnen aber im Weg. Schaden rechnet nur, wer die
// Gegner führt (allein oder der Ersteller des Raums); bei den anderen sieht man die Schläge.
import * as T from 'drei';
import { Kapsel, GRUPPE_FIGUR } from '../physik.js?v=n0.131';

const HIEB = [['Feind_Hieb', 0.5], ['Feind_Schnitt', 0.5]], SCHADEN = 9, PAUSE = [1.5, 2.6];   // Kontakt in s des Clips, Schaden je Treffer, Pause zwischen Hieben
const LAUF = 3.1, NAH = 1.55, SICHT = 15;
const SPERRE = { nord: 39, sued: 43.1, links: 32.7, rechts: 40.2 };   // Schanzkörbe und Spieße quer über die Brücke: vorbei geht es nur an den Seiten
const kurz = w => Math.atan2(Math.sin(w), Math.cos(w));

// Gruppe besiegt; beim Gast führt sie niemand nach, da zählt jeder Einzelne
export const gefallen = G => !!G && (G.zustand === 'besiegt' || G.glieder.every(g => g.tot || g.leben <= 0));

export class Helfer {
  constructor(k, f, nr, vergeben) {
    Object.assign(this, { k, f, nr, vergeben }); const p = f.k.huelle.position;
    this.heim = p.clone(); this.p = p.clone(); this.v = new T.Vector3(); this.blick = f.blick0; this.hieb = null; this.pause = 0.6 + nr * 0.35; this.vy = 0; this.modus = 'stehen'; this.post = null; this.gang = '';
  }
  // Erst jetzt wird aus der stehenden Figur eine, die läuft: die feste Säule weicht einer Kapsel
  aufstellen() {
    if (this.kapsel) return;
    this.f.saeule?.setEnabled(false); this.kapsel = new Kapsel(this.k.welt, this.p, { radius: 0.3, hoehe: 1.8, gruppen: GRUPPE_FIGUR });
    this.f.lage = { tempo: 0, amBoden: true, steigt: false };
  }
  gangArt(a) { if (this.gang === a) return; this.gang = a; const K = this.f.k; K.gangSetzen(a === 'kampf' ? { stand: K.hat('Schwert_Garde') ? 'Schwert_Garde' : 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' } : { stand: K.hat('Lager_Wache') ? 'Lager_Wache' : 'Idle', gehen: 'Walk', laufen: 'Run' }); }
  ziel() {
    let best = null, wert = SICHT;
    const gast = this.k.netz?.fuehrt === false;   // beim Gast weiß die Gruppe nicht, dass sie kämpft, nur jeder Gegner für sich
    for (const g of this.k.gegner?.liste || []) {
      if (!g.aktiv || g.tot || g.liegt || g.leben <= 0 || (gast ? g.zustand === 'lauern' || g.zustand === 'aus' : g.gr?.zustand !== 'kampf') || g.p.z < 10.5) continue;   // jenseits der Lücke bleibt der Held allein
      const d = Math.hypot(g.p.x - this.p.x, g.p.z - this.p.z) + (g === this.letztes ? -1.5 : 0) + (this.vergeben.get(g) || 0) * 1.2;
      if (d < wert) { wert = d; best = g; }
    }
    // Der Brückenbrecher: heran nur, solange er feststeckt, kniet oder benommen ist und nah genug liegt
    const B = this.k.boss; if (!best && B?.tief && Math.hypot(B.p.x - this.p.x, B.p.z - this.p.z) < 11) best = B.fuerHelfer(this.nr);
    return this.letztes = best;
  }
  schritt(dt, fuehrt) {
    if (!this.kapsel) return;
    const kampf = this.modus === 'kampf', g = kampf ? this.ziel() : null; if (g) this.vergeben.set(g, (this.vergeben.get(g) || 0) + 1);
    this.pause -= dt; let zx = 0, zz = 0, weit = 0, schau = null;
    if (this.hieb) {
      const H = this.hieb; H.t += dt; schau = H.g;
      if (!H.traf && H.t >= H.kontakt) { H.traf = true; if (fuehrt && !H.g.tot && Math.hypot(H.g.p.x - this.p.x, H.g.p.z - this.p.z) < NAH + 0.7) this.treffen(H.g); }
      if (H.t >= H.ende) { this.hieb = null; this.pause = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]); }
    } else {
      const wohin = g ? g.p : this.post || this.heim, dx = wohin.x - this.p.x, dz = wohin.z - this.p.z, d = Math.hypot(dx, dz);
      weit = Math.max(0, d - (g ? NAH : 0.15));
      if (g) schau = g;
      if (weit > (g ? 0.1 : 0.25)) {
        zx = dx / d; zz = dz / d;
        // an den Schanzkörben vorbei statt dagegen
        const S = SPERRE;
        if (this.p.z > S.nord !== wohin.z > S.nord) {
          const x = this.p.x < 36.4 ? S.links : S.rechts, ex = x - this.p.x, hin = Math.sign(dz);
          if (Math.abs(ex) > 0.4) { const ez = (hin < 0 ? Math.max(this.p.z, S.sued) : Math.min(this.p.z, S.nord - 0.3)) - this.p.z, l = Math.hypot(ex, ez); zx = ex / l; zz = ez / l; } else { zx = ex; zz = hin; }
        }
      } else if (g && this.pause <= 0 && Math.abs(kurz(Math.atan2(dx, dz) - this.blick)) < 0.5) this.schlagen(g);
    }
    const tempo = weit > 0.1 && (zx || zz) ? Math.min(LAUF, 1.2 + weit * 1.6) * (kampf || this.modus === 'gehen' ? 1 : 0.6) : 0, f = Math.min(1, dt * 7);
    this.v.x += (zx * tempo - this.v.x) * f; this.v.z += (zz * tempo - this.v.z) * f;
    this.vy = this.kapsel.amBoden ? -1 : this.vy - 22 * dt;
    const m = this.kapsel.bewegen({ x: this.v.x * dt, y: this.vy * dt, z: this.v.z * dt }, null, null, dt); this.kapsel.fuss(this.p);
    const v = Math.hypot(this.v.x, this.v.z), ist = m ? Math.hypot(m.x, m.z) / Math.max(dt, 1e-4) : v; this.f.lage.tempo += (Math.min(v, ist + 0.2) - this.f.lage.tempo) * Math.min(1, dt * 10);
    const F = this.k.steuerung.fuss, held = !kampf && v < 0.3 && Math.hypot(F.x - this.p.x, F.z - this.p.z) < 5 ? F : null;
    const w = schau ? Math.atan2(schau.p.x - this.p.x, schau.p.z - this.p.z) : v > 0.4 ? Math.atan2(this.v.x, this.v.z) : held ? Math.atan2(held.x - this.p.x, held.z - this.p.z) : kampf || this.post ? Math.PI : this.f.blick0;
    this.blick += Math.max(-6 * dt, Math.min(6 * dt, kurz(w - this.blick) * Math.min(1, dt * 8)));
    if (this.modus === 'gehen' && Math.hypot(this.p.x - this.post.x, this.p.z - this.post.z) < 1) { this.modus = 'fort'; this.f.k.huelle.visible = false; this.kapsel.collider.setEnabled(false); this.kapsel.setzen(new T.Vector3(0, -50, 0)); }
  }
  schlagen(g) {
    const l = HIEB.filter(([n]) => this.f.k.hat(n)), [clip, kontakt] = l[(this.nr + (this.schlaege = (this.schlaege || 0) + 1)) % l.length] || [], tempo = 1.05; if (!clip) return;
    this.f.k.spiele(clip, { voll: true, tempo, ein: 0.1, aus: 0.25 });
    this.hieb = { g, t: 0, kontakt: kontakt / tempo, ende: Math.min(1.3, this.f.k.dauer(clip) / tempo), traf: false };
  }
  treffen(g) {
    const r = new T.Vector3(g.p.x - this.p.x, 0, g.p.z - this.p.z).normalize();
    (g.boss || this.k.gegner).schaden(g, SCHADEN, { richtung: r, wucht: 0.4, leuchten: 0.5 });
  }
  // Nach dem Takt der Karte: Lage zwischen den festen Schritten weich nachziehen
  bild(dt) { if (!this.kapsel || this.modus === 'fort') return; const h = this.f.k.huelle, u = 1 - Math.exp(-dt * 28); h.position.lerp(this.p, h.position.distanceToSquared(this.p) > 4 ? 1 : u); h.rotation.y = this.f.blick = this.blick; }
}

// Die Mannschaft der Brücke: wer bleibt, folgt den Wellen; wer weichen muss, geht über die Rampe nach Süden ab
const POSTEN = [[[34.0, 38.6], [38.9, 38.6], [32.9, 38.0], [40.0, 38.0]], [[34.6, 24], [38.4, 24], [33.0, 26], [40.0, 26]], [[35.2, 13], [38.0, 13], [33.6, 15], [39.4, 15]]];
export class Mannschaft {
  // vergeben: wie viele schon auf einen Gegner gehen
  constructor(k, leute) { this.k = k; this.vergeben = new Map(); this.alle = leute.map((f, i) => new Helfer(k, f, i, this.vergeben)); this.stufe = -1; }
  // seite(f) → wahr: bleibt und kämpft, falsch: zieht ab
  befehl(bleibt) {
    this.alle.forEach(h => { h.aufstellen(); if (bleibt(h.f)) { h.modus = 'kampf'; h.gangArt('kampf'); } else { h.modus = 'gehen'; h.post = new T.Vector3(41 - h.nr * 0.8, -0.7, 57); } });
    this.stufe = -1;
  }
  heim() { for (const h of this.alle) if (h.modus === 'kampf') { h.modus = 'stehen'; h.gangArt('ruhe'); } }
  schritt(dt) {
    const G = this.k.gegner?.gruppen || []; if (!this.alle.some(h => h.kapsel)) return;
    const st = this.k.boss?.kampf && !this.k.boss.besiegt ? 0 : gefallen(G[1]) ? 2 : gefallen(G[0]) ? 1 : 0;   // vor dem großen Gegner zurück hinter die Schanzkörbe
    if (st !== this.stufe) { this.stufe = st; for (const h of this.alle) if (h.modus === 'kampf') { const [x, z] = POSTEN[st][h.nr % 4]; h.post = new T.Vector3(x, 3.22, z); } }
    this.vergeben.clear(); const fuehrt = this.k.netz?.fuehrt !== false;
    for (const h of this.alle) if (h.modus !== 'fort') h.schritt(dt, fuehrt);
  }
  bild(dt) { for (const h of this.alle) h.bild(dt); }
}
