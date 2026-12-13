"""Exercise real browser transactions on a throw-away localhost origin."""
import functools
import http.server
import os
import shutil
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from archive_browser import Handler, MOBILE, ROOT


def run(*checks):
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
        served = Path(directory)/'trumpgpt'
        served.symlink_to(ROOT/'docs',target_is_directory=True)
        handler = functools.partial(Handler,directory=directory)
        if os.environ.get('ARCHIVE_BROWSER') == 'webkit':
            browser = playwright.webkit.launch(executable_path=playwright.webkit.executable_path)
        else:
            browser = playwright.chromium.launch(executable_path=shutil.which('chromium'))
        print('Engine',browser.browser_type.name,browser.version)
        for check in checks:
            with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try:
                    check(browser,f'http://127.0.0.1:{server.server_port}/trumpgpt/',server)
                finally:
                    server.shutdown()
        browser.close()


def transactions(browser,url,server):
    ctx = browser.new_context(**MOBILE)
    page = ctx.new_page()
    page.goto(url+'archives.html')
    result = page.evaluate("""async () => {
      const {dbName,openLibrary,list,save} = await import("./manager-db.mjs");
      const {localRow} = await import("./manager-data.mjs");
      const old = {id:"old-id",source:"https://example.org/seed",note:"local marker"};
      await new Promise((resolve,reject) => {
        const req = indexedDB.open(dbName,1);
        req.onupgradeneeded = () => req.result.createObjectStore("candidates",{keyPath:"id"}).add(old);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {req.result.close();resolve()};
      });
      const a = await openLibrary(), b = await openLibrary();
      const [migrated] = await list(a);
      const simultaneous = await Promise.allSettled(["first","second"].map((note,i) =>
        save(i ? a : b,[{row:{...migrated,note},base:1}])));
      const interim = await list(a);
      const fail = async changes => {
        try { await save(b,changes); return "did not reject"; }
        catch (e) { return e.message; }
      };
      const fresh = localRow({source:"https://example.org/new"});
      const conflict = await fail([{row:fresh},{row:migrated,base:1}]);
      const duplicate = await fail([{row:{...migrated,id:"other-id"}}]);
      const capacity = await fail(Array.from({length:500},(_,i) => ({
        row:localRow({source:"https://example.org/"+i})})));
      const after = await list(b);
      a.close(); b.close();
      return {dbName,migrated,states:simultaneous.map(s=>s.status).sort(),interim,after,conflict,duplicate,capacity};
    }""")
    assert 'trumpgpt%2F' in result['dbName']
    assert result['migrated']['state'] == 'draft' and result['migrated']['note'] == 'local marker'
    assert result['migrated']['revision'] == 1
    assert result['states'] == ['fulfilled','rejected']
    assert result['after'] == result['interim'] and len(result['after']) == 1
    assert result['after'][0]['revision'] == 2
    assert result['conflict'] == 'conflict' and result['duplicate'] == 'similar' and result['capacity'] == 'capacity'
    ctx.close()
    print("PASS text-only IndexedDB migration, two writers, stale updates, duplicates and atomic capacity rollback.")


if __name__ == '__main__':
    run(transactions)
