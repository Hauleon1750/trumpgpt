import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync, mkdtempSync, rmSync, mkdirSync, writeFileSync, cpSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {collection, search} from "../docs/archive-data.mjs";
import {conversation, filterRecords} from "../docs/search.mjs";
import {main,review} from "../scripts/review.mjs";
import {transcript} from "../docs/comedy.mjs";
import {citation} from "../docs/citation.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const read = path => JSON.parse(readFileSync(join(root,path)));
const catalog = read("docs/data/quotes.json");
const records = collection(catalog);
const sources = read("review/sources.json");
const cases = read("tests/queries.json");

for (const [group,queries] of Object.entries(cases)) {
  test(group + " · " + queries.length + " ranked archive queries",() => {
    const latest = records.slice().sort((a,b) => b.verification.checked.localeCompare(a.verification.checked));
    for (const [question,id] of queries) {
      for (const pool of [records,latest]) {
        assert.equal(search(pool,question)[0]?.id ?? null,id,question);
      }
    }
  });
}
test("White House as a place, publishing platform or institution", () => {
  const events = search(records,"特朗普在白宫谈过火鸡吗？");
  assert.ok(events.length > 0);
  assert.ok(events.every(r => r.speaker === "Donald J. Trump" && r.kind === "speech" &&
    r.source.includes("turkey-pardoning-ceremony")));
  assert.deepEqual(search(records,"What did Trump say at the White House about turkeys?"),events);
  const [mars] = search(records,"白宫官网有没有特朗普关于火星的讲话？");
  assert.equal(mars.id,"2025-mars");
  assert.equal(mars.platform,"WhiteHouse.gov");
  assert.equal(mars.speaker,"Donald J. Trump");
  const statements = search(records,"白宫文件提到过纸吸管吗？");
  assert.equal(statements.length,2);
  assert.ok(statements.every(r => r.speaker === "The White House" && r.kind === "institutional"));
  assert.deepEqual(search(records,"在白宫文件中提到过纸吸管吗？"),statements);
});
test("all complete original excerpts and translations resolve back to the same ID", () => {
  for (const r of records) {
    for (const body of [r.english,r.translation]) assert.equal(search(records,body)[0]?.id,r.id);
  }
});
test("filters intersect speaker, section, type, year, platform and exclude conflicting questions",() => {
  const filters = {speaker:"Mike Pence",section:"space",kind:"speech",year:"2020",platform:"Trump White House Archives (NARA)"};
  const selected = filterRecords(records,filters);
  assert.equal(filterRecords(records.slice(0,82),filters).length,3);
  const expected=new Set(["2020-vacuum","2020-apollo","2020-hello-space",
    "2020-flight-birthday","2020-entire-branch","2020-commercial-rocket"]);
  assert.deepEqual(new Set(selected.map(r=>r.id)),expected);
  assert.ok(selected.every(r => r.speaker === "Mike Pence"));
  assert.deepEqual(search(records,"Trump space",filters),[]);
  assert.deepEqual(search(records,"Apollo",{...filters,platform:"WhiteHouse.gov"}),[]);
  assert.equal(search(records.slice(0,82),"2020 讲话实录 彭斯").length,3);
  assert.deepEqual(new Set(search(records,"2020 讲话实录 彭斯").map(r=>r.id)),expected);
});
test("follow-ups exhaust only matching records and reset after a miss",() => {
  const ask = conversation(records);
  assert.equal(ask("还有类似的吗").hit,undefined);
  const first = ask("纸吸管");
  const next = ask("还有其他类似的话吗？");
  assert.equal(first.more,true);
  assert.ok(next.hit && !next.more && first.hit.id !== next.hit.id);
  assert.equal(next.hit.speaker,"The White House");
  assert.ok(ask("Any more?").exhausted);
  assert.ok(ask("turkeys").more);
  assert.equal(ask("qubits").hit,undefined);
  assert.equal(ask("another one").hit,undefined);
  assert.notEqual(ask("space").hit.id,ask("space").hit.id);
});
test("citations preserve context and original attribution separately from the fictional reply",() => {
  const row = search(records,"真空")[0];
  for (const lang of ["en","both","zh"]) {
    const text = citation(row,lang);
    assert.ok(text.includes(row.source) && text.includes(row.date));
    assert.equal(text.includes(row.english),lang !== "zh");
    assert.equal(text.includes("中文译文"),lang !== "en");
    assert.equal(text.includes(row.context.zh),lang !== "en");
    assert.equal(text.includes("Mike Pence"),lang !== "zh");
    assert.equal(text.includes("彭斯"),lang !== "en");
    const result = transcript("qa",[{user:false,text:"Comedy.",related:row},{user:true,text:"Next?"}],lang);
    assert.match(result,/Unofficial AI Satire|非官方 AI 讽刺/);
    assert.ok(result.indexOf("Comedy.") < result.indexOf(text) && result.indexOf(text) < result.indexOf("Next?"));
  }
});
test("malformed, forged, duplicated and unsupported candidates stay out of publication",() => {
  const [sample,...published] = records;
  const run = (cmd,items,...args) => review(cmd,items,published,sources,args);
  const imported = run("import",[],[{...sample,privateNote:"not public"}]);
  assert.equal(imported[0].verification.status,"candidate");
  assert.ok(!("privateNote" in imported[0]));
  assert.deepEqual(collection({...catalog,records:imported}),[]);
  assert.deepEqual(run("build",imported),published);
  assert.throws(()=>run("import",[],[{...sample,source:""}]),/Missing source/);
  assert.throws(()=>run("import",[],[{...sample,source:"javascript:alert(1)"}]),/HTTPS/);
  assert.throws(()=>run("import",[],[{...sample,date:"2020-02-30"}]),/Invalid date/);
  assert.throws(()=>run("import",[],[published[0]]),/Duplicate/);
  assert.throws(()=>run("import",imported,[{...sample,id:"changed-id",english:sample.english.toUpperCase()+" ?"}]),/Duplicate/);
  for (const change of [
    {speaker:"Mike Pence"}, {platform:"X",source:"https://x.com/WhiteHouse",kind:"repost"},
    {kind:"personal"}, {source:sample.source.replace("ceremony","other")}
  ]) {
    const queue = run("import",[],[{...sample,...change}]);
    assert.throws(()=>run("approve",queue,sample.id,"2026-11-18"),/eligible/);
  }
  assert.throws(()=>run("build",[{...sample,receipt:"unreviewed"}]),/changed/);
  const approved = run("approve",imported,sample.id,"2026-11-18");
  assert.equal(run("build",approved).at(-1).id,sample.id);
  assert.throws(()=>run("build",[{...approved[0],translation:"改过的译文"}]),/changed/);
  assert.deepEqual(run("build",run("withdraw",approved,sample.id,"correction")),published);
});
test("CLI round trip with stable ID, explicit human approval, withdrawal and unchanged public file",() => {
  const dir = mkdtempSync(join(tmpdir(),"trumpgpt-review-"));
  try {
    for (const path of ["review/sources.json"]) {
      cpSync(join(root,path),join(dir,path));
    }
    mkdirSync(join(dir,"docs/data"),{recursive:true});
    const [sample,...pool] = records;
    const file = join(dir,"docs/data/quotes.json");
    const initial = JSON.stringify({...catalog,records:pool});
    writeFileSync(file,initial);
    const input = {...sample};
    delete input.id;
    writeFileSync(join(dir,"in.json"),JSON.stringify([input]));
    const cli = (...args) => main(args,dir);
    cli("import",join(dir,"in.json"));
    const exported = JSON.parse(cli("export"));
    const {id} = exported.records[0];
    assert.match(id,/^q-[0-9a-f]{20}$/);
    assert.equal(review("import",[],pool,sources,[exported])[0].id,id);
    assert.match(cli("list"),/candidate/);
    assert.equal(JSON.parse(cli("build")).records.length,pool.length);
    cli("approve",id,"2026-11-18");
    assert.equal(JSON.parse(cli("build")).records.at(-1).id,id);
    cli("withdraw",pool[0].id,"source correction");
    assert.ok(!JSON.parse(cli("build")).records.some(r=>r.id===pool[0].id));
    assert.match(cli("list"),/withdrawn/);
    assert.equal(readFileSync(file,"utf8"),initial);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
