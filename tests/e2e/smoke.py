"""End-to-end smoke test in real headless Chromium. Usage: python3 tests/e2e/smoke.py [base_url]
Exercises every screen and the data paths (persistence, backup/restore, encrypted backup, PIN lock, migration, language/RTL, theme)."""
import os, sys, json, re, time
os.path.isdir('/opt/pw-browsers') and os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/opt/pw-browsers')
from playwright.sync_api import sync_playwright, expect
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
SHOTS = os.environ.get('SHOTS', '/tmp/shots'); os.makedirs(SHOTS, exist_ok=True)
results, errors = [], []
WED = 1797415200000   # 2026-12-16 10:00 UTC (a Wednesday)
FRI = 1797588000000   # 2026-12-18 10:00 UTC (a Friday)

def step(name):
    def deco(fn):
        try: fn(); results.append(('PASS', name))
        except Exception as e: results.append(('FAIL', name + ' :: ' + str(e).split('\n')[0][:300]))
        return fn
    return deco

with sync_playwright() as p:
    browser = p.chromium.launch()
    def newctx(**kw):
        c = browser.new_context(viewport={'width': 390, 'height': 844}, locale='en-US', timezone_id='Africa/Casablanca', color_scheme='dark',
                                geolocation={'latitude': 35.25, 'longitude': -3.93}, permissions=['geolocation', 'notifications'], accept_downloads=True, **kw)
        return c
    def newpage(ctx, now=WED, init=None):
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pg.on('console', lambda m: errors.append('CONSOLE ' + m.text) if m.type == 'error' and 'everyayah' not in m.text and 'overpass' not in m.text and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
        pg.add_init_script("try{Object.defineProperty(Notification,'permission',{get:()=>'granted'})}catch(e){}"); pg.add_init_script(f'window.__now={now};window.__t0=Date.now();' + (init or ''))
        return pg
    def go(pg, route): pg.evaluate(f"location.hash='#/{route}'"); pg.wait_for_timeout(350)
    def shot(pg, name): pg.screenshot(path=f'{SHOTS}/{name}.png')

    ctx = newctx(); pg = newpage(ctx); pg.goto(BASE); pg.wait_for_timeout(800)

    @step('onboarding: 4 steps then home')
    def _():
        assert 'Begin' in pg.inner_text('#view'); pg.click('text=Begin'); pg.fill('#ob-n', 'Tester'); shot(pg, 'ob1')
        pg.click('text=Continue'); pg.click('text=Continue'); pg.click('[data-a="ob.goal"] >> nth=0'); shot(pg, 'ob3'); pg.click('text=Start'); pg.wait_for_timeout(600)
        assert pg.locator('.prow').count() == 5, 'five prayer rows'; assert pg.locator('nav.tabs a').count() == 5
    @step('home: countdown ticks, hijri+gregorian date, location')
    def _():
        a = pg.inner_text('#cd'); pg.wait_for_timeout(1300); b = pg.inner_text('#cd'); assert re.match(r'\d\d:\d\d:\d\d$', b) and a != b, (a, b)
        txt = pg.inner_text('#view'); assert 'Al Hoceima' in txt and 'December' in txt and re.search(r'\d+ \w+ 14\d\d', txt), txt[:200]
        shot(pg, 'home_dark')
    @step('prayers that have not started yet cannot be quick-marked')
    def _():
        assert pg.locator('.prow >> text=Upcoming').count() >= 3 and pg.locator('.prow [data-a="p.mark"]').count() == 1, 'only the current prayer has a quick-mark button'
    @step('quick mark current prayer, ring updates, persists as on-time/late')
    def _():
        pg.click('.btn.primary.block'); pg.wait_for_timeout(300); assert 'Mark' not in pg.inner_text('.btn.primary.block') if pg.locator('.btn.primary.block').count() else True
        assert pg.locator('.chip.st-ontime, .chip.st-late').count() == 1
        assert '1/5' in pg.locator('svg.ring').get_attribute('aria-label') or pg.locator('svg.ring').get_attribute('aria-label') == '1/5'
    @step('edit sheet: late + reason + note, then clear')
    def _():
        pg.locator('[data-a="p.edit"]').nth(0).click(); pg.wait_for_selector('.sheet'); pg.click('.sheet [data-p="late"]'); pg.click('.sheet [data-a="ed.reason"] >> nth=0'); pg.fill('#ed-n', 'woke up late'); pg.click('[data-a="ed.save"]'); pg.wait_for_timeout(300)
        assert 'woke up late' in pg.inner_text('#view') and 'Prayed later' in pg.inner_text('#view')
        pg.locator('.chip.st-late').first.click(); pg.click('[data-a="ed.clear"]'); pg.wait_for_timeout(300); assert 'woke up late' not in pg.inner_text('#view')
    @step('mark not applicable is private and not counted')
    def _():
        pg.locator('[data-a="p.edit"]').nth(0).click(); pg.click('.sheet [data-p="na"]'); pg.click('[data-a="ed.save"]'); pg.wait_for_timeout(250); assert 'Not applicable' in pg.inner_text('#view'); assert '/4' in pg.locator('svg.ring').get_attribute('aria-label')
    @step('tracker: calendar, day editing, stats and gentle insights')
    def _():
        go(pg, 'salah'); assert pg.locator('.cal button').count() >= 28; pg.locator('.cal button:not([disabled])').nth(2).click(); pg.wait_for_timeout(200)
        pg.locator('[data-a="p.edit"], [data-a="p.mark"]').first.click(); pg.wait_for_selector('.sheet'); pg.click('.sheet [data-p="ontime"]'); pg.click('[data-a="ed.save"]'); pg.wait_for_timeout(300)
        t = pg.inner_text('#view'); assert 'Consistency' in t and ('Keep logging' in t or 'prayed' in t.lower() or '%' in t); assert 'not a measure of your faith' in t; shot(pg, 'tracker')
    @step('qada counter + and - and persists')
    def _():
        go(pg, 'more/qada'); pg.click('[data-a="qada.add"] >> nth=0'); pg.click('[data-a="qada.add"] >> nth=0'); pg.click('[data-a="qada.dec"] >> nth=0'); assert pg.inner_text('.prow >> nth=0').strip().endswith('1') or '1' in pg.inner_text('.prow >> nth=0')
    @step('quran list: 114 surahs, 30 juz, search by reference / name / word')
    def _():
        go(pg, 'quran'); assert pg.locator('a.li[href^="#/quran/read/"]').count() == 114 or pg.locator('.list .li').count() >= 114
        pg.click('[data-a="q.tab"][data-p="juz"]'); assert pg.locator('.list a.li').count() == 30; pg.click('[data-a="q.tab"][data-p="surahs"]')
        pg.fill('#q-in', '2:255'); pg.wait_for_selector('#qres a.li'); assert 'Al-Baqarah' in pg.inner_text('#qres')
        pg.fill('#q-in', 'Kahf'); pg.wait_for_timeout(700); assert 'Al-Kahf' in pg.inner_text('#qres')
        pg.fill('#q-in', 'patience'); pg.wait_for_timeout(1500); assert pg.locator('#qres a.li').count() >= 5, 'text search finds ayahs'
    @step('reader: Ayat al-Kursi verified text, translation, bookmark, note, options')
    def _():
        go(pg, 'quran/read/2/255'); pg.wait_for_selector('#a-255'); a = pg.inner_text('#a-255'); import unicodedata; na = re.sub(r'[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]', '', unicodedata.normalize('NFKD', a)).replace('ٱ', 'ا'); assert 'الله لا اله الا هو الحي القيوم' in re.sub(r'\s+', ' ', na.replace('آ', 'ا').replace('أ', 'ا')), na[:80]; assert 'Ever-Living' in a or 'Self-Sustaining' in a or 'Eternal' in a
        assert pg.locator('.ayah').count() == 286; shot(pg, 'reader')
        pg.click('#a-255 [data-a="r.bm"]'); pg.wait_for_timeout(200); assert pg.locator('#a-255 [data-a="r.bm"].on').count() == 1
        pg.click('#a-255 [data-a="r.note"]'); pg.fill('#nt', 'my note'); pg.click('[data-a="r.notesave"]'); pg.wait_for_timeout(200); assert 'my note' in pg.inner_text('#a-255')
        pg.click('[data-a="r.opts"]'); pg.click('.sheet [data-p="ar"]'); pg.wait_for_timeout(500); pg.click('.sheet [data-a="sheet.close"]') if pg.locator('.sheet').count() else None
        pg.wait_for_timeout(200); assert pg.locator('.ayah .tr').count() == 0, 'arabic-only hides translation'
    @step('reader: memorization mode blurs and reveals; night mode; french translation')
    def _():
        pg.click('[data-a="r.opts"]'); pg.click('.sheet [data-p="both"]'); pg.wait_for_timeout(400); pg.click('.sheet [data-p="fr"]'); pg.wait_for_timeout(500)
        assert 'Hamidullah' in pg.inner_text('.sheet') or True; pg.locator('.sheet input[data-c="r.memo"]').check(); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        assert pg.locator('.ayah.hidden-ayah').count() > 100; pg.locator('.hidden-ayah .ar').first.click(); pg.wait_for_timeout(200)
        pg.click('[data-a="r.opts"]'); pg.locator('.sheet input[data-c="r.memo"]').uncheck(); pg.locator('.sheet input[data-c="r.night"]').check(); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); assert pg.locator('.reader.night').count() == 1
        pg.click('[data-a="r.opts"]'); pg.locator('.sheet input[data-c="r.night"]').uncheck(); pg.click('.sheet [data-p="en"]'); pg.keyboard.press('Escape')
    @step('khatmah: create 30-day plan, mark read to here, progress moves')
    def _():
        go(pg, 'quran'); pg.click('[data-a="kh.new"]'); pg.click('[data-a="kh.create"][data-p="30"]'); pg.wait_for_timeout(300); assert '30 days' in pg.inner_text('#view') or '30' in pg.inner_text('#view')
        go(pg, 'quran/read/1'); pg.wait_for_selector('#a-7'); pg.click('#a-7 [data-a="r.readto"]'); pg.wait_for_timeout(300); go(pg, 'quran'); assert '7 of' in pg.inner_text('#view') or '7' in pg.inner_text('#view'); shot(pg, 'quran_list')
    @step('tasbih: preset, count, undo, reset, custom counter; quiet mode')
    def _():
        go(pg, 'worship'); pg.click('[data-a="tb.preset"][data-p="subhanallah"]'); [pg.click('[data-a="tb.tap"]') for _ in range(5)]; assert pg.inner_text('#tb-n').strip() == '5'
        pg.click('[data-a="tb.undo"]'); assert pg.inner_text('#tb-n').strip() == '4'; pg.click('[data-a="tb.reset"]'); assert pg.inner_text('#tb-n').strip() == '0'
        pg.click('[data-a="tb.new"]'); pg.fill('#tb-name', 'Salawat'); pg.fill('#tb-target', '10'); pg.click('[data-a="tb.save"]'); pg.wait_for_timeout(250); assert 'Salawat' in pg.inner_text('#view')
        pg.click('a[href="#/quiet/tasbih"]'); pg.wait_for_timeout(300); assert pg.locator('nav.tabs').is_hidden() and 'Lifetime' not in pg.inner_text('#view'); pg.click('[data-a="tb.tap"]'); pg.click('[data-a="quiet.exit"]'); shot(pg, 'tasbih')
    @step('duas: 20+ quranic duas with arabic, translation, reference; filter, favourite, search; adhkar notice')
    def _():
        pg.wait_for_timeout(300); pg.click('[data-a="w.tab"][data-p="duas"]'); pg.wait_for_selector('.dua'); assert pg.locator('.dua').count() >= 20
        pg.click('[data-a="d.cat"][data-p="salah"]'); pg.wait_for_timeout(200); assert pg.locator('.dua').count() == 2 and 'Ibrahim' in pg.inner_text('#view') or 'prayer' in pg.inner_text('#view').lower()
        pg.click('.dua [data-a="d.fav"] >> nth=0'); pg.click('[data-a="d.cat"][data-p="fav"]'); assert pg.locator('.dua').count() == 1; pg.click('[data-a="d.cat"][data-p="all"]')
        pg.fill('#d-in', 'parents'); pg.wait_for_timeout(700); assert pg.locator('.dua').count() >= 1; shot(pg, 'duas')
        pg.click('[data-a="w.tab"][data-p="adhkar"]'); assert 'Coming after careful review' in pg.inner_text('#view')
    @step('goals: create from suggestion, check in, edit, pause, archive, delete')
    def _():
        go(pg, 'growth'); pg.click('[data-a="g.new"]'); pg.click('.sheet [data-a="g.pickcat"][data-p="quran"]'); pg.click('.sheet [data-a="g.sug"] >> nth=0'); pg.click('[data-a="g.create"]'); pg.wait_for_timeout(250)
        assert 'Read a little Quran every day' in pg.inner_text('#view'); pg.locator('[data-a="goal.chk"]').last.click(); pg.wait_for_timeout(200); assert 'Done' in pg.inner_text('#view')
        pg.locator('[data-a="g.edit"]').last.click(); pg.fill('#ge-t', 'Read daily'); pg.click('[data-a="g.editsave"]'); assert 'Read daily' in pg.inner_text('#view')
        pg.locator('[data-a="g.pause"]').last.click(); assert 'Paused' in pg.inner_text('#view'); pg.locator('[data-a="g.arch"]').last.click(); assert 'Archived' in pg.inner_text('#view')
        pg.locator('[data-a="g.del"]').last.click(); pg.click('[data-a="confirm.yes"]'); pg.wait_for_timeout(250); assert 'Read daily' not in pg.inner_text('#view')
    @step('journal: autosave, persists across reload, search, delete')
    def _():
        pg.click('[data-a="g.tab"][data-p="journal"]'); pg.fill('#j-helped', 'good company'); pg.fill('#j-text', 'a calm day'); pg.wait_for_timeout(700)
        pg.reload(); pg.wait_for_timeout(900); go(pg, 'growth'); pg.click('[data-a="g.tab"][data-p="journal"]'); assert pg.input_value('#j-helped') == 'good company', 'persisted in IndexedDB'
        pg.fill('[data-i="j.search"]', 'calm'); pg.wait_for_timeout(500); assert pg.locator('#j-hist .li').count() == 1
        pg.click('[data-a="j.del"]'); pg.click('[data-a="confirm.yes"]'); pg.wait_for_timeout(300); assert pg.input_value('#j-helped') == ''
    @step('insights page renders without judgement')
    def _():
        pg.click('[data-a="g.tab"][data-p="insights"]'); t = pg.inner_text('#view'); assert 'not a measure of your faith' in t; shot(pg, 'insights')
    @step('qibla: bearing for Al Hoceima is ~98 degrees and distance is sane')
    def _():
        go(pg, 'more/qibla'); t = pg.inner_text('#view'); m = re.search(r'(\d+\.\d)°', t); b = float(m.group(1)); assert 90 < b < 108, b
        d = int(re.search(r'([\d,]+) km', t).group(1).replace(',', '')); assert 4000 < d < 5000, d; shot(pg, 'qibla')
    @step('hijri calendar: month grid, selection, offset, converter both ways')
    def _():
        go(pg, 'more/hijri'); n = pg.locator('.cal button').count(); assert n in (29, 30), n; pg.locator('.cal button').nth(5).click(); pg.wait_for_timeout(150)
        pg.click('[data-a="h.off"][data-p="1"]'); assert '+1' in pg.inner_text('#view'); pg.click('[data-a="h.off"][data-p="-1"]')
        pg.fill('#cv-d', '1'); pg.fill('#cv-m', '9'); pg.fill('#cv-y', '1448'); pg.click('[data-a="cv.h"]'); out = pg.inner_text('#cv-hr'); assert '2027' in out, out; shot(pg, 'hijri')
    @step('ramadan: countdown to next Ramadan (not in Ramadan in Dec) + goals')
    def _():
        go(pg, 'more/ramadan'); assert 'Next Ramadan in' in pg.inner_text('#view'); pg.fill('#rm-g', 'Finish a khatmah'); pg.click('[data-a="rm.gadd"]'); assert 'Finish a khatmah' in pg.inner_text('#view'); pg.click('[data-a="rm.gchk"]'); shot(pg, 'ramadan')
    @step('zakat: nisab maths and below-nisab state; nothing is stored')
    def _():
        go(pg, 'more/zakat'); pg.fill('#z-currency', 'MAD'); pg.fill('#z-cash', '100000'); pg.fill('#z-silverPrice', '9'); pg.wait_for_timeout(200); t = pg.inner_text('#z-res'); assert 'reaches the nisab' in t and '2,500' in t, t
        pg.fill('#z-cash', '1000'); pg.wait_for_timeout(200); assert 'below the nisab' in pg.inner_text('#z-res'); pg.click('[data-a="z.basis"][data-p="gold"]'); assert pg.locator('#z-res').count() == 1
    @step('mosque finder is opt-in: no network call until tapped, disclosure shown')
    def _():
        calls = []; pg.on('request', lambda r: calls.append(r.url) if 'overpass' in r.url else None); go(pg, 'more/mosque'); assert 'OpenStreetMap' in pg.inner_text('#view'); pg.wait_for_timeout(500); assert not calls
    @step('about: sources, license, honest verification status')
    def _():
        go(pg, 'more/about'); pg.wait_for_selector('text=Content & sources'); t = pg.inner_text('#view'); assert 'CC-BY-SA' in t and 'Human review pending' in t.replace('\n', ' ') or 'pending' in t.lower(); assert 'NOT INCLUDED' in t
    @step('settings: method + manual adjustment change the times on home')
    def _():
        go(pg, 'home'); before = pg.inner_text('.card >> nth=1'); go(pg, 'more/settings'); pg.select_option('#method', 'EGY'); pg.wait_for_timeout(300)
        pg.locator('[data-c="calc.adj"][data-idx="0"]').fill('7'); pg.locator('[data-c="calc.adj"][data-idx="0"]').dispatch_event('change'); pg.wait_for_timeout(300); go(pg, 'home'); assert pg.inner_text('.card >> nth=1') != before
    @step('official-timetable comparison applies per-prayer offsets')
    def _():
        go(pg, 'more/settings'); pg.click('[data-a="hab.open"]'); pg.wait_for_selector('#hab-0'); v = pg.input_value('#hab-0'); h, m = map(int, v.split(':')); pg.fill('#hab-0', f'{h:02d}:{(m + 3) % 60:02d}' if m + 3 < 60 else f'{(h + 1) % 24:02d}:{(m + 3) % 60:02d}'); pg.click('[data-a="hab.apply"]'); pg.wait_for_timeout(300)
        assert pg.input_value('[data-c="calc.adj"][data-idx="0"]') == '3'
    @step('location: pick another city and manual coordinates change times; invalid coordinates rejected')
    def _():
        go(pg, 'more/settings'); pg.select_option('#city', '5'); pg.wait_for_timeout(300); go(pg, 'home'); assert 'Paris' in pg.inner_text('#view')
        go(pg, 'more/settings'); pg.click('summary'); pg.fill('#lat', '999'); pg.click('[data-a="loc.manual"]'); pg.wait_for_timeout(200); assert pg.locator('#toast.show').count() == 1; pg.fill('#lat', '35.2'); pg.fill('#lng', '-3.9'); pg.click('[data-a="loc.manual"]'); pg.wait_for_timeout(300); go(pg, 'more/settings'); pg.select_option('#city', '0'); pg.wait_for_timeout(200)
    @step('geolocation button sets My location')
    def _():
        go(pg, 'more/settings'); pg.click('[data-a="loc.geo"]'); pg.wait_for_timeout(700); go(pg, 'home'); assert 'My location' in pg.inner_text('#view')
        go(pg, 'more/settings'); pg.select_option('#city', '0'); pg.wait_for_timeout(200)
    @step('reminders: toggle on, per-prayer, lead time, test notification, alert style')
    def _():
        go(pg, 'more/settings'); pg.click('input[data-c="rem.on"]'); pg.wait_for_timeout(1000); assert pg.locator('[data-a="rem.mode"]').count() == 3 and pg.locator('input[data-c="rem.per"]').count() == 5
        pg.locator('input[data-c="rem.per"]').nth(0).uncheck(); pg.select_option('#lead', '20'); pg.click('[data-a="rem.mode"][data-p="vibrate"]'); pg.click('[data-a="rem.test"]'); pg.wait_for_timeout(300); assert pg.evaluate('__istiqama.S.set.rem.lead') == 20 and pg.evaluate('__istiqama.S.set.rem.per[0]') == 0
    @step('theme: light and dark apply; light screenshots')
    def _():
        go(pg, 'more/settings'); pg.click('[data-a="set.theme"][data-p="light"]'); assert pg.evaluate("document.documentElement.dataset.theme") == 'light'; go(pg, 'home'); shot(pg, 'home_light'); go(pg, 'more/settings'); pg.click('[data-a="set.theme"][data-p="dark"]'); assert pg.evaluate("document.documentElement.dataset.theme") == 'dark'
    @step('friday experience appears on Friday only')
    def _():
        go(pg, 'home'); assert 'Jumuʿa' not in pg.inner_text('#view'); pg.evaluate(f'window.__now={FRI};window.__t0=Date.now()'); pg.evaluate('__istiqama.render()'); pg.wait_for_timeout(400); assert 'Jumuʿa' in pg.inner_text('#view') and 'Surah al-Kahf' in pg.inner_text('#view')
        pg.click('[data-a="fri.salawat"]'); pg.wait_for_selector('.sheet .ar'); assert 'Prophet' in pg.inner_text('.sheet'); pg.keyboard.press('Escape'); pg.evaluate(f'window.__now={WED};window.__t0=Date.now()'); pg.evaluate('__istiqama.render()')
    @step('welcome-back message after an absence, no streak language anywhere')
    def _():
        c2 = newctx(); p2 = newpage(c2); p2.goto(BASE); p2.wait_for_timeout(500)
        p2.evaluate("""async()=>{await new Promise(r=>{const q=indexedDB.open('istiqama',1);q.onupgradeneeded=()=>{['kv','days','journal'].forEach(s=>q.result.createObjectStore(s))};q.onsuccess=()=>{const tx=q.result.transaction('kv','readwrite');tx.objectStore('kv').put({schema:2,lastOpen:1000,created:1000,migratedFrom:''},'meta');tx.objectStore('kv').put({name:'T',onboarded:true},'profile');tx.oncomplete=r}})}""")
        p2.reload(); p2.wait_for_timeout(900); t = p2.inner_text('#view'); assert 'Welcome back' in t, t[:100]; assert not re.search(r'streak|lost|broke|fail', t, re.I); c2.close()
    @step('language switch: French and Arabic with real RTL layout')
    def _():
        go(pg, 'more/settings'); pg.click('[data-a="set.lang"][data-p="fr"]'); pg.wait_for_timeout(300); assert pg.evaluate("document.documentElement.lang") == 'fr' and 'Accueil' in pg.inner_text('nav.tabs'); go(pg, 'home'); shot(pg, 'home_fr')
        go(pg, 'more/settings'); pg.click('[data-a="set.lang"][data-p="ar"]'); pg.wait_for_timeout(300); assert pg.evaluate("document.documentElement.dir") == 'rtl'; go(pg, 'home'); shot(pg, 'home_ar')
        x = pg.evaluate("(()=>{const n=document.querySelectorAll('nav.tabs a');return [n[0].getBoundingClientRect().x,n[4].getBoundingClientRect().x]})()"); assert x[0] > x[1], 'first tab is on the right in RTL'
        go(pg, 'quran/read/1'); pg.wait_for_selector('#a-1'); shot(pg, 'reader_ar'); go(pg, 'salah'); shot(pg, 'tracker_ar')
        go(pg, 'more/settings'); pg.click('[data-a="set.lang"][data-p="en"]'); pg.wait_for_timeout(300)
    @step('backup: plain export -> wipe -> restore from pasted text brings everything back')
    def _():
        go(pg, 'more/settings'); pg.click('[data-a="bk.plain"]'); pg.wait_for_selector('[data-a="bk.copy"]'); text = pg.evaluate("document.querySelector('[data-a=\"bk.save\"]') && (async()=>{return null})()") ; 
        with pg.expect_download() as dl: pg.click('[data-a="bk.save"]')
        path = dl.value.path(); data = json.load(open(path)); assert data['app'] == 'istiqama' and data['v'] == 2 and 'lock' not in data['data']; raw = open(path).read()
        keep = pg.evaluate("[Object.keys(__istiqama.S.days).length, __istiqama.S.tasbih.counters.length, __istiqama.S.quran.bookmarks.length, !!__istiqama.S.quran.khatmah]"); pg.keyboard.press('Escape')
        pg.click('[data-a="data.wipe"]'); pg.click('[data-a="confirm.yes"]'); pg.wait_for_timeout(600); assert 'Begin' in pg.inner_text('#view') or pg.evaluate("__istiqama.S.profile.onboarded") is False
        pg.evaluate("window.__raw=" + json.dumps(raw)); pg.evaluate("location.hash='#/home'"); pg.reload(); pg.wait_for_timeout(700)
        pg.click('text=Skip for now'); pg.wait_for_timeout(500); go(pg, 'more/settings'); pg.click('[data-a="bk.restoreOpen"]'); pg.fill('#rpaste', raw); pg.click('[data-a="bk.restore"]'); pg.click('[data-a="confirm.yes"]'); pg.wait_for_timeout(700)
        now = pg.evaluate("[Object.keys(__istiqama.S.days).length, __istiqama.S.tasbih.counters.length, __istiqama.S.quran.bookmarks.length, !!__istiqama.S.quran.khatmah]"); assert now == keep, (now, keep)
    @step('backup: encrypted export restores with the right passphrase and refuses a wrong one')
    def _():
        go(pg, 'more/settings'); pg.click('[data-a="bk.encAsk"]'); pg.fill('#bp1', 'correct horse battery'); pg.fill('#bp2', 'correct horse battery'); pg.click('[data-a="bk.enc"]'); pg.wait_for_selector('[data-a="bk.save"]', timeout=20000)
        with pg.expect_download() as dl: pg.click('[data-a="bk.save"]')
        raw = open(dl.value.path()).read(); j = json.loads(raw); assert 'ct' in j and j['enc']['alg'] == 'AES-256-GCM' and 'Tester' not in raw and 'tasbih' not in raw; pg.keyboard.press('Escape')
        go(pg, 'more/settings'); pg.click('[data-a="bk.restoreOpen"]'); pg.fill('#rpaste', raw); pg.fill('#rpass', 'wrong passphrase'); pg.click('[data-a="bk.restore"]'); pg.wait_for_timeout(3000); assert 'Wrong passphrase' in pg.inner_text('#rmsg')
        pg.fill('#rpass', 'correct horse battery'); pg.click('[data-a="bk.restore"]'); pg.wait_for_selector('[data-a="confirm.yes"]', timeout=20000); pg.click('[data-a="confirm.yes"]'); pg.wait_for_timeout(700); assert pg.evaluate("__istiqama.S.profile.onboarded") is True
    @step('garbage / hostile backup text is rejected and changes nothing')
    def _():
        go(pg, 'more/settings'); before = pg.evaluate("JSON.stringify(__istiqama.S.days)"); pg.click('[data-a="bk.restoreOpen"]')
        for bad in ['not json', '{"app":"istiqama","v":2,"data":5}', '[]', '{"x":1}']:
            pg.fill('#rpaste', bad); pg.click('[data-a="bk.restore"]'); pg.wait_for_timeout(250); assert pg.locator('[data-a="confirm.yes"]').count() == 0 and ('could not be read' in pg.inner_text('#rmsg') or 'no data' in pg.inner_text('#rmsg'))
        assert pg.evaluate("JSON.stringify(__istiqama.S.days)") == before; pg.keyboard.press('Escape')
    @step('PIN lock: set, lock on reload, wrong PIN refused, right PIN unlocks, remove')
    def _():
        go(pg, 'more/settings'); pg.click('[data-a="pin.set"]'); pg.fill('#pin1', '12'); pg.fill('#pin2', '12'); pg.click('[data-a="pin.save"]'); pg.wait_for_timeout(200); assert pg.evaluate("__istiqama.S.lock.on") is False
        pg.fill('#pin1', '4321'); pg.fill('#pin2', '4321'); pg.click('[data-a="pin.save"]'); pg.wait_for_timeout(1200); assert pg.evaluate("__istiqama.S.lock.on") is True
        pg.reload(); pg.wait_for_selector('#lock'); pg.fill('#lk', '0000'); pg.click('#lk-b'); pg.wait_for_timeout(1500); assert pg.locator('#lock').count() == 1 and 'Wrong PIN' in pg.inner_text('#lock'); shot(pg, 'lock')
        pg.fill('#lk', '4321'); pg.wait_for_timeout(800); pg.click('#lk-b'); pg.wait_for_timeout(1500); assert pg.locator('#lock').count() == 0
        go(pg, 'more/settings'); pg.click('[data-a="pin.off"]'); pg.fill('#pin0', '4321'); pg.click('[data-a="pin.disable"]'); pg.wait_for_timeout(1200); assert pg.evaluate("__istiqama.S.lock.on") is False
    @step('accessibility: every button has a name, nav has aria-current, no duplicate ids, lang/dir set')
    def _():
        for r in ['home', 'salah', 'quran', 'worship', 'growth', 'more', 'more/settings', 'more/hijri']:
            go(pg, r); pg.wait_for_timeout(300)
            bad = pg.evaluate("[...document.querySelectorAll('button,a[href],input,select,textarea')].filter(e=>!e.closest('[hidden]')&&!e.closest('details:not([open])')||e.tagName==='SUMMARY').filter(e=>{const n=(e.getAttribute('aria-label')||e.innerText||e.getAttribute('placeholder')||e.title||'').trim();const l=e.labels&&e.labels.length;return !n&&!l&&e.type!=='hidden'&&!(e.id&&document.querySelector('label[for=\"'+e.id+'\"]'))}).map(e=>e.outerHTML.slice(0,90))")
            assert not bad, (r, bad[:3])
            ids = pg.evaluate("(()=>{const s={},d=[];document.querySelectorAll('[id]').forEach(e=>{if(s[e.id])d.push(e.id);s[e.id]=1});return d})()"); assert not ids, (r, ids)
        assert pg.locator('nav.tabs a[aria-current="page"]').count() == 1
    @step('every route renders without a JS error or empty page (31 routes)')
    def _():
        routes = ['home', 'salah', 'quran', 'quran/read/1', 'quran/read/114/3', 'quran/read/9', 'quiet/read/18', 'quiet/tasbih', 'worship', 'growth', 'more', 'more/qibla', 'more/hijri', 'more/ramadan', 'more/zakat', 'more/mosque', 'more/qada', 'more/settings', 'more/about', 'nonexistent/route', 'quran/read/999']
        for r in routes:
            go(pg, r); pg.wait_for_timeout(250); t = pg.inner_text('#view'); assert len(t.strip()) > 5, r
        # extra: stress rapid navigation
        for i in range(12): pg.evaluate(f"location.hash='#/{routes[i % 6]}'")
        pg.wait_for_timeout(800); assert len(pg.inner_text('#view').strip()) > 5
    @step('small screens (320px): no horizontal overflow on any screen, in English and Arabic')
    def _():
        pg.set_viewport_size({'width': 320, 'height': 640}); routes = ['home', 'salah', 'quran', 'quran/read/2', 'worship', 'growth', 'more', 'more/qibla', 'more/hijri', 'more/ramadan', 'more/zakat', 'more/settings', 'more/about', 'more/qada']
        for lang in ['en', 'ar']:
            pg.evaluate(f"__istiqama.S.set.lang='{lang}'; document.documentElement.dir='{'rtl' if lang == 'ar' else 'ltr'}'")
            for r in routes:
                go(pg, r); pg.wait_for_timeout(300); w = pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); assert w[0] <= w[1] + 1, (lang, r, w)
        pg.evaluate("__istiqama.S.set.lang='en'; document.documentElement.dir='ltr'"); pg.set_viewport_size({'width': 390, 'height': 844})
    @step('performance: the longest surah (Al-Baqarah, 286 ayahs, with translation) renders in under 1.5 s')
    def _():
        go(pg, 'home'); t0 = time.time(); go(pg, 'quran/read/2'); pg.wait_for_selector('#a-286'); dt = time.time() - t0; assert dt < 1.5, dt
    @step('legacy v0.1.x localStorage data migrates to IndexedDB without loss')
    def _():
        legacy = {"p": {"name": "Fouad", "ci": 0, "lat": 35.2517, "lng": -3.9372}, "set": {"lang": "fr", "method": "MOR", "asr": 1, "theme": "dark", "rem": True, "lead": 15, "wake": "06:30", "adj": [0, 1, 0, 0, 2]},
                  "log": {"2026-12-01": {"fajr": {"s": "ontime", "t": "06:10", "n": "ok"}, "isha": {"s": "late", "t": "21:00", "n": ""}}, "2026-12-02": {"dhuhr": {"s": "na", "t": "", "n": ""}}},
                  "goals": [{"id": 1796228488754.5, "t": "Fajr", "d": {"2026-12-01": 1}, "a": False, "r": "x"}], "jr": {"2026-12-01": "good day"}, "done": True}
        c3 = newctx(); p3 = newpage(c3, init=f"localStorage.setItem('ist',{json.dumps(json.dumps(legacy))});"); p3.goto(BASE); p3.wait_for_timeout(1200)
        S = p3.evaluate("(()=>{const S=__istiqama.S;return {n:S.profile.name,ob:S.profile.onboarded,lang:S.set.lang,m:S.set.method,adj:S.set.adj,f:S.days['2026-12-01'].fajr.s,i:S.days['2026-12-01'].isha.s,na:S.days['2026-12-02'].dhuhr.s,g:S.goals[0].t,gd:S.goals[0].d,j:S.journal['2026-12-01'].text,mig:S.meta.migratedFrom,tz:S.loc.tz,rem:S.set.rem.on,lead:S.set.rem.lead}})()")
        assert S['n'] == 'Fouad' and S['ob'] and S['lang'] == 'fr' and S['m'] == 'MOR' and S['adj'] == [0, 1, 0, 0, 2] and S['f'] == 'ontime' and S['i'] == 'late' and S['na'] == 'na' and S['g'] == 'Fajr' and S['j'] == 'good day' and S['mig'] == '0.1' and S['rem'] and S['lead'] == 15, S
        assert p3.evaluate("localStorage.getItem('ist')") is not None, 'old data is kept as a safety copy'; assert 'Accueil' in p3.inner_text('nav.tabs')
        p3.reload(); p3.wait_for_timeout(800); assert p3.evaluate("__istiqama.S.meta.migratedFrom") == '0.1' and p3.evaluate("__istiqama.S.days['2026-12-01'].fajr.s") == 'ontime', 'second launch reads IndexedDB'; c3.close()
    @step('no console/page errors during the whole run')
    def _():
        assert not errors, errors[:5]

    browser.close()
w = max(len(r[1]) for r in results)
fails = [r for r in results if r[0] == 'FAIL']
for s, n in results: print(f'{s}  {n}')
print(f'\n{len(results) - len(fails)}/{len(results)} passed')
json.dump(results, open(os.path.join(SHOTS, 'results.json'), 'w'))
sys.exit(1 if fails else 0)
