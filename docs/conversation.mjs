import {classify,draw,normalize,reactionTo} from "./dialogue.mjs";
import {chatSearch} from "./search.mjs";
import {callbacks,lineFor} from "./repertoire.mjs";

export const strategies=["comedy","quote","mix"];
export const memory=6;

const request=/\b(?:quotes?|quotations?|citations?|verbatim|sources?|fact check|exact words|original (?:words|text)|actually (?:say|said)|really (?:say|said)|on the record)\b|(?:原话|原文|原句|原声|原聲|出处|查证|核实|真实(?:引言|言论|讲话|回答)|真的?说过|引言|引语|引用|来源|实录|说过什么|他(?:到底|当时|究竟)?怎么说的|谁说的|真实引用|确切措辞)/;
const relative=/^(?:(?:那|请|给我|看看|查查|查|他的|这句|这句话|刚才的|能给)(?:我|他|的|看看|一句|一条|下|一下)? ?)?(?:原话|原文|原句|出处|来源|引言|真实(?:引言|言论)|谁说的|他真的?说过|他(?:到底|当时|究竟)?怎么说的|这是真的|真有这句话)(?:是啥|是什么|在哪里|在哪|怎么说|怎么讲|是怎么说的|哪来的)?[啊呢吗呀]?$/;
const englishRelative=/^(?:(?:show|give|tell|find|quote|cite)(?: me)? )?(?:(?:the|a|an|his|your|its|that|this) )?(?:(?:actual|real|original|exact|verified|related) )?(?:sources?|quotes?|words|citation|original|quotation|verbatim|what he said|that|it)(?: for (?:that|this)| please)?$/;
const requestOnly=/^(?:(?:please|could you|can you|would you) )?(?:give|show|tell|find)(?: me)? (?:a |the |his |your )?(?:actual |original |verified |real |related )?(?:source|quote|citation|words|evidence)(?: for (?:that|this)| please)?$|^(?:你说的是真的|这话是真的|他真(?:的)?这么说过|他是这么说的|这句是真的吗|他真说过这话|能不能给个出处|有出处|求出处|有证据|这是原话|有原文|有原话)[吗呢呀]?$/;
const proof=/^(?:any (?:proof|evidence)|can you (?:back (?:that|this) up|prove (?:that|it))|(?:where(?:s| is)|what(?:s| is| was)) (?:your |the |that )?(?:source|evidence|citation|proof)(?: (?:for|of) (?:this|that|it))?|did he (?:really |actually )?say it|(?:讲真 |所以 |那 )?(?:有|有没有|能给)(?:原文|原话|出处|证据|来源)[吗么呢]?)$/;
const attribution=/\b(?:who (?:said|mentioned|wrote|spoke|talked)|(?:fact sheets?|documents?) (?:mention|mentions|say|says)|words (?:from|of)|(?:trump|pence|president|vice president) (?:said|actually said)|mentioned by|quote by)\b|(?:文件|机构文件|声明|情况说明|实录).{0,8}(?:提到|提及|谈|说|写|讲)|(?:总统|特朗普|川普|彭斯|白宫).{0,16}(?:说的|怎么说|提到|提及|谈到|谈过|讲过|讲话|说了|讲了|曾说|说过)/;
// Anaphoric requests are anchored to the prior turn only when the entire
// prompt is a request for evidence. A new speaker or subject starts afresh.
const evidenceFollow=/^(?:(?:can|could|may) (?:i|we) (?:see|read|get|have) (?:his|her|the|their) (?:exact|original|actual) (?:words|wording|text)|where (?:is|was|did) (?:this|that|it) (?:come )?from|(?:这|那)(?:句|话|句话)?是?谁说的|(?:这|那)是谁的(?:原句|原话|话)|(?:能|可以|请|能否)?(?:把)?(?:原文|原话|出处|来源)(?:也)?(?:给我|给我看看|发我|给我看下|贴出来|说一下)|(?:这句|这话|这句话)出自哪里)[呢吗呀么]?$/;
function wantsSource(text) {
  // Phrases like “open source” and “price quote” aren't requests for evidence.
  const check=text.replace(/\b(?:open source|source code|(?:price|insurance|cost) quotes?|quotation marks?|source of (?:energy|income|power|funding))\b/g," ");
  // A talking prop in a joke is not a request for a historical speaker.
  const speech=text.replace(/\bwhat (?:did|does) (?:the|my|your) (?:mirror|alarm clock|printer|calendar) say\b/g," ");
  return evidenceFollow.test(text) || proof.test(text) || attribution.test(text) || requestOnly.test(text) || request.test(check) || /\b(?:what (?:did|does|has) .{1,32} (?:say|said)|what .{1,30} said about|did .{1,32} (?:say|mention|speak|talk))\b|说过|本人说|(?:彭斯|特朗普|川普|白宫)(?:有没有|真的?)?(?:谈过|提过|提到过)/.test(speech) || /^(?:谁说的|这是真的|真有这句话)[啊呢吗呀]?$|^(?:did he (?:really |actually )?say (?:that|this)|who said (?:that|this|it)|what did he (?:actually |really )?say|is that a real quote|cite that)$/.test(text);
}
function sourceFollow(text) {
  return evidenceFollow.test(text) || proof.test(text) || requestOnly.test(text) || relative.test(text) || englishRelative.test(text) ||
    /^(?:那他|他|这话他|这句话他|他当时)?(?:真的?说过|原话是|说过)(?:这个|这话|这句话|什么)?(?:吗|呢)?$/.test(text) ||
    /^(?:did he (?:really |actually )?say (?:that|this)|who said (?:that|this|it)|what did he (?:actually |really )?say|is that a real quote|cite that|what(?:s| is| was| were) (?:the|your|his) (?:original |actual |exact )?(?:source|words|quote))$/.test(text);
}

// Strip request scaffolding only. Keep names, places, years, negation and
// unknown subjects. Never search the joke text or substitute a topical keyword.
export function subjectText(text) {
  return text.normalize("NFKC")
    .replace(/\bred planet\b/gi,"Mars")
    .replace(/\bmentions\b/gi,"mention")
    .replace(/\b(?:words from|words of|anything about)\b/gi," ")
    .replace(/不认输/g,"不肯认输")
    .replace(/\bwhite house (?:documents?|files?)\b/gi,"White House institutional")
    .replace(/^(?:你对|您对|好吧|那好|那么|请问|请说说|说说|谈谈|请聊聊|聊聊|那就|换个(?:话题|问题)|switch(?:ing)? to\b|well\b|ok(?:ay)?\b|how about\b|so\b)[,，。! ]*/iu,"")
    .replace(/\b(?:were|was|actually|really|original (?:quote|words|text)|exact (?:quote|words)|verbatim|verified quotes?|citations?|sources?|fact check)\b/gi," ")
    .replace(/(?:原话|原文|原句|出处|查证|核实|引语|引用|来源|真的?说过|本人|真实引言|真实言论|真实讲话|一[条句]引言|来一[条句]|帮我|给出|帮忙|一[条句]|摘录|怎么样|怎么看待|怎么看|能说说)/gu," ")
    .replace(/(?:那|这)(?:一)?段|回忆(?:起)?|(?:文件|声明|情况说明)[里内]/gu,word=>word.endsWith("里") || word.endsWith("内") ? word.slice(0,-1) : " ")
    .replace(/\b(?:tell me (?:a )?joke|jokes?|say something funny) about\b/gi,"about")
    .replace(/(?:有关于|有关)(.{1,40})的[吗呢]([?？]?)$/u,"关于$1$2")
    .replace(/谈到过|讲过|说起过/gu,"谈过").replace(/\s+/g," ").trim();
}

function plan(question,strategy,turns) {
  const previous=turns.at(-1);
  const text=normalize(question);
  const explicit=wantsSource(text);
  const base=classify(question,previous?.topic);
  let intent=base.intent;
  if (explicit) {
    const more=reactionTo(text.replace(/\b(?:real |verified )?quotes?\b/g,"").replace(/(?:真实)?(?:引言|原话|原文)/gu,"").trim());
    if (more==="more" || intent==="more") intent="more";
    else if (sourceFollow(text)) intent="source";
    else intent="new";
  }
  const anchor=intent!=="new" && previous && turns.slice(-memory).find(t=>t.id===previous.root);
  const inherit=anchor && !previous.joke && previous.strategy===strategy;
  const quoteOnly=strategy==="quote" || explicit || !!inherit;
  return {
    question, strategy, intent, topic:anchor ? anchor.topic : intent==="new" ? base.topic : "general",
    root:anchor?.id || 0, quoteOnly
  };
}

function eligible(turn,turns,records) {
  const root=turns.find(t=>t.id===turn.root);
  const subject=turn.intent!=="new" && turn.root===turn.id ? "" : root?.question || (turn.intent==="new" ? turn.question : "");
  const automatic=turn.strategy==="mix" && !!turn.joke;
  // Check an exact pasted excerpt before removing request wording.
  let results=chatSearch(records,subject,{automatic});
  const clean=subjectText(subject);
  if (!results.length && clean!==subject) results=chatSearch(records,clean,{automatic});
  return results;
}

// A stored ID is a reference, never authority to attach that quotation.
// Validate each original question once per search policy without picking a new answer.
export function invalidCitations(turns,records) {
  const checked=new Map();
  const invalid=[];
  for (const turn of turns) {
    if (!turn.quote) continue;
    const request=plan(turn.question,turn.strategy,[]);
    if (turn.intent!==request.intent || (request.quoteOnly && turn.joke)) {
      invalid.push(turn);
      continue;
    }
    // The user deleted the original turn. Retain the independently attributed
    // excerpt on a neutral reaction, but never reuse it as a new subject.
    if (!turn.root) {
      if (turn.intent==="new" || !records.some(r=>r.id===turn.quote)) invalid.push(turn);
      continue;
    }
    const key=turn.root+"/"+(turn.strategy==="mix" && !!turn.joke);
    if (!checked.has(key)) checked.set(key,eligible(turn,turns,records));
    if (!checked.get(key).some(r=>r.id===turn.quote)) invalid.push(turn);
  }
  return invalid;
}

export function reference(turn,turns,records) {
  if (!records) return {...turn,quote:"",view:"unavailable"};
  const results=eligible(turn,turns,records);
  if (!results.length) return {...turn,quote:"",view:"miss"};
  const earlier=turns.filter(t=>t.id<turn.id && t.quote);
  const prior=earlier.filter(t=>t.root===turn.root);
  if (["why","doubt","source"].includes(turn.intent) && prior.length) {
    const last=results.find(r=>r.id===prior.at(-1).quote);
    if (last) return {...turn,quote:last.id,view:"shown"};
  }
  const used=turn.intent==="more" ? prior : earlier.slice(-memory);
  const fresh=results.find(r=>!used.some(t=>t.quote===r.id));
  if (!fresh && turn.intent==="more") return {...turn,quote:"",view:"end"};
  return {...turn,quote:(fresh || results[0]).id,view:"shown"};
}

// Only IDs of superseded jokes, scoped to the life of this in-memory room.
// Never persist a second transcript of content the user replaced.
const replaced=new WeakMap();
function recent(turns) {
  const changes=replaced.get(turns);
  return turns.slice().reverse().flatMap(t=>[t.joke,...(changes?.get(t.id) || [])]);
}

export function respond(scene,strategy,question,turns,records,{preset=false,random=Math.random}={}) {
  const {quoteOnly,...turn}=plan(question,strategy,turns);
  turn.id=(turns.at(-1)?.id || 0)+1;
  turn.root=turn.root || turn.id;
  turn.preset=preset;
  const focus=turns.find(t=>t.id===turn.root)?.question || question;
  turn.joke="";
  if (!quoteOnly) {
    const history=recent(turns).slice(0,memory);
    const setup=turns.at(-1);
    const reply=setup?.root===turn.root && ["why","doubt"].includes(turn.intent) &&
      callbacks.get(setup.joke+"/reply");
    turn.joke=reply && reply.scene===scene && !history.slice(0,memory).includes(reply.id) ?
      reply.id : draw(scene,turn.topic,focus,history,random).id;
  }
  turn.quote="";
  turn.view="idle";
  return quoteOnly || strategy==="mix" ? reference(turn,turns,records) : turn;
}

export function reroll(turn,turns,random=Math.random) {
  const line=lineFor(turn.joke);
  if (!line) return turn;
  const changes=replaced.get(turns) || new Map();
  const earlier=[turn.joke,...(changes.get(turn.id) || [])].slice(0,memory);
  changes.set(turn.id,earlier);
  replaced.set(turns,changes);
  const question=turns.find(t=>t.id===turn.root)?.question || turn.question;
  return {...turn,joke:draw(line.scene,line.topic,question,[...earlier,...recent(turns)],random).id};
}
