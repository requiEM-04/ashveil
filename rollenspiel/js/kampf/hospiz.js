// Das Hospiz von Safra (Akt II, Insel 14): ein dunkler Krankensaal mit vier Kronleuchtern und ein Innenhof, in dem der Wasserträger hockt.
//   Saal: auf den Leuchtern sitzen Fliegen. Wer unter einem stehen bleibt (H.dauer s im Kreis), bei dem zündet das Irrlicht ihn an. Bis dahin
//         schicken die Fliegen Schwärme (brunnen.js), aber nur in die Dunkelheit: im Schein einer brennenden Krone ist man sicher.
//         Brennen alle vier, gehen das Portal und die Tür vom Saal zum Hof auf.
//   Hof:  der Wasserträger (wassertraeger.js) läuft ganz für sich. Ist er besiegt, werden die vier Becken klar. Reihenfolge frei.
//   Beides fertig: die Kammer im Norden geht auf, marker.boss.merke ist gemerkt.
// Nach außen ein einziger großer Gegner: Ziele, Treffer und Anzeige sind die des Wasserträgers, zustand und kampf fassen beide zusammen.
// marker.boss: { art: 'hospiz', datei (glb mit torfluegel, tuerfluegel, flammen), titel, mitte, merke, saal: { x0, x1, z0, z1, oben }, hof: { x0, x1, z0, z1, oben },
//   lampen: [{ p (Krone), stand: [x, y, z], name (Licht der Karte), gruppe }], tore: { portal | hof | kammer: { p, dreh, weite, blatt } },
//   becken: [[x, y, z], …], schrein: { p, dreh }, traeger: { … wie marker.boss des Wasserträgers }, wachen: [Gruppen, die fort sind, wenn alles gemerkt ist] }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.123';
import { R } from '../physik.js?v=n0.123';
import * as toene from './toene_datei.js?v=n0.123';
import { Brunnen, W, rauschen } from './brunnen.js?v=n0.123';
import { Wassertraeger } from './wassertraeger.js?v=n0.123';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => +(+x).toFixed(2);
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const H = { bei: 2.5, dauer: 3.0, sinken: 10, licht: 5.6, weit: 17, erst: 2.6, pause: 5.4, auf: 1.9, winkel: 1.72, klar: 6, vomDach: 0.12, weg: [3, 6, 0.1] };   // Meter, Sekunden
const ZUSTAND = ['ruht', 'wach', 'licht', 'klar', 'fertig'];
const WORTE = {
  wach: ['Der dunkle Saal', 'Bleib unter einem Leuchter, bis das Irrlicht ihn anzündet'],
  brennt: ['Der Leuchter brennt', n => n > 1 ? `Im Licht greifen die Fliegen nicht an. Noch ${n} Leuchter` : 'Im Licht greifen die Fliegen nicht an. Noch einer'],
  hell: ['Der Saal ist hell', hof => hof ? 'Die Türen sind offen' : 'Die Tür zum Hof ist offen'], klar: ['Das Hospiz ist frei', 'Die Becken werden klar'], hof: ['Der Hof ist frei', 'Aber im Krankensaal ist es noch dunkel'],
  dach: ['Zu weit weg', 'Von hier oben erreicht ihn kaum etwas. Geh hinunter in den Hof'], fort: ['Er wendet sich ab', 'Geh zurück in den Hof, sonst trinkt er sich gesund'],
};

export class Hospiz extends Brunnen {
  // Der Wasserträger bekommt alles, was start.js an den großen Gegner der Insel hängt
  set fx(v) { this.fx_ = v; if (this.traeger) this.traeger.fx = v; } get fx() { return this.fx_; }
  set netz(v) { this.netz_ = v; if (this.traeger) this.traeger.netz = v; } get netz() { return this.netz_; }
  set element(v) { this.element_ = v; if (this.traeger) this.traeger.element = v; } get element() { return this.element_; }
  set handles(v) {} get handles() { return this.traeger?.handles || new Map(); }
  set liste(v) {} get liste() { return this.traeger?.liste || []; }
  set alle(v) {} get alle() { return this.traeger?.alle || []; }
  set ziel(v) {} get ziel() { return this.traeger?.ziel || {}; }
  set kampf(v) { this.saalKampf = v; } get kampf() { return this.saalKampf || !!this.traeger?.kampf; }
  set zustand(v) { this.eigen = v; } get zustand() { const t = this.traeger; return t?.kampf && !['ruht', 'tot', 'fertig'].includes(t.zustand) ? 'hof' : this.eigen; }
  get besiegt() { return this.eigen === 'klar' || this.eigen === 'fertig'; }
  get worte() { return WORTE; }
  get alleAn() { return this.S.every(S => S.z.tot); }
  get dunkel() { return this.S.filter(S => !S.z.tot).length; }
  get hofFrei() { return !!this.traeger?.besiegt; }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const kopie = n => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); k.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return k; };
    // z.tot heißt hier: die Krone brennt (fliegenBild zeichnet dann keine Fliegen mehr an ihr)
    this.S = M.lampen.map((m, i) => { const flammen = kopie('flammen'); flammen.traverse(o => { if (o.isMesh) o.castShadow = false; }); flammen.position.set(...m.p); flammen.visible = false; this.gruppe.add(flammen);
      return { i, m: { ...m, liegt: true, gr: 0.95 }, p: V(...m.p), stand: V(...m.stand), vorn: V(0, -0.35, 0), z: { tot: false }, f: 0, da: false, schein: 0, flammen }; });
    this.tore = Object.fromEntries(Object.entries(M.tore).map(([n, t]) => [n, this.torBauen(t, kopie)]));
    this.lichter = Object.fromEntries((this.karte?.lichter || []).filter(l => l.name).map(l => [l.name, l]));
    this.zeit = T.TSL.uniform(0); this.klar = T.TSL.uniform(0); this.beckenBauen(rauschen()); this.fliegenBauen(); this.leisteBauen();
    this.kreise = Array.from({ length: 4 }, () => this.Z?.neu({ art: 'warn', r: W.schwarm.r, farbe: '#a8b52a' }) || {});
    this.plaetze = this.S.map(S => this.Z?.neu({ art: 'warn', r: H.bei, farbe: '#2fc9b4', p: S.stand.clone() }) || {});
    const t = new Wassertraeger({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, marker: { art: 'wassertraeger', ...M.traeger }, karte: this.karte, hoehe: this.hoehe });
    await t.laden(loader); for (const z of t.alle) z.gruppe = this; this.traeger = t; Object.assign(t, { fx: this.fx_, netz: this.netz_, element: this.element_ });
    this.szene.add(this.gruppe); this.zuruecksetzen(true);
    if (this.gemerkt?.(M.merke + '_saal')) for (const S of this.S) this.zuenden(S, true);
    if (this.gemerkt?.(M.merke + '_hof')) t.endzustand();
    if (this.alleAn) this.eigen = 'licht';
    this.toreOrdnen(true); this.lichtStellen(); if (M.schrein) { const s = this.schrein = kopie('schrein'); s.position.set(...M.schrein.p); s.rotation.y = M.schrein.dreh; this.gruppe.add(s); }   // das Bruchstück in der Kammer
    return this;
  }

  // ---------- Türen: zwei Flügel, sie schwingen gegen die Blickrichtung dreh auf ----------
  torBauen(m, kopie) {
    const g = new T.Group(); g.position.set(...m.p); g.rotation.y = m.dreh; const L = kopie(m.blatt), Re = kopie(m.blatt); L.position.x = -m.weite / 2; Re.position.x = m.weite / 2; g.add(L, Re); this.gruppe.add(g);
    const c = this.welt.createCollider(R.ColliderDesc.cuboid(m.weite / 2 + 0.2, 2.4, 0.12).setTranslation(m.p[0], m.p[1] + 2.4, m.p[2]).setRotation({ x: 0, y: Math.sin(m.dreh / 2), z: 0, w: Math.cos(m.dreh / 2) }));
    const t = { m, L, Re, c, auf: false, u: 0, stellen() { const a = glatt(this.u) * H.winkel; L.rotation.y = a; Re.rotation.y = Math.PI - a; } }; t.stellen(); return t;
  }
  torStellen(n, auf, gleich = false) {
    const t = this.tore[n]; if (!t || t.auf === auf && !gleich) return; t.auf = auf; t.c.setEnabled(!auf); if (gleich) { t.u = auf ? 1 : 0; t.stellen(); return; }
    const p = V(...t.m.p); toene.spiele('erdstoss', { p, pegel: 0.6, tief: 6 }); toene.spiele('schritt_stein', { p, pegel: 1, tief: 7 }); this.fx.rauch?.(p.clone().setY(p.y + 0.3), { n: 10, farbe: '#b7a58a', groesse: 1.1, dauer: 1.4, tempo: 1.2 });
  }
  toreOrdnen(gleich = false) { const a = this.alleAn; this.torStellen('portal', a, gleich); this.torStellen('hof', a, gleich); this.torStellen('kammer', a && this.hofFrei, gleich); }

  // ---------- Wasser in den vier Becken: faul, nach dem Kampf klar ----------
  beckenBauen(N) {
    const { positionWorld, texture, vec2, vec3, float, color, mix, smoothstep, abs, transformNormalToView } = T.TSL, { zeit, klar } = this, q = positionWorld.xz;
    const m = new T.MeshStandardNodeMaterial({ name: 'hospizwasser', transparent: true, metalness: 0 });
    const n1 = texture(N, q.mul(0.21).add(vec2(zeit.mul(0.013), zeit.mul(-0.009)))), n2 = texture(N, vec2(q.y, q.x).mul(0.43).add(vec2(zeit.mul(-0.021), zeit.mul(0.017))));
    const rein = smoothstep(0.0, 0.3, klar.mul(1.5).sub(n1.b.mul(0.8).add(n2.a.mul(0.35)))), haut = smoothstep(0.42, 0.62, n1.b.mul(0.7).add(n2.a.mul(0.3))), ader = smoothstep(0.05, 0.0, abs(n1.b.sub(0.5))), front = smoothstep(0.0, 0.4, rein).mul(smoothstep(1.0, 0.5, rein));
    m.colorNode = mix(mix(color('#15180a'), color('#4f4b18'), haut), color('#0f4a4c'), rein).add(color('#b9e4dc').mul(front).mul(0.4)); m.opacityNode = mix(float(0.97), float(0.62), rein);
    m.emissiveNode = color('#c8d43a').mul(ader.mul(0.16).add(float(1).sub(haut).mul(0.02))).mul(float(1).sub(rein)).add(color('#1c8f8b').mul(rein).mul(0.05)); m.roughnessNode = mix(mix(float(0.18), float(0.62), haut), float(0.07), rein);
    m.normalNode = transformNormalToView(vec3(n1.r.add(n2.r).sub(1).mul(mix(float(0.35), float(0.9), rein)), 1.9, n1.g.add(n2.g).sub(1).mul(mix(float(0.35), float(0.9), rein))).normalize());
    const g = new T.PlaneGeometry(3, 2).rotateX(-Math.PI / 2); for (const p of this.M.becken) { const o = new T.Mesh(g, m); o.position.set(...p); o.receiveShadow = true; this.gruppe.add(o); }
  }

  leisteBauen() {
    const d = this.leiste = document.createElement('div'); d.id = 'bossleiste'; d.innerHTML = `<span>${WORTE.wach[0]}</span><b><i class="nach"></i><i class="wert"></i></b><div class="punkte"><u>Leuchter ${this.S.map(() => '<q></q>').join('')}</u></div>`;
    document.body.appendChild(d); this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach'); this.punkte = [...d.querySelectorAll('q')]; this.anzeige = this.nach = 1;
  }

  zuruecksetzen(erst = false) {
    this.eigen = 'ruht'; this.zt = 0; this.saalKampf = false; this.wolken = []; this.fernT = 0; this.schwarmT = H.erst; this.klarT = 0; this.gezeigt = false; this.dachT = 0;
    for (const S of this.S) { S.z.tot = false; S.f = 0; S.da = false; S.schein = 0; S.flammen.visible = false; }
    if (!erst) this.traeger.zuruecksetzen(); this.klar.value = 0; if (this.karte) this.karte[this.M.merke] = false;
    this.toreOrdnen(true); this.lichtStellen(); this.leiste.classList.remove('an'); this.anzeige = this.nach = 1;
  }
  endzustand() {
    this.eigen = 'fertig'; this.zt = 99; this.saalKampf = false; this.wolken = []; for (const S of this.S) this.zuenden(S, true); this.traeger.endzustand(); this.klar.value = 1; this.toreOrdnen(true); this.lichtStellen();
    if (!this.gast) for (const i of this.M.wachen || []) { const G = this.gegner.gruppen?.[i]; if (G) { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; } }
    if (this.karte) this.karte[this.M.merke] = true; this.leiste.classList.remove('an'); this.anzeige = this.nach = 0;
  }

  // ---------- Wo ist wer? ----------
  in(h, R_) { const p = h.fuss; return p.x > R_.x0 && p.x < R_.x1 && p.z > R_.z0 && p.z < R_.z1 && p.y < R_.oben; }
  imHof() { return this.H?.some(h => !h.tot && this.in(h, this.M.hof)); }
  imLicht(p) { return this.S.some(S => S.z.tot && Math.hypot(p.x - S.stand.x, p.z - S.stand.z) < H.licht); }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.S || !this.traeger) return;
    this.uhr += dt; this.H = this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }];
    if (this.gast) this.folgen(dt); else this.rechnen(dt);
    this.traeger.bewegen(dt, ctx); this.wolkenBild(dt); this.bild(dt);
  }
  rechnen(dt) {
    const drin = this.H.filter(h => !h.tot && this.in(h, this.M.saal)); this.spieler = this.H.length; this.zt += dt;
    if (this.eigen === 'ruht') { if (drin.length && !this.alleAn) this.betreten(); }
    else if (this.eigen === 'wach') {
      if (!drin.length) { if ((this.fernT += dt) > 2.5) { this.setze_('ruht'); this.saalKampf = false; this.wolken = []; } } else this.fernT = 0;
      for (const S of this.S) {
        if (S.z.tot) continue; S.da = drin.some(h => Math.hypot(h.fuss.x - S.stand.x, h.fuss.z - S.stand.z) < H.bei);
        S.f = klemm(S.f + (S.da ? dt / H.dauer : -dt / H.sinken), 0, 1); if (S.f >= 1) this.zuenden(S);
      }
      if (this.eigen === 'wach' && (this.schwarmT -= dt) < 0 && this.wolken.length < 4) {
        const Z = drin.filter(h => !this.imLicht(h.fuss)), h = Z[Math.floor(Math.random() * Z.length)], S = h && this.S.filter(S => !S.z.tot).map(S => ({ S, d: Math.hypot(h.fuss.x - S.p.x, h.fuss.z - S.p.z) })).sort((a, b) => a.d - b.d)[0];
        this.schwarmT = S && S.d < H.weit ? H.pause * (0.85 + Math.random() * 0.3) / Math.min(2, Math.sqrt(Z.length)) : 0.5; if (S && S.d < H.weit) this.schicken(++this.nr, S.S.i, h.fuss.clone().setY(h.fuss.y + 0.03));
      }
    }
    this.hofVerlassen(dt);
    const frei = this.hofFrei; if (frei && !this.warFrei && !this.alleAn) this.melden('hof'); this.warFrei = frei;
    if (frei && this.alleAn && !this.besiegt) { this.setze_('klar'); this.saalKampf = false; this.toreOrdnen(); this.melden('klar'); if (this.karte) this.karte[this.M.merke] = true; toene.spiele('wasser_wurf', { p: this.mitte, pegel: 0.9, tief: 3 }); }
    if (this.eigen === 'klar' && this.zt > H.klar) this.setze_('fertig');
  }
  // Steht keiner mehr im Hof (Dach, Tür, Tor), hört der Wasserträger nach H.weg[0] Sekunden auf und trinkt sich ab H.weg[1] gesund (Anteil je Sekunde H.weg[2])
  hofVerlassen(dt) {
    const w = this.traeger; if (!w.kampf || w.tot || !this.H.some(h => !h.tot) || this.imHof()) { this.wegT = 0; return; }
    const alt = this.wegT || 0; this.wegT = alt + dt; if (alt < H.weg[0] && this.wegT >= H.weg[0] && w.leben < w.lebenMax) this.melden('fort');
    if (this.wegT > H.weg[1]) w.leben = Math.min(w.lebenMax, w.leben + w.lebenMax * H.weg[2] * dt);
  }
  setze_(z) { if (this.eigen !== z) { this.eigen = z; this.zt = 0; } }
  betreten() { this.setze_('wach'); this.saalKampf = true; this.fernT = 0; this.schwarmT = Math.max(this.schwarmT, H.erst); if (!this.gezeigt) this.melden('wach'); this.gezeigt = true; }
  // Das Irrlicht hat die Krone angezündet: die Fliegen fahren auseinander, die Wache in der Nähe wacht auf
  zuenden(S, leise = false) {
    if (S.z.tot) return; S.z.tot = true; S.f = 1; S.da = false; S.flammen.visible = true; if (leise) { S.schein = 1; return; }
    this.fx.funken?.(S.p, { n: 26, farbe: '#ffb45a', tempo: 3.2 }); this.fx.splitter?.(S.p, { n: 40, farbe: '#14150c', tempo: 5.5, dauer: 0.9, groesse: 0.05, richtung: V(0, -0.4, 0) }); this.fx.ring?.(S.stand.clone().setY(S.stand.y + 0.03), '#ffcf8a', H.licht * 0.8, 0.7); toene.spiele('feuer_wurf', { p: S.p, pegel: 0.8, tief: 2 });
    this.wolken = this.wolken.filter(C => C.i !== S.i && !this.imLicht(C.p)); if (this.gast) return;
    const G = this.gegner.gruppen?.[S.m.gruppe]; if (G && G.zustand !== 'besiegt') this.gegner.gruppeWecken(G);
    if (this.alleAn) { this.setze_('licht'); this.saalKampf = false; this.wolken = []; this.toreOrdnen(); this.melden('hell', this.hofFrei); } else this.melden('brennt', this.dunkel);
  }

  // ---------- Schaden: alles geht an den Wasserträger, vom Dach aus nur wenig ----------
  vomDach() { if (this.imHof()) return false; if (!(this.dachT > this.uhr)) { this.dachT = this.uhr + 9; this.melden('dach'); } return true; }
  schaden(z, n, info = {}) { if (!this.gast && this.vomDach()) n *= H.vomDach; return this.traeger.schaden(z, n, info); }
  aktion(a) { if (a.m === 'schaden' && !this.imHof()) return; this.traeger.aktion(a); }
  erwachen() { if (this.imHof()) this.traeger.erwachen(); }
  stoss(...a) { this.traeger.stoss(...a); } zug(...a) { this.traeger.zug(...a); } schub(...a) { this.traeger.schub(...a); } hoch(...a) { this.traeger.hoch(...a); } nass(...a) { return this.traeger.nass(...a); }
  betaeuben(...a) { return this.traeger.betaeuben(...a); } halten(...a) { return this.traeger.halten(...a); } versenken(...a) { return this.traeger.versenken(...a); } langsam(...a) { return this.traeger.langsam(...a); }
  gefahren() { return this.traeger.gefahren(); }

  // ---------- Netz ----------
  stand() { return { s: ZUSTAND.indexOf(this.eigen), t: r2(this.zt), k: this.saalKampf ? 1 : 0, l: this.S.map(S => S.z.tot ? 2 : r2(S.f) * (S.da ? 1 : -1)), w: this.wolken.filter(C => C.t < W.schwarm.warn + 1).map(C => [C.nr, C.i, r2(C.p.x), r2(C.p.y), r2(C.p.z), r2(C.t)]), T: this.traeger.stand() }; }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); if (e.T) this.traeger.standNehmen(e.T); }
  folgen(dt) {
    this.zt += dt; const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; e._neu = this.standZeit; const s = ZUSTAND[e.s] || 'ruht';
    if (this.S.some((S, i) => S.z.tot && e.l[i] !== 2)) { for (const S of this.S) { S.z.tot = false; S.flammen.visible = false; S.schein = 0; } this.toreOrdnen(true); }   // der Gast war weiter als der Gastgeber: es gilt dessen Stand
    const erst = this.eigen === 'ruht' && s !== 'ruht' && s !== 'wach'; this.S.forEach((S, i) => { if (e.l[i] === 2) this.zuenden(S, erst); else { S.f = Math.abs(e.l[i]); S.da = e.l[i] > 0; } });
    this.eigen = s; this.zt = e.t; this.saalKampf = !!e.k; this.toreOrdnen(erst); if (this.karte && this.besiegt) this.karte[this.M.merke] = true;
    for (const [nr, i, x, y, z, t] of e.w || []) if (nr > this.nr) { this.nr = nr; this.schicken(nr, i, V(x, y, z)); this.wolken[this.wolken.length - 1].t = t; }
  }

  // ---------- Bild ----------
  lichtStellen() { let n = 0; for (const S of this.S) { const l = this.lichter[S.m.name]; if (l) l.an = S.schein; n += S.schein; } if (this.karte) this.karte.hell = n / this.S.length; for (let i = 0; i < 4; i++) { const l = this.lichter['hof_' + i]; if (l) l.an = glatt(this.klar.value); } }   // im Hof brennt wieder Licht, wenn das Wasser klar ist
  bild(dt) {
    this.zeit.value = this.uhr; let neu = false;
    for (const S of this.S) {
      const soll = S.z.tot ? 1 : 0; if (S.schein !== soll) { S.schein = klemm(S.schein + Math.sign(soll - S.schein) * dt / 1.2, 0, 1); neu = true; }
      if (S.z.tot) S.flammen.scale.set(1, 1 + 0.10 * Math.sin(this.uhr * 9 + S.i * 2) + 0.06 * Math.sin(this.uhr * 21 + S.i), 1);
      const k = this.plaetze[S.i]; k.an = this.eigen === 'wach' && !S.z.tot; if (k.an) { k.u = S.f; k.kraft = S.da ? 1 : 0.45; }
    }
    for (const t of Object.values(this.tore)) { const s = t.auf ? 1 : 0; if (t.u !== s) { t.u = klemm(t.u + Math.sign(s - t.u) * dt / H.auf, 0, 1); t.stellen(); } }
    if (this.hofFrei && this.klar.value < 1) { this.klarT += dt; this.klar.value = Math.min(1, Math.max(this.klar.value, (this.klarT - 2) / H.klar)); neu = true; }
    if (neu) this.lichtStellen();
    this.kreise.forEach((k, i) => { const C = this.wolken[i], A = W.schwarm; k.an = !!C && C.t < A.warn + A.dauer; if (k.an) { k.p.copy(C.p); k.u = klemm(C.t / A.warn, 0, 1); k.kraft = C.t < A.warn ? 1 : 0.55; } });
    this.fliegenBild();
    const an = this.saalKampf && this.eigen === 'wach'; if (an !== this.leiste.classList.contains('an')) this.leiste.classList.toggle('an', an);
    const a = this.S.reduce((s, S) => s + (S.z.tot ? 0 : 1 - S.f), 0) / this.S.length; this.anzeige += (a - this.anzeige) * Math.min(1, dt * 12); this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige;
    this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`; this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`; this.S.forEach((S, i) => { const n = S.z.tot ? 'weg' : S.f > 0.05 ? 'halb' : ''; if (this.punkte[i].className !== n) this.punkte[i].className = n; });
  }
}
