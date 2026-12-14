"""A continuous, synthetic 375×812 conversation. No service or production writes."""
import json
import os
from pathlib import Path
from archive_browser import CATALOG
from conversation_browser import send, ready, opted, read, clip
from manager_browser import init, expect, layout, run

# Strategy, user's words, expected topic for comedy (None for source-only),
# and expected cited ID, speaker or miss. Two languages in the same room.
STEPS=[
    ('mix','特朗普谈火星','space','2025-mars'),
    ('mix','你确定吗？','space','2025-mars'),
    ('mix','他真的说过吗？',None,'2025-mars'),
    ('mix','Any more?',None,'end'),
    ('comedy','我的 Wi-Fi 怎么又掉线了？','tech','idle'),
    ('comedy','Why though?','tech','idle'),
    ('comedy','换个话题，白宫记者会谈预算','budget','idle'),
    ('comedy','可以展开说说吗？','budget','idle'),
    ('comedy','What happens if the government shuts down?','shutdown','idle'),
    ('comedy','Seriously?','shutdown','idle'),
    ('comedy','How do we shake hands at a state dinner?','diplomacy','idle'),
    ('comedy','那国会的法案什么时候表决？','congress','idle'),
    ('comedy','Stuck in traffic again.','transit','idle'),
    ('comedy','明天早上会下雨吗？','weather','idle'),
    ('mix','Trump on golf','sport','2026-golfers'),
    ('mix','Why?','sport','2026-golfers'),
    ('quote','彭斯谈阿波罗',None,'2020-apollo'),
    ('quote','总统关于阿波罗的原话',None,'miss'),
    ('quote','白宫文件提到过纸吸管吗？',None,'The White House'),
    ('quote','再来一条',None,'The White House'),
    ('quote','再来一条',None,'end'),
    ('mix','人工智能安全','ai','2026-ai-safety'),
    ('mix','外星海豚会说法语吗？','general','miss'),
    ('comedy','A duck took my chair!','absurd','idle'),
    ('comedy','How about some coffee?','food','idle'),
    ('comedy','把椭圆办公室重新刷漆怎么样？','decor','idle'),
    ('comedy','What are you doing for Thanksgiving?','holiday','idle'),
    ('comedy','我没听懂','holiday','idle')
]
BY_ID={r['id']:r for r in CATALOG}


def capture(p,name):
    for env,scale in [('CHAT_PREVIEWS','device'),('CHAT_SMALL','css')]:
        if os.getenv(env):
            path=Path(os.environ[env])
            path.mkdir(exist_ok=True,parents=True)
            p.evaluate('document.fonts.ready.then(()=>true)')
            layout(p)
            p.screenshot(path=path/('chat-'+name+'.png'),scale=scale,caret='hide')


def journey(browser,url,server):
    # Seed the browser's draws for repeatable visuals, without changing the app itself.
    ctx,p,errors=init(browser,url,'',"""{
      let seed=216;
      Math.random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
    }""")
    l=p.locator
    ready(p)
    assert p.evaluate('[innerWidth,innerHeight,devicePixelRatio]')==[375,812,3]
    capture(p,'welcome')
    previous=None
    for index,(strategy,question,topic,evidence) in enumerate(STEPS,1):
        if strategy!=previous:
            l(f'[data-strategy={strategy}]').tap()
        previous=strategy
        t=send(p,question)
        if index==1:
            capture(p,'mixed')
            opted(p,True)
        row=json.loads(read(p))['book']['rooms']['qa'][0]['turns'][-1]
        print(index,question,row['joke'] or 'source',row['intent'],row['quote'] or row['view'])
        assert row['question']==question and row['id']==index
        assert bool(row['joke'])==bool(topic),row
        if topic:
            assert row['topic']==topic,row
            expect(t.locator('.answer-header')).to_contain_text('虚构')
        else:
            expect(t.locator('.answer')).to_have_count(0)
        if evidence in ('miss','idle','end'):
            assert row['view']==evidence,row
            expect(t.locator('article')).to_have_count(0)
        else:
            doc=BY_ID[row['quote']]
            assert evidence in (doc['id'],doc['speaker']),row
            expect(t.locator('.source-link')).to_have_attribute('href',doc['source'])
            expect(t.locator('.byline')).to_contain_text(doc['speaker'])
            expect(t.locator('blockquote')).to_have_text(doc['english'])
            expect(t.locator('.translation')).to_contain_text(doc['translation'])
        if index in (2,6,16,28):
            assert row['joke'].endswith('/reply'),row
        if index==8:
            assert row['intent']=='why'
        if index==19:
            before=read(p)
            l('[data-lang=zh]').tap()
            t.locator('article').evaluate('el=>el.scrollIntoView({block:"start"})')
            capture(p,'source')
            l('[data-lang=en]').tap()
            assert doc['english'] in clip(p,t.locator('.copy-quote'))
            l('[data-lang=both]').tap()
            assert read(p)==before
    raw=read(p)
    turns=json.loads(raw)['book']['rooms']['qa'][0]['turns']
    assert len(turns)==len(STEPS)
    assert turns[18]['quote']!=turns[19]['quote']
    final=clip(p,l('#copyBtn'))
    assert final.count("https://")==len([r for r in turns if r['quote']])
    assert 'Mike Pence' in final and 'The White House' in final and 'Fictional president' in final
    assert 'Comedy answers are fictional' in final
    l('#thread').evaluate('el=>el.scrollTop=0')
    l('#latest').tap()
    expect(l('#latest')).to_be_hidden()
    p.reload()
    ready(p)
    expect(l('.turn')).to_have_count(len(STEPS))
    assert read(p)==raw and clip(p,l('#copyBtn'))==final
    l('#new-chat').tap()
    send(p,'Can AI write a better speech?')
    send(p,'How come?')
    l('#history').tap()
    expect(l('.room')).to_have_count(2)
    capture(p,'history')
    l('.open-room').last.tap()
    expect(l('.turn')).to_have_count(len(STEPS))
    assert clip(p,l('#copyBtn'))==final
    assert not errors,errors
    ctx.close()
    print('PASS',len(STEPS),'continuous turns, language switch, named sources, wrong-role abstention, four callbacks, jump, restore and transcript equality.')


if __name__=='__main__':
    run(journey)
