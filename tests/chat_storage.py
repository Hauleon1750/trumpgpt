"""Use isolated Pages subpaths, a synthetic conversation and two live DB handles."""
from manager_storage import run, MOBILE


def transactions(browser, url, server):
    ctx = browser.new_context(**MOBILE)
    page = ctx.new_page()
    page.goto(url+'archives.html')
    check = page.evaluate("""async () => {
      const {openHistory,chatName,emptyBook,active,encode,decode,readHistory,writeHistory,eraseHistory} = await import('./chat-store.mjs');
      const {respond} = await import('./conversation.mjs');
      const {dbName} = await import('./manager-db.mjs');
      const first=await openHistory(), second=await openHistory();
      const before=await readHistory(first);
      const book=emptyBook();
      active(book).turns.push(respond('qa','comedy','private synthetic question',[],[]));
      const original=await writeHistory(first,before,book);
      const earlier=await readHistory(second);
      book.strategy='quote';
      const current=await writeHistory(first,original,book);
      let stale=false, resurrected=false;
      try { await writeHistory(second,earlier,emptyBook()); }
      catch(e) { stale=e.message==='conflict'; }
      const check=await readHistory(second);
      await eraseHistory(second,current);
      try { await writeHistory(first,current,book); resurrected=true; }
      catch(e) { if(e.message!=='conflict')throw e; }
      const after=await readHistory(first);
      first.close();
      second.close();
      return [chatName!==dbName,before===undefined,original===earlier,stale,current===check,
        encode(decode(check))===check,!resurrected,after===undefined];
    }""")
    assert check==[True]*8,check
    ctx.close()
    print("PASS two real IndexedDB connections, stale update aborted, no resurrection after opt-out.")


if __name__=='__main__':
    run(transactions)
