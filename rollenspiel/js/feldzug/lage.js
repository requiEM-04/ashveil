// Lage der Geschichte: was der Held entschieden hat und wer was von ihm hält. Liegt im Feldzug-Stand (stand.js), Bereiche:
//   auftraege { stufe: { tor, bruecke, archiv }, chronik: [Text] }   gunst { konrad … , ruf: { rom … }, verderbnis }
//   welt { merke: { schluessel: 1 }, herkunft, gesagt: { 'figur.knoten.nr': 1 } }
// Jeder Spieler hat seine eigene Lage, auch im Raum. Die Texte (texte/) fragen sie über Lage ab und ändern sie nur über wirken().
import { bereich, sichern } from './stand.js?v=n0.125';
import { BANDEN } from '../erschaffung/daten.js?v=n0.125';

// Ruf: die Mächte der Region. Gunst: die fünf Hauptfiguren.
export const MAECHTE = {
  rom: { name: 'Rom', unter: 'Das Belagerungsheer' }, stadt: { name: 'Die Stadt', dat: 'der Stadt', unter: 'Die Protestanten' }, weisheit: { name: 'Häuser der Weisheit', dat: 'den Häusern der Weisheit', unter: 'Das Kaliphat' },
  collegium: { name: 'Collegium Ballisticum', unter: 'Der Freistaat' }, nacht: { name: 'Die Erste Nacht', unter: 'Legion der Lilith' },
};
export const FIGUREN = {
  konrad: { name: 'Bruder Konrad Asch', kurz: 'Konrad', unter: 'Ordensritter' }, margarete: { name: 'Margarete Holl', kurz: 'Margarete', unter: 'Predigerin der Stadt' },
  yahya: { name: 'Yahya ibn Rashid', kurz: 'Yahya', unter: 'Übersetzer' }, jost: { name: 'Jost Wendel', kurz: 'Jost', unter: 'Kanonier' }, ilka: { name: 'Ilka', kurz: 'Ilka', unter: 'Überläuferin' },
};
const RUF_WORT = [[-3, 'verfeindet'], [-1, 'misstrauisch'], [0, 'unbekannt'], [2, 'geduldet'], [4, 'geachtet'], [99, 'vertraut']];
const GUNST_WORT = [[-3, 'will dich hängen sehen'], [-1, 'traut dir nicht'], [0, 'kennt dich kaum'], [2, 'achtet dich'], [99, 'steht zu dir']];
const wort = (l, n) => l.find(([bis]) => n <= bis)[1];
export const rufWort = n => wort(RUF_WORT, n), gunstWort = n => wort(GUNST_WORT, n);

// Proben: 2W6 + Wert gegen ein Ziel. Grundwerte je Klasse, solange die Ausrüstung (k.dienste.bonus) nichts anderes sagt
export const PROBEN = { nah: 'Nah', fern: 'Fern', bew: 'Bewegung', wille: 'Wille' };
const GRUND = { krieger: { nah: 2, fern: 1, bew: 1, wille: 1 }, schurke: { nah: 1, fern: 1, bew: 2, wille: 0 }, schuetze: { nah: 0, fern: 2, bew: 1, wille: 1 }, magier: { nah: 0, fern: 1, bew: 1, wille: 2 } };

const auftraege = () => bereich('auftraege', { stufe: {}, chronik: [] });
const gunst = () => bereich('gunst', { figur: {}, ruf: {}, verderbnis: 0 });
const welt = () => bereich('welt', { merke: {}, herkunft: null, gesagt: {} });

// Schlüssel der Region (elbfurt.js: archiv, truhe_dach, torZu, pulver, bresche; dazu die der Gespräche)
export const gemerkt = k => !!welt().merke[k];
export function merken(k) { const w = welt(); if (w.merke[k]) return false; w.merke[k] = 1; sichern('welt'); return true; }

// Verderbnis je Stufe
export const VERFALL = { schaden: 0.04, trank: -0.15 };
export class Lage {
  constructor({ dienste = {}, klasse = () => 'krieger', element = () => null, zustand = null } = {}) { Object.assign(this, { dienste, _klasse: klasse, _element: element, zustand }); }
  get klasse() { return this._klasse(); }
  get element() { return this._element(); }
  get herkunft() { return welt().herkunft; }
  // Aus der Heldenerschaffung (Bereich „held“): ohne sie ist alles leer, dann gelten die Antworten für jeden
  get vorher() { const h = bereich('held'); return h.fertig ? h : null; }
  get bande() { return this.vorher?.bande || null; }
  get rubrik() { return this.vorher?.rubrik || null; }
  get name() { return this.vorher?.name || ''; }
  kann(k) { return this.vorher?.hintergrund === k; }       // krieg, schrift, handwerk, wunden, strasse, gebet
  schwur(id) { return this.vorher?.schwur === id; }        // wacht, gnade, wort, spiel, zorn, neugier
  // Wer sich vorgestellt hat, bringt den Ruf seiner Bande mit
  get bandenRuf() { return BANDEN[this.bande]?.ruf || {}; }
  get verderbnis() { return gunst().verderbnis + (this.schwur('neugier') ? 1 : 0); }
  // 0 … 1 in Vierteln: so viel Schaden mehr, so viel schwächer wirken Heiltränke, so weit sieht man es dem Helden an (gaben.js, folgen.js)
  get verfall() { return Math.max(0, Math.min(4, this.verderbnis)) / 4; }
  get chronik() { return auftraege().chronik; }
  merke(...k) { return k.every(x => gemerkt(x) || (x === 'zeichenkunde' && this.schwur('neugier'))); }
  eins(...k) { return k.some(gemerkt); }          // mindestens eines davon
  stufe(a) { return auftraege().stufe[a] || null; }
  ruf(m) { return gunst().ruf[m] || 0; }
  // Händler einer Macht: Faktor auf die Preise und die Zeile dazu
  handel(m) { const r = this.ruf(m); return r >= 4 ? 0.9 : r >= 2 ? 0.95 : r <= -2 ? 1.1 : 1; }
  handelText(m) { const h = this.handel(m), p = Math.round(Math.abs(1 - h) * 100); return p ? `Dein Ruf bei ${MAECHTE[m].dat || MAECHTE[m].name}: ${rufWort(this.ruf(m))}. Alles ${p} % ${h < 1 ? 'billiger' : 'teurer'}.` : ''; }
  gunst(f) { return (gunst().figur[f] || 0) - (this.schwur('spiel') && (f === 'konrad' || f === 'margarete') ? 1 : 0); }   // die Frommen und der Spieler
  hat(s) { return this.dienste.hat ? !!this.dienste.hat(s) : gemerkt('hat_' + s); }
  gesagt(k) { return !!welt().gesagt[k]; }
  sagen(k) { const w = welt(); if (!w.gesagt[k]) { w.gesagt[k] = 1; sichern('welt'); } }

  // Summe einer Probe: [{ name, n }], erste Zeile der Wert des Helden, danach was die Lage dazugibt
  probeWerte(art, dazu = null) {
    const b = this.dienste.bonus?.(art), l = [{ name: PROBEN[art], n: Number.isFinite(b) ? b : GRUND[this.klasse]?.[art] ?? 1 }];
    for (const [name, n, wenn] of dazu || []) if (!wenn || wenn(this)) l.push({ name, n });
    return l;
  }

  // Folgen einer Antwort. o: { merke, stufe: { auftrag: 'stufe' }, gunst: { figur: n }, ruf: { macht: n }, herkunft, chronik, verderbnis, geben, nehmen, zahlen, heilen }
  // Gibt zurück, was sich geändert hat, für die Zeile unter dem Gespräch: [{ art, name, n }]
  // lohn: Kennung der Belohnung, jede kommt nur einmal je Held, auch wenn er den Feldzug von vorn beginnt
  wirken(o, lohn = null) {
    const neu = []; if (!o) return neu;
    if (o.herkunft) welt().herkunft = o.herkunft;
    for (const k of [].concat(o.merke || [])) welt().merke[k] = 1;
    const G = gunst();
    for (const [f, n] of Object.entries(o.gunst || {})) { G.figur[f] = Math.max(-5, Math.min(5, (G.figur[f] || 0) + n)); neu.push({ art: 'gunst', name: FIGUREN[f].kurz, n }); }
    for (const [m, n] of Object.entries(o.ruf || {})) { G.ruf[m] = Math.max(-5, Math.min(6, (G.ruf[m] || 0) + n)); neu.push({ art: 'ruf', name: MAECHTE[m].name, n }); }
    if (o.verderbnis) { G.verderbnis += o.verderbnis; neu.push({ art: 'verderbnis', name: 'Verderbnis', n: o.verderbnis }); }
    const A = auftraege();
    for (const [a, s] of Object.entries(o.stufe || {})) if (A.stufe[a] !== s) { neu.push({ art: 'auftrag', name: a, neu: !A.stufe[a], stufe: s }); A.stufe[a] = s; }
    if (o.chronik && !A.chronik.includes(o.chronik)) A.chronik.push(o.chronik);
    if (o.nehmen) { delete welt().merke['hat_' + o.nehmen]; this.dienste.nehmen?.(o.nehmen); neu.push({ art: 'weg', name: o.nehmen }); }
    if (o.geben && (!lohn || this.einmalig(lohn))) {
      for (const s of [].concat(o.geben.sache || [])) welt().merke['hat_' + s] = 1;   // gilt auch ohne Beutel
      this.dienste.geben ? this.dienste.geben(o.geben) : o.geben.xp && this.zustand?.erfahrung(o.geben.xp);
      neu.push({ art: 'lohn', ...o.geben });
    }
    if (o.zahlen && this.dienste.zahlen?.(o.zahlen)) neu.push({ art: 'gezahlt', n: o.zahlen });
    if (o.heilen && this.zustand) { this.zustand.leben = this.zustand.max; neu.push({ art: 'heilen' }); }
    for (const b of ['auftraege', 'gunst', 'welt']) sichern(b);
    return neu;
  }
  // Feldzug von vorn: Entscheidungen, Ruf und Gunst weg, der Held mit Stufe und Ausrüstung bleibt. Belohnungen gibt es nur einmal (belohnt)
  neuBeginnen() {
    const b = welt().belohnt;
    for (const n of ['auftraege', 'gunst', 'welt']) { const o = bereich(n); for (const k of Object.keys(o)) delete o[k]; }
    auftraege(); gunst(); const w = welt(); if (b) w.belohnt = b;
    for (const n of ['auftraege', 'gunst', 'welt']) sichern(n);
  }
  // Eine Belohnung, die auch nach „von vorn“ nicht noch einmal kommt
  einmalig(k) { const w = welt(), b = w.belohnt ||= {}; if (b[k]) return false; b[k] = 1; sichern('welt'); return true; }
}
