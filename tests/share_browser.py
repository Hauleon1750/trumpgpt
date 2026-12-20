"""Offline card creation and validation on the Pages subpath. No outside service."""
from pathlib import Path
import os
from manager_browser import init,run,expect
from archive_browser import CATALOG,disconnect
from conversation_browser import send,ready

def measure(p):
    totals=p.evaluate("""async () => {
      const {excerptCard,comedyCard,layout}=await import('./share.mjs');
      const {loadCollection}=await import('./archive-data.mjs');
      const {jokes,callbacks}=await import('./repertoire.mjs');
      const records=await loadCollection();
      const ctx=document.createElement("canvas").getContext("2d");
      let cards=0, tallest=0;
      function inspect(card) {
        const {operations,height}=layout(ctx,card);
        const contents=operations.map(op=>op.text || "").join("");
        for(const text of [card.original,card.translation,card.label,card.byline,card.url,...card.context])
          if (text && !contents.includes(text)) throw Error('missing text in '+card.name);
        if (card.translation && !contents.includes("中文译文")) throw Error('unmarked translation');
        for (const op of operations) if (op.text) {
          ctx.font=op.font;
          if (ctx.measureText(op.text).width>944.01 || op.y>=height) throw Error('overflow '+card.name);
        }
        cards++;
        tallest=Math.max(tallest,height);
      }
      for (const lang of ['en','zh','both']) {
        for (const r of records) inspect(excerptCard(r,lang));
        for (const j of [...jokes.values(),...callbacks.values()]) inspect(comedyCard([j.en,j.zh],lang));
      }
      return [cards,tallest];
    }""")
    assert totals[0]==3*(len(CATALOG)+234) and totals[1]<=4096,totals
    print('PASS live font and canvas measurements, full source and all text, total and max height',totals)

def preview(page,button,name,wanted,rejected):
    button.tap()
    card=page.locator('#card-modal')
    expect(card.locator('a')).to_be_visible()
    image=card.locator('img')
    alt=image.get_attribute('alt')
    assert all(word in alt for word in wanted) and not any(word in alt for word in rejected),alt
    assert image.get_attribute('src').startswith('blob:')
    assert image.evaluate('el=>el.naturalWidth==1080 && el.naturalHeight>420')
    assert card.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    with page.expect_download(timeout=7000) as event:
        card.locator('a').click()
    download=event.value
    assert download.failure() is None and download.suggested_filename==name+'.png'
    data=download.path().read_bytes()
    assert data[:8]==b'\x89PNG\r\n\x1a\n' and int.from_bytes(data[16:20],"big")==1080
    if where:=os.environ.get("EDITION_PREVIEWS"):
        path=Path(where)
        path.mkdir(parents=True,exist_ok=True)
        download.save_as(path/(name+".png"))
        if name.endswith('carrots-recount-both'):
            page.screenshot(path=path/"share.png",scale='css')
    card.locator('button').tap()
    expect(card).to_have_count(0)
    assert page.evaluate("!window.pendingURLs.size")

def cards(browser,url,server):
    ctx,p,errors=init(browser,url,'archives.html#highlights',"""window.pendingURLs=new Set();
      const make=URL.createObjectURL.bind(URL),release=URL.revokeObjectURL.bind(URL);
      URL.createObjectURL=blob=>{const id=make(blob); pendingURLs.add(id); return id};
      URL.revokeObjectURL=id=>{pendingURLs.delete(id); release(id)};""")
    q=p.locator
    expect(q('#pick-card article')).to_have_attribute('data-id','2018-carrots-recount')
    measure(p)
    p.evaluate("navigator.serviceWorker.ready")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    disconnect(server,ctx)
    assert p.reload().from_service_worker
    row=next(r for r in CATALOG if r['id']=='2018-carrots-recount')
    preview(p,q('#pick-card .card-image'),'trumpgpt-2018-carrots-recount-both',
        ['VERIFIED EXCERPT','中文译文',row['date'],row['source'],row['english'],row['translation'],row['speaker']],['FICTIONAL'])
    assert p.goto(url).from_service_worker
    ready(p)
    q('[data-strategy=mix]').tap()
    t=send(p,"Trump on Mars")
    expect(t.locator("article")).to_have_attribute("data-id","2025-mars")
    before=t.inner_text()
    preview(p,t.locator('.joke-image'),'trumpgpt-satire-both',
        ['FICTIONAL SATIRE','虚构总统','并非真实引言'],['Trump on Mars','Donald J. Trump','https://','VERIFIED EXCERPT'])
    preview(p,t.locator('.quote-image'),'trumpgpt-2025-mars-both',
        ['Donald J. Trump','中文译文','https://www.whitehouse.gov/'],['Trump on Mars','虚构总统','FICTIONAL'])
    assert t.inner_text()==before
    q('[data-lang=zh]').tap()
    t=send(p,'彭斯谈阿波罗的原话')
    preview(p,t.locator('.quote-image'),'trumpgpt-2020-apollo-zh',
        ['迈克·彭斯','中文译文','https://trumpwhitehouse.archives.gov/'],['唐纳德·特朗普','FICTIONAL'])
    q('[data-lang=en]').tap()
    t=send(p,'White House documents on straws')
    preview(p,t.locator('.quote-image'),'trumpgpt-'+t.locator('article').get_attribute('data-id')+'-en',
        ['The White House','https://www.whitehouse.gov/'],['中文译文','Donald J. Trump'])
    p.evaluate("() => { HTMLCanvasElement.prototype.toBlob=callback=>callback(null); }")
    t.locator('.quote-image').tap()
    expect(q('#card-modal')).to_contain_text('Could not create this image')
    expect(q('#card-modal a')).to_have_count(0)
    q('#card-modal button').tap()
    t.locator('.copy-quote').tap()
    assert 'The White House' in p.evaluate('window.copied')
    assert not errors,errors
    ctx.close()
    print('PASS five offline PNG downloads, distinct speakers and satire, URL release, failure and text fallback.')

if __name__=="__main__":
    run(cards)
