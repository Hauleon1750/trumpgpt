import assert from "node:assert/strict";
import test from "node:test";
import {respond,reference,reroll,memory} from "../docs/conversation.mjs";
import {draw,classify} from "../docs/dialogue.mjs";
import {jokes,pools} from "../docs/repertoire.mjs";
import {records,score} from "./chat-score.mjs";

test("146 bilingual questions, context turns, attribution checks and unsupported queries",()=>{
  const results=score("chat-cases.json");
  assert.equal(results.length,146);
  assert.deepEqual(results.filter(r=>!r.pass),[]);
});

test("each scene can reach every line and never repeats within a topic rotation",()=>{
  for (const [key,pool] of pools) {
    const history=[];
    const [scene,topic]=key.split("/");
    for (let i=0; i<pool.length*4; i++) {
      const joke=draw(scene,topic,"coffee Wi-Fi 鸭子",history);
      assert.equal(jokes.get(joke.id).scene,scene);
      assert.ok(!history.slice(0,pool.length-1).includes(joke.id));
      history.unshift(joke.id);
    }
    assert.equal(new Set(history).size,pool.length);
  }
});

test("a comedy reroll preserves the original evidence and ignores unrelated questions",()=>{
  const turn=respond("qa","mix","Mars",[],records);
  assert.equal(turn.joke,"qa/space/mars");
  assert.equal(turn.quote,"2025-mars");
  const follow=respond("qa","mix","wifi",[turn],records);
  const next=reroll(turn,[turn,follow]);
  assert.notEqual(next.joke,turn.joke);
  assert.deepEqual({...next,joke:turn.joke},turn);
  const real=respond("qa","quote","Mars",[],records);
  assert.equal(reroll(real,[real]),real);
  assert.equal(real.joke,"");
});

test("manual, automatic and explicit lookups stay separate, and an original request wins",()=>{
  const a=respond("press","comedy","好吧，关于火鸡",[],records);
  assert.ok(a.joke && !a.quote && a.view==="idle");
  const b=reference(a,[a],records);
  assert.ok(b.quote && b.joke===a.joke);
  const c=respond("press","comedy","他真的说过吗？",[b],records);
  assert.equal(c.joke,"");
  assert.equal(c.quote,b.quote);
  const d=respond("press","comedy","还有其他原话吗？",[b,c],records);
  assert.ok(d.quote && d.quote!==c.quote && !d.joke);
  const wrong=respond("press","mix","彭斯谈火鸡的原话",[b,c,d],records);
  assert.ok(!wrong.quote && !wrong.joke && wrong.view==="miss");
  for (const q of ["What did Trump say about Mars?","特朗普关于火星的原话"]) {
    const result=respond("qa","comedy",q,[],records);
    assert.ok(!result.joke && result.quote==="2025-mars",q);
  }
});

test("names, a date, a location and missing evidence cannot produce random citations",()=>{
  for (const q of ["Mike Pence","White House","特朗普","2026","GovInfo","在白宫","午餐","Who are you?"]) {
    const result=respond("qa","mix",q,[],records);
    assert.equal(result.view,"miss",q);
    assert.ok(result.joke && !result.quote);
  }
  const noLibrary=respond("crisis","mix","phone",[],null);
  assert.ok(noLibrary.joke && noLibrary.view==="unavailable");
  const only=respond("crisis","quote","phone",[],null);
  assert.ok(!only.joke && only.view==="unavailable");
  assert.ok(reference(only,[only],records).quote);
});

test("follow-ups exhaust sources, abandon the old subject and expire without unbounded recall",()=>{
  const turns=[];
  const ask=q=>{const t=respond("qa","quote",q,turns,records);turns.push(t);return t;};
  assert.equal(ask("Mars").quote,"2025-mars");
  assert.equal(ask("Why?").quote,"2025-mars");
  assert.equal(ask("any more?").view,"end");
  assert.equal(ask("Quantum teleportation").view,"miss");
  assert.equal(ask("another").view,"miss");
  const prior=ask("Pence on Apollo");
  for(let i=0;i<memory;i++) assert.equal(ask("why?").quote,prior.quote);
  assert.equal(ask("why?").view,"miss");
  assert.equal(classify("你是".repeat(500)).topic,"general");
});

test("40 additional regression prompts retain the pre-implementation expectations",()=>{
  const results=score("chat-holdout.json");
  assert.equal(results.length,40);
  assert.deepEqual(results.filter(r=>!r.pass),[]);
});

test("separate a comic challenge from an explicit source check",()=>{
  const cue=respond("press","comedy","假新闻",[],records);
  for (const q of ["难道不是吗？","Do you really think so?","你确定吗？","That makes no sense."]) {
    const next=respond("press","comedy",q,[cue],records);
    assert.ok(next.joke && next.intent==="doubt" && next.root===cue.id,q);
  }
  for (const q of ["你说的是真的吗？","Could you give me a real quote?","谁说的？","他到底怎么说的？","who said it?"]) {
    const next=respond("press","comedy",q,[cue],records);
    assert.ok(!next.joke && next.quote==="2026-artificial-news" && next.intent==="source",q);
  }
  for (const q of ["特朗普谈火星上的海豚","请给我彭斯谈假新闻的原话","Did Pence mention the paper straw?"]) {
    const next=respond("press","mix",q,[cue],records);
    assert.ok(!next.quote && next.view==="miss",q);
  }
});
