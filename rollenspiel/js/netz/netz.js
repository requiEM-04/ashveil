// Gemeinsam spielen (Test, bis zu vier): Raum mit Einladelink, Freunde mit Profil, gemeinsame Gegner, Kampf gegeneinander.
// Ohne Server: Treffpunkt und Verbindungsaufbau über Supabase Realtime, danach direkt Browser zu Browser (WebRTC, jeder mit jedem).
// Jeder rechnet seinen eigenen Helden. Treffe ich einen anderen, schicke ich ihm den Schaden; er zieht ihn selbst ab (wie bei Gegnern).
// Die Gegner rechnet der Ersteller des Raums für alle (gegnernetz.js); auf den Inseln und während einer Welle treffen sich die Spieler nicht.
//
// Einbau in start.js (siehe LIESMICH.md):
//   const mitspieler = new Mitspieler({ szene, welt, kamera, vorlage: held, effekte });   // nach gegner.laden, vor waffen
//   const ziele = new Ziele(puppen, gegner, mitspieler);
//   mitspieler.waffenVon(held);                                                             // nach waffen.laden_
//   const netz = new Netz({ grafik, held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild, mitspieler, tageszeit, gegner });
//   netz.beiTreffer = gegner.beiTreffer;                                                    // gleiche Wirkung wie ein Gegner-Hieb
//   beim eigenen Tod: if (!netz.gegnerBleiben) gegner.allesZurueck();
//   im Lauf nach gegner.nachher:  mitspieler.nachher(dtTreffer, innerWidth, innerHeight); netz.bild(dt);
import * as T from 'drei';
import { Konto } from './konto.js?v=n0.132';
import { Raum, raumCode, codeOk, codeAus, SEIT_MERK } from './raum.js?v=n0.132';
import { Lobby } from './lobby.js?v=n0.132';
import { Abtaster, Abspieler } from './spiegel.js?v=n0.132';
import { Tafel } from './tafel.js?v=n0.132';
import { GegnerNetz } from './gegnernetz.js?v=n0.132';
import { profilbildMachen } from './profilbild.js?v=n0.132';
const NETZ_Q = new URLSearchParams(location.search), NETZ_LAG = Math.max(0, +NETZ_Q.get('netzlag') || 0), NETZ_VERLUST = Math.min(1, Math.max(0, +NETZ_Q.get('netzverlust') || 0));

const P = new URLSearchParams(location.search);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// Offener Raum dieses Tabs (Rückmeldung 11.12.): wer übers Hauptmenü rausgeht, kommt mit „Zurück in Raum“ wieder hinein.
// Gleicher Schlüssel in einstieg.js. Vergessen erst beim echten Verlassen (Tafel „Verlassen“, Raum voll, Hauptmenü „Raum verlassen“).
const RAUM_OFFEN = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : '') + 'raumOffen';
const raumMerken = code => { try { if (code) sessionStorage.setItem(RAUM_OFFEN, code); else { sessionStorage.removeItem(RAUM_OFFEN); sessionStorage.removeItem(SEIT_MERK); } } catch (e) { /* ohne Speicher */ } };
const TAKT = 1 / 20;
const LAGE = new Set(['s']);    // unzuverlässige Lage-Nachrichten (Prüfhilfe: Schwankung und Verlust nur für diese)

export class Netz {
  // raumWeiter: Raum, den dieser Durchgang gleich wieder betritt (Inselwechsel im Raum ohne Neuladen, start.js)
  constructor({ grafik, held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild = null, mitspieler, tageszeit = null, gegner = null, raumWeiter = null }) {
    Object.assign(this, { grafik, held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild, mitspieler, tageszeit, gegner, raumWeiter });
    this.zeitUhr = 0; this.anzeigeUhr = 0;
    this.netzUhr = 0; this.verzug = []; this.verzugEnde = 0;   // Prüfhilfe ?netzlag: Nachrichten in der Warteschlange
    this.beiTreffer = null;
    this.takt = 0; this.profilUhr = 0;
    this.zugOffen = V();     // Sog vom Schlund eines anderen (Meter seit dem letzten Bild)
    const konto = this.konto = new Konto();
    konto.klasse = waffen.klasse;
    this.abtaster = new Abtaster({ held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild });
    // Effekte der anderen: je Mitspieler ein Abspieler (die Nummern der verfolgten Effekte zählt jeder Absender selbst)
    for (const f of mitspieler.plaetze) {
      f.abspieler = new Abspieler({ effekte, gezeichnet, original: this.abtaster.original, zauberbild });
      f.senden = (m, sicher) => { if (f.id) this.raum.senden(m, sicher, f.id); };
    }
    // Ulti: bei den Mitspielern steht die Welt ebenfalls still und wird grau, bis die Entladung kommt
    waffen.zeit.ich = String(konto.id ?? 'ich');   // Kennung in den Einfrier-Instanzen (Zeit-Vertrag)
    waffen.beiUlti = u => { if (this.verbunden) this.raum.senden({ a: 'ulti', f: u.frost, l: u.los, id: u.id, von: u.von, e: zauberbild?.elementKennung?.() }, true); };
    this.raum = new Raum(konto, {
      beiMitspieler: (p, neu) => this.mitspielerWechsel(p, neu),
      beiGeht: id => this.mitspielerGeht(id),
      // Prüfhilfe (Review 6): ?netzlag=ms (Laufzeit hin und zurück) verzögert ankommende Nachrichten um die halbe Laufzeit
      // (Lage-Nachrichten mit ±20 % Schwankung, alle anderen in Reihenfolge), ?netzverlust=0..1 lässt Lage-Nachrichten fallen.
      // Gezählt in Spielzeit (bild), bei flüssigem Bild gleich echter Zeit; so gilt sie auch in Prüfläufen mit fester Schrittweite.
      beiDaten: (m, von) => {
        if (!NETZ_LAG && !NETZ_VERLUST) return this.daten(m, von);
        const lage = LAGE.has(m.a);
        if (lage && NETZ_VERLUST && Math.random() < NETZ_VERLUST) return;
        const t = this.netzUhr + NETZ_LAG / 2000 * (lage ? 0.8 + Math.random() * 0.4 : 1);
        this.verzug.push({ t: lage ? t : Math.max(t, this.verzugEnde), m, von });
        if (!lage) this.verzugEnde = t;
      },
      // Neue Verbindung: alle Clip-Zustände noch einmal (an alle, klein), die Tageszeit und der Stand der Karte (karteNeu, start.js)
      beiVerbunden: () => { this.abtaster.allesNeu(); this.gegnerNetz?.neu(); this.zeitSenden(); this.ortSenden(); this.karteNeu?.(); },
      beiStatus: s => { if (s === 'voll') raumMerken(null); this.gastPruefen(); this.tafel?.neu(); },
    });
    this.gegnerNetz = gegner ? new GegnerNetz({ gegner, raum: this.raum, mitspieler, ich: konto.id }) : null;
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
    // Adresse frisch lesen: nach „Hauptmenü“ startet das Spiel im Tab neu, mit ?raum aus „Zurück in Raum“ oder ohne
    const q = new URLSearchParams(location.search), weiter = codeOk(this.raumWeiter) ? this.raumWeiter : null;
    const code = weiter || codeAus(q.get('raum'));
    // Aus dem Warteraum des Hauptmenüs (?gruppe=…) und beim Inselwechsel: gleich spielen, ohne die Raum-Tafel zu öffnen
    if (codeOk(code)) { await this.betreten(code); if (!weiter && !q.has('gruppe')) this.tafel.oeffnen(); }
  }

  // ---------- Raum ----------
  // Neuer Code, der gerade nicht belegt ist (soweit der Treffpunkt die Räume der anderen kennt)
  async erstellen() { await this.betreten(raumCode(new Set([...this.lobby.online.values()].map(p => p.raum).filter(Boolean)))); }
  async betreten(code) {
    raumMerken(code);
    await this.raum.betreten(code);
    this.lobby.profilNeu(code);
    this.tafel.neu();
  }
  async verlassen() {
    raumMerken(null);
    // F5 soll danach nicht wieder in den Raum führen
    const q = new URLSearchParams(location.search);
    if (q.has('raum')) { q.delete('raum'); q.delete('gruppe'); try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q.toString().replace(/=(&|$)/g, '$1') : '') + location.hash); } catch (e) { /* bleibt */ } }
    await this.raum.verlassen();
    this.lobby.profilNeu(null);
    this.tafel.neu();
  }
  einladen(id) {
    if (!this.raum.code) return;
    this.lobby.einladen(id, this.raum.code);
    this.tafel.meldung('Einladung gesendet.');
  }

  // ---------- Tageszeit: der Ersteller des Raums bestimmt sie für alle ----------
  get verbunden() { return this.raum.verbundene.length > 0; }
  // Gast: verbunden und nicht Ersteller. Dann gelten nur die Zeit-Nachrichten des Erstellers.
  get gast() { return this.verbunden && !this.raum.binErsteller; }
  // Nach dem eigenen Tod die Gegner stehen lassen? (Gast: der Ersteller rechnet sie; Ersteller: andere kämpfen noch)
  get gegnerBleiben() { return !!this.gegnerNetz?.bleiben; }
  gastPruefen() { if (this.tageszeit) this.tageszeit.fremd = this.gast; this.beiZeit?.(); }
  zeitSenden(sicher = true) {
    const z = this.tageszeit;
    if (!z || !this.verbunden || !this.raum.binErsteller) return;
    this.raum.senden({ a: 'zeit', u: +z.uhr.toFixed(4), z: z.ziel, l: z.lauf }, sicher);
  }

  mitspielerWechsel(p, neu) {
    const f = this.mitspieler.zuteilen(p.id, p);
    if (neu) {
      if (!f) console.warn('Netz: kein freier Platz für', p.name);
      this.abtaster.aktiv = true; this.abtaster.allesNeu();
      this.tafel.meldung(`<b>${esc(p.name)}</b> ist im Raum.`);
    }
    this.gastPruefen();
    this.tafel.neu();
  }
  mitspielerGeht(id) {
    const f = this.mitspieler.von(id);
    if (f) this.tafel.meldung(`<b>${esc(f.name)}</b> hat den Raum verlassen.`);
    this.mitspieler.frei(id);
    if (!this.mitspieler.anzahl) { this.abtaster.aktiv = false; this.abtaster.effekteAbholen(); this.abtaster.endenAbholen(); }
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

  // ---------- Ort: alle spielen auf der Karte (und Insel) des Erstellers ----------
  // start.js setzt ort { karte, insel } und beiOrt. Der Ersteller meldet seinen Ort bei jeder neuen Verbindung und beim Wechsel
  // (ortMelden); ein Gast an einem anderen Ort folgt ihm (lädt dorthin neu).
  get fuehrt() { return !this.verbunden || this.raum.binErsteller; }
  ortSenden() { if (this.ort && this.verbunden && this.raum.binErsteller && !this.ortWechselt) this.raum.senden({ a: 'ort', ...this.ort }, true); }
  // Ereignisse der Karte (Elbfurt: Bresche gesprengt) an alle im Raum, mit dem Ort des Absenders; start.js setzt beiKarte
  karteSenden(e) { if (this.verbunden) this.raum.senden({ a: 'kx', o: this.ort, ...e }, true); }
  ortMelden(ort) { this.ortWechselt = true; if (this.verbunden && this.raum.binErsteller) this.raum.senden({ a: 'ort', ...ort }, true); }

  // ---------- Ankommende Nachrichten (von: Kennung des Absenders) ----------
  daten(m, von) {
    const f = this.mitspieler.von(von);
    if (m.a === 's') { if (f) { f.stand(m); f.abspieler.lage(m.f, m.fe); } if (m.g) this.gegnerNetz?.standNehmen(m.g, von); }
    else if (m.a === 'c') { if (f) for (const e of m.l) f.clip(e); }
    else if (m.a === 'fx') { f?.abspieler.abspielen(m.l); if (m.fe) f?.abspieler.lage(null, m.fe); }
    else if (m.a === 'treffer') this.getroffen(m, von);
    else if (m.a === 'ulti') this.waffen.fremdeUlti(m.f, m.l, m.id, m.von, m.e);
    else if (m.a === 'zeit') { if (von === this.raum.ersterId && !this.raum.binErsteller) this.tageszeit?.uebernehmen(m); }
    else if (m.a === 'stufe') { if (f?.gesehen && !f.verborgen) this.beiStufe?.(f); }   // Stufenaufstieg eines Mitspielers (start.js)
    else if (m.a === 'zug') { if (!this.zustand.tot && !this.mitspieler.friedlich) this.zugOffen.add(V(m.v[0], 0, m.v[2])); }
    else if (m.a === 'ort') { if (von === this.raum.ersterId && !this.raum.binErsteller && !this.ortWechselt) this.beiOrt?.(m); }
    else if (m.a === 'kx') this.beiKarte?.(m, von);
    else if (m.a === 'besiegt') this.tafel.meldung('Du hast <b>' + esc(f?.name || 'deinen Mitspieler') + '</b> besiegt.');
    else if (m.a[0] === 'g') this.gegnerNetz?.daten(m, von);
  }

  // Treffer: von einem Mitspieler (gegeneinander) oder, mit g, von einem Gegner des Gastgebers
  getroffen(m, von) {
    if (this.zustand.tot) return;
    if (!m.g && this.mitspieler.friedlich) return;    // auf den Inseln und während einer Welle treffen sich Spieler nicht
    const schwer = m.g ? !!m.s : m.w >= 0.85 || m.n >= 30;
    this.beiTreffer?.({ schaden: m.n, richtung: V(...m.r), wucht: m.w, schwer });
    if (m.g || !this.zustand.tot) return;
    const name = this.mitspieler.von(von)?.name || 'Ein Mitspieler';
    this.raum.senden({ a: 'besiegt' }, true, von);
    this.tafel.meldung('<b>' + esc(name) + '</b> hat dich besiegt.');
  }

  // ---------- Je Bild ----------
  bild(dt) {
    // Prüfhilfe ?netzlag: fällige Nachrichten in Ankunftsreihenfolge abgeben
    this.netzUhr += dt;
    if (this.verzug.length && this.verzug.some(x => x.t <= this.netzUhr)) {
      const jetzt = this.verzug.filter(x => x.t <= this.netzUhr).sort((a, b) => a.t - b.t);
      this.verzug = this.verzug.filter(x => x.t > this.netzUhr);
      for (const x of jetzt) this.daten(x.m, x.von);
    }
    for (const f of this.mitspieler.plaetze) f.abspieler?.aufraeumen();
    // Klasse oder Element gewechselt, aufgestiegen oder tiefer verfallen: Profil (und Bild) erneuern
    this.profilUhr += dt;
    if (this.profilUhr > 1) {
      this.profilUhr = 0;
      const jetzt = { klasse: this.waffen.klasse, element: this.waffen.element, stufe: this.held.stufe56 || 1, verfall: this.held.verfall || 0 };
      if (Object.keys(jetzt).some(k => this.konto[k] !== jetzt[k])) {
        Object.assign(this.konto, jetzt);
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
    // Verbindung je Mitspieler in der Gruppen-Anzeige (zweimal pro Sekunde)
    this.anzeigeUhr += dt;
    if (this.anzeigeUhr > 0.5) {
      this.anzeigeUhr = 0;
      for (const f of this.mitspieler.aktive) {
        const w = this.raum.wegVon(f.id), ms = Math.round(this.raum.rttVon(f.id));
        const fuehrt = f.id === this.raum.ersterId ? 'Ersteller · ' : '';
        f.verbindungZeigen(fuehrt + (w === 'direkt' ? (ms ? ms + ' ms' : 'direkt') : w === 'umweg' ? 'Umweg' + (ms ? ' · ' + ms + ' ms' : '') : 'verbindet …'), w === 'direkt' || w === 'umweg');
      }
    }
    if (!this.verbunden) { this.gegnerNetz?.bild(); return; }
    // Tageszeit alle 4 s abgleichen (die Uhr läuft überall, kleine Abweichungen holt das ein)
    this.zeitUhr += dt;
    if (this.zeitUhr > 4) { this.zeitUhr = 0; this.zeitSenden(false); }
    const clips = this.abtaster.clips();
    if (clips.length) this.raum.senden({ a: 'c', l: clips }, true);
    this.takt += dt;
    const takt = this.takt >= TAKT;
    if (takt) {
      this.takt = Math.min(this.takt - TAKT, TAKT);
      const s = this.abtaster.stand(), g = this.gegnerNetz?.standTeil();
      if (g) s.g = g;      // Gastgeber: Lage der Gegner im selben Paket
      this.raum.senden(s, false);
      const fx = this.abtaster.effekteAbholen(), fe = this.abtaster.endenAbholen();
      if (fx.length || fe.length) this.raum.senden(fe.length ? { a: 'fx', l: fx, fe } : { a: 'fx', l: fx }, true);
    }
    this.gegnerNetz?.bild();
    this.tafel.anzeige();
  }
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export { Mitspieler } from './mitspieler.js?v=n0.132';
