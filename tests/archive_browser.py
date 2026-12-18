"""Local mobile regression. Set ARCHIVE_BROWSER=webkit to exercise Playwright WebKit."""
import functools
import http.server
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / 'docs/data/quotes.json').read_text())['records']
# Approximate the iPhone 13 mini's CSS viewport in a desktop engine, not native Safari.
MINI = {'width':375,'height':812}
MOBILE = dict(viewport=MINI, device_scale_factor=3, has_touch=True, is_mobile=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def disconnect(server,context):
    # Stop the origin. WebKit's protocol-level offline emulation can block
    # SW requests too, so only Chromium also emulates navigator.onLine=false.
    server.shutdown()
    server.server_close()
    if context.browser.browser_type.name == 'chromium':
        context.set_offline(True)


def exercise(browser,url,server):
    context = browser.new_context(**MOBILE)
    page = context.new_page()
    page.set_default_timeout(5000)
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}})""")
    errors, outbound = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    context.on('request', lambda req: outbound.append(req.url) if urlsplit(req.url).hostname != '127.0.0.1' else None)
    mock_feed = browser.browser_type.name == 'chromium'
    if mock_feed:
        context.route('https://**', lambda route: route.abort())
    loc = page.locator
    def click(selector):
        loc(selector).first.click()
    def enter(selector,question):
        loc(selector).fill(question)
        loc(selector).press('Enter')
    def ime_enter(selector,question):
        # Synthetic IME events cover composing Enter and the legacy 229 fallback.
        field = loc(selector)
        field.focus()
        field.evaluate("""(el, text) => {
            el.dispatchEvent(new CompositionEvent('compositionstart', {bubbles:true}));
            el.value = text;
            el.dispatchEvent(new InputEvent('input', {bubbles:true,data:text,isComposing:true}));
            for (const [isComposing,keyCode] of [[true,13],[false,229]]) {
                const key = new KeyboardEvent('keydown',{key:'Enter',isComposing,keyCode,bubbles:true,cancelable:true});
                if (!el.dispatchEvent(key) || el.value !== text) throw Error('IME Enter triggered submission');
            }
            el.dispatchEvent(new CompositionEvent('compositionend', {bubbles:true,data:text}));
        }""",question)
        expect(field).to_have_value(question)
        field.press('Enter')
        expect(field).to_have_value('')
    def layout():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.viewport_size
    page.goto(url)
    click('#prompts button')
    expect(loc('#thread .msg')).to_have_count(3)
    click('a[href="./archives.html"]')
    expect(loc('#count')).to_have_text(str(len(CATALOG)))
    assert not outbound
    for width in (320, 375, 390, 412, 430, 768, 900, 1280):
        page.set_viewport_size(MINI if width == MINI['width'] else {'width':width,'height':844})
        for lang in ('en','zh','both'):
            click('[data-lang="'+lang+'"]')
            layout()
        for selector in ('.archive .manage','#browse-tab','#ask-tab','#saved-tab','#load-feed','.archive .choices button','#search',
                         '.source-link','#filters','#random','.copy','.bookmark'):
            box = loc(selector).first.bounding_box()
            assert box['height'] >= 44, (selector,box)
        click('#filters')
        layout()
        click('#filters')
    page.set_viewport_size({'width':320,'height':740})
    while loc('#more').is_visible():
        click('#more')
    expect(loc('#results article')).to_have_count(len(CATALOG))
    layout()
    links = loc('#results article').evaluate_all("items=>items.map(a=>[a.dataset.id,a.querySelector('a').href])")
    assert dict(links)=={r['id']:r['source'] for r in CATALOG}
    page.set_viewport_size(MINI)
    assert page.evaluate('[innerWidth,innerHeight,devicePixelRatio]') == [375,812,3]
    click('#random')
    expect(loc('#results article')).to_have_count(1)
    pick = loc('#results article').get_attribute('data-id')
    click('.bookmark')
    click('[data-lang="en"]')
    expect(loc('#results article')).to_have_attribute('data-id',pick)
    click('#saved-tab')
    expect(loc('#saved-tab')).to_have_attribute('aria-current','page')
    page.reload()
    expect(loc('#results article')).to_have_attribute('data-id',pick)
    click('.bookmark')
    expect(loc('#results article')).to_have_count(0)
    click('#browse-tab')
    click('[data-lang="both"]')
    click('#filters')
    for field,value in [('speaker','Mike Pence'),('year','2020'),('section','space'),('kind','speech'),('platform','Trump White House Archives (NARA)')]:
        loc('#'+field).select_option(value)
        layout()
    for width in (320,430,375):
        page.set_viewport_size({'width':width,'height':MINI['height']})
        layout()
    pence_ids={r['id'] for r in CATALOG if r['speaker']=='Mike Pence' and r['date'].startswith('2020')
               and r['section']=='space' and r['kind']=='speech' and r['platform']=='Trump White House Archives (NARA)'}
    expect(loc('#results article')).to_have_count(len(pence_ids))
    assert set(loc('#results article').evaluate_all("els=>els.map(el=>el.dataset.id)"))==pence_ids
    click('#reset')
    click('#filters')
    loc('#search').fill('真空')
    expect(loc('#results article')).to_have_count(1)
    expect(loc('#results')).to_contain_text('Mike Pence')
    expect(loc('#results .translation')).to_contain_text('中文译文')
    click('.copy')
    text = page.evaluate('window.copied')
    assert 'Mike Pence' in text and '中文译文' in text and 'https://' in text and 'Unofficial AI Satire' in text
    assert not outbound
    print('PASS eight viewport widths, three languages, five filters, all citation links, random, persistence, copy.')
    # WebKit can send sandboxed frame requests outside Playwright routing.
    # Exercise the X mocks only on Chromium. Never open the widget on WebKit.
    if mock_feed:
        widget = 'https://platform.x.com/widgets.js'
        # Even a direct visit or unsandboxed iframe must not grant the provider first-party privileges.
        probe = context.new_page()
        probe.goto(url+'x-feed.html')
        expect(probe.locator('script[src]')).to_have_count(0)
        expect(probe.locator('a')).to_have_attribute('href',re.compile('^https://x.com/WhiteHouse'))
        probe.goto(url+'archives.html')
        probe.evaluate("""async () => {
          const f=document.createElement('iframe');
          f.src='./x-feed.html';
          await new Promise(resolve=>{ f.onload=resolve; document.body.append(f); });
        }""")
        expect(probe.frame_locator('iframe').locator('script[src]')).to_have_count(0)
        probe.close()
        assert not outbound
        click('#load-feed')
        expect(loc('#feed-status')).to_contain_text('X did not load')
        expect(loc('#feed-box iframe')).to_have_count(0)
        expect(loc('.dispatch-actions a')).to_have_attribute('href', 'https://x.com/WhiteHouse')
        assert outbound == [widget], outbound
        context.route(widget,lambda route:route.fulfill(status=429,body=''))
        click('#load-feed')
        expect(loc('#feed-status')).to_contain_text('X did not load')
        assert outbound == [widget,widget]
        context.route(widget,lambda route:route.fulfill(content_type='application/javascript',body="""
          document.querySelector('.twitter-timeline').after(document.createElement('iframe'));
          twttr._e.forEach(cb=>cb({events:{bind:(event,fn)=>fn()}}));"""))
        click('#load-feed')
        expect(page.frame_locator('#feed-box iframe').locator('iframe')).to_have_count(1)
        expect(loc('#feed-status')).to_contain_text('sign-in screen')
    click('#ask-tab')
    expect(loc('#feed-box iframe')).to_have_count(0)
    ime_enter('#query','谁谈过重新计票？')
    for query in ('这次量子纠缠实验是谁做的？','特朗普谈纸吸管'):
        enter('#query',query)
    thread = loc('#archive-thread')
    expect(thread.locator('article')).to_have_count(1)
    expect(thread.locator('.query-turn')).to_have_count(3)
    expect(thread).to_contain_text('No verified excerpt matches')
    expect(thread.locator('a')).to_have_attribute('href',re.compile('turkey-pardoning-ceremony-2/$'))
    click('[data-lang="zh"]')
    expect(thread.locator('blockquote')).to_have_count(0)
    expect(thread.locator('.translation')).to_have_count(1)
    expect(thread).to_contain_text('没有找到')
    click('[data-lang="en"]')
    expect(thread.locator('blockquote')).to_have_count(1)
    expect(thread.locator('.translation')).to_have_count(0)
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    disconnect(server,context)
    response = page.goto(url+'archives.html?launch=home#ask')
    assert response.from_service_worker
    expect(loc('[data-lang="en"]')).to_have_attribute('aria-pressed','true')
    enter('#query','What did the White House say about straws?')
    expect(thread.locator('.speaker')).to_have_text('The White House')
    click('#suggestions .another')
    expect(thread.locator('article')).to_have_count(2)
    assert len(set(thread.locator('blockquote').all_text_contents())) == 2
    enter('#query','还有其他类似的话吗？')
    expect(thread).to_contain_text('No more verified matches')
    click('#browse-tab')
    if mock_feed:
        click('#load-feed')
        expect(loc('#feed-status')).to_contain_text('needs a connection')
        print('PASS X consent, failure, 429, render, unload and offline handling.')
    expect(loc('#count')).to_have_text(str(len(CATALOG)))
    print('PASS attribution, misses and offline follow-ups.')
    page.goto(url)
    click('[data-lang="both"]')
    for mode in ('qa','press','crisis'):
        click('[data-mode="'+mode+'"]')
        click('#prompts button')
        expect(loc('#thread .msg')).to_have_count(3)
        ime_enter('#question','谁提到真空？')
        expect(loc('#thread .msg')).to_have_count(5)
        loc('.related-toggle').last.click()
        expect(loc('.related-quote')).to_contain_text('Mike Pence')
        layout()
        click('#copyBtn')
        text = page.evaluate('window.copied')
        assert 'Comedy answers are fictional' in text and 'Mike Pence' in text and text.count('https://') == 1
        click('[data-lang="zh"]')
        expect(loc('.related-quote')).to_contain_text('迈克·彭斯')
        click('#copyBtn')
        assert 'Mike Pence' not in page.evaluate('window.copied')
        click('[data-lang="both"]')
    enter('#question','量子纠缠是谁发现的？')
    loc('.related-toggle').last.click()
    expect(loc('.related-hint')).to_contain_text('没有相关')
    expect(loc('.related-quote')).to_have_count(1)
    click('.archive-mode')
    expect(loc('#ask')).to_be_visible()
    assert not errors, errors
    context.close()
    print('PASS 375x812 DPR 3, synthetic IME, offline launch, three comedy modes, citations, bilingual copy, archive entry.')


def upgrade(browser,url,server,served,release):
    # Boot a released site at the same Pages subpath, then switch the local server to this branch.
    base,old_cache = {
        '1.2': ('896d7e6060b528a3b736d3381decec96301f4efb','v1.2-archives-1'),
        '1.3': ('c0504490435fafa663a29d0344c01a330189d65f','v1.3.0'),
        '1.4': ('c2409f98c00d6e19972c18c42c8bda3adfe333ea','v1.4.0')
    }[release]
    old = served.parent/release
    files = subprocess.check_output(['git','ls-tree','-r','--name-only',base,'docs'],cwd=ROOT,text=True)
    # Extraction today would make the old files newer and cause spurious HTTP 304s.
    stamp = int(subprocess.check_output(['git','show','-s','--format=%ct',base],cwd=ROOT))
    for filename in files.splitlines():
        dest = old/Path(filename).relative_to('docs')
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(subprocess.check_output(['git','show',base+':'+filename],cwd=ROOT))
        os.utime(dest,(stamp,stamp))
    served.unlink()
    served.symlink_to(old,target_is_directory=True)
    context = browser.new_context(**MOBILE)
    page = context.new_page()
    page.goto(url+'archives.html')
    page.locator('[data-lang="zh"]').click()
    if release == '1.2':
        expect(page.locator('#results article')).to_have_count(12)
        # This version only persisted language. Seed a compatible bookmark.
        page.evaluate("""localStorage.setItem('trumpgpt.archives.saved',JSON.stringify(['2018-carrots-recount']))""")
    else:
        expect(page.locator('#count')).to_have_text("60")
        page.locator('#search').fill('Carrots refused to concede')
        expect(page.locator('#results article')).to_have_attribute('data-id','2018-carrots-recount')
        page.locator('.bookmark').click()
        assert '2018-carrots-recount' in page.evaluate("localStorage.getItem('trumpgpt.archives.saved')")
    if release == '1.4':
        # Use the actual old code and its private envelope, including every attachment byte.
        snapshot = page.evaluate("""async () => {
            const {openLibrary,save} = await import('./manager-db.mjs');
            const {backup,checkedImage} = await import('./manager-files.mjs');
            const {localRow} = await import('./manager-data.mjs');
            const db = await openLibrary();
            const image = await checkedImage(await (await fetch('./assets/icon-180.png')).blob());
            const row = localRow({source:'https://example.org/legacy',note:'old note',state:'needs',image});
            const saved=await save(db,[{row}]);
            db.close();
            return [saved[0].revision,await backup(saved)];
        }""")
    previous_storage = page.evaluate('Object.entries(localStorage).sort()')
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.evaluate('caches.open("unrelated-local-cache")')
    assert any(old_cache in name for name in page.evaluate('caches.keys()'))
    served.unlink()
    served.symlink_to(ROOT/'docs',target_is_directory=True)
    # update() resolves before the new worker has precached all resources.
    page.evaluate("""async () => {
        const sw = navigator.serviceWorker;
        const reg = await sw.ready;
        const changed = new Promise((resolve,reject) => {
          const timer = setTimeout(() => reject(Error('controller did not change')),15000);
          sw.addEventListener('controllerchange', () => {
            clearTimeout(timer);
            resolve();
          }, {once:true});
        });
        await reg.update();
        await changed;
    }""")
    page.wait_for_function("navigator.serviceWorker.controller.state === 'activated'")
    keys = page.evaluate('caches.keys()')
    assert any(k.endswith(':v1.7-presidential-4') for k in keys), keys
    assert not any(old_cache in k for k in keys), keys
    assert 'unrelated-local-cache' in keys
    disconnect(server,context)
    page.reload()
    expect(page.locator('#count')).to_have_text(str(len(CATALOG)))
    expect(page.locator('[data-lang="zh"]')).to_have_attribute('aria-pressed','true')
    assert page.evaluate('Object.entries(localStorage).sort()') == previous_storage
    page.locator('#saved-tab').click()
    expect(page.locator('#saved-tab')).to_have_attribute('aria-current','page')
    expect(page.locator('#results article')).to_have_count(1)
    expect(page.locator('#results article')).to_have_attribute('data-id','2018-carrots-recount')
    page.locator('#browse-tab').click()
    expect(page.locator('#browse-tab')).to_have_attribute('aria-current','page')
    page.locator('#search').fill('红酒')
    expect(page.locator('#results article')).to_have_attribute('data-id','2019-french-wine')
    for query,author in [('特朗普在白宫谈过火鸡吗？','唐纳德·特朗普'),
                         ('白宫官网有没有特朗普关于火星的讲话？','唐纳德·特朗普'),
                         ('白宫文件提到过纸吸管吗？','白宫')]:
        page.locator('#search').fill(query)
        expect(page.locator('#results .speaker').first).to_have_text(author)
    page.locator('.manage').click()
    expect(page.locator('#new')).to_be_enabled()
    expect(page.locator('#published')).to_contain_text(str(len(CATALOG)))
    expect(page.locator('.masthead [data-lang="zh"]')).to_have_attribute('aria-pressed','true')
    assert page.evaluate('Object.entries(localStorage).sort()') == previous_storage
    if release == '1.4':
        expect(page.locator('.record')).to_have_count(1)
        after=page.evaluate("""async previous => {
          const {openLibrary,list} = await import('./manager-db.mjs');
          const {backup,parseFile} = await import('./manager-files.mjs');
          const db = await openLibrary();
          const rows=await list(db);
          db.close();
          return [rows[0].revision,await backup(rows),await backup((await parseFile(previous)).rows)];
        }""",snapshot[1])
        assert after==[snapshot[0],snapshot[1],snapshot[1]], 'Candidate revision or backup bytes changed'
        page.locator('[data-view=collect]').click()
        expect(page.locator('#collect')).to_be_visible()
    context.close()
    print('PASS installed',release,'→ 1.7, offline manager & search, Chinese preference, bookmark and cache isolation.',
          'V1.4 candidate, progress, revision, note, screenshot and backup match.' if release=='1.4' else '')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
        served = Path(directory)/'trumpgpt'
        served.symlink_to(ROOT/'docs',target_is_directory=True)
        handler = functools.partial(Handler,directory=directory)
        if os.environ.get('ARCHIVE_BROWSER') == 'webkit':
            browser = playwright.webkit.launch(executable_path=playwright.webkit.executable_path)
        else:
            browser = playwright.chromium.launch(executable_path=shutil.which('chromium'))
        print('Engine',browser.browser_type.name,browser.version)
        for check,args in [(exercise,()),(upgrade,(served,'1.2')),(upgrade,(served,'1.3')),(upgrade,(served,'1.4'))]:
            with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try:
                    check(browser,f'http://127.0.0.1:{server.server_port}/trumpgpt/',server,*args)
                finally:
                    server.shutdown()
        browser.close()
