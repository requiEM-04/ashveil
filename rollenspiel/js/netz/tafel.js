// Tafel „Gemeinsam spielen“: Profil, Raum mit Einladelink (bis zu vier), Freunde (online, einladen, hinzufügen), Meldungen und die kleine Anzeige im Spiel.
// Baut sich selbst in die Seite ein (Knopf in der Pause-Tafel, eigenes CSS). Keine Klick-Töne.
import { SILHOUETTE } from './profilbild.js?v=n0.125';
import { codeOk, codeAus, PLAETZE } from './raum.js?v=n0.125';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KLASSEN = { krieger: 'Krieger', berserker: 'Berserker', schurke: 'Schurke', schuetze: 'Schütze', magier: 'Magier', alle: 'Alle Waffen' };

export class Tafel {
  constructor(netz) {
    this.netz = netz;
    this.einladungen = [];
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = new URL('./netz.css?v=n0.125', import.meta.url).href;
    document.head.appendChild(css);

    // Knopf „Gemeinsam spielen“: nicht mehr in der Pause (Rückmeldung 11.12.: Raum erzeugen und beitreten nur im Hauptmenü).
    // Er bleibt unsichtbar bestehen (Zähler); die Tafel öffnet sich weiter über einen Einladelink oder eine Einladung.
    const knopf = this.knopf = document.createElement('button');
    knopf.className = 'knopf'; knopf.id = 'zuZweit';
    knopf.innerHTML = 'Gemeinsam spielen<b class="netz-zahl" hidden></b>';
    knopf.addEventListener('click', e => { e.stopPropagation(); this.oeffnen(); });

    // Tafel
    const t = this.el = document.createElement('div');
    t.id = 'netzTafel'; t.className = 'tafel'; t.hidden = true;
    t.setAttribute('role', 'dialog'); t.setAttribute('aria-label', 'Gemeinsam spielen');
    document.body.appendChild(t);
    t.addEventListener('click', e => this.klick(e));
    t.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.matches('input[data-feld="code"]')) this.klick({ target: t.querySelector('[data-tun="beitreten"]') });
      if (e.key === 'Enter' && e.target.matches('input[data-feld="freund"]')) this.klick({ target: t.querySelector('[data-tun="anfragen"]') });
      e.stopPropagation();
    });
    // Raum-Code: nur Ziffern, höchstens vier
    t.addEventListener('input', e => { if (e.target.matches('input[data-feld="code"]')) { const c = codeAus(e.target.value); if (c !== e.target.value) e.target.value = c; e.target.classList.remove('falsch'); } });

    // Meldungen oben und Anzeige im Spiel
    this.meldungen = document.createElement('div'); this.meldungen.id = 'netzMeldungen'; document.body.appendChild(this.meldungen);
    this.meldungen.addEventListener('click', e => this.klick(e));
    this.status = document.createElement('div'); this.status.id = 'netzStatus'; this.status.hidden = true; document.body.appendChild(this.status);

    addEventListener('keydown', e => {
      if (e.key === 'Escape' && !this.el.hidden) { this.schliessen(); return; }
      // J: neueste Einladung annehmen (auch mitten im Spiel, ohne die Maus freizugeben)
      if (e.code === 'KeyJ' && this.einladungen.length && !e.target.matches?.('input')) { e.preventDefault(); this.annehmenEinladung(this.einladungen[this.einladungen.length - 1].raum); }
    });
  }

  oeffnen() {
    this.el.hidden = false;
    document.body.classList.add('netz-offen');
    if (!this.netz.konto.bild || this.netz.konto.bildKlasse !== this.netz.waffen.klasse) this.netz.profilbild();
    this.neu();
  }
  schliessen() { this.el.hidden = true; document.body.classList.remove('netz-offen'); }

  // ---------- Inhalt ----------
  neu() {
    const n = this.netz, k = n.konto, r = n.raum, l = n.lobby;
    const offen = l.anfragen.size + this.einladungen.length;
    const online = k.freunde.filter(f => l.istOnline(f.id)).length;
    const zahl = this.knopf.querySelector('.netz-zahl');
    zahl.hidden = !(offen || online);
    zahl.textContent = offen ? offen + ' neu' : online + ' online';
    if (this.el.hidden) { this.anzeige(true); return; }
    // Eingaben überleben das Neuzeichnen (Anwesenheit ändert sich, während man tippt)
    const merk = {}; let fokus = null;
    for (const i of this.el.querySelectorAll('input[data-feld]')) { merk[i.dataset.feld] = i.value; if (document.activeElement === i) fokus = [i.dataset.feld, i.selectionStart, i.selectionEnd]; }
    const bild = k.bild || SILHOUETTE;
    const spieler = r.spieler, anderer = spieler.length > 0, voll = spieler.length >= PLAETZE - 1;
    const wegText = w => ({ direkt: 'direkt verbunden', umweg: 'verbunden über Umweg', aufbau: 'verbindet …' }[w] || 'verbindet …');
    const ms = id => r.rttVon(id) ? ' · ' + Math.round(r.rttVon(id)) + ' ms' : '';
    const statusText = r.status === 'voll' ? `Der Raum ist schon voll (${PLAETZE} Spieler).`
      : !r.code ? '' : anderer ? `${spieler.length + 1} von ${PLAETZE} im Raum${voll ? ' · voll' : ' · Platz für ' + (PLAETZE - 1 - spieler.length) + ' weitere'}`
      : 'Warte auf Mitspieler … Schick den Link oder lade Freunde ein (bis zu vier im Raum).';
    const erst = r.ersteller;
    const freundeHtml = k.freunde.length ? [...k.freunde].sort((a, b) => (l.istOnline(b.id) - l.istOnline(a.id)) || a.name.localeCompare(b.name)).map(f => {
      const on = l.online.get(f.id);
      const wo = on ? (on.raum && on.raum === r.code ? 'bei dir im Raum' : on.raum ? 'online · in einem Raum' : 'online') : 'offline';
      const kannEinladen = on && !(on.raum && on.raum === r.code) && !voll;
      return `<li class="${on ? 'on' : ''}"><img src="${esc(f.bild || SILHOUETTE)}" alt=""><span class="wer"><b>${esc(f.name)}</b><small><i class="punkt"></i>${wo} · ${esc(KLASSEN[f.klasse] || '')}</small></span>
        ${kannEinladen ? `<button class="klein-knopf haupt" data-tun="einladen" data-id="${esc(f.id)}">Einladen</button>` : ''}
        ${on?.raum && on.raum !== r.code ? `<button class="klein-knopf" data-tun="dazu" data-raum="${esc(on.raum)}">Dazu</button>` : ''}
        <button class="weg" data-tun="entfernen" data-id="${esc(f.id)}" title="Entfernen" aria-label="${esc(f.name)} entfernen">×</button></li>`;
    }).join('') : '<li class="leer">Noch keine Freunde. Gib unten den Code eines Freundes ein oder spielt einmal zusammen.</li>';
    const anfragen = [...l.anfragen.values()].map(p => `<li class="anfrage"><img src="${esc(p.bild || SILHOUETTE)}" alt=""><span class="wer"><b>${esc(p.name)}</b><small>möchte dein Freund sein</small></span>
      <button class="klein-knopf haupt" data-tun="annehmen" data-id="${esc(p.id)}">Annehmen</button><button class="klein-knopf" data-tun="ablehnen" data-id="${esc(p.id)}">Nein</button></li>`).join('');

    this.el.innerHTML = `
      <div class="netz-kopf"><h1>Gemeinsam spielen</h1><button class="klein-knopf" data-tun="zu">Zurück</button></div>
      <p class="unter">Test für bis zu vier: Raum erstellen, Link schicken oder Freunde einladen. Auf den Inseln kämpft ihr gemeinsam und trefft euch nicht.</p>
      <section class="profil">
        <img class="bild" src="${esc(bild)}" alt="Dein Held">
        <div class="angaben">
          <span class="titel">Dein Profil</span>
          <b class="name">${esc(k.anzeigeName)}</b><small>${k.name ? 'Name im Hauptmenü änderbar (Einstellungen)' : 'Namen im Hauptmenü wählen (Einstellungen)'}</small>
          <span class="code">Dein Code <b>${esc(k.code)}</b> <button class="klein-knopf" data-tun="codeKopieren">Kopieren</button></span>
          <small>${esc(KLASSEN[n.waffen.klasse] || '')}${k.bild ? '' : ' · Bild entsteht beim ersten Öffnen'}</small>
        </div>
      </section>
      <section class="raum">
        <span class="titel">Raum</span>
        ${r.code ? `
          <div class="raumcode"><b>${esc(r.code)}</b><button class="klein-knopf" data-tun="raumKopieren">Code kopieren</button><button class="klein-knopf" data-tun="verlassen">Verlassen</button></div>
          <div class="link"><input readonly value="${esc(r.link)}" aria-label="Einladelink"><button class="klein-knopf haupt" data-tun="linkKopieren">Link kopieren</button></div>
          <p class="stand ${anderer ? 'da' : ''}">${statusText}</p>
          ${anderer ? `<p class="stand">${r.binErsteller ? 'Du hast den Raum erstellt: du bestimmst die Tageszeit und führst die Gegner für alle.' : esc(erst?.name || 'Der Ersteller') + ' hat den Raum erstellt und bestimmt Tageszeit und Gegner.'}</p>` : ''}
          ${spieler.map(p => `<div class="gegenueber"><img src="${esc(p.bild || SILHOUETTE)}" alt=""><span class="wer"><b>${esc(p.name)}</b><small>${esc([KLASSEN[p.klasse], p.id === r.ersterId ? 'Ersteller' : '', wegText(r.wegVon(p.id)) + ms(p.id)].filter(Boolean).join(' · '))}</small></span>
            ${k.istFreund(p.id) ? '<small class="ok">Freund</small>' : `<button class="klein-knopf" data-tun="befreunden" data-id="${esc(p.id)}">Als Freund</button>`}</div>`).join('')}
          ${anderer ? '<button class="knopf haupt" data-tun="spielen">Zum Kampf</button>' : ''}`
        : `${r.status === 'voll' ? `<p class="stand">${statusText}</p>` : ''}
          <button class="knopf haupt" data-tun="erstellen">Raum erstellen</button>
          <div class="link"><input data-feld="code" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="Raum-Code, z. B. 4821" aria-label="Raum-Code (vier Ziffern)"><button class="klein-knopf" data-tun="beitreten">Beitreten</button></div>`}
      </section>
      <section class="freunde">
        <span class="titel">Freunde</span>
        <ul>${anfragen}${freundeHtml}</ul>
        <div class="link"><input data-feld="freund" maxlength="7" placeholder="Code eines Freundes, z. B. K7Q-2F9" aria-label="Code eines Freundes"><button class="klein-knopf" data-tun="anfragen">Anfrage senden</button></div>
      </section>
      <p class="klein netz-fuss">${l.nurLokal ? 'Treffpunkt nur in diesem Browser' + (l.fehler ? ' (Supabase: ' + esc(l.fehler) + ')' : '') + '. Andere Rechner sind so nicht erreichbar.' : 'Treffpunkt verbunden · Spieldaten gehen direkt zwischen euren Browsern.'}</p>`;
    for (const [f, v] of Object.entries(merk)) {
      const i = this.el.querySelector(`input[data-feld="${f}"]`);
      if (i) i.value = v;
    }
    if (fokus) { const i = this.el.querySelector(`input[data-feld="${fokus[0]}"]`); if (i) { i.focus(); try { i.setSelectionRange(fokus[1], fokus[2]); } catch (e) { /* egal */ } } }
    this.anzeige(true);
  }

  // Kleine Anzeige oben im Spiel (Raum, Mitspieler, Verbindung)
  anzeige(sofort = false) {
    const jetzt = performance.now();
    if (!sofort && jetzt - (this._anz || 0) < 500) return;
    this._anz = jetzt;
    const r = this.netz.raum;
    this.status.hidden = !r.code;
    if (!r.code) return;
    const l = r.spieler;
    const weg = r.weg === 'direkt' ? 'direkt' : r.weg === 'umweg' ? 'Umweg' : 'verbindet';
    const rtt = Math.max(0, ...l.map(p => r.rttVon(p.id)));
    const ms = rtt ? 'bis ' + Math.round(rtt) + ' ms' : '';
    this.status.innerHTML = `<b>Raum ${esc(r.code)}</b>${l.length ? ` · ${l.length + 1}/${PLAETZE} · ${l.map(p => esc(p.name)).join(', ')} · ${weg}${ms ? ' · ' + ms : ''}` : ' · wartet auf Mitspieler'}`;
    this.status.classList.toggle('da', l.length > 0 && r.verbundene.length === l.length);
  }

  // ---------- Meldungen ----------
  meldung(text, knoepfe = '', dauer = 4200) {
    const m = document.createElement('div');
    m.className = 'netz-meldung';
    m.innerHTML = `<span>${text}</span>${knoepfe}`;
    this.meldungen.appendChild(m);
    if (dauer) setTimeout(() => m.remove(), dauer);
    return m;
  }
  einladung({ von, raum }) {
    if (!von || !codeOk(raum) || raum === this.netz.raum.code) return;
    this.einladungen = this.einladungen.filter(e => e.raum !== raum);
    this.einladungen.push({ von, raum });
    this.meldung(`<b>${esc(von.name)}</b> lädt dich ein (Raum ${esc(raum)})`,
      `<button class="klein-knopf haupt" data-tun="einladungJa" data-raum="${esc(raum)}">Beitreten${globalThis.HANDY?.an ? '' : ' (J)'}</button><button class="klein-knopf" data-tun="einladungNein" data-raum="${esc(raum)}">Später</button>`, 20000);
    this.neu();
  }
  anfrage(p) {
    this.meldung(`<b>${esc(p.name)}</b> möchte dein Freund sein`,
      `<button class="klein-knopf haupt" data-tun="annehmen" data-id="${esc(p.id)}">Annehmen</button><button class="klein-knopf" data-tun="ablehnen" data-id="${esc(p.id)}">Nein</button>`, 20000);
  }
  async annehmenEinladung(raum) {
    this.einladungen = this.einladungen.filter(e => e.raum !== raum);
    for (const m of this.meldungen.querySelectorAll(`[data-raum="${raum}"]`)) m.closest('.netz-meldung')?.remove();
    await this.netz.betreten(raum);
    this.oeffnen();
  }

  async kopieren(text, was) {
    try { await navigator.clipboard.writeText(text); this.meldung(was + ' kopiert.'); }
    catch (e) { this.meldung(was + ': ' + esc(text), '', 8000); }
  }

  async klick(e) {
    const b = e.target?.closest?.('[data-tun]');
    if (!b) return;
    const n = this.netz, tun = b.dataset.tun;
    if (tun === 'zu') this.schliessen();
    else if (tun === 'erstellen') { await n.erstellen(); }
    else if (tun === 'beitreten') {
      const f = this.el.querySelector('input[data-feld="code"]');
      const c = codeAus(f?.value);
      if (codeOk(c)) await n.betreten(c); else { f?.classList.add('falsch'); this.meldung('Der Raum-Code hat vier Ziffern, z. B. 4821.'); }
    }
    else if (tun === 'dazu') await n.betreten(b.dataset.raum);
    else if (tun === 'verlassen') await n.verlassen();
    else if (tun === 'linkKopieren') this.kopieren(n.raum.link, 'Link');
    else if (tun === 'codeKopieren') this.kopieren(n.konto.code, 'Code');
    else if (tun === 'raumKopieren') this.kopieren(n.raum.code, 'Raum-Code');
    else if (tun === 'einladen') { if (!n.raum.code) await n.erstellen(); n.einladen(b.dataset.id); }
    else if (tun === 'entfernen') { n.konto.freundEntfernen(b.dataset.id); this.neu(); }
    else if (tun === 'anfragen') {
      const f = this.el.querySelector('input[data-feld="freund"]');
      const r = n.lobby.anfragen_(f?.value);
      this.meldung({ gesendet: 'Anfrage gesendet.', offline: 'Niemand mit diesem Code ist gerade online.', schon: 'Ihr seid schon Freunde.', eigener: 'Das ist dein eigener Code.' }[r]);
      if (r === 'gesendet' && f) f.value = '';
    }
    else if (tun === 'befreunden') { n.lobby.anfragenId(b.dataset.id); this.meldung('Anfrage gesendet.'); }
    else if (tun === 'annehmen') { n.lobby.annehmen(b.dataset.id); b.closest('.netz-meldung')?.remove(); }
    else if (tun === 'ablehnen') { n.lobby.ablehnen(b.dataset.id); b.closest('.netz-meldung')?.remove(); }
    else if (tun === 'einladungJa') this.annehmenEinladung(b.dataset.raum);
    else if (tun === 'einladungNein') { this.einladungen = this.einladungen.filter(x => x.raum !== b.dataset.raum); b.closest('.netz-meldung')?.remove(); this.neu(); }
    else if (tun === 'spielen') { this.schliessen(); document.querySelector('#los')?.click(); }
  }
}
