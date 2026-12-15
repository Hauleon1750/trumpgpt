import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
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

test("original 216 pairs retain text, order, IDs and scenes, including all eighteen callbacks",()=>{
  const original=[...rows,...[...callbacks.values()].slice(0,18)];
  assert.equal(original.length,216);
  for (const scene of Object.keys(modes)) assert.equal(original.filter(row=>row.scene===scene).length,72);
  assert.equal(createHash("sha256").update(JSON.stringify(original)).digest("hex"),
    "ef1a649101ae31c11c822e092b2667784c34fc3ecf50c063bb43e2d1c2600513");
});

test("each contextual response follows a unique setup and never enters the general draw",()=>{
  assert.equal(callbacks.size,36);
  const all=[...rows,...callbacks.values()];
  for (const lang of ["en","zh"]) assert.equal(new Set(all.map(r=>normalize(r[lang]))).size,234);
  for (const scene of Object.keys(modes)) assert.equal(all.filter(row=>row.scene===scene).length,78);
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

test("specific setups in both languages answer a challenge, then let the user change subject",async()=>{
  const {respond}=await import("../docs/conversation.mjs");
  const prompts=[
    ["qa/work/meeting","能少开几次会议吗？","Could you keep meetings short?"],
    ["qa/decor/oval","您喜欢椭圆形办公室吗？","How's the Oval Office?"],
    ["qa/diplomacy/handshake","外交握手要握多久？","How long do two diplomats shake hands?"],
    ["qa/congress/committee","国会委员会能表个态吗？","A yes or no from a committee?"],
    ["qa/daily/mirror","早上照镜子时想什么？","What does your mirror say each morning?"],
    ["qa/press/leak","发布会怎么又泄密了？","How do you explain the leaks?"],
    ["press/press/headline","看见今天的头条了吗？","How did you like the headlines?"],
    ["press/press/record","这次采访可以不作记录吗？","Is this off the record?"],
    ["press/congress/hearing","国会听证会进行得如何？","How was the hearing?"],
    ["press/decor/ballroom","白宫宴会厅有多大？","How big is the ballroom?"],
    ["press/holiday/newyear","元旦有什么新年计划？","Any New Year's resolutions?"],
    ["press/congress/votes","国会投票能过吗？","Have you got the votes?"],
    ["crisis/work/signature","公文还没签字怎么办？","Is it time for your signature?"],
    ["crisis/budget/ceiling","国债上限撞顶了！","What about the debt ceiling?"],
    ["crisis/diplomacy/toast","国宴上怎么敬酒？","A toast at the state dinner?"],
    ["crisis/congress/filibuster","参议院有人拉布怎么办？","How do you stop a filibuster?"],
    ["crisis/decor/sofa","新沙发太大了怎么办？","Will that sofa fit?"],
    ["crisis/press/question","记者问了四个问题！","A four-part question from the press?"]
  ];
  const challenges=["你没开玩笑吧？","How so?","这也行？","Care to explain?","怎么会这样？","No, seriously?"];
  for(const [parent,...promptsForLine] of prompts){
    const scene=parent.split("/")[0];
    for(const q of promptsForLine) for(const n of [0,0.36,0.68,0.99]) {
      const first=respond(scene,"comedy",q,[],[],{random:()=>n});
      assert.equal(first.joke,parent,q);
      for(const challenge of challenges) {
        const second=respond(scene,"comedy",challenge,[first],[]);
        assert.equal(second.joke,parent+"/reply",challenge);
        assert.equal(second.root,first.id);
        assert.equal(second.quote,"");
        const third=respond(scene,"comedy","换话题，太空火箭能飞多远？",[first,second],[]);
        assert.equal(third.root,third.id);
        assert.equal(third.topic,"space");
        assert.equal(third.joke.endsWith("/reply"),false);
      }
    }
  }
});

test("a long gap releases a named setup, adjacent requests and re-draws do not repeat",async()=>{
  const {respond,reroll,memory}=await import("../docs/conversation.mjs");
  const room=[];
  function ask(question){
    const turn=respond("qa","comedy",question,room,[],{random:()=>0.95});
    room.push(turn);
    return turn;
  }
  const first=ask("国会委员会");
  room[0]=reroll(first,room);
  assert.notEqual(ask("国会委员会").joke,first.joke);
  for (let i=0;i<memory;i++) ask("Coffee?");
  assert.equal(ask("A congressional committee?").joke,first.joke);
});
