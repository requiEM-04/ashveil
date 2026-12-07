// Oberflächentest fürs Gefecht im echten Browser, ohne Server und ohne echte Konten.
// Die Seite kommt über abgefangene Anfragen direkt aus dem Repo, Supabase ist nachgebaut (supabase-fake.js).
// Prüft: Anwählen, Karte drehen/zoomen/schieben, Infokarten, Hinweise, Rennen-Regel, Fähigkeit mit Vorschau.
// Aufruf: node werkzeuge/test/gefecht-test.mjs [--bilder ordner] [--breite 1440 --hoehe 900]
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HIER = dirname(fileURLToPath(import.meta.url)), WURZEL = join(HIER, '..', '..');
const arg = process.argv.slice(2), opt = (n, d) => { const i = arg.indexOf(n); return i >= 0 ? arg[i + 1] : d; };
const BILDER = opt('--bilder', null), BREITE = +opt('--breite', 1440), HOEHE = +opt('--hoehe', 900);
if (BILDER) mkdirSync(BILDER, { recursive: true });
// Gleiche Modul-Version wie die Seite, sonst lädt der Browser die Module doppelt
const V = readFileSync(join(WURZEL, 'js', 'config.js'), 'utf8').match(/VERSION = '([^']+)'/)[1];
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

let fehler = 0;
const pruefe = (bed, text) => { console.log((bed ? 'OK   ' : 'FEHL ') + text); if (!bed) fehler++; };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: BREITE, height: HOEHE } });
const FAKE = readFileSync(join(HIER, 'supabase-fake.js'), 'utf8');
await ctx.route('http://wisp.test/**', r => {
  const u = new URL(r.request().url());
  if (u.pathname.includes('vendor/supabase.js')) return r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE });
  const f = join(WURZEL, decodeURIComponent(u.pathname));
  if (!existsSync(f) || statSync(f).isDirectory()) return r.fulfill({ status: 404, body: 'fehlt' });
  r.fulfill({ status: 200, contentType: TYPEN[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
});
await ctx.route(/^https?:\/\/(?!wisp\.test)/, r => r.abort());
const p = await ctx.newPage();
const seitenFehler = [];
p.on('pageerror', e => seitenFehler.push(e.message));
p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) seitenFehler.push(m.text()); });
p.setDefaultTimeout(60000);
const warte = ms => p.waitForTimeout(ms);
const bild = async name => { if (BILDER) await p.screenshot({ path: join(BILDER, name + '.png') }); };
const ansicht = () => p.evaluate(() => ({ ...B.ansicht }));

try {
  // Als Gast starten und ein Gefecht in der Aufstellung öffnen
  await p.addInitScript(() => { localStorage.setItem('wisp.einstellungen', JSON.stringify({ tempo: 'schnell' })); });
  await p.goto('http://wisp.test/klassik.html?test');
  await p.waitForSelector('#gast-los', { state: 'visible' });
  await p.click('#gast-los');
  await p.waitForFunction(() => window.wisp && document.body.classList.contains('deck'));
  await p.evaluate(async V => {
    const R = await import('/js/regeln.js?v=' + V), F = await import('/js/feldzug.js?v=' + V), Z = await import('/js/zeichnen.js?v=' + V);
    await Z.geladen;
    const z = { zs: 5 };
    const g = new R.Gefecht({ seed: 11, mission: 'stellung', karte: 'graben', bandeA: F.bandeErzeugen(z, 'katholisch', 900, { hauptmann: true }), bandeB: F.bandeErzeugen(z, 'corpus', 900, { hauptmann: true }) });
    g.autoAufstellen('a'); g.autoAufstellen('b');
    wisp.ctx.zeige('gefecht'); wisp.Kampf.starten(g, { onEnde: () => {} });
    window.G = g; window.B = wisp.ctx.buehne;
  }, V);
  await warte(2500);
  await bild('01_aufstellung');

  // Hinweise im ersten Gefecht
  const hw = await p.evaluate(() => ({ da: !document.querySelector('#g-hinweis').hidden, titel: document.querySelector('#g-hinweis .hw-kopf b')?.textContent }));
  pruefe(hw.da && !!hw.titel, `Hinweis erscheint in der Aufstellung („${hw.titel}“)`);
  let n = 0;
  while (n++ < 15 && await p.evaluate(() => !document.querySelector('#g-hinweis').hidden)) { await p.click('#hw-weiter'); await warte(120); }
  pruefe(await p.evaluate(() => document.querySelector('#g-hinweis').hidden), `Hinweise lassen sich durchklicken (${n - 1} Stück)`);

  // Anwählen: Körper und Kopf jeder Figur treffen die Figur, leere Felder das Feld
  const t = await p.evaluate(() => {
    const out = { fig: 0, figN: 0, feld: 0, feldN: 0 };
    for (const [nr, f] of B.figuren) {
      const q = f.gruppe.position;
      for (const h of [1.0, 1.75]) { const [x, y] = B.bildschirm(q.x, q.y + h * f.rz.groesse, q.z); out.figN++; if (B.figurUnter(x, y) === nr) out.fig++; }
    }
    for (let r = 0; r < 10; r++) for (let c = 0; c < 9; c++) {
      if (G.figurAuf(c, r, true)) continue;
      const [x, y] = B.hexPos(c, r, 0.02), hx = B.hexUnter(x, y); out.feldN++;
      if (hx && hx.c === c && hx.r === r && B.figurUnter(x, y) == null) out.feld++;
    }
    return out;
  });
  pruefe(t.fig === t.figN, `Figuren treffen: ${t.fig} von ${t.figN}`);
  pruefe(t.feld === t.feldN, `Leere Felder treffen: ${t.feld} von ${t.feldN}`);

  // Feld anklicken zeigt die Infokarte, zweiter Klick schließt sie
  const graben = await p.evaluate(() => { for (let r = 3; r < 8; r++) for (let c = 0; c < 9; c++) if (G.feld(c, r).typ !== 'frei' && !G.figurAuf(c, r, true)) return B.hexPos(c, r, 0).slice(0, 2); });
  if (graben) {
    await p.mouse.click(graben[0], graben[1]); await warte(300);
    const karte = await p.evaluate(() => ({ da: !document.querySelector('#g-feld').hidden, text: document.querySelector('#g-feld > b')?.textContent || '' }));
    pruefe(karte.da, `Klick auf Gelände zeigt die Infokarte („${karte.text}“)`);
    await bild('02_feldinfo');
    await p.mouse.click(graben[0], graben[1]); await warte(300);
    pruefe(await p.evaluate(() => document.querySelector('#g-feld').hidden), 'Zweiter Klick schließt die Infokarte');
  } else pruefe(false, 'Kein Gelände zum Anklicken gefunden');

  // Karte drehen, zoomen, schieben, zurücksetzen
  const a0 = await ansicht();
  await p.keyboard.press('q'); await warte(700);
  const a1 = await ansicht();
  pruefe(Math.abs(a1.dreh - a0.dreh) > 0.5, 'Q dreht die Karte');
  await p.keyboard.press('+'); await p.keyboard.press('+'); await warte(700);
  const a2 = await ansicht();
  pruefe(a2.zoom > a1.zoom * 1.5, `Plus zoomt hinein (${a1.zoom.toFixed(2)} → ${a2.zoom.toFixed(2)})`);
  await p.mouse.move(BREITE / 2, HOEHE / 2); await p.mouse.down({ button: 'right' }); await p.mouse.move(BREITE / 2 + 120, HOEHE / 2 - 30, { steps: 8 }); await p.mouse.up({ button: 'right' }); await warte(300);
  const a3 = await ansicht();
  pruefe(Math.abs(a3.dreh - a2.dreh) > 0.3, 'Rechts ziehen dreht');
  await p.mouse.move(BREITE / 2, HOEHE / 2 + 50); await p.mouse.down(); await p.mouse.move(BREITE / 2 - 100, HOEHE / 2 + 110, { steps: 8 }); await p.mouse.up(); await warte(300);
  const a4 = await ansicht();
  pruefe(Math.hypot(a4.x - a3.x, a4.z - a3.z) > 0.3, 'Links ziehen schiebt die Karte');
  await bild('03_gedreht_gezoomt');
  await p.keyboard.press('0');
  await p.waitForFunction(() => { const a = B.ansicht, u = Math.PI * 2; return Math.abs(a.zoom - 1) < 0.01 && Math.abs(a.dreh - Math.round(a.dreh / u) * u) < 0.01 && Math.hypot(a.x, a.z) < 0.01; }, null, { timeout: 8000 }).catch(() => {});
  const a5 = await ansicht(), u = Math.PI * 2;
  pruefe(Math.abs(a5.zoom - 1) < 0.01 && Math.abs(a5.dreh - Math.round(a5.dreh / u) * u) < 0.01 && Math.hypot(a5.x, a5.z) < 0.01, `Taste 0 setzt die Ansicht zurück (Zoom ${a5.zoom.toFixed(2)}, Drehung ${a5.dreh.toFixed(2)})`);

  // Kampf beginnen, Figur mit Fähigkeit ohne Ziel wählen
  await p.click('#g-los'); await warte(400);
  await p.evaluate(() => { for (let i = 0; i < 8; i++) document.querySelector('#hw-weiter')?.click(); });
  await p.waitForFunction(() => wisp.Kampf.eingabeBereit(), null, { timeout: 120000 });
  const pos = await p.evaluate(() => {
    const frei = G.figuren.filter(x => x.team === 'a' && !x.nieder && !x.aktiviert);
    const f = frei.find(x => x.faeh.some(fa => fa.ziel === 'selbst')) || frei[0];
    window.F = f; const q = B.figuren.get(f.n).gruppe.position;
    return B.bildschirm(q.x, q.y + 1.0, q.z).slice(0, 2);
  });
  await p.mouse.click(pos[0], pos[1]); await warte(600);
  await p.evaluate(() => { for (let i = 0; i < 8; i++) document.querySelector('#hw-weiter')?.click(); });
  pruefe(await p.evaluate(() => G.aktiv === F), 'Klick auf die eigene Figur wählt sie aus');
  const leiste = await p.evaluate(() => ({ zuege: document.querySelectorAll('#g-info .fi-zuege li').length, tipp: document.querySelector('.aktion[data-aktion="rennen"] .aktion-tipp')?.textContent || '' }));
  pruefe(leiste.zuege >= 4, `Leiste links zeigt die Züge der Figur (${leiste.zuege})`);
  pruefe(/Felder weit/.test(leiste.tipp), 'Rennen-Knopf erklärt sich');
  pruefe(await p.evaluate(() => !document.querySelector('.aktion[data-aktion="rennen"]').disabled), 'Rennen geht als erster Zug');
  await bild('04_gewaehlt');

  // Fähigkeit ohne Ziel: erster Druck zeigt Vorschau, zweiter setzt ein
  const idx = await p.evaluate(() => { const l = G.faehListe(F), i = l.findIndex(fa => fa.ziel === 'selbst' && G.faehigkeitZiele(F, undefined, fa).typ === 'keins' && G.kannFaehigkeit(F, fa)); window.FA = l[i]; window.KRAFT = F.kraft; return i; });
  if (idx >= 0) {
    await p.keyboard.press('f'); await warte(300);
    await bild('04b_faehigkeiten');
    const chips = await p.evaluate(() => document.querySelectorAll('#g-aktionen [data-fa]').length);
    pruefe(chips === (await p.evaluate(() => G.faehListe(F).length)), `F zeigt die Fähigkeiten als Knöpfe (${chips})`);
    const benutzt = () => p.evaluate(() => G.aktiv !== F || G.zustand.aktion);
    // Erster Druck wählt, zweiter setzt ein (ist die Fähigkeit schon gewählt, setzt schon der erste ein)
    if (await p.evaluate(() => document.querySelector('#g-aktionen [data-fa].an')?.dataset.fa !== FA.id)) {
      await p.keyboard.press(String(idx + 1)); await warte(300);
      const zt = await p.evaluate(() => ({ text: document.querySelector('#g-zugtext').textContent }));
      pruefe(!(await benutzt()) && /Nochmal/.test(zt.text), 'Erste Wahl zeigt nur die Vorschau');
    }
    await p.keyboard.press(String(idx + 1)); await warte(1500);
    const nach = await p.evaluate(() => ({ kraft: F.kraft, verlauf: document.querySelector('#g-verlauf')?.innerText || '' }));
    pruefe(await benutzt(), 'Zweiter Druck setzt die Fähigkeit ein');
    pruefe(nach.kraft === (await p.evaluate(() => KRAFT - (FA.grund ? 0 : FA.kraft || 0))), `Die Fähigkeit kostet Kraft (${nach.kraft})`);
    pruefe(nach.verlauf.length > 0, 'Verlauf zeigt, was passiert ist');
    await bild('05_faehigkeit');
  }

  // Nach dem Laufen ist Rennen gesperrt (falls die Figur noch dran ist)
  if (await p.evaluate(() => G.aktiv === F && !G.zustand.bewegt)) {
    const ziel = await p.evaluate(() => { const w = [...G.wege(F)].find(([, v]) => v.weg.length === 2); if (!w) return null; const [c, r] = w[0].split(',').map(Number); return B.hexPos(c, r, 0).slice(0, 2); });
    if (ziel) {
      await p.mouse.click(ziel[0], ziel[1]); await warte(1500);
      const r = await p.evaluate(() => ({ bewegt: G.zustand?.bewegt, aktiv: G.aktiv === F, knopf: document.querySelector('.aktion[data-aktion="rennen"]')?.disabled, kann: G.aktiv === F ? G.kannRennen(F) : false }));
      pruefe(r.bewegt || !r.aktiv, 'Klick auf ein Feld lässt die Figur laufen');
      pruefe(!r.kann && (r.knopf !== false), 'Nach dem Laufen ist Rennen gesperrt');
    }
  }
} catch (e) {
  pruefe(false, 'Ablauf abgebrochen: ' + e.message.split('\n')[0]);
}
pruefe(!seitenFehler.length, 'Keine Fehler auf der Seite' + (seitenFehler.length ? ': ' + seitenFehler.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fehler ? `\n${fehler} Prüfungen fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fehler ? 1 : 0);
