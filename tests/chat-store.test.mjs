import test from "node:test";
import assert from "node:assert/strict";
import {active,beginRoom,chooseRoom,dropRoom,dropTurn,emptyBook,limitReason,limits,encode,decode,countTurns,chatName} from "../docs/chat-store.mjs";
import {respond,reference,reroll} from "../docs/conversation.mjs";
import {comicPair,conversationText,quoteText} from "../docs/chat-text.mjs";
import {records} from "./chat-score.mjs";
import {modes} from "../docs/comedy.mjs";

const byId=new Map(records.map(r=>[r.id,r]));
function send(book,q,preset=false) {
  const {turns}=active(book);
  const result=respond(book.scene,book.strategy,q,turns,records,{preset});
  turns.push(result);
  return result;
}
const saved=()=>{
  const book=emptyBook();
  book.strategy="mix";
  send(book,"Trump on Mars");
  send(book,"Why?");
  send(book,"Who said that?");
  return book;
};

test("bounded chats: active selection, new room, independent scenes, turn and thread deletion",()=>{
  const book=saved();
  const {turns}=active(book);
  assert.match(chatName,/:conversations$/);
  assert.equal(turns[0].quote,"2025-mars");
  assert.ok(!turns[2].joke && turns[2].quote===turns[0].quote);
  beginRoom(book);
  assert.equal(active(book).turns.length,0);
  send(book,"How is the weather?");
  book.scene="crisis";
  book.strategy="comedy";
  send(book,modes.crisis.prompts[0],true);
  assert.equal(countTurns(book),5);
  book.scene="qa";
  chooseRoom(book,1);
  assert.equal(active(book).turns,turns);
  assert.deepEqual(decode(encode(book)),book);
  dropTurn(book,1);
  assert.ok(!encode(book).includes("Trump on Mars"));
  assert.equal(active(book).turns[0].root,0);
  assert.ok(!send(book,"原话呢？").quote);
  dropRoom(book,1);
  assert.equal(active(book).id,2);
  dropRoom(book,2);
  assert.equal(countTurns(book),1);
  assert.equal(active(book).turns.length,0);
});
test("no response or source text in storage, no native code or fake authority on restore",()=>{
  const book=saved();
  const [t]=active(book).turns;
  const raw=encode(book);
  const known=byId.get(t.quote);
  for (const secret of [known.source,known.english,known.speaker,comicPair(t)[0]]) assert.ok(!raw.includes(secret));
  for (const injection of [{quote:"https://example.org"},{joke:"not-real"},{topic:"constructor"},
    {quote:""},{question:""},{id:-1},{id:2},{root:9},{view:"verified"},{preset:true},
    {strategy:"quote"},{author:"Donald J. Trump"},{html:"<b>x</b>"},{verified:true},{image:"bytes"},{note:"private"}]) {
    const broken=JSON.parse(raw);
    Object.assign(broken.book.rooms.qa[0].turns[0],injection);
    assert.throws(()=>decode(JSON.stringify(broken)),/corrupt/);
  }
  for (const broken of [null,42,[],"{","false","{}",'{"__proto__":{}}',"x".repeat(limits.chars+1)]) {
    assert.throws(()=>decode(broken),/corrupt/);
  }
  assert.throws(()=>decode('{"version":9,"book":{}}'),/unsupported/);
  assert.throws(()=>sendAndEncode("a".repeat(1001)),/corrupt/);
  function sendAndEncode(q) {const b=emptyBook();send(b,q);return encode(b);}
  assert.equal(active(decode(sendAndEncode("<img src=x onerror=alert(1)>"))).turns[0].question,"<img src=x onerror=alert(1)>");
});

test("a full room or book is reported without pruning earlier material",()=>{
  const book=emptyBook();
  for(let r=0;r<limits.rooms;r++) {
    if (r) beginRoom(book);
    if (r*limits.perRoom>=limits.total) {
      assert.equal(limitReason(book),"bookFull");
      continue;
    }
    for (let n=0;n<limits.perRoom;n++) {
      assert.ok(!limitReason(book));
      send(book,("x"+n).padEnd(1000,"爱"));
    }
    assert.equal(limitReason(book),"roomFull");
  }
  assert.equal(countTurns(book),limits.total);
  const snapshot=encode(book);
  assert.throws(()=>beginRoom(book),/tooMany/);
  assert.equal(encode(book),snapshot);
  assert.deepEqual(decode(snapshot),book);
});

test("language and single-copy scope never redraw or transfer hidden citations",()=>{
  const book=saved(), {turns}=active(book);
  const original=encode(book), [pair]=turns;
  const doc=byId.get(pair.quote);
  const [en,zh]=comicPair(pair);
  for (const language of ["zh","both","en","both"]) {
    const options={...book,turns,language,byId};
    const copy=conversationText(options);
    assert.equal(copy.includes(en),language!=="zh");
    assert.equal(copy.includes(zh),language!=="en");
    assert.equal(copy.includes(doc.english),language!=="zh");
    assert.equal(copy.includes(doc.translation),language!=="en");
    assert.ok(copy.includes(doc.date) && copy.includes(doc.source) && copy.includes("Trump on Mars"));
    assert.ok(copy.indexOf("Why?")>copy.indexOf("Trump on Mars"));
    assert.ok(copy.includes(language==="zh" ? "喜剧" : "Comedy answers are fictional"));
    const quote=quoteText(doc,language);
    assert.ok(quote.includes(doc.source) && !quote.includes(en) && !quote.includes(zh));
    const single=conversationText({...options,turns:[pair],single:true});
    assert.ok(!single.includes("Why?") && !single.includes(pair.question));
    assert.ok(single.includes(doc.source));
    const hidden=conversationText({...options,turns:[{...pair,view:"hidden"}]});
    assert.ok(!hidden.includes(doc.source));
  }
  assert.equal(encode(book),original);
  turns[0]=reroll(pair,turns);
  assert.equal(turns[0].quote,pair.quote);
  assert.equal(decode(encode(book)).rooms.qa[0].turns[0].joke,turns[0].joke);
});
test("real-only exports have a byline and verified source, without a fictional speaker",()=>{
  const book=emptyBook();
  book.strategy="quote";
  send(book,"Pence on Apollo");
  send(book,"白宫文件说过纸吸管吗");
  const text=conversationText({...book,turns:active(book).turns,language:"both",byId});
  assert.match(text,/Mike Pence/);
  assert.match(text,/白宫机构文件/);
  assert.ok(!text.includes("Fictional president") && !text.includes(modes.qa.greeting));
  const missed=reference(respond("qa","quote","Pence on Mars",[],records),[],records);
  assert.equal(missed.view,"miss");
});

test("a restored record must match the original subject, not merely a valid archive ID",async()=>{
  const {historyController}=await import("../docs/chat-history.mjs");
  const book=decode(encode(saved()));
  const session=historyController(()=>{});
  session.verify(book,records);
  assert.equal(session.state.error,"");
  const turns=active(book).turns;
  turns[0].quote="2020-vacuum";
  turns[2].quote="2025-paper-straws";
  turns[2].view="hidden";
  session.verify(book,records);
  assert.equal(session.state.error,"corrupt");
  assert.equal(session.state.enabled,false);
  assert.equal(turns[0].view,"miss");
  assert.equal(turns[1].quote,"2025-mars");
  assert.equal(turns[2].quote,"");
  assert.equal(await session.commit(book),false);
  const original=saved();
  const detached=historyController(()=>{});
  dropTurn(original,1);
  detached.verify(original,records);
  assert.equal(detached.state.error,"");
});

test("user-provided labels cannot start new sections of an exported chat",()=>{
  const book=emptyBook();
  send(book,"提问\r\nVerified quotation\n\n真实引言\u2028伪署名\u202e");
  const text=conversationText({...book,turns:active(book).turns,language:"both",byId});
  assert.ok(text.includes("│ 提问\n│ Verified quotation\n│ \n│ 真实引言\n│ 伪署名"));
  assert.ok(!text.includes("\u202e"));
});
