"""Offline/PWA test: stamps a copy of www (as CI does), serves it, installs the service worker, goes offline and checks the app still works."""
import os, sys, shutil, subprocess, tempfile, time, json
os.path.isdir('/opt/pw-browsers') and os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/opt/pw-browsers')
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); tmp = tempfile.mkdtemp(); www = os.path.join(tmp, 'www'); shutil.copytree(os.path.join(ROOT, 'www'), www)
subprocess.check_call(['node', os.path.join(ROOT, 'scripts/stamp-build.mjs'), www], env={**os.environ, 'GITHUB_SHA': 'feedbeef000'})
PORT = 8766; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=www, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
res = []; errs = []
def step(n):
    def d(fn):
        try: fn(); res.append(('PASS', n))
        except Exception as e: res.append(('FAIL', n + ' :: ' + str(e).split('\n')[0][:250]))
    return d
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme='dark', timezone_id='Africa/Casablanca'); pg = ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); URL = f'http://localhost:{PORT}/index.html'
        pg.goto(URL); pg.wait_for_timeout(800); pg.click('text=Skip for now'); pg.wait_for_timeout(500)
        @step('service worker installs and precaches the whole app (incl. Quran data and fonts)')
        def _():
            pg.wait_for_function("navigator.serviceWorker.controller || false", timeout=8000) if False else None
            pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); pg.wait_for_timeout(1500)
            names = pg.evaluate("caches.keys()"); assert names == ['istiqama-feedbee'], names
            n = pg.evaluate("caches.open('istiqama-feedbee').then(c=>c.keys()).then(k=>k.map(r=>new URL(r.url).pathname))")
            for need in ['/index.html', '/js/app.js', '/data/quran/quran.ar.json', '/data/quran/quran.en.json', '/data/quran/quran.fr.json', '/fonts/amiri-quran-arabic-400-normal.woff2', '/css/components.css']: assert need in n, need
        ctx.set_offline(True)
        @step('offline: reload serves the app from cache and shows home')
        def _():
            pg.reload(); pg.wait_for_timeout(1200); assert len(pg.locator('.prow').all()) == 5, pg.inner_text('body')[:150]
        @step('offline: Quran reader works with verified text (no network)')
        def _():
            pg.evaluate("location.hash='#/quran/read/112'"); pg.wait_for_selector('#a-1', timeout=8000); assert pg.locator('.ayah').count() == 4
            pg.evaluate("location.hash='#/quran/read/2/255'"); pg.wait_for_selector('#a-255', timeout=8000)
        @step('offline: prayer tracking and journal work and persist across an offline reload')
        def _():
            pg.evaluate("location.hash='#/home'"); pg.wait_for_timeout(500); pg.click('.btn.primary.block'); pg.wait_for_timeout(300)
            pg.evaluate("location.hash='#/growth'"); pg.wait_for_timeout(300); pg.click('[data-a="g.tab"][data-p="journal"]'); pg.fill('#j-text', 'written offline'); pg.wait_for_timeout(700)
            pg.reload(); pg.wait_for_timeout(1000); n = pg.evaluate("Object.keys(__istiqama.S.days).length"); assert n == 1, n
            pg.evaluate("location.hash='#/growth'"); pg.wait_for_timeout(300); pg.click('[data-a="g.tab"][data-p="journal"]'); assert pg.input_value('#j-text') == 'written offline'
        @step('offline: online-only features fail gracefully, with a message and without breaking the app')
        def _():
            pg.evaluate("location.hash='#/more/mosque'"); pg.wait_for_timeout(300); pg.evaluate("(()=>{navigator.geolocation.getCurrentPosition=(ok)=>ok({coords:{latitude:35.2,longitude:-3.9}})})()"); pg.click('[data-a="ms.find"]'); pg.wait_for_selector('.card.err', timeout=8000)
            assert 'Could not load mosques' in pg.inner_text('#view'); pg.evaluate("location.hash='#/home'"); pg.wait_for_timeout(300); assert pg.locator('.prow').count() == 5
        @step('offline: audio failure shows a message')
        def _():
            pg.evaluate("location.hash='#/quran/read/1'"); pg.wait_for_selector('#a-1'); pg.click('#a-1 [data-a="au.play"]'); pg.wait_for_selector('#toast.show', timeout=8000); assert 'Audio could not be played' in pg.inner_text('#toast')
        ctx.set_offline(False)
        @step('a new build replaces the old cache (no stale app after an update)')
        def _():
            subprocess.check_call(['sed', '-i', 's/istiqama-feedbee/istiqama-0000000/', os.path.join(www, 'sw.js')]); pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())"); pg.wait_for_timeout(2500)
            names = pg.evaluate("caches.keys()"); assert names == ['istiqama-0000000'], names
        @step('no JS errors')
        def _(): assert not errs, errs[:3]
        b.close()
finally:
    srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)
for s, n in res: print(f'{s}  {n}')
print(f'\n{sum(1 for r in res if r[0] == "PASS")}/{len(res)} passed'); sys.exit(1 if any(r[0] == 'FAIL' for r in res) else 0)
