// Treffpunkt aller, die das Spiel gerade offen haben: wer ist online (für die Freundesliste), Einladungen, Freundschaftsanfragen.
// Kanal „ashveil-lobby“. Jeder zeigt dort sein Profil (Name, Code, Klasse, Bild) und den Raum, in dem er gerade ist.
import { kanalOeffnen } from './kanal.js?v=n0.14b';

export class Lobby {
  constructor(konto, { beiEinladung, beiAnfrage, beiAenderung, beiMeldung }) {
    Object.assign(this, { konto, beiEinladung, beiAnfrage, beiAenderung, beiMeldung });
    this.online = new Map();    // id -> Profil (ohne mich)
    this.raum = null;
    this.kanal = null;
    this.anfragen = new Map();  // id -> Profil, offene Anfragen an mich
  }

  async start() {
    const k = this.kanal = await kanalOeffnen('ashveil-lobby', this.konto.id);
    k.beiNachricht(m => this.nachricht(m));
    k.beiPraesenz(l => {
      this.online = new Map(l.filter(p => p.id !== this.konto.id).map(p => [p.id, p]));
      for (const p of this.online.values()) this.konto.freundSehen(p);
      this.beiAenderung?.();
    });
    await this.profilNeu();
    return k;
  }
  get fehler() { return this.kanal?.fehler || null; }
  get nurLokal() { return this.kanal?.art === 'lokal'; }

  profilNeu(raum = this.raum) {
    this.raum = raum;
    return this.kanal?.praesenz({ ...this.konto.profil(), raum: raum || null });
  }

  senden(an, typ, daten = {}) { this.kanal?.senden({ an, von: this.konto.id, typ, ...daten }); }

  // Freund in meinen Raum holen
  einladen(id, raum) { this.senden(id, 'einladung', { raum, profil: this.konto.profil() }); }

  // Freund über seinen Code hinzufügen: er muss gerade online sein, dann bekommt er eine Anfrage
  anfragen_(code) {
    code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length === 6) code = code.slice(0, 3) + '-' + code.slice(3);
    if (code === this.konto.code) return 'eigener';
    const p = [...this.online.values()].find(x => x.code === code);
    if (!p) return 'offline';
    if (this.konto.istFreund(p.id)) return 'schon';
    this.senden(p.id, 'anfrage', { profil: this.konto.profil() });
    return 'gesendet';
  }
  // Im selben Raum: direkt befreunden (beide sehen den Knopf, wer klickt, fragt an)
  anfragenId(id) { this.senden(id, 'anfrage', { profil: this.konto.profil() }); }

  annehmen(id) {
    const p = this.anfragen.get(id) || this.online.get(id);
    if (!p) return;
    this.anfragen.delete(id);
    this.konto.freundMerken(p);
    this.senden(id, 'ja', { profil: this.konto.profil() });
    this.beiAenderung?.();
  }
  ablehnen(id) { this.anfragen.delete(id); this.senden(id, 'nein'); this.beiAenderung?.(); }

  nachricht(m) {
    if (!m || m.an !== this.konto.id || !m.von) return;
    if (m.typ === 'einladung') this.beiEinladung?.({ von: m.profil, raum: m.raum });
    else if (m.typ === 'anfrage') {
      if (this.konto.istFreund(m.von)) { this.senden(m.von, 'ja', { profil: this.konto.profil() }); return; }
      this.anfragen.set(m.von, m.profil); this.beiAnfrage?.(m.profil); this.beiAenderung?.();
    } else if (m.typ === 'ja') {
      this.konto.freundMerken(m.profil); this.beiMeldung?.(m.profil.name + ' ist jetzt dein Freund.'); this.beiAenderung?.();
    } else if (m.typ === 'nein') this.beiMeldung?.('Anfrage wurde abgelehnt.');
  }

  istOnline(id) { return this.online.has(id); }
  stop() { this.kanal?.verlassen(); this.kanal = null; }
}
