"""Exercise curated excerpts, scoped random navigation and citation variants on a private origin."""
from manager_browser import init,run,expect
from archive_browser import CATALOG,disconnect

BY_ID={row["id"]:row for row in CATALOG}

def picks(browser,url,server):
    ctx,p,errors=init(browser,url,"archives.html")
    q=p.locator
    expect(q("#count")).to_have_text(str(len(CATALOG)))
    q("#highlights-tab").tap()
    expect(q("#pick-position")).to_have_text("01 / 20")
    spot=q("#pick-card article")
    for w in (320,375,390,430,744,940,1280):
        p.set_viewport_size(dict(width=w,height=812))
        for lang in ("en","zh","both"):
            q("[data-lang="+lang+"]").tap()
            assert spot.get_attribute("data-id")=="2018-carrots-recount"
            assert p.evaluate("""() => document.body.scrollWidth<=innerWidth &&
              [...document.querySelectorAll('.archive-controls a,.deck-fields label,.deck-nav button,#pick-card button')]
              .every(el=>el.getBoundingClientRect().height>=44 && el.scrollWidth<=el.clientWidth+1)"""), (w,lang)
    p.set_viewport_size(dict(width=375,height=812))
    print("PASS 7 widths, 3 languages, stable ID and controls.")
    q("#pick-next").tap()
    expect(spot).to_have_attribute("data-id","2026-fifth-favorite")
    q("#pick-prev").tap()
    expect(spot).to_have_attribute("data-id","2018-carrots-recount")
    row=BY_ID[spot.get_attribute("data-id")]
    for lang in ("en","zh","both"):
        spot.locator(".copy-"+lang).tap()
        text=p.evaluate("window.copied")
        assert (row["english"] in text)==(lang!="zh") and (row["translation"] in text)==(lang!="en")
        assert ("中文译文" in text)==(lang!="en")
        assert row["date"] in text and text.count(row["source"])==1
        assert ("唐纳德·特朗普" if lang=="zh" else row["speaker"]) in text
    assert spot.locator(".source-link").get_attribute("href")==row["source"]
    q("#pick-related summary").first.tap()
    other=q("#pick-related article").first
    expect(other).to_be_visible()
    other_id=other.get_attribute("data-id")
    assert other_id!=row["id"] and other.locator(".source-link").get_attribute("href")==BY_ID[other_id]["source"]
    spot.locator(".bookmark").tap()
    q("#saved-tab").tap()
    expect(q("#results article")).to_have_attribute("data-id",row["id"])
    q("#highlights-tab").tap()
    expect(spot.locator(".bookmark")).to_have_attribute("aria-pressed","true")
    q("#pick-random").tap()
    expect(spot).not_to_have_attribute("data-id",row["id"])
    print("PASS three citation copies retain byline, date and source, related text, saved shelf and shuffle.")
    q("#pick-year").select_option("2020")
    q("#pick-section").select_option("space")
    expect(q("#pick-position")).to_have_text("01 / 02")
    expect(spot.locator(".speaker")).to_contain_text("Mike Pence")
    q("#pick-section").select_option("environment")
    expect(spot).to_have_count(0)
    expect(q("#pick-random")).to_be_disabled()
    q(".reset-picks").tap()
    expect(q("#pick-position")).to_have_text("01 / "+str(len(CATALOG)))
    q("#pick-year").select_option("2025")
    q("#pick-section").select_option("environment")
    prev=spot.get_attribute("data-id")
    for _ in range(5):
        q("#pick-random").tap()
        picked=spot.get_attribute("data-id")
        entry=BY_ID[picked]
        assert picked!=prev and entry["section"]=="environment" and entry["date"].startswith("2025")
        prev=picked
    p.evaluate("navigator.serviceWorker.ready")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    disconnect(server,ctx)
    assert p.reload().from_service_worker
    expect(spot).to_have_attribute("data-id",row["id"])
    expect(spot.locator(".bookmark")).to_have_attribute("aria-pressed","true")
    q("#pick-random").tap()
    expect(spot).not_to_have_attribute("data-id",row["id"])
    assert not errors,errors
    ctx.close()
    print("PASS year and topic intersection, empty selection, all reviewed entries, offline restart.")

if __name__=="__main__":
    run(picks)
