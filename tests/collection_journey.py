"""Rehearse one real, already reviewed excerpt in a temporary pre-expansion catalogue.

The independent CLI check uses the reviewed content hash, never a trust flag from the browser.
No live platform requests, production writes, personal browser profiles or private materials.
"""
from collections import Counter, defaultdict
import json
import os
from pathlib import Path
import subprocess
import tempfile
from archive_browser import CATALOG, ROOT
from collection_browser import X, TRUTH, directory
from manager_browser import init, expect, read_db, download, layout, run

EXAMPLE=next(r for r in CATALOG if r['id']=='2026-artificial-news')
PREVIEWS=os.getenv('COLLECTION_PREVIEWS')
SHOTS=os.getenv('COLLECTION_SMALL')
BASELINE=subprocess.check_output(['git','show','v1.4.0:docs/data/quotes.json'],cwd=ROOT)
DOCUMENT={"format":"trumpgpt-directory","version":1,"channel":"govinfo","retrieved":"2026-12-13T14:20:52Z","items":[
    {"title":EXAMPLE['document']['en'],"source":EXAMPLE['source'],"stamp":"2026-10-29T20:00:00Z"}]}


def before_expansion(site):
    assert not site.is_symlink()
    (site/'data/quotes.json').write_bytes(BASELINE)


def capture(page,name):
    if not PREVIEWS and not SHOTS:
        return
    page.evaluate("document.fonts.ready.then(()=>true)")
    layout(page)
    for location,scale in [(PREVIEWS,'device'),(SHOTS,'css')]:
        if location:
            path=Path(location)
            path.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=path/('collection-'+name+'.png'),scale=scale,caret='initial')


def separate_review(packet):
    record=packet['records'][0]
    expected={k:v for k,v in EXAMPLE.items() if k not in ('id','verification')}
    assert {k:v for k,v in record.items() if k!='id'}==expected
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        (root/'review').mkdir()
        (root/'docs/data').mkdir(parents=True)
        (root/'docs/data/quotes.json').write_bytes(BASELINE)
        (root/'test.json').write_text(json.dumps(packet))
        ledger=json.loads((ROOT/'review/sources.json').read_text())
        ledger_file=root/'review/sources.json'
        ledger_file.write_text(json.dumps(ledger))
        def cli(*args,success=True):
            result=subprocess.run(['node','--input-type=module','-e',
                'import {main} from "./scripts/review.mjs"; process.stdout.write(main(process.argv.slice(2),process.argv[1]))',
                tmp,*args],cwd=ROOT,capture_output=True,text=True)
            assert (result.returncode==0)==success,result.stderr
            return result.stdout if success else result.stderr
        cli('import',str(root/'test.json'))
        assert 'candidate' in cli('list')
        assert len(json.loads(cli('build'))['records'])==60
        action=['approve',record['id'],EXAMPLE['verification']['checked']]
        assert 'Missing or changed reviewed DCPD excerpt' in cli(*action,success=False)
        # A stand-in for an editor recording the SAME independently reviewed excerpt under the
        # device's random ID. Reuse the trusted reference digest only after full field equality.
        anchors=ledger[record['source']]['excerpts']
        anchors[record['id']]=anchors.pop(EXAMPLE['id'])
        ledger_file.write_text(json.dumps(ledger))
        cli(*action)
        proposed=json.loads(cli('build'))['records']
        assert len(proposed)==61 and proposed[-1]=={**EXAMPLE,'id':record['id']}
        assert (root/'docs/data/quotes.json').read_bytes()==BASELINE
        assert 'Duplicate ID or excerpt' in cli('import',str(root/'test.json'),success=False)
        print("PASS independent receipt needed, reviewed ID exported only to staging, duplicate blocked, catalogue unchanged.")


def journey(browser,url,server):
    ctx,p,errors=init(browser,url)
    loc=p.locator
    actions=defaultdict(Counter)
    def tap(s):
        loc(s).first.tap()
        actions[phase]['tap']+=1
    def fill(key,value):
        loc('#'+key).fill(value)
        actions[phase]['field']+=1
    def select(key,value):
        loc('#'+key).select_option(value)
        actions[phase]['choice']+=1

    phase='directory'
    expect(loc('#published')).to_contain_text('60')
    tap('[data-view=collect]')
    expect(loc('#collect')).to_be_visible()
    directory(p,DOCUMENT)
    actions[phase]['file']+=1
    expect(loc('.find')).to_have_count(1)
    expect(loc('.find h3 a')).to_have_attribute('href',EXAMPLE['source'])
    assert not read_db(p)
    phase='save'
    tap('.find .primary')
    expect(loc('.collected')).to_be_disabled()
    row=read_db(p)[0]
    assert row['state']=='pending' and row['document']['en']==EXAMPLE['document']['en']
    assert not row['speaker'] and not row['publisher'] and not row['english'] and not row['date']
    phase='link-task'
    tap('[data-view=queue]')
    tap('.tick')
    tap('#export')
    expect(loc('#export-review')).to_be_disabled()
    expect(loc('#review-help')).not_to_contain_text('Record ')
    expect(loc('#outgoing strong')).to_have_text(EXAMPLE['document']['en'])
    assert loc('#outgoing').text_content().count(EXAMPLE['source'])==1
    tap('#copy-task')
    task=p.evaluate('window.copied')
    assert row['id'] in task and row['source'] in task and 'Check sources only' in task
    assert EXAMPLE['english'] not in task and EXAMPLE['date'] not in task
    phase='complete'
    tap('#close-outbox')
    tap('#cancel-selection')
    tap('.record')
    for k in ('english','translation'):
        fill(k,EXAMPLE[k])
    tap('#attribution summary')
    for k in ('speaker','publisher','date'):
        fill(k,EXAMPLE[k])
    expect(loc('#platform')).to_have_value(EXAMPLE['platform'])
    for k in ('kind','section'):
        select(k,EXAMPLE[k])
    tap('#context-fields summary')
    expect(loc('#document-en')).to_have_value(EXAMPLE['document']['en'])
    fill('document-zh',EXAMPLE['document']['zh'])
    for lang in ('en','zh'):
        fill('context-'+lang,EXAMPLE['context'][lang])
        fill('topics-'+lang,', '.join(EXAMPLE['topics'][lang]))
    select('state','ready')
    tap('#save')
    expect(loc('#editor')).to_be_hidden()
    expect(loc('[data-queue=ready] b')).to_have_text('1')
    phase='packet'
    tap('.tick')
    tap('#export')
    select('task-mode','json')
    tap('#copy-task')
    assert 'Prepare candidate JSON' in p.evaluate('window.copied')
    packet=download(p,'#export-review')
    actions[phase]['tap']+=1
    assert packet['records'][0]['id']==row['id'] and 'verification' not in packet['records'][0]
    assert not errors,errors
    ctx.close()
    separate_review(packet)
    print("PASS mobile discovery → bilingual entry → task → packet", {k:dict(v) for k,v in actions.items()})


def previews(browser,url,server):
    """Use public metadata and invented example accounts. Screens contain no real candidates."""
    ctx,p,errors=init(browser,url,'manager.html#collect')
    loc=p.locator
    expect(loc('#collect')).to_be_visible()
    expect(loc('#published')).to_contain_text('60')
    loc('.masthead [data-lang=zh]').tap()
    capture(p,'desk')
    loc('[data-view=sources]').tap()
    expect(loc('#sources')).to_be_visible()
    capture(p,'sources')
    loc('[data-view=collect]').tap()
    directory(p,DOCUMENT)
    expect(loc('.find')).to_have_count(1)
    loc('.desk-actions').evaluate("el=>scrollBy(0, el.getBoundingClientRect().top-65)")
    capture(p,'directory')
    loc('.find .primary').tap()
    expect(loc('.collected')).to_be_disabled()
    loc('#batch-tab').tap()
    p.evaluate('scrollTo(0,0)')
    loc('#clippings').fill(X+'\n'+TRUTH+'\n'+X.replace('x.com','twitter.com')+'?s=20')
    loc('#clippings').blur()
    capture(p,'paste')
    loc('#preview-clips').tap()
    expect(loc('#clip-list label')).to_have_count(3)
    capture(p,'preview')
    loc('[data-view=queue]').tap()
    expect(loc('.record')).to_have_count(1)
    loc('.tick').tap()
    loc('#export').tap()
    loc('#task-mode').select_option('excerpt')
    loc('#task-mode').blur()
    capture(p,'task')
    loc('#close-outbox').tap()
    loc('#cancel-selection').tap()
    loc('.masthead [data-lang=both]').tap()
    loc('[data-view=collect]').tap()
    loc('#discover-tab').tap()
    p.evaluate('scrollTo(0,0)')
    capture(p,'bilingual')
    assert not errors,errors
    ctx.close()
    print('PASS 375×812 previews from temporary, nonpersonal profiles.')


if __name__=='__main__':
    checks=[journey]
    if PREVIEWS or SHOTS:
        checks.append(previews)
    run(*checks,prepare=before_expansion)
