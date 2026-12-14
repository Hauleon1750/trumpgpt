import assert from "node:assert/strict";
import test from "node:test";
import {modes} from "../docs/comedy.mjs";
import {chinese} from "../docs/locale.mjs";
import {jokes,pools,callbacks,lineFor} from "../docs/repertoire.mjs";

const rows = [...jokes.values()];
const normalize = s => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");

test("each comic ID resolves to one bounded bilingual pair, with no duplicate punchlines",() => {
  for (const key of ["en","zh"]) assert.equal(new Set(rows.map(row => normalize(row[key]))).size,rows.length);
  assert.equal([...pools.values()].flat().length,rows.length);
  for (const joke of rows) {
    const {id,scene,topic,slug,en,zh} = joke;
    assert.equal(id,[scene,topic,slug].join("/"));
    assert.match(id,/^(?:qa|press|crisis)\/[a-z]+\/[a-z]+$/);
    assert.equal(pools.get(scene+"/"+topic).filter(r => r===joke).length,1);
    assert.equal(jokes.get(id),joke);
    assert.ok(en.length<=240 && zh.length<=140,id);
    assert.match(en,/[a-z]/);
    assert.doesNotMatch(en,/\p{Script=Han}/u);
    assert.match(zh,/\p{Script=Han}/u);
    assert.doesNotMatch(en+zh,/[<>]|https?:|Donald J\. Trump|唐纳德·特朗普/);
  }
});

test("all three scenes can respond to every topic, including the original 36 unchanged pairs",() => {
  const topics = new Set(rows.map(row => row.topic));
  assert.equal(topics.size,19);
  assert.equal(rows.length,198);
  let legacy = 0;
  for (const [scene,mode] of Object.entries(modes)) {
    assert.equal(rows.filter(row => row.scene===scene).length,66);
    for (const topic of topics) {
      const pool = pools.get(scene+"/"+topic);
      assert.ok(pool.length>=3,scene+" "+topic);
      for (const line of mode[topic] || []) {
        assert.ok(pool.some(row => row.en===line && row.zh===chinese.get(line)),line);
        legacy++;
      }
    }
  }
  assert.equal(legacy,36);
});

test("eighteen contextual responses follow a unique setup and never enter the general draw",()=>{
  assert.equal(callbacks.size,18);
  const all=[...rows,...callbacks.values()];
  for (const lang of ["en","zh"]) assert.equal(new Set(all.map(r=>normalize(r[lang]))).size,216);
  for (const scene of Object.keys(modes)) assert.equal(all.filter(row=>row.scene===scene).length,72);
  for(const c of callbacks.values()){
    assert.equal(lineFor(c.id),c);
    assert.equal(c.id,c.parent+"/reply");
    assert.equal(c.topic,jokes.get(c.parent).topic);
    assert.equal(c.scene,jokes.get(c.parent).scene);
    assert.ok(!jokes.has(c.id));
    assert.match(c.en,/[a-z]/);
    assert.doesNotMatch(c.en,/\p{Script=Han}/u);
    assert.match(c.zh,/\p{Script=Han}/u);
    assert.ok(c.en.length<=240 && c.zh.length<=140);
    assert.doesNotMatch(c.en+c.zh,/[<>]|https?:|Donald J\. Trump|唐纳德·特朗普/);
  }
});
