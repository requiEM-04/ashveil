// Neu laden landet an derselben Stelle: Menü (als Gast), Neuer Feldzug (Schritt und Kämpfer), Lager (Kämpfer, Reiter),
// Weltkarte (Eintrag), Vorbereitung (offen) und Gefecht (Ansicht). Ohne Server, Supabase ist nachgebaut (supabase-fake.js).
// Aufruf: node werkzeuge/test/neuladen-test.mjs [--bilder ordner]
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HIER = dirname(fileURLToPath(import.meta.url)), W = join(HIER, '..', '..');
const arg = process.argv.slice(2), BILDER = arg.includes('--bilder') ? arg[arg.indexOf('--bilder') + 1] : null;
if (BILDER) mkdirSync(BILDER, { recursive: true });
const V = readFileSync(join(W, 'js/config.js'), 'utf8').match(/VERSION = '([^']+)'/)[1];
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream' };
const FAKE = readFileSync(join(HIER, 'supabase-fake.js'), 'utf8');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route('http://wisp.test/**', r => {
  const u = new URL(r.request().url());
  if (u.pathname.includes('vendor/supabase.js')) return r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE });
  const f = join(W, decodeURIComponent(u.pathname));
  if (!existsSync(f) || statSync(f).isDirectory()) return r.fulfill({ status: 404, body: 'fehlt' });
  r.fulfill({ status: 200, contentType: TYPEN[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
});
await ctx.route(/^https?:\/\/(?!wisp\.test)/, r => r.abort());
const fehler = []; let ok = true;
const pruef = (bed, text) => { console.log((bed ? 'OK   ' : 'FEHL ') + text); if (!bed) ok = false; };
await ctx.addInitScript(() => { if (!localStorage.getItem('wisp.einstellungen')) localStorage.setItem('wisp.einstellungen', JSON.stringify({ tempo: 'schnell', hinweise: false })); });
const p = await ctx.newPage();
p.on('pageerror', e => fehler.push(e.message));
p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) fehler.push(m.text().slice(0, 200)); });
const sichtbar = () => p.evaluate(() => [...document.querySelectorAll('.schirm')].filter(s => !s.hidden).map(s => s.id).join(','));
async function neuLaden(warten = 2500) { await p.reload(); await p.waitForFunction(() => window.wisp && [...document.querySelectorAll('.schirm')].some(s => !s.hidden), null, { timeout: 30000 }); await p.waitForTimeout(warten); }
await p.goto('http://wisp.test/klassik.html?test');
await p.waitForSelector('#gast-los', { state: 'visible' });
await p.click('#gast-los');
await p.waitForFunction(() => window.wisp && !document.querySelector('#s-menue').hidden);
// 1. Menü bleibt Menü, Gast wird nicht nach der Anmeldung gefragt
await neuLaden(800);
pruef(await sichtbar() === 's-menue', 'Gast lädt neu und bleibt im Menü (' + await sichtbar() + ')');
// 2. Neuer Feldzug, Schritt 2 (Bande gewählt)
await p.click('#m-erster'); await p.waitForTimeout(500);
await p.click('.banner-karte[data-o="kirche"]'); await p.waitForTimeout(400);
await p.click('.banner-karte[data-u="katholisch"]'); await p.waitForTimeout(1200);
await p.click('#n-auswahl .marke-k >> nth=2'); await p.waitForTimeout(400);
const gewaehlt = await p.evaluate(() => document.querySelector('#n-auswahl .marke-k.an')?.dataset.id);
await neuLaden(2500);
pruef(await sichtbar() === 's-neu', 'Neuer Feldzug bleibt offen');
pruef(await p.evaluate(() => document.querySelector('#n-auswahl .marke-k.an')?.dataset.id) === gewaehlt, `Gewählter Kämpfer bleibt (${gewaehlt})`);
// 3. Feldzug beginnen, Lager: zweiten Kämpfer wählen geht nicht (nur einer), also anwerben und Reiter wechseln
await p.click('#n-los'); await p.waitForTimeout(1500);
await p.evaluate(async V => { const F = await import('/js/feldzug.js?v=' + V); const z = wisp.ctx.stand.feldzug; z.taler = 9999; z.blut = 99; let n = 0; for (const id of F.anwerbenListe(z)) { if (n >= 2) break; if (F.anwerben(z, id).ok) n++; } document.querySelectorAll('dialog[open]').forEach(d => d.close()); wisp.ctx.speichern(true); wisp.Lager.lagerZeigen(); return z.bande.length; }, V).then(n => console.log('  Bande:', n));
await p.waitForTimeout(800);
// Auf dem Lagerplatz den dritten Kämpfer anklicken: seine Ausrüstung öffnet sich über dem Lager
pruef(await p.evaluate(() => !document.querySelector('#s-lager').classList.contains('am-wagen')), 'Lager beginnt am Lagerplatz');
await p.locator('.lp-schild').nth(2).click(); await p.waitForTimeout(600);
await p.click('[data-reiter="anwerben"]'); await p.waitForTimeout(400);
const selVorher = await p.evaluate(() => document.querySelector('#l-bande .marke-k.an')?.dataset.uid);
await neuLaden(3000);
pruef(await sichtbar() === 's-lager', 'Lager bleibt Lager');
pruef(await p.evaluate(() => document.querySelector('#l-bande .marke-k.an')?.dataset.uid) === selVorher, `Gewählter Kämpfer bleibt (uid ${selVorher})`);
pruef(await p.evaluate(() => document.querySelector('#l-reiter .aktiv')?.dataset.reiter) === 'anwerben', 'Reiter Anwerben bleibt');
pruef(await p.evaluate(() => document.querySelector('#s-lager').classList.contains('am-wagen')), 'Händler und Ausrüstung bleiben offen');
// Esc führt zurück ans Feuer, nicht ins Pausenmenü
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
pruef(await p.evaluate(() => !document.querySelector('#s-lager').classList.contains('am-wagen') && !document.querySelector('dialog[open]')), 'Esc führt zurück zum Lagerplatz');
if (BILDER) await p.screenshot({ path: join(BILDER, 'lager.png') });
// 4. Weltkarte mit Eintrag
await p.evaluate(() => wisp.ctx.zeige('menue')); await p.waitForTimeout(300);
await p.click('#m-welt'); await p.waitForFunction(() => document.querySelector('#w-strahl .eintrag'), null, { timeout: 60000 });
await p.locator('#w-strahl .eintrag').nth(5).click(); await p.waitForTimeout(800);
const titel = await p.evaluate(() => document.querySelector('#welt-text h2, #welt-text h3')?.textContent);
await neuLaden(500);
await p.waitForFunction(() => document.querySelector('#w-strahl .eintrag.aktiv'), null, { timeout: 60000 }); await p.waitForTimeout(800);
pruef(await sichtbar() === 's-welt', 'Weltkarte bleibt offen');
pruef(await p.evaluate(() => document.querySelector('#welt-text h2, #welt-text h3')?.textContent) === titel, `Derselbe Eintrag ist offen („${titel}“)`);
// 5. Gefecht mit gedrehter und gezoomter Ansicht
await p.evaluate(async V => {
  const F = await import('/js/feldzug.js?v=' + V); const z = wisp.ctx.stand.feldzug;
  for (const k of z.karte.knoten) { if (!['gefecht', 'feldzeichen', 'bergung'].includes(k.art)) continue; F.knotenWaehlen(z, k.id); if (z.phase === 'vorbereiten') break; }
  wisp.ctx.zeige('menue'); wisp.Lager.lagerZeigen(); wisp.Lager.vorbereiten();
}, V);
await p.waitForTimeout(800);
await neuLaden(2500);
pruef(await p.evaluate(() => document.querySelector('#d-vorbereiten')?.open), 'Vorbereitung ist nach dem Neuladen wieder offen');
await p.click('#v-los'); await p.waitForTimeout(2500);
await p.evaluate(() => { const B = wisp.ctx.buehne; B.ansichtDrehen(0.8); B.ansichtZoom(1.6); });
await p.waitForTimeout(1500);
const ansicht = await p.evaluate(() => ({ ...wisp.ctx.buehne.ansichtSoll }));
await neuLaden(4000);
pruef(await sichtbar() === 's-gefecht', 'Gefecht läuft nach dem Neuladen weiter');
const nachher = await p.evaluate(() => ({ ...wisp.ctx.buehne.ansichtSoll }));
pruef(Math.abs(nachher.dreh - ansicht.dreh) < 0.01 && Math.abs(nachher.zoom - ansicht.zoom) < 0.01, `Ansicht bleibt (Drehung ${ansicht.dreh.toFixed(2)} → ${nachher.dreh.toFixed(2)}, Zoom ${ansicht.zoom.toFixed(2)} → ${nachher.zoom.toFixed(2)})`);
if (BILDER) await p.screenshot({ path: join(BILDER, 'gefecht.png') });
await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
pruef(fehler.length === 0, 'Keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
console.log(ok ? '\nAlle Prüfungen bestanden' : '\nEs gibt Fehler');
await b.close();
process.exit(ok ? 0 : 1);
