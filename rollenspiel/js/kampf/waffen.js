// Waffen und Zauber auf dem Testgelände (Tasten 1 bis 5): Schwert, Hammer, Pistole, Muskete, Zauberbuch.
// Linke Maus greift an (gehalten: schwer oder aufladen), rechte Maus zielt. Geschosse und Strahlen prüfen die Sichtlinie
// gegen die Welt (Rapier-Strahl), Kopftreffer und volle Ladung sind kritisch. Keine Würfel: Schaden kommt aus Waffe und Ladung.
import * as T from 'drei';
import { R } from '../physik.js?v=n0.10';
import * as klang from '../../../js/klang.js?v=2.13.1';

const MODELLE = new URL('../../../modelle/waffen/', import.meta.url).href;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const HALTEN = 0.22;   // so lange gedrückt = schwerer Angriff oder Aufladen
const STOPP = 0.08;    // Tempo während des Treffer-Stopps

export const WAFFEN = [
  // Nahkampf-Clips aus Blender (Schwert_Hieb, Hammer_Schlag): beide beginnen und enden in der Garde, die als Haltung oben liegt.
  // lauf: Anteil der Haltung beim Laufen (Schwert: beim Laufen schwingt der Arm frei, der Hammer bleibt in beiden Händen)
  { name: 'schwert', titel: 'Schwert', modell: 'schwert', rahmen: 'R', art: 'nah', farbe: '#fff6e6', klinge: [0.35, 0.88],
    gang: { stand: 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' }, haltung: { name: 'Schwert_Hieb', zeit: 0, lauf: 0 },
    hinweis: 'Linke Maus: Hieb, mehrmals: Folge · halten: aufladen, starker Hieb' },
  { name: 'hammer', titel: 'Hammer', modell: 'dampfhammer', rahmen: 'R', art: 'nah', farbe: '#ffb070', klinge: [0.55, 0.8],
    gang: { stand: 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' }, haltung: { name: 'Hammer_Schlag', zeit: 0, lauf: 1 },
    hinweis: 'Linke Maus: Schlag · halten: aufladen, loslassen: Wuchtschlag mit Druckwelle' },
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
  { name: 'buch', titel: 'Zauberbuch', modell: 'zauberbuch', rahmen: 'L', art: 'zauber',
    gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Run' }, haltung: { name: 'Zauber_Bereit', schleife: true }, ziel: 'Zauber_Zielen',
    hinweis: 'Linke Maus: Feuerkugel · halten: Feuerball · rechte Maus: zielen · Q Irrlicht-Kette · E Glutring · F Schlund setzen' },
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
// Schlund: wird mit F als Fläche am Boden gesetzt (höchstens reich m vom Helden), wirkt im Umkreis r
const SCHLUND = { reich: 32, r: 10, nah: 2 };

// Nahkampf: Clip, Abschnitt, Tempo, Kontakte (Clip-Sekunden), Reichweite, halber Bogen (rad)
// Kontakte an der Klingenspitze gemessen: Schwert_Hieb vorn mittig in Bild 12, Hammer_Schlag in Bild 23
export const ANGRIFFE = {
  schwert: [
    { clip: 'Schwert_Hieb', von: 0, bis: 1.2, tempo: 1.25, kontakte: [{ t: 0.4, schaden: 17 }], reichweite: 2.1, bogen: 1.0 },
    { clip: 'Sword_Slash', von: 0.1, bis: 0.8, tempo: 1.15, kontakte: [{ t: 0.32, schaden: 15 }], reichweite: 2.1, bogen: 1.0 },
  ],
};
// Aufladen: Ausholen bis halt und dort halten; loslassen spielt bis zum Ende weiter. Leicht = nicht aufgeladen (Hammer).
const LADEN = {
  schwert: { clip: 'Schwert_Hieb', halt: 8 / 30, kontakt: 0.4, bis: 1.2, spitze: 0.82, glut: '#ffd08a',
    schaden: l => Math.round(22 + 34 * l), wucht: l => 0.6 + 0.4 * l, flaeche: () => 0, tempo: 1.15, reichweite: 2.2, bogen: 1.0 },
  hammer: { clip: 'Hammer_Schlag', halt: 18 / 30, kontakt: 23 / 30, bis: 56 / 30, spitze: 0.7, glut: '#ff8a3c',
    schaden: l => l > 0 ? Math.round(32 + 46 * l) : 26, wucht: l => 0.6 + l * 0.6, flaeche: l => l >= 0.4 ? 1.6 + l * 1.6 : 0,
    tempo: 1.15, tempoLeicht: 1.4, reichweite: 2.4, bogen: 1.15 },
};

export class Waffen {
  constructor({ held, steuerung, kam, welt, kapsel, effekte, gezeichnet, puppen, zahlen }) {
    Object.assign(this, { held, steuerung, kam, welt, kapsel, effekte, gezeichnet, puppen, zahlen });
    this.cd = { q: 0, e: 0 };
    this.ulti = 1;            // zum Ausprobieren voll; danach durch Schaden
    this.braende = [];
    this.schlunde = [];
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
    this.platz = null;        // Schlund wird gerade gesetzt (Kreis am Boden folgt dem Fadenkreuz)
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
    this.schweif = this.effekte.schweif('#ffffff', 14);
    this.waehlen(this.erlaubt[0], true);
  }

  // Klasse: legt fest, welche Waffen in der Leiste liegen (Tasten 1, 2, … der Reihe nach)
  klasseSetzen(k) {
    if (!KLASSEN[k]) return;
    if (this.zauberNun?.kugel) this.zauberNun.kugel.weg = true;
    this.angriff = null; this.zauberNun = null; this.held.einmalStop(); this.schweif && (this.schweif.an = false);
    this.platzEnde();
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
    this.platzEnde();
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
    if (this.zauberNun?.art !== 'schlund' && !this.schlunde.length) this.ulti = Math.min(1, this.ulti + schaden / ULTI_SCHADEN);
    this.effekte.splitter(p, { n: 8 + Math.round(wucht * 10), farbe: '#cdb47c', tempo: 2.5 + wucht * 3, richtung });
    if (art === 'hieb') this.effekte.funken(p, krit ? '#ffb27a' : '#ffe0b0', 8 + Math.round(wucht * 8), 4 + wucht * 3, 0.4);
    if (krit) this.effekte.blitz(p, '#ff5a3c', 1.5, 0.18);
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

    this.geschosseBild(dt);
    this.braendeBild(dtA);
    this.schlundeBild(dtA);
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
  nahkampf(dt, w, links, gedrueckt, losgelassen) {
    const h = this.held, an = this.angriff;
    if (an) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = an.lauf ?? 0.3;
      if (an.laden) return this.aufladen(dt, w, an, links);
      an.t += dt;
      const ct = h.clipZeit(an.clip);
      if (losgelassen && this.druck != null && this.druck < HALTEN) this.puffer = 0.45;
      // Ausfallschritt bis kurz vor dem ersten Kontakt, außer eine Puppe steht schon in Reichweite
      const erster = an.kontakte.find(k => !k.erledigt);
      if (erster && ct != null && ct > erster.t - 0.32 && ct < erster.t - 0.02) {
        const nah = this.puppen.imBogen(this.steuerung.fuss, this.steuerung.blick, 1.35, 0.8).length > 0;
        if (!nah) this.steuerung.mod.schub = an.schub ?? 2.6;
      }
      // Schweif rund um die Kontakte
      this.schweif.an = ct != null && an.kontakte.some(k => ct > k.t - 0.2 && ct < k.t + 0.08);
      for (const k of an.kontakte) {
        if (k.erledigt || ct == null || ct < k.t) continue;
        k.erledigt = true;
        this.nahTreffer(w, an, k);
      }
      // Nach dem letzten Kontakt bricht ein neuer Klick den Rest ab und der nächste Hieb folgt
      const letzter = an.kontakte[an.kontakte.length - 1];
      const frei = letzter.erledigt && ct != null && ct > letzter.t + 0.1;
      if (frei && this.puffer > 0 && w.name === 'schwert') { this.angriff = null; this.schweif.an = false; this.puffer = 0; this.schwertHieb(true); return; }
      if (an.t >= an.ende) { this.angriff = null; this.schweif.an = false; this.folgeZeit = 0.35; }
      return;
    }
    if (w.name === 'hammer') {
      // Hammer: Ausholen beginnt sofort beim Drücken; kurz = Schlag, gehalten = aufladen
      if (gedrueckt) this.ausholen(LADEN.hammer, 0);
      return;
    }
    // Schwert: kurz geklickt = Hieb (abwechselnd zwei Hiebe), gehalten = aufladen
    if (this.druck != null && links && this.druck >= HALTEN) {
      this.ausholen(LADEN.schwert, HALTEN);
      this.druck = null;
      return;
    }
    if (losgelassen && this.druck != null && this.druck < HALTEN) this.schwertHieb(false);
  }

  // kette: direkt aus dem vorigen Hieb heraus; sonst nur Folge, wenn der letzte Hieb gerade erst endete
  schwertHieb(kette) {
    if (!kette && this.folgeZeit <= 0) this.folge = 0;
    const liste = ANGRIFFE.schwert;
    const def = liste[this.folge % liste.length];
    this.folge++;
    this.nahStart(def, 0.3);
  }

  nahStart(def, lauf) {
    // weich überblenden: der nächste Hieb fließt aus dem vorigen heraus
    const dauer = this.held.spiele(def.clip, { von: def.von, bis: def.bis, tempo: def.tempo, ein: 0.11, aus: 0.3 });
    this.angriff = { ...def, kontakte: def.kontakte.map(k => ({ ...k })), t: 0, ende: dauer, lauf };
    setTimeout(() => klang.daneben(), Math.max(0, (def.kontakte[0].t - def.von) / def.tempo * 1000 - 120));
  }

  // Ausholen bis zum Haltebild; vorher: wie lange schon gedrückt (zählt zum Aufladen)
  ausholen(def, vorher) {
    this.held.spiele(def.clip, { von: 0, bis: def.halt, tempo: 1.1, halten: true, ein: 0.08 });
    this.ladung = 0;
    this.angriff = { laden: true, def, clip: def.clip, t: vorher, glut: null, kontakte: [], lauf: 0.35 };
  }

  aufladen(dt, w, an, links) {
    const h = this.held, def = an.def;
    an.t += dt;
    const kopf = h.waffen[w.name]?.obj.localToWorld(V(0, 0, def.spitze));
    if (an.t > HALTEN) {
      if (!an.glut) { an.glut = this.effekte.glut(def.glut); klang.laden(); }
      this.ladung = Math.min(1, this.ladung + dt / 1.1);
      if (kopf) { an.glut.position.copy(kopf); an.glut.userData.groesse(0.1 + this.ladung * 0.45 + Math.sin(an.t * 30) * 0.02 * this.ladung); }
      if (kopf && Math.random() < dt * 25 * this.ladung) this.effekte.funken(kopf, def.glut, 1, 1.6, 0.35);
      if (this.ladung >= 1 && !an.voll) { an.voll = true; if (kopf) this.effekte.blitz(kopf, '#ffc890', 1.4, 0.2); this.effekte.wucht({ wackeln: 3 }); }
    }
    if (links) return;
    // Loslassen: Schlag (kurz) oder aufgeladener Schlag; noch nicht ganz ausgeholt? weiter läuft ab der jetzigen Stelle
    const l = an.t > HALTEN ? this.ladung : 0;
    an.laden = false;
    if (an.glut) { this.effekte.weg(an.glut); an.glut = null; }
    const tempo = l > 0 ? def.tempo : (def.tempoLeicht || def.tempo);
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
      this.effekte.ring(vorn, '#ff8a3c', flaeche + 0.6, 0.5);
      this.effekte.ring(vorn, '#ffd9a0', (flaeche + 0.6) * 0.6, 0.3);
      this.effekte.blitz(vorn.clone().setY(vorn.y + 0.3), '#ffc890', 2.6, 0.2);
      this.effekte.rauch(vorn, { n: 10, farbe: '#8e887e', groesse: 0.9, dauer: 1.4, tempo: 2.4 });
      this.effekte.splitter(vorn, { n: 18, farbe: '#9a9a96', tempo: 5, groesse: 0.09 });
      this.effekte.funken(vorn, '#ffb15a', 22, 7, 0.6);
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
    this.stopp = k.krit ? 0.14 : schwer ? 0.1 : 0.06;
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
    h.halte(zielt || (laedt && rechts) ? w.ziel : w.haltung.name, zielt || (laedt && rechts) ? { schleife: true, voll: true, ein: 0.1 } : w.haltung);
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
  // Q: Irrlicht-Kette (springt auf bis zu vier Ziele), E: Glutring um den Helden, F: Schlund (Ulti, lädt sich durch Schaden auf).
  // Geschosse fliegen gerade aufs Fadenkreuz (kein Absinken), haben eine Trefferkugel statt eines dünnen Strahls
  // und lenken leicht nach, wenn beim Abschuss ein Ziel unter dem Fadenkreuz lag.
  zauber(dt, w, links, rechts, gedrueckt, losgelassen, e) {
    const h = this.held, gz = this.gezeichnet;
    const hand = () => h.punkt('Middle1R') || this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.4);
    // Ladekugel vor der Hand (in Blickrichtung), damit man sie von hinten sieht
    const vorHand = () => hand().add(V(Math.sin(this.steuerung.blick) * 0.3, 0.12, Math.cos(this.steuerung.blick) * 0.3));
    const z = this.zauberNun;
    // Fähigkeiten (nur ohne laufenden Zauber)
    if (!z && e) {
      if (e.neu('KeyQ')) { if (this.cd.q <= 0) { this.platzEnde(); return this.zauberStart('kette'); } this.zuFrueh('q'); }
      if (e.neu('KeyE')) { if (this.cd.e <= 0) { this.platzEnde(); return this.zauberStart('glut'); } this.zuFrueh('e'); }
      // F: erst Fläche zeigen, zweites F oder linke Maus setzt den Schlund, rechte Maus bricht ab
      if (e.neu('KeyF')) {
        if (this.platz) return this.platzSetzen();
        if (this.ulti >= 1) this.platzStart(); else this.zuFrueh('f');
      }
      if (this.platz) {
        if (gedrueckt) return this.platzSetzen();
        if (e.neu('Maus2')) this.platzEnde();
        else {
          this.platzBild(dt);
          this.blickNachKamera();
          this.steuerung.mod.tempo = 0.8;
          this.kam.ziel = 0.35;
          h.halte(w.ziel, { schleife: true, voll: true, ein: 0.12 });
          return;
        }
      }
    }
    if (z) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = z.art === 'lang' || z.art === 'schlund' ? 0.4 : 0.55;
      this.kam.ziel = rechts ? 1 : z.art === 'kette' ? 0.8 : 0.6;
      z.t += dt;
      if (z.art === 'lang' && z.phase === 'laden') {
        this.ladung = Math.min(1, this.ladung + dt / 1.2);
        const p = vorHand();
        z.kugel.gr = 0.3 + this.ladung * 0.6 + Math.sin(z.t * 22) * 0.03;
        z.kugel.p.copy(p);
        if (Math.random() < dt * 16) gz.flamme(p.clone().add(V((Math.random() - 0.5) * 0.25, -0.15, (Math.random() - 0.5) * 0.25)), { hoehe: 0.35 + this.ladung * 0.45, dauer: 0.45 });
        if (Math.random() < dt * 30 * this.ladung) this.effekte.funken(p, '#ffb15a', 1, 1.5, 0.35);
        if (this.ladung >= 1 && !z.voll) { z.voll = true; gz.ring(p.clone().setY(this.steuerung.fuss.y), { von: 0.4, bis: 1.6, dauer: 0.3, dicke: 0.2 }); this.effekte.wucht({ wackeln: 3 }); }
        if (!links) {
          z.phase = 'wurf'; z.t = 0;
          z.dauer = h.spiele('Zauber_Lang_Ende', { voll: true, ein: 0.05, aus: 0.25 }) * 0.85;
          h.halte(w.haltung.name, w.haltung);
          z.frei = 0.3; z.ladung = this.ladung;
        }
        return;
      }
      if (z.art === 'lang' && z.kugel) z.kugel.p.copy(vorHand());
      if (!z.fertig && z.t >= z.frei) {
        z.fertig = true;
        const p = hand(), ziel = this.zielpunkt();
        const r = ziel.punkt.clone().sub(p).normalize();
        const lock = this.zielFuer(ziel);
        if (z.art === 'kurz') this.feuerkugel(p, r, { tempo: 36, groesse: 0.42, radius: 1.8, schaden: 22, splash: 12, treff: 0.24, lock, ziel: ziel.punkt, schwere: 7 });
        else if (z.art === 'lang') {
          if (z.kugel) { z.kugel.weg = true; z.kugel = null; }
          const l = z.ladung;
          this.feuerkugel(p, r, { tempo: 26, groesse: 0.6 + l * 0.7, radius: 3 + l * 3.5, schaden: Math.round(30 + 55 * l), splash: Math.round(24 + 46 * l),
            krit: l >= 1, gross: true, treff: 0.35 + l * 0.4, lock, brand: 2.4 + l * 1.2, ziel: ziel.punkt, schwere: 9 });
        } else if (z.art === 'kette') this.irrlichtKette(p, ziel, lock);
        else if (z.art === 'glut') this.glutring();
        else if (z.art === 'schlund') this.schlundOeffnen(z.punkt);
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
      h.spiele('Zauber_Lang_Start', { voll: true, ein: 0.06, aus: 0.15 });
      h.halte('Zauber_Lang_Halten', { schleife: true, voll: true, ein: 0.1 });
      this.ladung = 0;
      this.zauberNun = { art: 'lang', phase: 'laden', t: 0, kugel: gz.scheibe(vorHand(), { groesse: 0.3, dauer: Infinity, art: 'feuer', hitze: 1 }) };
      klang.laden();
      this.druck = null;
    } else if (losgelassen && this.druck < HALTEN) {
      const dauer = h.spiele('Zauber_Kurz', { voll: true, ein: 0.05, aus: 0.2, tempo: 1.25 });
      this.zauberNun = { art: 'kurz', t: 0, frei: 0.333 / 1.25, dauer: dauer * 0.75 };
      this.abklingen = 0.32;
    }
  }

  zauberStart(art, punkt = null) {
    const h = this.held;
    if (art === 'kette') {
      const dauer = h.spiele('Zauber_Gezielt', { voll: true, ein: 0.03, aus: 0.15 });
      this.zauberNun = { art, t: 0, frei: 0.07, dauer: dauer * 0.7 };
      this.cd.q = CD.q;
    } else if (art === 'glut') {
      const dauer = h.spiele('Zauber_Kurz', { voll: true, ein: 0.04, aus: 0.2, tempo: 1.1 });
      this.zauberNun = { art, t: 0, frei: 0.3, dauer: dauer * 0.8 };
      this.cd.e = CD.e;
      // Ducken vor dem Ausbruch: Glut sammelt sich am Boden
      const f = this.steuerung.fuss;
      this.gezeichnet.ring(f, { von: 1.6, bis: 0.4, dauer: 0.28, dicke: 0.22 });
    } else if (art === 'schlund') {
      h.spiele('Zauber_Lang_Start', { voll: true, ein: 0.05, aus: 0.15 });
      const dauer = 0.55 + h.dauer('Zauber_Lang_Ende') * 0.6;
      setTimeout(() => this.held.spiele('Zauber_Lang_Ende', { voll: true, ein: 0.06, aus: 0.3 }), 380);
      this.zauberNun = { art, t: 0, frei: 0.5, dauer, punkt };
      this.ulti = 0;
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
    const gz = this.gezeichnet;
    const g = { ...o, p: p.clone(), pAlt: p.clone(), pz: p.clone(), v: r.clone().multiplyScalar(o.tempo), t: 0, spur: 0 };
    // Bogen: Abwurf etwas höher, so dass die Kugel trotz Schwere genau am Fadenkreuz ankommt (bis 45 m; weiter fällt sie ab)
    if (o.schwere && o.ziel) {
      const d = o.ziel.clone().sub(p), l = d.length(), t = Math.min(l, 45) / o.tempo;
      g.v.copy(d).normalize().multiplyScalar(o.tempo);
      g.v.y += 0.5 * o.schwere * t;
    }
    g.kern = gz.scheibe(p, { groesse: o.groesse * 1.5, dauer: Infinity, art: 'feuer', hitze: 1, folgen: () => g.pz });
    this.geschosse.push(g);
    gz.scheibe(p, { groesse: o.gross ? 1.1 : 0.6, dauer: 0.16, art: 'feuer', wachsen: 1.6 });
    klang.geschoss();
    if (o.gross) klang.feuersaeule();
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
    const gz = this.gezeichnet;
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
      // Spur: kleine Feuerballen, die zurückbleiben und vergehen; beim Feuerball auch Flammenzungen
      g.spur -= dt;
      if (g.spur <= 0 && !g.weg) {
        g.spur = 1 / 60;
        // Schweif: Feuerballen, die zurückbleiben, kleiner werden und von Gelb über Orange zu Karmesin abkühlen
        gz.scheibe(g.p.clone().add(V((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12)),
          { groesse: g.groesse * (1.1 + Math.random() * 0.4), dauer: g.gross ? 0.38 : 0.24, art: 'feuer', hitze: 0.75, wachsen: 0.25, v: V(0, 0.5, 0), bremsen: 1 });
        if (g.gross && Math.random() < 0.5) gz.flamme(g.p.clone().setY(g.p.y - g.groesse * 0.4), { hoehe: g.groesse * 1.6, dauer: 0.3, ein: 0.1, aus: 0.5 });
        if (Math.random() < 0.6) this.effekte.funken(g.p, '#ffcf7a', 1, 1.5, 0.4);
      }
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
    const rad = g.radius, gz = this.gezeichnet, gross = !!g.gross;
    // Gezeichneter Ausbruch: heller Kern, Feuerballen nach außen, Ring am Boden, Flammen, Rauch
    gz.scheibe(p, { groesse: rad * 0.5, dauer: 0.12, art: 'feuer', wachsen: 1.6, hitze: 1.5 });   // weißer Blitz im Kern
    gz.scheibe(p, { groesse: rad * (gross ? 1.05 : 0.85), dauer: gross ? 0.55 : 0.3, art: 'feuer', wachsen: 1.45, hitze: 1 });
    this.effekte.blitz(p, '#fff1d0', rad * 1.6, gross ? 0.22 : 0.14);
    for (let i = 0; i < (gross ? 10 : 5); i++) {
      const v = V(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).normalize().multiplyScalar(rad * (2 + Math.random()));
      gz.scheibe(p, { groesse: rad * (gross ? 0.42 : 0.38), dauer: 0.3 + Math.random() * 0.2, art: 'feuer', v, bremsen: 5, wachsen: 1.3, hitze: 0.6 });
    }
    const b = this.boden(p, rad);
    if (b) {
      gz.ring(b, { von: 0.3, bis: rad, dauer: gross ? 0.5 : 0.32, dicke: gross ? 0.15 : 0.18 });
      const n = gross ? 14 : 5;
      for (let i = 0; i < n; i++) {
        const w = i / n * Math.PI * 2 + Math.random() * 0.4, d = rad * (0.35 + Math.random() * 0.55);
        gz.flamme(b.clone().add(V(Math.sin(w) * d, 0, Math.cos(w) * d)), { hoehe: (gross ? 1.1 : 0.6) + Math.random() * 0.7, dauer: 0.6 + Math.random() * 0.5, warte: d / rad * 0.12 });
      }
    }
    this.effekte.funken(p, '#ffb15a', gross ? 40 : 14, gross ? 11 : 6, gross ? 0.9 : 0.6);
    this.effekte.wucht({ wackeln: gross ? 14 : 4 });
    if (gross) klang.explosion(); else klang.einschlagZauber();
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
    const gz = this.gezeichnet;
    for (const b of this.braende) {
      b.t += dt; b.tick -= dt;
      const rest = 1 - b.t / b.dauer;
      if (Math.random() < dt * 14 * rest) {
        const w = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * b.r;
        gz.flamme(b.p.clone().add(V(Math.sin(w) * d, 0, Math.cos(w) * d)), { hoehe: 0.5 + Math.random() * 0.6 * rest + 0.2, dauer: 0.55 + Math.random() * 0.3 });
      }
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
    const gz = this.gezeichnet;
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
    gz.blitz(punkte, { dauer: 0.38, breite: 0.2, zacken: 0.28 });
    gz.blitz(punkte, { dauer: 0.22, breite: 0.09, zacken: 0.45 });
    gz.scheibe(p, { groesse: 0.55, dauer: 0.2, art: 'irr', wachsen: 1.5 });
    getroffen.forEach((t, i) => {
      gz.scheibe(t.rumpf, { groesse: 1.0, dauer: 0.28, art: 'irr', wachsen: 1.4, warte: i * 0.04 });
      const b = this.boden(t.p.clone().setY(t.p.y + 0.5), 2);
      if (b) gz.ring(b, { von: 0.2, bis: 1.3, dauer: 0.35, art: 'irr', dicke: 0.2, warte: i * 0.04 });
      const r = t.rumpf.clone().sub(punkte[i]).setY(0).normalize();
      this.treffer(t, Math.round(schaden), { punkt: t.rumpf.clone(), richtung: r, wucht: 0.55, art: 'zauber' });
      schaden *= 0.8;
    });
    if (punkte.length > 1) this.effekte.funken(punkte[punkte.length - 1], '#bff6f0', 12, 5, 0.4);
    klang.strahl();
    if (getroffen.length > 1) klang.donner();
    this.effekte.wucht({ wackeln: 4 });
    this.stopp = getroffen.length ? 0.05 : 0;
  }

  // E: Glutring. Feuerwelle um den Helden (6 m), Schaden nimmt nach außen ab, stößt weg und lässt taumeln.
  glutring() {
    const gz = this.gezeichnet, f = this.steuerung.fuss.clone(), R6 = 6;
    gz.ring(f, { von: 0.4, bis: R6, dauer: 0.5, dicke: 0.2 });
    gz.ring(f, { von: 0.2, bis: R6 * 0.6, dauer: 0.36, dicke: 0.32 });
    gz.scheibe(f.clone().setY(f.y + 0.6), { groesse: 1.3, dauer: 0.18, art: 'feuer', wachsen: 1.8 });
    for (let i = 0; i < 20; i++) {
      const w = i / 20 * Math.PI * 2;
      for (const d of [2.6, 4.6]) {
        const t = (1 - Math.pow(1 - d / R6, 1 / 2.4)) * 0.5;      // dann, wenn der Ring dort ist
        gz.flamme(f.clone().add(V(Math.sin(w) * d, 0, Math.cos(w) * d)), { hoehe: 1.5 - d * 0.12 + Math.random() * 0.4, dauer: 0.55, warte: t, ein: 0.08 });
      }
    }
    this.effekte.funken(f.clone().setY(f.y + 0.6), '#ffb15a', 24, 8, 0.5);
    this.effekte.wucht({ wackeln: 10 });
    klang.explosion();
    for (const t of this.puppen.liste) {
      const d = Math.hypot(t.p.x - f.x, t.p.z - f.z);
      if (d > R6 + 0.3 || Math.abs(t.p.y - f.y) > 2) continue;
      const r = V(t.p.x - f.x, 0, t.p.z - f.z).normalize();
      this.treffer(t, Math.round(45 * (1 - 0.4 * d / R6)), { punkt: t.rumpf.clone().addScaledVector(r, -0.3), richtung: r, wucht: 1.0, art: 'zauber' });
    }
    this.stopp = 0.06;
  }

  // F: Schlund (Ulti). Erst setzen: ein Kreis am Boden folgt dem Fadenkreuz (höchstens SCHLUND.reich m weit,
  // Gegner unter dem Fadenkreuz rasten ein). Dann öffnet er sich dort, zieht 2,2 s alles heran (kleine Treffer) und bricht aus.
  platzPunkt() {
    const s = this.steuerung.fuss, ziel = this.zielpunkt(SCHLUND.reich + 60);
    const t = this.zielFuer(ziel, 0.08, SCHLUND.reich + 4);
    const p = t ? t.p.clone() : ziel.punkt;
    const r = V(p.x - s.x, 0, p.z - s.z), l = r.length();
    if (l > 1e-3) r.divideScalar(l); else r.set(Math.sin(this.steuerung.blick), 0, Math.cos(this.steuerung.blick));
    // Gegner: genau dort. Boden oder Wand: etwas davor. Himmel oder zu weit: am Rand der Reichweite.
    const d = Math.max(SCHLUND.nah, Math.min(SCHLUND.reich, t ? l : ziel.traf ? l - 0.5 : SCHLUND.reich));
    const q = V(s.x + r.x * d, 0, s.z + r.z * d);
    // Von dort nach unten suchen, Start knapp über dem Blickstrahl (höchstens 10 m über dem Helden)
    const c = this.kam.k.position, rh = Math.hypot(ziel.richtung.x, ziel.richtung.z);
    let y = c.y + (rh > 1e-3 ? ziel.richtung.y * Math.hypot(q.x - c.x, q.z - c.z) / rh : 0);
    if (t) y = Math.max(y, p.y + 0.5);
    y = Math.min(Math.max(y, s.y - 4), s.y + 10) + 1;
    return this.boden(q.setY(y), 30);
  }
  platzStart() {
    const p = this.platzPunkt() || this.steuerung.fuss.clone();
    const gz = this.gezeichnet;
    this.platz = {
      p, t: 0,
      ring: gz.ring(p, { von: SCHLUND.r, bis: SCHLUND.r, dauer: Infinity, art: 'schlund', dicke: 0.022 }),
      innen: gz.ring(p, { von: 1.1, bis: 1.1, dauer: Infinity, art: 'schlund', dicke: 0.1 }),
      flaeche: this.effekte.bodenKreis('#9e1c26', SCHLUND.r, 0.22),
      reich: this.effekte.bodenKreis('#9e1c26', SCHLUND.reich, 0, 0.18),
    };
    this.platz.flaeche.userData.rand.visible = false;
    this.platz.reich.userData.flaeche.visible = false;
    this.platzBild(0);
    klang.laden();
  }
  platzBild(dt) {
    const P = this.platz; if (!P) return;
    P.t += dt;
    const n = this.platzPunkt();
    if (n) P.p.lerp(n, P.t < 0.05 ? 1 : Math.min(1, dt * 30));
    const y = P.p.y + 0.05, s = this.steuerung.fuss;
    P.ring.p.copy(P.p).setY(y); P.innen.p.copy(P.p).setY(y);
    // Leichtes Atmen der Fläche, der Rand der Reichweite blendet weich ein
    const atem = 1 + Math.sin(P.t * 5) * 0.015;
    P.flaeche.position.set(P.p.x, y - 0.01, P.p.z); P.flaeche.scale.setScalar(atem);
    P.reich.position.set(s.x, s.y + 0.04, s.z);
    P.reich.userData.rand.material.opacity = 0.5 * Math.min(1, P.t / 0.25);
    P.reich.userData.rand.material.transparent = true;
  }
  platzSetzen() {
    const P = this.platz; if (!P) return;
    const punkt = P.p.clone();
    this.platzEnde();
    this.zauberStart('schlund', punkt);
  }
  platzEnde() {
    const P = this.platz; if (!P) return;
    P.ring.weg = true; P.innen.weg = true;
    this.effekte.entfernen(P.flaeche); this.effekte.entfernen(P.reich);
    this.platz = null;
  }

  schlundOeffnen(punkt) {
    const R = SCHLUND.r;
    const mitte = (punkt || this.platzPunkt() || this.steuerung.fuss).clone();
    const S = this.gezeichnet.schlund(mitte.clone().setY(mitte.y + 2.6));
    S.r = 2.3;
    this.gezeichnet.scheibe(mitte.clone().setY(mitte.y + 2.6), { groesse: 3.6, dauer: 0.25, art: 'schlund', wachsen: 0.3, hitze: 0.3 });
    this.gezeichnet.ring(mitte, { von: 0.5, bis: R, dauer: 0.35, art: 'schlund', dicke: 0.2 });
    const ring = this.gezeichnet.ring(mitte, { von: R, bis: R, dauer: 3.1, art: 'schlund', dicke: 0.06 });
    this.schlunde.push({ S, ring, mitte, kern: mitte.clone().setY(mitte.y + 2.6), t: 0, tick: 0.2, phase: 'auf' });
    this.effekte.wucht({ wackeln: 6 });
    klang.laden();
  }

  schlundeBild(dt) {
    const gz = this.gezeichnet;
    for (const q of this.schlunde) {
      q.t += dt;
      const U = q.S.U;
      if (q.phase === 'auf') {
        const u = Math.min(1, q.t / 0.5);
        U.groesse.value = 1 - Math.pow(1 - u, 3); U.korona.value = u; U.offen.value = u * 0.6;
        if (u >= 1) { q.phase = 'sog'; q.t = 0; }
      } else if (q.phase === 'sog') {
        U.groesse.value = 1 + Math.sin(q.t * 9) * 0.04; U.korona.value = 1 + Math.sin(q.t * 5.3) * 0.15; U.offen.value = 0.6 + 0.4 * Math.min(1, q.t / 1.5);
        // Schwarzer Atem: dunkle Ballen strömen von außen zur Kugel
        if (Math.random() < dt * 30) {
          const w = Math.random() * Math.PI * 2, d = SCHLUND.r * (0.6 + Math.random() * 0.4);
          const a = q.mitte.clone().add(V(Math.sin(w) * d, 0.3 + Math.random() * 1.6, Math.cos(w) * d));
          gz.scheibe(a, { groesse: 0.5 + Math.random() * 0.4, dauer: 0.55, art: Math.random() < 0.7 ? 'schlund' : 'irr', hitze: 0.2, v: q.kern.clone().sub(a).multiplyScalar(1.9), bremsen: 0, wachsen: 0.3 });
        }
        // Sog: Gegner werden herangezogen, kleine Treffer
        for (const t of this.puppen.liste) {
          const d = Math.hypot(t.p.x - q.mitte.x, t.p.z - q.mitte.z);
          if (d > SCHLUND.r || d < 0.6) continue;
          this.puppen.zug?.(t, V(q.mitte.x - t.p.x, 0, q.mitte.z - t.p.z).normalize().multiplyScalar(dt * 11));
        }
        q.tick -= dt;
        if (q.tick <= 0) {
          q.tick = 0.5;
          for (const t of this.puppen.liste) if (t.p.distanceTo(q.mitte) < SCHLUND.r) this.treffer(t, 12, { punkt: t.rumpf.clone(), richtung: V(q.mitte.x - t.p.x, 0, q.mitte.z - t.p.z).normalize(), wucht: 0.08, art: 'zauber' });
        }
        if (q.t >= 2.2) { q.phase = 'zu'; q.t = 0; }
      } else if (q.phase === 'zu') {
        const u = Math.min(1, q.t / 0.22);
        U.groesse.value = 1 - 0.75 * u * u; U.korona.value = 1 + u * 0.8; U.offen.value = 1 - u;
        if (u >= 1) { this.schlundAusbruch(q); q.phase = 'aus'; q.t = 0; }
      } else if (q.phase === 'aus') {
        const u = Math.min(1, q.t / 0.3);
        U.groesse.value = 0.25 * (1 - u); U.korona.value = 1.8 * (1 - u); U.deck.value = 1 - u;
        if (u >= 1) { q.S.weg(); q.weg = true; }
      }
    }
    this.schlunde = this.schlunde.filter(q => !q.weg);
  }

  schlundAusbruch(q) {
    const gz = this.gezeichnet, m = q.mitte, k = q.kern;
    this.beiEinschlag?.(2);
    gz.scheibe(k, { groesse: 9, dauer: 0.32, art: 'irr', wachsen: 1.5 });
    gz.scheibe(k, { groesse: 5, dauer: 0.5, art: 'schlund', wachsen: 2.2, hitze: 0.4, warte: 0.05 });
    gz.ring(m, { von: 0.5, bis: SCHLUND.r * 1.3, dauer: 0.6, art: 'irr', dicke: 0.14 });
    gz.ring(m, { von: 0.3, bis: SCHLUND.r * 0.85, dauer: 0.45, art: 'schlund', dicke: 0.3 });
    for (let i = 0; i < 18; i++) {
      const v = V(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(13 + Math.random() * 8);
      gz.scheibe(k, { groesse: 1.5, dauer: 0.5, art: i % 3 ? 'irr' : 'schlund', v, bremsen: 4, wachsen: 1.2 });
    }
    for (let i = 0; i < 30; i++) { const w = i / 30 * Math.PI * 2, d = 2.5 + Math.random() * (SCHLUND.r - 3); gz.flamme(m.clone().add(V(Math.sin(w) * d, 0, Math.cos(w) * d)), { art: 'irr', hoehe: 1.8 + Math.random() * 1.2, dauer: 0.8, warte: d / 10 * 0.35 }); }
    this.effekte.funken(k, '#bff6f0', 30, 10, 0.7);
    this.effekte.wucht({ wackeln: 22 });
    klang.explosion(); klang.donner();
    const RA = SCHLUND.r + 1;
    for (const t of this.puppen.liste) {
      const d = t.p.distanceTo(m);
      if (d > RA) continue;
      const r = V(t.p.x - m.x, 0, t.p.z - m.z); if (r.lengthSq() < 1e-4) r.set(0, 0, 1); r.normalize();
      this.treffer(t, Math.round(120 * (1 - 0.5 * d / RA)), { krit: d < 3, punkt: t.rumpf.clone(), richtung: r, wucht: 1.2, art: 'zauber' });
    }
    this.stopp = 0.14;
  }

  // Für die Anzeige: Waffen der Klasse (Nachladen 0..1 übrig), Ladung, Fähigkeiten des Magiers
  stand() {
    const w = this.waffe, magier = w.art === 'zauber';
    return {
      klasse: this.klasse, wahl: this.erlaubt.indexOf(this.wahl), ladung: this.ladung, platz: !!this.platz,
      waffen: this.erlaubt.map(i => WAFFEN[i]).map(x => ({ titel: x.titel, hinweis: x.hinweis, laden: this.laden[x.name] ? this.laden[x.name] / (this.ladeGesamt[x.name] || 1) : 0 })),
      faehig: magier ? [
        { k: 'q', taste: 'Q', titel: 'Irrlicht-Kette', rest: this.cd.q, max: CD.q, zeichen: 'kette' },
        { k: 'e', taste: 'E', titel: 'Glutring', rest: this.cd.e, max: CD.e, zeichen: 'glut' },
        { k: 'f', taste: 'F', titel: 'Schlund', ladung: this.ulti, zeichen: 'schlund', ulti: true },
      ] : null,
      wartet: this.wartet?.k || null,
    };
  }
}
