// Locker stehen (clips/locker.glb): Ohne Kampf, Angriff und Zielen steht der Held entspannt, statt dauernd in der Garde zu lauern.
// <Klasse>_Locker (Schleife), _Ab (aus der Garde heraus, die Füße setzen um), _Auf (zurück in die Garde). Fehlen die Clips, bleibt alles wie vorher.
const KLASSE = { krieger: ['schwert', 'Krieger'], schurke: ['schwert', 'Schurke'], schuetze: ['muskete', 'Schuetze'], magier: ['buch', 'Magier'] };
const NACH = 3.9;   // s nach der letzten Kampfhandlung (knapp unter den 4 s, nach denen der Magier die Hand senkt)

export class Locker {
  constructor() { this.ruhig = Infinity; this.an = false; this.geste = null; }
  // Haltung im lockeren Stand, sonst null. Beim Gehen und in der Luft führt der Gang (lauf und luft 0)
  haltung(w) {
    if (!this.an) return null;
    const [waffe, name] = KLASSE[w.klasse] || [];
    return name && w.waffe.name === waffe && w.held.hat(name + '_Locker') ? this.lage?.name === name + '_Locker' ? this.lage : (this.lage = { name: name + '_Locker', schleife: true, lauf: 0, luft: 0, voll: true, ein: 0.35 }) : null;
  }
  // Kampf gerade erst vorbei: die Garde bleibt noch stehen und geht dann mit _Ab in den lockeren Stand über
  wach(w) { return !this.an && w.held.hat((KLASSE[w.klasse]?.[1] || '') + '_Locker'); }
  // je Schritt vor der Waffe. eingriff: der Spieler greift an, zielt oder zaubert; kampf: ein Gegner ist hinter ihm her
  bild(dt, w, eingriff, kampf) {
    const h = w.held, s = w.steuerung, neu = this.ruhig === Infinity, war = this.an;
    this.ruhig = eingriff || kampf ? 0 : this.ruhig + dt;
    this.an = this.ruhig > NACH;
    const steht = s.amBoden && Math.hypot(s.v.x, s.v.z) < 0.4;
    if (this.geste && (h.einmal?.name !== this.geste || !steht)) { if (h.einmal?.name === this.geste) h.einmalStop(0.25); this.geste = null; }
    const L = this.haltung(w), G = w.waffe.haltung;
    if (this.an !== war) {
      const name = KLASSE[w.klasse]?.[1] + (this.an ? '_Ab' : '_Auf');
      if (steht && !neu && !eingriff && !h.einmal && (this.an ? h.haltung?.name === G.name : h.haltung?.name === this.lage?.name) && h.hat(name)) {
        this.geste = name; h.spiele(name, { voll: true, ein: 0.1, aus: 0.2 });
      }
      if (!this.an && h.haltung?.name === this.lage?.name) h.halte(G.name, G);
    }
    // Garde oder gar keine Haltung: beides weicht dem lockeren Stand. Alles andere (Zielen, Laden) bleibt, bis es selbst endet
    if (L && (!h.haltung || h.haltung.name === G.name)) h.halte(L.name, L);
  }
}
