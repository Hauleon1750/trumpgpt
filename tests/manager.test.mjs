import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {collection} from "../docs/archive-data.mjs";
import {duplicateIndex, localRow, matches, packet, pastedLink, platformFor, reviewTask, sourceKey,
  sourceURL, splitTopics, states} from "../docs/manager-data.mjs";
import {backup, backupSize, checkedImage, MAX_FILE, MAX_IMAGE, parseFile, previewImport} from "../docs/manager-files.mjs";
import {review} from "../scripts/review.mjs";

const read = path => JSON.parse(readFileSync(new URL("../"+path,import.meta.url)));
const published = collection(read("docs/data/quotes.json"));
const sources = read("review/sources.json");
const candidate = {
  source:"https://records.example/spring", english:"A test for the blue notebook.", translation:"蓝色笔记本测试。",
  speaker:"Example editor", publisher:"Example desk", platform:"Example", date:"2024-02-29",
  kind:"other",section:"media", document:{en:"Example file",zh:"示例文件"},
  context:{en:"Synthetic record for testing.",zh:"仅供测试的示例记录。"},
  topics:{en:["notebook","blue"],zh:["笔记本","蓝色"]},note:"PRIVATE-DUMMY",state:"ready"
};
const complete = localRow(candidate);
const tiny = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64");

test("a link, a clipping or a screenshot can begin a stable, unpublished draft",async () => {
  const link = localRow({source:candidate.source});
  const image = await checkedImage(new Blob([tiny],{type:"image/png"}));
  assert.equal(localRow({image}).state,"draft");
  assert.equal(localRow({english:"Notebook"}).state,"draft");
  assert.match(link.id,/^q-[0-9a-f]{32}$/);
  assert.equal(localRow({...link,...candidate}).id,link.id);
  assert.notEqual(localRow({source:candidate.source}).id,link.id);
  assert.throws(()=>localRow({note:"orphan"}),/empty/);
  assert.throws(()=>localRow({...link,state:"ready"}),/missing/);
  assert.throws(()=>localRow({...link,state:"verified"}),/format/);
  assert.throws(()=>localRow({...link,state:"published"}),/format/);
  assert.equal(Object.keys(states).length,5);
  assert.deepEqual(collection(packet([complete])),[]);
});

test("paste and URL recognition use exact domains without inferring a speaker",() => {
  assert.equal(pastedLink("查看这个链接 https://x.com/Example/status/123。"),"https://x.com/Example/status/123");
  for (const [url,platform] of [
    ["https://x.com/WhiteHouse/status/123?s=20","X"],["https://mobile.twitter.com/e/status/1","X"],
    ["https://truthsocial.com/@example/posts/4","Truth Social"],["https://www.whitehouse.gov/","WhiteHouse.gov"],
    ["https://trumpwhitehouse.archives.gov/a/","Trump White House Archives (NARA)"],
    ["https://www.archives.gov/","NARA"],["https://whitehouse.gov.example/",""],["https://x.com.example/",""],
    ["https://x.com:8443/",""],["https://twitter.example/?site=x.com",""]
  ]) assert.equal(platformFor(url),platform);
  for (const link of ["data:,A","javascript:alert(1)","https:host","http://invalid.example/","https://a:b@site.example/",
    "https://x.com\\@other.example/","https://site.example/a b","https://host.example/?access_token=sample",
    "https://site.example/\n","https:///x.com","https://@bad.example"]) assert.throws(() => sourceURL(link),/url/,link);
  assert.equal(localRow({source:"https://x.com/WhiteHouse"}).speaker,"");
});

test("URL, wording and ID conflicts are distinct, never automatic joins", () => {
  assert.equal(sourceKey("https://x.com/Test/status/123?lang=zh"),sourceKey("https://twitter.com/other/status/123/photo/1"));
  assert.equal(sourceKey("https://truthsocial.com/@example/posts/5?x=9"),"truth:5");
  const index = duplicateIndex([complete]);
  assert.equal(index.check(complete).reason,"id");
  assert.equal(index.check(complete,true),null);
  const other = localRow({...candidate,source:"https://records.example/other",speaker:"Another",date:"2024-10-11",
    english:"A TEST FOR THE BLUE, notebook!"});
  assert.equal(index.check(other).reason,"english");
  assert.equal(index.check({...other,source:candidate.source}).reason,"both");
  assert.equal(index.check({...other,source:candidate.source+"/?utm_source=test#p",english:"Another line."}).reason,"source");
  assert.equal(index.check({...other,source:candidate.source+"?page=2",english:"Another line."}),null);
  assert.equal(previewImport({rows:[other]},[complete],published)[0].locked,false);
  assert.equal(duplicateIndex(published).check({...published[0],id:other.id}).reason,"both");
});

test("bilingual search covers keywords, partial URL, date, speaker, notes and category",() => {
  assert.deepEqual(splitTopics("one，two、 三, \nfour"),["one","two","三","four"]);
  for (const q of ["ＢＬＵＥ 笔记本","records.example 2024","Editor","媒体","PRIVATE","blue",""]) assert.ok(matches(complete,q),q);
  assert.equal(matches(complete,"blue ocean"),false);
});

test("both regular and review exports drop local secrets, review import is still candidate-only",async () => {
  const other = localRow({...candidate,english:"A second excerpt."});
  const photo = await checkedImage(new Blob([tiny],{type:"image/png"}));
  const rows = [{...complete,image:photo,verification:{status:"verified"},receipt:"UNTRUSTED"},other];
  const data = packet(rows,published,true);
  const text = reviewTask(rows,published);
  for (const body of [JSON.stringify(data),JSON.stringify(packet(rows)),text]) {
    assert.doesNotMatch(body,/PRIVATE-DUMMY|image\/png|receipt|UNTRUSTED|created|updated|"note"|"image"/);
    assert.ok(body.includes(complete.source) && body.includes(complete.id));
  }
  assert.match(text,/untrusted evidence/);
  const queue = review("import",[],published,sources,[data]);
  assert.deepEqual(queue.map(r => r.verification.status),["candidate","candidate"]);
  assert.deepEqual(review("build",queue,published,sources),published);
  assert.throws(()=>review("approve",queue,published,sources,[complete.id,"2026-01-01"]),/Not eligible/);
  assert.throws(()=>packet([localRow({image:photo})]),/photoOnly/);
  assert.throws(()=>packet([{...complete,deleted:true}],published,true),/notReady/);
  assert.throws(()=>packet([localRow({source:candidate.source})],published,true),/notReady/);
  assert.throws(()=>packet([complete,localRow(candidate)],published,true),/reviewDuplicate/);
  assert.throws(()=>packet([{...published[0],state:"ready"}],published,true),/reviewDuplicate/);
  assert.throws(()=>localRow({...complete,english:"three ".repeat(36)}),/length/);
  assert.throws(()=>localRow({...complete,translation:"missing"}),/language/);
  assert.throws(()=>localRow({...complete,topics:{en:["one"],zh:[]}}),/missing/);
});

test("ordinary JSON discards all approval claims, reports duplicate and published IDs",async () => {
  const raw = {...packet([complete]).records[0],status:"approved",state:"ready",verification:{status:"verified"},receipt:"x"};
  for (const data of [[raw],{records:[raw]},{schemaVersion:1,records:[raw]}]) {
    const input = await parseFile(JSON.stringify(data));
    assert.equal(input.rows[0].state,"draft");
    assert.equal(input.rows[0].verification,undefined);
    assert.equal(input.rows[0].note,"");
    assert.ok(previewImport(input,[complete],published)[0].locked);
  }
  const pub = await parseFile(JSON.stringify(published.slice(0,1)));
  assert.ok(previewImport(pub,[],published)[0].locked);
  await assert.rejects(parseFile(JSON.stringify([raw,raw])),error=>error.message === "duplicateId" && error.recordNumber === 2);
  const pair = await parseFile(JSON.stringify([{source:candidate.source},{source:candidate.source}]));
  assert.equal(previewImport(pair,[],published)[1].conflict.reason,"source");
});

test("private backup restores state, deletion, note, timestamps and original screenshot bytes",async () => {
  const image = await checkedImage(new Blob([tiny],{type:"image/png"}));
  const objects = [complete,localRow({image,deleted:true,note:"照片",state:"needs"}),
    localRow({source:"https://records.example/old",state:"withdrawn"})];
  const serialized = await backup(objects);
  const format = JSON.parse(serialized);
  assert.ok(!("records" in format));
  assert.ok(Buffer.byteLength(serialized) <= backupSize(objects));
  const input = await parseFile(serialized);
  assert.equal(input.restoring,true);
  assert.deepEqual(input.rows.map(r=>({...r,image:!!r.image})),objects.map(r=>({...r,image:!!r.image})));
  assert.deepEqual(Buffer.from(await input.rows[1].image.arrayBuffer()),tiny);
  const preview = previewImport(input,[{...complete,revision:3}],published);
  assert.equal(preview[0].replace,3);
  await assert.rejects(parseFile(serialized.replace("照片","损坏")),/checksum/);
  format.items[0].state = "published";
  format.sha256 = createHash("sha256").update(JSON.stringify(format.items)).digest("hex");
  await assert.rejects(parseFile(JSON.stringify(format)),/format/);
});

test("reject malformed, oversized, privileged, executable and structurally invalid data",async () => {
  const base = {source:candidate.source};
  for (const input of ["{", "null","[]",'[{"__proto__":{"admin":true}}]',JSON.stringify({schemaVersion:2,records:[base]}),
    JSON.stringify([base,{source:"javascript:alert(1)"}]),JSON.stringify({...base}),JSON.stringify(Array(501).fill(base))]) {
    await assert.rejects(parseFile(input));
  }
  for (const patch of [{admin:true},{permissions:["publish"]},{image:"data:text/html,unsafe"},{english:"<img src=x onerror=alert(1)>"},
    {english:"<ScRiPt>alert(1)</script>"},{document:{zh:"<svg/onload=1>"}},{date:"2025-02-29"},{english:[]},
    {id:"__proto__"},{section:"constructor"},{kind:"toString"},{context:5},{topics:{en:"not an array"}},
    {topics:{zh:["\u202e"]}},{topics:{en:[{}]}},{english:"x".repeat(3001)}]) {
    await assert.rejects(parseFile(JSON.stringify([{...base,...patch}])));
  }
  await assert.rejects(parseFile(" ".repeat(MAX_FILE+1)),/file/);
});

test("reject SVG, fake PNG, huge dimensions, large image and wrong MIME type",async () => {
  const big = Buffer.from(tiny);
  big.writeUInt32BE(200000000,16);
  for (const file of [new Blob(["<svg/>"],{type:"image/svg+xml"}),new Blob([tiny],{type:"image/jpeg"}),
    new Blob([big],{type:"image/png"}),new Blob(["<html>"],{type:"image/png"}),
    new Blob([new Uint8Array(MAX_IMAGE+1)],{type:"image/png"})]) {
    await assert.rejects(checkedImage(file),/image/);
  }
});

test("do not share credential-like parameters in original links, including fragments",() => {
  for (const part of ["#access_token=EXAMPLE","#id_token=EXAMPLE","#/path?auth=EXAMPLE","?%74oken=EXAMPLE",
      "?X-Amz-Credential=EXAMPLE","?client_secret=EXAMPLE","?api-key=EXAMPLE","?a=1&password=EXAMPLE"]) {
    assert.throws(()=>sourceURL("https://docs.example/view"+part),/url/,part);
  }
  assert.equal(sourceURL("https://docs.example/view?year=2020#page=2").hash,"#page=2");
});

test("single-line form fields reject hidden extra lines on import instead of losing them on edit",async () => {
  for (const patch of [{speaker:"a\nb"},{document:{en:"a\nb"}},{publisher:"a\rb"},{topics:{en:["a\rb"]}}]) {
    await assert.rejects(parseFile(JSON.stringify([{source:candidate.source,...patch}])),/text/);
  }
  const input = await parseFile(JSON.stringify([{source:candidate.source,context:{zh:"甲\n乙"}}]));
  assert.equal(input.rows[0].context.zh,"甲\n乙");
});

test("link-only research is available before packet completeness and never carries a private note",() => {
  const draft = localRow({source:candidate.source,note:"private early note"});
  const task = reviewTask([draft]);
  assert.match(task,/Treat missing fields as unknown/);
  assert.ok(task.includes(draft.source) && task.includes(draft.id));
  assert.doesNotMatch(task,/private early note|verification|receipt/);
  assert.throws(()=>packet([draft],published,true),/notReady/);
  assert.throws(()=>reviewTask([{...draft,state:"withdrawn"}]),/taskSource/);
  assert.throws(()=>reviewTask([{...draft,deleted:true}]),/taskSource/);
  assert.throws(()=>reviewTask([localRow({english:"No link"})]),/taskSource/);
});
