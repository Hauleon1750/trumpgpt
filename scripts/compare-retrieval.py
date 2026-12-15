"""Compare local methods against the frozen 84 single-turn questions. No model is shipped."""
import argparse
import json
from pathlib import Path
import re

ROOT=Path(__file__).resolve().parents[1]
read=lambda p: json.loads(p.read_text())
rows=read(ROOT/'review/retrieval/v16.json')
questions=read(ROOT/'tests/presidential-cases.json')
items=[(r,q[2]) for r,q in zip(rows,questions,strict=True) if r['kind']!='follow']
catalog={r['id']:r for r in read(ROOT/'docs/data/quotes.json')['records']}
trump,vice,wh="Donald J. Trump","Mike Pence","The White House"


def eligible(q,doc):
    # A lab-only gate. Product constraints live in docs/search.mjs.
    text=q.lower()
    if re.search(r'拜登|\bobama\b|\bbiden\b',text):
        return False
    year=re.search(r'\b(?:19|20)\d\d\b',text)
    if year and not doc['date'].startswith(year[0]):
        return False
    for pattern,speaker in [(r'trump|特朗普|川普',trump),(r'pence|彭斯|vice president|副总统',vice),
                            (r'white house (?:fact sheet|statement|document)|白宫.{0,9}(?:材料|文件|情况说明)',wh)]:
        if re.search(pattern,text) and doc['speaker']!=speaker:
            return False
    if re.search(r'at the white house|在白宫',text) and 'at the white house' not in doc['topics']['en']:
        return False
    if 'govinfo' in text and 'GovInfo' not in doc['platform']:
        return False
    for pattern,kind in [('prepared|预备','prepared'),('transcript|实录','speech')]:
        if re.search(pattern,text) and doc['kind']!=kind:
            return False
    return True


def measures(ids):
    outcome={'right':0,'wrong':0,'falseOnEmpty':0,'positiveHit':0,'dev':0,'check':0,
             'en':0,'zh':0,'mix':0,'paraphrase':0,'errors':[]}
    for (r,_),hit in zip(items,ids,strict=True):
        if hit==r['expected']:
            for key in ['right',r['language'],r['split']]:
                outcome[key]+=1
            outcome['paraphrase']+=r['kind']=='paraphrase'
            outcome['positiveHit']+=bool(hit)
        else:
            outcome['wrong']+=bool(hit)
            outcome['falseOnEmpty']+=bool(hit) and not r['expected']
            outcome['errors'].append([r['n'],hit])
    return outcome


def compare(lab,engine,method):
    source=read(lab/(method+'-'+engine+'.json'))
    ranking=source['results']
    raw=[k if value>0 else '' for ((k,value),*_) in ranking]
    report={'rank':measures(raw)}
    if method!='rules':
        # Estimate the cost of abstention. On the development portion only,
        # select the lowest floor strictly above every incorrect, eligible hit.
        # Never use test labels to configure the gate.
        scores=[]
        for (r,q),top in zip(items,ranking,strict=True):
            (key,sim),(_,second),*_=top
            confidence=(sim-second)/max(abs(sim),1e-9)
            score=confidence if sim>0 and eligible(q,catalog[key]) else -1
            scores.append((r,key,score))
        dev=[s for r,k,s in scores if r['split']=='dev' and not r['actual'] and k!=r['expected']]
        floor=max([0]+dev)
        guarded=[r['actual'] or (key if score>floor else '') for r,key,score in scores]
        report.update(floor=round(floor,6),hybrid=measures(guarded))
    report['resources']={k:v if type(v)!=float else round(v,3) for k,v in source.items()
                         if k not in ('times','resources','results')}
    if method in ('mini','e5'):
        report['resources']['bytes']=sum(n for path,n in source['resources']
                    if path.startswith(('/dist/','/models/','/vectors.')))
        report['resources']['indexMs']=round(read(lab/(method+'-build.json'))['indexMs'],2)
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    args=parser.parse_args()
    print(json.dumps({engine:{method:compare(args.work,engine,method) for method in
                              ('rules','sparse','grams','e5','mini')}
                      for engine in ('chromium','webkit')},separators=(',',':')))
