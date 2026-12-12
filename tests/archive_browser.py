"""Local Chromium regression. No outgoing X requests or live services required."""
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


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser,url):
    context = browser.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True)
    page = context.new_page()
    page.set_default_timeout(5000)
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}})""")
    errors, outbound = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    context.on('request', lambda req: outbound.append(req.url) if urlsplit(req.url).hostname != '127.0.0.1' else None)
    context.route('https://**', lambda route: route.abort())
    loc = page.locator
    def click(selector):
        loc(selector).first.click()
    def enter(selector,question):
        loc(selector).fill(question)
        loc(selector).press('Enter')
    def layout():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.viewport_size
    page.goto(url)
    click('#prompts button')
    expect(loc('#thread .msg')).to_have_count(3)
    click('a[href="./archives.html"]')
    expect(loc('#count')).to_have_text(str(len(CATALOG)))
    assert not outbound
    for width in (320, 375, 390, 412, 430, 768, 900, 1280):
        page.set_viewport_size({'width':width,'height':844})
        for lang in ('en','zh','both'):
            click('[data-lang="'+lang+'"]')
            layout()
        for selector in ('#browse-tab','#ask-tab','#saved-tab','#load-feed','.archive .choices button','#search',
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
    click('#random')
    expect(loc('#results article')).to_have_count(1)
    pick = loc('#results article').get_attribute('data-id')
    click('.bookmark')
    click('[data-lang="en"]')
    expect(loc('#results article')).to_have_attribute('data-id',pick)
    click('#saved-tab')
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
    expect(loc('#results article')).to_have_count(3)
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
    # Simulate a network failure and a rate limit, never requesting X.
    widget = 'https://platform.x.com/widgets.js'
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
    for query in ('谁谈过重新计票？','这次量子纠缠实验是谁做的？','特朗普谈纸吸管'):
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
    context.set_offline(True)
    page.goto(url+'archives.html?launch=home#ask')
    expect(loc('[data-lang="en"]')).to_have_attribute('aria-pressed','true')
    enter('#query','What did the White House say about straws?')
    expect(thread.locator('.speaker')).to_have_text('The White House')
    click('#suggestions .another')
    expect(thread.locator('article')).to_have_count(2)
    assert len(set(thread.locator('blockquote').all_text_contents())) == 2
    enter('#query','还有其他类似的话吗？')
    expect(thread).to_contain_text('No more verified matches')
    click('#browse-tab')
    click('#load-feed')
    expect(loc('#feed-status')).to_contain_text('needs a connection')
    expect(loc('#count')).to_have_text(str(len(CATALOG)))
    print('PASS X consent, failure, 429, render, unload, attribution, misses and offline follow-ups.')
    page.goto(url)
    click('[data-lang="both"]')
    for mode in ('qa','press','crisis'):
        click('[data-mode="'+mode+'"]')
        click('#prompts button')
        expect(loc('#thread .msg')).to_have_count(3)
        enter('#question','谁提到真空？')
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
    print('PASS offline home launch, three comedy modes, separated citations, bilingual copy, archive entry.')


def upgrade(browser,url,served):
    # Boot the actual 1.2 site at the same Pages subpath, then switch the local server to this branch.
    base = '896d7e6060b528a3b736d3381decec96301f4efb'
    old = served.parent/'v12'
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
    context = browser.new_context()
    page = context.new_page()
    page.goto(url+'archives.html')
    expect(page.locator('#results article')).to_have_count(12)
    page.locator('[data-lang="zh"]').click()
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.evaluate('caches.open("unrelated-local-cache")')
    assert any('v1.2-archives-1' in name for name in page.evaluate('caches.keys()'))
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
    assert any(k.endswith('v1.3-archives-1') for k in keys), keys
    assert not any('v1.2-' in k for k in keys), keys
    assert 'unrelated-local-cache' in keys
    context.set_offline(True)
    page.reload()
    expect(page.locator('#count')).to_have_text(str(len(CATALOG)))
    expect(page.locator('[data-lang="zh"]')).to_have_attribute('aria-pressed','true')
    page.locator('#search').fill('红酒')
    expect(page.locator('#results article')).to_have_attribute('data-id','2019-french-wine')
    context.close()
    print('PASS installed 1.2 → 1.3, offline reload, Chinese preference and unrelated cache isolation.')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
        served = Path(directory)/'trumpgpt'
        served.symlink_to(ROOT/'docs',target_is_directory=True)
        handler = functools.partial(Handler,directory=directory)
        with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            try:
                browser = playwright.chromium.launch(executable_path=shutil.which('chromium'))
                url = f'http://127.0.0.1:{server.server_port}/trumpgpt/'
                exercise(browser,url)
                upgrade(browser,url,served)
                browser.close()
            finally:
                server.shutdown()
