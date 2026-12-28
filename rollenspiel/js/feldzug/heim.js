// Die Heimsuchung: Ist ein Akt zu Ende, geht über seinen Inseln der Blutmond auf. Dann lohnt es sich zurückzukehren (Tagebuch, Reisen):
// mehr Gegner, zäher und härter, drei Ränge, jeder einen Schritt krasser. Bricht der Held sie, bekommt er Aschesplitter und veredelt damit
// seine Ausrüstung (beutel.js). Zahlen, Namen und Regeln stehen in heim_daten.js, alles Erfundene ist austauschbar.
// Adresse &heim=1…3 (elbfurt.js baut die Insel danach um). Die Geschichte läuft auf einer Kopie, die nie gespeichert wird (stand.js,
// traumSetzen): große Gegner und Rätsel beginnen von vorn, Aufträge und Entscheidungen bleiben, wie sie sind.
// Im Raum gilt sie für alle: der Ersteller führt hin, jeder bekommt seinen eigenen Lohn.
// Jede Nacht ruft eine der Inseln unter einem Vorzeichen (k.nacht, nacht.js), dafür gibt es einmal je Nacht mehr.
// Bietet an: k.dienste.heim = { bekannt(), frei(insel), rang(insel), darf(insel, rang), splitter(), zahlen(n), geben(n), stand(), ruf(), naechte() }
import * as T from 'drei';
import { bereich, sichern } from './stand.js?v=n0.133';
import { RAENGE, HOECHSTER, HEIMINSELN, FREI, ERBE, RUF, faktoren } from './heim_daten.js?v=n0.133';
import { heimStand as S, heimFrei as frei, nachtNummer, rufHeute } from './ruf.js?v=n0.133';
import { vorzeichen } from './nacht.js?v=n0.133';
import { REGIONEN, regionVon } from '../regionen.js?v=n0.133';
import { titel } from './sachen.js?v=n0.133';
import { gefallen } from './helfer.js?v=n0.133';
import { ortsname } from './ort.js?v=n0.133';
import { HEIMTEXTE as TX } from './texte/heim.js?v=n0.133';
import { DURCHGANG } from '../durchgang.js?v=n0.133';
import * as toene from '../kampf/toene_datei.js?v=n0.133';

const BLUT = new T.Color('#e0141c');
const GLUT = { r: 2.3, nach: 1.25, schaden: 10 };                     // Gefallene platzen: Halbmesser (m), nach so vielen s
const JAGD = { ab: 45, spaet: 110, wieder: 18 };                      // Verfolger: frühestens und spätestens (s), Pause, wenn er abgehängt ist
const STELLEN = [11, 8, 5.5].flatMap(d => [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4].map(w => [w, d]));   // wo er aufsteigt: Winkel ab dem Rücken des Helden, Abstand (m)

// Unter dem Blutmond ist niemand da, mit dem man reden könnte; Geräte (Schieber) lassen sich weiter bedienen
export function traumOhneLeute(k) { const neu = k.ansprechen.neu.bind(k.ansprechen); k.ansprechen.neu = o => o.kampf ? neu(o) : () => {}; }

export function heim(k) {
  if (k.karte !== 'elbfurt' || k.test) return {};
  const D = k.dienste, I = String(k.insel), rang = k.heim || 0, R = RAENGE[rang], nacht = nachtNummer(), E = D.erzaehlen, handy = !!globalThis.HANDY?.an;
  const freiSehen = () => {   // neu zu Ende gegangene Akte
    const m = bereich('welt', { merke: {} }).merke, s = S(); let neu = false;
    for (const id of Object.keys(FREI)) if (!s.frei[id] && FREI[id](m)) { s.frei[id] = 1; neu = true; }
    if (neu) sichern('heim');
  };
  const hat = i => S().rang[i] || 0;
  D.heim = {
    bekannt: () => Object.keys(S().frei).length > 0, frei, rang: hat, darf: (i, r) => frei(i) && r <= hat(i) + 1,
    splitter: () => S().splitter, geben: n => { S().splitter += n; sichern('heim'); },
    zahlen: n => { const s = S(); if (s.splitter < n) return false; s.splitter -= n; sichern('heim'); return true; },
    stand: () => [HEIMINSELN.filter(i => frei(i) && hat(i)).length, HEIMINSELN.filter(frei).length],
  };
  // ruf: die Insel dieser Nacht (ruf.js); naechte: wie viele schon gebrochen sind und welche Beute als Nächstes kommt
  D.heim.ruf = rufHeute;
  D.heim.naechte = () => { const n = S().nacht.zahl, b = Object.keys(RUF.beute).map(Number).find(x => x > n); return { zahl: n, bis: b || 0, beute: b ? titel(RUF.beute[b]) : '' }; };
  // Erbstück einer Region: { id, da, von, hat }, da = gebrochene Inseln
  D.heim.erbe = r => { const l = HEIMINSELN.filter(i => regionVon(i).id === r), id = ERBE[r]; return id ? { id, da: l.filter(i => hat(i)).length, von: l.length, hat: !!D.hat?.(id) } : null; };
  // Stand je offener Region für den Auftrag im Tagebuch (auftraege.js, blutmond): gebrochene Inseln, davon im höchsten Rang, Erbstück
  D.heim.regionen = () => REGIONEN.filter(r => S().frei[r.id]).map(r => { const l = HEIMINSELN.filter(i => r.inseln.includes(i)), id = ERBE[r.id];
    return { id: r.id, name: r.titel, ort: TX.orte[r.id] || 'in ' + r.titel, von: l.length, da: l.filter(i => hat(i)).length, hoch: l.filter(i => hat(i) >= HOECHSTER).length, erbe: id && titel(id) }; });
  const auftrag = () => { if (E && D.heim.bekannt() && !E.lage.stufe('blutmond')) E.folgen({ stufe: { blutmond: 'gehoert' } }); };
  const erben = () => { for (const r of Object.keys(ERBE)) { const e = D.heim.erbe(r), g = S().gesagt; if (e.hat || g['erbe_' + r] || e.da < e.von) continue; g['erbe_' + r] = 1; sichern('heim'); D.geben({ sache: e.id }); return; } };
  if (!rang) freiSehen();
  const stoert = () => document.body.classList.contains('im-gespraech') || document.body.classList.contains('im-schluss') || E?.offen();

  // ---------- Insel wie sonst: nur einmal sagen, dass es das jetzt gibt ----------
  if (!rang) {
    let t = 0, fertig = false; return { schritt(dt, spielt) {
      if (fertig || !spielt || stoert() || k.waffen.imKampf() || (t += dt) < 9) return; t = 0;
      if (S().gesagt.frei) {
        auftrag(); erben(); if (S().nacht.gehoert === nacht) { fertig = true; return; }   // einmal je Nacht: welche Insel ruft
        const r = D.heim.ruf(); fertig = true; S().nacht.gehoert = nacht; sichern('heim'); if (r && !r.da) k.anzeige.meldung({ text: `${TX.ruf.kopf}: ${ortsname(r.insel)}`, unter: `${r.name}. ${handy ? TX.ruf.wegHandy : TX.ruf.weg}` }); return;
      }
      freiSehen(); if (!D.heim.bekannt()) return;
      S().gesagt.frei = 1; S().nacht.gehoert = nacht; sichern('heim'); k.anzeige.meldung({ text: TX.frei[0], unter: handy ? TX.frei[2] : TX.frei[1] }); k.waffen.spaeter(20, auftrag);
    }, pruef: { heim: { S, D: D.heim } } };
  }

  // ---------- Heimgesucht ----------
  const G = k.gegner, Gr = G.gruppen, B = k.boss, F = k.steuerung.fuss, fx = n => k.lokalFx(n), gaben = k.waffen.fk.gaben, fuehrt = () => k.netz?.fuehrt !== false;
  const sagen = E?.sagen.bind(E); if (E) { E.starten = () => false; E.sagen = () => {}; }   // die Geschichte schweigt: keine Gespräche, keine Gedanken, keine Aufträge am Rand
  document.body.classList.add('heimgesucht'); DURCHGANG.beimAbbau(() => document.body.classList.remove('heimgesucht'));
  const V = vorzeichen(k, k.nacht), Z = V ? TX.zeichen[k.nacht] : null, kopf = (Z ? Z.name : TX.titel) + ' ' + R.name, eile = V?.N.jagd;   // V: Vorzeichen, wenn die Insel gerufen hat; eile: der Verfolger kommt früh
  gaben.heim = faktoren(I, rang, k.nacht); gaben.nacht = V?.N.werte || {}; DURCHGANG.beimAbbau(() => { gaben.nacht = {}; }); G.umrissFarbe = BLUT;
  if (k.uebergang) { k.uebergang.heimNach = z => { const r = D.heim.ruf(); return r && r.insel === String(z) && !r.da ? r.wert : D.heim.darf(String(z), rang) ? rang : 0; }; k.uebergang.zu = () => gebrochen ? '' : TX.zu; }   // fort geht es vorher nur über das Tagebuch
  const tafel = document.createElement('div'); tafel.id = 'heim'; tafel.innerHTML = '<b></b><span></span>'; document.body.append(tafel);
  const jaeger = Gr.find(g => g.jagd) || null, andere = Gr.filter(g => g !== jaeger), offen = () => andere.filter(g => !gefallen(g)).length;
  // Der Verfolger gehört dazu: kam er bis zuletzt nicht, steigt er jetzt aus dem Boden. Nur wenn um den Helden nirgends Platz ist, geht es ohne ihn
  const haupt = () => B ? !!B.besiegt : andere.length > 0 && !offen(), fertig = () => haupt() && (!jaeger || jaeger.zustand === 'besiegt' || ohneIhn > 25);
  const zeile = (titel, text) => { if (tafel._s === titel + text) return; tafel._s = titel + text; tafel.firstChild.textContent = titel; tafel.lastChild.textContent = text; };
  let da = 0, takt = 0, gebrochen = false, gesagt = false, jagd = 0, jagdT = 0, wieder = 0, ohneIhn = 0, warHaupt = false, erlegt = false;

  // Verfolger: wartet versteckt, bis er hinter dem Helden aus dem Boden steigt
  if (jaeger) { jaeger.sperre = () => !jagd; for (const g of jaeger.glieder) G.schlafen(g); }
  const _r = new T.Vector3(), _a = new T.Vector3();
  const jagen = () => {
    const b = k.steuerung.blick + Math.PI;
    for (const [w, d] of STELLEN) {
      _r.set(Math.sin(b + w), 0, Math.cos(b + w)); _a.set(F.x, F.y + 1.2, F.z);
      if (k.kam.frei(_a, _r, d + 0.8) < d + 0.6) continue;
      const p = k.waffen.boden(_a.addScaledVector(_r, d), 3); if (!p || Math.abs(p.y - F.y) > 0.3 * d) continue;
      jagd = 1; for (const g of jaeger.glieder) { g.platz.p.copy(p); g.platz.blick = Math.atan2(F.x - p.x, F.z - p.z); }
      G.lauern(jaeger); G.gruppeWecken(jaeger);
      fx('rauch')(p.clone().setY(p.y + 0.6), { n: 16, farbe: '#2b0c10', groesse: 1.4, dauer: 2.2, tempo: 1.6 }); fx('ring')(p.clone().setY(p.y + 0.04), '#c0202c', 2.6, 0.8);
      k.anzeige.meldung({ text: TX.verfolger[0], unter: TX.verfolger[1] }); return;
    }
  };
  const jagdSchritt = dt => {
    if (!jaeger || !fuehrt() || gebrochen) return;
    if (jagd && jaeger.zustand === 'lauern') { jagd = 0; wieder = eile || JAGD.wieder; for (const g of jaeger.glieder) G.schlafen(g); }   // abgehängt: er kommt noch einmal
    if (jagd || jaeger.zustand === 'besiegt' || (wieder -= dt) > 0 || k.zustand.tot || (jagdT -= dt) > 0) return; jagdT = 1.5;
    if (da > (eile || JAGD.spaet) || haupt() || (da > JAGD.ab && andere.some(gefallen))) jagen();
  };

  // Glutherzen: wer fällt, glüht am Boden nach und platzt. Jeder im Raum zeigt es selbst und nimmt nur seinen eigenen Schaden
  const tote = new Set(), herzen = [];
  const herzSchritt = dt => {
    if (!R.glut) return;
    for (const g of G.liste) {
      if (!g.tot) { if (tote.size) tote.delete(g); continue; } if (tote.has(g)) continue; tote.add(g);
      if (da < 1 || !g.gr || g.gr === jaeger || g.art === 'siecher') continue;   // der Siecher platzt schon von sich aus
      const h = { g, t: 0, p: g.p.clone() }; h.z = k.effekte.zeichen?.setzen({ art: 'warn', farbe: '#ff3a18', p: h.p, r: GLUT.r, dauer: GLUT.nach + 0.15, fn: (z, u) => { z.p.copy(h.p); z.u = Math.min(1, u * 1.12); } }); herzen.push(h);
    }
    for (let i = herzen.length; i--;) {
      const h = herzen[i]; if (h.t < GLUT.nach * 0.6) h.p.set(h.g.p.x, h.g.p.y, h.g.p.z);   // solange er noch fällt, wandert der Kreis mit
      if ((h.t += dt) < GLUT.nach) continue; herzen.splice(i, 1);
      const p = h.p.clone().setY(h.p.y + 0.5); fx('feuer')(p.clone(), 1.5, { dauer: 0.8, welle: 0, erde: false }); k.effekte.splitter?.(p, { n: 12, farbe: '#7a1218', tempo: 5, dauer: 0.8, groesse: 0.08, stoff: 'blut' }); fx('ring')(p.clone().setY(h.p.y + 0.04), '#ff4a22', GLUT.r, 0.35);
      toene.spiele('feuerball_einschlag', { p, pegel: 0.75 });
      const x = F.x - h.p.x, z = F.z - h.p.z, l = Math.hypot(x, z);
      if (l < GLUT.r && Math.abs(F.y - h.p.y) < 1.7 && !k.zustand.tot) G.beiTreffer?.({ schaden: Math.round(GLUT.schaden * (1 - 0.35 * l / GLUT.r)), richtung: new T.Vector3(x, 0, z + 0.01).normalize(), wucht: 1.1, schwer: false });
    }
  };

  const brechen = () => {
    gebrochen = true; tafel.classList.add('gebrochen');
    if (da < 4) { zeile(kopf, TX.schon); return; }   // kam dazu, als es schon vorbei war
    const s = S(), erst = rang > hat(I), n = erst ? R.splitter : R.wieder; if (erst) s.rang[I] = rang; s.splitter += n;
    // Die gerufene Insel, einmal je Nacht: mehr Lohn und nach einigen Nächten Beute. Es zählt die Nacht, in der er ankam
    const ruf = !!V && s.nacht.gebrochen !== nacht; if (ruf) { s.nacht.gebrochen = nacht; s.nacht.zahl++; s.splitter += RUF.splitter; } const stueck = ruf && RUF.beute[s.nacht.zahl]; sichern('heim');
    k.tageszeit.loesen(9); G.umrissFarbe = null;   // der Morgen kommt
    zeile(TX.gebrochen, handy ? TX.weiterHandy : TX.weiter);
    k.waffen.spaeter(2.2, () => { k.anzeige.meldung({ ort: true, text: TX.gebrochen, unter: `${n + (ruf ? RUF.splitter : 0)} ${TX.splitter[1]}${ruf ? ', ' + TX.ruf.lohn(s.nacht.zahl) : ''}` }); D.geben?.({ taler: Math.round(R.taler * (erst ? 1 : 0.4)) + (ruf ? RUF.taler : 0), trank: 1 }); });
    if (stueck) k.waffen.spaeter(6, () => D.geben?.({ sache: stueck }));
    if (erst && !s.gesagt.edel) k.waffen.spaeter(9, () => { S().gesagt.edel = 1; sichern('heim'); k.anzeige.meldung({ text: TX.edel[0], unter: handy ? TX.edel[2] : TX.edel[1] }); });
    sagen?.(Z?.nachher || TX.nachher[rang]); k.waffen.spaeter(erst && !s.gesagt.edel ? 15 : 8, erben);
  };

  return {
    schritt(dt, spielt) {
      gaben.heim = faktoren(I, rang, k.nacht);   // auch nach einem Wechsel der Klasse
      if (spielt) da += dt;
      if (spielt && !gesagt && da > 6.5) { gesagt = true; k.anzeige.meldung({ text: kopf, unter: Z ? Z.regel : R.text }); sagen?.(Z ? Z.ankunft : TX.ankunft[rang]); V?.los(); }
      if (V && spielt && !gebrochen && da > 8) V.schritt(dt); if (V && jaeger?.zustand === 'besiegt' && !erlegt) { erlegt = true; V.jaegerTot(); }
      herzSchritt(dt); if (spielt) jagdSchritt(dt);
      if ((takt -= dt) > 0) return; takt = 0.3; ohneIhn = haupt() && jaeger?.zustand === 'lauern' ? ohneIhn + 0.3 : 0;
      if (gebrochen) return; if (da > 1.5 && fertig()) { brechen(); return; }
      if (haupt() && !warHaupt) { warHaupt = true; wieder = Math.min(wieder, 4); }   // ein Atemzug, dann kommt er
      zeile(kopf, haupt() ? TX.nochEr : B ? TX.herr : TX.gruppen(offen()));
    },
    pruef: { heim: { S, D: D.heim, offen, fertig, jaeger, jagen, brechen, herzen, V, get da() { return da; }, set da(x) { da = x; } } },
  };
}
