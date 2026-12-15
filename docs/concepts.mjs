// Small, local fallback for paraphrases. Keys are concepts, never document
// IDs. A concept must occur in the reviewed excerpt, translation or tags.
// Whole English words and longest Han phrases prevent substring collisions.
const vocabulary=[
  "turkey|turkeys|火鸡|火雞", "bird|birds|鸟儿|鸟", "thanksgiving|感恩节|感恩節",
  "concede|refused to concede|wouldn t accept|不认输|不肯认输|不服输|拒绝认输",
  "recount|count again|recounting|result of the count|重新计票|重新点票|重数选票|再数一遍|重新数票",
  "vote|votes|ballot|ballots|投票|选票|票", "pardon|pardoned|pardoning|赦免|特赦",
  "space|outer space|cosmos|太空|外太空|宇宙|航天", "vacuum|真空", "apollo|阿波罗",
  "mars|red planet|火星|红色星球|红色行星", "flag|stars and stripes|us flag|american flag|国旗|星条旗|美国国旗",
  "astronaut|astronauts|太空人|宇航员|航天员", "rocket|rockets|火箭",
  "launch|launching|launched|升空|发射", "plant|planting|planted|插到|插在|插上",
  "road|roads|highway|highways|roadwork|公路|修路|道路", "construction|building|建设|施工|建造",
  "project|projects|工程|项目", "old|older|aging|ageing|growing old|年纪大了|人都老了|老了|变老",
  "farm|farms|farmland|农庄|农场|农田", "heirs|heir|inheriting|inheritance|inherit|继承人|继承|遗产",
  "family|relatives|亲人|亲属|家人|家庭", "tax|taxes|taxation|征税|税收|税务",
  "employment|jobs|hiring|hire|hired|recruiting|雇人|用工|招工|雇佣|就业",
  "trade|trading|贸易|经贸", "manufacturing|manufacture|制造业|制造",
  "first lady|第一夫人", "france|french|法国|法式", "wine|wines|reds|红酒|葡萄酒|佳酿",
  "japan|japanese|日本", "talks|negotiations|谈判|磋商",
  "press|reporters|media|journalists|记者|媒体|新闻界", "small talk|chit chat|smalltalk|寒暄|客套|闲聊",
  "governor|governors|州长", "speech|speeches|演讲|讲话", "worker|workers|working|工人|工人们",
  "art|artist|arts|艺术|画家", "monument|landmark|纪念碑|地标", "masterpiece|杰作", "canvas|画布|画卷|一幅画", "country|nation|国家|国土",
  "asia|asian|亚洲", "12 day|twelve day|十二天|12 天", "trip|trips|travel|visit|出访|之行|行程|访问|旅行",
  "vaccine|vaccines|vaccination|疫苗|接种", "approval|approvals|permits|审批|获批|批准|许可",
  "development|developing|研发|研制", "infinity|forever|endless|无穷|天荒地老|地老天荒|没完没了",
  "straw|straws|吸管|纸管|饮管", "plastic|plastics|塑料|塑胶", "paper|纸质|纸做|纸",
  "packaging|package|packaged|wrapped|wrapper|wrap|包装|裹着|包裹", "cost|price|expensive|costly|价钱|成本|贵|不划算",
  "multiple|several|好几根|多根|不止一根", "wildfire|wildfires|forest fires|森林火灾|山火|野火",
  "firefighters|firefighter|fire crews|消防员|消防人员", "lawsuit|litigation|诉讼|官司",
  "economy|economic|经济", "drilling|drill|开钻|打井|钻井", "oil|petroleum|石油|原油",
  "artificial intelligence|ai|a i|人工智能|人工智慧", "safety|safe|安全|安全性",
  "fake news|false news|bogus reporting|假新闻|假消息|虚假报道|虚假新闻",
  "audience|crowd|listeners|people in the room|听众|观众|台下", "iq|intelligence|smart|智商|智力|脑子|聪明|好使",
  "bored|boredom|tired of listening|无聊|厌倦|听烦",
  "arch|arc de triomphe|triumphal arch|拱门|凯旋门", "paris|parisian|巴黎",
  "larger|bigger|更大|大一点", "coin|coins|纪念币|硬币", "meeting|meet|见面|会面|见到|见他",
  "choice|chose|choose|chosen|picking|选择|两个选项|选项|二选一|选|宁肯|宁愿",
  "grass|lawn|草坪|草地|草皮", "wet|soaking|soggy|soaked|drenched|潮湿|湿透|湿漉漉|湿的",
  "rain|raining|rainfall|下雨|降雨", "no rain|without rain|didn t rain|没下雨|不下雨|没降雨", "two weeks|a fortnight|两周|两个星期",
  "cushion|cushions|seat pad|seat pads|坐垫|座垫|椅垫", "inch|inches|英寸", "four|4|四",
  "hotline|hot line|tip line|phone|热线|电话", "fraud|fraudulent|欺诈|诈骗",
  "tips|whistleblower|举报人|举报|线索", "ring off the hook|ringing off the hook|swamped with calls|响个不停|打爆",
  "accord|agreement|协议|协定", "name|named|naming|be called|名字|命名|取名",
  "golf|golfers|golfing|高尔夫|高尔夫球", "golf course|球场|高尔夫球场",
  "coach|coaches|coaching|教练|执教", "song|songs|music|音乐|歌|歌曲",
  "constitution|constitutional|宪法", "liberty|freedom|自由", "heroes|hero|英雄"
];

const lexicon=new Map();
for (const entry of vocabulary) {
  const words=entry.split("|");
  for (const word of words) lexicon.set(word,words[0]);
}
const phrases=[...lexicon.keys()].sort((a,b)=>b.length-a.length)
  .map(word=>/^[a-z0-9]/.test(word)?"\\b"+word+"\\b":word);
const find=new RegExp(phrases.join("|"),"gu");
function scan(text) {
  const keys=new Set();
  const rest=text.replace(find,match=>{
    keys.add(lexicon.get(match));
    return " ";
  });
  return {keys,rest};
}

// Only grammatical scaffolding is expendable. Unknown content (names,
// numbers, qualifiers, negations) must not silently become a broad match.
const fillerEn=/\b(?:a|the|an|i|it|we|they|us|he|she|him|his|her|you|their|them|that|this|one|which|what|how|did|do|does|was|were|when|who|why|where|is|are|be|had|have|has|would|can|could|and|of|on|to|for|there|as|by|during|in|than|or|like|about|at|with|over|also|yet|once|please|original|exact|actually|really|still|seemingly|according|instead|said|says|say|quote|line|bit|tell|show|find|give|me|mention|mentioned|want|wanted|talk|talked|talking|ask|asked|describe|described|joke|joked|joking|compare|compared|comparing|comparison|suggest|make|play|word|result|example|new|own|time|wait|waiting|after|ago|uses?|between|predicted|ought|bear|sending|out)\b/g;
const fillerZh=/扯到|一块儿|放在一起|大家|群人|人群|请问|有没有|帮忙|帮我|说过|说起|提到|提及|提过|谈过|讲过|怎么|什么|哪句|哪个|哪颗|哪只|哪位|这句话|这段话|那句话|那一段|那段|这句|关于|有关|原话|原句|原文|找找|给我|看过|能否|是否|那个|这件事|打趣|玩笑|打了个比方|比作|比成|比喻|双关|一下|材料|外头|里面|特别|一直|有位|有个|[啥他她们你说谈讲的还要吗呢啊么过这那谁哪在到上里把用拿和与及了是有想等来个能给才再都也呀句杯得座跟建比却会被]| /gu;
const indexed=new WeakMap();
export function conceptual(records,pool,text,normalize) {
  if(!pool.length || !text || text.length>220) return [];
  const {keys,rest}=scan(text);
  if(keys.size<2 || rest.replace(fillerEn," ").replace(fillerZh,"").trim()) return [];
  if(!indexed.has(records)) {
    const index=new Map();
    for(const r of records) {
      const content=[r.english,r.translation,...r.topics.en,...r.topics.zh];
      // Keep tag boundaries and derive only safe parent categories.
      const evidence=new Set(content.flatMap(value=>[...scan(normalize(value)).keys]));
      if(evidence.has("turkey")) evidence.add("bird");
      if(r.kind==="speech") evidence.add("speech");
      for(const key of evidence) {
        if(!index.has(key)) index.set(key,new Set());
        index.get(key).add(r.id);
      }
    }
    indexed.set(records,index);
  }
  const sets=[...keys].map(k=>indexed.get(records).get(k));
  if(sets.some(s=>!s) || !sets.some(s=>s.size<=5)) return [];
  const agreed=pool.filter(r=>sets.every(s=>s.has(r.id)));
  return agreed.length===1 ? agreed : [];
}
