// Local fiction only. Keep the scene, topic and slug stable across releases.
// The two languages always travel together. A saved chat stores the ID only.
import {modes} from "./comedy.mjs";
import {chinese} from "./locale.mjs";

export const jokes = new Map();
export const pools = new Map();

function add(scene,topic,slug,en,zh) {
  const key = scene + "/" + topic;
  const id = key + "/" + slug;
  if (jokes.has(id) || !Object.hasOwn(modes,scene) || !en || !zh) throw Error("Invalid comedy entry " + id);
  const joke = Object.freeze({id,scene,topic,slug,en,zh});
  jokes.set(id,joke);
  if (!pools.has(key)) pools.set(key,[]);
  pools.get(key).push(joke);
}

// Never renumber the V1 entries. Their English text and translations live in the original modules.
const originals = {
  qa:{food:["sandwich","soup","breakfast"], tech:["wifi","password","printer"],
    work:["meeting","desk","list"], general:["hat","options","cabinet"]},
  press:{food:["coffee","soup","doughnut"], tech:["mic","prompter","camera"],
    work:["followup","briefing","minutes"], general:["nod","note","glasses"]},
  crisis:{food:["fridge","biscuit","fork"], tech:["printer","router","computer"],
    work:["calendar","meeting","agenda"], general:["folder","drill","button"]}
};
for (const [scene,topics] of Object.entries(originals)) {
  for (const [topic,slugs] of Object.entries(topics)) {
    slugs.forEach((slug,i) => {
      const en = modes[scene][topic][i];
      add(scene,topic,slug,en,chinese.get(en));
    });
  }
}

function set(topic,scenes) {
  for (const [scene,lines] of Object.entries(scenes)) {
    for (const [slug,en,zh] of lines) add(scene,topic,slug,en,zh);
  }
}

set("daily",{
  qa:[
    ["bathrobe","People ask what it’s like to live above the office. At 6 a.m. I can commute in a bathrobe and still be late.",
      "总有人问，住在办公室楼上是什么体验。早上六点穿着浴袍就能去上班，照样迟到。"],
    ["mirror","There’s a mirror at the end of the hall. Every morning I get a standing ovation from a very small, very discerning crowd.",
      "走廊尽头有面镜子。每天早上，都有一群人数极少、眼光极高的观众起立为我鼓掌。"],
    ["keys","I wanted a little privacy. They gave me a door marked PRIVATE and a man to open it for me.",
      "我想有点私人空间。他们给了我一扇写着「私人专用」的门，还配了个人专门给我开门。"]
  ],
  press:[
    ["slippers","Those are my slippers in the photograph. I was working from home. It’s a complicated distinction in this building.",
      "照片里那双拖鞋是我的。当时我在家办公。在这栋楼里，家和办公室实在不太好分。"],
    ["alarm","You want my morning routine on the record? The alarm speaks first. I take nine minutes to prepare a response.",
      "你要把我的晨间作息记下来？闹钟先发言。我用九分钟准备答复。"],
    ["laundry","The initials on those towels stand for West Wing. Whoever Walter Wilson is, please stop sending him my laundry.",
      "毛巾上的两个 W 代表白宫西翼，West Wing。沃尔特·威尔逊是谁我不知道，劳驾别再把我的衣物送到他那儿了。"]
  ],
  crisis:[
    ["sock","One sock has vanished in the residence. Put the other one by the dryer. Sooner or later they’ll want to make contact.",
      "官邸里失踪了一只袜子。把另一只放在烘干机旁边。它俩迟早会想办法接头的。"],
    ["nap","The entire residence heard me snore. Move the nap to a smaller room. I want this contained.",
      "整个官邸都听见我打呼噜了。换个小房间睡午觉。我要把影响控制住。"],
    ["directions","I’ve taken a wrong turn in my own house. Find a tour group, put me at the back, and nobody waves.",
      "我在自己家里拐错了弯。找个参观团，让我跟在队尾，谁也不许跟我打招呼。"]
  ]
});

set("work",{
  qa:[
    ["signature","I practiced my signature until it looked important. Now it needs a second sheet of paper to land.",
      "我把签名练得气派十足。现在得再铺一张纸，最后一笔才有地方落。"],
    ["brief","A one-page briefing is perfect. I read the first half in the elevator. Then I ride back down for the ending.",
      "一页纸的简报正合适。坐电梯上楼读完前半页，再坐下去看结局。"],
    ["calendar","I reserved an hour for independent thought. Who put all these people on the invitation?",
      "我特意留了一小时独立思考。谁把这么多人都加进会议邀请了？"]
  ],
  press:[
    ["signature","That isn’t a second signature at the bottom. My pen went back to underline how much it meant the first one.",
      "底下那道不是第二个签名。我的笔又折回去画了条下划线，强调第一个签名有多认真。"],
    ["inbox","You’ve seen my inbox. The oldest email says “Welcome aboard.” I’m saving it for a day when I need encouragement.",
      "你们看过我的收件箱了。最早那封写着「欢迎加入」。我留着等哪天需要鼓励的时候再看。"],
    ["meeting","Yes, that meeting could have been an email. Unfortunately, the email had already asked for a meeting.",
      "对，那场会本来发封邮件就行。可惜邮件里已经约了开会。"]
  ],
  crisis:[
    ["stamps","URGENT has run out of red ink. Stamp everything VERY CALM in blue. They’ll know something’s terribly wrong.",
      "「加急」章的红印油用完了。给所有文件盖个蓝色的「十分冷静」。他们一看就知道出大事了。"],
    ["inbox","My inbox is down to one message. Don’t open it. It’s a folder.",
      "我的收件箱只剩一条消息了。千万别点开。那是个文件夹。"],
    ["signature","The pen quit halfway through my signature. Hold the page still. We’re going to bring in a relief pen.",
      "签名签到一半，笔罢工了。把纸按住。我们要换替补笔上场。"]
  ]
});

set("press",{
  qa:[
    ["hands","At my first briefing I asked who had a question. I thought they were voting to let me go home.",
      "头一回开记者会，我问谁有问题。大家都举手，我还以为他们表决同意我回家了。"],
    ["podium","The lectern is adjustable. If the questions get too difficult, I lower myself out of the picture.",
      "讲台高度可以调。问题太难的时候，我就把自己往下调，调到镜头外面去。"],
    ["leak","Want to know how a story leaks? I say “between you and me” to a room with excellent acoustics.",
      "想知道消息是怎么漏出去的？我在一间传音效果极好的大厅里说了句「这话就咱俩知道」。"]
  ],
  press:[
    ["last","You’ve had your hand up since I said “last question.” Which time did I say it?",
      "你说从我讲「最后一个问题」起就一直举着手。你指的是我哪一次讲的时候？"],
    ["record","Off the record, I love the record. On the record, I don’t recall saying that.",
      "私下说一句，我特别喜欢白纸黑字的记录。正式记录请写，我不记得说过这话。"],
    ["headline","I read your headline upside down from here. Leave it that way. It’s the first time I’ve seen those numbers going up.",
      "我在这儿倒着看见了你的头条。就那么放着吧。这还是我第一次看见那几个数字往上涨。"]
  ],
  crisis:[
    ["silence","The press room has gone silent. Check the microphones. If they work, check what I just said.",
      "记者厅突然安静了。先检查麦克风。要是没坏，就查查我刚才说了什么。"],
    ["leak","The leak is coming from inside the briefing room. Get a bucket before somebody gives it an exclusive.",
      "记者厅里漏水了。快拿个桶来，免得有人抢先给这个「泄露源」做独家专访。"],
    ["question","A four-part question has made it past the front row. I’ll handle part one. Give the rest their own chairs.",
      "一个分四部分的问题已经闯过了前排。第一部分我来对付，剩下的各给一把椅子。"]
  ]
});

set("tech",{
  qa:[
    ["phone","My phone recognizes my face first thing in the morning. Even my family gives it a few minutes.",
      "我的手机一大早就认得出我的脸。连我家里人都得缓上几分钟。"],
    ["battery","I asked for a longer battery life. They brought a longer cord. I can govern all the way to the window now.",
      "我说电池得再撑久一点。他们拿来一根更长的充电线。现在我能一路办公到窗边了。"],
    ["mic","I like a microphone with a little echo. That second fellow always gets my point exactly right.",
      "我喜欢带点回声的麦克风。后面接话的那位，总能把我的意思说得分毫不差。"]
  ],
  press:[
    ["wifi","The guest Wi-Fi password is “no comment.” I’ve been telling you all morning.",
      "访客 Wi-Fi 的密码是「无可奉告」。我都告诉你们一上午了。"],
    ["printer","You asked for a hard copy. The printer has taken that as a personal challenge.",
      "你们要纸质版，英文叫 hard copy。打印机一听见「难」，就当成了对它的挑战。"],
    ["phone","The phone is on silent. The people calling it have yet to take the hint.",
      "手机已经调成静音了。打电话来的人还没领会这个暗示。"]
  ],
  crisis:[
    ["password","The password hint says “You’ll never forget this.” Find the man I was six months ago. He knows something.",
      "密码提示写着「你绝对忘不了」。去把六个月前的我找来。他知道点内情。"],
    ["mic","My lapel mic is live in the laundry. If anyone asks, that’s a very small waterfall behind me.",
      "我的领夹麦在洗衣房里还开着。有人问起来，就说我身后有条很小的瀑布。"],
    ["phone","Autocorrect changed “meeting at noon” to “meeting on moon.” Stop the elevator. They’ve all gone upstairs.",
      "自动纠错把「正午开会」改成了「月球开会」。快拦住电梯，大家都往楼上去了。"]
  ]
});

set("ai",{
  qa:[
    ["speech","I gave the chatbot fifty of my speeches and asked it to be brief. It said, “Show me an example.”",
      "我给聊天机器人看了五十篇我的演讲，让它简短一点。它说「能给个例子吗？」"],
    ["portrait","The computer painted my portrait with six fingers. Finally, a machine that understands how many hands I have to shake.",
      "电脑给我画了六根手指。总算有台机器明白我每天得握多少人的手了。"],
    ["assistant","My digital assistant learned to anticipate my needs. It cancels the 7 a.m. meeting the night before.",
      "我的智能助手学会了预判我的需求。早上七点的会，它头天晚上就替我取消了。"]
  ],
  press:[
    ["speech","Did a machine write that answer? Look at the spelling. There’s still a human being very much involved.",
      "你问刚才那段回答是不是机器写的？看看那些拼写吧。显然还有人类深度参与。"],
    ["robot","The robot in the back has a follow-up. No, you may not submit all twelve thousand parts at once.",
      "后排那位机器人想追问。不行，不能把一万两千个小问题一次性交上来。"],
    ["summary","Your AI summary says the briefing lasted two minutes. That’s how long it took you to read the summary.",
      "你的 AI 摘要说记者会开了两分钟。那是你读完摘要花的时间。"]
  ],
  crisis:[
    ["loop","Two chatbots are thanking each other for the helpful reply. Pull up a chair. We may be here until spring.",
      "两个聊天机器人正互相感谢对方的热心回复。搬把椅子来吧。咱们可能得等到开春。"],
    ["assistant","The AI has booked me for a meeting with myself. It checked both calendars. I’m the one who can’t make it.",
      "AI 给我约了个会，对方是我自己。两边的日程它都查过了。去不了的那个是我。"],
    ["captcha","Our robot is stuck at “I’m not a robot.” Give it a minute. This is a bigger question for him than it is for us.",
      "咱们的机器人卡在了「我不是机器人」这一步。让它想一会儿。这个问题对它来说比对咱们重大得多。"]
  ]
});

set("budget",{
  qa:[
    ["pie","The budget came in as a pie chart. I asked who ate the little slice marked “discretionary.” Apparently I did.",
      "预算送来时是张饼图。我问谁把写着「可自由支配」的那一小块吃了。好像是我。"],
    ["debt","I keep a very close eye on the deficit. I’ve moved the decimal point closer to my good eye.",
      "我紧盯着赤字。为了盯得更清楚，我把小数点往视力好那只眼睛挪了挪。"],
    ["tax","Doing my taxes taught me the value of a dollar. It’s the amount that makes the two columns refuse to agree.",
      "报税让我懂得了一美元的分量。两栏账目死活对不上，就差它。"]
  ],
  press:[
    ["cost","What did the cost estimate cost? That’s a beautiful question. I’ll have to get you an estimate.",
      "你问做这份成本估算花了多少钱？问得漂亮。这得容我给你估算一下。"],
    ["zero","The zero at the end of that figure is a coffee ring. A very expensive cup of coffee until we spotted it.",
      "那个数字末尾的零是个咖啡杯印。在我们发现之前，那杯咖啡可真贵。"],
    ["cut","Did I trim the budget? We took an inch off every margin. Hold up your copy. You can see the savings.",
      "你问我削减预算了没有？每一页的页边都裁掉了一英寸。把你的那份举起来，省了多少一目了然。"]
  ],
  crisis:[
    ["ceiling","We’ve hit the debt ceiling in the model economy on my desk. Take the little roof off. Gently. It’s rented.",
      "我桌上的经济模型顶到债务上限了。把小屋顶揭下来。轻点，是租的。"],
    ["calculator","The calculator just switched to scientific notation. Get me a scientist. I was promised there’d be dollars.",
      "计算器突然改用科学计数法了。找位科学家来。当初说好了给我看的是美元。"],
    ["balance","The budget is finally balanced. Whatever you do, don’t take that paper clip off the left side.",
      "预算总算平衡了。千万别把左边那个回形针拿走。"]
  ]
});

set("shutdown",{
  qa:[
    ["switch","I went looking for the government’s off switch. I found a dimmer. That explained several afternoons.",
      "我去找政府的关机键，找到了个调光旋钮。难怪有那么几个下午，大家都昏昏沉沉的。"],
    ["sign","My idea of a short shutdown is turning the CLOSED sign around very slowly. By the time you finish, you’re open.",
      "我心目中的短暂停摆，就是把「暂停营业」的牌子慢慢翻个面。等你翻完，又开门了。"],
    ["clock","They keep saying the clock is ticking toward a shutdown. In my office we have a digital clock. Very peaceful negotiations.",
      "他们老说，离停摆越来越近，钟都在嘀嗒作响。我办公室里是电子钟。谈判相当安静。"]
  ],
  press:[
    ["deadline","How close are we to a shutdown? My notes say “five minutes.” Does anyone know when I wrote that?",
      "你问离停摆还有多久？我笔记上写着「五分钟」。谁知道我是什么时候写的？"],
    ["door","The door behind me says CLOSED. That’s a door. I’d ask you to hold the national headline until we check the other door.",
      "我身后的门上写着「关闭」。那只是一扇门。全国性头条先缓一缓，等我们看完另一扇门。"],
    ["extension","We’re discussing a very brief extension. How brief? You may want to start your follow-up now.",
      "我们在讨论把期限稍微延长一点。能延长多久？我劝你现在就开始追问。"]
  ],
  crisis:[
    ["midnight","The shutdown countdown has reached zero. Oh, that’s the microwave. Good. We have time, and we have popcorn.",
      "停摆倒计时归零了。哦，那是微波炉。很好，我们还有时间，还有爆米花。"],
    ["lights","Who turned out the lights during the shutdown rehearsal? I need to see the page that says how to turn them back on.",
      "停摆演习时谁把灯关了？我得先看清写着怎么重新开灯的那一页。"],
    ["pencil","We have a deal to keep the model government open. Now find the pencil. The whole thing depends on a very fine point.",
      "我们谈妥了，模型政府可以继续运转。现在快找铅笔。成败全看那个小小的笔尖了。"]
  ]
});

set("decor",{
  qa:[
    ["oval","I asked for a corner office. They showed me the Oval Office. Negotiations have stalled on a point of geometry.",
      "我想要一间转角办公室。他们带我去看椭圆形办公室。谈判卡在了一道几何题上。"],
    ["paint","We tried forty shades of white on the White House. The winning color was underneath the samples.",
      "我们给白宫试了四十种白色。最后选中的颜色，就在那些试色块底下。"],
    ["curtains","I picked curtains that go beautifully with the carpet. I know because for the first week they were three feet too long.",
      "我挑的窗帘和地毯搭极了。我能这么肯定，是因为头一个星期，窗帘有三英尺都铺在地毯上。"]
  ],
  press:[
    ["gold","Is that real gold leaf? The decorator says it is. The gardener wants to know which tree.",
      "你问那是真金箔吗？装潢师说是。园丁听说英文叫「金叶子」，想知道是哪棵树长的。"],
    ["doors","You keep calling it a secret passage. I call it the only way around the wet paint.",
      "你们一直管它叫密道。我管它叫绕开未干油漆的唯一通道。"],
    ["ballroom","How big is the ballroom in my sketch? The band finishes a waltz before the sound gets to your table.",
      "我草图上的舞厅有多大？等乐声传到你那桌，乐队连圆舞曲都奏完了。"]
  ],
  crisis:[
    ["oval","The contractors brought a square rug for the Oval Office. Put a chair on each corner. No one needs to know.",
      "装修队给椭圆形办公室送来一块方地毯。四个角各摆一把椅子。这事就咱们知道。"],
    ["paint","The painter has painted us into a corner. On the bright side, I finally have a corner office.",
      "油漆工一路刷过来，把我们困在了墙角。往好处想，我总算有了转角办公室。"],
    ["sofa","The new sofa won’t fit through the door. Set up the waiting room right here. Look, someone’s already waiting.",
      "新沙发进不了门。候客室就设在这儿吧。瞧，已经有人在等了。"]
  ]
});
