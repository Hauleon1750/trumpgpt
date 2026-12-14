"""Adverse storage and catalogue conditions on synthetic, ephemeral origins."""
import json
from conversation_browser import send, ready, opted, read, clip
from manager_browser import init, expect, confirm, run

WRITE="""async value=>{
  const {openHistory}=await import('./chat-store.mjs');
  const db=await openHistory();
  await new Promise((ok,fail)=>{
    const tx=db.transaction('history','readwrite');
    tx.objectStore('history').put(value,'opt-in');
    tx.oncomplete=()=>ok();
    tx.onabort=()=>fail(tx.error);
  });
  db.close();
}"""


def malformed(browser,url,server):
    ctx,p,errors=init(browser,url,'')
    l=p.locator
    ready(p)
    l('[data-strategy=mix]').click()
    send(p,'Trump on Mars')
    opted(p,True)
    data=json.loads(read(p))
    data['book']['rooms']['qa'][0]['turns'][0]['quote']='2020-vacuum'
    for value in [json.dumps(data),'{broken',{'html':'<script>alert(2)</script>','verified':True}]:
        p.evaluate(WRITE,value)
        p.reload()
        ready(p)
        expect(l('#history')).to_have_attribute('data-state','error')
        expect(l('article')).to_have_count(0)
        assert 'Mike Pence' not in clip(p,l('#copyBtn'))
        send(p,'Anything for lunch?')
        assert read(p)==value
        l('#history').click()
        expect(l('#storage-error')).to_contain_text('未覆盖')
        confirm(p)
        l('#clear').click()
        expect(l('#history')).to_have_attribute('data-state','off')
        assert read(p) is None
    future='{"version":99,"book":{}}'
    p.evaluate(WRITE,future)
    p.reload()
    ready(p)
    send(p,'Coffee')
    l('#history').click()
    expect(l('#storage-error')).to_contain_text('不兼容')
    expect(l('#clear')).to_contain_text('只清空当前页面')
    confirm(p)
    l('#clear').click()
    expect(l('.turn')).to_have_count(0)
    assert read(p)==future
    ctx.close()
    assert not errors,errors
    print('PASS changed article ID, broken JSON, structured-clone corruption, explicit reset and future-version preservation.')


def colliding(browser,url,server):
    ctx,p,errors=init(browser,url,'')
    ready(p)
    send(p,'First message')
    opted(p,True)
    other=ctx.new_page()
    other.set_default_timeout(5500)
    other.on('pageerror',lambda e:errors.append(str(e)))
    other.goto(url)
    ready(other)
    expect(other.locator('.turn')).to_have_count(1)
    send(p,'Second message')
    latest=read(p)
    assert 'Second message' in latest
    send(other,'Unsaved draft from stale tab')
    expect(other.locator('#history')).to_have_attribute('data-state','error')
    other.locator('#history').click()
    expect(other.locator('#storage-error')).to_contain_text('另一页面')
    confirm(other)
    other.locator('#clear').click()
    expect(other.locator('.turn')).to_have_count(0)
    assert read(other)==latest
    other.reload()
    ready(other)
    expect(other.locator('.turn')).to_have_count(2)
    opted(p,False)
    send(other,'Must not restore deleted snapshot')
    expect(other.locator('#history')).to_have_attribute('data-state','error')
    assert read(p) is None
    ctx.close()
    assert not errors,errors
    print('PASS stale tab cannot overwrite a save or revive erased history, local-only clear does not affect other tab.')


def denied(browser,url,server):
    ctx,p,errors=init(browser,url,'',"""Object.defineProperty(window,'indexedDB',{get(){
        throw new DOMException('Storage is unavailable','SecurityError');
    }});""")
    ready(p)
    expect(p.locator('#history')).to_have_attribute('data-state','error')
    send(p,'Wi-Fi')
    p.locator('#history').click()
    expect(p.locator('#save-local')).to_be_disabled()
    expect(p.locator('#storage-error')).to_contain_text('存储不可用')
    confirm(p)
    p.locator('#clear').click()
    expect(p.locator('.turn')).to_have_count(0)
    ctx.close()
    assert not errors,errors
    print('PASS denied IndexedDB allows in-memory chat and cleanup.')


def quota(browser,url,server):
    ctx,p,errors=init(browser,url,'')
    ready(p)
    send(p,'First')
    opted(p,True)
    before=read(p)
    p.evaluate("""()=>{
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args){
        const result=put.apply(this,args);
        if(this.name==='history')this.transaction.abort();
        return result;
      };
    }""")
    send(p,'Second')
    expect(p.locator('#history')).to_have_attribute('data-state','error')
    expect(p.locator('.turn')).to_have_count(2)
    assert read(p)==before
    assert 'Second' in clip(p,p.locator('#copyBtn'))
    opted(p,False)
    assert read(p) is None
    ctx.close()
    assert not errors,errors
    print('PASS simulated write abort leaves old snapshot and visible changes intact, explicit opt-out still works.')


def outage(browser,url,server):
    ctx,p,errors=init(browser,url,'',"""{
        const get=window.fetch;
        window.fetch=(path,opts)=>String(path).endsWith('/data/quotes.json') && !window.repaired ?
          Promise.reject(new TypeError('test unavailable')) : get(path,opts);
    }""")
    ready(p)
    l=p.locator
    l('[data-strategy=mix]').click()
    t=send(p,'Trump on Mars')
    expect(t.locator('.answer')).to_be_visible()
    expect(t.locator('.related-hint')).to_contain_text('暂时无法读取馆藏')
    before=t.locator('.answer').text_content()
    p.evaluate('window.repaired=true')
    t.locator('.related-toggle').click()
    expect(t.locator('article')).to_have_attribute('data-id','2025-mars')
    assert t.locator('.answer').text_content()==before
    ctx.close()
    assert not errors,errors
    print('PASS missing archive leaves offline comedy usable, manual retry recovers citation without changing the joke.')


def restore_outage(browser,url,server):
    # A missing catalogue during boot must not replace earlier choices on retry.
    ctx,p,errors=init(browser,url,'',"""{
      const get=window.fetch;
      window.fetch=(path,opts)=>String(path).endsWith('/data/quotes.json') && sessionStorage.failArchive ?
        Promise.reject(new TypeError('test outage on restore')) : get(path,opts);
    }""")
    l=p.locator
    ready(p)
    l('[data-strategy=quote]').click()
    send(p,'白宫文件谈纸吸管')
    send(p,'白宫文件谈纸吸管')
    first,second=l('article').evaluate_all('els=>els.map(el=>el.dataset.id)')
    assert first!=second
    confirm(p)
    l('.delete-turn').first.click()
    send(p,'Trump on Mars')
    opted(p,True)
    text=clip(p,l('#copyBtn'))
    before=read(p)
    p.evaluate("sessionStorage.failArchive='1'")
    p.reload()
    ready(p)
    expect(l('.related-hint')).to_have_count(2)
    assert 'https://' not in clip(p,l('#copyBtn'))
    l('.related-toggle').first.click()
    expect(l('#notice')).to_contain_text('档案馆暂不可用')
    assert read(p)==before
    p.evaluate("sessionStorage.removeItem('failArchive')")
    l('.related-toggle').first.click()
    expect(l('article').first).to_be_visible()
    ids=l('article').evaluate_all('els=>els.map(el=>el.dataset.id)')
    copy=clip(p,l('#copyBtn'))
    print('Recovered visible/source counts',ids,copy.count('https://'),'expected',[second,'2025-mars'])
    assert ids==[second,'2025-mars']
    assert copy==text and read(p)==before
    assert not errors,errors
    ctx.close()
    print('PASS retry after cold restore keeps original IDs, visible articles, transcript and snapshot.')


def clear_dom(browser,url,server):
    ctx,p,errors=init(browser,url,'')
    ready(p)
    l=p.locator
    send(p,'SYNTHETIC-CLEAR-MARKER')
    opted(p,True)
    l('#history').click()
    confirm(p)
    l('#clear').click()
    expect(l('#library')).to_be_hidden()
    assert 'SYNTHETIC-CLEAR-MARKER' not in read(p)
    expect(l('#rooms')).to_be_empty()
    assert not errors,errors
    ctx.close()
    print('PASS clearing also discards hidden room titles.')


if __name__=='__main__':
    run(malformed,colliding,denied,quota,outage,restore_outage,clear_dom)
