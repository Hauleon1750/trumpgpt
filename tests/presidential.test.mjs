import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {cases,acceptance,all,original,score,summary} from "./presidential-score.mjs";
import {respond,invalidCitations} from "../docs/conversation.mjs";
import {search} from "../docs/search.mjs";
const read=path=>readFileSync(new URL(path,import.meta.url));

test("new retrieval probes and their 82 original documents remain frozen",()=>{
  assert.equal(createHash("sha256").update(read("presidential-cases.json")).digest("hex"),
    "991cd1710ba439744776726f000310172f0da837111b9ffc0f3620219bd641cd");
  assert.equal(original.length,82);
  assert.equal(new Set(original.map(r=>r.id)).size,82);
  assert.equal(cases.length,96);
  const base=JSON.parse(read("../review/retrieval/v16.json"));
  assert.equal(summary(base).correct,"45/96");
  for(const corpus of [original,all]){
    const results=score(corpus);
    for(const r of results) {
      if(r.actual || !r.expected || base[r.n-1].actual)
        assert.equal(r.actual,r.expected,JSON.stringify(r));
    }
    assert.ok(results.filter(r=>r.kind==="paraphrase" && r.actual===r.expected).length>=29);
    assert.equal(summary(results).kinds.follow,"12/12");
  }
});

test("post-development questions retain correct attributions, allowing safe abstention",()=>{
  assert.equal(createHash("sha256").update(read("edition-acceptance.json")).digest("hex"),
    "6f8c65666527500f2ccbcf0911fe111c485d79c593ff4c36eadf9784a1e368f3");
  const last=([,,prompt])=>[prompt].flat().at(-1).normalize("NFKC").toLowerCase();
  assert.equal(new Set([...cases,...acceptance].map(last)).size,128);
  const results=score(all,acceptance);
  const hits=results.filter(r=>r.expected===r.actual);
  assert.ok(hits.length>=25);
  assert.deepEqual(summary(results).wrong,[]);
  for (const r of results.filter(r=>r.kind==="follow")) {
    assert.ok(r.first);
    assert.equal(r.actual,r.expected);
  }
});

test("paraphrases still require the correct role, date, platform, place and subject",()=>{
  for (const q of [
    "Did Pence want astronauts to plant the US flag?",
    "What did Trump say about an Apollo vacuum?",
    "Trump 2021 欣赏法国佳酿的第一夫人",
    "特朗普在白宫给火星插上美国国旗？",
    "GovInfo France first lady wine","Did Joe Biden describe the Paris arch?",
    "Which official spoke of the vaccine approval on Saturn?",
    "小猫没有打疫苗能不能上飞机","Where can I order a paper straw wrapped in plastic?",
    "火星上的量子处理器能识别美国国旗吗？","讲个跟票价相关的火鸡笑话",
    "How much are the yellow cushions at the store?","<img src=x>Trump on the wet lawn"
  ]) {
    for(const strategy of ["mix","quote"]) assert.equal(respond("press",strategy,q,[],all).quote,"",q);
  }
  assert.equal(search(all,"What was said about the soggy grass?",{speaker:"Mike Pence"}).length,0);
  assert.equal(search(all,"What was said about the soggy grass?")[0].id,"2026-wet-grass");
});

test("a request for the actual wording preserves the citation, a new subject cancels it",()=>{
  const turns=[];
  function ask(q) {
    const t=respond("qa","mix",q,turns,all);
    turns.push(t);
    return t;
  }
  const first=ask("The first lady and French wine");
  assert.equal(first.quote,"2019-french-wine");
  const proof=ask("能把出处也给我吗？");
  assert.equal(proof.joke,"");
  assert.equal(proof.quote,first.quote);
  assert.equal(ask("Switch to Trump on oil drilling.").quote,"2025-drill");
  assert.deepEqual(invalidCitations(turns,all),[]);
  assert.equal(ask("能找一份彭斯讲法国红酒的实录吗").quote,"");
});
