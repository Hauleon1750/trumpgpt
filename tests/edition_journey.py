"""One offline journey across the four edition pages with no real account or private data."""
import base64
import os
from pathlib import Path
from archive_browser import CATALOG,disconnect
from conversation_browser import send,ready,read,opted,clip
from edition_browser import settle
from manager_browser import init,run,expect,photo,download,opened,confirm,read_db,LINK,NOTE,PNG

BY_ID={r["id"]:r for r in CATALOG}

def capture(page,name):
    settle(page)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if folder:=os.getenv("EDITION_PREVIEWS"):
        path=Path(folder)
        path.mkdir(exist_ok=True,parents=True)
        page.evaluate("document.fonts.ready.then(()=>true)")
        page.screenshot(path=path/("edition-"+name+".png"),caret="hide",scale="device")

def image(page,button,contains,excludes,filename,preview=None):
    button.tap()
    modal=page.locator("#card-modal")
    expect(modal.locator("a")).to_be_visible()
    alt=modal.locator("img").get_attribute("alt")
    assert all(s in alt for s in contains),alt
    assert not any(s in alt for s in excludes),alt
    assert modal.locator("img").get_attribute("src").startswith("blob:")
    if preview: capture(page,preview)
    with page.expect_download() as event:
        modal.locator("a").tap()
    file=event.value
    assert file.failure() is None and file.suggested_filename==filename
    assert file.path().read_bytes()[:8]==b"\x89PNG\r\n\x1a\n"
    if folder:=os.getenv("EDITION_PREVIEWS"):
        file.save_as(Path(folder)/filename)
    modal.locator("button").tap()
    expect(modal).to_have_count(0)

def journey(browser,url,server):
    ctx,p,errors=init(browser,url,"")
    q=p.locator
    ready(p)
    assert p.evaluate("[innerWidth,innerHeight,devicePixelRatio]")==[375,812,3]
    assert read(p) is None
    capture(p,"home")
    p.evaluate("navigator.serviceWorker.ready")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    disconnect(server,ctx)
    q("[data-strategy=mix]").tap()
    question="特朗普谈火星"
    first=send(p,question)
    mars=BY_ID["2025-mars"]
    expect(first.locator(".related-quote")).to_have_attribute("data-id",mars["id"])
    joke=first.locator(".answer .en").text_content()
    p.emulate_media(color_scheme="dark")
    capture(p,"chat")
    image(p,first.locator(".joke-image"),[joke,"FICTIONAL SATIRE","并非真实引言"],
          [question,mars["english"],"https://","Donald J. Trump"],"trumpgpt-satire-both.png")
    p.emulate_media(color_scheme="light")
    follow=send(p,"你确定吗？")
    expect(follow.locator(".answer")).to_be_visible()
    proof=send(p,"Can I see his exact wording?")
    expect(proof.locator(".joke-image")).to_have_count(0)
    for lang in ["zh","en","both"]:
        q("[data-lang="+lang+"]").tap()
        expect(proof.locator("article")).to_have_attribute("data-id",mars["id"])
        text=clip(p,proof.locator(".copy-quote"))
        assert mars["date"] in text and mars["source"] in text and joke not in text
        assert (mars["english"] in text)==(lang!="zh")
        assert (mars["translation"] in text)==(lang!="en")
    expect(first.locator(".answer .en")).to_have_text(joke)
    opted(p,True)
    stored=read(p)
    assert stored.count(mars["id"])==3
    print("PASS offline mixed answer, callback, exact wording, three languages and independent satire PNG.")

    q('.links a[href="./archives.html"]').tap()
    expect(q("#count")).to_have_text(str(len(CATALOG)))
    q("#highlights-tab").tap()
    spot=q("#pick-card article")
    carrots=BY_ID["2018-carrots-recount"]
    expect(spot).to_have_attribute("data-id",carrots["id"])
    p.evaluate("window.scrollTo(0,0)")
    capture(p,"highlights")
    spot.locator(".bookmark").tap()
    expect(spot.locator(".bookmark")).to_have_attribute("aria-pressed","true")
    assert carrots["source"] in clip(p,spot.locator(".copy-both"))
    image(p,spot.locator(".card-image"),
          [carrots[k] for k in ("english","translation","speaker","date","source")]+["中文译文","真实引言"],
          [question,joke,NOTE,"FICTIONAL"],"trumpgpt-2018-carrots-recount-both.png","share")
    q("#pick-year").select_option("2020")
    q("#pick-section").select_option("space")
    expect(spot.locator(".speaker")).to_contain_text("Mike Pence")
    expect(q("#pick-position")).to_have_text("01 / 02")
    credit=clip(p,spot.locator(".copy-zh"))
    assert "迈克·彭斯" in credit and "特朗普" not in credit and "中文译文" in credit
    q("#pick-random").tap()
    expect(spot).to_have_attribute("data-id","2020-entire-branch")
    q("#pick-related summary").first.tap()
    expect(q("#pick-related article").first).to_be_visible()
    q("#saved-tab").tap()
    expect(q("#results article")).to_have_attribute("data-id",carrots["id"])
    print("PASS sourced bilingual PNG, saved excerpt, filtered shuffle, related reading and correct Pence byline.")

    q(".manage").tap()
    opened(p)
    q("#new").tap()
    q("#paste").tap()
    expect(q("#source")).to_have_value(LINK)
    photo(p)
    expect(q("#photo")).to_be_visible()
    q("#context-fields summary").tap()
    q("#note").fill(NOTE)
    q("#save").tap()
    expect(q(".record")).to_have_count(1)
    assert read_db(p)[0]["image"]==len(PNG)
    q("[data-view=files]").tap()
    confirm(p)
    backup=download(p,"#backup")
    data=backup["items"][0]
    assert data["note"]==NOTE and base64.b64decode(data["image"]["data"])==PNG
    assert question not in str(backup) and carrots["id"] not in str(backup)
    assert p.goto(url+"about.html").status==200
    expect(q("#privacy")).to_contain_text("本机数据及候选备份未经加密")
    capture(p,"about")
    p.close()

    # Fresh tab, same throwaway profile. The origin remains shut down.
    p=ctx.new_page()
    p.set_default_timeout(6000)
    p.on("pageerror",lambda err:errors.append(str(err)))
    assert p.goto(url).status==200
    ready(p)
    assert read(p)==stored
    expect(p.locator(".turn article")).to_have_count(3)
    expect(p.locator(".turn").first.locator(".answer .en")).to_have_text(joke)
    p.goto(url+"archives.html#saved")
    expect(p.locator("#results article")).to_have_attribute("data-id",carrots["id"])
    p.locator("#browse-tab").tap()
    expect(p.locator("#count")).to_have_text(str(len(CATALOG)))
    p.locator("#search").fill(NOTE)
    expect(p.locator("#results article")).to_have_count(0)
    p.goto(url+"manager.html")
    opened(p)
    assert read_db(p)[0]["note"]==NOTE
    assert not errors,errors
    ctx.close()
    print("PASS private draft with photo, separate backup, offline About and cold tab restore without site requests.")

if __name__=="__main__":
    run(journey)
