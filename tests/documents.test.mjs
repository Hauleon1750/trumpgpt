import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {govInfo, isVerified} from "../docs/archive-data.mjs";
import {citation} from "../docs/citation.mjs";
import {review} from "../scripts/review.mjs";

const read = path => JSON.parse(readFileSync(new URL("../"+path,import.meta.url),"utf8"));
const all=read("docs/data/quotes.json").records;
const sources=read("review/sources.json");
const fresh=all.filter(r=>r.platform===govInfo);

test("V1.4 catalogue is an unchanged prefix and each new DCPD ID maps to editorial anchors",()=>{
  const old=JSON.stringify({schemaVersion:1,records:all.slice(0,60)},null,2)+"\n";
  assert.equal(createHash("sha256").update(old).digest("hex"),"7e469ab496d4359062ed584a28d731fc66d7595fb42ae65cda8a95102584656d");
  assert.ok(fresh.length);
  assert.equal(all.length,60+fresh.length);
  assert.deepEqual(review("build",[],all,sources),all);
  assert.deepEqual(new Set(Object.keys(sources)),new Set(all.map(r=>r.source)));
  for (const [url,document] of Object.entries(sources)) {
    if (document.platform!==govInfo) continue;
    assert.deepEqual(Object.keys(document.excerpts).sort(),fresh.filter(r=>r.source===url).map(r=>r.id).sort());
    assert.match(document.textSha256,/^[a-f0-9]{64}$/);
  }
});

test("GovInfo requires the correct speaker, role, HTML package, date and independent evidence",()=>{
  const row=fresh[0];
  for (const change of [{speaker:"Mike Pence"},{publisher:"The White House"},{date:"2025-09-27"},
    {source:row.source+"?extra"},{source:row.source.replace("gov/","gov.evil/")},{kind:"prepared"},
    {source:row.source.replace(/6\.htm$/,"7.htm")},{kind:"video"},{platform:"X"}]){
    assert.equal(isVerified({...row,...change}),false);
  }
  for (const change of [{english:row.english+" Extra."},{translation:"更改了原文的意思"},{id:"new-id"},
    {context:{...row.context,zh:"错误语境"}},{sharedBy:"an account"}]) {
    assert.throws(()=>review("build",[],[{...row,...change}],sources));
  }
  for (const change of [{rights:""},{textSha256:""},{excerpts:{}},{publisher:"The White House"}]) {
    assert.throws(()=>review("build",[],[row],{[row.source]:{...sources[row.source],...change}}));
  }
});

test("all new copied citations name the DCPD publisher, retain the original URL and label translations",()=>{
  for (const row of fresh) {
    for (const lang of ["en","both","zh"]) {
      const result=citation(row,lang);
      assert.ok(result.includes(row.source) && result.includes(row.date));
      assert.match(result,/GovInfo/);
      assert.doesNotMatch(result,/白宫旧站/);
      if (lang!=="en") assert.ok(result.includes("中文译文") && result.includes(row.translation));
      if (lang!=="zh") assert.ok(result.includes(row.speaker) && result.includes(row.english));
    }
  }
});
