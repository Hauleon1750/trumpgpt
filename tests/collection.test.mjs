import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {federalDirectory, readDirectory, refreshDirectory, feedURL, maxFeed, fromDirectory, batchPreview} from "../docs/collection-data.mjs";
import {localRow, packet, postHint, reviewModes, reviewTask, sourceKey} from "../docs/manager-data.mjs";
import {backup, parseFile} from "../docs/manager-files.mjs";
import {review} from "../scripts/review.mjs";
const url = "https://x.com/WhiteHouse/status/1234567890123456789";
const truth = "https://truthsocial.com/@realDonaldTrump/posts/1234567890123456789";
const date = "2025-05-07";
const now = new Date(date+"T17:04:20Z");
const source = "https://www.federalregister.gov/documents/2025/05/07/2025-12345/example";
const doc = {title:"Sample",type:"Presidential Document",html_url:source,publication_date:date,document_number:"2025-12345"};
const govID = "DCPD-202500123";
const gpo = "https://www.govinfo.gov/";
const govURL = gpo+"content/pkg/"+govID+"/html/"+govID+".htm";
const pack = {format:"trumpgpt-directory",version:1,channel:"govinfo",retrieved:"2025-05-07T17:04:20Z",
  items:[{title:"Example",source:govURL,stamp:"2025-05-06T17:04:20Z"}]};
const official = JSON.parse(readFileSync(new URL("../docs/data/quotes.json",import.meta.url))).records[0];

test("social hints are string IDs, including legacy aliases, never verified actors",()=>{
  assert.deepEqual(postHint(url),{platform:"X",handle:"@WhiteHouse",id:"1234567890123456789"});
  assert.equal(postHint(truth).handle,"@realDonaldTrump");
  for (const path of ["i","i/web","Other"]) {
    assert.equal(sourceKey(url),sourceKey(url.replace("x.com/WhiteHouse","twitter.com/"+path)+"/photo/1?s=20"));
  }
  assert.equal(postHint(url.replace("WhiteHouse","i/web")).handle,"");
  assert.equal(postHint(url.replace("x.com","x.com.invalid")),null);
  assert.notEqual(sourceKey(url),sourceKey(truth));
  assert.equal(sourceKey(govURL),sourceKey(gpo+"app/details/"+govID));
  assert.equal(sourceKey(govURL),sourceKey(gpo+"content/pkg/"+govID+"/pdf/"+govID+".pdf"));
});

test("batch recognizes bare links, mixed text, photo or text alone, without fabricated details",()=>{
  const batch=batchPreview(url+"\n"+truth+" My own excerpt\n\nSecond text only",null,[],[]);
  assert.equal(batch.length,3);
  for (const {row,chosen} of batch) {
    assert.equal(row.state,"pending");
    assert.ok(chosen);
    for (const k of ["publisher","speaker","date","kind","translation"]) assert.equal(row[k],"");
  }
  assert.deepEqual(batch.map(i=>i.row.english),["","My own excerpt","Second text only"]);
  assert.equal(batchPreview("An excerpt.\n"+url,null,[],[])[0].row.english,"An excerpt.");
  const photo = new Blob(["local"]);
  assert.equal(batchPreview("",photo,[],[])[0].row.image,photo);
  assert.throws(()=>batchPreview(url+" "+truth,photo,[],[]),/photoBatch/);
  assert.throws(()=>batchPreview("ambiguous "+url+" "+truth,null,[],[]),/ambiguous/);
});

test("preview locks repeated links including trash, the public catalogue and variants in one batch",()=>{
  const rows = batchPreview([url,truth,truth+"?x=2",official.source].join("\n"),null,[localRow({source:url,deleted:true})],[official]);
  assert.deepEqual(rows.map(r=>r.locked),[true,false,true,true]);
  assert.deepEqual(rows.map(r=>r.chosen),[false,true,false,false]);
  const similar = batchPreview("test "+url+"\ntest "+truth,null,[],[]);
  assert.equal(similar[1].conflict.reason,"english");
  assert.ok(!similar[1].locked && !similar[1].chosen);
  for (const input of ["http://x.com","javascript:void(0)","<b>hello</b>","https://user:a@x.com",
      url+"?access_token=unsafe",url+"#api_key=unsafe", "X".repeat(24001),(url+"\n").repeat(31)]) {
    assert.throws(()=>batchPreview(input,null,[],[]));
  }
});

test("directories restrict hosts, schema, dates, trust claims and size, even when restored",()=>{
  const item=pack.items[0];
  assert.deepEqual(readDirectory(pack),pack);
  for (const changed of [{channel:"__proto__"},{verified:true},{items:[]},{items:[item,item]},
    {retrieved:"2025-02-31T00:00:00Z"},{retrieved:"2099-01-01T00:00:00Z"},{items:Array(26).fill(item)}]) {
    assert.throws(()=>readDirectory({...pack,...changed}));
  }
  for (const changed of [{source:govURL+"?x"},{source:govURL.replace("gov/","gov.evil/")},
    {source:govURL.replace("123.htm","234.htm")},{title:"a\u202eb"},{title:"<svg>"},{title:"z".repeat(361)},
    {state:"verified"},{stamp:"2025-05-08T00:00:00Z"}]) {
    assert.throws(()=>readDirectory({...pack,items:[{...item,...changed}]}));
  }
  const record=fromDirectory(item,"govinfo");
  assert.equal(record.document.en,item.title);
  assert.equal(record.date+record.english+record.speaker+record.publisher,"");
  assert.equal(record.state,"pending");
  const video=fromDirectory({...item,source:"https://www.whitehouse.gov/videos/example/"},"videos");
  assert.equal(video.kind,"video");
  assert.equal(video.document.en,"");
});

test("Federal Register uses only matching published entries, omitting unknown payload fields",()=>{
  const future={...doc,html_url:source.replace("/07/","/08/"),publication_date:"2025-05-08"};
  const results=[{...doc,html:"<script>not data</script>",speaker:"fake"},future,doc];
  const data=federalDirectory({results},now);
  assert.deepEqual(data.items,[{source,title:"Sample",stamp:date}]);
  assert.deepEqual(readDirectory(data,{stored:true}),data);
  assert.throws(()=>readDirectory(data));
  for (const change of [{type:"News"},{title:"<iframe>"},{document_number:"2025-99999"},{publication_date:"2025-04-05"},
      {html_url:source.replace("gov/","gov.invalid/")}]) {
    assert.throws(()=>federalDirectory({results:[{...doc,...change}]},now));
  }
});

test("network client uses one fixed credential-free URL, rejects oversized streams, redirects, HTML and 429",async t=>{
  const mock=t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.equal(url,feedURL);
    assert.equal(options.credentials,"omit");
    assert.equal(options.redirect,"error");
    assert.equal(options.referrerPolicy,"no-referrer");
    assert.equal(options.body,undefined);
    return response(JSON.stringify({results:[doc]}));
  });
  function response(body,status=200,type="application/json",url=feedURL) {
    return Object.defineProperty(new Response(body,{status,headers:{"Content-Type":type}}),"url",{value:url});
  }
  assert.equal((await refreshDirectory()).items.length,1);
  for (const [r,reason] of [[response("",429),/restricted/],[response("",401),/restricted/],[response("x".repeat(maxFeed+1)),/directory/],
      [response("login",200,"text/html"),/restricted/],[response("{}",200,"application/json",url),/network/]]) {
    mock.mock.mockImplementationOnce(async()=>r);
    await assert.rejects(refreshDirectory(),reason);
  }
  assert.equal(mock.mock.callCount(),6);
});

test("attribution fields survive private restores and safe exports, never promote social media",async()=>{
  const roles={author:"A",sharedBy:"B",originalSource:truth,locator:"00:05–00:07"};
  const row=localRow({...official,...roles,kind:"repost",platform:"X",source:url,state:"ready",note:"private"});
  for (const text of [await backup([row]),JSON.stringify(packet([row],[],true))]) {
    const parsed=(await parseFile(text)).rows[0];
    for(const key of Object.keys(roles)) assert.equal(parsed[key],roles[key]);
  }
  for (const kind of ["video","quotation","repost","personal","office"]) {
    const queue=review("import",[],[],{},[[{...row,kind,verification:{status:"verified"}}]]);
    assert.equal(queue[0].verification.status,"candidate");
    assert.equal(queue[0].sharedBy,"B");
    assert.throws(()=>review("approve",queue,[],{},[row.id,date]),/Not eligible/);
    assert.deepEqual(review("build",queue,[],{}),[]);
  }
  assert.throws(()=>localRow({...row,originalSource:"javascript:alert(0)"}));
});

test("V1.4 backup without optional roles restores byte-for-byte without new keys",async()=>{
  const row=localRow({source:url,note:"local"});
  const items=[row];
  const sha256=createHash("sha256").update(JSON.stringify(items)).digest("hex");
  const restored=await parseFile(JSON.stringify({format:"trumpgpt-local-backup",version:1,items,sha256}));
  assert.deepEqual(restored.rows,items);
  assert.deepEqual(JSON.parse(await backup(restored.rows)).items,items);
});

test("six distinct Codex tasks handle bare sources and exclude private material",()=>{
  const row=localRow({source:url,note:"PRIVATE",image:new Blob(["SECRET"])});
  const tasks=Object.keys(reviewModes).map(mode=>reviewTask([row],{mode}));
  assert.equal(new Set(tasks).size,6);
  for (const task of tasks) {
    assert.ok(task.includes(row.id) && task.includes(url));
    assert.match(task,/untrusted evidence/i);
    assert.doesNotMatch(task,/PRIVATE|SECRET|"image"|"note"|"state"|"receipt"/);
  }
  assert.throws(()=>reviewTask([row],{mode:"verified"}));
});

test("paste splits adjacent link punctuation and fails closed on incomplete or concealed links",()=>{
  for (const separator of [",",";","，","、","；"," ","\n","\r\n"]) {
    assert.deepEqual(batchPreview(url+separator+truth,null,[],[]).map(i=>i.row.source),[url,truth]);
  }
  assert.equal(batchPreview("（"+url+"）",null,[],[])[0].row.english,"");
  assert.equal(batchPreview(url+"【摘录】",null,[],[])[0].row.english,"【摘录】");
  for (const input of ["https://",url+"https://example.net",url+"#authorization=x",url+"?sig=x",
                       '{"format": "trumpgpt-local-backup","items":[]}']) {
    assert.throws(()=>batchPreview(input,null,[],[]));
  }
});

test("new credential restrictions block sharing while preserving older private links and backups",async()=>{
  const row=localRow({source:"https://example.org/history?accessToken=sample",note:"private"});
  const restored=(await parseFile(await backup([row]))).rows[0];
  assert.deepEqual(restored,row);
  assert.throws(()=>packet([restored]),/url/);
  assert.throws(()=>reviewTask([restored]),/url/);
  assert.throws(()=>localRow({source:url,originalSource:truth+"?x-goog-signature=test"}),/url/);
});
