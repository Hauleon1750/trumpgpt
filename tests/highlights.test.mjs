import {test} from "node:test";
import assert from "node:assert/strict";
import {picks,deck,related,pickNext,readingTopic} from "../docs/highlights.mjs";
import {sections,speakers} from "../docs/archive-data.mjs";
import {records} from "./chat-score.mjs";

test("the reading deck contains only unmodified, reviewed references across all sections and years",()=>{
  const ordered=deck(records,{scope:"picks"});
  assert.equal(new Set(picks).size,20);
  assert.deepEqual(ordered.map(r=>r.id),picks);
  assert.deepEqual(new Set(ordered.map(r=>r.speaker)),new Set(Object.keys(speakers)));
  assert.deepEqual(new Set(ordered.map(r=>r.section)),new Set(Object.keys(sections)));
  const years=pool=>new Set(pool.map(r=>r.date.slice(0,4)));
  assert.deepEqual(years(ordered),years(records));
  for (const r of ordered) {
    assert.equal(r.verification.status,"verified");
    assert.ok(records.includes(r));
  }
  assert.deepEqual(deck(records,{scope:"all"}),records);
  assert.deepEqual(deck([],{scope:"picks"}),[]);
});

test("navigation and recommendations use individual sources and never shuffle outside active filters",()=>{
  const pool=deck(records,{scope:"picks",year:"2020",section:"space"});
  assert.deepEqual(pool.map(r=>r.id),["2020-vacuum","2020-entire-branch"]);
  assert.equal(pickNext([],null,0),undefined);
  assert.equal(pickNext(pool,pool[1].id,1),pool[0]);
  assert.equal(pickNext(pool,pool[0].id,-1),pool[1]);
  for (const r of records) {
    for (const value of [0,.5,.99999]) {
      const next=pickNext(records,r.id,0,()=>value);
      assert.ok(records.includes(next) && next!==r);
    }
    for (const next of related(records,r)) {
      assert.ok(records.includes(next) && next!==r);
      assert.ok(next.source===r.source || next.topics.en.some(t=>t!=="at the white house" && r.topics.en.includes(t)));
    }
  }
});

test("same-date related readings have distinct labels taken from their own tags",()=>{
  for (const r of records) {
    const rows=related(records,r);
    for (const item of rows) {
      const peers=rows.filter(o=>o!==item && o.speaker===item.speaker && o.date===item.date);
      const tags=readingTopic(item,rows);
      if (!peers.length) { assert.equal(tags,null); continue; }
      for (const [i,lang] of ["en","zh"].entries()) {
        assert.ok(item.topics[lang].includes(tags[i]));
        assert.ok(peers.every(peer=>readingTopic(peer,rows)[i]!==tags[i]));
      }
    }
  }
});
