// Fähigkeiten zum Tauschen: je Klasse drei weitere, die der Held auf den Stufen 6, 8 und 10 lernt und in der Heldtafel auf Q, E oder R
// legt (feldzug/weg_daten.js ZWEITE). Zahlen in FAEHIG_NEU, Ablauf in ABLAUF; klassen.js hängt beides an FAEHIG und Faehigkeiten.
// Raserei, Ansturm (Berserker), Wundmal und Bodenriss (Hexer), Druckwelle (Anführer) bauen auf Fähigkeiten, die es in klassen.js schon gab.
// Bilder kommen aus den Element-Formen (zauberbild), jede sieht also in jedem Element anders aus. elementFolge (wenn vorhanden) gibt
// Getroffenen, was das Element sonst mitbringt. Alle Schäden bleiben unter 140 je Treffer. Namen, Texte und Zahlen sind Vorschläge.
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.132';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Stiche des Schurken, wenn er von Ziel zu Ziel springt: von oben, Rückhand, tief durchgezogen; dahinter der Clip, der nahtlos folgt
export const STICHE = [['Schurke_Schatten', null], ['Schurke_K2', 'Schurke_K2_Ende'], ['Schurke_Schnitt', null]];

export const FAEHIG_NEU = {
  // Krieger
  ansturm: { titel: 'Ansturm', zeichen: 'ansturm', abkling: 13, weite: 10, dauer: 0.3, schaden: 18, wucht: 1.3, text: 'Rennt 10 m durch alles hindurch und wirft um' },
  raserei: { titel: 'Raserei', zeichen: 'wut', abkling: 22, dauer: 6, heil: 0.2, text: '6 s schnellere, härtere Hiebe, jeder Treffer heilt' },
  wirbel: { titel: 'Klingenwirbel', zeichen: 'wirbel', abkling: 17, dauer: 2.2, takt: 0.36, r: 3.1, schaden: 10, text: 'Dreht sich 2 s durch die Menge und trifft alle rings um dich' },
  // Schurke
  messerfaecher: { titel: 'Messerfächer', zeichen: 'faecher', abkling: 10, weite: 11, winkel: 0.62, schaden: 22, blutung: 2, dauer: 4, text: 'Fünf Messer im Fächer bis 11 m, wer getroffen wird, blutet' },
  wundmal: { titel: 'Wundmal', zeichen: 'fluch', abkling: 15, dauer: 6, mal: 1.3, blutung: 4, text: 'Wurfmesser: das Ziel nimmt 6 s mehr Schaden, blutet und läuft halb so schnell' },
  schattenjagd: { titel: 'Schattenjagd', zeichen: 'jagd', abkling: 19, ziele: 4, sprung: 8, schaden: 22, text: 'Springt nacheinander hinter bis zu vier Gegner und sticht zu' },
  // Schütze
  splitterkugel: { titel: 'Splitterkugel', zeichen: 'splitter', abkling: 14, weite: 34, r: 3.2, schaden: 36, text: 'Schwere Kugel, die beim Einschlag 3 m weit zerspringt' },
  absprung: { titel: 'Rücksprung', zeichen: 'absprung', abkling: 12, weite: 7, mal: 1.5, bis: 5, text: 'Springt 7 m zurück, lädt sofort nach, der nächste Schuss trifft härter' },
  kugelhagel: { titel: 'Kugelhagel', zeichen: 'hagel', abkling: 21, r: 4, dauer: 3, takt: 0.5, schaden: 9, text: 'Blei regnet 3 s auf 4 m am Fadenkreuz und bremst alle darin' },
  // Magier
  bodenriss: { titel: 'Bodenriss', zeichen: 'spitzen', abkling: 11, weite: 12, schaden: 28, text: 'Dein Element bricht 12 m nach vorn auf und wirft um' },
  druckwelle: { titel: 'Druckwelle', zeichen: 'sammeln', abkling: 15, r: 6, schaden: 18, stoss: 2.5, heil: 10, text: 'Stößt alle im Umkreis von 6 m zurück und heilt dich' },
  einschlag: { titel: 'Einschlag', zeichen: 'einschlag', abkling: 18, weite: 30, r: 4.2, fall: 0.75, schaden: 46, text: 'Ein Brocken deines Elements stürzt auf das Fadenkreuz' },
};

export const ABLAUF = {
  // Krieger R: kreist mit gestreckter Klinge, darf dabei laufen, trifft im Takt alle in r
  wirbel(n, d) {
    const w = this.w, s = w.steuerung, h = w.held; let takt = 0.1, seite = 1, runde = 0;
    n.dauer = d.dauer + 0.25; n.tempo = 1.1; n.blick = s.blick; if (d.schutz) this.buff.bann = Math.max(this.buff.bann || 0, d.dauer);
    // Krieger_Wirbel: Schleife mit Schritten und federndem Leib, am Ende trägt ihn der Rest des Rundschlags in den Stand
    const kreist = this.eigen('Krieger_Wirbel') && this.eigen('Krieger_Rundschlag');
    if (kreist) h.spiele('Krieger_Wirbel', { tempo: 1.6, ein: 0.12, schleife: true });
    else if (this.eigen('Krieger_Rundschlag')) h.spiele('Krieger_Rundschlag', { von: 2 / 30, bis: 11 / 30, tempo: 1.5, ein: 0.06, voll: true, halten: true }); else this.clip('hieb', { tempo: 0.4 });
    n.schritt = (n2, dt) => {
      if (n2.t >= d.dauer) { if (!n2.aus) { n2.aus = true; if (kreist) h.spiele('Krieger_Rundschlag', { von: 11 / 30, tempo: 1.15, ein: 0.12, aus: 0.3 }); else h.einmalStop(); n2.blick = null; } return; }
      n2.blick = s.blick + 1.5;                                             // immer ein Stück voraus: er dreht so schnell, wie die Steuerung dreht
      if ((takt -= dt) > 0) return;
      takt += d.takt; const f = this.fuss(), folge = runde++ % 3 === 0;   // das Element wirkt nur mit jedem dritten Hieb extra, sonst wäre der Blitz doppelt so stark wie die anderen
      this.zb.rundschlag(f, { blick: s.blick, r: d.r, halb: 1.5, seite, hoehe: 1.05, st: 0.8, ton: false });
      if (!toene.spiele('rundschlag_wusch', { p: this.brust(), pegel: 0.75 })) this.tonBass('wusch', { schwer: 0.6, dauer: 0.25 }, this.brust());
      for (const t of this.ziele(f, d.r)) { const r = V(t.p.x - f.x, 0, t.p.z - f.z).normalize(); if (!this.sicht(this.brust(), t)) continue; this.hieb(t, d.schaden, { wucht: 0.7, richtung: r, reaktion: 'leicht', stopp: false }); if (d.sog && !t.tot) w.puppen.schub?.(t, r.negate(), d.sog); if (folge) this.elementFolge?.(t, 0.6); }
    };
  },

  // Schurke Q: fünf Messer im Fächer, jeder Gegner darin wird einmal getroffen
  messerfaecher(n, d) {
    const w = this.w, dir = this.vorne(), blick = Math.atan2(dir.x, dir.z), VOR = 0.14;
    n.blick = blick; n.tempo = 0.6; n.dauer = VOR + 0.25;
    if (this.eigen('Schurke_K2')) w.held.spiele('Schurke_K2', { voll: true, ein: 0.03, aus: 0.2, tempo: 7 / 30 / VOR, danach: 'Schurke_K2_Ende' }); else this.clip('hieb', { tempo: 1.8 });
    this.warte(n, VOR, () => {
      const a = this.hand(), halb = d.winkel / 2, f = this.fuss(), messer = [null, null, null, null, null];
      // jeder Getroffene bekommt das Messer, das ihm im Fächer am nächsten liegt, die übrigen fliegen ins Weite
      for (const { puppe: g } of w.puppen.imBogen(f, blick, d.weite, halb)) {
        if (!this.sicht(a, g)) continue;
        const q = ((Math.atan2(g.p.x - f.x, g.p.z - f.z) - blick + Math.PI * 3) % (Math.PI * 2) - Math.PI) / halb * 2 + 2, i = [0, 1, 2, 3, 4].filter(i => !messer[i]).sort((x, y) => Math.abs(x - q) - Math.abs(y - q))[0];
        if (i == null) break; messer[i] = g;
      }
      if (!toene.spiele('ausfall', { p: a, pegel: 0.8 })) this.tonBass('wusch', { schwer: 0.3, dauer: 0.2 }, a);
      for (let i = 0; i < 5; i++) {
        const g = messer[i], b = g ? g.rumpf.clone() : a.clone().addScaledVector(dir.clone().applyAxisAngle(V(0, 1, 0), (i / 2 - 1) * halb), d.weite);
        const flug = a.distanceTo(b) / 70; this.zb.durchschuss(a.clone(), b, 0.5);   // Bahn aus dem Element, damit man den Fächer sieht
        if (!g) w.spaeter(flug, () => this.zb.elementPrall(b.clone(), dir.clone().negate(), 0.4));
        if (g) w.spaeter(flug, () => { if (g.tot) return; this.hieb(g, d.schaden, { wucht: 0.7, richtung: dir.clone(), reaktion: 'leicht' }); if (!g.tot) this.dot(g, d.blutung, d.dauer, { bild: true }); this.elementFolge?.(g, 0.6); });
      }
    });
  },
  // Schurke E: ein Messer, das markiert (Mal wie der Fluch: mehr Schaden, Blutung, halbes Tempo)
  wundmal(n, d) {
    const w = this.w, fk = this.fadenkreuz(26), a = this.hand(), t = fk.ziel && this.sicht(a, fk.ziel) ? fk.ziel : null;
    n.dauer = 0.32; n.blick = Math.atan2(fk.richtung.x, fk.richtung.z); n.tempo = 0.6;
    if (this.eigen('Schurke_K1')) w.held.spiele('Schurke_K1', { voll: true, ein: 0.03, aus: 0.2, tempo: 2.2, danach: 'Schurke_K1_Ende' }); else this.clip('hieb', { tempo: 1.8 });
    const flug = this.zb.elementGeschoss(a.clone(), t ? t.rumpf.clone() : fk.punkt, 40, 1, { nadel: true, prall: !t });
    this.tonBass('wusch', { schwer: 0.3, dauer: 0.2 }, a);
    if (!t) { this.cd.e = Math.min(this.cd.e, 1); return; }                 // daneben: gleich wieder bereit
    w.spaeter(flug, () => {
      if (t.tot) return;
      this.hieb(t, 10, { wucht: 0.8, richtung: fk.richtung.clone().setY(0).normalize(), reaktion: 'leicht' });
      this.marke(t, 'fluch', d.dauer); this.dot(t, d.blutung, d.dauer, { bild: true }); w.puppen.langsam?.(t, d.dauer, 0.5);
      this.zb.fluchMal(this.zielF(t), d.dauer); this.elementFolge?.(t, 0.6);
    });
  },
  // Schurke R: von Ziel zu Ziel, jedes Mal hinter den Gegner (platzAm) und zustechen; unterwegs trifft ihn nichts
  schattenjagd(n, d) {
    const w = this.w, s = w.steuerung, JE = 0.3, letzter = d.letzter || 1, dran = new Set(); let naechste = 0, ziel = null, stiche = 0;
    // das nächste frische Ziel; sind alle dran gewesen, bis zum dritten Stich wieder das nächste (ein einzelner großer Gegner spürt ihn auch)
    const suche = () => {
      if (stiche >= d.ziele) return null;
      const f = this.fuss(), l = this.ziele(f, d.sprung, 3).filter(t => !t.tot && !t.weg && this.sicht(this.brust(), t)).sort((a, b) => a.p.distanceTo(f) - b.p.distanceTo(f));
      return l.find(t => !dran.has(t)) || (stiche < 3 && l[0]) || null;
    };
    const erst = this.fadenkreuz(d.sprung + 4).ziel || suche();
    if (!erst) { n.dauer = 0.2; this.cd.r = Math.min(this.cd.r, 1); this.zb.verschwinden(this.fuss()); return; }
    n.dauer = 9; n.tempo = 0; n.blick = s.blick;
    const Z = w.zustand;
    n.schritt = n2 => {
      if (Z) Z.schutz = Math.max(Z.schutz, 0.12);
      if (n2.t < naechste) return;
      const t = stiche ? suche() : erst;
      if (!t) { n2.dauer = n2.t + 0.2; n2.schritt = null; return; }
      dran.add(t); stiche++; naechste = n2.t + JE; ziel = t;
      const von = this.fuss(), b = this.platzAm(t, V(t.p.x - von.x, 0, t.p.z - von.z).normalize(), 1.25), blick = Math.atan2(t.p.x - b.x, t.p.z - b.z);
      this.zb.schattenweg(von, b, { dauer: 0.08 });
      if (!toene.spiele('schattenschritt', { p: this.brust(), pegel: 0.8 })) this.tonBass('wusch', { schwer: 0.4, dauer: 0.2 }, this.brust());
      s.zurueck(b, blick); n2.blick = blick; this.unsichtbar(0.06);
      // jeder Stich anders: von oben, Rückhand, tief durchgezogen (alle treffen bei Bild 7)
      const [stich, danach] = STICHE[(stiche - 1) % STICHE.length];
      if (this.eigen(stich)) w.held.spiele(stich, { voll: true, ein: 0.02, aus: 0.2, tempo: 7 / 30 / 0.13, danach }); else this.clip('hieb', { tempo: 2 });
      w.spaeter(0.13, () => { if (!t.tot && t === ziel) { const ende = !suche(); this.hieb(t, d.schaden * (ende ? letzter : 1), { wucht: 1, richtung: V(Math.sin(blick), 0, Math.cos(blick)), reaktion: 'schwer', krit: ende }); this.elementFolge?.(t, 0.7); } });
    };
  },

  // Schütze Q: langsame schwere Kugel, zerspringt am ersten Hindernis
  splitterkugel(n, d) {
    const w = this.w, fk = this.fadenkreuz(d.weite), VOR = 0.2;
    n.blick = Math.atan2(fk.richtung.x, fk.richtung.z); n.tempo = 0.3; n.dauer = VOR + 0.4;
    if (this.eigen('Schuetze_Streu', 'muskete')) { if (w.held.zielKorrektur) w.held.zielKorrektur.an = false; w.held.spiele('Schuetze_Streu', { voll: true, ein: 0.05, aus: 0.25, tempo: 6 / 30 / VOR }); } else this.clip('schuss', { tempo: 1.2 });
    this.warte(n, VOR, () => {
      const a = this.hand(), z = this.fadenkreuz(d.weite), b = z.ziel ? z.ziel.rumpf.clone() : z.punkt.clone(), r = b.clone().sub(a).normalize(), wand = w.strahl(a, r, a.distanceTo(b), true);
      if (wand) b.copy(a).addScaledVector(r, wand.t - 0.1);
      this.zb.kitMuendung(a, r, 0.8); toene.spiele('schuss_ladung', { p: a }); w.effekte.wucht?.({ wackeln: 7 });
      const flug = Math.max(this.zb.elementGeschoss(a.clone(), b.clone(), 34, 1.8), this.zb.elementGeschoss(a.clone(), b.clone(), 34, 1.2) || 0);
      w.spaeter(flug, () => {
        const m = this.aufBoden(b, 4);
        this.zb.bodenSchlag(m, { st: 1.5, r: d.r * 0.7 }); this.zb.elementWelle(m, 0, Math.PI, d.r, 1.1, { tempo: 15 });
        for (let i = 0; i < 6; i++) { const g = i * 1.05 + 0.3; this.zb.elementGeschoss(b.clone(), b.clone().add(V(Math.sin(g) * d.r, 0.4 - (i % 2) * 0.7, Math.cos(g) * d.r)), 30, 0.6, { nadel: true, prall: true }); }
        if (!toene.spiele('streuladung', { p: b })) this.tonBass('druck', {}, b);
        w.effekte.wucht?.({ wackeln: 9 });
        for (const t of this.ziele(m, d.r, 3)) { const q = V(t.p.x - m.x, 0, t.p.z - m.z), ab = q.length(); this.hieb(t, d.schaden * (1 - 0.4 * Math.min(1, ab / d.r)), { art: 'schuss', wucht: 1.2, richtung: ab > 0.1 ? q.normalize() : r.clone().setY(0).normalize(), reaktion: ab < 1.4 ? 'um' : 'schwer' }); if (d.langsam) w.puppen.langsam?.(t, d.langsam, 0.5); this.elementFolge?.(t, 0.8); }
      });
    });
  },
  // Schütze E: weg vom Gegner, nachgeladen, der nächste Schuss trifft härter
  absprung(n, d) {
    const w = this.w, p = this.fuss(), dir = this.vorne(), ab = dir.clone().negate(), weg = Math.max(0, Math.min(d.weite, w.weltWeg(p.clone().setY(p.y + 1), ab, d.weite, 0.3) - 0.4));
    n.blick = Math.atan2(dir.x, dir.z); n.tempo = 0; n.dauer = 0.42;
    if (weg > 0.3) w.steuerung.dashStart(ab, weg, 0.36, true);
    if (this.eigen('Schuetze_Ruecksprung', 'muskete')) w.held.spiele('Schuetze_Ruecksprung', { voll: true, ein: 0.03, aus: 0.22, tempo: 1.1 });   // Knie hoch, landet tief
    this.zb.elementPrall(p.clone().setY(p.y + 0.3), dir.clone().setY(0.4).normalize(), 1.4); this.zb.sturmspur(this.heldF(), 0.34, { richtung: n.blick + Math.PI, st: 0.8, ton: false });
    if (!toene.spiele('sturmschritt', { p: this.brust(), pegel: 0.9 })) this.tonBass('wusch', { schwer: 0.5, dauer: 0.3 }, this.brust());
    if (d.fessel) for (const t of this.ziele(p, 3.5)) { w.puppen.langsam?.(t, d.fessel, 0.45); this.elementFolge?.(t, 0.5); }
    w.laden[w.waffe.name] = 0; this.naechster = { mal: d.mal, krit: true, art: 'schuss', bis: w.weltZeit + d.bis };
    this.zb.elementSammeln(this.handF(), 1.2, 1.2);
  },
  // Schütze R: Zone am Fadenkreuz, im Takt fallen Kugeln hinein
  kugelhagel(n, d) {
    const w = this.w, fk = this.fadenkreuz(34), m = this.aufBoden(fk.ziel ? fk.ziel.p.clone() : fk.punkt, 8);
    n.blick = Math.atan2(fk.richtung.x, fk.richtung.z); n.tempo = 0.3; n.dauer = 0.45;
    if (this.eigen('Schuetze_Nagel', 'muskete')) { w.held.spiele('Schuetze_Nagel', { voll: true, ein: 0.03, aus: 0.25, tempo: 1.1 }); if (w.held.zielKorrektur) w.held.zielKorrektur.fest = true; } else this.clip('schuss', { tempo: 1.3 });
    const a = this.hand(); this.zb.kitMuendung(a, V(0, 1, 0).add(this.vorne()).normalize(), 0.8); if (!toene.spiele('festnageln', { p: a })) toene.spiele('schuss_muskete', { p: a });
    this.zb.elementZone(m, d.r, d.dauer);
    const takte = Math.round(d.dauer / d.takt);
    for (let i = 0; i < takte; i++) w.spaeter(0.3 + i * d.takt, () => {
      for (let k = 0; k < 4; k++) { const g = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * d.r * 0.9, b = m.clone().add(V(Math.sin(g) * rr, 0.05, Math.cos(g) * rr)); w.spaeter(k * 0.05, () => { this.zb.durchschuss(b.clone().add(V(-1.6, 8, 1)), b.clone(), 0.34); w.spaeter(0.09, () => this.zb.elementPrall(b.clone(), V(0, 1, 0), 0.6)); }); }
      w.spaeter(0.18, () => {
        if (i % 2 === 0) toene.spiele('schuss_pistole', { p: m, pegel: 0.45, tief: 3 });
        for (const t of this.ziele(m, d.r, 3)) { this.hieb(t, d.schaden, { art: 'schuss', wucht: 0.5, richtung: V(t.p.x - m.x, 0, t.p.z - m.z + 0.01).normalize(), reaktion: 'leicht', stopp: false }); w.puppen.langsam?.(t, 0.9, 0.5); if (i % 3 === 0) this.elementFolge?.(t, 0.6); }
      });
    });
  },

  // Magier Q: Riss vom Fuß 12 m nach vorn
  bodenriss(n, d) {
    const w = this.w, h = w.held, dir = this.vorne(), p = this.fuss(), blick = Math.atan2(dir.x, dir.z), neu = h.hat('Magier_Heben'), TREFF = 0.34;
    n.blick = blick; n.tempo = 0.2; n.dauer = TREFF + 0.35; w.handSeite = null;
    if (neu) h.spiele('Magier_Heben', { voll: true, ein: 0.06, aus: 0.25, tempo: 10 / 30 / TREFF }); else this.clip('boden', { tempo: 23 / 30 / TREFF });
    const L = Math.max(1.5, Math.min(d.weite, w.weltWeg(p.clone().setY(p.y + 1), dir, d.weite, 0.4)));
    this.zb.elementSammeln(this.handF(), TREFF, 1.2);
    w.spaeter(TREFF, () => {
      const m = this.aufBoden(p.clone().addScaledVector(dir, 0.7));
      this.tonBass('druck', {}, m); w.effekte.wucht?.({ wackeln: 9 });
      this.zb.bodenriss(m, { richtung: blick, weite: L, tempo: 18 });
      this.welleTreffer(m, blick, 0.15, L, 18, (t, r) => { this.hieb(t, d.schaden, { art: 'zauber', wucht: 1.2, richtung: V(r.x, 0.4, r.z).normalize(), reaktion: 'um' }); if (d.starr) w.puppen.betaeuben(t, d.starr, 0.5); this.elementFolge?.(t, 0.7); }, { schmal: 0.9 });
    });
  },
  // Magier E: Ring um ihn, stößt weg
  druckwelle(n, d) {
    const w = this.w, h = w.held, TREFF = 0.3;
    n.dauer = TREFF + 0.3; n.blick = this.blick(); n.tempo = 0.2; w.handSeite = null;
    if (h.hat('Magier_Ring')) h.spiele('Magier_Ring', { voll: true, ein: 0.06, aus: 0.25, tempo: 10 / 30 / TREFF }); else this.clip('boden', { tempo: 23 / 30 / TREFF });
    this.zb.elementSammeln(this.brustF(), TREFF, 1.6);
    w.spaeter(TREFF, () => {
      const m = this.aufBoden(this.fuss());
      this.zb.druckwelle(m, { r: d.r, tempo: 16 }); this.tonBass('druck', {}, m);
      w.effekte.wucht?.({ wackeln: 11 });
      this.welleTreffer(m, 0, Math.PI, d.r, 16, (t, r) => { this.hieb(t, d.schaden, { art: 'zauber', wucht: 1.2, richtung: r, reaktion: 'schwer' }); w.puppen.schub?.(t, r, d.stoss); if (d.langsam) w.puppen.langsam?.(t, d.langsam, 0.5); this.elementFolge?.(t, 0.6); });
      this.heilen(d.heil); this.zb.heilFunken(this.heldF(), 0.9, 0.9);
    });
  },
  // Magier R: etwas Großes aus dem Himmel. Kontur am Boden, bis es einschlägt
  einschlag(n, d) {
    const w = this.w, h = w.held, fk = this.fadenkreuz(d.weite), m = this.aufBoden(fk.ziel ? fk.ziel.p.clone() : fk.punkt, 10), RUF = 0.3;
    n.blick = Math.atan2(fk.richtung.x, fk.richtung.z); n.tempo = 0.15; n.dauer = RUF + 0.35; w.handSeite = null;
    if (h.hat('Magier_Ruf')) h.spiele('Magier_Ruf', { voll: true, ein: 0.06, aus: 0.25, tempo: 10 / 30 / RUF }); else this.clip('zauber', { tempo: 1.2 });
    this.zb.warnung('kreis', { m, r: d.r, vor: RUF + d.fall, wirkt: 0.3 });
    const vor = this.vorne(), oben = m.clone().add(V(vor.x * 12 - vor.z * 3, 11.5, vor.z * 12 + vor.x * 3));   // von hinten am Himmel, damit man den Sturz kommen sieht
    this.zb.elementSammeln({ folgen: () => oben }, RUF + 0.1, 3);
    w.spaeter(RUF, () => this.zb.himmelsturz(m, oben, { r: d.r, fall: d.fall }));   // der Sturz und sein Aufprall (magiebild.js)
    w.spaeter(RUF + d.fall, () => {
      if (toene.spiele('hammer_boden', { p: m, pegel: 0.7 })) w.bassKit?.('schlag', 1.3); else this.tonBass('druck', {}, m);
      w.effekte.wucht?.({ wackeln: 18 }); w.beiEinschlag?.(1);
      for (const t of this.ziele(m, d.r, 3.5)) { const q = V(t.p.x - m.x, 0, t.p.z - m.z), ab = q.length(); this.hieb(t, d.schaden * (1 - 0.35 * Math.min(1, ab / d.r)), { art: 'zauber', wucht: 1.5, richtung: ab > 0.1 ? q.normalize() : this.vorne(), reaktion: ab < d.r * 0.6 ? 'um' : 'schwer' }); w.puppen.betaeuben(t, 0.6, 0.5); this.elementFolge?.(t, 1); }
      if (d.nach) {   // der Krater wirkt nach: im Takt Schaden für alle, die darin stehen
        this.zb.elementZone(m, d.r * 0.85, d.nach);
        for (let i = 1; i <= d.nach; i++) w.spaeter(i - 0.3, () => { for (const t of this.ziele(m, d.r * 0.85)) { this.hieb(t, 7, { art: 'zauber', wucht: 0.4, reaktion: 'leicht', stopp: false }); this.elementFolge?.(t, 0.3); } });
      }
    });
  },
};
