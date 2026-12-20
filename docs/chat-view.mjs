import {modes} from "./comedy.mjs";
import {wording,citationParts} from "./citation.mjs";
import {displayText} from "./locale.mjs";
import {comicPair,guidance,relatedNotice,reasons,suggestions} from "./chat-text.mjs";
import {labels} from "./chat-labels.mjs";
import {excerptCard,comedyCard,previewCard} from "./share.mjs";

export const $=id=>document.getElementById(id);
export function node(tag,cls="",text="") {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  el.textContent=text;
  return el;
}
function icon(name) {
  const el=document.createElementNS("http://www.w3.org/2000/svg","svg");
  const use=document.createElementNS(el.namespaceURI,"use");
  el.setAttribute("aria-hidden","true");
  use.setAttribute("href","#"+name);
  el.append(use);
  return el;
}
function print(el,pair,lang) {
  const en=node("span","en",pair[0]), zh=node("span","zh",pair[1]);
  en.lang="en"; zh.lang="zh-Hans";
  el.replaceChildren(...(lang==="both" ? [en,zh] : [lang==="en" ? en : zh]));
  return el;
}
const paired=en=>[en,displayText(en,"zh")];
const old=Array.from(document.querySelectorAll("[data-i18n]"),el=>[el,paired(el.textContent)]);
const titled=(el,text)=>{
  el.title=text;
  el.setAttribute("aria-label",text);
};
const out=(el,body)=>{el.append(body);return body;};

export function view(lang,byId) {
  const say=(pair,separator=" · ")=>wording(lang,...pair,separator);
  const label=key=>say(labels[key]);
  const setLabel=(el,key)=>print(el,labels[key],lang);
  const pair=(tag,cls,words)=>print(node(tag,cls),words,lang);
  function action(key,image,cls,handler,visible=false) {
    const b=node("button",cls);
    b.type="button";
    if (image) b.append(icon(image));
    if (visible) b.append(pair("span","",labels[key]));
    titled(b,label(key));
    b.onclick=handler;
    return b;
  }
  function chrome(book) {
    document.documentElement.lang=lang==="zh" ? "zh-Hans" : "en";
    document.documentElement.dataset.language=lang;
    for (const [el,words] of old) print(el,words,lang);
    for (const el of document.querySelectorAll("[data-label]")) print(el,labels[el.dataset.label],lang);
    for (const button of document.querySelectorAll("[data-lang]")) {
      button.setAttribute("aria-pressed",String(button.dataset.lang===lang));
    }
    for (const [id,key] of [["strategies","strategy"],["new-chat","new"],["history","history"],
      ["latest","latest"],["save-local","save"],["thread","transcript"],["install","install"]]) titled($(id),label(key));
    titled($("copyBtn"),displayText("Copy conversation",lang));
    titled(document.querySelector(".send"),displayText("Send",lang));
    for (const b of document.querySelectorAll("button.close")) titled(b,label("close"));
    for (const a of document.querySelectorAll(".desk,.edition-link")) titled(a,label("edition")+" · "+label("about"));
    $("modes").replaceChildren();
    for (const [key,mode] of Object.entries(modes)) {
      const btn=node("button","mode");
      btn.setAttribute("aria-pressed",String(key===book.scene));
      btn.dataset.mode=key;
      const mark=out(btn,node("span","emblem"));
      mark.append(icon(mode.icon));
      const words=out(btn,node("span","mode-name"));
      words.append(pair("span","compact",labels[key]),pair("span","full",paired(mode.name)),
        pair("span","description",paired(mode.description)));
      titled(btn,displayText(mode.name,lang));
      $("modes").append(btn);
    }
    for (const b of $("strategies").children) b.setAttribute("aria-pressed",String(b.dataset.strategy===book.strategy));
    $("question").placeholder=say(labels[book.strategy==="quote" ? "lookup" : "type"]," / ");
  }
  function opening(scene,strategy,turns,send) {
    const archive=turns.length ? !turns[0].joke : strategy==="quote";
    const hello=node("div","msg opening"+(archive ? " real":""));
    const mark=out(hello,node("span","avatar"));
    mark.append(icon(archive ? "paper" : modes[scene].icon));
    const content=out(hello,node("div","content"));
    content.append(pair("span","who",archive ? labels.record : paired("Fictional president")),
      pair("p","answer",archive ? guidance : paired(modes[scene].greeting)));
    const prompts=node("div");
    prompts.id="prompts";
    for (const words of suggestions(scene,strategy)) {
      const btn=pair("button","sample",words);
      btn.append(icon("arrow"));
      btn.onclick=()=>send(words[0],true);
      prompts.append(btn);
    }
    const intro=node("div","intro");
    intro.append(hello,pair("div","kicker",labels.brief),prompts);
    if (!turns.length) {
      const link=pair("a","read-picks",labels.picks);
      link.href="./archives.html#highlights";
      link.append(icon("arrow"));
      intro.append(link);
    }
    return intro;
  }
  function cite(doc,t,events) {
    const parts=citationParts(doc,lang);
    const card=node("article","related-quote");
    card.dataset.id=doc.id;
    if (t.intent==="source") card.append(pair("p","scope-note",relatedNotice));
    card.append(node("strong","citation-type",parts.heading),node("p","byline",parts.byline));
    if (lang!=="zh") {
      const en=out(card,node("blockquote","",doc.english));
      en.lang="en"; en.cite=doc.source;
    }
    if (lang!=="en") {
      const zh=out(card,node("p","translation"));
      zh.lang="zh-Hans";
      zh.append(node("b","","中文译文"),document.createTextNode("　"+doc.translation));
    }
    card.append(node("p","context",parts.context));
    const link=node("a","source-link",parts.source);
    link.target="_blank";
    link.rel="noopener noreferrer";
    link.href=doc.source;
    link.append(icon("arrow"));
    const tools=node("div","citation-actions");
    tools.append(action("copyQuote","copy","copy-quote",()=>events.copyQuote(doc),true),
      action("quoteCard","picture","quote-image",()=>previewCard(excerptCard(doc,lang),lang)));
    card.append(link,tools);
    if (t.joke) card.append(pair("p","scope-note",relatedNotice));
    return card;
  }
  function turn(scene,t,events) {
    const block=node("section","turn");
    block.dataset.turn=String(t.id);
    const user=out(block,node("div","msg user"));
    const q=out(user,node("div","query"));
    q.append(pair("strong","who",labels.you));
    const body=out(q,node("p","question"));
    if (t.preset) print(body,suggestions(scene,t.strategy).find(([en])=>t.question===en),lang);
    else {body.textContent=t.question;body.dir="auto";}
    user.append(action("remove","bin","delete-turn",()=>events.remove(t)));
    const answer=out(block,node("div","msg response"));
    if (t.joke) {
      const header=out(answer,node("div","answer-header"));
      header.append(icon(modes[scene].icon),pair("strong","who",labels.fiction));
      answer.append(pair("p","answer",comicPair(t)));
    }
    const row=t.view==="shown" ? byId.get(t.quote) : null;
    const state=t.view==="shown" && !row ? "unavailable" : t.view;
    const commands=node("div","commands");
    if (t.joke) {
      commands.append(action("copy","copy","copy-answer",()=>events.copy(t)),
        action("reroll","again","reroll",()=>events.reroll(t)),
        action("jokeCard","picture","joke-image",()=>previewCard(comedyCard(comicPair(t),lang),lang)));
    }
    if (state!=="miss" && state!=="end") {
      const key=state==="shown" ? "hide" : state==="hidden" ? "reveal" : state==="unavailable" ? "retry" : "related";
      const btn=action(key,"","related-toggle",()=>events.toggle(t),true);
      btn.setAttribute("aria-expanded",String(!!row));
      commands.append(btn);
    }
    if (t.joke) answer.append(commands);
    if (row) answer.append(cite(row,t,events));
    else if (reasons[state] && (!t.joke || state!=="hidden")) {
      answer.append(pair("p","related-hint",reasons[state]));
    }
    if (!t.joke) {
      if (!row) commands.prepend(action("copy","copy","copy-answer",()=>events.copy(t)));
      answer.append(commands);
    }
    return block;
  }
  return {say,label,setLabel,action,chrome,opening,turn};
}
