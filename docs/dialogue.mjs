// Ranking is for fictional replies only. It never supplies terms to the archive.
import {pools} from "./repertoire.mjs";

export function normalize(text) {
  return text.normalize("NFKC").toLowerCase()
    .replace(/[’']/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
}

// Each row contains specific phrases, ordinary cues, then incidental words.
// A cue contributes once per tier. The order breaks otherwise equal scores.
const lexicon = [
  ["shutdown", /\b(?:government (?:shutdown|shut(?:s|ting)? down|closure)|funding (?:gap|lapse)|lapse in (?:appropriations|funding)|furloughs?|(?:government|federal) (?:offices?|departments?|agencies) (?:close|closed|closing) (?:due to|for) (?:a )?(?:lack of|insufficient|no) (?:money|funding|funds))\b|停摆|停擺|政府.{0,5}(?:关门|關門|没钱开门|停止运转|无法运转)/,
    /\b(?:shutdowns?|shut down the government|run out of funding)\b|断供|拨款中断/],
  ["ai", /\b(?:ai|a i|artificial intelligence|chat ?bots?|chat ?gpt|llm[s]?|language models?|machine learning|generative|deepfakes?|robots?|neural networks?)\b|人工智[能慧]|大模型|语言模型|机器人|机器学习|生成式|生成模型|智能助手|深度学习|深度伪造|算法/,
    /\b(?:algorithms?|prompts?|automation|digital assistant|machine .{0,25}(?:creat|writ|think|learn|compos)\w*)\b|自动化|智能写作/],
  ["decor", /\b(?:renovat\w*|remodel\w*|redecorat\w*|interior design|ballrooms?|gold leaf|wallpaper)\b|装[修潢]|翻修|翻新|改建|宴会厅|舞厅|镀金|金箔|墙纸|刷漆|椭圆形?办公室.{0,12}(?:布置|铺|色|换|材料|设计)/,
    /\b(?:paint\w*|carpets?|rugs?|oval office|sofas?|couch(?:es)?|curtains?|wall color|furniture|architecture|architects?|construction|buildings?)\b|椭圆形?办公室|窗帘|油漆|墙面|装饰|地毯|沙发|建筑|家具|重建|扩建/],
  ["space", /\b(?:mars|red planet|astronauts?|rockets?|zero gravity|space ?(?:x|craft|ships?|station|travel|force)|nasa|moon|lunar|apollo|galax\w+|orbits?|weightless\w*)\b|太空|宇航|航天|火箭|飞船|登月|月球|月亮|火星|失重|阿波罗|星际|外星(?:人|生命|文明|球|飞船|生物|探测|世界|来客|$)|宇宙|星球|真空/,
    /\b(?:space|planets?|aliens?|gravity|satellites?)\b|卫星|引力|行星/],
  ["transit", /\b(?:traffic|commut\w+|potholes?|infrastructure|motorcades?|railways?|subways?|highways?|freeways?|gridlock|bumper to bumper|rush hour|roadworks?|railroads?)\b|堵车|塞车|通勤|交通|基础设施|基建|公路|地铁|高铁|火车|铁路|车队|车祸|[早晚]高峰|路况|路[好难]走|路上堵|修路|修桥|路面|航班/,
    /\b(?:trains?|bus(?:es)?|roads?|bridges?|airports?|flights?|planes?|bicycles?|cabs?|driv(?:e|ing)|tunnels?|parking|cars?)\b|公交|机场|桥梁|大桥|隧道|开车|飞机|坐车|停车|高峰|道路/],
  ["sport", /\b(?:sports?|golf\w*|football|soccer|baseball|basketball|tennis|olympic\w*|birdies?|bogeys?|hole in one|tee (?:off|time)|touchdowns?|athletes?|coaches|coach|stadiums?)\b|体育|高尔夫|橄榄球|足球|网球|篮球|棒球|奥运|教练|球队|球赛|运动员|冠军|夺冠|进球|加时赛/,
    /\b(?:games?|scores?|playoffs?|referees?|tournaments?|championships?)\b|比赛|球场|打球|比分|裁判/],
  ["weather", /\b(?:weather|forecast\w*|(?:going to |will |its )pour(?:ing)?|downpours?|heat ?waves?|rain\w*|snow\w*|hurricanes?|storms?|windy|winds?|drought|temperature\w*|sunny|thunder\w*)\b|天气|风暴|下雨|阵雨|暴雨|[大细小淋]雨|下雪|积雪|高温|热浪|寒潮|气温|暴雪|台风|刮风|大风|风.{0,6}[刮吹]|冷空气|晴天/,
    /\b(?:freezing|hot outside|cold outside|climate|humidity|umbrellas?)\b|好热|太热|太冷|好冷|雨伞|气候|湿度/],
  ["diplomacy", /\b(?:diploma(?:cy|ts?|tic)|foreign (?:policy|guests?|leaders?)|state (?:visits?|dinners?)|ambassadors?|summits?|interpreters?|handshakes?|embass\w+|treaties|treaty)\b|外交|国宴|大使|使节|接见外宾|外宾|礼宾|国际关系|峰会|国事访问|口译|外国元首/,
    /\b(?:protocol|negotia\w+|allies|shake hands|delegations?|a toast|etiquette)\b|谈判|盟友|握手|礼仪|举杯|敬酒|会晤|代表团|出访/],
  ["holiday", /\b(?:thanksgiving|christmas|holidays?|turkeys?|easter|halloween|new years?|vacations?|spring break)\b|感恩节|圣诞|火鸡|假期|度假|放假|休假|新年|万圣节|春节|过节/,
    /\b(?:weekends?|days? off|time off|festivals?)\b|周末|假日|元旦|长假/],
  ["budget", /\b(?:budget\w*|deficits?|fiscal|tax(?:es|ation|payer\w*)?|debt|inflation|treasury|appropriations?|government spending|national debt)\b|财政|赤字|预算|入不敷出|国库|收支|国债|债务|开支|超支|税[收款率务]|[报纳征加减]税|通胀|通货膨胀|经费/,
    /\b(?:money|spending|econom\w*|savings?|save money|funding|expenses?|spend|finance\w*|prices?)\b|花钱|省钱|存钱|经济|开销|成本|物价|拨款|费用/],
  ["congress", /\b(?:congress\w*|senat\w+|house of representatives|filibusters?|legislation|legislators?|veto\w*|parliament\w*)\b|国会|[参众]议[院员]|议员|法案|表决|立法|两院|听证会|修正案|否决|弹劾/,
    /\b(?:committees?|bills?|votes?|voting|hearing|amendments?|laws?|impeach\w*)\b|委员会|投票|法规|法律/],
  ["culture", /\b(?:films?|movies?|cinema|hollywood|oscars?|portraits?|orchestras?|books?|memoirs?|big screen|red carpet|premieres?|concerts?|musicals?|museums?|culture)\b|电影|文化|肖像|画像|博物馆|回忆录|音乐|乐团|艺术|演唱会|好莱坞|奥斯卡|导演|演员|交响|唱[歌片]|首歌|歌曲|画展/,
    /\b(?:songs?|art|artists?|bands?|galleries|concert|theat(?:er|re)|acting|singing|novels?|painting)\b|舞台|作家|图书|看书|乐队/],
  ["tech", /\b(?:wi ?fi|routers?|passwords?|printers?|copiers?|mics?|microphones?|laptops?|smartphones?|internet|broadband|bluetooth|teleprompters?|networks?|cloud (?:storage|computing|backup|services?)|connectivity)\b|密码|打印机|复印机|话筒|麦克风|提词器|无[线線]网|断网|掉线|路由器|上网|断线|宽带|蓝牙|手机|电脑|网络|充电|死机/,
    /\b(?:mike (?:on|switched)|chargers?|batter(?:y|ies)|tech(?:nology)?|phones?|computers?|cameras?|apps?|electronics?|signal|server|software)\b|信号|技术|软件|电池|摄像机|相机|科技/],
  ["food", /\b(?:coffees?|espressos?|lattes?|straws?|fridges?|refrigerators?|pantr\w+|breakfast|sandwich(?:es)?|burgers?|pizzas?|doughnuts?|donuts?|milkshakes?|kitchens?)\b|午间|工作餐|午[饭餐]|[早晚][饭餐]|咖啡|拿铁|三明治|冰箱|吸管|甜甜圈|汉堡|厨房|饮食|吃什么|吃啥|披萨|饼干/,
    /\b(?:lunch\w*|soup|dinner|snacks?|food|menus?|eat(?:ing)?|meals?|desserts?|cakes?|drinks?|bread|tea|wine|chefs?|hungry|fries)\b|食物|菜[单谱]|吃[饭点]|喝[茶汤]|饿|餐[厅桌]|点心|饮料|甜[点品]|薯条|厨师|红酒|葡萄酒/],
  ["daily", /\b(?:bathrobes?|mirrors?|alarm clock|slippers?|mornings?|pyjamas|pajamas|laundry|sleep\w*|bedroom|residence|wake up|daily (?:routine|life)|privacy)\b|日常|镜子|起床|上床|熄灯|睡[衣觉眠]|早起|官邸|洗衣|拖鞋|作息|卧室|隐私|生活/,
    /\b(?:living|live|upstairs|home|chores?|naps?|bedtime|day like)\b|住[在进]|午休|家务|平时/,
    /\b(?:white house|west wing)\b|白宫|西翼/],
  ["press", /\b(?:press (?:room|corps|conference|briefing|secretary)|headlines?|off the record|pressers?|newsrooms?|news conference)\b|记者[会席]|新闻发布会|发布会|招待会|头条|发言人|泄密|爆料/,
    /\b(?:reporters?|interviews?|journalists?|media|press|leaks?|podium|briefings?|news)\b|记者|新闻|媒体|采访|提问|讲台|猛料/],
  ["absurd", /\b(?:duck\w*|panic|emergenc\w+|crisis|crises|mayday|absurd|ridiculous|lost and found)\b|鸭子|荒唐|荒谬|紧急|告急|救急|出大事|危机|大事不妙|救命|失物招领/,
    /\b(?:missing|misplac\w+|lost|cant find|help|disaster|catastroph\w*)\b|丢了|丢失|找不到|不见了|怎么办才好/],
  ["work", /\b(?:meetings?|inbox|emails?|productivity|paperwork|efficiency|autographs?|signatures?|scheduling|workload|deadlines?|memos?)\b|会议|效率|工作|签[名署字]|开会|邮件|文书|加班|待办|行政|审批|公文|批文|签.{0,6}文件/,
    /\b(?:brief\w*|files?|staff|sign|schedules?|agendas?|calendars?|desks?|advisers?|administration|follow ?up|offices?)\b|办公|日程|日历|议程|简报|内阁|追问|报告|秘书|幕僚|上班/,
    /\b(?:at work|work (?:tips|day|life|routine|schedule|hours)|go to work|office hours)\b|^work$/]
];

// Anchor short reactions. A question that names a new subject always gets a fresh pass.
const reactions = [
  ["why", /^(?:how so|care to (?:explain|elaborate)|why would you (?:say|do) that|how do you know that|怎么会这样|怎么讲|说来听听|能讲明白点|这又是为什么|这是什么道理)$/],
  ["doubt", /^(?:no seriously|is that a joke|why (?:should|would) i believe (?:that|you)|you cant be serious|这也行|真的是这样|你说得倒轻巧|你(?:没|又在)开玩笑|你这就算回答了)$/],
  ["why", /^(?:why(?: is that| exactly| though| not)?|how come|what do you mean(?: by that)?|explain(?: that| it| further)?|elaborate|walk (?:us|me) through (?:this|that|it)|go into detail|why do you (?:think|say) (?:so|that)|what makes you (?:think|say) that|tell me why|i dont (?:get|understand) it|(?:我|你怎么|你|那|这|再|能)?(?:为啥|为什么|怎么会|何以见得|什么意思|怎么个意思|解释|说清楚|说仔细|讲具体|说详细|展开|细说|详细|没听明白|没搞懂|没听清|没听懂|没看懂|听不懂|不明白|看不懂|怎么说|具体)(?:一点|一下|说说|说|讲讲|解释|点|这个|的)?)$/],
  ["doubt", /^(?:(?:are you |is (?:this|it|that) |you |oh )?(?:really |quite |absolutely )?(?:sure|serious|kidding|joking|really|certain|seriously|true|for real|right|no way|isnt it|how can that be|that makes no sense|do you really think so|are you kidding me|(?:are you )?pulling my leg|prove it|i doubt it|i dont believe you)(?: about (?:that|it)| though)?|(?:真有|真的|你是|你在|你真|可?你当真|你|这|那|就|别|是)?(?:确定|相信|当真|真的|认真|可能|靠谱|就这|对|这么简单|开玩笑|逗我|逗了|不信|我不信|说笑|有把握|这么想|难道不是|难道合理|又怎么样|怎么可能|凭什么|不会吧)(?:的|了)?)$/],
  ["more", /^(?:(?:and |any |give me |tell me |show me |how about )?(?:more|one more|another(?: one)?|go on|keep going|what (?:else|next)|then|anything else|other thoughts|others|next|continue|similar (?:ones|examples)|another (?:example|joke|quote|answer))(?: like (?:that|this))?|(?:那|请|能不能|你)?(?:还?有没有|还有|再给我来|再给我|再来|再说|再讲|再举|换|然后|接着|别的|其他|更多|下一个|有类似|类似|说说|继续|后来|换个)(?:其他|别的|类似|相似|更多)?(?:的|一个|一[句条段个]|点|一些)?(?:话|例子|笑话|回答|故事|说法|没|原话|引言|说说|讲讲)?)$/]
];

export function reactionTo(text) {
  if (text.length>70) return;
  const plain = text.replace(/^(?:but |so |can you |could you |would you (?:care to )?|mind if i ask |please |等等 ?|请问|可是|所以|那么|(?:你|您)?(?:可以|可否|能否|能不能)|请)/,"")
    .replace(/(?: please|[啊呀吗呢嘛吧呗])$/,"");
  if (/^(?:(?:do you have |is there )?(?:a second|another|one more)(?: one)?(?: on (?:that|the) (?:same )?topic)?|(?:同一话题|这个话题|类似的)?还(?:能|找得到|能找到|有)(?:找[到出])?(?:另一|第二|别的|其他)(?:个|句|条|例子|说法|的吗)?)$/.test(plain)) return "more";
  return reactions.find(([,pattern])=>pattern.test(text) || pattern.test(plain))?.[0];
}

export function classify(question,previous="general") {
  const raw=normalize(question);
  // Contrastive pivots discard the abandoned subject, even if its name was repeated.
  const text=raw.replace(/^.*(?:换个?话题|改[聊谈说]|先?不(?:说|谈|聊|管).{0,20}? |转到|说回|\b(?:moving on to|instead lets|switch(?:ing)? (?:gears|to)|change (?:of )?(?:the )?subject)\b)/u,"")
    .replace(/^forget .+? (?:lets |now |what about |how about )/u,"").trim();
  const reaction = raw===text && reactionTo(text);
  if (reaction) return {topic:previous,intent:reaction};
  // Topic introductions tend to follow incidental venues and speakers.
  const focus=text.split(/\b(?:about|regarding|concerning)\b|关于|有关|想聊|谈谈|(?:发布会|记者会|招待会|记者|新闻|议员|国会)(?:上|上又)?(?:来问|提问|问|谈到?|讨论|聊聊)/).at(-1).trim();
  let best = 0, topic="general";
  for (const [key,strong,ordinary,weak] of lexicon) {
    let score = 7*strong.test(text) + 4*ordinary.test(text) + Number(weak?.test(text) || 0);
    if (focus!==text && (strong.test(focus) || ordinary.test(focus))) score+=5;
    if (key==="tech" && /\bclouds?\b/.test(text) && /\b(?:files?|photos?|data|storage|backups?|drives?|servers?)\b/.test(text)) score+=8;
    if (score>best) {
      best=score;
      topic=key;
    }
  }
  return {topic,intent:"new"};
}

// Only break ties inside a scene/topic. Explicit subjects such as a printer
// beat a random phone joke, but the just-used line is never repeated.
const focus = {
  wifi:/wi ?fi|无线|断网|网络|掉线/, router:/router|wi ?fi|路由器|掉线|网络/,
  password:/password|密码/, printer:/print|copier|打印|复印/, phone:/phone|手机/,
  mic:/\bmic(?:rophone)?s?\b|话筒|麦克风/, battery:/charg|batter|电池|充电/, camera:/camera|相机/,
  coffee:/coffee|latte|espresso|咖啡|拿铁/, fridge:/fridge|refrigerator|pantry|冰箱/,
  breakfast:/breakfast|早餐|早饭/, soup:/soup|汤/, straw:/straw|吸管/, lunch:/lunch|午[饭餐]/,
  sandwich:/sandwich|午饭|午餐|lunch|三明治/, meeting:/meeting|开会|会议/, signature:/sign|签/,
  calendar:/calendar|schedul|日程|日历/, inbox:/email|inbox|邮件/,
  turkey:/turkey|thanksgiving|火鸡|感恩/, christmas:/christmas|圣诞/, vacation:/vacation|假/,
  golf:/golf|birdie|bogey|tee time|高尔夫/, football:/football|橄榄球/, art:/portrait|肖像/, book:/book|回忆录/,
  rain:/rain|雨/, wind:/wind|风/, snow:/snow|雪/, movie:/movie|film|电影/, music:/music|song|音乐|歌/,
  mars:/mars|red planet|火星/, moon:/moon|lunar|月/, rocket:/rocket|火箭/,
  traffic:/traffic|motorcade|堵车|车队/, bridge:/bridge|桥/, train:/train|火车|高铁/,
  paint:/paint|油漆|刷漆|椭圆形?办公室.{0,12}(?:布置|铺|色|换|材料|设计)/, oval:/oval|椭圆/, gift:/gift|礼物/, duck:/duck|鸭/, lost:/lost|找不到|丢/,
  bill:/bill|法案/, emergency:/emergency|crisis|紧急|危机/, speech:/speech|write|写|讲稿/,
  mirror:/mirror|镜子/, handshake:/handshake|shake hands|握手/, committee:/committee|委员会/,
  prompter:/prompter|提词器/, robot:/robot|机器人/, assistant:/assistant|助手/, summary:/summar|摘要|总结/,
  portrait:/portrait|fingers?|画像|肖像|手指/, captcha:/captcha|验证码|我不是机器人/,
  loop:/loop|each other|互相|循环/, debt:/debt|deficit|国债|赤字|债务/,
  cut:/\b(?:trim|cuts?|cutting)\b|削减|紧缩/, translate:/interpret|translat|翻译|口译/,
  gravity:/gravity|weightless|引力|失重/, coach:/coach|教练/, baseball:/baseball|棒球/,
  podium:/podium|lectern|讲台/, curtains:/curtains?|窗帘/, nap:/nap|午休|午睡/,
  leak:/leak|泄密|爆料/, headline:/headline|头条/, record:/off the record|不(?:作|做)?记录|不公开/,
  last:/last question|最后一(?:个)?问/, question:/questions?|问题/, hearing:/hearing|听证/,
  votes:/votes?|voting|投票|表决/, filibuster:/filibuster|拉布|冗长辩论/,
  sofa:/sofa|couch|沙发/, ballroom:/ballroom|宴会厅|舞厅/, gold:/gold|金箔|镀金/,
  toast:/\btoasts?\b|敬酒|举杯|干杯/, ceiling:/ceiling|上限/, newyear:/new year|新年|元旦/,
  alarm:/alarm|morning|起床/, tax:/tax|税/, midnight:/midnight|午夜/
};

export function draw(scene,topic,question,history,random=Math.random) {
  const pool=pools.get(scene+"/"+topic);
  const blocked=new Set();
  for (const id of history) {
    if (blocked.size>=pool.length-1) break;
    if (pool.some(r=>r.id===id)) blocked.add(id);
  }
  const available=pool.filter(r=>!blocked.has(r.id));
  const text=normalize(question);
  const preferred=available.filter(r=>focus[r.slug]?.test(text));
  const choices=preferred.length ? preferred : available;
  return choices[Math.floor(random()*choices.length)];
}
