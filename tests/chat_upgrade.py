"""Exercise released versions and the earlier preview at a local Pages path."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
from archive_browser import ROOT, disconnect, CATALOG
from collection_browser import directory, PACK, VIDEO
from manager_browser import run, init, expect, opened, confirm, NOTE, PNG
from conversation_browser import ready, send, opted, read

BASE = '65cbe5f9ce1b13ce94761aba22a4088f9053d8c1'
RELEASE = '7df238c814b76ed8023086a05d6fe4f82f3dba5a'
PREVIEW = '9b0b1b2c7d2a9a7d445c84f93a15448b37e840d9'
VERSION = 'v1.7-presidential-5'
CURRENT_COUNT = 52


def stage(dest, stamp, ref=None):
    if ref:
        names = subprocess.check_output(['git','ls-tree','-r','--name-only',ref,'docs'],cwd=ROOT,text=True)
        for name in names.splitlines():
            path = dest / Path(name).relative_to('docs')
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(subprocess.check_output(['git','show',ref+':'+name],cwd=ROOT))
    else:
        shutil.copytree(ROOT/'docs',dest)
    # The test server serves Last-Modified to URL caches. Reflect the order of deployments.
    for f in dest.rglob('*'):
        if f.is_file():
            os.utime(f,(stamp,stamp))


def activate(page, link, deploy, expected):
    assert link.is_symlink()
    link.unlink()
    link.symlink_to(deploy,target_is_directory=True)
    page.evaluate("""async () => {
      const sw=navigator.serviceWorker, reg=await sw.ready;
      const changed=new Promise((ok,fail)=>{
        const timer=setTimeout(()=>fail(Error('worker timeout')),15000);
        sw.addEventListener('controllerchange',()=>{clearTimeout(timer);ok();},{once:true});
      });
      await reg.update();
      await changed;
      const worker=sw.controller;
      if(worker.state!=='activated') await new Promise(ok=>worker.addEventListener('statechange',ok,{once:true}));
      if(worker.state!=='activated') throw Error(worker.state);
    }""")
    keys=page.evaluate('caches.keys()')
    assert len(keys)==2 and 'other-test-cache' in keys,keys
    key=next(k for k in keys if k.endswith(':'+expected))
    count=page.evaluate('async name=>(await (await caches.open(name)).keys()).length',key)
    assert count=={'v1.5.0':35,'v1.6.0':44,VERSION:CURRENT_COUNT}[expected],count


def snapshot(page):
    return page.evaluate("""async () => {
        const {openLibrary,list}=await import('./manager-db.mjs');
        const {backup}=await import('./manager-files.mjs');
        const db=await openLibrary();
        const rows=await list(db);
        db.close();
        return [Object.entries(localStorage).sort(),rows[0].revision,await backup(rows),rows[0].image.size];
    }""")


def seeded(browser,url,server,ref,version):
    parent=Path(server.RequestHandlerClass.keywords['directory'])
    link=parent/'trumpgpt'
    root=parent/version
    assert link.is_symlink()
    stamp=int(time.time())-10
    for i in range(4):
        stage(root/str(i),stamp+2*i,ref if i%2==0 else None)
    link.unlink()
    link.symlink_to(root/'0',target_is_directory=True)
    ctx,p,errors=init(browser,url,'archives.html')
    loc=p.locator
    expect(loc('#count')).to_have_text('82')
    loc('[data-lang=zh]').click()
    loc('#search').fill('GovInfo 假新闻')
    expect(loc('#results article')).to_have_count(1)
    loc('.bookmark').click()
    p.evaluate('navigator.serviceWorker.ready')
    p.wait_for_function('!!navigator.serviceWorker.controller')
    p.evaluate("caches.open('other-test-cache')")
    assert any(k.endswith(':'+version) for k in p.evaluate('caches.keys()'))
    p.goto(url+'manager.html#collect')
    opened(p,82)
    directory(p,PACK)
    loc('.mark').click()
    expect(loc('.mark')).to_have_attribute('aria-pressed','true')
    p.evaluate("""async note=>{
        const {openLibrary,save}=await import('./manager-db.mjs');
        const {checkedImage}=await import('./manager-files.mjs');
        const {localRow}=await import('./manager-data.mjs');
        const db=await openLibrary();
        const image=await checkedImage(await (await fetch('./assets/icon-180.png')).blob());
        const row=localRow({source:'https://example.org/test',note,image,state:'pending',
          kind:'video',author:'Example',sharedBy:'Sample',originalSource:'https://example.org/source',locator:'00:02'});
        await save(db,[{row}]);
        db.close();
    }""",NOTE)
    before=snapshot(p)
    assert before[3]==len(PNG) and VIDEO in str(before[0]) and NOTE in str(before[2])
    assert '2026-artificial-news' in str(before[0]) and 'zh' in str(before[0])
    return root,link,ctx,p,errors,before

def cycle(browser,url,server):
    root,link,ctx,p,errors,before=seeded(browser,url,server,BASE,'v1.5.0')
    loc=p.locator
    for step,version in enumerate([VERSION,'v1.5.0',VERSION],1):
        activate(p,link,root/str(step),version)
        if step==3:
            disconnect(server,ctx)
        # Re-selecting an identical fragment in Chromium does not navigate.
        response=p.reload() if step==1 else p.goto(url+'manager.html#collect')
        assert response.from_service_worker
        opened(p,82 if step==2 else len(CATALOG))
        expect(loc('.mark')).to_have_attribute('aria-pressed','true')
        assert snapshot(p)==before, (step,'candidate, photo, backup or local preferences changed')
        assert p.goto(url).from_service_worker
        expect(loc('[data-lang=zh]')).to_have_attribute('aria-pressed','true')
        if step==1:
            loc('[data-strategy=mix]').click()
            loc('#question').fill('特朗普谈火星')
            loc('.send').click()
            expect(loc('.related-quote')).to_have_attribute('data-id','2025-mars')
            joke=loc('.turn .answer').text_content()
            loc('#history').click()
            confirm(p)
            loc('#save-local').click()
            expect(loc('#history')).to_have_attribute('data-state','on')
            expect(loc('#library')).to_be_hidden()
        elif step==2:
            expect(loc('#strategies')).to_have_count(0)
            loc('#prompts button').first.click()
            expect(loc('#thread .msg')).to_have_count(3)
        else:
            expect(loc('#history')).to_have_attribute('data-state','on')
            expect(loc('.turn .answer')).to_have_text(joke)
            expect(loc('.related-quote')).to_have_attribute('data-id','2025-mars')
            loc('#history').click()
            confirm(p)
            loc('#clear').click()
            expect(loc('#library')).to_be_hidden()
            expect(loc('.turn')).to_have_count(0)
            p.goto(url+'manager.html')
            opened(p)
            assert snapshot(p)==before
        print('PASS step',step,version,'candidate, image, note, roles, backup, language, saved excerpt, source check and cache isolation.')
    assert not errors,errors
    ctx.close()
    print('PASS old comedy during rollback, new chat restored offline and chat-only clear.')


def released(browser,url,server):
    root,link,ctx,p,errors,before=seeded(browser,url,server,RELEASE,'v1.6.0')
    loc=p.locator
    p.goto(url)
    ready(p)
    loc('[data-strategy=mix]').tap()
    send(p,'特朗普谈火星')
    send(p,'为什么？')
    opted(p,True)
    original=read(p)
    assert original.count('2025-mars')==2
    extra=next(row for row in CATALOG if row['id']=='2026-fifth-favorite')
    for step,version in enumerate([VERSION,'v1.6.0',VERSION],1):
        deploy=root/str(step)
        activate(p,link,deploy,version)
        if step==3:
            disconnect(server,ctx)
        else:
            # Leave the update check available but remove every page from the
            # temporary origin. Even an online fallback would now return 404.
            empty=root/("isolated-"+str(step))
            empty.mkdir()
            (empty/"sw.js").symlink_to(deploy/"sw.js")
            link.unlink()
            link.symlink_to(empty,target_is_directory=True)
        assert p.reload().from_service_worker
        ready(p)
        expect(loc('[data-lang=zh]')).to_have_attribute('aria-pressed','true')
        expect(loc('article[data-id="2025-mars"]')).to_have_count(2)
        assert read(p)==(original if step==1 else extended)
        # The older client cannot validate a later ID. Never silently substitute
        # another excerpt or overwrite it when the user sends another question.
        card=loc('article[data-id="2026-fifth-favorite"]')
        if step==2:
            expect(loc('#history')).to_have_attribute('data-state','error')
            expect(loc('.turn').last.locator('article')).to_have_count(0)
            send(p,'彭斯谈月球')
            assert read(p)==extended
        else:
            expect(loc('#history')).to_have_attribute('data-state','on')
            if step==1:
                loc('[data-strategy=quote]').tap()
                send(p,extra['english'])
                expect(card).to_have_count(1)
                extended=read(p)
                assert extra['id'] in extended
            expect(card.locator('.source-link')).to_have_attribute('href',extra['source'])
            expect(card).to_contain_text(extra['translation'])
        assert p.goto(url+'manager.html#collect').from_service_worker
        opened(p,82 if step==2 else len(CATALOG))
        expect(loc('.mark')).to_have_attribute('aria-pressed','true')
        assert snapshot(p)==before
        # A repeated navigation can reuse a document in WebKit without a
        # second fetch event. Check the exact deployment even on that path.
        home=p.goto(url)
        assert home.status==200
        ready(p)
        stamp=p.evaluate("""async () => {
          const cached=await caches.match(location.href);
          if (navigator.serviceWorker.controller?.state!=="activated" || !cached?.ok) return null;
          return cached.headers.get("last-modified");
        }""")
        assert stamp and stamp==home.headers.get("last-modified"),(step,stamp,home.headers)
        expect(loc('.edition-link')).to_have_count(0 if step==2 else 1)
        print('PASS',version,'existing V1.6 chat and full desk snapshot intact, new ID protected.')
    assert read(p)==extended
    assert not errors,errors
    ctx.close()


def preview(browser,url,server):
    root=Path(server.RequestHandlerClass.keywords['directory'])
    link=root/'trumpgpt'
    assert link.is_symlink()
    stamp=int(time.time())-6
    stage(root/'pre-recovery',stamp,PREVIEW)
    stage(root/'current',stamp+2)
    link.unlink()
    link.symlink_to(root/'pre-recovery',target_is_directory=True)
    ctx,p,errors=init(browser,url,'')
    ready(p)
    p.locator('[data-strategy=mix]').click()
    send(p,'Trump on Mars')
    send(p,'为什么？')
    send(p,'预算')
    opted(p,True)
    before=read(p)
    assert 'qa/space/mars/reply' in before
    p.evaluate('navigator.serviceWorker.ready')
    p.evaluate("caches.open('other-test-cache')")
    assert any(k.endswith(':v1.6-conversation-1') for k in p.evaluate('caches.keys()'))
    activate(p,link,root/'current',VERSION)
    disconnect(server,ctx)
    assert p.reload().from_service_worker
    ready(p)
    expect(p.locator('article[data-id="2025-mars"]')).to_have_count(2)
    assert read(p)==before
    send(p,'可以展开说说吗？')
    turn=json.loads(read(p))['book']['rooms']['qa'][0]['turns'][-1]
    assert (turn['topic'],turn['intent'],turn['root'])==('budget','why',3)
    assert not errors,errors
    ctx.close()
    print('PASS pre-recovery service worker replaced, saved references and callback retained, new rules available offline.')


if __name__=='__main__':
    run(cycle,preview,released)
