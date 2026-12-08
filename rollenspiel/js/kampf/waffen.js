// Waffen und Zauber auf dem Testgelände (Tasten 1 bis 5): Schwert, Hammer, Pistole, Muskete, Zauberbuch.
// Linke Maus greift an (gehalten: schwer oder aufladen), rechte Maus zielt. Geschosse und Strahlen prüfen die Sichtlinie
// gegen die Welt (Rapier-Strahl), Kopftreffer und volle Ladung sind kritisch. Keine Würfel: Schaden kommt aus Waffe und Ladung.
import * as T from 'drei';
import { R } from '../physik.js?v=n0.13';
import * as klang from '../../../js/klang.js?v=2.13.1';

const MODELLE = new URL('../../../modelle/waffen/', import.meta.url).href;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const HALTEN = 0.22;   // so lange gedrückt = schwerer Angriff oder Aufladen
const STOPP = 0.08;    // Tempo während des Treffer-Stopps

export const WAFFEN = [
  // Nahkampf v2 aus Motion Capture (Blender): Garde als Schleife, Hieb1 → Hieb2 → Hieb3 schließen nahtlos aneinander an,
  // ohne weiteren Klick führt das passende _Ende zurück in die Garde. lauf: Anteil der Haltung beim Laufen
  // (Schwert: beim Laufen schwingt der Arm frei, der Hammer bleibt in beiden Händen; linke Hand am Stiel ist eingebacken)
  { name: 'schwert', titel: 'Schwert', modell: 'schwert', rahmen: 'R', art: 'nah', farbe: '#b3182a', klinge: [0.35, 0.88],
    gang: { stand: 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' }, haltung: { name: 'Schwert_Garde', schleife: true, lauf: 0, voll: true },
    hinweis: 'Linke Maus: Hieb, weiter klicken: drei Hiebe · halten: Sprunghieb' },
  { name: 'hammer', titel: 'Hammer', modell: 'dampfhammer', rahmen: 'R', art: 'nah', farbe: '#b3182a', klinge: [0.55, 0.8],
    gang: { stand: 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' }, haltung: { name: 'Hammer_Garde', schleife: true, lauf: 1, voll: true },
    hinweis: 'Linke Maus: Schlag, weiter klicken: drei Schläge · halten: aufladen, loslassen: Wuchtschlag mit Druckwelle' },
  // Schuss und Nachladen aus Blender (Schuss in Bild 1, beide enden in der Zielhaltung); schussEnde = ab da wieder im Anschlag
  { name: 'pistole', titel: 'Pistole', modell: 'pistole', rahmen: 'Griff_Pistole', art: 'fern', schaden: 34, rueck: 0.035,
    gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Run' }, haltung: { name: 'Pistole_Bereit', schleife: true },
    ziel: 'Pistole_Zielen', schuss: 'Pistole_Schuss', schussEnde: 0.5, nachladen: 'Pistole_Nachladen', ladeTempo: 1.3,
    hinweis: 'Rechte Maus: zielen · Linke Maus: Schuss, dann lädt er nach · Kopf = doppelter Schaden' },
  // Beim Stopfen hält die linke Hand die Muskete am Lauf (Bild 15 bis 81): dafür hängt sie kurz an Griff_L
  { name: 'muskete', titel: 'Muskete', modell: 'muskete', rahmen: 'Griff_Gewehr', art: 'fern', schaden: 58, rueck: 0.06,
    gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Run' }, haltung: { name: 'Gewehr_Bereit', schleife: true },
    ziel: 'Muskete_Zielen', schuss: 'Muskete_Schuss', schussEnde: 0.67, nachladen: 'Muskete_Nachladen', ladeTempo: 1.25,
    handwechsel: { von: 15 / 30, bis: 82 / 30, rahmen: 'L', lage: [0, -0.018, -0.62] },
    hinweis: 'Rechte Maus: zielen · Linke Maus: Schuss, dann lädt er nach · Kopf = doppelter Schaden' },
  // Zauber v2 aus Motion Capture (Blender): Bereit als Schleife, Feuerkugel, Feuerball (Start, Halten, Wurf), Glutring, Ulti
  { name: 'buch', titel: 'Zauberbuch', modell: 'zauberbuch_v2', rahmen: 'L', art: 'zauber',
    gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Run' }, haltung: { name: 'Zauber_Bereit', schleife: true }, ziel: 'Zauber_Bereit',
    hinweis: 'Linke Maus: Feuerkugel · halten: Feuerball · rechte Maus: zielen · Q Irrlicht-Kette · E Glutring · F Ulti (Schwarzes Feuer, am Fadenkreuz)' },
];
// Klassen im Testgelände: welche Waffen in der Leiste liegen. Farbe und Zeichen für die Auswahl in der Pause.
export const KLASSEN = {
  krieger: { titel: 'Krieger', farbe: '#c4303b', waffen: ['schwert', 'hammer'], text: 'Schwert, Hammer' },
  schuetze: { titel: 'Schütze', farbe: '#bfa168', waffen: ['pistole', 'muskete'], text: 'Pistole, Muskete' },
  magier: { titel: 'Magier', farbe: '#2fb39a', waffen: ['buch'], text: 'Zauberbuch, Q E F' },
  alle: { titel: 'Alle Waffen', farbe: '#a49d8e', waffen: ['schwert', 'hammer', 'pistole', 'muskete', 'buch'], text: 'zum Testen' },
};
// Abklingzeiten der Fähigkeiten (s); die Ulti lädt sich durch Schaden auf (so viel Schaden für eine volle Ladung)
const CD = { q: 6, e: 9 };
const ULTI_SCHADEN = 650;
// Ulti Schwarzes Feuer: F löst sofort am Fadenkreuz aus (Boden dort, höchstens reich m vom Helden, Gegner rasten ein), wirkt im Umkreis r.
// Ablauf (s ab F): Einfrieren ab frost, Kerben an jedem Gegner im Kreis ab kerbe (je kerbeAb später), Entladung bei los.
// Der Zauber_Ulti-Clip (Riss Bild 14, Ruck Bild 88) läuft mit tempo so, dass der Ruck genau auf die Entladung fällt.
export const ULTI = { reich: 32, r: 10, nah: 2, frost: 0.32, kerbe: 1.0, kerbeAb: 0.24, los: 2.68, welle: 26, tempo: (88 / 30) / 2.68 };

// Nahkampf: Hiebfolge je Waffe. clip, ende (zurück in die Garde, wenn kein weiterer Klick kommt), Tempo,
// Kontakte (Clip-Sekunden aus den Treffer-Bildern von Blender), Reichweite, halber Bogen (rad).
// Der Schritt nach vorn kommt aus dem Clip selbst (extras.wurzel), so rutscht die Figur nicht.
export const ANGRIFFE = {
  schwert: [
    { clip: 'Schwert_Hieb1', ende: 'Schwert_Hieb1_Ende', tempo: 1.2, kontakte: [{ t: 16 / 30, schaden: 17 }], reichweite: 2.2, bogen: 1.0 },
    { clip: 'Schwert_Hieb2', ende: 'Schwert_Hieb2_Ende', tempo: 1.2, kontakte: [{ t: 11 / 30, schaden: 19 }], reichweite: 2.2, bogen: 1.1 },
    { clip: 'Schwert_Hieb3', tempo: 1.15, kontakte: [{ t: 13 / 30, schaden: 27, wucht: 0.9 }], reichweite: 2.4, bogen: 1.5 },
  ],
  hammer: [
    { clip: 'Hammer_Hieb1', ende: 'Hammer_Hieb1_Ende', tempo: 1.05, kontakte: [{ t: 11 / 30, schaden: 24, wucht: 0.7 }], reichweite: 2.4, bogen: 1.1 },
    { clip: 'Hammer_Hieb2', ende: 'Hammer_Hieb2_Ende', tempo: 1.0, kontakte: [{ t: 8 / 30, schaden: 28, wucht: 0.85 }], reichweite: 2.4, bogen: 0.9 },
    { clip: 'Hammer_Hieb3', tempo: 1.05, kontakte: [{ t: 25 / 30, schaden: 38, wucht: 1.0 }], reichweite: 2.6, bogen: 1.6 },
  ],
};
// Gehalten: Schwert springt mit schwerem Hieb (Schwert_Sprung, Treffer Bild 33, 3,2 m nach vorn);
// Hammer holt aus (Hieb3 bis halt), lädt und schlägt beim Loslassen mit Druckwelle.
const SPRUNG = { clip: 'Schwert_Sprung', tempo: 1.1, kontakte: [{ t: 33 / 30, schaden: 44, wucht: 1.0, krit: false, flaeche: 1.4 }], reichweite: 2.6, bogen: 1.3 };
const LADEN = {
  hammer: { clip: 'Hammer_Hieb3', halt: 17 / 30, kontakt: 25 / 30, bis: 63 / 30, spitze: 0.7, glut: '#c21a2a',
    schaden: l => Math.round(32 + 46 * l), wucht: l => 0.7 + l * 0.5, flaeche: l => l >= 0.3 ? 1.6 + l * 1.6 : 0,
    tempo: 1.1, reichweite: 2.6, bogen: 1.4 },
};

export class Waffen {
  constructor({ held, steuerung, kam, welt, kapsel, effekte, gezeichnet, puppen, zahlen, zauberbild }) {
    Object.assign(this, { held, steuerung, kam, welt, kapsel, effekte, gezeichnet, puppen, zahlen, zauberbild });
    this.cd = { q: 0, e: 0 };
    this.ulti = 1;            // zum Ausprobieren voll; danach durch Schaden
    this.braende = [];
    this.wartet = null;       // Taste zu früh gedrückt (Kreis blinkt kurz)
    this.erlaubt = WAFFEN.map((_, i) => i);
    this.klasse = 'alle';
    this.wahl = 0;
    this.geschosse = [];
    this.stopp = 0;           // Treffer-Stopp (s): Figur und Puppen laufen dann fast stehend
    this.laden = {};          // Nachladen je Schusswaffe (s übrig)
    this.ladeGesamt = {};
    this.angriff = null;      // laufender Nahkampf-Angriff oder Schuss
    this.zauberNun = null;    // laufender Zauber
    this.ultiNun = null;      // laufende Ulti (Einfrieren, Kamerafahrt, Entladung)
    this.gefroren = false;    // Welt steht (Gegner, Puppen, Geschosse, Teilchen der Welt)
    this.frost = 0;           // 0..1 für das Nachbild (fahle Welt)
    this.druck = null;        // linke Maus gedrückt seit (s)
    this.puffer = 0;          // Klick während eines Hiebs: nächster Hieb folgt
    this.folge = 0;           // Nummer in der Hiebfolge
    this.folgeZeit = 0;
    this.zielenZeit = 0;      // kurzes Anheben zum Schuss aus der Hüfte
    this.schussWunsch = false;
    this.ladung = 0;          // Aufladen (Hammer, Feuerball) 0..1
    this.abklingen = 0;
  }

  async laden_(loader) {
    for (const w of WAFFEN) {
      try {
        const g = await loader.loadAsync(MODELLE + w.modell + '.glb');
        w.obj = g.scene;
        this.held.waffeAn(w.name, w.obj, w.rahmen);
      } catch (e) { console.warn('Waffe fehlt', w.modell, e); }
    }
    // Klingen-Schweif aus schwarzem Feuer (gleiche Schnittstelle wie effekte.schweif)
    this.schweif = this.zauberbild.schweif?.() || this.effekte.schweif('#ffffff', 14);
    this.waehlen(this.erlaubt[0], true);
  }

  // Klasse: legt fest, welche Waffen in der Leiste liegen (Tasten 1, 2, … der Reihe nach)
  klasseSetzen(k) {
    if (!KLASSEN[k]) return;
    if (this.zauberNun?.kugel) this.zauberNun.kugel.weg = true;
    if (this.zauberNun?.hand) this.zauberNun.hand.weg = true;
    this.angriff = null; this.zauberNun = null; this.held.einmalStop(); this.schweif && (this.schweif.an = false);
    this.klasse = k;
    this.erlaubt = KLASSEN[k].waffen.map(n => WAFFEN.findIndex(w => w.name === n)).filter(i => i >= 0);
    if (this.schweif) this.waehlen(this.erlaubt[0], true);
  }

  get waffe() { return WAFFEN[this.wahl]; }
  get beschaeftigt() { return !!(this.angriff || this.zauberNun); }

  waehlen(i, sofort = false) {
    // Nachladen darf man abbrechen (die Waffe lädt im Hintergrund fertig), alles andere läuft erst zu Ende
    const sperre = this.zauberNun || (this.angriff && this.angriff.art !== 'laden');
    if (!WAFFEN[i] || (!sofort && (sperre || i === this.wahl || !this.erlaubt.includes(i)))) return;
    if (this.angriff?.art === 'laden') { this.held.einmalStop(); this.held.umhaengen(this.waffe.name); this.angriff = null; }
    this.wahl = i;
    const w = this.waffe;
    this.held.waffeZeigen([w.name]);
    this.held.gangSetzen(w.gang);
    this.held.halte(w.haltung?.name || null, w.haltung || {});
    this.held.zielKorrektur = null;
    this.schweif.farbe(w.farbe || '#ffffff');
    this.druck = null; this.ladung = 0; this.schussWunsch = false; this.puffer = 0; this.folge = 0;
  }

  // ---------- Zielen über das Fadenkreuz ----------
  // Strahl aus der Kamera durch die Bildmitte: Punkt in der Welt (oder auf einer Puppe), höchstens max Meter
  zielpunkt(max = 120) {
    const k = this.kam.k;
    const a = k.position.clone(), r = V(0, 0, -1).applyQuaternion(k.quaternion);
    // Erst ab Höhe der Figur zählen, sonst trifft der Strahl Dinge zwischen Kamera und Held
    const vor = Math.max(0, a.distanceTo(this.steuerung.fuss) - 1.6);
    a.addScaledVector(r, vor);
    const h = this.strahl(a, r, max);
    return { punkt: a.addScaledVector(r, h ? h.t : max), richtung: r, info: h?.info || null, traf: !!h };
  }
  // Rapier-Strahl, ohne den Helden. Gibt { t, info } (info: Puppe und Teil) oder null. nurWelt: Puppen zählen nicht.
  strahl(a, r, max, nurWelt = false) {
    const ray = new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z });
    const pred = nurWelt ? (c => !this.puppen.handles.has(c.handle)) : undefined;
    const h = this.welt.castRay(ray, max, true, undefined, undefined, this.kapsel.collider, undefined, pred);
    if (!h) return null;
    return { t: h.timeOfImpact, info: this.puppen.handles.get(h.collider.handle, a.clone().addScaledVector(r, h.timeOfImpact)) || null };
  }

  // ---------- Treffer ----------
  treffer(puppe, schaden, { krit = false, punkt = null, richtung = V(0, 0, 1), wucht = 0.5, art = 'hieb' } = {}) {
    const p = punkt || puppe.rumpf.clone();
    this.zahlen.zeige(p, schaden, { krit });
    this.puppen.stoss(puppe, richtung, wucht);
    const folge = this.puppen.schaden?.(puppe, schaden, { richtung, wucht, krit, art });
    this.beiSchaden?.(puppe, schaden, folge);
    if (!this.ultiNun) this.ulti = Math.min(1, this.ulti + schaden / ULTI_SCHADEN);
    this.effekte.splitter(p, { n: 6 + Math.round(wucht * 8), farbe: '#8a7a5c', tempo: 2.5 + wucht * 3, richtung });
    // Schwarzes Feuer: Tintenstoß aus Ruß und karmesin Funken in Schlagrichtung (Nahkampf und Schüsse; Zauber haben ihr eigenes Bild)
    if (art === 'hieb' || art === 'schuss') this.zauberbild.treffer(p, richtung, (art === 'schuss' ? 0.5 : 0.6) + wucht * 0.6 + (krit ? 0.3 : 0));
    this.zaehler = (this.zaehler || 0) + 1;
  }

  // ---------- Bild für Bild ----------
  // dt: echte Zeit. Während des Treffer-Stopps laufen Angriffe (wie Figur und Puppen) fast stehend.
  bild(dt, e) {
    const dtA = this.stopp > 0 ? dt * STOPP : dt;
    this.stopp = Math.max(0, this.stopp - dt);
    for (const k of Object.keys(this.laden)) this.laden[k] = Math.max(0, this.laden[k] - dtA);
    this.abklingen = Math.max(0, this.abklingen - dt);
    this.puffer = Math.max(0, this.puffer - dt);
    this.folgeZeit = Math.max(0, this.folgeZeit - dt);
    for (let i = 0; i < this.erlaubt.length; i++) if (e.neu('Digit' + (i + 1))) this.waehlen(this.erlaubt[i]);
    this.cd.q = Math.max(0, this.cd.q - dt); this.cd.e = Math.max(0, this.cd.e - dt);
    if (this.wartet) { this.wartet.t -= dt; if (this.wartet.t <= 0) this.wartet = null; }

    const w = this.waffe;
    const links = e.taste('Maus0'), rechts = e.taste('Maus2');
    const gedrueckt = e.neu('Maus0'), losgelassen = !!e.los?.('Maus0');
    if (gedrueckt) this.druck = 0;
    else if (this.druck != null && links) this.druck += dt;

    const s = this.steuerung;
    s.mod.tempo = 1; s.mod.blick = null; s.mod.schub = 0;
    this.kam.ziel = 0;
    if (w.art === 'nah') this.nahkampf(dtA, w, links, gedrueckt, losgelassen);
    else if (w.art === 'fern') this.fernkampf(dtA, w, rechts, gedrueckt);
    else this.zauber(dtA, w, links, rechts, gedrueckt, losgelassen, e);
    if (losgelassen) this.druck = null;

    this.ultiBild(dt);
    this.geschosseBild(this.gefroren ? 0 : dt);
    this.braendeBild(this.gefroren ? 0 : dtA);
  }

  // Je Bild (nicht je Schritt): Geschosse zwischen den letzten zwei Schritten zeigen, Schweif an der Klinge, Wackeln
  nachher(dt, alpha = 1) {
    for (const g of this.geschosse) g.pz.lerpVectors(g.pAlt, g.p, alpha);
    const w = this.waffe;
    if (this.schweif) {
      const ws = this.held.waffen[w.name];
      if (this.schweif.an && ws && w.klinge) {
        ws.obj.updateWorldMatrix(true, false);
        this.schweif.lage(ws.obj.localToWorld(V(0, 0, w.klinge[0])), ws.obj.localToWorld(V(0, 0, w.klinge[1])));
      }
      this.schweif.bild(dt);
    }
    this.kam.wackeln = this.effekte.wackeln;
  }

  blickNachKamera() { this.steuerung.mod.blick = this.kam.gier + Math.PI; }

  // ---------- Nahkampf ----------
  // Klick: Hieb 1, weitere Klicks während eines Hiebs: Hieb 2 und 3 schließen nahtlos an (jeder beginnt in der Endpose des vorigen),
  // ohne Klick führt das _Ende zurück in die Garde. Gehalten: Schwert springt mit schwerem Hieb, Hammer holt aus und lädt.
  nahkampf(dt, w, links, gedrueckt, losgelassen) {
    const h = this.held, an = this.angriff;
    if (an) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = an.lauf ?? 0.3;
      if (an.laden) return this.aufladen(dt, w, an, links);
      an.t += dt;
      const ct = h.clipZeit(an.clip);
      if (losgelassen && this.druck != null && this.druck < HALTEN) this.puffer = 0.7;
      this.wurzelSchub(an, ct, dt);
      // Schweif rund um die Kontakte
      this.schweif.an = ct != null && an.kontakte.some(k => ct > k.t - 0.22 && ct < k.t + 0.1);
      for (const k of an.kontakte) {
        if (k.erledigt || ct == null || ct < k.t) continue;
        k.erledigt = true;
        this.nahTreffer(w, an, k);
      }
      if (an.t >= an.ende - 0.02) {
        this.angriff = null; this.schweif.an = false;
        const liste = ANGRIFFE[w.name] || [];
        if (an.folge != null && this.puffer > 0 && an.folge + 1 < liste.length) { this.puffer = 0; this.hieb(w, an.folge + 1); return; }
        if (an.zurueck) h.spiele(an.zurueck, { tempo: 1.15, ein: 0.05, aus: 0.25 });
        this.puffer = 0;
      }
      return;
    }
    if (this.druck != null && links && this.druck >= HALTEN) {
      if (w.name === 'hammer') this.ausholen(LADEN.hammer, HALTEN);
      else this.nahStart(SPRUNG, { lauf: 0, ein: 0.1 });
      this.druck = null;
      return;
    }
    if (losgelassen && this.druck != null && this.druck < HALTEN) this.hieb(w, 0);
  }

  hieb(w, i) {
    const def = ANGRIFFE[w.name]?.[i]; if (!def) return;
    this.nahStart(def, { lauf: 0.3, folge: i, ein: i ? 0.04 : 0.1 });
  }

  nahStart(def, { lauf = 0.3, folge = null, ein = 0.1 } = {}) {
    // halten: am Ende stehen bleiben, bis der nächste Hieb oder das _Ende übernimmt (kein Zwischenbild der Garde)
    const dauer = this.held.spiele(def.clip, { von: 0, tempo: def.tempo, ein, aus: 0.2, halten: !!def.ende });
    this.angriff = { ...def, kontakte: def.kontakte.map(k => ({ ...k })), t: 0, ende: dauer, lauf, folge, zurueck: def.ende || null, wz: null };
    setTimeout(() => klang.daneben(), Math.max(0, def.kontakte[0].t / def.tempo * 1000 - 120));
  }

  // Schritt aus dem Clip: extras.wurzel (z = vorwärts, je Bild bei 30 Bildern/s) als Tempo auf die Steuerung
  wurzelSchub(an, ct, dt) {
    const w = this.held.clips.get(an.clip)?.userData?.wurzel;
    if (!w || !w.length || ct == null || dt <= 0) return;
    const f = klemm(ct * 30, 0, w.length - 1), i = Math.floor(f), j = Math.min(w.length - 1, i + 1);
    const z = w[i][2] + (w[j][2] - w[i][2]) * (f - i);
    if (an.wz == null) an.wz = z;
    const v = (z - an.wz) / dt; an.wz = z;
    // Steht schon ein Ziel direkt vor der Klinge, nicht hineinlaufen
    const nah = v > 0 && this.puppen.imBogen(this.steuerung.fuss, this.steuerung.blick, 1.1, 0.8).length > 0;
    this.steuerung.mod.schub = nah ? 0 : klemm(v, -3, 12);
  }

  // Ausholen bis zum Haltebild; vorher: wie lange schon gedrückt (zählt zum Aufladen)
  ausholen(def, vorher) {
    this.held.spiele(def.clip, { von: 0, bis: def.halt, tempo: 1.1, halten: true, ein: 0.08 });
    this.ladung = 0;
    this.angriff = { laden: true, def, clip: def.clip, t: vorher, glut: null, kontakte: [], lauf: 0.35, wz: null };
  }

  aufladen(dt, w, an, links) {
    const h = this.held, def = an.def;
    an.t += dt;
    const kopf = h.waffen[w.name]?.obj.localToWorld(V(0, 0, def.spitze));
    if (an.t > HALTEN) {
      if (!an.glut) { an.glut = this.effekte.glut(def.glut); klang.laden(); }
      this.ladung = Math.min(1, this.ladung + dt / 1.1);
      if (kopf) { an.glut.position.copy(kopf); an.glut.userData.groesse(0.1 + this.ladung * 0.45 + Math.sin(an.t * 30) * 0.02 * this.ladung); }
      if (kopf && Math.random() < dt * 25 * this.ladung) this.zauberbild.funkenRegen(kopf, 1, { v0: 0.6, v1: 1.6, l1: 0.5, schwer: -0.1 });
      if (this.ladung >= 1 && !an.voll) { an.voll = true; if (kopf) this.zauberbild.treffer(kopf, V(0, 1, 0), 0.5); this.effekte.wucht({ wackeln: 3 }); }
    }
    if (links) return;
    // Loslassen: aufgeladener Schlag; noch nicht ganz ausgeholt? weiter läuft ab der jetzigen Stelle
    const l = an.t > HALTEN ? this.ladung : 0;
    an.laden = false;
    if (an.glut) { this.effekte.weg(an.glut); an.glut = null; }
    const tempo = def.tempo;
    const jetzt = h.clipZeit(def.clip) ?? def.halt;
    const rest = h.weiter({ bis: def.bis, tempo });
    an.kontakte = [{ t: def.kontakt, schaden: def.schaden(l), wucht: def.wucht(l), krit: l >= 1, flaeche: def.flaeche(l) }];
    an.reichweite = def.reichweite; an.bogen = def.bogen; an.ende = rest + 0.05; an.t = 0; an.lauf = 0.3;
    setTimeout(() => klang.daneben(), Math.max(0, (def.kontakt - jetzt) / tempo * 1000 - 110));
    this.ladung = 0;
  }

  nahTreffer(w, an, k) {
    const s = this.steuerung;
    const flaeche = k.flaeche || 0;
    let getroffen;
    if (flaeche) {
      // Wuchtschlag: Druckwelle am Boden vor der Figur, trifft alle im Kreis
      const vorn = V(s.fuss.x + Math.sin(s.blick) * 1.3, s.fuss.y, s.fuss.z + Math.cos(s.blick) * 1.3);
      // Schwarzes Feuer: Glutring läuft über den Boden, Staub, Funken, Ruß (zauberbild.bodenStoss, wird gespiegelt)
      this.zauberbild.bodenStoss(vorn, { radius: flaeche + 0.6 });
      this.effekte.splitter(vorn, { n: 18, farbe: '#5a5550', tempo: 5, groesse: 0.09 });
      klang.boden();
      getroffen = this.puppen.liste.filter(p => Math.hypot(p.p.x - vorn.x, p.p.z - vorn.z) < flaeche + 0.5 && Math.abs(p.p.y - s.fuss.y) < 1.5);
    } else {
      getroffen = this.puppen.imBogen(s.fuss, s.blick, an.reichweite, an.bogen).slice(0, 1).map(z => z.puppe);
    }
    if (!getroffen.length) return;
    for (const p of getroffen) {
      const zu = V(p.p.x - s.fuss.x, 0, p.p.z - s.fuss.z).normalize();
      const punkt = p.rumpf.clone().addScaledVector(zu, -0.25);
      punkt.y += 0.1;
      const nah = p.p.distanceTo(s.fuss) <= an.reichweite + 0.3;
      const schaden = flaeche && !nah ? Math.round(k.schaden * 0.6) : k.schaden;
      this.treffer(p, schaden, { krit: !!k.krit, punkt, richtung: zu, wucht: k.wucht ?? 0.5 });
    }
    klang.hieb({ waffe: w.modell, krit: !!k.krit });
    const schwer = (k.wucht ?? 0.5) >= 0.8;
    // Treffer-Stopp 0,09 s × Stärke, Bildrand pulsiert karmesin
    const st = k.krit ? 1.5 : schwer ? 1.2 : 0.8;
    this.stopp = 0.09 * st;
    this.zauberbild.pulsen(st);
    this.effekte.wucht({ wackeln: k.krit ? 16 : schwer ? 9 : 5 });
  }

  // ---------- Fernkampf ----------
  // Ablauf: zielen (rechte Maus, oder kurz anheben beim Schuss aus der Hüfte), Schuss, dann Nachladen aus Blender
  fernkampf(dt, w, rechts, gedrueckt) {
    const h = this.held;
    const ws = h.waffen[w.name];
    const mu = ws?.obj.getObjectByName('muendung');
    let an = this.angriff;
    // Laufender Schuss oder Nachladen
    if (an) {
      an.t += dt;
      if (an.art === 'schuss' && an.t >= an.ende) {
        const dauer = h.spiele(w.nachladen, { voll: false, ein: 0.15, aus: 0.25, tempo: w.ladeTempo });
        an = this.angriff = { art: 'laden', t: 0, ende: dauer };
      } else if (an.art === 'laden') {
        const hw = w.handwechsel, ct = h.clipZeit(w.nachladen);
        if (hw && ct != null && ct >= hw.von && ct < hw.bis) h.umhaengen(w.name, hw.rahmen, hw.lage);
        else h.umhaengen(w.name);
        if (an.t >= an.ende) { this.angriff = an = null; h.umhaengen(w.name); }
      }
    }
    const bereit = !an && !this.laden[w.name];
    if (gedrueckt && bereit) { this.schussWunsch = true; this.zielenZeit = 0.55; }
    this.zielenZeit = Math.max(0, this.zielenZeit - dt);
    const laedt = an?.art === 'laden';
    const zielt = !laedt && (rechts || this.zielenZeit > 0 || an?.art === 'schuss');
    if (zielt || laedt || rechts) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = laedt ? 0.6 : 0.55;
      this.kam.ziel = rechts ? (laedt ? 0.6 : 1) : laedt ? 0.15 : 0.45;
    }
    // Haltung oben: im Anschlag zielen, sonst bereit; das Nachladen liegt als Bewegung darüber
    h.halte(zielt || (laedt && rechts) ? w.ziel : w.haltung.name, zielt || (laedt && rechts) ? { schleife: true, voll: true, ein: 0.17 } : w.haltung);
    if (zielt) {
      const ziel = this.zielpunkt();
      h.zielKorrektur = {
        an: true,
        richtung: mu ? ziel.punkt.clone().sub(mu.getWorldPosition(V())) : ziel.richtung,
        vorwaerts: v => mu ? mu.getWorldPosition(v).sub(ws.obj.getWorldPosition(V())) : null,
      };
    } else if (h.zielKorrektur) h.zielKorrektur.an = false;
    // Schuss, sobald die Waffe oben ist
    if (this.schussWunsch && bereit && h.zielAnteil > 0.8) {
      this.schussWunsch = false;
      this.schiessen(w, mu);
    }
  }

  schiessen(w, mu) {
    const h = this.held;
    h.spiele(w.schuss, { voll: false, ein: 0.02, aus: 0.15, tempo: 1 });
    this.angriff = { art: 'schuss', t: 0, ende: w.schussEnde };
    this.ladeGesamt[w.name] = this.laden[w.name] = w.schussEnde + h.dauer(w.nachladen) / w.ladeTempo;
    const m = mu ? mu.getWorldPosition(V()) : this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.4);
    const ziel = this.zielpunkt();
    const r = ziel.punkt.clone().sub(m); const l = r.length(); r.normalize();
    const hit = this.strahl(m, r, l + 0.5);
    const end = m.clone().addScaledVector(r, hit ? hit.t : l);
    const gross = w.name === 'muskete';
    // Mündungsfeuer, Pulverrauch, Leuchtspur
    this.effekte.blitz(m.clone().addScaledVector(r, 0.12), '#ffd08a', gross ? 1.4 : 0.9, 0.08);
    this.effekte.blitz(m.clone().addScaledVector(r, 0.35), '#ff9a4a', gross ? 0.9 : 0.6, 0.06);
    this.effekte.funken(m, '#ffc06a', gross ? 10 : 6, 6, 0.25);
    this.effekte.rauch(m.clone().addScaledVector(r, 0.3), { n: gross ? 12 : 7, farbe: '#b3ada3', groesse: gross ? 0.6 : 0.45, dauer: 1.8, richtung: r, tempo: 0.8 });
    this.effekte.strahl(m.clone().addScaledVector(r, 0.4), end, '#ffe2b0', 0.04, 0.07, false);
    klang.schuss({ waffe: w.modell, pulver: gross });
    this.kam.nick = Math.min(0.85, this.kam.nick + w.rueck);
    this.effekte.wucht({ wackeln: gross ? 8 : 4 });
    if (hit?.info) {
      const krit = hit.info.teil === 'kopf';
      this.treffer(hit.info.puppe, krit ? w.schaden * 2 : w.schaden, { krit, punkt: end, richtung: r.clone().setY(0).normalize(), wucht: gross ? 0.9 : 0.6, art: 'schuss' });
      setTimeout(() => klang.einschlag({ krit }), 30 + end.distanceTo(m) * 3);
      this.stopp = krit ? 0.08 : 0.04;
    } else if (hit) {
      this.effekte.funken(end, '#d8c8a8', 8, 3, 0.35);
      this.effekte.rauch(end, { n: 4, farbe: '#b8b2a6', groesse: 0.35, dauer: 0.9 });
    }
  }

  // ---------- Zauber aus dem Buch (Magier) ----------
  // Linke Maus: Feuerkugel, gehalten: Feuerball aufladen. Rechte Maus: zielen (Kamera näher, ruhiger).
  // Q: Irrlicht-Kette (springt auf bis zu vier Ziele), E: Glutring um den Helden, F: Ulti Schwarzes Feuer (lädt sich durch Schaden auf).
  // Clips v2: Feuerkugel (Freigabe Bild 14), Feuerball Start, Halten, Wurf (Freigabe Bild 11), Glutring (Bild 23), Ulti (Riss 14, Ruck 88).
  // Geschosse fliegen aufs Fadenkreuz, haben eine Trefferkugel statt eines dünnen Strahls
  // und lenken leicht nach, wenn beim Abschuss ein Ziel unter dem Fadenkreuz lag.
  zauber(dt, w, links, rechts, gedrueckt, losgelassen, e) {
    const h = this.held;
    const hand = () => h.punkt('Middle1R') || this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.4);
    // Ladekugel vor der Hand (in Blickrichtung), damit man sie von hinten sieht
    const vorHand = () => { const v = 0.3 + 0.35 * this.ladung; return hand().add(V(Math.sin(this.steuerung.blick) * v, 0.12 + 0.2 * this.ladung, Math.cos(this.steuerung.blick) * v)); };
    const zb = this.zauberbild;
    const z = this.zauberNun;
    // Fähigkeiten (nur ohne laufenden Zauber)
    if (!z && e) {
      if (e.neu('KeyQ')) { if (this.cd.q <= 0) return this.zauberStart('kette'); this.zuFrueh('q'); }
      if (e.neu('KeyE')) { if (this.cd.e <= 0) return this.zauberStart('glut'); this.zuFrueh('e'); }
      // F: bricht sofort dort los, wo das Fadenkreuz hinzeigt (kein Zielkreis)
      if (e.neu('KeyF')) { if (this.ulti >= 1) return this.ultiStart(); this.zuFrueh('f'); }
    }
    if (z) {
      z.t += dt;
      if (z.art === 'ulti') {
        // Held steht fest und schaut zum Zielpunkt, der Clip schiebt ihn beim Ruck ein Stück zurück
        this.steuerung.mod.tempo = 0; this.steuerung.mod.blick = z.blick;
        this.wurzelSchub(z, h.clipZeit(z.clip), dt);
        if (z.t >= z.dauer) this.zauberNun = null;
        return;
      }
      this.blickNachKamera();
      this.steuerung.mod.tempo = z.art === 'lang' ? 0.4 : 0.55;
      this.kam.ziel = rechts ? 1 : z.art === 'kette' ? 0.8 : 0.6;
      if (z.art === 'lang' && z.phase === 'laden') {
        // Feuerball laden: die Kugel vor der Hand wächst von selbst mit (zauberbild.handFeuer, 1,2 s)
        this.ladung = Math.min(1, this.ladung + dt / 1.2);
        if (this.ladung >= 1 && !z.voll) { z.voll = true; this.effekte.wucht({ wackeln: 3 }); }
        if (!links) {
          z.phase = 'wurf'; z.t = 0;
          const d = h.spiele('Zauber_Feuerball_Wurf', { voll: true, ein: 0.06, aus: 0.25, tempo: 1.1 });
          z.frei = 11 / 30 / 1.1; z.dauer = d * 0.8; z.ladung = this.ladung;
          h.halte(w.haltung.name, w.haltung);
        }
        return;
      }
      if (!z.fertig && z.t >= z.frei) {
        z.fertig = true;
        if (z.hand) { z.hand.weg = true; z.hand = null; }
        const p = z.art === 'kurz' || z.art === 'lang' ? vorHand() : hand(), ziel = this.zielpunkt();
        const r = ziel.punkt.clone().sub(p).normalize();
        const lock = this.zielFuer(ziel);
        if (z.art === 'kurz') this.feuerkugel(p, r, { tempo: 36, groesse: 0.42, kugel: 0.24, radius: 1.8, schaden: 22, splash: 12, treff: 0.24, lock, ziel: ziel.punkt, schwere: 7 });
        else if (z.art === 'lang') {
          if (z.kugel) { z.kugel.weg = true; z.kugel = null; }
          const l = z.ladung;
          this.feuerkugel(p, r, { tempo: 26, groesse: 0.6 + l * 0.7, kugel: 0.12 + 0.33 * l, radius: 3 + l * 3.5, schaden: Math.round(30 + 55 * l), splash: Math.round(24 + 46 * l),
            krit: l >= 1, gross: true, treff: 0.35 + l * 0.4, lock, brand: 2.4 + l * 1.2, ziel: ziel.punkt, schwere: 9 });
        } else if (z.art === 'kette') this.irrlichtKette(p, ziel, lock);
        else if (z.art === 'glut') this.glutring();
      }
      if (z.t >= z.dauer) { this.zauberNun = null; this.ladung = 0; }
      return;
    }
    // Rechte Maus: zielen (Kamera rückt näher, Figur schaut in Blickrichtung)
    if (rechts) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = 0.55;
      this.kam.ziel = 1;
      h.halte(w.ziel, { schleife: true, voll: true, ein: 0.1 });
    } else h.halte(w.haltung.name, w.haltung);
    if (this.druck == null || this.abklingen > 0) return;
    if (links && this.druck >= HALTEN) {
      h.spiele('Zauber_Feuerball_Start', { voll: true, ein: 0.06, aus: 0.15 });
      h.halte('Zauber_Feuerball_Halten', { schleife: true, voll: true, ein: 0.12 });
      this.ladung = 0;
      this.zauberNun = { art: 'lang', phase: 'laden', t: 0, kugel: zb.handFeuer(vorHand(), { folgen: vorHand, radius: 0.45, wachsen: 1.2, saugen: true }) };
      this.druck = null;
    } else if (losgelassen && this.druck < HALTEN) {
      // Feuerkugel ab Bild 5 (Ausholen schon drin), Freigabe bei Bild 14
      const dauer = h.spiele('Zauber_Feuerkugel', { von: 5 / 30, voll: true, ein: 0.05, aus: 0.2, tempo: 1.3 });
      this.zauberNun = { art: 'kurz', t: 0, frei: 9 / 30 / 1.3, dauer: dauer * 0.75, hand: zb.handFeuer(vorHand(), { folgen: vorHand, radius: 0.19, wachsen: 0.22 }) };
      this.abklingen = 0.32;
    }
  }

  zauberStart(art) {
    const h = this.held, zb = this.zauberbild;
    const hand = () => (h.punkt('Middle1R') || this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.4)).add(V(Math.sin(this.steuerung.blick) * 0.2, 0.08, Math.cos(this.steuerung.blick) * 0.2));
    if (art === 'kette') {
      // schneller Wurf aus dem Feuerkugel-Clip (Freigabe Bild 14)
      const dauer = h.spiele('Zauber_Feuerkugel', { von: 5 / 30, voll: true, ein: 0.03, aus: 0.15, tempo: 1.4 });
      this.zauberNun = { art, t: 0, frei: 9 / 30 / 1.4, dauer: dauer * 0.7 };
      zb.handFeuer(hand(), { folgen: hand, art: 'irr', radius: 0.11, wachsen: 0.1, dauer: 0.25 });
      this.cd.q = CD.q;
    } else if (art === 'glut') {
      // Glutring: Buch hoch, Hand in den Boden (Bild 23), dann läuft der Ring los
      const dauer = h.spiele('Zauber_Glutring', { voll: true, ein: 0.05, aus: 0.25, tempo: 1.25 });
      this.zauberNun = { art, t: 0, frei: 23 / 30 / 1.25, dauer: dauer * 0.62 };
      this.cd.e = CD.e;
      zb.handFeuer(hand(), { folgen: hand, radius: 0.14, wachsen: 0.45, dauer: 0.6 });
    }
    this.druck = null;
  }
  zuFrueh(k) { this.wartet = { k, t: 0.35 }; }

  // Ziel unter dem Fadenkreuz (oder nahe daran), für Nachlenken und Kette
  zielFuer(ziel, kegel = 0.1, max = 45) {
    if (ziel.info?.puppe) return ziel.info.puppe;
    const k = this.kam.k, a = k.position;
    let best = null, bw = kegel;
    for (const t of this.puppen.liste) {
      const d = t.rumpf.clone().sub(a); const l = d.length();
      if (l > max) continue;
      const wkl = d.normalize().angleTo(ziel.richtung);
      if (wkl < bw && !this.strahl(a, d, l - 0.4, true)) { best = t; bw = wkl; }
    }
    return best;
  }

  feuerkugel(p, r, o) {
    const g = { ...o, p: p.clone(), pAlt: p.clone(), pz: p.clone(), v: r.clone().multiplyScalar(o.tempo), t: 0, spur: 0 };
    // Bogen: Abwurf etwas höher, so dass die Kugel trotz Schwere genau am Fadenkreuz ankommt (bis 45 m; weiter fällt sie ab)
    if (o.schwere && o.ziel) {
      const d = o.ziel.clone().sub(p), l = d.length(), t = Math.min(l, 45) / o.tempo;
      g.v.copy(d).normalize().multiplyScalar(o.tempo);
      g.v.y += 0.5 * o.schwere * t;
    }
    g.kern = this.zauberbild.geschoss(p, { folgen: () => g.pz, radius: o.kugel ?? 0.2, gross: !!o.gross });
    this.geschosse.push(g);
  }

  // Kugel-Abtastung entlang der Flugbahn (Trefferkugel mit Radius statt eines dünnen Strahls)
  formStrahl(a, r, max, radius) {
    this._kugeln ||= new Map();
    const k = Math.round(radius * 100);
    if (!this._kugeln.has(k)) this._kugeln.set(k, new R.Ball(k / 100));
    const h = this.welt.castShape({ x: a.x, y: a.y, z: a.z }, { x: 0, y: 0, z: 0, w: 1 }, { x: r.x, y: r.y, z: r.z }, this._kugeln.get(k), 0, max, true,
      undefined, undefined, this.kapsel.collider);
    if (!h) return null;
    const t = h.time_of_impact ?? h.timeOfImpact;
    return { t, info: this.puppen.handles.get(h.collider.handle, a.clone().addScaledVector(r, t + radius)) || null };
  }

  geschosseBild(dt) {
    for (const g of this.geschosse) {
      g.t += dt;
      g.pAlt.copy(g.p);
      // Nachlenken auf das Ziel, das beim Abschuss unter dem Fadenkreuz lag
      if (g.lock && !g.lock.tot) {
        const soll = g.lock.rumpf.clone().sub(g.p).normalize(), ist = g.v.clone().normalize();
        const wkl = ist.angleTo(soll), max = (g.gross ? 1.6 : 2.4) * dt;
        if (wkl > 1e-4 && wkl < 1.3) { const q = new T.Quaternion().setFromUnitVectors(ist, soll); q.slerp(new T.Quaternion(), 1 - Math.min(1, max / wkl)); g.v.applyQuaternion(q); }
      }
      if (g.schwere) g.v.y -= g.schwere * dt;
      const schritt = g.v.length() * dt, r = g.v.clone().normalize();
      const hit = this.formStrahl(g.p, r, schritt + 0.05, g.treff || 0.2);
      if (hit) {
        const end = g.p.clone().addScaledVector(r, hit.t + (g.treff || 0) * 0.5);
        this.explosion(end, g, hit.info, r);
        g.weg = true;
      } else g.p.addScaledVector(r, schritt);
      if (g.t > 4) g.weg = true;
      // Spur (Funken, Rauch) zeichnet zauberbild.geschoss
      if (g.weg) g.kern.weg = true;
    }
    this.geschosse = this.geschosse.filter(g => !g.weg);
  }

  // Bodenpunkt unter p (nur Welt), sonst null
  boden(p, tief = 4) {
    const h = this.strahl(p.clone().setY(p.y + 0.3), V(0, -1, 0), tief + 0.3, true);
    return h ? p.clone().setY(p.y + 0.3 - h.t) : null;
  }

  explosion(p, g, info, r) {
    const rad = g.radius, gross = !!g.gross;
    // Echtes Feuer: Explosion als Volumen, Funken, Rauch, Brandfleck; beim Feuerball Rauchsäule, Staubring und Bodenfeuer
    const b = this.boden(p, Math.max(rad, 3));
    this.zauberbild.einschlag(p, r, { gross, radius: rad, boden: b, brand: g.brand || 0 });
    this.effekte.wucht({ wackeln: gross ? 14 : 4 });
    if (g.krit) this.beiEinschlag?.(1);
    // Brand am Boden (Feuerball): Flammen, die eine Weile Schaden machen
    if (g.brand && b) this.braende.push({ p: b, r: rad * 0.65, t: 0, dauer: g.brand, tick: 0.25 });
    // Direkter Treffer
    const direkt = info?.puppe;
    if (direkt) {
      const krit = !!g.krit || info.teil === 'kopf';
      this.treffer(direkt, Math.round(info.teil === 'kopf' ? g.schaden * 1.5 : g.schaden), { krit, punkt: p, richtung: r.clone().setY(0).normalize(), wucht: gross ? 1 : 0.6, art: 'zauber' });
      this.stopp = gross ? 0.1 : 0.04;
    }
    // Druckwelle: alle anderen in Reichweite mit freier Sicht, am Rand noch gut die Hälfte
    for (const pu of this.puppen.liste) {
      if (pu === direkt) continue;
      const d = Math.min(pu.rumpf.distanceTo(p), pu.p.distanceTo(p));
      if (d > rad + 0.4) continue;
      const zu = pu.rumpf.clone().sub(p); const l = zu.length(); zu.normalize();
      if (l > 0.4 && this.strahl(p.clone().addScaledVector(zu, 0.05), zu, l - 0.35, true)) continue;
      const fall = klemm(1 - d / (rad + 0.4), gross ? 0.5 : 0.3, 1);
      this.treffer(pu, Math.round(g.splash * fall), { krit: !!g.krit, punkt: pu.rumpf.clone().addScaledVector(zu, -0.3), richtung: zu.clone().setY(0).normalize(), wucht: 0.5 * fall + (gross ? 0.4 : 0), art: 'zauber' });
    }
  }

  // Brände am Boden: Flammen und alle halbe Sekunde Schaden für jeden darin
  braendeBild(dt) {
    for (const b of this.braende) {
      b.t += dt; b.tick -= dt;
      if (b.tick <= 0) {
        b.tick = 0.5;
        for (const t of this.puppen.liste) {
          if (Math.hypot(t.p.x - b.p.x, t.p.z - b.p.z) < b.r + 0.3 && Math.abs(t.p.y - b.p.y) < 1.2) this.treffer(t, 6, { punkt: t.rumpf.clone(), wucht: 0.05, art: 'brand' });
        }
      }
    }
    this.braende = this.braende.filter(b => b.t < b.dauer);
  }

  // Q: Irrlicht-Kette. Erstes Ziel unter dem Fadenkreuz (oder nahe daran), dann springt sie zum nächsten in 7 m, bis zu viermal.
  irrlichtKette(p, ziel, lock) {
    const punkte = [p.clone()];
    let jetzt = lock || this.zielFuer(ziel, 0.3, 32);
    const getroffen = [];
    let schaden = 38;
    while (jetzt && getroffen.length < 4) {
      getroffen.push(jetzt);
      punkte.push(jetzt.rumpf.clone());
      const von = jetzt;
      jetzt = this.puppen.liste.filter(t => !getroffen.includes(t) && t.rumpf.distanceTo(von.rumpf) < 7 && !this.strahl(von.rumpf, t.rumpf.clone().sub(von.rumpf).normalize(), t.rumpf.distanceTo(von.rumpf) - 0.4, true))
        .sort((a, b) => a.rumpf.distanceTo(von.rumpf) - b.rumpf.distanceTo(von.rumpf))[0] || null;
    }
    if (!getroffen.length) {
      const r = ziel.punkt.clone().sub(p); const l = Math.min(30, r.length()); r.normalize();
      const hit = this.strahl(p, r, l, true);
      punkte.push(p.clone().addScaledVector(r, hit ? hit.t : l));
    }
    // Blitz springt von Ziel zu Ziel, grüner Einschlag, danach kreist an jedem ein Irrlicht
    this.zauberbild.kette(punkte, { ziele: getroffen.map(t => ({ folgen: () => t.rumpf })) });
    getroffen.forEach((t, i) => {
      const r = t.rumpf.clone().sub(punkte[i]).setY(0).normalize();
      this.treffer(t, Math.round(schaden), { punkt: t.rumpf.clone(), richtung: r, wucht: 0.55, art: 'zauber' });
      schaden *= 0.8;
    });
    this.effekte.wucht({ wackeln: 4 });
    this.stopp = getroffen.length ? 0.05 : 0;
  }

  // E: Glutring. Feuerwelle um den Helden (6 m), Schaden nimmt nach außen ab, stößt weg und lässt taumeln.
  glutring() {
    const f = this.steuerung.fuss.clone(), R6 = 6;
    this.zauberbild.glutring(f, { radius: R6 });
    this.effekte.wucht({ wackeln: 10 });
    for (const t of this.puppen.liste) {
      const d = Math.hypot(t.p.x - f.x, t.p.z - f.z);
      if (d > R6 + 0.3 || Math.abs(t.p.y - f.y) > 2) continue;
      const r = V(t.p.x - f.x, 0, t.p.z - f.z).normalize();
      this.treffer(t, Math.round(45 * (1 - 0.4 * d / R6)), { punkt: t.rumpf.clone().addScaledVector(r, -0.3), richtung: r, wucht: 1.0, art: 'zauber' });
    }
    this.stopp = 0.06;
  }

  // ---------- F: Ulti „Schwarzes Feuer“ ----------
  // Sofort am Fadenkreuz: Boden dort (höchstens ULTI.reich m weit, Gegner unter dem Fadenkreuz rasten ein), kein Zielkreis.
  // Die Welt friert ein (Riss im Clip), die Kamera fährt um den Helden, jeder Gegner im Umkreis bekommt eine glühende Kerbe,
  // beim Ruck bricht es am Zielpunkt los: Druckwelle, Säule aus schwarzem Feuer, jede Kerbe explodiert, wenn die Welle ankommt.
  ultiPunkt() {
    const s = this.steuerung.fuss, ziel = this.zielpunkt(ULTI.reich + 60);
    const t = this.zielFuer(ziel, 0.08, ULTI.reich + 4);
    const p = t ? t.p.clone() : ziel.punkt;
    const r = V(p.x - s.x, 0, p.z - s.z), l = r.length();
    if (l > 1e-3) r.divideScalar(l); else r.set(Math.sin(this.steuerung.blick), 0, Math.cos(this.steuerung.blick));
    // Gegner: genau dort. Boden oder Wand: etwas davor. Himmel oder zu weit: am Rand der Reichweite.
    const d = Math.max(ULTI.nah, Math.min(ULTI.reich, t ? l : ziel.traf ? l - 0.5 : ULTI.reich));
    const q = V(s.x + r.x * d, 0, s.z + r.z * d);
    // Von dort nach unten suchen, Start knapp über dem Blickstrahl (höchstens 10 m über dem Helden)
    const c = this.kam.k.position, rh = Math.hypot(ziel.richtung.x, ziel.richtung.z);
    let y = c.y + (rh > 1e-3 ? ziel.richtung.y * Math.hypot(q.x - c.x, q.z - c.z) / rh : 0);
    if (t) y = Math.max(y, p.y + 0.5);
    y = Math.min(Math.max(y, s.y - 4), s.y + 10) + 1;
    return this.boden(q.setY(y), 30);
  }

  ultiStart() {
    const h = this.held, s = this.steuerung, U = ULTI;
    const mitte = this.ultiPunkt() || s.fuss.clone();
    const ab = t => Math.hypot(t.p.x - mitte.x, t.p.z - mitte.z);
    const ziele = this.puppen.liste.filter(t => !t.tot && ab(t) < U.r && Math.abs(t.p.y - mitte.y) < 3).sort((a, b) => ab(a) - ab(b));
    const weit = Math.hypot(mitte.x - s.fuss.x, mitte.z - s.fuss.z);
    const blick = weit > 0.5 ? Math.atan2(mitte.x - s.fuss.x, mitte.z - s.fuss.z) : s.blick;
    // viele Ziele: Kerben enger setzen, damit alle vor der Entladung glühen
    const kerbeAb = Math.min(U.kerbeAb, (U.los - 0.3 - U.kerbe) / Math.max(1, ziele.length - 1));
    const dauer = h.spiele('Zauber_Ulti', { voll: true, ein: 0.08, aus: 0.35, tempo: U.tempo });
    this.zauberNun = { art: 'ulti', t: 0, dauer: Math.max(U.los + 0.4, dauer - 0.3), clip: 'Zauber_Ulti', blick, wz: null };
    this.zauberbild.ulti(mitte, { held: { folgen: () => s.fuss }, ziele: ziele.map(t => ({ folgen: () => t.rumpf })), r: U.r,
      frost: U.frost, kerbe: U.kerbe, kerbeAb, los: U.los, welle: U.welle });
    // Treffer, sobald die Welle ankommt (wie die Explosion der Kerbe im Bild)
    const treffer = ziele.map((t, i) => ({ t: U.los + ab(t) / U.welle + i * 0.05, puppe: t, d: ab(t) }));
    this.ultiNun = { t: 0, mitte, blick, weit, treffer, kino: false, los: false };
    this.ulti = 0;
    this.druck = null;
    this.held.zielKorrektur && (this.held.zielKorrektur.an = false);
  }

  // je Schritt (echte Zeit): Einfrieren, Kamerafahrt, Entladung, Treffer
  ultiBild(dt) {
    const u = this.ultiNun; if (!u) return;
    const U = ULTI;
    u.t += dt;
    this.gefroren = u.t >= U.frost && u.t < U.los;
    this.frost = u.t < U.los ? glatt((u.t - U.frost) / 0.16) : 1 - glatt((u.t - U.los) / 0.12);
    if (!u.kino && u.t >= U.frost) { u.kino = true; this.kam.kinoStart(this.ultiFahrt(u), () => ({ p: this.steuerung.fuss, blick: u.blick })); }
    if (!u.los && u.t >= U.los) { u.los = true; this.stopp = 0; this.beiEinschlag?.(2); this.effekte.wucht({ wackeln: 22 }); }
    const RA = U.r + 1;
    for (const z of u.treffer) {
      if (z.erledigt || u.t < z.t) continue;
      z.erledigt = true;
      const t = z.puppe; if (t.tot) continue;
      const r = V(t.p.x - u.mitte.x, 0, t.p.z - u.mitte.z); if (r.lengthSq() < 1e-4) r.set(0, 0, 1); r.normalize();
      this.treffer(t, Math.round(120 * (1 - 0.5 * z.d / RA)), { krit: z.d < 3, punkt: t.rumpf.clone(), richtung: r, wucht: 1.2, art: 'zauber' });
    }
    if (u.t > U.los + 1.2 && u.treffer.every(z => z.erledigt)) { this.ultiNun = null; this.gefroren = false; this.frost = 0; }
  }

  // Kamerafahrt ab dem Einfrieren (Punkte im Rahmen des Helden: x links, y hoch, z vorn): vorne um ihn herum,
  // über die Schulter zu den Kerben, kurz vor dem Ruck Schnitt nach hinten oben mit Blick auf den Zielpunkt
  ultiFahrt(u) {
    const d = ULTI.los - ULTI.frost, my = u.mitte.y - this.steuerung.fuss.y, w = Math.max(4, u.weit);
    const A = [-1.7, 1.0, 2.3], B = [1.6, 1.15, 1.9], C = [1.1, 2.0, -1.7], D = [-0.7, 2.6, -4.0];
    const vorn = [0.1, 1.0 + my * 0.4, Math.min(10, w)], ziel = [0, my + 0.8, w];
    return [[0, A, [0, 1.3, 0]], [d * 0.42, B, [0, 1.4, 0]], [d * 0.78, C, vorn], [d - 0.1, C, vorn, 'halten'], [d - 0.08, D, ziel, 'halten'], [d + 1.5, D, ziel]];
  }

  // Für die Anzeige: Waffen der Klasse (Nachladen 0..1 übrig), Ladung, Fähigkeiten des Magiers
  stand() {
    const w = this.waffe, magier = w.art === 'zauber';
    return {
      klasse: this.klasse, wahl: this.erlaubt.indexOf(this.wahl), ladung: this.ladung, platz: false,
      waffen: this.erlaubt.map(i => WAFFEN[i]).map(x => ({ titel: x.titel, hinweis: x.hinweis, laden: this.laden[x.name] ? this.laden[x.name] / (this.ladeGesamt[x.name] || 1) : 0 })),
      faehig: magier ? [
        { k: 'q', taste: 'Q', titel: 'Irrlicht-Kette', rest: this.cd.q, max: CD.q, zeichen: 'kette' },
        { k: 'e', taste: 'E', titel: 'Glutring', rest: this.cd.e, max: CD.e, zeichen: 'glut' },
        { k: 'f', taste: 'F', titel: 'Schwarzes Feuer', ladung: this.ulti, zeichen: 'schlund', ulti: true },
      ] : null,
      wartet: this.wartet?.k || null,
    };
  }
}
