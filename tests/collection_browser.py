"""Local discovery and clipping tests. External traffic is replaced with a fixed in-page fixture."""
import base64
import json
from manager_browser import PNG, NOTE, init, opened, read_db, confirm, download, expect, layout
from manager_storage import run
from archive_browser import disconnect, CATALOG

X = "https://x.com/example/status/9012345678901234567"
TRUTH = "https://truthsocial.com/@example/posts/9012345678901234567"
VIDEO = "https://www.whitehouse.gov/videos/example/"
PACK = {"format":"trumpgpt-directory","version":1,"channel":"videos","retrieved":"2025-03-05T10:05:00Z",
        "items":[{"title":"Sample link","stamp":"2025-02-05T10:05:00Z","source":VIDEO}]}
FIXTURE = """{
  const fetchLocal = window.fetch;
  window.requests=[];
  window.fetch=async (url,options)=>{
    if (!String(url).startsWith("https://www.federalregister.gov/")) return fetchLocal(url,options);
    window.requests.push([url,options.credentials,options.referrerPolicy,options.redirect,options.body??null]);
    const result = {results:[{type:"Presidential Document",title:"Sample presidential index item",
      html_url:"https://www.federalregister.gov/documents/2025/02/07/2025-12345/sample",
      document_number:"2025-12345",publication_date:"2025-02-07",verification:"ignored"}]};
    return Object.defineProperty(new Response(JSON.stringify(result),
      {status:window.restricted ? 429 : 200,headers:{"Content-Type":"application/json; charset=utf-8"}}),"url",{value:url});
  };
}"""


def directory(page,pack):
    page.locator('#directory-file').set_input_files({'name':'sample.json','mimeType':'application/json',
                                                       'buffer':json.dumps(pack).encode()})


def menu_width(page,selector):
    clipped=page.eval_on_selector_all(selector,"""nodes=>{
      const ctx=document.createElement('canvas').getContext('2d'), errors=[];
      for(const select of nodes){
        const style=getComputedStyle(select);
        ctx.font=style.fontWeight+" "+style.fontSize+" "+style.fontFamily;
        const usable=select.clientWidth - parseFloat(style.paddingLeft) - 27;
        for(const option of select.options) {
          const width=ctx.measureText(option.text).width;
          if(width>usable) errors.push([select.id,option.text,width,usable]);
        }
      }
      return errors;
    }""")
    assert not clipped,(page.viewport_size,clipped)


def discovers(browser,url,server):
    ctx,p,errors=init(browser,url,'manager.html#collect',FIXTURE)
    opened(p)
    loc=p.locator
    expect(loc('#collect')).to_be_visible()
    assert p.evaluate('requests.length')==0
    loc('#check-now').tap()
    expect(loc('.find')).to_have_count(1)
    assert p.evaluate('requests.length')==1
    request=p.evaluate('requests[0]')
    assert request[1:]==['omit','no-referrer','error',None] and 'PRESDOCU' in request[0]
    expect(loc('#checked-at')).to_contain_text('Last success')
    checked=loc('#checked-at').text_content()
    loc('.mark').click()
    expect(loc('.mark')).to_have_attribute('aria-pressed','true')
    loc('#progress').select_option('unseen')
    expect(loc('.find')).to_have_count(0)
    loc('#progress').select_option('seen')
    loc('.find .primary').click()
    expect(loc('.collected')).to_be_disabled()
    row=read_db(p)[0]
    assert row['state']=='pending' and not row['date'] and not row['speaker'] and not row['english']
    assert row['document']['en']=='Sample presidential index item'
    directory(p,PACK)
    expect(loc('#directory-status')).to_contain_text('Loaded 1')
    expect(loc('.find h3 a')).to_have_attribute('href',VIDEO)
    expect(loc('.find h3 a')).to_have_attribute('rel','noopener noreferrer')
    expect(loc('#checked-at')).to_have_text(checked)
    assert len(read_db(p))==1
    loc('.find .primary').click()
    expect(loc('.collected')).to_be_disabled()
    expect(loc('.mark')).to_have_attribute('aria-pressed','false')
    loc('.mark').click()
    expect(loc('.mark')).to_have_attribute('aria-pressed','true')
    directory(p,dict(PACK,retrieved="2025-03-12T05:00:00Z",items=[dict(PACK['items'][0],title="Updated link")]))
    expect(loc('.find h3 a')).to_contain_text("Updated link")
    expect(loc('.mark')).to_have_attribute('aria-pressed','false')
    expect(loc('.collected')).to_be_disabled()
    clip=read_db(p)[-1]
    assert clip['kind']=='video' and not clip['document']['en'] and not clip['date']
    directory(p,{**PACK,'items':[dict(PACK['items'][0],title='<img onerror=window.hacked=1>')]})
    expect(loc('#directory-status')).to_contain_text('Invalid directory')
    assert not p.evaluate("Boolean(window.hacked)")
    expect(loc('.find h3 a')).to_have_attribute('href',VIDEO)
    p.evaluate('window.restricted=true')
    loc('#check-now').click()
    expect(loc('#check-error')).to_contain_text('Access restricted')
    expect(loc('#register-home')).to_be_visible()
    expect(loc('#checked-at')).to_have_text(checked)
    expect(loc('#check-now')).to_be_disabled()
    assert p.evaluate('requests.length')==2
    p.reload()
    opened(p)
    expect(loc('#check-now')).to_be_disabled()
    expect(loc('#check-error')).to_contain_text('Access restricted')
    expect(loc('.collected')).to_have_count(2)
    assert p.evaluate('requests.length')==0
    loc('[data-view=sources]').tap()
    loc('#source-platform').select_option('x.com')
    expect(loc('.directory a:visible')).to_have_count(3)
    loc('#source-platform').select_option('truthsocial.com')
    expect(loc('.directory a:visible')).to_have_count(1)
    loc('#guide-paste').tap()
    expect(loc('#batch')).to_be_visible()
    assert not errors, errors
    ctx.close()
    print("PASS manual directory, private request options, metadata-only, preview, checks, validation, persistent 429 pause, guide.")


def clippings(browser,url,server):
    ctx,p,errors=init(browser,url,'manager.html#collect',FIXTURE)
    opened(p)
    loc=p.locator
    loc('#batch-tab').tap()
    loc('#clippings').evaluate("""el=>{
      el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      el.value='输入中';
      el.dispatchEvent(new InputEvent('input',{data:'输入中',isComposing:true,bubbles:true}));
      el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:229,isComposing:true,bubbles:true}));
    }""")
    expect(loc('#preview-clips')).to_be_disabled()
    assert not read_db(p)
    loc('#clippings').evaluate("el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}))")
    loc('#clippings').fill(X+'\n'+TRUTH+" Example text.\n"+X.replace('x.com','twitter.com')+'?s=3 More notes.')
    loc('#preview-clips').tap()
    expect(loc('#clip-list label')).to_have_count(3)
    expect(loc('#clip-list input').last).to_be_disabled()
    loc('#clip-list input').nth(1).uncheck()
    loc('.masthead [data-lang=zh]').click()
    expect(loc('#clip-list input').nth(1)).not_to_be_checked()
    expect(loc('#save-clips')).to_contain_text('1 条')
    loc('#save-clips').tap()
    expect(loc('#clip-status')).to_contain_text('已存入')
    rows=read_db(p)
    assert len(rows)==1 and rows[0]['source']==X and not rows[0]['publisher']
    assert TRUTH in loc('#clippings').input_value() and 'More notes.' in loc('#clippings').input_value()
    loc('#clippings').fill(TRUTH+' Example text.')
    loc('#batch-photo').set_input_files({'name':'case.png','mimeType':'image/png','buffer':PNG})
    expect(loc('#clip-thumb')).to_be_visible()
    loc('#preview-clips').click()
    loc('#save-clips').click()
    expect(loc('#clip-status')).to_contain_text('已存入')
    rows=read_db(p)
    assert len(rows)==2 and rows[1]['image']==len(PNG) and rows[1]['english']=='Example text.'
    loc('#clips-queue').tap()
    loc('.record').first.click()
    expect(loc('#recognition')).to_contain_text('@example')
    expect(loc('#recognition')).to_contain_text('9012345678901234567')
    loc('#attribution summary').click()
    loc('#author').fill('Test author')
    loc('#sharedBy').fill('Example curator')
    loc('#locator').fill('00:15')
    loc('#originalSource').fill('https://example.org/source')
    loc('#kind').select_option('quotation')
    loc('#note').fill(NOTE)
    loc('#save').click()
    expect(loc('#editor')).to_be_hidden()
    p.reload()
    opened(p)
    loc('#select-all').tap()
    loc('#export').tap()
    assert loc('#outgoing').text_content().count(X)==1
    expect(loc('#review-help')).not_to_contain_text('第 ')
    menu_width(p,'#task-mode')
    tasks=set()
    for mode in ['source','speaker','excerpt','translation','complete','json']:
        loc('#task-mode').select_option(mode)
        loc('#copy-task').click()
        task=p.evaluate("window.copied")
        tasks.add(task)
        assert X in task and TRUTH in task and NOTE not in task and '"image"' not in task
        assert 'Test author' in task and '00:15' in task and 'Example curator' in task
    assert len(tasks)==6
    candidates=download(p,'#export-candidates')
    assert len(candidates['records'])==2 and NOTE not in json.dumps(candidates)
    assert not any('image' in r or 'state' in r for r in candidates['records'])
    expect(loc('#export-review')).to_be_disabled()
    loc('#close-outbox').click()
    loc('#cancel-selection').click()
    loc('[data-view=files]').tap()
    confirm(p)
    data=download(p,'#backup')
    assert any(i['image'] and i['note']==NOTE and i['author']=='Test author' for i in data['items'])
    assert p.evaluate('requests.length')==0
    assert not errors,errors
    ctx.close()
    print("PASS IME, mixed platforms, selective save, duplicates, image, roles, six tasks, private fields, no network.")


def offline_collection(browser,url,server):
    ctx,p,errors=init(browser,url,'manager.html#collect',FIXTURE)
    opened(p)
    directory(p,PACK)
    expect(p.locator('.find')).to_have_count(1)
    p.evaluate('navigator.serviceWorker.ready')
    p.close()
    disconnect(server,ctx)
    p=ctx.new_page()
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'manager.html#collect')
    opened(p)
    loc=p.locator
    loc('.find .primary').click()
    expect(loc('.collected')).to_be_disabled()
    loc('#batch-tab').click()
    loc('#clippings').fill(X)
    loc('#preview-clips').click()
    loc('#save-clips').click()
    expect(loc('#clip-status')).to_contain_text('Saved')
    assert len(read_db(p))==2
    loc('#clips-queue').click()
    loc('#select-all').click()
    loc('#export').click()
    assert len(download(p,'#export-candidates')['records'])==2
    p.goto(url+'archives.html')
    expect(loc('#count')).to_have_text(str(len(CATALOG)))
    loc('#search').fill('9012345678901234567')
    expect(loc('#results article')).to_have_count(0)
    assert not errors,errors
    ctx.close()
    print('PASS offline cold launch, restored directory, one-click save, paste, export and archive isolation.')


def race(browser,url,server):
    ctx,p,errors=init(browser,url,'manager.html#collect',FIXTURE)
    opened(p)
    q=ctx.new_page()
    q.goto(url+'manager.html#collect')
    opened(q)
    for page,links in [(p,X),(q,TRUTH+'\n'+X)]:
        page.locator('#batch-tab').click()
        page.locator('#clippings').fill(links)
        page.locator('#preview-clips').click()
        expect(page.locator('#save-clips')).to_be_enabled()
    p.locator('#save-clips').click()
    expect(p.locator('#clip-status')).to_contain_text('Saved')
    q.locator('#save-clips').click()
    expect(q.locator('#clip-status')).to_contain_text('similar')
    assert len(read_db(q))==1 and TRUTH in q.locator('#clippings').input_value()
    q.locator('#preview-clips').click()
    expect(q.locator('#clip-list input').last).to_be_disabled()
    q.locator('#save-clips').click()
    expect(q.locator('#clip-status')).to_contain_text('Saved')
    assert len(read_db(q))==2
    assert not errors,errors
    ctx.close()
    print("PASS cross-tab conflict rolls entire batch back, retains input, recalculates duplicates.")


def defensive(browser,url,server):
    script=FIXTURE+"""
      const put=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v) {
        if (k.includes(':directories:')) throw new DOMException("No room","QuotaExceededError");
        return put.call(this,k,v);
      };
    """
    ctx,p,errors=init(browser,url,'manager.html#collect',script)
    opened(p)
    loc=p.locator
    directory(p,PACK)
    expect(loc('#desk-storage')).to_be_visible()
    loc('.find .primary').click()
    expect(loc('.collected')).to_be_disabled()
    assert len(read_db(p))==1
    loc('#batch-tab').click()
    loc('#clippings').evaluate("""(input,bytes)=>{
      const event=new Event('paste',{bubbles:true,cancelable:true});
      const png=Uint8Array.from(atob(bytes), c=>c.charCodeAt(0));
      Object.defineProperty(event,'clipboardData',{value:{
        files:[new File([png],'sample.png',{type:'image/png'})],
        getData:format=>format==='text/plain'?'https://example.org/private-photo':''
      }});
      input.dispatchEvent(event);
    }""",base64.b64encode(PNG).decode())
    expect(loc('#clip-thumb')).to_be_visible()
    expect(loc('#clippings')).to_have_value('https://example.org/private-photo')
    loc('#preview-clips').click()
    loc('#save-clips').click()
    expect(loc('#clip-status')).to_contain_text('Saved')
    rows=read_db(p)
    assert len(rows)==2 and rows[1]['image']==len(PNG) and rows[1]['source']=='https://example.org/private-photo'
    for rejected in [X+'?sig=test','https://','<script>window.test=1</script>','{"format":"trumpgpt-local-backup","items":[]}']:
        loc('#clippings').fill(rejected)
        loc('#preview-clips').click()
        expect(loc('#clip-status.danger')).to_be_visible()
        expect(loc('#clippings')).to_have_value(rejected)
        expect(loc('#clip-preview')).to_be_hidden()
    loc('#clippings').fill(X+'\n'+TRUTH+'?sig=bad')
    loc('#preview-clips').tap()
    expect(loc('#clip-status.danger')).to_contain_text('Record 2')
    assert len(read_db(p))==2 and p.evaluate("requests.length")==0
    assert not errors,errors
    ctx.close()
    print("PASS directory quota failure, simultaneous clipboard image and text, unsafe link and private backup rejection.")


def full_batch(browser,url,server):
    ctx,p,errors=init(browser,url,'manager.html#collect',FIXTURE)
    p.set_viewport_size({'width':375,'height':812})
    # The same numeric IDs on different platforms identify different posts.
    links=[base.rsplit('/',1)[0]+'/'+str(100000+i) for i in range(15) for base in (X,TRUTH)]
    loc=p.locator
    def preview():
        opened(p)
        loc('#batch-tab').tap()
        loc('#clippings').fill('\n'.join(links))
        loc('#preview-clips').tap()
        expect(loc('#clip-list label')).to_have_count(30)
    preview()
    expect(loc('#clip-list input:checked')).to_have_count(30)
    expect(loc('#save-clips')).to_contain_text('30')
    loc('#save-clips').tap()
    expect(loc('#clip-status')).to_contain_text('Saved 30')
    p.reload()
    preview()
    expect(loc('#clip-list input:disabled')).to_have_count(30)
    expect(loc('#save-clips')).to_be_disabled()
    rows=read_db(p)
    assert len(rows)==30 and {r['source'] for r in rows}==set(links)
    assert len({r['id'] for r in rows})==30
    for r in rows:
        assert r['state']=='pending' and not any(r[k] for k in ('publisher','speaker','date','english','translation'))
        assert r['platform']==('X' if r['source'].startswith('https://x.com/') else 'Truth Social')
    assert not errors,errors
    ctx.close()
    print("PASS 30 mixed-platform links saved, persisted and blocked on re-import, with no inferred attribution.")


def geometry(browser,url,server):
    ctx,p,errors=init(browser,url,'manager.html#collect',FIXTURE)
    opened(p)
    loc=p.locator
    directory(p,{**PACK,"items":[dict(PACK["items"][0],title="Long"*89)]})
    expect(loc('.find')).to_have_count(1)
    loc('#batch-tab').tap()
    loc('#clippings').fill(X+'\n\n'+TRUTH+' '+'原文测试'*95)
    loc('#preview-clips').tap()
    expect(loc('#clip-list label')).to_have_count(2)
    for w in [320,375,390,430,1024]:
        p.set_viewport_size({'width':w,'height':812})
        for lang in ['zh','en','both']:
            loc('.masthead [data-lang='+lang+']').click()
            layout(p)
            loc('#discover-tab').click()
            layout(p)
            menu_width(p,'#channel,#progress')
            loc('#other-btn').click()
            layout(p)
            loc('#batch-tab').click()
        p.set_viewport_size({'width':w,'height':360})
        loc('#clippings').focus()
        loc('#preview-clips').scroll_into_view_if_needed()
        layout(p)
    p.set_viewport_size({'width':320,'height':650})
    loc('#clippings').fill('\n'.join(X+str(i) for i in range(30)))
    loc('#preview-clips').tap()
    expect(loc('#clip-list label')).to_have_count(30)
    assert loc('#save-clips').bounding_box()['y']+loc('#save-clips').bounding_box()['height'] <= loc('#navigation').bounding_box()['y']
    loc('#clip-list label').last.tap()
    expect(loc('#save-clips')).to_contain_text('29')
    loc('#save-clips').tap()
    expect(loc('#clip-status')).to_contain_text('29')
    assert len(read_db(p))==29
    loc('#clips-queue').tap()
    for lang in ['both','en','zh']:
        loc('.masthead [data-lang='+lang+']').tap()
        loc('.tick').first.tap()
        loc('#export').tap()
        menu_width(p,'#task-mode')
        loc('#close-outbox').tap()
        loc('#cancel-selection').tap()
    assert not errors,errors
    ctx.close()
    print("PASS collection layout, 320/375/390/430/1024, three languages, long fields and 44px targets.")


if __name__=='__main__':
    run(discovers,clippings,offline_collection,race,defensive,full_batch,geometry)
