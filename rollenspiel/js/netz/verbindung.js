// Verbindung zu genau einem Mitspieler (zu viert hat jeder drei): WebRTC direkt von Browser zu Browser.
// Zwei Datenkanäle: „stand“ (unzuverlässig, ungeordnet: Lage 20-mal pro Sekunde, Verlust egal) und „ereignis“ (zuverlässig, geordnet).
// Der Aufbau (Angebot, Antwort, ICE) läuft über den Raum-Kanal. Kommt nach 7 s keine direkte Verbindung zustande
// (strenge Firmen- oder Handynetze), geht alles über den Raum-Kanal weiter („Umweg“, langsamer, aber es geht).
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const P = new URLSearchParams(location.search);

export class Verbindung {
  // signal(msg): an den anderen über den Kanal; hoeflich: gibt bei gleichzeitigen Angeboten nach
  constructor({ nr, signal, hoeflich, beiDaten, beiZustand }) {
    Object.assign(this, { nr, signal, hoeflich, beiDaten, beiZustand });
    this.weg = 'aufbau';         // aufbau | direkt | umweg | zu
    this.rtt = 0;
    this.zuletzt = performance.now();
    this.gesendet = 0; this.empfangen = 0;
    this.nurUmweg = P.has('nurumweg');
    if (!this.nurUmweg) this.pcBauen();
    this.umwegUhr = setTimeout(() => { if (this.weg === 'aufbau') this.wegSetzen('umweg'); }, this.nurUmweg ? 300 : 7000);
    this.pingUhr = setInterval(() => this.senden({ a: 'ping', t: performance.now() }, true), 2000);
  }

  pcBauen() {
    const pc = this.pc = new RTCPeerConnection({ iceServers: ICE });
    this.macht = false; this.ignorieren = false; this.eisWarte = [];   // ICE-Kandidaten, die vor der Beschreibung ankommen
    this.kStand = pc.createDataChannel('stand', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
    this.kEreignis = pc.createDataChannel('ereignis', { negotiated: true, id: 1, ordered: true });
    for (const k of [this.kStand, this.kEreignis]) {
      k.onmessage = e => this.ankunft(e.data);
      k.onopen = () => { if (this.kStand.readyState === 'open' && this.kEreignis.readyState === 'open') this.wegSetzen('direkt'); };
      k.onclose = () => { if (this.weg === 'direkt') this.wegSetzen('umweg'); };
    }
    // „Perfekte Aushandlung“: beide dürfen anbieten, der Höfliche gibt bei Zusammenstoß nach
    pc.onnegotiationneeded = async () => {
      try { this.macht = true; await pc.setLocalDescription(); this.signal({ sdp: pc.localDescription.toJSON() }); }
      catch (e) { console.warn('Netz: Angebot', e); }
      finally { this.macht = false; }
    };
    pc.onicecandidate = ({ candidate }) => { if (candidate) this.signal({ ice: candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && this.weg !== 'zu') { pc.restartIce?.(); this.wegSetzen('umweg'); } };
  }

  async annehmen(m) {
    if (!this.pc) return;
    const pc = this.pc;
    try {
      if (m.sdp) {
        const zusammen = m.sdp.type === 'offer' && (this.macht || pc.signalingState !== 'stable');
        this.ignorieren = !this.hoeflich && zusammen;
        if (this.ignorieren) return;
        await pc.setRemoteDescription(m.sdp);
        for (const ice of this.eisWarte.splice(0)) await pc.addIceCandidate(ice).catch(() => {});   // von einem verworfenen Angebot: darf scheitern
        if (m.sdp.type === 'offer') { await pc.setLocalDescription(); this.signal({ sdp: pc.localDescription.toJSON() }); }
      } else if (m.ice) {
        if (!pc.remoteDescription) { this.eisWarte.push(m.ice); return; }
        try { await pc.addIceCandidate(m.ice); } catch (e) { if (!this.ignorieren) console.warn('Netz: ICE', e); }
      }
    } catch (e) { console.warn('Netz: Aushandlung', e); }
  }

  wegSetzen(w) {
    if (this.weg === w || this.weg === 'zu') return;
    this.weg = w;
    if (w !== 'aufbau') clearTimeout(this.umwegUhr);
    this.beiZustand?.(w);
  }

  // Daten über den Umweg (vom Raum hereingereicht)
  umwegAnkunft(text) { this.ankunft(text); }

  ankunft(text) {
    this.zuletzt = performance.now(); this.empfangen += text.length;
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    if (m.a === 'ping') { this.senden({ a: 'pong', t: m.t }, true); return; }
    if (m.a === 'pong') { const r = performance.now() - m.t; this.rtt = this.rtt ? this.rtt * 0.7 + r * 0.3 : r; return; }
    this.beiDaten?.(m);
  }

  // sicher: zuverlässig und geordnet. Über den Umweg geht beides über den Kanal (der Raum begrenzt die Rate).
  senden(m, sicher = false) { this.textSenden(JSON.stringify(m), sicher, m.a); }
  // Schon verpackt (der Raum verpackt eine Nachricht an mehrere nur einmal)
  textSenden(text, sicher = false, art = '') {
    if (this.weg === 'zu') return;
    this.gesendet += text.length;
    if (this.weg === 'direkt') {
      const k = sicher ? this.kEreignis : this.kStand;
      if (k.readyState === 'open' && k.bufferedAmount < 256 * 1024) k.send(text);
    } else if (this.weg === 'umweg') this.umwegSenden?.(text, sicher, art);
  }

  schliessen() {
    this.weg = 'zu';
    clearTimeout(this.umwegUhr); clearInterval(this.pingUhr);
    try { this.pc?.close(); } catch (e) { /* schon zu */ }
  }
}
