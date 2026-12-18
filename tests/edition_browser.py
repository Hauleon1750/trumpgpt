"""Scripted, isolated browser checks for the edition. No claim of physical iOS coverage."""
import os
from pathlib import Path
from archive_browser import disconnect,MINI
from manager_browser import init,run,expect,layout,opened
from conversation_browser import ready,send

SIZES=[(320,568),(375,812),(390,844),(430,932),(768,1024),(1024,812)]

def settle(page):
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")

def shot(page,name):
    if where:=os.environ.get("EDITION_PREVIEWS"):
        path=Path(where)
        path.mkdir(parents=True,exist_ok=True)
        settle(page)
        page.screenshot(path=path/(name+".png"),scale="css")

def brand(browser,url,server):
    ctx,p,errors=init(browser,url,"")
    ready(p)
    q=p.locator
    for w,h in SIZES:
        p.set_viewport_size(dict(width=w,height=h))
        for lang in ("en","zh","both"):
            q("[data-lang="+lang+"]").tap()
            settle(p)
            layout(p)
            # No old keyboard inset after viewport changes and no artwork over the label.
            assert p.evaluate("""() => {
              const sheet=document.querySelector('.sheet').getBoundingClientRect();
              const badge=document.querySelector('.edition-link').getBoundingClientRect();
              const title=document.querySelector('h1').getBoundingClientRect();
              return Math.abs(sheet.bottom-visualViewport.height-visualViewport.offsetTop)<2 &&
                (!badge.width || (badge.left>=title.right && badge.height>=44));
            }"""),(w,lang)
        if w in (320,375,430):shot(p,"home-"+str(w))
    p.set_viewport_size(MINI)
    settle(p)
    expect(q(".read-picks")).to_have_attribute("href","./archives.html#highlights")
    q("#install").tap()
    expect(q("#help")).to_contain_text("Open as Web App")
    expect(q("#help")).to_contain_text("主屏幕")
    q("#help .close").tap()
    p.evaluate("navigator.serviceWorker.ready")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    print("PASS responsive masthead, composer bounds, three languages and installation guide.")
    disconnect(server,ctx)
    q(".edition-link").tap()
    expect(q("h1")).to_contain_text("TrumpGPT")
    for w,h in SIZES:
        p.set_viewport_size(dict(width=w,height=h))
        for lang in ("en","zh","both"):
            q("[data-lang="+lang+"]").tap()
            settle(p)
            layout(p)
            assert p.evaluate("""() => [...document.querySelectorAll('.choices button')]
              .every(el=>el.scrollWidth<=el.clientWidth+1)"""),(w,lang)
            assert q("#privacy .en").first.is_visible()==(lang!="zh")
            assert q("#privacy .zh").first.is_visible()==(lang!="en")
            assert q(".cover p.en").is_visible()==(lang!="zh")
            assert q(".cover p.zh").is_visible()==(lang!="en")
        if w==375:shot(p,"about")
    expect(q("#privacy")).to_contain_text("unencrypted")
    expect(q("#privacy")).to_contain_text("不包含聊天和收藏")
    expect(q("#install img")).to_have_js_property("naturalWidth",180)
    q("[data-lang=zh]").tap()
    q("nav a[href$='#highlights']").tap()
    expect(q("#pick-card article")).to_have_count(1)
    expect(q("[data-lang=zh]")).to_have_attribute("aria-pressed","true")
    assert p.goto(url+"about.html#install").from_service_worker
    expect(q("#install")).to_be_in_viewport()
    q(".home").tap()
    ready(p)
    expect(q("[data-lang=zh]")).to_have_attribute("aria-pressed","true")
    assert not errors,errors
    ctx.close()
    print("PASS offline About, icon, language transfer, cross-links and return to chat.")

def check_ink(page,*selectors):
    # Sample opaque text on solid backgrounds, excluding graphics and control overlays.
    ratios=page.evaluate("""selectors=>{
      const rgb=value=>value.match(/[0-9.]+/g).map(Number);
      const light=color=>color.slice(0,3).map(c=>c/255)
        .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
        .reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],.05);
      return selectors.map(s=>{
        let node=document.querySelector(s);
        if(!node?.getClientRects().length) return [s,0];
        const fg=light(rgb(getComputedStyle(node).color));
        for(;node;node=node.parentElement){
          const bg=rgb(getComputedStyle(node).backgroundColor);
          if(bg.length===3||bg[3]===1) return [s,Math.max(fg/light(bg),light(bg)/fg)];
        }
        return [s,0];
      });
    }""",list(selectors))
    assert all(r>=4.5 for s,r in ratios),ratios

def night(browser,url,server):
    ctx,p,errors=init(browser,url,"")
    ready(p)
    p.emulate_media(color_scheme="dark")
    p.wait_for_function("getComputedStyle(document.documentElement).colorScheme==='dark'")
    for w,h in SIZES[:4]:
        p.set_viewport_size(dict(width=w,height=h))
        settle(p)
        layout(p)
        check_ink(p,".mast h1 span",".sample .en",".sample .zh",".who","#question")
    p.set_viewport_size(MINI)
    p.locator("[data-strategy=mix]").tap()
    send(p,"特朗普谈火星")
    settle(p)
    check_ink(p,".answer-header",".answer .zh",".byline",".citation-type",".context",".source-link")
    shot(p,"night-chat")
    for path in ["archives.html#highlights","manager.html","about.html"]:
        p.goto(url+path)
        if path.startswith("archives"):
            expect(p.locator("#pick-card article")).to_have_count(1)
            check_ink(p,"#pick-card .doc-type","#pick-card .translation","#pick-card .context","#pick-card .card-image")
            shot(p,"night-picks")
        elif path.startswith("manager"):
            opened(p)
            layout(p)
            check_ink(p,"#published","#new","#start")
        else:
            layout(p)
            check_ink(p,".cover p.zh","#privacy .en",".home")
    p.emulate_media(color_scheme="light")
    p.wait_for_function("getComputedStyle(document.documentElement).colorScheme!=='dark'")
    assert not errors,errors
    ctx.close()
    print("PASS dark system preference, sampled text contrast, touch bounds and return to light.")

if __name__=="__main__":
    run(brand,night)
