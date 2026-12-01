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
        # Spiel
        await pg.click('#m-neu'); await pg.wait_for_selector('#s-spiel:not([hidden])')
        pruefe(await pg.is_visible('#tipp'), 'Erster Tipp erscheint')
        await tipps_weg(pg)
        t0 = await pg.evaluate('wisp.stand.lauf.t'); await pg.wait_for_timeout(1200); t1 = await pg.evaluate('wisp.stand.lauf.t')
        pruefe(t1 > t0, f'Zeit läuft ({t0:.1f} → {t1:.1f})')
        # Licht auf ein Nebelfeld am Rand
        ziel = await pg.evaluate("import('/js/logik.js').then(m => { const z = wisp.stand.lauf; return z.felder.findIndex((f, i) => f.nebel && m.nachbarn(z, i).some(n => !z.felder[n].nebel)); })")
        k0 = await pg.evaluate('wisp.stand.lauf.kraft')
        await pg.keyboard.press('1')
        await feld_klicken(pg, ziel)
        pruefe(await pg.evaluate(f'!wisp.stand.lauf.felder[{ziel}].nebel'), 'Licht lichtet ein Nebelfeld')
        pruefe(await pg.evaluate('wisp.stand.lauf.kraft') < k0 - 15, 'Licht kostet Kraft')
        await pg.screenshot(path=f'{BILDER}/w4_licht.png')
        # Heben auf ein freies Feld mit Vorschau
        await pg.keyboard.press('2')
        frei = await pg.evaluate("(() => { const z = wisp.stand.lauf; return z.felder.findIndex(f => !f.nebel && !f.bau && f.typ === 'wiese' && f.h < 2); })()")
        h0 = await pg.evaluate(f'wisp.stand.lauf.felder[{frei}].h')
        xy = await pg.evaluate(f"(() => {{ const z = wisp.zeichner; const [x, y] = z.feldMitte({frei}); return z.schirm(x, y); }})()")
        await pg.mouse.move(xy[0], xy[1]); await pg.wait_for_timeout(200)
        info = await pg.inner_text('#feld-info')
        pruefe('Heben' in info and 'Kraft' in info, 'Vorschau beim Zielen: ' + info.replace('\n', ' | '))
        await pg.evaluate('wisp.stand.lauf.kraft = 60')
        await pg.mouse.click(xy[0], xy[1]); await pg.wait_for_timeout(300)
        pruefe(await pg.evaluate(f'wisp.stand.lauf.felder[{frei}].h') == h0 + 1, 'Heben hebt das Feld um eine Stufe')
        await pg.keyboard.press('Escape')
        # Zeit vorspulen bis zur Nebelwarnung
        await spulen(pg, 160)
        await tipps_weg(pg)
        warn = await pg.evaluate('!!wisp.stand.lauf.nebel.warnung')
        pruefe(warn, 'Nebelwarnung nach knapp 3 Minuten')
        if warn:
            pruefe('Nebel zieht auf' in await pg.inner_text('#nebel-anzeige'), 'Warnung oben sichtbar')
            await pg.screenshot(path=f'{BILDER}/w5_nebel.png')
        # Lauf gesichert?
        await pg.wait_for_timeout(5500)
        pruefe(await pg.evaluate("!!localStorage.getItem('wisp.stand.' + JSON.parse(localStorage.getItem('wisp.auth')).user.id)"), 'Lokal gespeichert')
        pruefe(await pg.evaluate("(localStorage.getItem('fake.speicherungen') | 0) > 0"), 'In die Cloud gespeichert')
        # Sieg erzwingen
        await pg.evaluate("(() => { const z = wisp.stand.lauf; z.vorrat.holz = 500; z.vorrat.stein = 200; while (z.leute.length < 22) z.leute.push({ id: z.nid++, heim: null, job: null, art: null, ph: .5 }); })()")
        await pg.wait_for_timeout(400)
        pruefe(await pg.is_enabled('#feuer-knopf'), 'Leuchtfeuer bereit')
        await pg.click('#feuer-knopf')
        await pg.wait_for_selector('#d-ende[open]', timeout=5000)
        txt = await pg.inner_text('#d-ende')
        pruefe('gerettet' in txt, 'Siegdialog')
        await pg.screenshot(path=f'{BILDER}/w6_sieg.png')
        erbe = await pg.evaluate('wisp.stand.meta.erbe')
        pruefe(erbe > 0 and await pg.evaluate('wisp.stand.meta.stufe') == 2, f'Erbe {erbe} gutgeschrieben, nächste Insel Stufe 2')
        await pg.click('#d-ende [data-e=ahnen]')
        await pg.wait_for_selector('#s-ahnen:not([hidden])')
        await pg.evaluate('wisp.stand.meta.erbe = 100')
        await pg.evaluate("document.getElementById('a-zurueck').click()"); await pg.click('#m-ahnen')
        await pg.click('[data-kauf=kraft]')
        pruefe(await pg.evaluate('wisp.stand.meta.upg.kraft') == 1, 'Ahnenhain: Verbesserung gekauft')
        await pg.screenshot(path=f'{BILDER}/w7_ahnen.png')
        await pg.click('#a-insel'); await pg.wait_for_selector('#s-spiel:not([hidden])')
        pruefe(await pg.evaluate('wisp.stand.lauf.eff.kraftMax') == 80 and await pg.evaluate('wisp.stand.lauf.stufe') == 2, 'Neue Insel mit dauerhaftem Bonus und Stufe 2')
        await pg.wait_for_timeout(21000)
        # Neu laden: Sitzung bleibt, Stand kommt wieder
        await pg.reload(); await pg.wait_for_timeout(1200)
        pruefe(await pg.is_visible('#s-menue'), 'Nach dem Neuladen noch angemeldet')
        pruefe(await pg.evaluate('wisp.stand.meta.upg.kraft') == 1, 'Dauerhafter Fortschritt nach dem Neuladen da')
        pruefe(await pg.is_visible('#m-weiter'), 'Weiterspielen angeboten')
        # Abmelden, wieder anmelden
        await pg.click('#m-abmelden'); await pg.wait_for_selector('#s-start:not([hidden])')
        await pg.click('[data-modus=anmelden]')
        await pg.fill('#anmelde-form [name=name]', 'testlicht'); await pg.fill('#anmelde-form [name=passwort]', 'test1234'); await pg.click('#anmelde-knopf')
        await pg.wait_for_selector('#s-menue:not([hidden])', timeout=5000)
        pruefe(await pg.evaluate('wisp.stand.meta.upg.kraft') == 1, 'Anmelden (kleingeschrieben) lädt den Stand')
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
        await tipps_weg(h)
        await h.tap('[data-z=licht]')
        ziel = await h.evaluate("import('/js/logik.js').then(m => { const z = wisp.stand.lauf; return z.felder.findIndex((f, i) => f.nebel && m.nachbarn(z, i).some(n => !z.felder[n].nebel)); })")
        xy = await h.evaluate(f"(() => {{ const z = wisp.zeichner; const [x, y] = z.feldMitte({ziel}); return z.schirm(x, y); }})()")
        await h.touchscreen.tap(xy[0], xy[1]); await h.wait_for_timeout(250)
        pruefe(await h.evaluate(f'wisp.stand.lauf.felder[{ziel}].nebel'), 'Handy: erstes Tippen zeigt nur die Vorschau')
        await h.screenshot(path=f'{BILDER}/w9_handy_spiel.png')
        await h.touchscreen.tap(xy[0], xy[1]); await h.wait_for_timeout(250)
        pruefe(await h.evaluate(f'!wisp.stand.lauf.felder[{ziel}].nebel'), 'Handy: zweites Tippen wirkt')
        await b.close()
    print('\nKonsolen-/Testfehler:', fehler if fehler else 'keine')
asyncio.run(main())
