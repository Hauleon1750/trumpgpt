"""Local mobile conversation regression with synthetic data and a clipboard stub."""
from archive_browser import CATALOG, disconnect
from manager_browser import init, expect, layout, confirm, run

MARS=next(r for r in CATALOG if r['id']=='2025-mars')


def send(p,q):
    before=p.locator('.turn').count()
    p.locator('#question').fill(q)
    p.locator('.send').tap()
    expect(p.locator('.turn')).to_have_count(before+1)
    expect(p.locator('#question')).to_have_value('')
    return p.locator('.turn').nth(before)


def ready(p):
    expect(p.locator('#prompts button')).to_have_count(3)
    expect(p.locator('#question')).to_be_enabled()


def opted(p,enable):
    p.locator('#history').click()
    confirm(p)
    p.locator('#save-local').click()
    expect(p.locator('#library')).to_be_hidden()
    expect(p.locator('#history')).to_have_attribute('data-state','on' if enable else 'off')


def read(p):
    return p.evaluate("""async () => {
        const {openHistory,readHistory}=await import('./chat-store.mjs');
        const db=await openHistory();
        const raw=await readHistory(db);
        db.close();
        return raw ?? null;
    }""")


def clip(p,btn):
    p.evaluate('window.copied=null')
    btn.click()
    copied=p.evaluate('window.copied')
    assert copied
    return copied


def answers(browser,url,server):
    ctx,p,errors=init(browser,url,'')
    l=p.locator
    ready(p)
    assert read(p) is None
    first=send(p,'Turkey pardons')
    expect(first.locator('.answer-header')).to_contain_text('虚构')
    expect(first.locator('article')).to_have_count(0)
    first.locator('.related-toggle').tap()
    expect(first.locator('.byline')).to_contain_text('Donald J. Trump')
    first.locator('.related-toggle').tap()
    assert 'https:' not in clip(p,l('#copyBtn'))
    l('[data-strategy=mix]').click()
    mars=send(p,'特朗普谈火星')
    card=mars.locator('article')
    expect(card).to_have_attribute('data-id',MARS['id'])
    expect(card.locator('.byline')).to_contain_text(MARS['date'])
    expect(card.locator('.source-link')).to_have_attribute('href',MARS['source'])
    expect(card.locator('.source-link')).to_have_attribute('rel','noopener noreferrer')
    expect(card.locator('.context')).to_contain_text(MARS['context']['en'])
    expect(card.locator('.citation-type')).to_contain_text('讲话实录')
    a=mars.locator('.answer')
    en=a.locator('.en').text_content()
    zh=a.locator('.zh').text_content()
    for lang in ['zh','en','both']:
        l(f'[data-lang={lang}]').click()
        expect(card).to_have_attribute('data-id',MARS['id'])
        assert (en in a.text_content())==(lang!='zh')
        assert (zh in a.text_content())==(lang!='en')
        single=clip(p,mars.locator('.copy-answer'))
        quote=clip(p,card.locator('.copy-quote'))
        whole=clip(p,l('#copyBtn'))
        assert 'Turkey pardons' in whole and 'Turkey pardons' not in single
        assert '特朗普谈火星' not in single and whole.index('Turkey pardons')<whole.index('特朗普谈火星')
        for txt in [single,quote,whole]:
            assert txt.count(MARS['source'])==1 and MARS['date'] in txt
            for key,show in [('english',lang!='zh'),('translation',lang!='en'),('speaker',lang!='zh')]:
                assert (MARS[key] in txt)==show
            if txt==quote:
                assert en not in txt and zh not in txt
            else:
                assert (en in txt)==(lang!='zh') and (zh in txt)==(lang!='en')
                assert ('喜剧回答均为虚构' if lang=='zh' else 'Comedy answers are fictional') in txt
    mars.locator('.reroll').click()
    assert en not in a.text_content()
    expect(card).to_have_attribute('data-id',MARS['id'])
    mars.locator('.related-toggle').click()
    assert MARS['source'] not in clip(p,mars.locator('.copy-answer'))
    mars.locator('.related-toggle').click()
    expect(card).to_have_attribute('data-id',MARS['id'])
    evidence=send(p,'他真的说过吗？')
    expect(evidence.locator('.answer')).to_have_count(0)
    expect(evidence.locator('article')).to_have_attribute('data-id',MARS['id'])
    miss=send(p,'彭斯关于火星的原话')
    expect(miss.locator('article,.answer')).to_have_count(0)
    expect(miss.locator('.related-hint')).to_contain_text('没有相关')
    l('[data-strategy=quote]').click()
    pence=send(p,'Pence on Apollo')
    expect(pence.locator('.byline')).to_contain_text('Mike Pence')
    expect(pence.locator('.answer,.reroll')).to_have_count(0)
    institution=send(p,'白宫文件谈纸吸管')
    expect(institution.locator('.byline')).to_contain_text('The White House')
    assert 'Trump' not in institution.locator('.byline').inner_text()
    expect(institution.locator('.citation-type')).to_contain_text('白宫机构文件')
    assert read(p) is None
    p.reload()
    ready(p)
    expect(l('.turn')).to_have_count(0)
    assert not errors,errors
    ctx.close()
    print('PASS three strategies, evidence priority, speaker separation, hide/reveal, redraw and localized copies.')


def offline(browser,url,server):
    ctx,p,errors=init(browser,url,'')
    l=p.locator
    ready(p)
    l('[data-strategy=mix]').click()
    l('[data-lang=zh]').click()
    a=send(p,'特朗普谈火星')
    en=a.locator('.answer').text_content()
    l('#question').fill('未发送草稿')
    l('[data-mode=press]').click()
    expect(l('.turn')).to_have_count(0)
    send(p,'记者会')
    l('[data-mode=crisis]').click()
    send(p,'AI safety')
    l('[data-mode=qa]').click()
    expect(l('#question')).to_have_value('未发送草稿')
    assert read(p) is None
    l('#history').click()
    expect(l('#storage-info')).to_contain_text('草稿')
    warnings=[]
    def cancel_save(dialog):
        warnings.append(dialog.message)
        dialog.dismiss()
    p.once('dialog',cancel_save)
    l('#save-local').click()
    assert len(warnings)==1 and '未加密' in warnings[0]
    assert read(p) is None
    l('#library .close').click()
    opted(p,True)
    raw=read(p)
    assert '未发送草稿' not in raw and '记者会' in raw and 'AI safety' in raw and en not in raw
    p.evaluate("""async () => {
        const sw=navigator.serviceWorker;
        await sw.ready;
        if(!sw.controller)await new Promise(ok=>sw.addEventListener('controllerchange',ok,{once:true}));
    }""")
    disconnect(server,ctx)
    p.goto('about:blank')
    assert p.goto(url+'?launch=offline').from_service_worker
    ready(p)
    expect(l('#question')).to_have_value('')
    expect(l('#history')).to_have_attribute('data-state','on')
    expect(l('.turn .answer')).to_have_text(en)
    expect(l('.turn .related-quote')).to_have_attribute('data-id','2025-mars')
    expect(l('[data-strategy=mix]')).to_have_attribute('aria-pressed','true')
    expect(l('[data-lang=zh]')).to_have_attribute('aria-pressed','true')
    again=send(p,'原话呢？')
    expect(again.locator('article')).to_have_attribute('data-id','2025-mars')
    l('#new-chat').click()
    expect(l('.turn')).to_have_count(0)
    send(p,'彭斯谈真空')
    l('#history').click()
    expect(l('.room')).to_have_count(2)
    l('.open-room').last.click()
    expect(l('.turn')).to_have_count(2)
    confirm(p,False)
    l('.delete-turn').first.click()
    expect(l('.turn')).to_have_count(2)
    confirm(p)
    l('.delete-turn').last.click()
    expect(l('.turn')).to_have_count(1)
    l('#history').click()
    confirm(p)
    l('.delete-chat').last.click()
    expect(l('.room')).to_have_count(1)
    l('#library .close').click()
    assert '彭斯谈真空' not in read(p)
    l('[data-mode=crisis]').click()
    expect(l('.question')).to_have_text('AI safety')
    l('[data-mode=press]').click()
    expect(l('.question')).to_have_text('记者会')
    l('#history').click()
    confirm(p,False)
    l('#clear').click()
    expect(l('.room')).to_have_count(1)
    assert '特朗普谈火星' in read(p)
    confirm(p)
    l('#clear').click()
    expect(l('#library')).to_be_hidden()
    assert all(q not in read(p) for q in ['特朗普谈火星','AI safety','记者会'])
    for scene in ['qa','press','crisis']:
        l(f'[data-mode={scene}]').click()
        expect(l('.turn')).to_have_count(0)
    send(p,'面包')
    opted(p,False)
    send(p,'不保存下一轮')
    expect(l('.turn')).to_have_count(2)
    assert read(p) is None
    assert p.reload().from_service_worker
    ready(p)
    expect(l('.turn')).to_have_count(0)
    assert read(p) is None
    assert not errors,errors
    ctx.close()
    print('PASS consent and draft boundary, offline startup, previous chat, per-scene rooms, deletion, clear and opt-out.')



def geometry(browser,url,server):
    ctx,p,errors=init(browser,url,'')
    ready(p)
    l=p.locator
    field=l('#question')
    def check():
        p.evaluate("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
        layout(p)
        assert p.evaluate("""() => {
          const visible=visualViewport.height+visualViewport.offsetTop;
          return ['#thread','#composer','#question','.send'].every(sel=>{
            const r=document.querySelector(sel).getBoundingClientRect();
            return r.top>=-1 && r.height>=44 && r.bottom<=visible+1;
          });
        }"""),p.viewport_size
        assert p.evaluate("""() => {
          const el=document.querySelector('#thread');
          return el.scrollWidth<=el.clientWidth+1;
        }"""),p.viewport_size
    l('[data-strategy=mix]').click()
    l('#prompts button').nth(1).tap()
    expect(l('article')).to_have_attribute('data-id','2026-ai-safety')
    payload='<img src="https://example.org/leak" onerror="alert(1)">\n'+'长'*70+'X'*850
    t=send(p,payload)
    expect(t.locator('img,script,a,article')).to_have_count(0)
    assert t.locator('.question').text_content()==payload
    assert t.locator('.response').bounding_box()['y']<field.bounding_box()['y']
    l('#thread').evaluate('el=>el.scrollTop=0')
    expect(l('#latest')).to_be_visible()
    l('#latest').tap()
    expect(l('#latest')).to_be_hidden()
    for w,h in [(320,568),(375,812),(390,844),(430,932),(768,1024),(820,860),(1280,850)]:
        p.set_viewport_size({'width':w,'height':h})
        for lang in ['en','zh','both']:
            l(f'[data-lang={lang}]').click()
            check()
            l('#thread').evaluate('el=>el.scrollTop=0')
            check()
            expect(l('#latest')).to_be_visible()
            l('#latest').tap()
        l('#history').click()
        layout(p)
        # Each language must stay readable on its own line, including the switch state.
        for text in ('.saving > span .en','.saving > span .zh','#save-local .en','#save-local .zh'):
            one=l(text)
            expect(one).to_have_count(1)
            assert one.evaluate("""el=>{const r=document.createRange();r.selectNodeContents(el);
                return r.getBoundingClientRect().height<parseFloat(getComputedStyle(el).lineHeight)*1.45;
            }"""),(w,text)
        l('#library .close').click()
    print('PASS 320/375/390/430/768/820/1280, three languages, controls ≥44px, large user text, no injected markup.')
    p.set_viewport_size({'width':375,'height':360})
    field.fill('长草稿'*75)
    check()
    field.fill('下雨')
    n=l('.turn').count()
    field.evaluate("""el=>{
      el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      for (const [isComposing,keyCode] of [[true,13],[false,229]]) {
        const event=new KeyboardEvent('keydown',{key:'Enter',keyCode,isComposing,bubbles:true,cancelable:true});
        if(!el.dispatchEvent(event)) throw Error('Unexpected composing submission');
      }
      el.dispatchEvent(new CompositionEvent('compositionend',{data:el.value,bubbles:true}));
    }""")
    expect(l('.turn')).to_have_count(n)
    field.press('Shift+Enter')
    expect(l('.turn')).to_have_count(n)
    field.press('Enter')
    expect(l('.turn')).to_have_count(n+1)
    expect(l('.question').last).to_have_text('下雨')
    check()
    assert not errors,errors
    ctx.close()
    print('PASS reduced keyboard viewport, composing Enter/229, Shift+Enter and final submit.')


if __name__=='__main__':
    run(answers,offline,geometry)
