import {preferredLanguage} from "./locale.mjs";
import {loadCollection, search, sections, speakers, kinds, platforms} from "./archive-data.mjs";
import {conversation,filterRecords} from "./search.mjs";
import {citation,wording,copyText} from "./citation.mjs";

const $ = id => document.getElementById(id);
const labels = Array.from(document.querySelectorAll("[data-zh]"), el => [el,el.textContent,el.dataset.zh]);
const preference = "trumpgpt.displayLanguage";
const savedKey = "trumpgpt.archives.saved";
let language = "both", saved = new Set();
try {
  language = preferredLanguage(localStorage.getItem(preference));
  const ids = JSON.parse(localStorage.getItem(savedKey));
  if (Array.isArray(ids)) saved = new Set(ids.filter(id => typeof id === "string"));
} catch {}
let records = [], ask, status = "loading", randomId, limit = 6;
const turns = [];
const filters = {year:"",section:"",speaker:"",platform:"",kind:""};
const isAsk = () => location.hash === "#ask";
const savedOnly = () => location.hash === "#saved";
const say = (en,zh) => wording(language,en,zh," / ");

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function localize(el, en, zh) {
  el.replaceChildren();
  for (const [lang,value] of [["en",en],["zh",zh]]) {
    if (language !== "both" && language !== lang) continue;
    const span = node("span","variant",value);
    span.lang = lang === "en" ? "en" : "zh-Hans";
    el.append(span);
  }
  return el;
}
function action(name,en,zh,fn) {
  const btn = localize(node("button",name),en,zh);
  btn.type = "button";
  btn.onclick = fn;
  return btn;
}

function mark(btn,id) {
  const on = saved.has(id);
  btn.setAttribute("aria-pressed",String(on));
  btn.title = on ? say("Unsave","取消收藏") : say("Save","收藏");
  btn.setAttribute("aria-label",btn.title);
}
function bookmark(id) {
  const btn = node("button","bookmark");
  btn.dataset.id = id;
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  const path = document.createElementNS(svg.namespaceURI,"path");
  svg.setAttribute("viewBox","0 0 24 24");
  path.setAttribute("d","M5 3H19V21L12 16L5 21Z");
  svg.append(path);
  btn.append(svg);
  mark(btn,id);
  btn.onclick = () => {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try { localStorage.setItem(savedKey,JSON.stringify([...saved])); }
    catch { localize($("catalog-status"),"Saved only for this visit.","本次收藏仅在当前页面有效。"); }
    for (const item of document.querySelectorAll(".bookmark")) mark(item,item.dataset.id);
    if (savedOnly()) renderResults();
  };
  return btn;
}

function card(r) {
  const article = node("article","archive-card");
  article.dataset.id = r.id;
  const top = node("div","card-top");
  const [enKind,zhKind] = kinds[r.kind];
  const date = node("time","",r.date);
  date.dateTime = r.date;
  top.append(localize(node("p","doc-type"),"Verified · " + enKind,"真实引言 · " + zhKind),date,bookmark(r.id));
  article.append(top);
  if (language !== "zh") {
    const quote = node("blockquote","",r.english);
    quote.lang = "en";
    quote.cite = r.source;
    article.append(quote);
  }
  if (language !== "en") {
    const translation = node("p","translation");
    translation.lang = "zh-Hans";
    translation.append(node("strong","","中文译文"), document.createTextNode(r.translation));
    article.append(translation);
  }
  const byline = node("div","byline");
  byline.append(localize(node("p","speaker"),r.speaker,speakers[r.speaker]),
    node("span","platform",r.platform === platforms[1] ? say("White House · NARA","白宫 · 美国国家档案馆") : r.platform));
  const link = localize(node("a","source-link"),"Source · " + r.document.en,"原文 · " + r.document.zh);
  link.href = r.source;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  const copy = action("copy","Copy","复制",async () => {
    const text = say("TrumpGPT · Unofficial AI Satire · Archive","TrumpGPT · 非官方 AI 讽刺项目 · 档案馆");
    if (await copyText(text + "\n\n" + citation(r,language),say("Copy excerpt","复制引文"))) {
      localize(copy,"Copied","已复制");
      setTimeout(() => localize(copy,"Copy","复制"),1800);
    }
  });
  const bottom = node("div","card-links");
  bottom.append(link,copy);
  article.append(byline,localize(node("p","context"),r.context.en,r.context.zh),bottom);
  return article;
}

function available() {
  const query = $("search").value.trim();
  const pool = query ? search(records,query,filters) : filterRecords(records,filters);
  return savedOnly() ? pool.filter(r => saved.has(r.id)) : pool;
}
function empty(exhausted = false) {
  if (exhausted) return localize(node("p","empty"),"No more verified matches. Try another topic.","该主题的匹配引文已看完，请换个主题。");
  return localize(node("p","empty"),"No verified excerpt matches this topic.","没有找到与该主题匹配的已核实引言。");
}
function suggestions(inAsk) {
  const group = node("div","suggestion-list");
  const sample = filterRecords(records,filters);
  const choices = new Map();
  for (const r of sample) {
    if (!choices.has(r.section)) choices.set(r.section,r);
    if (choices.size === 3) break;
  }
  if (choices.size) group.append(localize(node("span"),"Try","试试"));
  for (const row of choices.values()) {
    const en = row.topics.en[0], zh = row.topics.zh[0];
    group.append(action("sample",en,zh,() => {
      const term = language === "zh" ? zh : en;
      if (inAsk) submit(term);
      else { $("search").value = term; resetList(); }
    }));
  }
  return group;
}

function renderResults() {
  const hits = available();
  const pick = hits.find(row => row.id === randomId);
  const filtered = $("search").value.trim() || Object.values(filters).some(Boolean);
  const heading = pick ? ["Random pick","随机一条"] : savedOnly() ? ["Saved","我的收藏"] :
    filtered ? ["Results","检索结果"] : ["Latest additions","最新收录"];
  localize($("list-title"),...heading);
  $("count").textContent = status === "ready" ? String(hits.length).padStart(2,"0") : "";
  $("random").disabled = !hits.length;
  localize($("random"),pick ? "Show list" : "Shuffle",pick ? "返回列表" : "随机一条");
  $("results").replaceChildren(...(pick ? [pick] : hits.slice(0,limit)).map(card));
  $("more").hidden = !!pick || hits.length <= limit;
  if (!hits.length && status === "ready") {
    if (savedOnly() && !filtered) $("results").append(localize(node("p","empty"),"Tap a bookmark to save an excerpt on this device.","点按引文右上角的书签，即可收藏到本机。"));
    else {
      $("results").append(empty());
      if (!savedOnly()) $("results").append(suggestions(false));
    }
  }
}
function resetList() {
  randomId = null;
  limit = 6;
  renderResults();
}
function renderFilters() {
  const options = {
    year:[...new Set(records.map(r => r.date.slice(0,4)))].sort().reverse().map(y => [y,y]),
    section:Object.entries(sections).map(([id,names]) => [id,say(...names)]),
    speaker:Object.entries(speakers).map(([en,zh]) => [en,say(en,zh)]),
    platform:platforms.map((v,i) => [v,i===1 ? say("NARA","美国国家档案馆") : v]),
    kind:Object.entries(kinds).map(([id,names]) => [id,say(...names)])
  };
  $("active-filters").replaceChildren();
  for (const [field,list] of Object.entries(options)) {
    const el = $(field);
    el.replaceChildren(new Option(say("All","全部"),""),...list.map(([id,label]) => new Option(label,id)));
    el.value = filters[field];
    if (el.value) {
      const clear = node("button","clear-filter",el.selectedOptions[0].text + " ×");
      clear.onclick = () => setFilter(field,"");
      $("active-filters").append(clear);
    }
  }
  $("subjects").replaceChildren(...Object.entries(sections).map(([id,pair]) => {
    const item = action("subject",...pair,() => {
      $("search").value = "";
      setFilter("section",filters.section === id ? "" : id);
      if (location.hash !== "#browse") location.hash = "browse";
      else $("searchbar").scrollIntoView();
    });
    item.setAttribute("aria-pressed",String(filters.section === id));
    item.append(node("small","",String(records.filter(r => r.section === id).length).padStart(2,"0")));
    return item;
  }));
  localize($("filters"),"Filters","筛选");
}
function setFilter(field,value) {
  filters[field] = value;
  renderFilters();
  resetList();
  renderThread();
}
function turnView(turn) {
  const row = node("div");
  row.append(node("p","query-turn",turn.question), turn.hit ? card(turn.hit) : empty(turn.exhausted));
  return row;
}
function renderThread() {
  const thread = $("archive-thread");
  thread.replaceChildren(...turns.map(turnView));
  const latest = turns.at(-1);
  const group = $("suggestions");
  group.replaceChildren();
  if (latest?.more && latest.scope === JSON.stringify(filters)) {
    group.append(action("another","Another like this","还有其他类似的话吗？",() => submit(language === "zh" ? "还有其他类似的话吗？" : "Any more?")));
  } else if (latest?.hit) {
    const r = latest.hit;
    const related = filterRecords(records,filters).find(other => other.section === r.section &&
      !turns.some(turn => turn.hit === other));
    if (related) group.append(action("sample","Related · " + related.topics.en[0],"相关主题 · " + related.topics.zh[0],
      () => submit(language === "zh" ? related.topics.zh[0] : related.topics.en[0])));
  } else group.append(suggestions(true));
  const latestRow = thread.lastElementChild;
  if (latestRow) thread.scrollTop += latestRow.getBoundingClientRect().top - thread.getBoundingClientRect().top;
}
function submit(question) {
  if (!question || status !== "ready") return;
  turns.push({...ask(question,filters),scope:JSON.stringify(filters)});
  renderThread();
  $("query").value = "";
}

let feed = "closed", timer;
function renderFeed() {
  const opened = !!$("feed-box").childElementCount;
  localize($("load-feed"),opened ? "Close feed" : "Load X feed",opened ? "关闭动态" : "加载动态");
  const hint = $("feed-status");
  const states = {
    offline:["X needs a connection. The collection works offline.","X 需要联网，馆藏仍可离线使用。"],
    loading:["Connecting to X…","正在连接 X…"],
    failed:["X did not load. Sign-in, rate limits or browser settings may block posts. Open @WhiteHouse above.","动态加载失败。可能需要登录、遇到限流或浏览器拦截。请用上方 @WhiteHouse 链接。"],
    open:["If X shows a sign-in screen or a rate limit, open @WhiteHouse above.","如遇登录提示、限流或空白，请直接打开上方的 @WhiteHouse。"]
  };
  if (states[feed]) localize(hint,...states[feed]);
  else hint.replaceChildren();
}
function stopFeed(state = "closed") {
  clearTimeout(timer);
  $("feed-box").replaceChildren();
  feed = state;
  renderFeed();
}
$("load-feed").onclick = () => {
  if ($("feed-box").childElementCount) return stopFeed();
  if (!navigator.onLine) return stopFeed("offline");
  const frame = node("iframe");
  frame.title = "@WhiteHouse · X";
  frame.setAttribute("sandbox","allow-scripts allow-popups allow-popups-to-escape-sandbox");
  frame.referrerPolicy = "no-referrer";
  frame.src = "./x-feed.html";
  $("feed-box").replaceChildren(frame);
  feed = "loading";
  renderFeed();
  timer = setTimeout(() => stopFeed("failed"),10000);
};
window.addEventListener("message",event => {
  if (!event.source || event.source !== $("feed-box").firstChild?.contentWindow) return;
  if (event.data === "timeline-error") stopFeed("failed");
  if (event.data === "timeline-rendered") {
    clearTimeout(timer);
    feed = "open";
    renderFeed();
  }
});

function render() {
  document.documentElement.lang = language === "zh" ? "zh-Hans" : "en";
  document.documentElement.dataset.language = language;
  for (const [el,en,zh] of labels) localize(el,en,zh);
  for (const btn of document.querySelectorAll("[data-lang]")) btn.setAttribute("aria-pressed",String(btn.dataset.lang === language));
  const title = $("headline");
  title.replaceChildren();
  if (language !== "zh") title.append("The Presidential ",node("em","","Archives"));
  if (language !== "en") title.append(node("span","cn-title","总统言论档案馆"));
  $("catalog-status").replaceChildren();
  if (status === "loading") localize($("catalog-status"),"Opening the collection…","正在打开档案库…");
  if (status === "failed") localize($("catalog-status"),"The collection could not be opened. Reload to try again.","未能打开档案库。请重新加载后再试。");
  if (status === "ready") {
    const n = records.length, docs = new Set(records.map(r => r.source)).size;
    localize($("overview"),n + " verified excerpts from " + docs + " documents",n + " 条已核实引言，来自 " + docs + " 份原始文献");
  }
  $("search").placeholder = say("Search","主题或原文");
  $("query").placeholder = say("Who mentioned Mars?","谁谈过火星？");
  $("search").disabled = $("find").disabled = status !== "ready";
  renderFilters();
  renderResults();
  renderThread();
  renderFeed();
}

function showPanel() {
  const active = isAsk() ? "ask" : savedOnly() ? "saved" : location.hash === "#dispatch" ? "dispatch" : "browse";
  $("ask-heading").hidden = $("ask").hidden = !isAsk();
  $("searchbar").hidden = $("browse").hidden = isAsk();
  $("dispatch").hidden = isAsk();
  if (isAsk()) stopFeed();
  for (const tab of document.querySelectorAll(".archive-controls nav a")) {
    if (tab.id === active + "-tab") tab.setAttribute("aria-current","page");
    else tab.removeAttribute("aria-current");
  }
  resetList();
  renderThread();
  if (active === "dispatch") $("dispatch").scrollIntoView();
  else if (window.scrollY > $("headline").offsetHeight) document.querySelector(".archive-controls").scrollIntoView();
}
for (const btn of document.querySelectorAll("[data-lang]")) btn.onclick = () => {
  language = preferredLanguage(btn.dataset.lang);
  try { localStorage.setItem(preference,language); } catch {}
  render();
};
for (const field of Object.keys(filters)) $(field).onchange = e => setFilter(field,e.target.value);
$("reset").onclick = () => {
  for (const key of Object.keys(filters)) filters[key] = "";
  $("search").value = "";
  renderFilters();
  resetList();
  renderThread();
};
$("filters").onclick = () => {
  const panel = $("filter-fields");
  panel.hidden = !panel.hidden;
  $("filters").setAttribute("aria-expanded",String(!panel.hidden));
};
$("random").onclick = () => {
  const pool = available();
  randomId = randomId ? null : pool[Math.floor(Math.random()*pool.length)]?.id;
  renderResults();
};
$("more").onclick = () => { limit += 6; renderResults(); };
$("search").oninput = resetList;
$("archive-form").onsubmit = event => { event.preventDefault(); submit($("query").value.trim()); };
$("query").onkeydown = event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    $("archive-form").requestSubmit();
  }
};
window.addEventListener("hashchange",showPanel);
showPanel();
render();
try {
  records = await loadCollection();
  records.sort((a,b) => b.verification.checked.localeCompare(a.verification.checked));
  ask = conversation(records);
  status = "ready";
} catch { status = "failed"; }
render();
if (location.hash === "#dispatch") $("dispatch").scrollIntoView();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
