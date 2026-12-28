// Eigenarten: was die Beute großer Gegner im Kampf tut, über Prozente hinaus (Namen, Zahlen und Texte in feldzug/sachen.js). Jede Eigenart ist
// ein Wert der angelegten Sachen (gaben.wert), ohne ihn geschieht nichts. klassen.js ruft die Haken an seinen Treffer-Stellen auf.
// Regeln: Gegen Mitspieler zählt keine. Was eine Eigenart selbst anrichtet, löst keine weitere aus (innen). Zeiten laufen in Weltzeit.
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.133';

const GOLD = '#ffd9a0', NACH = new Set(['dot', 'brand', 'gift', 'blut']);   // läuft nach: kein eigener Schlag
const LAEUTEN = { je: 8, r: 3.4 }, SERIE = { voll: 10, bis: 3 }, NACHZUG = 2.5, STAUB = 1, WACHS = { dauer: 5, pause: 12 }, STAND = 0.45, RABE = 8, SPRUNG = 6, NOT = 40;
const gross = t => t.gruppe != null && 'besiegt' in t.gruppe;   // Stelle eines großen Gegners (grosse.js), kein einzelner

export class Eigenarten {
  constructor(fk) {
    Object.assign(this, { fk, w: fk.w, aus: false, innen: false, schlaege: 0, schlagT: -9, serie: 0, serieBis: 0, nachBis: 0, staubBis: 0, steht: 0, schildWar: 0, wachsAb: 0, rabeAb: 0, sprungAb: 0, heilAb: 0, ultiVoll: false, ultiAb: 0, mondBis: 0, mondAb: 0, gerettet: false });
    this.gefesselt = new WeakMap(); this.gezaehlt = new WeakMap();
  }
  wert(n) { return this.aus ? 0 : this.fk.gaben.wert(n); }
  // etwas tun, das selbst trifft, ohne dass daraus neue Eigenarten werden
  still(f) { const war = this.innen; this.innen = true; try { f(); } finally { this.innen = war; } }

  // Faktor auf den Schaden an ziel
  mehr(ziel, art) {
    if (this.innen || ziel.mitspieler) return 1;
    const jetzt = this.w.weltZeit, Z = this.w.zustand; let f = 1;
    if (this.serieBis > jetzt) f += this.wert('serie') * this.serie / SERIE.voll;
    if (this.steht > STAND) f += this.wert('stand');
    if (Z && Z.leben <= NOT) f += this.wert('letzter');
    if (this.nachBis > jetzt && !NACH.has(art)) { f += this.wert('nachzug'); this.nachBis = Math.min(this.nachBis, jetzt + 0.12); }   // alle, die derselbe Hieb trifft
    return f;
  }

  // nach einem eigenen Treffer (n: Schaden)
  treffer(ziel, n, art, besiegt) {
    if (this.innen || ziel.mitspieler) return;
    const w = this.w, fk = this.fk, jetzt = w.weltZeit;
    if (besiegt && !(this.gezaehlt.get(ziel) > jetzt)) {   // jeder Gegner zählt einmal, auch wenn er wieder aufsteht
      this.gezaehlt.set(ziel, jetzt + 4);
      if (this.wert('siegschild')) fk.schildGeben(Math.round(this.wert('siegschild')));
      if (this.wert('siegulti') && !w.ultiNun && !fk.ultiNun) w.ulti = Math.min(1, w.ulti + this.wert('siegulti'));
    }
    if (NACH.has(art)) return;
    if (this.wert('serie')) { this.serie = this.serieBis > jetzt ? Math.min(SERIE.voll, this.serie + 1) : 1; this.serieBis = jetzt + SERIE.bis; }
    if (this.wert('letzter') && w.zustand.leben <= NOT && jetzt > this.heilAb) { this.heilAb = jetzt + 0.2; fk.heilen(2); }
    if (this.wert('laeuten') && jetzt - this.schlagT > 0.1) { this.schlagT = jetzt; if (++this.schlaege >= LAEUTEN.je) { this.schlaege = 0; this.laeuten(ziel); } }
    if (this.wert('mondblut') && jetzt < this.mondBis && jetzt > this.mondAb) { this.mondAb = jetzt + 0.2; fk.heilen(Math.round(this.wert('mondblut'))); }
    if (ziel.tot) return;
    if (this.wert('gnade')) this.gnade(ziel);
    if (this.wert('fessel') && ziel.w && !ziel.w.boss && !this.gefesselt.has(ziel)) {
      this.gefesselt.set(ziel, 1); w.puppen.betaeuben?.(ziel, this.wert('fessel'), 0.4); w.effekte.ring(ziel.p.clone().setY(ziel.p.y + 0.05), '#c9d3da', 0.9, 0.35);
    }
    if (this.wert('uebersprung') && jetzt > this.sprungAb) this.springen(ziel, n);
    if (this.wert('rabe') && jetzt > this.rabeAb) this.rabe(ziel);
  }
  // Ein großer Gegner hat viele Stellen (Glieder, Ringe, Siegel), hängt aber an einem Leben: eine Eigenart trifft ihn nur einmal,
  // an der Stelle, die der Held getroffen hat, sonst an der nächsten. Liefert die übrigen Stellen
  doppelte(p, r, ziel) {
    const schon = new Set(), rest = [];
    for (const t of [ziel, ...this.fk.ziele(p, r).filter(t => t !== ziel).sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p))]) {
      if (!gross(t) || t.tot) continue; if (schon.has(t.gruppe)) rest.push(t); else schon.add(t.gruppe);
    }
    return rest;
  }
  // Glockenbronze: der achte Schlag läutet, die Welle trifft alle ringsum
  laeuten(ziel) {
    const w = this.w, p = ziel.p.clone();
    w.effekte.ring(p.clone().setY(p.y + 0.06), GOLD, LAEUTEN.r, 0.55); w.effekte.ring(p.clone().setY(p.y + 0.9), GOLD, LAEUTEN.r * 0.6, 0.4);
    toene.spiele('glocke', { p, pegel: 0.4, tempo: 1.35, abstand: 0.4 });
    this.still(() => this.fk.we.knall(p, LAEUTEN.r, Math.round(this.wert('laeuten')), { ausser: this.doppelte(p, LAEUTEN.r, ziel), wucht: 1, reaktion: 'schwer', brand: 0.6, bild: false }));
  }
  // Aus der zwölften Nacht: Wer fast schon liegt, fällt. Große Gegner nicht
  gnade(ziel) {
    const w = this.w, voll = ziel.w?.leben; if (!voll || ziel.w.boss || gross(ziel) || !(ziel.leben > 0) || ziel.leben > voll * Math.min(0.25, this.wert('gnade'))) return;
    w.spaeter(0.07, () => { if (ziel.tot) return; const p = ziel.rumpf.clone(); w.effekte.ring(ziel.p.clone().setY(ziel.p.y + 0.05), '#c0202c', 1.3, 0.35);
      this.still(() => w.treffer(ziel, Math.ceil(ziel.leben * 5), { punkt: p, richtung: p.clone().sub(w.steuerung.fuss).setY(0).normalize(), wucht: 0.8, art: 'zauber', reaktion: 'schwer', stapel: 0, nass: false, erde: false, kippen: false })); });
  }
  // Glied des Kettenzugs: der Treffer springt auf den nächsten Gegner über
  springen(ziel, n) {
    const w = this.w, zu = this.fk.ziele(ziel.p, SPRUNG, 2.2).filter(t => t !== ziel && !t.tot && !t.mitspieler && t.rumpf && !(gross(t) && t.gruppe === ziel.gruppe)).sort((a, b) => a.p.distanceToSquared(ziel.p) - b.p.distanceToSquared(ziel.p))[0]; if (!zu) return;
    this.sprungAb = w.weltZeit + 0.12; const a = ziel.rumpf.clone(), b = zu.rumpf.clone(), schaden = Math.max(1, Math.round(n * this.wert('uebersprung')));
    w.effekte.strahl(a, b, this.fk.farbe, 0.05, 0.16, false);
    this.still(() => w.treffer(zu, schaden, { punkt: b, richtung: b.clone().sub(a).setY(0).normalize(), wucht: 0.3, art: 'zauber', reaktion: 'leicht', stapel: 0, nass: false, erde: false, kippen: false }));
  }
  // Pfeife der Rabenwächterin: ein Rabe stößt aus der Höhe auf das Ziel herab
  rabe(ziel) {
    const w = this.w, flug = 0.42, c = this.fk.vorne(), von = ziel.rumpf.clone().add(new T.Vector3(-c.z * 3 - c.x * 2, 4.5, c.x * 3 - c.z * 2)); this.rabeAb = w.weltZeit + RABE;
    try { this.fk.zb._rabenSprung?.(von, ziel.rumpf.clone(), 2.2, flug); } catch { /* ohne Bild trifft er trotzdem */ }
    w.spaeter(flug, () => { if (!ziel.tot) this.still(() => w.treffer(ziel, Math.round(this.wert('rabe')), { punkt: ziel.rumpf.clone(), richtung: ziel.rumpf.clone().sub(von).setY(0).normalize(), wucht: 0.8, art: 'zauber', reaktion: 'schwer', stapel: 0, nass: false, erde: false })); });
  }

  // Schaden n am Helden, bevor er wirkt (von: der Gegner oder null)
  faengt(n) { return this.wert('staub') && (this.w.steuerung.slide || this.staubBis > this.w.weltZeit) ? n * (1 - Math.min(0.9, this.wert('staub'))) : n; }
  getroffen(n, von) {
    const d = Math.round(this.wert('dornen')); if (!d || !von || n <= 0 || von.tot || von.mitspieler || !von.rumpf || !this.w.puppen.liste.includes(von)) return;
    this.w.spaeter(0.06, () => { if (von.tot) return; const p = von.rumpf.clone(), r = p.clone().sub(this.w.steuerung.fuss).setY(0).normalize(); this.w.effekte.splitter?.(p.clone(), { n: 7, farbe: '#bfe6de', tempo: 4, dauer: 0.5, groesse: 0.05 });
      this.still(() => this.w.treffer(von, d, { punkt: p, richtung: r, wucht: 0.3, art: 'zauber', reaktion: 'leicht', stapel: 0, nass: false, erde: false, kippen: false })); });
  }
  // Zirkelharnisch: ein tödlicher Treffer je Insel (zustand.js). Gibt zurück, mit wie viel Leben er stehen bleibt
  rettung() {
    const n = Math.round(this.wert('zweiter')); if (!n || this.gerettet) return 0; this.gerettet = true; const w = this.w, p = this.fk.fuss();
    w.zustand.schutz = Math.max(w.zustand.schutz, 1.2); w.effekte.ring(p.clone().setY(p.y + 0.05), '#e0202c', 4.5, 0.7);
    w.spaeter(0.02, () => this.still(() => this.fk.we.knall(p, 4.5, 12, { wucht: 1.6, reaktion: 'schwer', brand: 0, bild: false }))); toene.spiele('block', { pegel: 1.2, tempo: 0.7 }); this.beiRettung?.();
    return n;
  }
  // Gebrochenes Siegel: der Heiltrank füllt auch Schild (beutel.js)
  trank() { this.fk.schildGeben(Math.round(this.wert('trankschild'))); }

  bild(dt) {
    const w = this.w, S = w.steuerung, Z = w.zustand, jetzt = w.weltZeit, fk = this.fk; if (!Z) return;
    Z.ruestung ||= () => this.rettung();
    this.steht = !w.gefroren && S.amBoden && !S.slide && Math.hypot(S.v.x, S.v.z) < 1.2 ? this.steht + dt : 0;
    if (S.slide) { if (this.wert('nachzug')) this.nachBis = jetzt + NACHZUG; if (this.wert('staub')) { if (this.staubBis < jetzt) w.effekte.rauch?.(fk.fuss().setY(S.fuss.y + 0.5), { n: 7, farbe: '#8d7a5c', groesse: 0.9, dauer: 0.9, tempo: 0.8 }); this.staubBis = jetzt + STAUB; } }
    // Wachsgetränkter Rock: der Schild bricht, das Wachs wird hart
    if (this.schildWar > 0 && Z.schild <= 0 && !Z.tot && jetzt > this.wachsAb && this.wert('haerten')) { this.wachsAb = jetzt + WACHS.pause; fk.buff.schutzwort = WACHS.dauer; fk.huelle = Math.max(fk.huelle, Math.round(this.wert('haerten'))); fk.zb.huelle(fk.heldF(), WACHS.dauer); }
    this.schildWar = Z.schild;
    // Rock aus Nacht: wo keiner kämpft, schließen sich die Wunden
    if (this.wert('ruhe') && !Z.tot && Z.leben < Z.max && !w.imKampf?.()) fk.heilen(this.wert('ruhe') * dt, false);
    // Schwefelwachs: nach der Ulti ist alles wieder bereit
    if (this.ultiVoll && w.ulti < 0.5) this.ultiAb = jetzt + 0.3; this.ultiVoll = w.ulti >= 1;
    if (this.ultiAb && jetzt >= this.ultiAb && !w.ultiNun && !fk.ultiNun) { this.ultiAb = 0; this.mondBis = jetzt + 8; if (this.wert('nachhall')) for (const c of [w.cd, fk.cd]) for (const k of ['q', 'e', 'r']) if (k in c) c[k] = 0; }
  }
}
