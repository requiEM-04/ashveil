# Spieltest mit nachgebautem Supabase (kein Server nötig, keine echten Konten).
# Start: im Repo-Ordner "python3 -m http.server 8765" laufen lassen, dann "python3 werkzeuge/test/spieltest.py".
import asyncio, os, json
from playwright.async_api import async_playwright
HIER = os.path.dirname(os.path.abspath(__file__))
FAKE = open(os.path.join(HIER, 'supabase-fake.js')).read()
BASIS = 'http://localhost:8765/?test'
BILDER = os.environ.get('BILDER', '/tmp')
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
fehler = []

def pruefe(bed, text):
    print(('OK   ' if bed else 'FEHL ') + text)
    if not bed: fehler.append(text)

async def seite(ctx, tag):
    pg = await ctx.new_page()
    pg.set_default_timeout(60000)
    pg.on('pageerror', lambda e: fehler.append(f'{tag} PAGEERROR {e}'))
    pg.on('console', lambda m: m.type == 'error' and fehler.append(f'{tag} {m.text}'))
    await pg.goto(BASIS)
    await pg.wait_for_timeout(1200)
    return pg

async def warten_bis(pg, js, sek=240):
    for _ in range(sek * 2):
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(500)
    return False

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        await ctx.route('**/vendor/supabase.js*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        await ctx.add_init_script("localStorage.setItem('wisp.einstellungen', JSON.stringify({ tempo: 'test' }))")
        pg = await seite(ctx, 'A')

        # ---------- Anmelden ----------
        pruefe(await pg.is_visible('#s-start'), 'Startschirm mit Anmeldung')
        await pg.fill('#anmelde-form [name=name]', 'ab'); await pg.fill('#anmelde-form [name=passwort]', 'test1234'); await pg.click('#anmelde-knopf')
        pruefe('mindestens 3' in await pg.inner_text('#anmelde-fehler'), 'Zu kurzer Name wird abgelehnt')
        await pg.fill('#anmelde-form [name=name]', 'Niemand'); await pg.click('#anmelde-knopf'); await pg.wait_for_timeout(300)
        pruefe('stimmt nicht' in await pg.inner_text('#anmelde-fehler'), 'Unbekanntes Konto: Name oder Passwort stimmt nicht')
        await pg.click('[data-modus=neu]')
        await pg.fill('#anmelde-form [name=name]', 'Testlicht'); await pg.fill('#anmelde-form [name=passwort]', 'test1234')
        await pg.click('#anmelde-knopf')
        await pg.wait_for_selector('#s-menue:not([hidden])', timeout=30000)
        await pg.click('#m-einstellungen2'); await pg.wait_for_selector('#d-einstellungen[open]')
        pruefe('Testlicht' in await pg.inner_text('#d-einstellungen'), 'Nach dem Registrieren: Name in den Einstellungen sichtbar')
        await pg.click('#d-einstellungen [data-schliessen].knopf')
        nutzer = await pg.evaluate("JSON.parse(localStorage.getItem('fake.users'))")
        pruefe('testlicht@quizbude.app' in nutzer and nutzer['testlicht@quizbude.app']['password'] == 'test1234#qb26', 'Konto wie in der Quizbude (Mail und Passwort-Anhang)')
        pruefe(await pg.evaluate("!!localStorage.getItem('wisp.auth') && !localStorage.getItem('quizbude.auth')"), 'Eigene Sitzung unter wisp.auth')
        pruefe(await pg.is_hidden('#m-weiter'), 'Ohne Feldzug kein Weiterspielen')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        pruefe(await pg.is_visible('#d-einstellungen[open]'), 'Esc im Menü öffnet die Einstellungen')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#m-welt'); await pg.wait_for_selector('#s-welt:not([hidden])')
        await pg.go_back(); await pg.wait_for_timeout(500)
        pruefe(await pg.is_visible('#s-menue'), 'Zurück-Taste des Browsers führt aus dem Niemandsland ins Menü')
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f'{BILDER}/wisp_menue.png')

        # ---------- Die Welt ----------
        await pg.click('#m-welt')
        await pg.wait_for_function("document.querySelector('#w-laden').hidden && document.querySelector('#w-strahl .eintrag')", timeout=90000)
        pruefe(await pg.locator('#w-schilder .marke').count() >= 15, 'Weltkarte als Block mit Orten')
        pruefe(await pg.locator('#w-strahl .eintrag').count() >= 10, 'Zeitleiste der Chronik unter der Karte')
        await pg.evaluate("document.querySelector('#w-schilder .marke[data-id=macht_haeretiker]').click()"); await pg.wait_for_timeout(300)
        pruefe('Häretiker' in await pg.inner_text('#welt-text') and 'Beelzebub' in await pg.inner_text('#welt-text'), 'Ort antippen zeigt die Rubrik mit ihren Banden')
        await pg.click('#w-zurueck')

        # ---------- Neuer Feldzug ----------
        await pg.click('#m-neu'); await pg.wait_for_selector('#s-neu:not([hidden])')
        pruefe(await pg.locator('.banner-karte[data-o]').count() == 4, 'Vier Rubriken zur Wahl')
        await pg.click('.banner-karte[data-o="kirche"]')
        pruefe(await pg.locator('.banner-karte[data-u]').count() == 3, 'Drei Banden je Rubrik')
        await pg.click('.banner-karte[data-u="protestanten"]'); await pg.wait_for_timeout(1500)
        pruefe(await pg.locator('#n-auswahl .marke-k').count() == 5, 'Fünf Kämpfer zur Wahl')
        await pg.click('#n-auswahl [data-id="kirchengardist"]'); await pg.wait_for_timeout(300)
        pruefe('Kirchengardist' in await pg.inner_text('#n-text') and 'Empfohlene Ausrüstung' not in await pg.inner_text('#n-text'), 'Gewählter Kämpfer mit Werten, ohne Ausrüstungsvorschlag')
        await pg.click('#n-los'); await pg.wait_for_selector('#s-lager:not([hidden])')
        z = await pg.evaluate("(() => { const z = wisp.ctx.stand.feldzug; return { u: z.unter, n: z.bande.length, id: z.bande[0].id, ausr: Object.keys(z.bande[0].ausr).length, t: z.taler, b: z.blut }; })()")
        pruefe(z == {'u': 'protestanten', 'n': 1, 'id': 'kirchengardist', 'ausr': 0, 't': 1000, 'b': 0}, f'Feldzug beginnt mit einem Kämpfer ohne Ausrüstung, 1000 Taler, ohne Blutsteine {z}')
        await pg.evaluate("wisp.ctx.stand.feldzug.blut = 4")  # für den Hauptmann weiter unten

        # ---------- Lager: kaufen, anlegen, Inventar, verkaufen, anwerben ----------
        await pg.click('[data-ware="muskete"]'); await pg.wait_for_selector('#d-kauf[open]')
        await pg.click('#kauf-anlegen'); await pg.wait_for_timeout(1200)
        z = await pg.evaluate("(() => { const z = wisp.ctx.stand.feldzug; return [z.bande[0].ausr.fern, z.taler]; })()")
        pruefe(z == ['muskete', 960], f'Kaufen und anlegen: Muskete getragen, 40 Taler weg {z}')
        pruefe(await pg.locator('#l-puppe .platz[data-platz="fern"] img').count() == 1, 'Platz Fernkampf zeigt das Symbol')
        pruefe(await pg.locator('#l-bericht .bericht-zettel').count() >= 1, 'Nach dem Kauf erscheint ein Bericht')
        await pg.click('[data-ware="ledermantel"]'); await pg.click('#kauf-inventar'); await pg.wait_for_timeout(1000)
        pruefe(await pg.evaluate("wisp.ctx.stand.feldzug.truhe.join()") == 'ledermantel', 'Kaufen ins Inventar')
        await pg.click('#l-inventar [data-inv="0"]'); await pg.wait_for_timeout(300)
        pruefe(await pg.locator('#l-puppe .platz.ziel[data-platz="ruestung"]').count() == 1, 'Gewähltes Teil zeigt seinen Platz an der Figur')
        await pg.click('#l-puppe .platz[data-platz="ruestung"]'); await pg.wait_for_timeout(1000)
        pruefe(await pg.evaluate("wisp.ctx.stand.feldzug.bande[0].ausr.ruestung") == 'ledermantel', 'Aus dem Inventar angelegt')
        await pg.click('#l-puppe .platz[data-platz="ruestung"]'); await pg.wait_for_timeout(1000)
        pruefe(await pg.evaluate("wisp.ctx.stand.feldzug.truhe.join()") == 'ledermantel', 'Platz antippen legt das Teil ab')
        t0 = await pg.evaluate("wisp.ctx.stand.feldzug.taler")
        await pg.click('#l-inventar [data-inv="0"]'); await pg.click('#inv-verkaufen'); await pg.wait_for_timeout(1000)
        pruefe(await pg.evaluate("wisp.ctx.stand.feldzug.taler") == t0 + 7 and await pg.evaluate("wisp.ctx.stand.feldzug.truhe.length") == 0, 'Verkaufen bringt den halben Preis')
        await pg.click('[data-reiter="anwerben"]'); await pg.wait_for_timeout(800)
        pruefe(await pg.locator('#l-handel .rollen-leiste span').count() == 5, 'Beim Anwerben: Rollen der Bande im Überblick')
        await pg.click('[data-werben="bussgaenger"]'); await pg.wait_for_selector('#d-werben[open]'); await pg.wait_for_timeout(600)
        pruefe(await pg.locator('#d-werben .wb-reihe').count() >= 4 and await pg.locator('#d-werben canvas').count() == 1, 'Anwerben mit Anprobe: Plätze zur Wahl und die Figur im Bild')
        await pg.screenshot(path=f'{BILDER}/wisp_anwerben.png')
        await pg.click('#d-werben .knopf.leise[data-schliessen]'); await pg.wait_for_timeout(300)
        for id in ['feldpraelat', 'bussgaenger', 'gemeindeschuetze', 'prediger']:
            await pg.click(f'[data-werben="{id}"]'); await pg.wait_for_selector('#d-werben[open]'); await pg.wait_for_timeout(400)
            # Reicht das Geld nicht für die empfohlene Ausrüstung, alles abwählen
            while await pg.query_selector('#wb-los[disabled]') and await pg.query_selector('#d-werben .wb-teil[data-i=""]:not(.an)'):
                await pg.click('#d-werben .wb-teil[data-i=""]:not(.an)'); await pg.wait_for_timeout(200)
            await pg.click('#wb-los'); await pg.wait_for_timeout(900)
        z = await pg.evaluate("(() => { const z = wisp.ctx.stand.feldzug; return { n: z.bande.length, hm: z.bande.filter(m => m.id === 'feldpraelat').length, blut: z.blut, ausr: z.bande.find(m => m.id === 'bussgaenger').ausr.nah }; })()")
        pruefe(z['n'] == 5 and z['hm'] == 1 and z['blut'] == 2 and z['ausr'] == 'flegel', f'Anwerben mit Ausrüstung, Hauptmann kostet Blutsteine {z}')
        pruefe(await pg.locator('#l-bande .marke-k[data-uid]').count() == 5, 'Bande unten als Leiste')
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'{BILDER}/wisp_lager.png')

        # ---------- Karte und Vorbereitung ----------
        await pg.click('#l-weiter'); await pg.wait_for_selector('#s-karte:not([hidden])')
        pruefe(await pg.locator('.knoten.offen').count() >= 2, 'Karte mit mehreren offenen Orten')
        await pg.click('#k-ziehen'); await pg.wait_for_selector('#d-vorbereiten[open]')
        pruefe('Schlachtfeld:' in await pg.inner_text('#d-vorbereiten'), 'Vorbereitung nennt das Schlachtfeld')
        pruefe(await pg.locator('#d-vorbereiten .mitglied.an').count() == 5, 'Alle fünf kommen mit')
        await pg.click('#v-los'); await pg.wait_for_selector('#s-gefecht:not([hidden])')
        await pg.wait_for_timeout(2500)
        pruefe(await pg.is_visible('#g-aufstellung'), 'Aufstellung vor dem Kampf')
        await pg.click('#g-los')
        ok = await warten_bis(pg, "wisp.Kampf.eingabeBereit() || !!document.querySelector('#d-ergebnis[open]')", 180)
        pruefe(ok, 'Kampf läuft, der Spieler kommt dran')
        if await pg.evaluate("wisp.Kampf.eingabeBereit()"):
            pos = await pg.evaluate("(() => { const B = wisp.ctx.buehne, g = B.gefecht, f = g.figuren.find(x => x.team === 'a' && !x.nieder && !x.aktiviert); return B.hexPos(f.c, f.r, 0.8); })()")
            await pg.mouse.click(pos[0], pos[1]); await pg.wait_for_timeout(800)
            pruefe(await pg.is_visible('#g-aktionen') and await pg.locator('#g-aktionen .aktion').count() == 8, 'Eigene Figur antippen zeigt die Aktionen')
            pruefe(await pg.is_visible('#g-info'), 'Infotafel der Figur')
            await pg.screenshot(path=f'{BILDER}/wisp_zug.png')
            await pg.keyboard.press('Space'); await pg.wait_for_timeout(500)
        pruefe(await pg.evaluate("!!wisp.ctx.stand.feldzug.gefecht"), 'Das laufende Gefecht steht im Spielstand')
        groesse = await pg.evaluate("JSON.stringify(wisp.ctx.stand).length")
        pruefe(groesse < 200000, f'Spielstand klein genug ({groesse} Zeichen)')

        # Neu laden mitten im Gefecht
        await pg.reload(); await pg.wait_for_selector('#s-menue:not([hidden])', timeout=30000)
        pruefe('mitten im Gefecht' in await pg.inner_text('#m-weiter'), 'Nach dem Neuladen: Weiterspielen mitten im Gefecht')
        await pg.click('#m-weiter'); await pg.wait_for_selector('#s-gefecht:not([hidden])')
        await pg.evaluate("wisp.Kampf.autoSpiel(true)")
        ok = await warten_bis(pg, "(() => { const b = document.querySelector('#d-blut[open] [data-schliessen]'); if (b) b.click(); return !!document.querySelector('#d-ergebnis[open]'); })()", 300)
        pruefe(ok, 'Gefecht läuft bis zum Ende')
        if ok:
            txt = await pg.inner_text('#d-ergebnis')
            pruefe(any(w in txt for w in ['Sieg', 'Niederlage', 'Unentschieden']) and 'Beute' in txt, 'Ergebnis mit Beute')
            await pg.screenshot(path=f'{BILDER}/wisp_ergebnis.png')
            await pg.click('#d-ergebnis [data-schliessen]'); await pg.wait_for_selector('#s-lager:not([hidden])')
            z = await pg.evaluate("(() => { const z = wisp.ctx.stand.feldzug; return { phase: z.phase, gefecht: z.gefecht, fertig: z.karte.knoten.filter(k => k.fertig).length }; })()")
            pruefe(z['gefecht'] is None and z['phase'] in ('lager', 'ende') and z['fertig'] >= 1, f'Zurück im Lager, Ort erledigt {z}')
        await pg.evaluate("wisp.Kampf.autoSpiel(false)")
        await pg.wait_for_timeout(21000)
        cloud = await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('fake.wisp_spielstand') || '{}'))[0]?.daten?.version")
        pruefe(cloud == 8, f'Spielstand liegt (nachgebaut) in der Cloud, Version {cloud}')

        # ---------- Schmal ----------
        mobil = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        await mobil.route('**/vendor/supabase.js*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
        mp = await seite(mobil, 'M')
        await mp.click('#gast-los'); await mp.wait_for_selector('#s-menue:not([hidden])')
        await mp.click('#m-neu'); await mp.click('.banner-karte[data-o="freistaat"]'); await mp.click('.banner-karte[data-u="ballisticum"]'); await mp.wait_for_timeout(1200)
        await mp.click('#n-los'); await mp.wait_for_selector('#s-lager:not([hidden])'); await mp.wait_for_timeout(1500)
        breite = await mp.evaluate("document.querySelector('.lager').scrollWidth <= innerWidth + 2")
        pruefe(breite, 'Lager passt auf das Handy, ohne seitlich zu scrollen')
        await mp.screenshot(path=f'{BILDER}/wisp_handy.png')
        await b.close()
    print()
    print('Fehler:' if fehler else 'Alles in Ordnung.')
    for f in fehler: print(' -', f)
    raise SystemExit(1 if fehler else 0)

asyncio.run(main())
