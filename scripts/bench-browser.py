"""Optional local lab. Never serves a repository root, credentials or private browser data."""
import argparse
import functools
import hashlib
import http.server
import json
from pathlib import Path
import shutil
import threading
import tempfile
import subprocess
from urllib.parse import urlsplit

import psutil
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
MODELS = {
    'e5': ('multilingual-e5-small', 'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193'),
    'mini': ('paraphrase-multilingual-MiniLM-L12-v2', '66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc')
}


class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def assets(root, lab, key, baseline):
    # Copy only approved public test materials. Use a disposable lab directory.
    for rel in ['scripts/retrieval-lab.mjs', 'tests/presidential-cases.json', 'review/retrieval/original.json',
                'docs/data/quotes.json']:
        shutil.copyfile(ROOT / rel, root / Path(rel).name)
    (root / 'index.html').write_text('<!doctype html><meta charset="utf-8"><title>Offline lab</title>')
    if baseline:
        (root/'quotes.json').write_bytes(subprocess.check_output(
            ['git','show','v1.6.0:docs/data/quotes.json'], cwd=ROOT))
    if key in MODELS:
        name, digest = MODELS[key]
        dest = root / 'models' / 'Xenova' / name
        (dest / 'onnx').mkdir(parents=True)
        for rel in ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx']:
            f = lab / 'models' / 'Xenova' / name / rel
            if rel.endswith('.onnx') and hashlib.sha256(f.read_bytes()).hexdigest() != digest:
                raise ValueError('Unexpected model digest')
            (dest/rel).symlink_to(f)
        (root/'dist').mkdir()
        for rel in ['transformers.min.js', 'ort-wasm-simd-threaded.jsep.wasm', 'ort-wasm-simd-threaded.jsep.mjs']:
            (root/'dist'/rel).symlink_to(lab/'package/dist'/rel)
    else:
        for f in (ROOT/'docs').glob('*.mjs'):
            if baseline:
                if f.name in {'conversation.mjs','archive-data.mjs','chat-text.mjs','dialogue.mjs','repertoire.mjs',
                              'locale.mjs','comedy.mjs','search.mjs','citation.mjs'}:
                    (root/f.name).write_bytes(subprocess.check_output(['git','show','v1.6.0:docs/'+f.name],cwd=ROOT))
            else:
                shutil.copyfile(f, root/f.name)


def rss():
    # Fresh Python launcher and a single browser per run. Sum of process RSS
    # includes some shared memory twice. It is NOT a phone heap measurement.
    total = 0
    for proc in psutil.Process().children(recursive=True):
        try:
            total += proc.memory_info().rss
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return total


def measure(browser, url, key, mode, path):
    ctx = browser.new_context(viewport={'width':375,'height':812},is_mobile=True,has_touch=True)
    outside = []
    def allow(route):
        u = route.request.url
        if u.startswith(url) or urlsplit(u).scheme in ('data','blob'):
            route.continue_()
        else:
            outside.append(urlsplit(u).hostname)
            route.abort()
    ctx.route('**/*',allow)
    p = ctx.new_page()
    p.on('pageerror', lambda exc: print('PAGE',str(exc)[:200]))
    p.on('console', lambda msg: print(msg.type, msg.text[:140]) if msg.type=='error' else None)
    p.goto(url)
    p.evaluate("async()=>{window.lab=await import('./retrieval-lab.mjs')}")
    start = rss()
    readings = [start]
    done = threading.Event()
    def sample():
        while not done.wait(.05):
            readings.append(rss())
    monitor = threading.Thread(target=sample,daemon=True)
    monitor.start()
    try:
        data=p.evaluate('([key,mode])=>lab.run(key,mode)',[key,mode])
    finally:
        done.set()
        monitor.join()
    assert not outside, outside
    data.update(browser=browser.browser_type.name,version=browser.version,
                peakRssDelta=max(readings+[rss()])-start, endRssDelta=rss()-start)
    ctx.close()
    if mode=='build':
        import array
        vectors=array.array('f',data.pop('vectors'))
        path.write_bytes(vectors.tobytes())
        print('Precompute',round(data['indexMs'],1),'ms',path.stat().st_size,'bytes',flush=True)
    else:
        print({k:v for k,v in data.items() if k not in ('results','times','resources')},flush=True)
    return data


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('engine',choices=['chromium','webkit'])
    parser.add_argument('method',choices=[*MODELS,'rules','sparse','grams'])
    parser.add_argument('work',type=Path,help='Throwaway directory outside the repository')
    parser.add_argument('--baseline',action='store_true',help='Load the V1.6.0 code and catalogue from local Git')
    args=parser.parse_args()
    lab=args.work.resolve()
    if ROOT==lab or ROOT in lab.parents:
        raise ValueError('Keep experiments out of the repository')
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        root=Path(tmp)
        assets(root,lab,args.method,args.baseline)
        handler=functools.partial(Local,directory=tmp)
        with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            url='http://127.0.0.1:%d/'%server.server_port
            key=args.method
            idx=lab/(key+'.bin')
            brand=getattr(pw,args.engine)
            exe=shutil.which('chromium') if args.engine=='chromium' else brand.executable_path
            if key in MODELS:
                if not idx.exists():
                    browser=brand.launch(executable_path=exe)
                    build=measure(browser,url,key,'build',idx)
                    (lab/(key+'-build.json')).write_text(json.dumps(build))
                    browser.close()
                shutil.copyfile(idx,root/'vectors.bin')
            browser=brand.launch(executable_path=exe)
            result=measure(browser,url,key,'score',idx)
            (lab/(key+'-'+args.engine+'.json')).write_text(json.dumps(result))
            browser.close()
            server.shutdown()


if __name__=='__main__':
    main()
