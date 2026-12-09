// Zu zweit spielen (Test): Raum mit Einladelink, Freunde mit Profil, Kampf gegeneinander.
// Ohne Server: Treffpunkt und Verbindungsaufbau über Supabase Realtime, danach direkt Browser zu Browser (WebRTC).
// Jeder rechnet seinen eigenen Helden. Treffe ich den anderen, schicke ich den Schaden; er zieht ihn selbst ab (wie bei Gegnern).
//
// Einbau in start.js (siehe LIESMICH.md):
//   const mitspieler = new Mitspieler({ szene, welt, kamera, vorlage: held, effekte });   // nach gegner.laden, vor waffen
//   const ziele = new Ziele(puppen, gegner, mitspieler);
//   mitspieler.waffenVon(held);                                                             // nach waffen.laden_
//   const netz = new Netz({ grafik, held, steuerung, waffen, zustand, effekte, gezeichnet, mitspieler });
//   netz.beiTreffer = gegner.beiTreffer;                                                    // gleiche Wirkung wie ein Gegner-Hieb
//   im Lauf nach gegner.nachher:  mitspieler.nachher(dtTreffer, innerWidth, innerHeight); netz.bild(dt);
import * as T from 'drei';
import { Konto } from './konto.js?v=n0.40';
import { Raum, raumCode, codeOk, codeAus } from './raum.js?v=n0.40';
import { Lobby } from './lobby.js?v=n0.40';
import { Abtaster, Abspieler } from './spiegel.js?v=n0.40';
import { Tafel } from './tafel.js?v=n0.40';
import { profilbildMachen } from './profilbild.js?v=n0.40';
const NETZ_Q = new URLSearchParams(location.search), NETZ_LAG = Math.max(0, +NETZ_Q.get('netzlag') || 0), NETZ_VERLUST = Math.min(1, Math.max(0, +NETZ_Q.get('netzverlust') || 0));

const P = new URLSearchParams(location.search);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const TAKT = 1 / 20;

export class Netz {
  constructor({ grafik, held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild = null, mitspieler, tageszeit = null }) {
    Object.assign(this, { grafik, held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild, mitspieler, tageszeit });
    this.zeitUhr = 0;
    this.netzUhr = 0; this.verzug = []; this.verzugEnde = 0;   // Prüfhilfe ?netzlag: Nachrichten in der Warteschlange
    this.beiTreffer = null;
    this.takt = 0; this.profilUhr = 0;
    this.zugOffen = V();     // Sog vom Schlund des anderen (Meter seit dem letzten Bild)
    const konto = this.konto = new Konto();
    konto.klasse = waffen.klasse;
    this.abtaster = new Abtaster({ held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild });
    this.abspieler = new Abspieler({ effekte, gezeichnet, original: this.abtaster.original });
    mitspieler.senden = (m, sicher) => this.raum.senden(m, sicher);
    // Ulti: beim Mitspieler steht die Welt ebenfalls still und wird grau, bis die Entladung kommt
    waffen.zeit.ich = String(konto.id ?? 'ich');   // Kennung in den Einfrier-Instanzen (Zeit-Vertrag)
    waffen.beiUlti = u => { const w = this.raum.weg; if (w === 'direkt' || w === 'umweg') this.raum.senden({ a: 'ulti', f: u.frost, l: u.los, id: u.id, von: u.von }, true); };
    this.raum = new Raum(konto, {
      beiMitspieler: (p, neu) => this.mitspielerWechsel(p, neu),
      // Prüfhilfe (Review 6): ?netzlag=ms (Laufzeit hin und zurück) verzögert ankommende Nachrichten um die halbe Laufzeit
      // (Lage-Nachrichten mit ±20 % Schwankung, alle anderen in Reihenfolge), ?netzverlust=0..1 lässt Lage-Nachrichten fallen.
      // Gezählt in Spielzeit (bild), bei flüssigem Bild gleich echter Zeit; so gilt sie auch in Prüfläufen mit fester Schrittweite.
      beiDaten: m => {
        if (!NETZ_LAG && !NETZ_VERLUST) return this.daten(m);
        if (m.a === 's' && NETZ_VERLUST && Math.random() < NETZ_VERLUST) return;
        const t = this.netzUhr + NETZ_LAG / 2000 * (m.a === 's' ? 0.8 + Math.random() * 0.4 : 1);
        this.verzug.push({ t: m.a === 's' ? t : Math.max(t, this.verzugEnde), m });
        if (m.a !== 's') this.verzugEnde = t;
      },
      beiStatus: s => { if (s === 'verbunden') { this.abtaster.allesNeu(); this.zeitSenden(); } this.gastPruefen(); this.tafel?.neu(); },
    });
    this.lobby = new Lobby(konto, {
      beiEinladung: e => this.tafel.einladung(e),
      beiAnfrage: p => this.tafel.anfrage(p),
      beiAenderung: () => this.tafel.neu(),
      beiMeldung: t => this.tafel.meldung(t),
    });
    this.tafel = new Tafel(this);
    this.start();
  }

  async start() {
    try { await this.lobby.start(); } catch (e) { console.warn('Netz: Treffpunkt', e); }
    this.tafel.neu();
    const code = codeAus(P.get('raum'));
    // Aus dem Warteraum des Hauptmenüs (?gruppe=…): gleich spielen, ohne die Raum-Tafel zu öffnen
    if (codeOk(code)) { await this.betreten(code); if (!P.has('gruppe')) this.tafel.oeffnen(); }
  }

  // ---------- Raum ----------
  // Neuer Code, der gerade nicht belegt ist (soweit der Treffpunkt die Räume der anderen kennt)
  async erstellen() { await this.betreten(raumCode(new Set([...this.lobby.online.values()].map(p => p.raum).filter(Boolean)))); }
  async betreten(code) {
    await this.raum.betreten(code);
    this.lobby.profilNeu(code);
    this.tafel.neu();
  }
  async verlassen() {
    await this.raum.verlassen();
    this.lobby.profilNeu(null);
    this.tafel.neu();
  }
  einladen(id) {
    if (!this.raum.code) return;
    this.lobby.einladen(id, this.raum.code);
    this.tafel.meldung('Einladung gesendet.');
  }

  // ---------- Tageszeit: der Ersteller des Raums bestimmt sie für beide ----------
  get verbunden() { const w = this.raum.weg; return w === 'direkt' || w === 'umweg'; }
  // Gast: verbunden und nicht Ersteller. Dann gelten nur die Zeit-Nachrichten des Erstellers.
  get gast() { return this.verbunden && !this.raum.binErsteller; }
  gastPruefen() { if (this.tageszeit) this.tageszeit.fremd = this.gast; this.beiZeit?.(); }
  zeitSenden(sicher = true) {
    const z = this.tageszeit;
    if (!z || !this.verbunden || !this.raum.binErsteller) return;
    this.raum.senden({ a: 'zeit', u: +z.uhr.toFixed(4), z: z.ziel, l: z.lauf }, sicher);
  }

  mitspielerWechsel(p, neu) {
    if (p && neu) { this.mitspieler.kommt(p); this.abtaster.aktiv = true; this.abtaster.allesNeu(); }
    else if (p) { this.mitspieler.name = p.name; this.mitspieler.leiste.querySelector('span').textContent = p.name; }
    else { this.mitspieler.geht(); this.abtaster.aktiv = false; this.abtaster.effekteAbholen(); }
    this.gastPruefen();
    this.tafel.neu();
  }

  // ---------- Profilbild ----------
  async profilbild() {
    if (this._bildLaeuft) return;
    this._bildLaeuft = true;
    try {
      const url = await profilbildMachen(this.grafik, this.held);
      if (url) { this.konto.bildSetzen(url); this.konto.bildKlasse = this.waffen.klasse; this.lobby.profilNeu(); this.raum.profilNeu(); this.tafel.neu(); }
    } finally { this._bildLaeuft = false; }
  }

  // ---------- Ankommende Nachrichten ----------
  daten(m) {
    if (m.a === 's') { this.mitspieler.stand(m); this.abspieler.lage(m.f, m.fe); }
    else if (m.a === 'c') for (const e of m.l) this.mitspieler.clip(e);
    else if (m.a === 'fx') this.abspieler.abspielen(m.l);
    else if (m.a === 'treffer') this.getroffen(m);
    else if (m.a === 'ulti') this.waffen.fremdeUlti(m.f, m.l, m.id, m.von);
    else if (m.a === 'zeit') { if (!this.raum.binErsteller) this.tageszeit?.uebernehmen(m); }
    else if (m.a === 'zug') { if (!this.zustand.tot) this.zugOffen.add(V(m.v[0], 0, m.v[2])); }
    else if (m.a === 'besiegt') this.tafel.meldung('Du hast ' + (this.raum.anderer?.name || 'deinen Mitspieler') + ' besiegt.');
  }

  getroffen(m) {
    if (this.zustand.tot) return;
    const schwer = m.w >= 0.85 || m.n >= 30;
    this.beiTreffer?.({ schaden: m.n, richtung: V(...m.r), wucht: m.w, schwer });
    if (this.zustand.tot) { this.raum.senden({ a: 'besiegt' }, true); this.tafel.meldung((this.raum.anderer?.name || 'Dein Mitspieler') + ' hat dich besiegt.'); }
  }

  // ---------- Je Bild ----------
  bild(dt) {
    // Prüfhilfe ?netzlag: fällige Nachrichten in Ankunftsreihenfolge abgeben
    this.netzUhr += dt;
    if (this.verzug.length && this.verzug.some(x => x.t <= this.netzUhr)) {
      const jetzt = this.verzug.filter(x => x.t <= this.netzUhr).sort((a, b) => a.t - b.t);
      this.verzug = this.verzug.filter(x => x.t > this.netzUhr);
      for (const x of jetzt) this.daten(x.m);
    }
    // Klasse gewechselt: Profil (und Bild) erneuern
    this.profilUhr += dt;
    if (this.profilUhr > 1) {
      this.profilUhr = 0;
      if (this.konto.klasse !== this.waffen.klasse) {
        this.konto.klasse = this.waffen.klasse;
        this.lobby.profilNeu(); this.raum.profilNeu();
        if (this.konto.bild) this.profilbild();
      }
    }
    // Sog: wie bei Gegnern zieht der Schlund mit, hier als Geschwindigkeit auf den eigenen Helden
    if (this.zugOffen.lengthSq() > 0) {
      const soll = this.zugOffen.divideScalar(Math.max(dt, 1 / 120));
      const v = this.steuerung.v;
      v.x += (soll.x - v.x) * 0.6; v.z += (soll.z - v.z) * 0.6;
      this.zugOffen.set(0, 0, 0);
    }
    if (!this.verbunden) return;
    // Tageszeit alle 4 s abgleichen (die Uhr läuft auf beiden Seiten, kleine Abweichungen holt das ein)
    this.zeitUhr += dt;
    if (this.zeitUhr > 4) { this.zeitUhr = 0; this.zeitSenden(false); }
    const clips = this.abtaster.clips();
    if (clips.length) this.raum.senden({ a: 'c', l: clips }, true);
    this.takt += dt;
    if (this.takt >= TAKT) {
      this.takt = Math.min(this.takt - TAKT, TAKT);
      this.raum.senden(this.abtaster.stand(), false);
      const fx = this.abtaster.effekteAbholen();
      if (fx.length) this.raum.senden({ a: 'fx', l: fx }, true);
    }
    this.tafel.anzeige();
  }
}

export { Mitspieler } from './mitspieler.js?v=n0.40';
