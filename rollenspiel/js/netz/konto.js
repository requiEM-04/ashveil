// Wer bin ich, wer sind meine Freunde. Alles im Browser gespeichert (für den Test zu zweit reicht das).
// Jeder hat eine eigene Zufallsnummer; der Name ist der des Kontos (angemeldet) oder selbst gewählt (Gast). Mit ?profil=x getrennte Speicher (Tests mit zwei Fenstern).
const P = new URLSearchParams(location.search);
const VOR = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : '');
const lies = (k, d) => { try { const v = localStorage.getItem(VOR + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const schreib = (k, v) => { try { localStorage.setItem(VOR + k, JSON.stringify(v)); } catch (e) { /* ohne Speicher */ } };

// Freundescode: 6 Zeichen aus der Nummer, gut vorlesbar (ohne 0/O, 1/I)
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function codeVon(id) {
  let h = 2166136261;
  for (const c of id) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  let s = '';
  for (let i = 0; i < 6; i++) { s += ZEICHEN[h % 32]; h = (Math.floor(h / 32) ^ Math.imul(i + 7, 2654435761)) >>> 0; }
  return s.slice(0, 3) + '-' + s.slice(3);
}

export function nameOk(n) { return typeof n === 'string' && n.trim().length >= 2 && n.trim().length <= 16 && /^[A-Za-zÄÖÜäöüß0-9 _.-]+$/.test(n.trim()); }

export class Konto {
  constructor() {
    let gast = lies('ich', null);
    if (!gast?.id) { gast = { id: crypto.randomUUID(), name: '' }; schreib('ich', gast); }
    // Angemeldet (konto/konto.js legt Name und Nummer unter ashveil.konto ab): der Name des Kontos gilt, er ist nicht änderbar.
    // Die Nummer im Treffpunkt bleibt die eigene Zufallsnummer, die Konto-Nummer geht nicht in die öffentlichen Kanäle.
    const k = lies('konto', null);
    this.konto = !!k?.name;
    this.id = gast.id;
    this.name = (this.konto ? k.name : gast.name) || P.get('name') || '';
    if (!gast.name && P.get('name')) { gast.name = P.get('name'); schreib('ich', gast); }
    this.code = codeVon(this.id);
    this.freunde = lies('freunde', []);       // [{ id, name, code, bild, klasse, seit }]
    this.bild = lies('profilbild', null);     // kleines Bild des eigenen Helden (data:image/webp)
    this.klasse = 'alle'; this.verfall = 0;   // Verderbnis des Helden, 0 … 1 (verfall.js)
    this.element = null; this.stufe = 1;      // für das Aussehen (figuren56.js)
  }
  get anzeigeName() { return this.name || 'Gast ' + this.code.slice(0, 3); }
  nameSetzen(n) {
    if (this.konto || !nameOk(n)) return false;
    this.name = n.trim();
    const g = lies('ich', {}); g.name = this.name; schreib('ich', g);
    return true;
  }
  bildSetzen(url) { this.bild = url; schreib('profilbild', url); }
  // Was andere von mir sehen
  profil() { return { id: this.id, name: this.anzeigeName, code: this.code, klasse: this.klasse, element: this.element, stufe: this.stufe, verfall: this.verfall, bild: this.bild }; }

  istFreund(id) { return this.freunde.some(f => f.id === id); }
  freundMerken(p) {
    if (!p?.id || p.id === this.id) return;
    const alt = this.freunde.find(f => f.id === p.id);
    const neu = { id: p.id, name: p.name, code: p.code || codeVon(p.id), bild: p.bild || alt?.bild || null, klasse: p.klasse || alt?.klasse || 'alle', seit: alt?.seit || Date.now() };
    this.freunde = [...this.freunde.filter(f => f.id !== p.id), neu];
    schreib('freunde', this.freunde);
  }
  // Profil eines Freundes aktualisieren, wenn er online gesehen wird (Name, Bild, Klasse ändern sich)
  freundSehen(p) { if (this.istFreund(p.id)) this.freundMerken(p); }
  freundEntfernen(id) { this.freunde = this.freunde.filter(f => f.id !== id); schreib('freunde', this.freunde); }
}
