# Spieltest mit nachgebautem Supabase (kein Server nötig, keine echten Konten).
# Start: im Repo-Ordner "python3 -m http.server 8765" laufen lassen, dann "python3 werkzeuge/test/spieltest.py".
import asyncio, os, json
from playwright.async_api import async_playwright
HIER = os.path.dirname(os.path.abspath(__file__))
FAKE = open(os.path.join(HIER, 'supabase-fake.js')).read()
BASIS = 'http://localhost:8765/'
BILDER = os.environ.get('BILDER', '/tmp')
fehler = []

def pruefe(bed, text):
    print(('OK   ' if bed else 'FEHL ') + text)
    if not bed: fehler.append(text)

async def seite(ctx, tag):
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: fehler.append(f'{tag} PAGEERROR {e}'))
    pg.on('console', lambda m: m.type == 'error' and fehler.append(f'{tag} {m.text}'))
    await pg.goto(BASIS)
    await pg.wait_for_timeout(700)
    return pg

async def spulen(pg, sek):
    await pg.evaluate(f"import('/js/logik.js').then(m => {{ for (let k = 0; k < {sek} / 5; k++) m.schritt(wisp.stand.lauf, 5); }})")
    await pg.wait_for_timeout(250)

async def tipps_weg(pg):
    for _ in range(6):
        if await pg.is_visible('#tipp'):
            await pg.click('#tipp button'); await pg.wait_for_timeout(120)

async def feld_klicken(pg, i):
    xy = await pg.evaluate(f"(() => {{ const z = wisp.zeichner; const [x, y] = z.feldMitte({i}); return z.schirm(x, y); }})()")
    await pg.mouse.move(xy[0], xy[1]); await pg.wait_for_timeout(80)
    await pg.mouse.click(xy[0], xy[1]); await pg.wait_for_timeout(150)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        await ctx.route('**/vendor/supabase.js*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        pg = await seite(ctx, 'A')
        pruefe(await pg.is_visible('#s-start'), 'Startschirm mit Anmeldung')
        # Falsche Eingaben
        await pg.fill('#anmelde-form [name=name]', 'ab'); await pg.fill('#anmelde-form [name=passwort]', 'test1234'); await pg.click('#anmelde-knopf')
        pruefe('mindestens 3' in await pg.inner_text('#anmelde-fehler'), 'Zu kurzer Name wird abgelehnt')
        await pg.fill('#anmelde-form [name=name]', 'Niemand'); await pg.click('#anmelde-knopf'); await pg.wait_for_timeout(300)
        pruefe('stimmt nicht' in await pg.inner_text('#anmelde-fehler'), 'Unbekanntes Konto: Name oder Passwort stimmt nicht')
        # Registrieren
        await pg.click('[data-modus=neu]')
        await pg.fill('#anmelde-form [name=name]', 'Testlicht'); await pg.fill('#anmelde-form [name=passwort]', 'test1234')
        await pg.click('#anmelde-knopf')
        await pg.wait_for_selector('#s-menue:not([hidden])', timeout=5000)
        pruefe('Testlicht' in await pg.inner_text('#wer'), 'Nach dem Registrieren im Menü, Name sichtbar')
        pruefe(nutzer_meta := await pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('fake.users'))['testlicht@quizbude.app'].meta)"), 'Registriert mit ' + str(nutzer_meta))
        pruefe(await pg.evaluate("!document.querySelector('#avatar-wahl, #farb-wahl, .wer .kopf')"), 'Keine Zeichen-Auswahl und kein Icon im Menü')
        nutzer = await pg.evaluate("JSON.parse(localStorage.getItem('fake.users'))")
        pruefe('testlicht@quizbude.app' in nutzer and nutzer['testlicht@quizbude.app']['password'] == 'test1234#qb26', 'Konto wie in der Quizbude (Mail und Passwort-Anhang)')
        pruefe(await pg.evaluate("!!localStorage.getItem('wisp.auth') && !localStorage.getItem('quizbude.auth')"), 'Eigene Sitzung unter wisp.auth')
        # Spiel: geführter Beginn
        await pg.click('#m-neu'); await pg.wait_for_selector('#s-spiel:not([hidden])')
        pruefe('Lichte den Nebel' in await pg.inner_text('#aufgabe'), 'Erste Aufgabe: Lichte den Nebel')
        pruefe(await pg.is_visible('.bau-knopf[data-w=lichten]') and await pg.is_hidden('.bau-knopf[data-w=menue]'), 'Am Anfang nur das Licht, noch kein Bauen')
        t0 = await pg.evaluate('wisp.stand.lauf.t'); await pg.wait_for_timeout(1200); t1 = await pg.evaluate('wisp.stand.lauf.t')
        pruefe(t1 > t0, f'Zeit läuft ({t0:.1f} → {t1:.1f})')
        # Licht auf den Wald im ersten Ring und ein zweites Feld
        await pg.keyboard.press('1')
        wald = await pg.evaluate("(() => { const z = wisp.stand.lauf; return z.felder.findIndex(f => f.typ === 'wald' && Math.max(Math.abs(f.q), Math.abs(f.r), Math.abs(f.q + f.r)) === 1); })()")
        await feld_klicken(pg, wald)
        pruefe(await pg.evaluate(f'!wisp.stand.lauf.felder[{wald}].nebel'), 'Licht holt ein Feld aus dem Nebel')
        await pg.evaluate('wisp.stand.lauf.vorrat.licht = 20')
        await pg.wait_for_timeout(200)
        pruefe(await pg.eval_on_selector('.bau-knopf[data-w=lichten]', 'e => !e.classList.contains("aktiv")'), 'Licht ist nach dem Lichten wieder abgewählt')
        zweites = await pg.evaluate("import('/js/logik.js').then(m => { const z = wisp.stand.lauf; return z.felder.findIndex((f, i) => m.lichtenPruefen(z, i).ok); })")
        await pg.keyboard.press('1')
        await feld_klicken(pg, zweites)
        await pg.wait_for_timeout(500)
        pruefe('Holz schlagen' in await pg.inner_text('#aufgabe'), 'Zweite Aufgabe nach zwei Feldern')
        pruefe(await pg.is_visible('.bau-knopf[data-w=menue]'), 'Bauen-Knopf erscheint')
        await pg.keyboard.press('Escape')
        # Holzfäller im Baumenü wählen und mit Vorschau bauen
        await pg.click('.bau-knopf[data-w=menue]')
        await pg.wait_for_selector('#baumenue:not([hidden])')
        pruefe(await pg.is_visible('.bau-karte[data-typ=holz]') and await pg.eval_on_selector('.bau-karte[data-typ=holz] .bau-kosten', 'e => !!e.querySelector("svg.res-holz")'), 'Baumenü zeigt Holzfäller mit Holz-Symbol bei den Kosten')
        await pg.screenshot(path=f'{BILDER}/w3_baumenue.png')
        await pg.click('.bau-karte[data-typ=holz]'); await pg.wait_for_timeout(200)
        pruefe(await pg.is_hidden('#baumenue') and await pg.is_visible('#werkzeug-hinweis'), 'Menü schließt, Hinweis zum Platzieren erscheint')
        xy = await pg.evaluate(f"(() => {{ const z = wisp.zeichner; const [x, y] = z.feldMitte({wald}); return z.schirm(x, y); }})()")
        await pg.mouse.move(xy[0] + 3, xy[1] + 3); await pg.wait_for_timeout(250)
        info = await pg.inner_text('#feld-info')
        pruefe('Holzfäller' in info and 'Holz' in info, 'Bauvorschau: ' + info.replace('\n', ' | '))
        await pg.mouse.click(xy[0] + 3, xy[1] + 3); await pg.wait_for_timeout(300)
        pruefe(await pg.evaluate(f"wisp.stand.lauf.felder[{wald}].bau === 'holz'"), 'Holzfäller steht auf dem Wald')
        await pg.wait_for_timeout(200)
        pruefe(await pg.eval_on_selector_all('.bau-knopf.aktiv', 'els => els.length') == 0, 'Nach dem Bauen ist nichts mehr ausgewählt')
        await pg.screenshot(path=f'{BILDER}/w4_holz.png')
        # Restliche Aufgaben im Schnelldurchlauf über die Logik
        await pg.evaluate("""import('/js/logik.js').then(m => {
          const z = wisp.stand.lauf;
          z.felder.forEach(f => { if (Math.max(Math.abs(f.q), Math.abs(f.r), Math.abs(f.q + f.r)) <= 3) f.nebel = false; });
          Object.assign(z.vorrat, { holz: 400, stein: 200, nahrung: 200, licht: 50 });
          for (const typ of ['acker', 'huette', 'stein', 'lager', 'laterne']) {
            m.schritt(z, 1);
            const i = z.felder.findIndex((f, j) => m.bauenPruefen(z, typ, j).ok);
            m.anwenden(z, { art: 'bauen', typ, feld: i }); m.schritt(z, 1);
          }
        })""")
        await pg.wait_for_timeout(500)
        pruefe('Ausbauen' in await pg.inner_text('#aufgabe'), 'Letzte Aufgabe: Ausbauen')
        # Gebäude anklicken und ausbauen
        await pg.keyboard.press('Escape')
        await feld_klicken(pg, wald)
        await pg.wait_for_selector('#gebaeude-karte:not([hidden])', timeout=3000)
        karte = await pg.inner_text('#gebaeude-karte')
        pruefe('Holzfäller' in karte and 'Stufe 1' in karte, 'Detailkarte zum Gebäude')
        await pg.evaluate('wisp.stand.lauf.vorrat.holz = 400; wisp.stand.lauf.vorrat.stein = 200')
        await pg.wait_for_timeout(300)
        await pg.click('#ausbau-knopf'); await pg.wait_for_timeout(400)
        pruefe(await pg.evaluate(f'wisp.stand.lauf.felder[{wald}].stufe') == 2, 'Ausbauen hebt die Stufe')
        await pg.screenshot(path=f'{BILDER}/w5_karte.png')
        await pg.wait_for_timeout(500)
        pruefe(await pg.is_hidden('#aufgabe') and await pg.evaluate('wisp.stand.meta.tutorial'), 'Alle Aufgaben geschafft, Anfang abgeschlossen')
        # Gesichert?
        await pg.wait_for_timeout(5500)
        pruefe(await pg.evaluate("!!localStorage.getItem('wisp.stand.' + JSON.parse(localStorage.getItem('wisp.auth')).user.id)"), 'Lokal gespeichert')
        pruefe(await pg.evaluate("(localStorage.getItem('fake.speicherungen') | 0) > 0"), 'In die Cloud gespeichert')
        # Neubeginn ab 30 %
        await pg.evaluate("wisp.stand.lauf.felder.forEach((f, i) => { if (i % 3) f.nebel = false; })")
        await pg.wait_for_timeout(400)
        pruefe(await pg.is_enabled('#neubeginn-knopf'), 'Neubeginn möglich: ' + await pg.inner_text('#neubeginn-knopf'))
        await pg.click('#neubeginn-knopf'); await pg.wait_for_selector('#d-frage[open]')
        await pg.click('#frage-ja')
        await pg.wait_for_selector('#d-ende[open]', timeout=5000)
        await pg.screenshot(path=f'{BILDER}/w6_neubeginn.png')
        erbe = await pg.evaluate('wisp.stand.meta.erbe')
        pruefe(erbe > 0, f'Erbe {erbe} gutgeschrieben')
        await pg.click('#d-ende [data-e=ahnen]')
        await pg.wait_for_selector('#s-ahnen:not([hidden])')
        await pg.evaluate('wisp.stand.meta.erbe = 100')
        await pg.evaluate("document.getElementById('a-zurueck').click()"); await pg.click('#m-ahnen')
        await pg.click('[data-kauf=fleiss]')
        pruefe(await pg.evaluate('wisp.stand.meta.upg.fleiss') == 1, 'Ahnenhain: Verbesserung gekauft')
        await pg.screenshot(path=f'{BILDER}/w7_ahnen.png')
        await pg.click('#a-insel'); await pg.wait_for_selector('#s-spiel:not([hidden])')
        pruefe(await pg.evaluate('wisp.stand.lauf.eff.prod') > 1.1, 'Neue Insel mit dauerhaftem Bonus')
        await pg.keyboard.press('b'); await pg.wait_for_timeout(200)
        pruefe(await pg.is_hidden('#aufgabe') and await pg.eval_on_selector_all('.bau-karte', 'els => els.length') == 8, 'Zweite Insel ohne Anleitung, alle Gebäude frei')
        await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(21000)
        # Neu laden: Sitzung bleibt, Stand kommt wieder
        await pg.reload(); await pg.wait_for_timeout(1200)
        pruefe(await pg.is_visible('#s-menue'), 'Nach dem Neuladen noch angemeldet')
        pruefe(await pg.evaluate('wisp.stand.meta.upg.fleiss') == 1, 'Dauerhafter Fortschritt nach dem Neuladen da')
        pruefe(await pg.is_visible('#m-weiter'), 'Weiterspielen angeboten')
        # Abmelden, wieder anmelden
        await pg.click('#m-abmelden'); await pg.wait_for_selector('#s-start:not([hidden])')
        await pg.click('[data-modus=anmelden]')
        await pg.fill('#anmelde-form [name=name]', 'testlicht'); await pg.fill('#anmelde-form [name=passwort]', 'test1234'); await pg.click('#anmelde-knopf')
        await pg.wait_for_selector('#s-menue:not([hidden])', timeout=5000)
        pruefe(await pg.evaluate('wisp.stand.meta.upg.fleiss') == 1, 'Anmelden (kleingeschrieben) lädt den Stand')
        fremde = await pg.evaluate("Object.keys(localStorage).filter(k => !k.startsWith('wisp.') && !k.startsWith('fake.'))")
        pruefe(not fremde, 'Nur wisp.*-Schlüssel im Browser ' + str(fremde))
        # Gast
        await pg.click('#m-abmelden'); await pg.wait_for_selector('#s-start:not([hidden])')
        await pg.click('#gast-los'); await pg.wait_for_selector('#s-menue:not([hidden])')
        pruefe('Gast' in await pg.inner_text('#wer'), 'Als Gast im Menü')
        # Handy
        hctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        await hctx.route('**/vendor/supabase.js*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        h = await seite(hctx, 'H')
        await h.screenshot(path=f'{BILDER}/w8_handy_start.png')
        await h.tap('#gast-los'); await h.wait_for_selector('#s-menue:not([hidden])')
        await h.tap('#m-neu'); await h.wait_for_selector('#s-spiel:not([hidden])')
        await h.tap('[data-w=lichten]')
        ziel = await h.evaluate("import('/js/logik.js').then(m => { const z = wisp.stand.lauf; return z.felder.findIndex((f, i) => m.lichtenPruefen(z, i).ok); })")
        xy = await h.evaluate(f"(() => {{ const z = wisp.zeichner; const [x, y] = z.feldMitte({ziel}); return z.schirm(x, y); }})()")
        await h.touchscreen.tap(xy[0], xy[1]); await h.wait_for_timeout(250)
        pruefe(await h.evaluate(f'wisp.stand.lauf.felder[{ziel}].nebel'), 'Handy: erstes Tippen zeigt nur die Vorschau')
        await h.screenshot(path=f'{BILDER}/w9_handy_spiel.png')
        await h.touchscreen.tap(xy[0], xy[1]); await h.wait_for_timeout(250)
        pruefe(await h.evaluate(f'!wisp.stand.lauf.felder[{ziel}].nebel'), 'Handy: zweites Tippen wirkt')
        await b.close()
    print('\nKonsolen-/Testfehler:', fehler if fehler else 'keine')
asyncio.run(main())
