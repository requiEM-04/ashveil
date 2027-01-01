// Fotomodus (Pause, Taste P, Steuerkreuz links): die Zeit steht still, die Kamera kreist frei um den Helden, Brennweite, Schärfentiefe, Uhrzeit
// und Farbe sind frei. „Auslösen“ rechnet viele leicht versetzte Aufnahmen zu einer zusammen: glatte Kanten und echte Unschärfe wie durch eine Linse.
// Steht die Kamera kurz ruhig und ist die Schärfentiefe an, entwickelt sich dieselbe Aufnahme schon als Vorschau über dem Bild.
// Hängt sich als Kamerafahrt ein (kam.kino mit foto): Fadenkreuz, Ego-Sicht und Wanddurchsicht ruhen dann von selbst. foto(dt) liefert die Spielzeit
// des Bildes (fast null, bei gehaltenem „Augenblick“ Zeitlupe), start.js fragt danach. Nur allein: zu mehreren ginge die Welt weiter.
import * as T from 'drei';
import { PAD } from '../pad.js?v=n0.136';
import { DURCHSICHT } from '../durchsicht.js?v=n0.136';

const STILL = 1e-5, LUPE = 0.2;                       // s Spielzeit je Bild im Stand, Tempo der Zeitlupe
const WEIT = [0.35, 16], FERN = 14;                   // m: Abstand der Kamera, wie weit der Drehpunkt vom Helden weg darf
const HANDY = !!globalThis.HANDY?.an, GAMMA = 2.6;    // gemittelt wird in hellem Licht: kleine Lichter werden so zu leuchtenden Scheiben
const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), weich = u => u * u * (3 - 2 * u);
const AUF = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** GAMMA);
const ROT = '#c21a2a';
const FARBEN = {
  natur: { titel: 'Natur' }, asche: { titel: 'Asche', satt: 0.1, hell: 1.05 }, blut: { titel: 'Nur Rot', frost: 1, hell: 1.1 },
  gold: { titel: 'Altgold', ton: '#d9a441', w: 0.55, satt: 0.82 }, mond: { titel: 'Mondkalt', ton: '#5f8fd6', w: 0.6, satt: 0.85 },
};
const RAHMEN = { ohne: 'Ohne', kino: 'Kino', signet: 'Signet' };

export function foto(k) {
  const { kam, grafik, tageszeit: tz, tafeln } = k, K = grafik.kamera, U = grafik.nachbild?.U; if (!U) return {};
  let F = null, el = null;
  const allein = () => !k.netz?.verbunden, geht = () => !F && allein() && !kam.kino && !k.zustand.tot && !k.waffen.gefroren && !k.uebergang?.unterwegs && !document.body.classList.contains('im-gespraech');
  const knopf = document.getElementById('fotoAuf'); if (knopf) { knopf.hidden = false; knopf.onclick = () => { if (!geht()) { knopf.classList.add('nicht'); setTimeout(() => knopf.classList.remove('nicht'), 900); return; } document.getElementById('pause').hidden = true; auf(); }; }

  // ---------- Aufmachen, zumachen ----------
  function auf() {
    el ||= bauen(); const f = k.steuerung.fuss, M = new T.Vector3(f.x, f.y + 1.2, f.z), d = K.position.clone().sub(M);
    F = { M, mitte0: M.clone(), F: M.clone(), d: klemm(d.length(), 1.2, 6), gier: Math.atan2(d.x, d.z), nick: klemm(Math.asin(klemm(d.y / d.length(), -1, 1)), -0.3, 1.2), roll: 0, fov: 40, blende: 0, hell: 1, farbe: 'natur', rahmen: 'ohne', uhr: null, lupe: false,
      von: { p: K.position.clone(), q: K.quaternion.clone(), fov: K.fov, u: 0 }, merke: { uhr: tz.uhr, ziel: tz.ziel, fov: K.fov, satt: U.SAT.value, ton: U.TON.value.clone(), w: U.TON_W.value, akzent: U.AKZENT.value.clone(), skala: grafik.skala }, ruhig: 0, film: null, fertig: false, vor: null, held: true };
    DURCHSICHT.foto = true; kam.kino = { foto: bild, zeit: dt => F?.lupe ? Math.min(0.05, dt) * LUPE : STILL }; kam.kinoAus = null;
    F.tafel = tafeln.auf({ el, beiZu: weg }); document.body.classList.add('foto'); el.classList.remove('zeigt'); PAD.sticks = sticks; reiter('linse'); rahmenZeigen();
  }
  function weg() {
    const m = F.merke; filmWeg(); tz.uhr = m.uhr; tz.ziel = m.ziel; U.SAT.value = m.satt; U.TON.value.copy(m.ton); U.TON_W.value = m.w; U.AKZENT.value.copy(m.akzent); k.held.huelle.visible = true;
    DURCHSICHT.foto = false; kam.kino = null; kam.kinoAus = { t: 0, p: K.position.clone(), q: K.quaternion.clone() }; K.fov = m.fov; K.updateProjectionMatrix(); grafik.groesse(); document.body.classList.remove('foto'); PAD.sticks = null; if (F.url) URL.revokeObjectURL(F.url); F = null;
  }

  // ---------- je Bild (statt der Kamera, die dem Helden folgt) ----------
  const r = new T.Vector3(), hoch = new T.Vector3(), q = new T.Quaternion();
  function richtung() { return r.set(Math.sin(F.gier) * Math.cos(F.nick), Math.sin(F.nick), Math.cos(F.gier) * Math.cos(F.nick)); }
  function bild(dt) {
    if (!F) return; const e = Math.min(0.05, F.echt || 0.016), vorher = F.gier + F.nick * 7 + F.d * 13 + F.M.x + F.M.y * 3 + F.M.z * 5 + F.fov + F.roll + F.blende + F.hell + (F.uhr ?? 0) + F.farbe.length + (F.held ? 1 : 0); tasten(e);
    const R = richtung(), frei = Math.min(F.d, kam.frei(F.M, R, F.d)); K.position.copy(F.M).addScaledVector(R, Math.max(0.25, frei)); K.up.set(0, 1, 0); K.lookAt(F.M); K.rotateZ(F.roll);
    const V = F.von; if (V.u < 1) { V.u = Math.min(1, V.u + e / 0.7); const u = weich(V.u); q.copy(K.quaternion); K.position.lerpVectors(V.p, K.position, u); K.quaternion.slerpQuaternions(V.q, q, u); }
    K.fov = V.u < 1 ? V.fov + (F.fov - V.fov) * weich(V.u) : F.fov; K.updateProjectionMatrix(); K.updateMatrixWorld(true);
    const A = FARBEN[F.farbe], m = F.merke; U.BELICHTUNG.value *= F.hell * (A.hell || 1); U.SAT.value = m.satt * (A.satt ?? 1); if (A.frost) { U.FROST.value = A.frost; U.AKZENT.value.set(ROT); }
    if (A.ton) { const c = U.TON.value.set(A.ton); c.multiplyScalar(1 / (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b)); U.TON_W.value = A.w; } else { U.TON.value.copy(m.ton); U.TON_W.value = m.w; }
    k.held.huelle.visible = F.held; if (F.uhr != null) { tz.uhr = F.uhr; tz.ziel = null; }
    // Ruhe: nach einem Augenblick entwickelt sich die Aufnahme mit Schärfentiefe von allein
    if (vorher === F.stand && !F.lupe && V.u >= 1) F.ruhig += e; else { F.ruhig = 0; if (F.film && !F.film.ende) filmWeg(); else if (F.film?.vorschau) filmWeg(); } F.stand = vorher;
    if (F.ruhig > 0.35 && F.blende > 0 && !F.film && !F.fertig) entwickeln(true);
  }

  // ---------- Entwickeln: viele Aufnahmen, auf einer Linse verteilt, zu einer gemittelt ----------
  const halton = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };
  // Fürs Foto zählt jeder Bildpunkt, die Bildrate nicht: nur solange entwickelt wird, rechnet die Grafik feiner
  function feiner(an) {
    if (an === F.fein) return; F.fein = an; const r = grafik.r; if (an) { F.pr = r.getPixelRatio(); const lang = Math.max(innerWidth, innerHeight), soll = HANDY ? (globalThis.HANDY.spar ? 0 : 2) : Math.min(2, 2304 / lang); r.setPixelRatio(Math.max(F.pr, soll)); } else r.setPixelRatio(F.pr);
    grafik.groesse(); if (an) { grafik.nachbild.skala = 1; grafik.nachbild.groesse(); } K.fov = F.fov; K.updateProjectionMatrix();
  }
  function entwickeln(vorschau, fertig = null) {
    feiner(true);
    const quelle = grafik.r.domElement, b = quelle.width, h = quelle.height, blende = (F.blende / 100) ** 1.6 * 0.09, n = F.proben || (blende ? (HANDY ? 40 : 64) : HANDY ? 12 : 16);
    const c = document.createElement('canvas'); c.width = b; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    F.film = { vorschau, n, i: 0, blende, b, h, c, g, quelle, summe: new Float32Array(b * h * 3), fertig, uhr: requestAnimationFrame(schritt) };
  }
  function filmWeg() { if (F?.film) cancelAnimationFrame(F.film.uhr); if (F) { F.film = null; if (F.fein) feiner(false); } el?.classList.remove('entwickelt', 'laeuft'); }
  function schritt() {
    const f = F?.film; if (!f) return; const t = performance.now(), p = K.position.clone(), rechts = r.set(1, 0, 0).applyQuaternion(K.quaternion).clone(), o = hoch.set(0, 1, 0).applyQuaternion(K.quaternion).clone(), vor = o.clone().cross(rechts), D = Math.max(0.2, F.F.clone().sub(p).dot(vor));
    el.classList.toggle('laeuft', !f.vorschau);
    do {   // so viele Aufnahmen, wie in ein Bild passen
      const w = f.i * 2.39996, rad = f.blende * Math.sqrt((f.i + 0.5) / f.n), dx = Math.cos(w) * rad, dy = Math.sin(w) * rad, e = K.projectionMatrix.elements;
      K.position.copy(p).addScaledVector(rechts, dx).addScaledVector(o, dy); K.updateProjectionMatrix(); e[8] += -e[0] * dx / D + (halton(f.i + 1, 2) - 0.5) * 2 / f.b; e[9] += -e[5] * dy / D + (halton(f.i + 1, 3) - 0.5) * 2 / f.h;
      K.projectionMatrixInverse.copy(K.projectionMatrix).invert(); K.updateMatrixWorld(true); grafik.bild(); f.g.drawImage(f.quelle, 0, 0);
      const d = f.g.getImageData(0, 0, f.b, f.h).data, s = f.summe; for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { s[j] += AUF[d[i]]; s[j + 1] += AUF[d[i + 1]]; s[j + 2] += AUF[d[i + 2]]; }
      f.i++;
    } while (f.i < f.n && performance.now() - t < 24);
    K.position.copy(p); K.updateProjectionMatrix(); K.updateMatrixWorld(true);
    el.style.setProperty('--teil', f.i / f.n);
    if (f.i >= f.n || (f.vorschau && f.i % 16 < 2)) ausgeben(f);
    if (f.i < f.n) { f.uhr = requestAnimationFrame(schritt); return; }
    f.ende = true; el.classList.remove('laeuft'); f.fertig?.(f.c);
  }
  const AB = Uint8ClampedArray.from({ length: 4097 }, (_, i) => Math.round(255 * (i / 4096) ** (1 / GAMMA)));
  function ausgeben(f) {
    const B = f.g.createImageData(f.b, f.h), d = B.data, s = f.summe, m = 4096 / f.i; for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { d[i] = AB[s[j] * m | 0]; d[i + 1] = AB[s[j + 1] * m | 0]; d[i + 2] = AB[s[j + 2] * m | 0]; d[i + 3] = 255; }
    f.g.putImageData(B, 0, 0); const v = el.querySelector('.ft-vorschau'); v.width = f.b; v.height = f.h; v.getContext('2d').drawImage(f.c, 0, 0); el.classList.add('entwickelt');
  }

  // ---------- Auslösen: fertige Aufnahme, Rahmen darauf, zeigen ----------
  const ort = () => ({ name: document.querySelector('#pause h1')?.textContent || 'Ashveil', unter: document.querySelector('#pause .unter')?.textContent || '' });
  function ausloesen() {
    if (!F || F.fertig || F.von.u < 1) return; const f = F.film; F.lupe = false;
    const weiter = c => { if (F) abzug(c); }; if (f?.ende) { weiter(f.c); return; } if (f) { f.vorschau = false; f.fertig = weiter; return; } entwickeln(false, weiter);
  }
  async function abzug(c) {
    F.fertig = true; const kino = F.rahmen === 'kino' && c.width > c.height, h = kino ? Math.round(c.width / 2.39) : c.height, a = document.createElement('canvas'); a.width = c.width; a.height = Math.min(h, c.height); const g = a.getContext('2d'); g.drawImage(c, 0, (a.height - c.height) / 2);
    if (F.rahmen === 'signet') await signet(g, a.width, a.height); if (!F) return;
    const blob = await new Promise(ok => a.toBlob(ok, 'image/jpeg', 0.94)); if (!F || !blob) return; if (F.url) URL.revokeObjectURL(F.url);
    F.url = URL.createObjectURL(blob); F.datei = new File([blob], `ashveil-${ort().name.toLowerCase().replace(/[äöüß]/g, x => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[x]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}.jpg`, { type: 'image/jpeg' }); F.blatt = a;
    const B = el.querySelector('.ft-abzug'); B.querySelector('img').src = F.url; B.querySelector('[data-tun="teilen"]').hidden = !navigator.canShare?.({ files: [F.datei] }); B.querySelector('[data-tun="kopieren"]').hidden = HANDY || !globalThis.ClipboardItem || !navigator.clipboard?.write; el.classList.add('zeigt'); sagen('');
  }
  async function signet(g, b, h) {
    const e = Math.min(b, h), m = e * 0.028, gold = '#cda85f'; g.strokeStyle = gold; g.lineWidth = Math.max(1, e * 0.0016); g.globalAlpha = 0.9; g.strokeRect(m, m, b - 2 * m, h - 2 * m); g.globalAlpha = 0.4; g.strokeRect(m * 1.35, m * 1.35, b - 2.7 * m, h - 2.7 * m); g.globalAlpha = 1;
    const V = g.createLinearGradient(0, h * 0.7, 0, h - m); V.addColorStop(0, 'rgba(6,7,7,0)'); V.addColorStop(1, 'rgba(6,7,7,.72)'); g.fillStyle = V; g.fillRect(m, h * 0.7, b - 2 * m, h * 0.3 - m);
    // Hochkant steht das Zeichen mittig über dem Ort, quer klein links unten, damit der Held frei bleibt
    const o = ort(), quer = b > h, gr = e * (quer ? 0.036 : 0.042), S = getComputedStyle(document.documentElement), L = new Image(); let lh = 0, lb = 0; try { L.src = 'menue/logo_standbild.webp'; await L.decode(); lh = e * (quer ? 0.11 : 0.13); lb = lh * L.width / L.height; } catch (x) { /* ohne Zeichen */ }
    const x0 = quer ? m * 2.4 + lb + m * 0.6 : b / 2, y1 = h - m * 2.9, platz = quer ? b - x0 - m * 2 : b - m * 5; g.textAlign = quer ? 'left' : 'center'; g.shadowColor = '#000'; g.shadowBlur = gr * 0.4;
    const passt = (t, y, px, f, farbe) => { g.font = f(px); const w = g.measureText(t).width; if (w > platz) g.font = f(px * platz / w); g.fillStyle = farbe; g.fillText(t, x0, y); };
    passt(o.name, y1, gr, px => `400 ${px}px ${S.getPropertyValue('--display') || 'serif'}`, '#f0e2c4'); passt(o.unter, h - m * 1.95, gr * 0.5, px => `italic 400 ${px}px ${S.getPropertyValue('--serif') || 'serif'}`, '#c9b68c'); g.shadowBlur = 0;
    if (lb) g.drawImage(L, quer ? m * 2.2 : (b - lb) / 2, quer ? h - m * 1.9 - lh : y1 - gr * 1.1 - lh, lb, lh);
  }
  const sagen = t => { el.querySelector('.ft-wort').textContent = t; };
  async function tun(t) {
    if (t === 'weiter') { F.fertig = false; filmWeg(); F.ruhig = 0; el.classList.remove('zeigt'); return; }
    if (t === 'sichern') { const a = document.createElement('a'); a.href = F.url; a.download = F.datei.name; a.click(); sagen('Das Bild liegt in deinen Downloads'); }
    if (t === 'teilen') try { await navigator.share({ files: [F.datei] }); } catch (e) { if (e.name !== 'AbortError') sagen('Teilen ging hier nicht, nimm „Sichern“'); }
    if (t === 'kopieren') try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(ok => F.blatt.toBlob(ok, 'image/png')) })]); sagen('Kopiert, jetzt einfach einfügen'); } catch (e) { sagen('Kopieren ging hier nicht, nimm „Sichern“'); }
  }

  // ---------- Bedienung ----------
  const drehen = (x, y) => { F.gier -= x; F.nick = klemm(F.nick + y, -1.3, 1.45); };
  const naeher = f => { F.d = klemm(F.d * f, ...WEIT); };
  function schieben(x, y) {   // in der Bildebene, Meter
    const e = K.matrixWorld.elements; F.M.x += e[0] * x + e[4] * y; F.M.y += e[1] * x + e[5] * y; F.M.z += e[2] * x + e[6] * y;
    const d = F.M.clone().sub(F.mitte0); if (d.length() > FERN) F.M.copy(F.mitte0).addScaledVector(d, FERN / d.length()); F.F.copy(F.M);
  }
  const unten = new Set(); let uhr = performance.now();
  function tasten(e) {
    if (!unten.size || F.fertig) return; const v = e * F.d * 0.7, x = (unten.has('KeyD') ? 1 : 0) - (unten.has('KeyA') ? 1 : 0), y = (unten.has('KeyW') ? 1 : 0) - (unten.has('KeyS') ? 1 : 0), z = (unten.has('KeyE') ? 1 : 0) - (unten.has('KeyQ') ? 1 : 0);
    if (x || y) schieben(x * v, y * v); if (z) naeher(Math.exp(-z * e * 1.4));
  }
  // Controller (pad.js): rechter Stick dreht, linker verschiebt, LT und RT nähern
  function sticks({ L, R, lt, rt, dt }) { if (!F || F.fertig) return; if (R) drehen(R.x * 1.9 * dt, R.y * 1.3 * dt); if (L) schieben(L.x * F.d * 0.7 * dt, -L.y * F.d * 0.7 * dt); if (rt - lt) naeher(Math.exp((lt - rt) * 1.2 * dt)); }
  // Antippen: dort liegt die Schärfe
  const strahl = new T.Raycaster(), maus = new T.Vector2();
  function scharf(x, y) {
    maus.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); strahl.setFromCamera(maus, K); const o = strahl.ray.origin, d = strahl.ray.direction; let t = k.waffen.strahl(o, d, 80)?.t ?? 80;
    const f = k.steuerung.fuss, kopf = new T.Vector3(f.x, f.y + 1.75, f.z), p = new T.Vector3(), s = new T.Vector3(); if (F.held && strahl.ray.distanceSqToSegment(kopf, f, p, s) < 0.16) t = Math.min(t, p.distanceTo(o));
    F.F.copy(o).addScaledVector(d, t); filmWeg(); F.ruhig = 0; const m = el.querySelector('.ft-marke'); m.style.left = x + 'px'; m.style.top = y + 'px'; m.classList.remove('an'); void m.offsetWidth; m.classList.add('an');
  }

  function bauen() {
    const e = document.createElement('div'); e.id = 'foto'; e.hidden = true;
    const regler = (id, titel, min, max, wert, step = 1) => `<label class="ft-regler"><span>${titel}</span><input class="tonregler" type="range" data-r="${id}" min="${min}" max="${max}" step="${step}" value="${wert}" aria-label="${titel}"><b data-z="${id}"></b></label>`;
    const wahl = (id, l) => `<div class="wahl" data-w="${id}">${l.map(([w, t]) => `<button type="button" data-wert="${w}">${t}</button>`).join('')}</div>`;
    e.innerHTML = `<canvas class="ft-vorschau" aria-hidden="true"></canvas><div class="ft-rahmen" aria-hidden="true"><img src="menue/logo_standbild.webp" alt=""><b></b><i></i></div><div class="ft-flaeche"></div><div class="ft-marke" aria-hidden="true"></div>
      <p class="ft-hilfe"></p>
      <div class="ft-leiste"><div class="ft-feld"></div><div class="ft-zeile"><button type="button" class="ft-zu">Zurück</button><div class="ft-reiter">${[['linse', 'Linse'], ['licht', 'Licht'], ['held', 'Held'], ['rahmen', 'Rahmen']].map(([a, t]) => `<button type="button" data-seite="${a}">${t}</button>`).join('')}</div><button type="button" class="ft-los" aria-label="Auslösen"><i></i></button></div></div>
      <div class="ft-abzug"><img alt="Dein Bild"><p class="ft-wort" aria-live="polite"></p><div><button type="button" class="knopf haupt" data-tun="teilen">Teilen</button><button type="button" class="knopf" data-tun="sichern">Sichern</button><button type="button" class="knopf" data-tun="kopieren">Kopieren</button><button type="button" class="knopf" data-tun="weiter">Noch eins</button></div></div>`;
    e._seiten = {
      linse: () => regler('fov', 'Brennweite', 0, 100, 60) + regler('blende', 'Unschärfe', 0, 100, 0) + regler('roll', 'Neigung', -30, 30, 0),
      licht: () => (tz.fest || tz.stimmung?.dunkel ? '' : regler('uhr', 'Uhrzeit', 0, 24, 12, 0.1)) + regler('hell', 'Helligkeit', 50, 170, 100) + wahl('farbe', Object.entries(FARBEN).map(([a, x]) => [a, x.titel])),
      held: () => wahl('held', [['da', 'Zu sehen'], ['weg', 'Verborgen']]) + '<button type="button" class="ft-lupe">Augenblick weiter: halten</button>',
      rahmen: () => wahl('rahmen', Object.entries(RAHMEN)),
    };
    e.addEventListener('input', x => { const id = x.target.dataset.r; if (id) { const w = +x.target.value; if (id === 'fov') F.fov = brenn(w); else if (id === 'roll') F.roll = -w * Math.PI / 180; else if (id === 'hell') F.hell = w / 100; else F[id] = w; zahlen(); } });
    e.addEventListener('click', x => {
      const b = x.target.closest('button'); if (!b || !F) return; const w = b.parentElement.dataset.w;
      if (b.dataset.seite) reiter(b.dataset.seite); else if (b.dataset.tun) tun(b.dataset.tun); else if (b.classList.contains('ft-zu')) tafeln.zu(); else if (b.classList.contains('ft-los')) ausloesen();
      else if (w) { if (w === 'held') F.held = b.dataset.wert === 'da'; else F[w] = b.dataset.wert; if (w === 'rahmen') rahmenZeigen(); zahlen(); }
      else if (b.classList.contains('ft-lupe') && !x.detail) { F.lupe = true; setTimeout(() => { if (F) F.lupe = false; }, 260); }   // Controller und Tastatur: ein kurzer Schub je Druck
    });
    e.addEventListener('pointerdown', x => { if (!x.target.closest('.ft-lupe')) return; F.lupe = true; const aus = () => { if (F) F.lupe = false; removeEventListener('pointerup', aus); removeEventListener('pointercancel', aus); }; addEventListener('pointerup', aus); addEventListener('pointercancel', aus); });
    // Ziehen dreht, rechte Maustaste oder zwei Finger verschieben, Rad oder Spreizen nähert
    const P = e.querySelector('.ft-flaeche'), finger = new Map();
    P.addEventListener('contextmenu', x => x.preventDefault()); P.addEventListener('touchstart', x => x.preventDefault(), { passive: false });
    P.addEventListener('pointerdown', x => { try { P.setPointerCapture(x.pointerId); } catch (y) { /* schon weg */ } finger.set(x.pointerId, { x: x.clientX, y: x.clientY, weg: 0, taste: x.button }); });
    P.addEventListener('pointermove', x => {
      const f = finger.get(x.pointerId); if (!f || !F) return; const dx = x.clientX - f.x, dy = x.clientY - f.y; f.weg += Math.abs(dx) + Math.abs(dy); const m = F.d * 2 * Math.tan(F.fov * Math.PI / 360) / innerHeight;
      if (finger.size === 2) { const o = [...finger.values()].find(z => z !== f), vor = Math.hypot(f.x - o.x, f.y - o.y); f.x = x.clientX; f.y = x.clientY; o.weg += 9; const jetzt = Math.hypot(f.x - o.x, f.y - o.y); if (vor > 8 && jetzt > 8) naeher(vor / jetzt); schieben(-dx * m / 2, dy * m / 2); return; }
      f.x = x.clientX; f.y = x.clientY; if (f.taste === 2) schieben(-dx * m, dy * m); else if (f.weg > 4) drehen(dx * 0.006, dy * 0.005);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) P.addEventListener(t, x => { const f = finger.get(x.pointerId); if (!f) return; finger.delete(x.pointerId); if (t === 'pointerup' && f.weg < 6 && !finger.size && F) scharf(x.clientX, x.clientY); });
    P.addEventListener('wheel', x => { if (F) naeher(Math.exp(klemm(x.deltaY, -120, 120) * 0.0016)); }, { passive: true });
    addEventListener('keydown', x => { if (!F) return; if (x.code === 'KeyP' && !x.repeat) { x.preventDefault(); tafeln.zu(); return; } if (x.code === 'Space' || x.code === 'Enter') { if (x.target.closest?.('button')) return; x.preventDefault(); if (!F.fertig) ausloesen(); return; } unten.add(x.code); });
    addEventListener('keyup', x => unten.delete(x.code)); addEventListener('blur', () => unten.clear()); document.body.append(e); return e;
  }
  const brenn = w => 75 * (12 / 75) ** (w / 100), grad = f => 100 * Math.log(f / 75) / Math.log(12 / 75);   // 75° Weitwinkel bis 12° Tele, gleichmäßig zu schieben
  function reiter(s) {
    for (const b of el.querySelectorAll('.ft-reiter button')) b.classList.toggle('an', b.dataset.seite === s); el.querySelector('.ft-feld').innerHTML = el._seiten[s]();
    const w = { fov: grad(F.fov), blende: F.blende, roll: -F.roll * 180 / Math.PI, uhr: F.uhr ?? tz.uhr, hell: F.hell * 100 }; for (const i of el.querySelectorAll('[data-r]')) i.value = w[i.dataset.r]; zahlen();
    el.querySelector('.ft-hilfe').textContent = PAD.an ? 'Rechter Stick dreht, linker verschiebt, Schultertasten nähern' : HANDY ? 'Ein Finger dreht, zwei nähern und verschieben, Antippen stellt scharf' : 'Ziehen dreht, Rad nähert, WASD verschiebt, Klick stellt scharf';
  }
  function zahlen() {
    const t = { fov: Math.round(12 / Math.tan(F.fov * Math.PI / 360)) + ' mm', blende: F.blende ? F.blende + ' %' : 'Aus', roll: Math.round(-F.roll * 180 / Math.PI) + '°', uhr: (u => `${String(Math.floor(u) % 24).padStart(2, '0')}:${String(Math.floor(u % 1 * 60)).padStart(2, '0')}`)(F.uhr ?? tz.uhr), hell: Math.round(F.hell * 100) + ' %' };
    for (const z of el.querySelectorAll('[data-z]')) z.textContent = t[z.dataset.z]; for (const i of el.querySelectorAll('[data-r]')) i.style.setProperty('--wert', (i.value - i.min) / (i.max - i.min) * 100 + '%');
    const an = { farbe: F.farbe, rahmen: F.rahmen, held: F.held ? 'da' : 'weg' }; for (const w of el.querySelectorAll('[data-w]')) for (const b of w.children) b.classList.toggle('an', b.dataset.wert === an[w.dataset.w]);
  }
  function rahmenZeigen() { const R = el.querySelector('.ft-rahmen'), o = ort(); R.className = 'ft-rahmen ' + F.rahmen; R.querySelector('b').textContent = o.name; R.querySelector('i').textContent = o.unter; }

  return {
    schritt(dt, spielt) { if (spielt && k.eingabe.neu('KeyP') && geht()) auf(); },
    bild() { const t = performance.now(); if (F) F.echt = (t - uhr) / 1000; uhr = t; if (knopf && !F) knopf.classList.toggle('zu', !allein()); },
    pruef: { foto: { auf, get F() { return F; }, ausloesen } },
  };
}
