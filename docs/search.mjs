import {conceptual} from "./concepts.mjs";

// The vocabulary is local. Each term points to a set of reviewed record IDs.
// Use whole English words and longest matching Han phrases, not arbitrary fragments.
const groups = [
  "turkey turkeys 火鸡 火雞", "recount recounts recounted recounting 重新计票 重新点票 重新数票 重新计数 重计选票 重新计选票 重新验票 重新清点选票 重新算票 重新清点 重数选票 重计票 重新計票",
  "pardon pardons pardoned pardoning 赦免 特赦 放生", "thanksgiving 感恩节 感恩節",
  "launch launches launched launching 发射 升空", "vote voting votes voted 投票", "astronaut astronauts 航天员 宇航员 太空人",
  "space 太空 外太空 宇宙 航天", "rocket rockets 火箭", "mars 火星",
  "drill drills drilled drilling 钻井 开钻 钻探 打井", "oil petroleum 石油 原油",
  "job jobs hiring hire hired employment 就业 雇用 招聘 招人 雇佣 找工作",
  "economy economic economics 经济", "trade trading 贸易 经贸", "work working 工作 上班",
  "straw straws 吸管 饮管 饮料管", "plastic plastics 塑料 塑胶", "paper 纸质",
  "press media journalists journalist reporters reporter 记者 媒体 新闻界",
  "farewell goodbye 告别 离任 辞别", "inauguration inaugural 就职 就职演说 就职演讲 上任",
  "ally allies 盟友 同盟", "enemy enemies 敌人 敌手",
  "governor governors 州长", "tax taxes taxation 税收 征税 税务",
  "manufacturing manufacture manufactured 制造业", "wildfires wildfire 野火 山火 森林大火",
  "wine wines 葡萄酒 红酒", "france french 法国 法式", "japan japanese 日本",
  "energy 能源 能源政策", "vaccine vaccines vaccination 疫苗 接种", "coach coaches coaching 教练 执教",
  "football 橄榄球 美式足球", "song songs music 音乐 歌曲 唱歌", "dream dreams dreaming 梦想",
  "freedom liberty 自由", "building buildings architecture 建筑 建筑物",
  "farm farms farming 农业 农场", "impeached impeachment impeach 弹劾",
  "corn 玉米 苞米", "constitution constitutional 宪法", "law laws 法律 法律制度", "movie movies film films cinema 电影"
];
const aliases = new Map();
for (const group of groups) {
  const [key,...words] = group.split(" ");
  for (const word of [key,...words]) aliases.set(word,key);
}
function normalize(s) {
  return s.normalize("NFKC").toLowerCase().replace(/['’]s\b/g,"")
    .replace(/([a-z0-9])(\p{Script=Han})/gu,"$1 $2").replace(/(\p{Script=Han})([a-z0-9])/gu,"$1 $2")
    .replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
const canonical = term => aliases.get(term) || term;
const indexCache = new WeakMap();
function index(records) {
  if (indexCache.has(records)) return indexCache.get(records);
  const byTerm = new Map();
  for (const row of records) {
    const tags=[...row.topics.en,...row.topics.zh];
    if (tags.includes("paper straw")) tags.push("paper");
    for (const topic of tags) {
      const term = canonical(normalize(topic));
      if (!byTerm.has(term)) byTerm.set(term,new Set());
      byTerm.get(term).add(row.id);
    }
  }
  const lexicon = new Set([...byTerm.keys(), ...aliases.keys()]);
  const terms = [...lexicon].filter(key => byTerm.has(canonical(key))).sort((a,b) => b.length-a.length);
  const result = {byTerm,terms};
  indexCache.set(records,result);
  return result;
}

export function filterRecords(records,filters = {}) {
  return records.filter(row => (!filters.year || row.date.startsWith(filters.year)) &&
    (!filters.venue || row.topics.en.includes(filters.venue)) &&
    ["section","speaker","kind","platform"].every(field => !filters[field] || row[field] === filters[field]));
}

// Resolve the publishing site and explicit locations before the institutional speaker.
// A WhiteHouse.gov transcript can describe a speech delivered elsewhere.
const constraints = [
  ["platform","GovInfo (GPO)",/\b(?:govinfo(?: gov)?|gpo|dcpd)\b|总统文献汇编/g],
  ["platform","WhiteHouse.gov",/\b(?:whitehouse gov|(?:the )?(?:official )?white house (?:official )?(?:website|site))\b|白宫(?:官网|官方网站|网站)上?/g],
  ["venue","at the white house",/\b(?:at|in|inside) (?:the )?white house\b(?! (?:fact sheets?|statements?))|在\s*(?:美国)?白宫(?!的?(?:文件|声明|机构文件|情况说明))/g],
  ["speaker","Donald J. Trump",/\b(?:donald (?:j )?)?trump\b|唐纳德 特朗普|特朗普|川普/g],
  ["speaker","Mike Pence",/\b(?:mike )?pence\b|迈克 彭斯|彭斯|彭思/g],
  ["speaker","The White House",/\b(?:the )?white house\b|白宫/g],
  ["kind","prepared",/\bprepared (?:text|remarks|speech)\b|预备讲稿|预先撰写|预备稿|讲稿/g],
  ["kind","speech",/\b(?:transcripts?|spoken remarks)\b|讲话实录|演讲实录|实录/g],
  ["kind","institutional",/\b(?:fact sheets?|institutional|statements?)\b|(?:机构文件|情况说明|文件|声明)中?/g],
  ["platform","Trump White House Archives (NARA)",/\bnara\b|国家档案馆/g]
];
const commonEnglish = /\b(?:a|an|and|about|any|archive|also|related|topic|during|are|at|by|can|could|did|do|does|ever|find|for|from|give|has|have|he|his|i|in|is|it|me|mention(?:ed)?|of|on|or|please|planet|talking|discuss(?:ed|ing)?|policy|policies|reference|presidents?|vice|quote[s]?|quotation[s]?|remarks|said|say|says|show|some|spoke|speech|talk(?:ed)?|tell|that|the|there|to|us|was|what|when|where|which|who|why|with|wrote|you)\b/g;
const commonChinese = /美国|请问|哪些|有没有|对此|谈论|评价|言论|提起|说了什么|说了些|一段|一下|能否|如何评价|怎么看|如何看待|当时|怎么回事|谈到|提过|提及|相关|有关|评论|问题|这样|这次|内容|说过|提到|谈过|关于|怎么|什么|如何|真实|原话|引言|说法|总统|[还话们对是谁他说过了的吗呢谈在年和与有查找请给我讲]/gu;
// Within this reviewed collection only Trump speaks as president and only Pence as
// vice president. A title limits eligible speakers. It cannot change a byline.
// Run after platform names such as 总统文献汇编 and before removing filler words.
const chatTitles = [
  ["speaker","Mike Pence",/\b(?:vice president|vp)\b|副总统/g],
  ["speaker","Donald J. Trump",/\bpresident\b|总统/g]
];
function parse(query,byTitle=false) {
  const filters = {};
  let rest = query;
  for (const [key,value,re] of byTitle ? [...constraints,...chatTitles] : constraints) {
    rest = rest.replace(re,() => {
      filters[key] = filters[key] && filters[key] !== value ? "conflict" : value;
      return " ";
    });
  }
  rest = rest.replace(/\b(?:19|20)\d\d\b/g,year => {
    filters.year = filters.year && filters.year !== year ? "conflict" : year;
    return " ";
  });
  return {filters,rest:normalize(rest)};
}

function extract(rest,{terms,byTerm}) {
  let remaining = " " + rest + " ";
  const hits = new Map();
  for (const term of terms) {
    const literal = /\p{Script=Han}/u.test(term) ? term : " " + term + " ";
    if (remaining.includes(literal)) {
      const key = canonical(term);
      hits.set(key,byTerm.get(key));
      remaining = remaining.replaceAll(literal," ");
    }
  }
  return {hits:[...hits.values()],remaining};
}

function verbatim(row,query) {
  if (/\p{Script=Han}/u.test(query)) {
    const needle = query.replaceAll(" ","");
    return needle.length >= 2 && normalize(row.translation).replaceAll(" ","").includes(needle);
  }
  return query.length >= 4 && (" " + normalize(row.english) + " ").includes(" " + query + " ");
}

export function search(records,input,filters = {},byTitle=false) {
  const query = normalize(input);
  if (!query) return [];
  const selected = filterRecords(records,filters);
  // When the entire excerpt is pasted, a date or name inside it is part of the text.
  const pasted = selected.filter(r => normalize(r.english) === query || normalize(r.translation) === query);
  if (pasted.length) return pasted;
  const parsed = parse(query,byTitle);
  const pool = filterRecords(selected,parsed.filters);
  const {hits,remaining} = extract(parsed.rest,index(records));
  const residue = remaining.replace(commonEnglish,"").replace(commonChinese,"").trim();
  const filterOnly = !hits.length && !residue && Object.keys(parsed.filters).length > 0;
  if (!hits.length && !residue && !filterOnly) return [];
  // A person mentioned in the turkey context is not the speaker.
  if (/\bobama\b|奥巴马/.test(query) && !parsed.filters.speaker) return [];
  // Unknown subject words cannot be silently discarded just to return a result.
  const unknown = residue.split(/\s+/).filter(Boolean);
  const ranked = [];
  for (const row of pool) {
    const exact = verbatim(row,query) || (parsed.rest && verbatim(row,parsed.rest));
    const matched = hits.filter(set => set.has(row.id));
    if (!exact && !filterOnly && (!hits.length || matched.length !== hits.length)) continue;
    if (!exact && unknown.some(word => !verbatim(row,word))) continue;
    const terms = new Set([...row.topics.en,...row.topics.zh]);
    const precision = [...terms].filter(word => /[a-z]/.test(word) ?
      (" " + parsed.rest + " ").includes(" " + word + " ") : parsed.rest.includes(word)).length;
    const score = precision + (exact ? 10 : 0) + matched.reduce((n,set) => n + 1 + 1/set.size,0) +
      (row.topics.en.includes(parsed.rest) || row.topics.zh.includes(parsed.rest) ? 1 : 0);
    ranked.push({row,score});
  }
  if (!ranked.length) return conceptual(records,pool,parsed.rest,normalize);
  // Keep the earlier answer on a tie even in the newest-first view.
  // Pure filtering retains the order selected in the archive.
  return ranked.sort((a,b) => b.score-a.score ||
    (filterOnly ? 0 : a.row.verification.checked.localeCompare(b.row.verification.checked))).map(hit => hit.row);
}

const again = /^(?:(?:请问|请|那)?(?:还?有没?有|还有|再来|换|再给我|更多|其他|别的|类似|再找)(?:其他|别的|类似|相似|相关|更多|言论|一[句条个]|的|话|说法|引言|原话|例子|吗|呢|么|一些)*|(?:any |show |give me |anything )?(?:more|another|another one|others|anything else|similar quotes)(?: like (?:that|this)| please)?)$/;
export function conversation(records) {
  let last = "", previous = "", seen = new Set();
  return (question,filters = {}) => {
    const follow = again.test(normalize(question));
    const topic = follow ? last : question;
    const key = JSON.stringify([normalize(topic),filters]);
    if (key !== previous) seen = new Set();
    const matches = search(records,topic,filters);
    if (!follow) last = matches.length ? topic : "";
    previous = key;
    let hit = matches.find(r => !seen.has(r.id));
    if (!hit && !follow && matches.length) { seen.clear(); hit = matches[0]; }
    if (hit) seen.add(hit.id);
    return {question,hit,more:matches.length > seen.size,exhausted:follow && !hit && !!matches.length};
  };
}

// Chat has no visible filters. A plain name, year or location cannot establish
// relevance on its own. The archive browser keeps its original filter-only search.
export function chatSearch(records,input,{automatic=false}={}) {
  if (!records || !input || /https?:\/\/|www\.|[<>]/i.test(input)) return [];
  const query=normalize(input);
  if (!query) return [];
  const matches=search(records,input,{},true);
  if (!matches.length) return [];
  const exact=matches.filter(r=>normalize(r.english)===query || normalize(r.translation)===query);
  if (exact.length) return exact;
  const {rest}=parse(query,true);
  const {hits}=extract(rest,index(records));
  const subject=rest.replace(commonEnglish,"").replace(commonChinese,"").trim();
  if (!hits.length && (!subject || (automatic && subject.length<4))) return [];
  if (!automatic) return matches;
  // Do not treat broad context (e.g. a luncheon venue) as the subject of the quote.
  const incidental=/^(?:lunch|work|press|media|reporters?|questions|news|工作|午餐|记者|提问|媒体|新闻)$/;
  const words=subject.split(/\s+/).filter(Boolean);
  if (hits.length===1 && words.length===1 && incidental.test(subject)) {
    return matches.filter(r=>verbatim(r,subject));
  }
  return matches;
}
