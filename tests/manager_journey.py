"""Count first-use actions on a new mobile profile and optionally render sample-only previews."""
import os
from collections import Counter, defaultdict
from pathlib import Path
from playwright.sync_api import expect
from manager_browser import download, init, opened, read_db, run, upload, LINK

# All data in previews is synthetic. Never open an existing profile or follow an external link.
PREVIEWS = os.environ.get('MANAGER_PREVIEWS')


def journey(browser,url,server):
    steps = defaultdict(Counter)
    ctx,page,errors = init(browser,url,'')
    loc = page.locator

    def tap(key):
        loc(key).first.tap()
        steps[phase]['tap'] += 1

    def fill(key,value):
        loc('#'+key).fill(value)
        steps[phase]['field'] += 1

    def choose(key,value):
        loc('#'+key).select_option(value)
        steps[phase]['pick'] += 1

    def capture(name):
        if not PREVIEWS:
            return
        path = Path(PREVIEWS)
        path.mkdir(exist_ok=True,parents=True)
        page.evaluate("document.fonts.ready.then(()=>true)")
        page.screenshot(path=path/('manager-'+name+'.png'),caret='initial')

    phase = 'find'
    tap('a[href="./archives.html"]')
    tap('.manage')
    opened(page)
    capture('start')

    phase = 'capture'
    tap('#new')
    tap('#paste')
    expect(loc('#source')).to_have_value(LINK)
    tap('#save')
    expect(loc('#editor')).to_be_hidden()
    expect(loc('.record')).to_have_count(1)
    initial = read_db(page)[0]
    assert initial['source'] == LINK and initial['state'] == 'draft'

    phase = 'complete'
    tap('.record')
    fill('english','A sample excerpt for translation review.')
    fill('translation','一段供核对译文的示例。')
    tap('#attribution summary')
    fill('speaker','Demo speaker')
    fill('publisher','@example')
    fill('date','2024-10-02')
    expect(loc('#platform')).to_have_value('X')
    choose('kind','personal')
    choose('section','media')
    tap('#context-fields summary')
    fill('document-en','Demonstration note')
    fill('document-zh','演示便笺')
    fill('context-en','Synthetic example for the archive editor.')
    fill('context-zh','仅供管理中心演示。')
    fill('topics-en','example, translation')
    fill('topics-zh','示例，翻译')
    choose('state','ready')
    tap('#save')
    expect(loc('#editor')).to_be_hidden()
    expect(loc('[data-queue=ready] b')).to_have_text('1')

    phase = 'review'
    tap('[data-queue=ready]')
    tap('.tick')
    tap('#export')
    expect(loc('#outbox')).to_be_visible()
    capture('review')
    packet = download(page,'#export-review')
    steps[phase]['tap'] += 1
    assert len(packet['records']) == 1 and packet['records'][0]['id'] == initial['id']
    assert 'verification' not in packet['records'][0]

    phase = 'backup'
    tap('#close-outbox')
    # The standing backup link also exits selection mode.
    tap('#privacy a')
    expect(loc('#files')).to_be_visible()
    expect(loc('#usage')).to_contain_text('KiB')
    page.once('dialog',lambda action: action.accept())
    private = download(page,'#backup')
    steps[phase]['tap'] += 1
    steps[phase]['confirm'] += 1
    assert private['items'][0]['state'] == 'ready'
    assert not errors,errors
    ctx.close()

    phase = 'restore'
    ctx,page,errors = init(browser,url)
    loc = page.locator
    opened(page)
    tap('[data-view=files]')
    upload(page,private)
    steps[phase]['file'] += 1
    expect(loc('#preview')).to_be_visible()
    assert not read_db(page)
    tap('#apply-import')
    expect(loc('#file-status')).to_contain_text('Saved locally')
    tap('[data-view=queue]')
    expect(loc('.record')).to_have_count(1)
    page.reload()
    opened(page)
    expect(loc('.record')).to_have_count(1)
    assert loc('.catalog').bounding_box()['y'] >= loc('.masthead').bounding_box()['height']
    result = read_db(page)[0]
    assert result['state'] == 'ready' and result['id'] == initial['id']
    assert result['translation'] == '一段供核对译文的示例。'
    assert not errors,errors
    print('PASS first-use action counts', {phase:dict(count) for phase,count in steps.items()})

    if PREVIEWS:
        # Add display fixtures only after completing and measuring the actual workflow.
        # They never leave this temporary, nonpersistent browser context.
        page.evaluate("""async () => {
          const {openLibrary,save} = await import("./manager-db.mjs");
          const {localRow} = await import("./manager-data.mjs");
          const db = await openLibrary();
          const samples = [
            {source:"https://example.org/press/notes",state:"draft",platform:"Example"},
            {source:"https://example.org/archive/index",state:"needs",platform:"Example",
              english:"A second draft for the sample index.",translation:"索引示例的第二份草稿。"},
            {source:"https://example.org/archive/first",state:"pending",platform:"Example",date:"2024-10-03",
              english:"The archive opens with a blank page.",translation:"这份档案以一页空白开篇。",speaker:"Demo editor"}
          ];
          await save(db,samples.map((row,i)=>({row:localRow({...row,created:10000+i,updated:10000+i}),restore:true})));
          db.close();
        }""")
        page.reload()
        opened(page)
        expect(loc('.record')).to_have_count(4)
        capture('queue')
        loc('.masthead [data-lang=zh]').tap()
        capture('zh')
        loc('.record').first.tap()
        expect(loc('#editor')).to_be_visible()
        loc('#source').blur()
        capture('editor')
        loc('#leave').tap()
        loc('[data-view=sources]').tap()
        expect(loc('#sources')).to_be_visible()
        capture('sources')
        loc('[data-view=files]').tap()
        expect(loc('#files')).to_be_visible()
        capture('files')
        upload(page,{'records':[{'source':'https://example.org/press/notes','english':'Sample clipping.'},
                               {'source':'https://example.org/press/new','english':'A new sample record.'}]})
        expect(loc('#preview')).to_be_visible()
        capture('import')
        assert not errors,errors
        print('PASS synthetic-only manager previews')
    ctx.close()


if __name__ == '__main__':
    run(journey)
