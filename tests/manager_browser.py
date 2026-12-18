"""End-to-end tests using a local Pages subpath. No external accounts, user data or services."""
import json
from urllib.parse import urlsplit
from playwright.sync_api import expect
from archive_browser import CATALOG, disconnect
from manager_storage import MOBILE, ROOT, run, transactions

PNG = (ROOT/'docs/assets/icon-180.png').read_bytes()
LINK = 'https://x.com/example/status/310001'
CLIP = 'A cobalt notebook for the sample desk.'
ZH = '一本供示例编辑室使用的钴蓝色笔记本。'
NOTE = 'TEST ONLY / PRIVATE'
ADMIN = {'state':'ready','verification':{'status':'verified'},'receipt':'fake'}


def init(browser,url,path='manager.html',script=''):
    ctx = browser.new_context(**MOBILE,accept_downloads=True)
    page = ctx.new_page()
    page.set_default_timeout(5500)
    page.add_init_script("""Object.defineProperty(navigator,"clipboard",{value:{
       readText:async () => "Shared link https://x.com/example/status/310001。",
       writeText:async text => { window.copied = text; }
    }});""" + script)
    errors = []
    page.on('pageerror',lambda exc: errors.append(str(exc)))
    ctx.on('request',lambda req: errors.append('unexpected request '+req.url)
           if urlsplit(req.url).scheme in ('http','https') and urlsplit(req.url).hostname != '127.0.0.1' else None)
    page.goto(url+path)
    return ctx,page,errors


def opened(page, count=len(CATALOG)):
    expect(page.locator('#new')).to_be_enabled()
    expect(page.locator('#published')).to_contain_text(str(count))


def read_db(page):
    return page.evaluate("""async () => {
      const {openLibrary,list} = await import("./manager-db.mjs");
      const db = await openLibrary();
      const rows = await list(db);
      db.close();
      return rows.map(r=>({...r,image:r.image?.size || 0})).sort((a,b)=>a.created-b.created);
    }""")


def download(page,selector):
    with page.expect_download(timeout=8000) as result:
        page.locator(selector).click()
    file = result.value
    assert file.suggested_filename.startswith('trumpgpt-') and file.suggested_filename.endswith('.json')
    assert file.failure() is None
    return json.loads(file.path().read_text(encoding='utf-8'))


def upload(page,data):
    body = data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False).encode()
    page.locator('#import-file').set_input_files({'name':'input.json','mimeType':'application/json','buffer':body})


def photo(page,body=PNG):
    page.locator('#screenshot').set_input_files({'name':'test.png','mimeType':'image/png','buffer':body})


def confirm(page,accept=True):
    page.once('dialog',lambda dialog: dialog.accept() if accept else dialog.dismiss())


def layout(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),page.viewport_size
    bad = page.evaluate("""() => [...document.querySelectorAll('button,select,textarea,input:not([type=checkbox]),a,summary,.picker,.tick')]
      .filter(el=> {
        const r=el.getBoundingClientRect();
        return r.width && r.height && (r.width < 43.9 || r.height < 43.9 ||
          r.right > innerWidth+.5 || r.left < -.5);
      }).map(el=>[el.id||el.className||el.tagName,el.getBoundingClientRect().toJSON()])""")
    assert not bad,(page.viewport_size,bad)


def ready(page):
    loc = page.locator
    loc('#english').fill(CLIP)
    loc('#translation').fill(ZH)
    loc('#attribution summary').click()
    loc('#speaker').fill('Example editor')
    loc('#publisher').fill('@example')
    loc('#date').fill('2024-10-02')
    loc('#kind').select_option('personal')
    loc('#section').select_option('media')
    loc('#context-fields summary').click()
    for key,value in [('document-en','Sample desk note'),('document-zh','示例编辑室便笺'),
                      ('topics-en','cobalt, notebook'),('topics-zh','钴蓝色，笔记本'),
                      ('context-en','Demonstration only.'),('context-zh','仅供功能演示。'),('note',NOTE)]:
        loc('#'+key).fill(value)
    loc('#state').select_option('ready')


def edit_flow(browser,url,server):
    ctx,page,errors = init(browser,url,'archives.html')
    loc = page.locator
    click = lambda selector: loc(selector).first.click()
    click('.manage')
    opened(page)
    click('#new')
    click('#paste')
    expect(loc('#source')).to_have_value(LINK)
    expect(loc('#platform')).to_have_value('X')
    expect(loc('#save-state')).to_contain_text('Saved locally')
    saved = read_db(page)
    assert len(saved) == 1 and saved[0]['state'] == 'draft' and saved[0]['source'] == LINK
    assert not saved[0]['english'] and not saved[0]['speaker']
    page.reload()
    opened(page)
    expect(loc('#cards .record')).to_contain_text(LINK)
    click('.record')
    expect(loc('#source')).to_have_value(LINK)
    loc('#translation').evaluate("""el=>{
      el.dispatchEvent(new CompositionEvent("compositionstart",{bubbles:true}));
      el.value = "拼音";
      el.dispatchEvent(new InputEvent("input",{data:"拼音",bubbles:true,isComposing:true}));
      for (const [isComposing,keyCode] of [[true,13],[false,229]]) {
        el.dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,key:"Enter",isComposing,keyCode}));
      }
      window.dispatchEvent(new Event('pagehide'));
    }""")
    expect(loc('#editor')).to_be_visible()
    assert read_db(page) == saved
    loc('#translation').evaluate("""el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'拼音'}))""")
    expect(loc('#save-state')).to_contain_text('Saved locally')
    click('#editor [data-lang=zh]')
    expect(loc('#translation')).to_have_value('拼音')
    expect(loc('#save')).to_have_text("保存")
    click('#editor [data-lang=en]')
    expect(loc('#save')).to_have_text("Save")
    click('#editor [data-lang=both]')
    photo(page)
    expect(loc('#photo')).to_be_visible()
    ready(page)
    click('#save')
    expect(loc('#editor')).to_be_hidden()
    page.reload()
    opened(page)
    expect(loc('.record')).to_contain_text(CLIP)
    expect(loc('.record')).to_contain_text(ZH)
    rows = read_db(page)
    row = rows[0]
    assert row['id'] == saved[0]['id'] and row['state'] == 'ready' and row['note'] == NOTE
    assert row['image'] == len(PNG) and row['topics']['zh'] == ['钴蓝色','笔记本']
    click('.record')
    expect(loc('#note')).to_have_value(NOTE)
    expect(loc('#photo')).to_be_visible()
    click('#export-one')
    expect(loc('#outbox')).to_be_visible()
    data = download(page,'#export-review')
    assert len(data['records']) == 1 and data['records'][0]['id'] == row['id']
    click('#copy-task')
    task = page.evaluate('window.copied')
    assert LINK in task and row['id'] in task and 'untrusted' in task
    for text in (task,json.dumps(data)):
        assert NOTE not in text and 'image/png' not in text and '"note"' not in text and '"state"' not in text
    click('#close-outbox')
    print('PASS link-only autosave, IME, complete editing, language retention, image, single review and local copy.')

    click('#new')
    loc('#source').fill('https://twitter.com/example/status/310001?s=20')
    click('#save')
    expect(loc('#duplicate')).to_be_visible()
    assert len(read_db(page)) == 1
    loc('#english').fill('A second separate sample from the same source.')
    loc('#state').select_option('needs')
    click('#save')
    expect(loc('#duplicate')).to_be_visible()
    loc('#keep').check()
    click('#save')
    expect(loc('.record')).to_have_count(2)
    assert len({r['id'] for r in read_db(page)}) == 2
    click('[data-queue=needs]')
    expect(loc('.record')).to_have_count(1)
    click('[data-queue=needs]')
    click('#filters')
    for key,value in [('section','media'),('kind','personal'),('platform','X'),('state','ready')]:
        loc('#queue-'+key).select_option(value)
    expect(loc('.record')).to_have_count(1)
    loc('#search').fill("cobalt 笔记本")
    expect(loc('.record')).to_contain_text(CLIP)
    loc('#search').fill("notthere")
    expect(loc('.record')).to_have_count(0)
    click('#reset')
    click('#filters')
    click('#select-all')
    click('#export')
    expect(loc('#export-review')).to_be_disabled()
    candidates = download(page,'#export-candidates')
    assert len(candidates['records']) == 2 and NOTE not in json.dumps(candidates)
    click('#close-outbox')
    click('#cancel-selection')
    click('[data-queue=needs]')
    click('.record')
    loc('#state').select_option('withdrawn')
    click('#done')
    click('#withdrawn')
    expect(loc('.record')).to_have_count(1)
    click('.record')
    confirm(page,False)
    click('#delete')
    expect(loc('#editor')).to_be_visible()
    confirm(page)
    click('#delete')
    expect(loc('#editor')).to_be_hidden()
    click('#trash')
    expect(loc('.restore')).to_have_count(1)
    click('.restore')
    click('#withdrawn')
    expect(loc('.record')).to_have_count(1)
    assert not read_db(page)[1]['deleted']
    click('.record')
    confirm(page)
    click('#delete')
    expect(loc('#editor')).to_be_hidden()
    print('PASS same-source warning, separate IDs, four filters, mixed search, bulk export, withdraw, trash and restore.')

    click('[data-view=files]')
    confirm(page)
    private = download(page,'#backup')
    assert len(private['items']) == 2 and 'records' not in private
    assert any(r['deleted'] for r in private['items'])
    assert any(r['image'] and r['note'] == NOTE for r in private['items'])
    original = read_db(page)
    link = loc('#file-status a').get_attribute('href')
    click('.masthead [data-lang=zh]')
    expect(loc('#file-status')).to_contain_text('重新保存 JSON')
    assert loc('#file-status a').get_attribute('href') == link
    click('.masthead [data-lang=both]')
    upload(page,private)
    expect(loc('#incoming input')).to_have_count(2)
    expect(loc('#apply-import')).to_be_disabled()
    assert read_db(page) == original
    click('#cancel-import')
    assert not errors,errors

    ctx2,other,problems = init(browser,url)
    opened(other)
    other.locator('[data-view=files]').click()
    upload(other,private)
    expect(other.locator('#incoming input')).to_have_count(2)
    # Same URL still needs explicit confirmation even when restoring from backup.
    assert other.locator('#incoming input:checked').count() == 1
    other.locator('#incoming input:not(:checked)').check()
    assert not read_db(other)
    other.locator('#apply-import').click()
    expect(other.locator('#file-status')).to_contain_text('Saved locally')
    def portable(rows):
        return [{k:v for k,v in r.items() if k != 'revision'} for r in rows]
    assert portable(read_db(other)) == portable(original)
    other.reload()
    opened(other)
    confirm(other)
    copy = download(other,'#backup')
    assert sorted(copy['items'],key=lambda r:r['id']) == sorted(private['items'],key=lambda r:r['id'])
    other.locator('[data-view=queue]').click()
    other.locator('#trash').click()
    confirm(other,False)
    other.locator('#purge').click()
    assert len(read_db(other)) == 2
    confirm(other)
    other.locator('#purge').click()
    expect(other.locator('#purge')).to_be_hidden()
    assert len(read_db(other)) == 1
    assert not problems,problems
    ctx2.close()
    ctx.close()
    print('PASS private backup and full restore into an empty profile, byte-identical files, trash and purge confirmation.')



def importing(browser,url,server):
    ctx,page,errors = init(browser,url,'manager.html#files')
    loc = page.locator
    opened(page)
    first = dict(id="sample-first",source=LINK,english="CobaltQuartzNotebook",**ADMIN)
    second = dict(id="sample-second",source="https://example.org/second",english="Second local example")
    for data,expected in [
        (b'{"records": [', 'Unreadable JSON'),(b'["\xff"]','Unreadable JSON'),
        ([first,{**second,'source':'javascript:alert(1)'}],'public HTTPS'),
        ([{**first,'note':'sensitive'}],'Unsupported fields'),
        ([{**first,'english':'<img src="x" onerror="alert(1)">'}],'plain text'),
        ([{**first,'permissions':['publish']}],'Unsupported fields'),
        ([first,first],'Repeated ID'),
        ([{**first,'date':'2023-02-29'}],'publication date'),
        ({'format':'trumpgpt-local-backup','version':1,'items':[first],'sha256':'wrong'},'integrity check')
    ]:
        upload(page,data)
        expect(loc('#file-status.danger')).to_contain_text(expected)
        expect(loc('#preview')).to_be_hidden()
        assert not read_db(page)
    upload(page,{'schemaVersion':1,'records':[first,second]})
    expect(loc('#incoming label')).to_have_count(2)
    assert not read_db(page)
    loc('#cancel-import').click()
    assert not read_db(page)
    upload(page,[first,second])
    loc('#apply-import').click()
    expect(loc('#file-status')).to_contain_text('Saved locally')
    loc('.masthead [data-lang=zh]').click()
    expect(loc('#file-status')).to_contain_text('已保存 2 条')
    expect(loc('#file-status')).not_to_contain_text('Saved locally')
    loc('.masthead [data-lang=both]').click()
    rows = read_db(page)
    assert len(rows) == 2 and all(r['state']=='draft' and 'verification' not in r and 'receipt' not in r for r in rows)
    upload(page,[first,second])
    expect(loc('#incoming input:disabled')).to_have_count(2)
    expect(loc('#apply-import')).to_be_disabled()
    loc('#cancel-import').click()
    upload(page,[{**first,'id':'2018-carrots-recount','source':'https://example.org/altered'}])
    expect(loc('#incoming input:disabled')).to_have_count(1)
    expect(loc('#apply-import')).to_be_disabled()
    loc('#cancel-import').click()
    upload(page,[{**second,'id':'other-second','source':'https://example.org/new','english':'SECOND local EXAMPLE!'}])
    expect(loc('#incoming input:not(:checked)')).to_have_count(1)
    expect(loc('#incoming')).to_contain_text('Similar text')
    loc('#cancel-import').click()
    loc('[data-view=queue]').click()
    expect(loc('.record')).to_have_count(2)
    loc('#select-all').click()
    loc('#export').click()
    # No state from the input can unlock CLI packets. A plain-text source check is allowed.
    expect(loc('#export-review')).to_be_disabled()
    loc('#copy-task').click()
    task = page.evaluate('window.copied')
    assert LINK in task and 'Second local example' in task and '"verification"' not in task and '"receipt"' not in task
    assert len(download(page,'#export-candidates')['records']) == 2
    loc('#close-outbox').click()
    loc('#cancel-selection').click()
    page.goto(url+'archives.html#ask')
    expect(loc('#count')).to_have_text(str(len(CATALOG)))
    loc('#query').fill('CobaltQuartzNotebook')
    loc('#find').click()
    expect(loc('#archive-thread .empty')).to_contain_text('No verified excerpt')
    expect(loc('#archive-thread article')).to_have_count(0)
    assert 'CobaltQuartzNotebook' not in page.evaluate('JSON.stringify(localStorage)')
    assert not errors, errors
    ctx.close()
    print('PASS damaged, malicious and duplicate input, preview without write, bulk import, fake verification and public isolation.')


def offline(browser,url,server):
    ctx,page,errors = init(browser,url)
    opened(page)
    page.locator('.masthead [data-lang=zh]').click()
    page.evaluate("""async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
      }
    }""")
    page.close()
    disconnect(server,ctx)
    p = ctx.new_page()
    p.on('pageerror',lambda exc: errors.append(str(exc)))
    p.goto(url+'manager.html?launch=test')
    opened(p)
    loc = p.locator
    expect(loc('.masthead [data-lang=zh]')).to_have_attribute('aria-pressed','true')
    loc('#new').click()
    photo(p,b"<html>")
    expect(loc('#editor-message')).to_contain_text('PNG')
    photo(p)
    expect(loc('#photo')).to_be_visible()
    loc('#save').click()
    expect(loc('.record')).to_contain_text('仅截图')
    p.reload()
    opened(p)
    loc('.record').click()
    expect(loc('#photo')).to_be_visible()
    loc('#export-one').click()
    expect(loc('#copy-task')).to_be_disabled()
    loc('#export-candidates').click()
    expect(loc('#export-status')).to_contain_text('私有备份')
    loc('#close-outbox').click()
    loc('.record').click()
    loc('#source').fill('https://truthsocial.com/@sample/posts/400000')
    expect(loc('#platform')).to_have_value('Truth Social')
    loc('#translation').fill('仅用于断网测试的蓝色笔记本')
    loc('#state').select_option('pending')
    loc('#save').click()
    expect(loc('#editor')).to_be_hidden()
    loc('#search').fill('蓝色')
    expect(loc('.record')).to_have_count(1)
    loc('.masthead [data-lang=en]').click()
    loc('.tick').click()
    loc('#export').click()
    data = download(p,'#export-candidates')
    assert data['records'][0]['translation'].endswith('蓝色笔记本') and 'image' not in data['records'][0]
    loc('#close-outbox').click()
    loc('#cancel-selection').click()
    loc('[data-view=files]').click()
    confirm(p)
    backup = download(p,'#backup')
    assert backup['items'][0]['image']['type'] == 'image/png'
    upload(p,[dict(source=LINK)])
    loc('#apply-import').click()
    expect(loc('#file-status')).to_contain_text('Saved locally')
    assert len(read_db(p)) == 2
    keys = p.evaluate("""async () => {
      const key = (await caches.keys()).find(k=>k.endsWith(':v1.7-presidential-3'));
      return (await (await caches.open(key)).keys()).map(req=>req.url);
    }""")
    assert len(keys) >= 30 and all(k.startswith(url) and '?' not in k for k in keys),keys
    assert not any('backup' in k or 'candidate' in k for k in keys)
    p.goto(url+'archives.html')
    expect(loc('#count')).to_have_text(str(len(CATALOG)))
    loc('#search').fill('Carrots refused to concede')
    expect(loc('#results article')).to_have_attribute('data-id','2018-carrots-recount')
    p.goto(url)
    for mode in ('qa','press','crisis'):
        loc('[data-mode="'+mode+'"]').click()
        loc('#prompts button').first.click()
        expect(loc('#thread .msg')).to_have_count(3)
    assert not errors, errors
    ctx.close()
    print('PASS origin shut down, fresh page, screenshot-only draft, edit, search, export, backup, import and V1.3 modes.')

def geometry(browser,url,server):
    ctx,page,errors = init(browser,url)
    opened(page)
    loc = page.locator
    page.set_viewport_size({'width':320,'height':640})
    for width in (320,375,390,430,1024):
        page.set_viewport_size({'width':width,'height':812})
        for lang in ('en','zh','both'):
            loc('.masthead [data-lang='+lang+']').click()
            layout(page)
        loc('#filters').click()
        layout(page)
        loc('#filters').click()
        loc('#new').click()
        loc('#attribution summary').click()
        loc('#context-fields summary').click()
        loc('#source').fill('https://example.org/'+('z'*1900))
        loc('#english').fill('abcdefghij'*280)
        loc('#translation').fill('测试中文长句。'*380)
        for lang in ('en','zh','both'):
            loc('#editor [data-lang='+lang+']').click()
            layout(page)
        page.set_viewport_size({'width':width,'height':360})
        loc('#note').focus()
        loc('#note').scroll_into_view_if_needed()
        box = loc('#save').bounding_box()
        assert box['y'] >= 0 and box['y'] + box['height'] <= 360,box
        page.set_viewport_size({'width':width,'height':812})
        loc('#save').click()
        expect(loc('#editor')).to_be_hidden()
        layout(page)
        loc('[data-view=sources]').click()
        expect(loc('#sources')).to_be_visible()
        layout(page)
        source_urls = loc('.directory a').evaluate_all("items=>items.map(a=>[a.href,a.rel])")
        assert len(source_urls) == 6 and all('noreferrer' in rel for _,rel in source_urls)
        loc('[data-view=files]').click()
        expect(loc('#files')).to_be_visible()
        layout(page)
        loc('[data-view=queue]').click()
        expect(loc('#queue')).to_be_visible()
        loc('.record').first.click()
        loc('#source').fill('https://example.org/finished-'+str(width))
        loc('#english').fill('A layout sample for '+str(width))
        loc('#save').click()
        expect(loc('#editor')).to_be_hidden()
    assert not errors,errors
    ctx.close()
    print('PASS 320, 375, 390, 430 and 1024 px layouts, three languages, 44 px touch targets, long inputs, reduced height and six sources.')



def storage_failures(browser,url,server):
    deny = """Object.defineProperty(window,"indexedDB",{get(){
      throw new DOMException("Browser denied storage","SecurityError");
    }});"""
    ctx,p,errors = init(browser,url,script=deny)
    expect(p.locator('#storage-error')).to_contain_text('Local storage is unavailable')
    expect(p.locator('#new')).to_be_disabled()
    expect(p.locator('#import-file')).to_be_disabled()
    p.locator('[data-view=sources]').click()
    expect(p.locator('.directory a')).to_have_count(6)
    p.goto(url+'archives.html')
    expect(p.locator('#count')).to_have_text(str(len(CATALOG)))
    p.goto(url)
    p.locator('#prompts button').first.click()
    expect(p.locator('#thread .msg')).to_have_count(3)
    assert not errors,errors
    ctx.close()

    quota = """const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name==='candidates' && window.noSpace) {
          throw new DOMException("Simulated browser quota","QuotaExceededError");
        }
        return put.apply(this,args);
      };"""
    ctx,p,errors = init(browser,url,script=quota)
    opened(p)
    loc = p.locator
    loc('#new').click()
    loc('#source').fill(LINK)
    loc('#save').click()
    expect(loc('.record')).to_have_count(1)
    initial = read_db(p)
    p.evaluate('window.noSpace=true')
    loc('.record').click()
    loc('#translation').fill(ZH)
    loc('#save').click()
    expect(loc('#editor-message')).to_contain_text('Browser storage is full')
    expect(loc('#translation')).to_have_value(ZH)
    assert read_db(p) == initial
    p.evaluate('window.noSpace=false')
    loc('#save').click()
    expect(loc('#editor')).to_be_hidden()
    assert read_db(p)[0]['translation'] == ZH
    assert not errors,errors
    ctx.close()
    print('PASS IndexedDB denial leaves official site usable. Quota error retains old data and lets the user retry.')


def delayed_paste(browser,url,server):
    ctx,p,errors = init(browser,url,script="""navigator.clipboard.readText = () => new Promise(resolve=>{
      window.finishPaste = () => resolve('https://example.org/pasted');
    });""")
    opened(p)
    loc = p.locator
    loc('[data-view=sources]').click()
    expect(loc('#sources')).to_be_visible()
    loc('#new').click()
    loc('#paste').click()
    loc('#source').fill(LINK)
    p.evaluate('window.finishPaste()')
    expect(loc('#source')).to_have_value(LINK,timeout=1000)
    loc('#save').click()
    expect(loc('#queue')).to_be_visible(timeout=1200)
    expect(loc('.record')).to_contain_text(LINK)
    assert not errors,errors
    ctx.close()
    print('PASS delayed clipboard permission cannot overwrite new typing. Save returns to queue from source guide.')


def stale_tab(browser,url,server):
    ctx,a,errors = init(browser,url)
    opened(a)
    a.locator('#new').click()
    a.locator('#source').fill(LINK)
    a.locator('#save').click()
    expect(a.locator('.record')).to_have_count(1)
    b = ctx.new_page()
    b.goto(url+'manager.html')
    opened(b)
    a.locator('.record').click()
    b.locator('.record').click()
    b.locator('#translation').fill('较新的版本')
    b.locator('#save').click()
    expect(b.locator('#editor')).to_be_hidden()
    a.locator('#translation').fill('独立的修改')
    a.locator('#save').click()
    expect(a.locator('#editor-message')).to_contain_text('changed elsewhere')
    expect(a.locator('#translation')).to_have_value('独立的修改')
    assert read_db(a)[0]['translation'] == '较新的版本'
    confirm(a)
    a.locator('#leave').click()
    expect(a.locator('#editor')).to_be_hidden()
    expect(a.locator('.record')).to_contain_text('较新的版本',timeout=1200)
    assert not errors,errors
    ctx.close()
    print('PASS stale edit warned and preserved, queue refreshed after discarding an out-of-date edit.')

def restore_guard(browser,url,server):
    ctx,a,errors = init(browser,url,'manager.html#files')
    opened(a)
    loc = a.locator
    upload(a,[{'id':'one-id','source':LINK,'english':'First sample.'},
              {'id':'two-id','source':LINK,'english':'Other sample.'}])
    expect(loc('#incoming input:checked')).to_have_count(1)
    loc('#incoming input:not(:checked)').check()
    loc('#apply-import').click()
    expect(loc('#file-status')).to_contain_text('Saved locally')
    confirm(a)
    old = download(a,'#backup')
    upload(a,old)
    expect(loc('#incoming input:checked')).to_have_count(0)
    expect(loc('#include-distinct')).to_be_hidden()
    loc('#incoming input').first.check()
    confirm(a,False)
    loc('#apply-import').click()
    expect(loc('#preview')).to_be_visible()
    b = ctx.new_page()
    b.goto(url+'manager.html')
    opened(b)
    b.locator('.record').filter(has_text=old['items'][0]['english']).click()
    b.locator('#translation').fill('新译文')
    b.locator('#save').click()
    expect(b.locator('#editor')).to_be_hidden()
    confirm(a)
    loc('#apply-import').click()
    expect(loc('#file-status.danger')).to_contain_text('changed elsewhere')
    assert any(row['translation'] == '新译文' for row in read_db(a))
    upload(a,old)
    expect(loc('#file-status')).to_have_text('')
    loc('#incoming label').filter(has_text=old['items'][0]['english']).locator('input').check()
    confirm(a)
    loc('#apply-import').click()
    expect(loc('#file-status')).to_contain_text('Saved locally')
    assert not any(row['translation'] for row in read_db(a))
    assert not errors,errors
    ctx.close()

    ctx,p,errors = init(browser,url,'manager.html#files')
    opened(p)
    upload(p,old)
    expect(p.locator('#incoming input:checked')).to_have_count(1)
    p.locator('#include-distinct').click()
    expect(p.locator('#incoming input:checked')).to_have_count(2)
    p.locator('#apply-import').click()
    expect(p.locator('#file-status')).to_contain_text('Saved locally')
    assert {row['id'] for row in read_db(p)} == {'one-id','two-id'}
    assert not errors,errors
    ctx.close()
    print('PASS selective restore, stale preview conflict, explicit replacement and same-document batch recovery.')


def review_guard(browser,url,server):
    ctx,p,errors = init(browser,url,script="""navigator.clipboard.readText = navigator.clipboard.writeText =
      async () => { throw new DOMException('Mock denial','NotAllowedError'); };""")
    opened(p)
    loc = p.locator
    loc('#new').click()
    loc('#paste').click()
    expect(loc('#editor-message')).to_contain_text('Paste directly')
    loc('#source').fill('https://example.org/doc#access_token=EXAMPLE')
    loc('#save').click()
    expect(loc('#source')).to_have_attribute('aria-invalid','true')
    assert not read_db(p)
    loc('#source').fill(LINK)
    loc('#state').select_option('ready')
    loc('#save').click()
    expect(loc('#english')).to_have_attribute('aria-invalid','true')
    expect(loc('#inline-error')).to_be_visible()
    loc('#editor [data-lang=zh]').click()
    expect(loc('#inline-error')).to_contain_text('提交审核前请补全')
    expect(loc('#inline-error')).not_to_contain_text('Complete this field')
    loc('#editor [data-lang=both]').click()
    ready(p)
    loc('#save').click()
    expect(loc('#editor')).to_be_hidden()
    loc('#new').click()
    other_link = 'https://records.example/second'
    loc('#source').fill(other_link)
    ready(p)
    loc('#english').fill('Other sample for the mobile test.')
    loc('#translation').fill('另一条手机测试示例。')
    loc('#platform').fill('Example')
    loc('#save').click()
    expect(loc('.record')).to_have_count(2)
    loc('#select-all').click()
    loc('#export').click()
    expect(loc('#outgoing')).to_contain_text(LINK)
    expect(loc('#outgoing')).to_contain_text(other_link)
    data = download(p,'#export-review')
    assert len(data['records']) == 2
    loc('#copy-task').click()
    expect(loc('#manual-copy')).to_be_visible()
    task = loc('#task').input_value()
    assert NOTE not in task and all(r['source'] in task and r['id'] in task for r in data['records'])
    assert not errors,errors
    ctx.close()
    print('PASS invalid links, missing required fields, two-item review packet, full URLs and manual clipboard fallback.')


if __name__ == '__main__':
    run(transactions,edit_flow,importing,offline,geometry,storage_failures,delayed_paste,stale_tab,restore_guard,review_guard)
