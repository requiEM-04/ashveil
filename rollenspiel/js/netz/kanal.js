// Kanäle für Treffpunkt und Verbindungsaufbau. Zwei Wege mit derselben Schnittstelle:
//  - Supabase Realtime (live): öffentliche Kanäle mit dem publishable Key aus js/config.js, Broadcast + Presence.
//  - Lokal (Tests): BroadcastChannel zwischen Tabs desselben Browsers, Presence wird mit Lebenszeichen nachgebaut.
// Mit ?netz=lokal immer lokal. Ohne Supabase (Datei fehlt, offline) fällt alles auf lokal zurück.
import { supabaseLaden } from '../konto/supabase_laden.js?v=n0.116';
const P = new URLSearchParams(location.search);

let supaVersprechen = null;
// Kanäle, die gerade schließen (Thema → Versprechen). Wechsel im Tab (Insel im Raum, Hauptmenü und zurück): supabase-js gibt für
// dasselbe Thema den alten, noch schließenden Kanal zurück, solange er nicht ganz weg ist; dann ginge subscribe nicht.
const SCHLIESST = new Map();
const warte = ms => new Promise(r => setTimeout(r, ms));
function supabaseHolen() {
  if (supaVersprechen) return supaVersprechen;
  supaVersprechen = (async () => {
    if (P.get('netz') === 'lokal') return null;
    const { CONFIG } = await import('../../../js/config.js');
    if (!CONFIG?.url) return null;
    await supabaseLaden();   // einmal je Seite, auch wenn das Konto (konto/konto.js) gleichzeitig fragt
    // Eigener Client ohne Sitzung: Kanäle brauchen kein Konto (die Anmeldung hat konto/konto.js unter eigenem Speicher)
    return window.supabase.createClient(CONFIG.url, CONFIG.key, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: 'ashveil.netz' },
      realtime: { params: { eventsPerSecond: 40 } },
    });
  })().catch(e => { console.warn('Netz: Supabase nicht verfügbar, nur lokal', e); return null; });
  return supaVersprechen;
}

// Ein Kanal: senden(daten), beiNachricht(fn), praesenz(daten) setzt die eigene Anwesenheit, beiPraesenz(fn(liste)).
class SupaKanal {
  constructor(sb, name, ichId) {
    this.art = 'supabase';
    this.sb = sb; this.name = name; this.ichId = ichId;
    this.hoerer = []; this.praesenzHoerer = []; this.liste = [];
    this.eigen = null; this.bereit = false; this.fehler = null;
    this.ch = sb.channel(name, { config: { broadcast: { self: false, ack: false }, presence: { key: ichId } } });
    this.ch.on('broadcast', { event: 'n' }, ({ payload }) => { for (const f of this.hoerer) f(payload); });
    this.ch.on('presence', { event: 'sync' }, () => {
      const st = this.ch.presenceState();
      this.liste = Object.entries(st).map(([id, metas]) => ({ ...(metas[metas.length - 1] || {}), id }));
      for (const f of this.praesenzHoerer) f(this.liste);
    });
  }
  verbinden() {
    return new Promise(ok => {
      let fertig = false;
      const ende = (z) => { if (!fertig) { fertig = true; ok(z); } };
      this.ch.subscribe(async (status, err) => {
        if (status === 'SUBSCRIBED') { this.bereit = true; if (this.eigen) await this.ch.track(this.eigen); ende(true); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          this.bereit = false; this.fehler = err?.message || status; ende(false);
        }
      });
      setTimeout(() => ende(this.bereit), 9000);
    });
  }
  senden(daten) { if (this.bereit) this.ch.send({ type: 'broadcast', event: 'n', payload: daten }); }
  beiNachricht(f) { this.hoerer.push(f); }
  beiPraesenz(f) { this.praesenzHoerer.push(f); f(this.liste); }
  async praesenz(daten) { this.eigen = daten; if (this.bereit) await this.ch.track(daten); }
  verlassen() {
    try {
      this.ch.untrack();
      const ch = this.ch, p = Promise.resolve(this.sb.removeChannel(ch)).catch(() => {}).finally(() => { if (SCHLIESST.get(ch.topic) === p) SCHLIESST.delete(ch.topic); });
      SCHLIESST.set(ch.topic, p);
    } catch (e) { /* schon weg */ }
    this.bereit = false;
  }
}

class LokalKanal {
  constructor(name, ichId) {
    this.art = 'lokal';
    this.name = name; this.ichId = ichId;
    this.hoerer = []; this.praesenzHoerer = [];
    this.andere = new Map();     // id -> { daten, zuletzt }
    this.eigen = null; this.bereit = false;
    this.bc = new BroadcastChannel('ashveil-netz:' + name);
    this.bc.onmessage = ({ data: m }) => {
      if (!m || m.von === this.ichId) return;
      if (m.k === 'b') for (const f of this.hoerer) f(m.d);
      else if (m.k === 'p') { const neu = !this.andere.has(m.von); this.andere.set(m.von, { daten: m.d, zuletzt: performance.now() }); if (neu || m.aend) this.melden(); if (m.frage) this.lebenszeichen(); }
      else if (m.k === 'weg') { if (this.andere.delete(m.von)) this.melden(); }
    };
    this.uhr = setInterval(() => {
      this.lebenszeichen();
      const jetzt = performance.now(); let weg = false;
      for (const [id, a] of this.andere) if (jetzt - a.zuletzt > 8000) { this.andere.delete(id); weg = true; }
      if (weg) this.melden();
    }, 1500);
    addEventListener('pagehide', () => this.verlassen());
  }
  get liste() {
    const l = [...this.andere].map(([id, a]) => ({ ...a.daten, id }));
    if (this.eigen) l.push({ ...this.eigen, id: this.ichId });
    return l;
  }
  melden() { const l = this.liste; for (const f of this.praesenzHoerer) f(l); }
  lebenszeichen(frage = false, aend = false) { if (this.bereit && this.eigen) this.bc.postMessage({ k: 'p', von: this.ichId, d: this.eigen, frage, aend }); }
  async verbinden() { this.bereit = true; this.lebenszeichen(true); return true; }
  senden(daten) { if (this.bereit) this.bc.postMessage({ k: 'b', von: this.ichId, d: daten }); }
  beiNachricht(f) { this.hoerer.push(f); }
  beiPraesenz(f) { this.praesenzHoerer.push(f); f(this.liste); }
  async praesenz(daten) { this.eigen = daten; this.lebenszeichen(true, true); this.melden(); }
  verlassen() { if (!this.bereit) return; this.bc.postMessage({ k: 'weg', von: this.ichId }); this.bereit = false; clearInterval(this.uhr); this.bc.close(); }
}

// Kanal öffnen. Gibt den Kanal zurück (verbunden oder mit .fehler).
export async function kanalOeffnen(name, ichId) {
  const sb = await supabaseHolen();
  if (sb) {
    const thema = 'realtime:' + name;
    if (SCHLIESST.has(thema)) await Promise.race([SCHLIESST.get(thema), warte(3000)]);
    const alt = sb.getChannels?.().find(c => c.topic === thema && (c.state === 'leaving' || c.state === 'closed' || c.state === 'errored'));
    if (alt) try { await Promise.race([sb.removeChannel(alt), warte(3000)]); } catch (e) { /* weiter */ }
    const k = new SupaKanal(sb, name, ichId);
    if (await k.verbinden()) return k;
    console.warn('Netz: Supabase-Kanal ging nicht, lokal weiter', k.fehler);
    k.verlassen();
    const l = new LokalKanal(name, ichId); await l.verbinden(); l.fehler = k.fehler; return l;
  }
  const l = new LokalKanal(name, ichId); await l.verbinden(); return l;
}
