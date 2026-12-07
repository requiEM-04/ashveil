// Waffen und Zauber auf dem Testgelände (Tasten 1 bis 5): Schwert, Hammer, Pistole, Muskete, Zauberbuch.
// Linke Maus greift an (gehalten: schwer oder aufladen), rechte Maus zielt. Geschosse und Strahlen prüfen die Sichtlinie
// gegen die Welt (Rapier-Strahl), Kopftreffer und volle Ladung sind kritisch. Keine Würfel: Schaden kommt aus Waffe und Ladung.
import * as T from 'drei';
import { R } from '../physik.js?v=n0.3';
import * as klang from '../../../js/klang.js?v=2.13.1';

const MODELLE = new URL('../../../modelle/waffen/', import.meta.url).href;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const HALTEN = 0.22;   // so lange gedrückt = schwerer Angriff oder Aufladen
const STOPP = 0.08;    // Tempo während des Treffer-Stopps

export const WAFFEN = [
  // Nahkampf-Clips aus Blender (Schwert_Hieb, Hammer_Schlag): beide beginnen und enden in der Garde, die als Haltung oben liegt.
  // lauf: Anteil der Haltung beim Laufen (Schwert: beim Laufen schwingt der Arm frei, der Hammer bleibt in beiden Händen)
  { name: 'schwert', titel: 'Schwert', modell: 'schwert', rahmen: 'R', art: 'nah', farbe: '#ffe2b0', klinge: [0.35, 0.88],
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
    hinweis: 'Linke Maus: Feuerkugel · halten: Feuerball aufladen · rechte Maus + links: Blitz' },
];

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
  constructor({ held, steuerung, kam, welt, kapsel, effekte, puppen, zahlen }) {
    Object.assign(this, { held, steuerung, kam, welt, kapsel, effekte, puppen, zahlen });
    this.wahl = 0;
    this.geschosse = [];
    this.stopp = 0;           // Treffer-Stopp (s): Figur und Puppen laufen dann fast stehend
    this.laden = {};          // Nachladen je Schusswaffe (s übrig)
    this.ladeGesamt = {};
    this.angriff = null;      // laufender Nahkampf-Angriff oder Schuss
    this.zauberNun = null;    // laufender Zauber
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
    this.waehlen(0, true);
  }

  get waffe() { return WAFFEN[this.wahl]; }
  get beschaeftigt() { return !!(this.angriff || this.zauberNun); }

  waehlen(i, sofort = false) {
    // Nachladen darf man abbrechen (die Waffe lädt im Hintergrund fertig), alles andere läuft erst zu Ende
    const sperre = this.zauberNun || (this.angriff && this.angriff.art !== 'laden');
    if (!WAFFEN[i] || (!sofort && (sperre || i === this.wahl))) return;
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
    return { punkt: a.addScaledVector(r, h ? h.t : max), richtung: r, info: h?.info || null };
  }
  // Rapier-Strahl, ohne den Helden. Gibt { t, info } (info: Puppe und Teil) oder null. nurWelt: Puppen zählen nicht.
  strahl(a, r, max, nurWelt = false) {
    const ray = new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z });
    const pred = nurWelt ? (c => !this.puppen.handles.has(c.handle)) : undefined;
    const h = this.welt.castRay(ray, max, true, undefined, undefined, this.kapsel.collider, undefined, pred);
    if (!h) return null;
    return { t: h.timeOfImpact, info: this.puppen.handles.get(h.collider.handle) || null };
  }

  // ---------- Treffer ----------
  treffer(puppe, schaden, { krit = false, punkt = null, richtung = V(0, 0, 1), wucht = 0.5, art = 'hieb' } = {}) {
    const p = punkt || puppe.rumpf.clone();
    this.zahlen.zeige(p, schaden, { krit });
    this.puppen.stoss(puppe, richtung, wucht);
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
    for (let i = 0; i < WAFFEN.length; i++) if (e.neu('Digit' + (i + 1))) this.waehlen(i);

    const w = this.waffe;
    const links = e.taste('Maus0'), rechts = e.taste('Maus2');
    const gedrueckt = e.neu('Maus0'), losgelassen = !!e.los?.('Maus0');
    if (gedrueckt) this.druck = 0;
    else if (this.druck != null && links) this.druck += dt;

    const s = this.steuerung;
    s.mod.tempo = 1; s.mod.blick = null;
    this.kam.ziel = 0;
    if (w.art === 'nah') this.nahkampf(dtA, w, links, gedrueckt, losgelassen);
    else if (w.art === 'fern') this.fernkampf(dtA, w, rechts, gedrueckt);
    else this.zauber(dtA, w, links, rechts, gedrueckt, losgelassen);
    if (losgelassen) this.druck = null;

    this.geschosseBild(dt);
    // Schweif an der Klinge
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
    const dauer = this.held.spiele(def.clip, { von: def.von, bis: def.bis, tempo: def.tempo, ein: 0.06, aus: 0.22 });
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

  // ---------- Zauber aus dem Buch ----------
  zauber(dt, w, links, rechts, gedrueckt, losgelassen) {
    const h = this.held;
    const hand = () => h.punkt('Middle1R') || this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.4);
    const z = this.zauberNun;
    if (z) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = z.art === 'lang' ? 0.4 : 0.55;
      this.kam.ziel = z.art === 'blitz' ? 1 : 0.6;
      z.t += dt;
      if (z.art === 'lang' && z.phase === 'laden') {
        this.ladung = Math.min(1, this.ladung + dt / 1.4);
        const p = hand();
        z.glut.position.copy(p).add(V(0, 0.1, 0));
        z.glut.userData.groesse(0.18 + this.ladung * 0.55 + Math.sin(z.t * 24) * 0.03);
        if (Math.random() < dt * 30) this.effekte.funken(p, '#ffb15a', 1, 1.5, 0.35);
        if (Math.random() < dt * 14) this.effekte.flamme(p.clone().add(V((Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.2)), '#ff7a2a', 0.5);
        if (this.ladung >= 1 && !z.voll) { z.voll = true; this.effekte.blitz(p, '#ffd08a', 1.6, 0.2); this.effekte.wucht({ wackeln: 3 }); }
        if (!links) {
          z.phase = 'wurf'; z.t = 0;
          z.dauer = h.spiele('Zauber_Lang_Ende', { voll: true, ein: 0.05, aus: 0.25 }) * 0.85;
          h.halte(w.haltung.name, w.haltung);
          z.frei = 0.3; z.ladung = this.ladung;
        }
        return;
      }
      if (!z.fertig && z.t >= z.frei) {
        z.fertig = true;
        const p = hand(), ziel = this.zielpunkt();
        const r = ziel.punkt.clone().sub(p).normalize();
        if (z.art === 'kurz') this.feuerkugel(p, r, { tempo: 32, groesse: 0.42, radius: 1.3, schaden: 21, splash: 9 });
        else if (z.art === 'lang') {
          if (z.glut) { this.effekte.weg(z.glut); z.glut = null; }
          const l = z.ladung;
          this.feuerkugel(p, r, { tempo: 24, groesse: 0.6 + l * 0.6, radius: 2 + l * 2, schaden: Math.round(30 + 50 * l), splash: Math.round(16 + 30 * l), krit: l >= 1, gross: true });
        } else if (z.art === 'blitz') this.blitz(p, ziel);
      }
      if (z.t >= z.dauer) { this.zauberNun = null; this.ladung = 0; }
      return;
    }
    // Rechte Maus: mit dem Zeigefinger zielen, links = Blitz
    if (rechts) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = 0.55;
      this.kam.ziel = 1;
      h.halte(w.ziel, { schleife: true, voll: true, ein: 0.1 });
      if (gedrueckt && this.abklingen <= 0) {
        const dauer = h.spiele('Zauber_Gezielt', { voll: true, ein: 0.03, aus: 0.15 });
        this.zauberNun = { art: 'blitz', t: 0, frei: 0.067, dauer: dauer * 0.7 };
        this.abklingen = 0.5;
        this.druck = null;
      }
      return;
    }
    h.halte(w.haltung.name, w.haltung);
    if (this.druck == null || this.abklingen > 0) return;
    if (links && this.druck >= HALTEN) {
      h.spiele('Zauber_Lang_Start', { voll: true, ein: 0.06, aus: 0.15 });
      h.halte('Zauber_Lang_Halten', { schleife: true, voll: true, ein: 0.1 });
      this.ladung = 0;
      this.zauberNun = { art: 'lang', phase: 'laden', t: 0, glut: this.effekte.glut('#ff7a2a') };
      klang.laden();
      this.druck = null;
    } else if (losgelassen && this.druck < HALTEN) {
      const dauer = h.spiele('Zauber_Kurz', { voll: true, ein: 0.05, aus: 0.2, tempo: 1.25 });
      this.zauberNun = { art: 'kurz', t: 0, frei: 0.333 / 1.25, dauer: dauer * 0.75 };
      this.abklingen = 0.35;
    }
  }

  feuerkugel(p, r, o) {
    const obj = this.effekte.kugel(o.gross ? '#ff6a1a' : '#ff7a2a', o.groesse);
    obj.position.copy(p);
    this.geschosse.push({ ...o, obj, p: p.clone(), v: r.clone().multiplyScalar(o.tempo), t: 0 });
    this.effekte.blitz(p, '#ffc890', o.gross ? 1.6 : 0.9, 0.12);
    klang.geschoss();
    if (o.gross) klang.feuersaeule();
  }

  geschosseBild(dt) {
    for (const g of this.geschosse) {
      g.t += dt;
      g.v.y -= (g.gross ? 2 : 1) * dt;
      const schritt = g.v.length() * dt, r = g.v.clone().normalize();
      const hit = this.strahl(g.p, r, schritt + 0.05);
      if (hit) {
        const end = g.p.clone().addScaledVector(r, hit.t);
        this.explosion(end, g, hit.info, r);
        g.weg = true;
      } else g.p.addScaledVector(r, schritt);
      if (g.t > 4) g.weg = true;
      g.obj.position.copy(g.p);
      this.effekte.spur(g.p, g.gross ? '#ff6a1a' : '#ff8a3c', g.groesse * 1.1);
      if (g.gross && Math.random() < 0.6) this.effekte.flamme(g.p.clone().add(V((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3)), '#ff7a2a', 0.8);
      if (g.weg) this.effekte.weg(g.obj);
    }
    this.geschosse = this.geschosse.filter(g => !g.weg);
  }

  explosion(p, g, info, r) {
    const rad = g.radius;
    this.effekte.blitz(p, '#ffd9a0', rad * 1.5, 0.25);
    this.effekte.ring(p.clone().setY(Math.max(0.02, p.y - 0.3)), '#ff8a3c', rad, 0.45);
    this.effekte.funken(p, '#ffb15a', g.gross ? 30 : 14, g.gross ? 9 : 6, 0.6);
    for (let i = 0; i < (g.gross ? 14 : 5); i++) this.effekte.flamme(p.clone().add(V((Math.random() - 0.5) * rad, Math.random() * 0.4, (Math.random() - 0.5) * rad)), '#ff7a2a', 1.4);
    this.effekte.rauch(p, { n: g.gross ? 12 : 5, farbe: '#5f5750', groesse: g.gross ? 1.2 : 0.6, dauer: 1.8, tempo: 1.2 });
    this.effekte.wucht({ wackeln: g.gross ? 12 : 4 });
    if (g.gross) klang.explosion(); else klang.einschlagZauber();
    // Direkter Treffer
    const direkt = info?.puppe;
    if (direkt) {
      const krit = !!g.krit || info.teil === 'kopf';
      this.treffer(direkt, Math.round(info.teil === 'kopf' ? g.schaden * 1.5 : g.schaden), { krit, punkt: p, richtung: r.clone().setY(0).normalize(), wucht: g.gross ? 1 : 0.6, art: 'zauber' });
      this.stopp = g.gross ? 0.1 : 0.04;
    }
    // Druckwelle: alle anderen Puppen in Reichweite mit freier Sicht
    for (const pu of this.puppen.liste) {
      if (pu === direkt) continue;
      const d = Math.min(pu.rumpf.distanceTo(p), pu.p.distanceTo(p));
      if (d > rad + 0.3) continue;
      const zu = pu.rumpf.clone().sub(p); const l = zu.length(); zu.normalize();
      if (l > 0.4 && this.strahl(p.clone().addScaledVector(zu, 0.05), zu, l - 0.35, true)) continue;
      const fall = klemm(1 - d / (rad + 0.3), 0.3, 1);
      this.treffer(pu, Math.round(g.splash * fall), { krit: !!g.krit, punkt: pu.rumpf.clone().addScaledVector(zu, -0.3), richtung: zu.clone().setY(0).normalize(), wucht: 0.5 * fall + (g.gross ? 0.3 : 0), art: 'zauber' });
    }
  }

  blitz(p, ziel) {
    const r = ziel.punkt.clone().sub(p); const l = r.length(); r.normalize();
    const hit = this.strahl(p, r, l + 0.5);
    const end = p.clone().addScaledVector(r, hit ? hit.t : l);
    this.effekte.strahl(p, end, '#7fe0d6', 0.34, 0.24, true);
    this.effekte.strahl(p, end, '#e8fffb', 0.1, 0.12, true);
    this.effekte.blitz(p, '#c8fff6', 0.9, 0.12);
    this.effekte.blitz(end, '#7fe0d6', 1.7, 0.22);
    this.effekte.funken(end, '#bff6f0', 14, 6, 0.4);
    klang.strahl();
    if (hit?.info) {
      const krit = hit.info.teil === 'kopf';
      this.treffer(hit.info.puppe, krit ? 64 : 32, { krit, punkt: end, richtung: r.clone().setY(0).normalize(), wucht: 0.7, art: 'zauber' });
      this.stopp = krit ? 0.08 : 0.05;
      if (krit) klang.donner();
    }
    this.effekte.wucht({ wackeln: 4 });
  }

  // Für die Anzeige: Nachladen (0..1 übrig) und Ladung
  stand() {
    return {
      wahl: this.wahl, ladung: this.ladung,
      waffen: WAFFEN.map(x => ({ titel: x.titel, hinweis: x.hinweis, laden: this.laden[x.name] ? this.laden[x.name] / (this.ladeGesamt[x.name] || 1) : 0 })),
    };
  }
}
