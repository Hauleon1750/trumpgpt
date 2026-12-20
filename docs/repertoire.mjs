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
    ["gold","Is that real gold leaf? The decorator says it is. The gardener wants to know which tree it grows on.",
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

set("diplomacy",{
  qa:[
    ["handshake","A diplomatic handshake lasts exactly as long as it takes the slowest photographer to find the button.",
      "外交握手该握多久？看动作最慢的那位摄影师要花多久才能找到快门。"],
    ["translate","I love working with interpreters. I tell a joke, I laugh, and a few seconds later I get to find out if it was funny.",
      "我喜欢跟口译员合作。我讲个笑话，自己先笑，过几秒就能知道它到底好不好笑。"],
    ["gift","I brought a gift that really said something about our country. Unfortunately it said “Batteries sold separately.”",
      "我带去的礼物很能体现我们国家的特色。可惜上面写的是「电池需另购」。"]
  ],
  press:[
    ["table","Was the summit productive? We went in disagreeing about the shape of the table. We came out agreeing it was too low.",
      "峰会有没有成果？进去时我们连桌子该是什么形状都谈不拢。出来时一致认为，桌子太矮。"],
    ["seat","No one was snubbed at dinner. We seated every guest to my right. That’s why we ate on a spiral staircase.",
      "晚宴上谁也没受冷落。每位客人都坐在我的右手边。所以我们是在螺旋楼梯上吃的。"],
    ["talks","The talks were frank. The interpreter stopped twice to ask if I really wanted to be that frank.",
      "会谈非常坦率。口译员停下来问了我两次，确定要坦率到这个份上吗？"]
  ],
  crisis:[
    ["bow","We both bowed at once and now neither of us wants to come up first. Lower the cameras. This might take a while.",
      "我俩同时鞠躬，现在谁也不愿先直起腰。把镜头放低点。这可能得等一会儿。"],
    ["gift","We’ve exchanged identical gifts. Before anyone opens theirs, get the price tags off ours. Both of ours. I’ve lost track.",
      "双方交换的礼物一模一样。趁着还没拆，把咱们那份的价签撕了。两份都撕吧，我分不清了。"],
    ["toast","The interpreter translated “a toast” literally. We now have twenty slices of bread and a very patient ambassador.",
      "口译员把「干杯」的英文 toast 按另一个意思翻了。现在桌上有二十片烤面包，旁边坐着一位极有耐心的大使。"]
  ]
});

set("congress",{
  qa:[
    ["bill","The best way to understand a bill is to read it aloud. By the time you finish, you may qualify for a different tax bracket.",
      "读懂法案最好的办法是大声念出来。等你念完，你适用的所得税档次可能都变了。"],
    ["aisle","I’m always happy to reach across the aisle to the opposition. That’s where they keep the snacks.",
      "我很愿意向过道另一边的对手伸出手去。零食就放在他们那边。"],
    ["committee","I asked a committee for a yes or a no. They came back with a beautifully bound maybe.",
      "我让委员会给个「行」或「不行」。最后收到了一本装帧精美的「说不准」。"]
  ],
  press:[
    ["votes","Do we have the votes? I counted the nods. My staff insist we subtract the people falling asleep.",
      "票数够了吗？我数了点头的人。幕僚坚持要减掉那些打瞌睡的。"],
    ["pages","You say nobody read all eight hundred pages. Somebody did. Page seven hundred says “Hang in there, Linda.”",
      "你说没人读完这八百页。有人读完了。第七百页上写着「琳达，挺住」。"],
    ["hearing","I enjoyed the hearing. I would have enjoyed the listening even more.",
      "这场听证会我很喜欢。要是大家还肯听一听，我就更喜欢了。"]
  ],
  crisis:[
    ["tie","The vote on whether to adjourn is tied. Nobody move. One person going to the restroom could end this thing.",
      "散不散会，票数打平了。谁也别动。只要有一个人去洗手间，这场会可能就结束了。"],
    ["bill","The bill has grown another hundred pages overnight. Separate the amendments. I think they’re breeding.",
      "法案一夜之间又多了一百页。把修正案分开放。我怀疑它们在繁殖。"],
    ["filibuster","The senator is reading the phone book to keep the floor. He just got to my name. Do I have to answer?",
      "那位参议员正靠念电话簿拖延议程。刚念到我的名字。我得接吗？"]
  ]
});

set("transit",{
  qa:[
    ["traffic","I asked how long the commute takes for an ordinary person. They closed the road so I could go find out.",
      "我问普通人上班路上要花多久。他们把路封了，好让我亲自去看看。"],
    ["bridge","My model bridge came in ahead of schedule. It’s sitting here on the desk, weeks before the model river.",
      "我的桥梁模型提前完工了。桥已经摆在桌上，河的模型还得等好几个星期。"],
    ["train","I like a train with a dining car. You can be forty miles past your stop before anyone expects you to finish your pie.",
      "我喜欢带餐车的火车。坐过站四十英里了，才有人觉得你那块派该吃完了。"]
  ],
  press:[
    ["road","You want a straight answer about the highway? Follow the orange signs for six miles. I’ll meet you on the other side.",
      "你想听我直截了当地回答公路问题？顺着橙色路标绕六英里吧。咱们那头见。"],
    ["flight","We landed on time. My luggage is making a separate tour of the region, meeting people I couldn’t fit into the schedule.",
      "我们准时落地了。我的行李正单独在这一带巡访，会见那些我日程里排不下的人。"],
    ["train","I didn’t miss the train. I was right there on the platform. The train missed me by about eight seconds.",
      "我没有错过火车。我就在站台上。是火车错过了我，大概差了八秒。"]
  ],
  crisis:[
    ["traffic","The motorcade is stuck behind itself at the roundabout. Have the first car wave to the last one and call it a parade.",
      "车队在环岛上被自己的车尾堵住了。让头车朝尾车挥挥手，就说这是巡游。"],
    ["bridge","Both halves of the model bridge are finished. Slide the river a little to the left and see if that helps.",
      "桥的模型两头都造好了。把河稍微往左挪一点，看看能不能对上。"],
    ["pothole","The pothole has swallowed the sign warning people about the pothole. We’re going to need a much taller sign.",
      "路上的坑把那块提醒大家注意路坑的牌子吞了。得换块高得多的牌子。"]
  ]
});

set("space",{
  qa:[
    ["mars","I’d love a desk on Mars. A year there lasts 687 days. Imagine what I could put off until next year.",
      "我想在火星上放张办公桌。那儿一年有 687 天。想想有多少事可以推到明年再办。"],
    ["moon","My favorite thing about the Moon is the seating chart. Everybody on Earth gets a window seat.",
      "我最喜欢月亮的座位安排。地球上人人都能坐到靠窗的位置。"],
    ["gravity","They told me I’d weigh less in orbit. All these years I’ve been cutting out dessert when I should’ve been cutting out gravity.",
      "他们说到了轨道上我就轻了。这么多年我一直在戒甜点，原来该戒的是重力。"]
  ],
  press:[
    ["rocket","You asked what I was thinking at liftoff. Honestly? Somebody finally got a roomful of people to count down to a deadline together.",
      "你问火箭升空那一刻我在想什么。说实话？总算有人能让满屋子的人一起盯着截止时间倒数了。"],
    ["mars","A reporter on Mars would have to wait several minutes for my answer. Some of you are already fully trained.",
      "记者要是在火星上，得等好几分钟才能收到我的回答。你们当中有几位已经训练有素了。"],
    ["stars","Do I believe there’s intelligent life out there? I’ll tell you this. They’ve had plenty of chances to call in to this show.",
      "我信不信外星有智慧生命？这么说吧。他们有的是机会打电话来参加这个节目。"]
  ],
  crisis:[
    ["rocket","The model rocket is on the roof. The ladder is in the garage. For the first time, the recovery mission costs more than the launch.",
      "火箭模型落在屋顶上了，梯子在车库里。头一回，回收任务比发射还费钱。"],
    ["gravity","Someone opened a bag of crumbs in zero gravity. We’re tracking every single one. There goes breakfast, coming around again.",
      "有人在失重状态下打开了一袋饼干屑。我们正逐粒追踪。看，早餐又绕回来了。"],
    ["moon","Our cardboard Moon is missing from the school exhibit. Turn it around. Somebody’s displaying the dark side.",
      "学校展览上的纸板月亮不见了。翻个面看看。有人把背光的那面朝外摆了。"]
  ]
});

set("sport",{
  qa:[
    ["golf","My golf ball landed exactly where I pointed. I’ve learned to point a little later.",
      "我的高尔夫球指哪儿落哪儿。我学会了晚一点再伸手指。"],
    ["coach","As a coach, I believe in giving everybody a chance. I’ve given the other team several already.",
      "当教练，我主张人人都该有机会。到目前为止，我已经给了对手好几次。"],
    ["baseball","I threw the first pitch so slowly the photographer had time to change lenses halfway through.",
      "我开球投出的那记棒球慢到什么程度？球飞到一半，摄影师还来得及换个镜头。"]
  ],
  press:[
    ["golf","Who keeps my golf score? An extremely discreet individual. You’ve never heard of him. That’s how good he is.",
      "谁给我的高尔夫比赛记分？一位嘴特别严的人。你们连他的名字都没听过。人家就是这么专业。"],
    ["football","Was I watching the football game? I watched all the replays. Then I realized I’d been cheering for the same touchdown six times.",
      "我看橄榄球赛了吗？所有的回放我都看了。后来才发现，同一次达阵我欢呼了六回。"],
    ["score","I dispute the final score. I much preferred the one they had up there at the beginning.",
      "我对最终比分有异议。我更喜欢比赛刚开始时牌子上那个比分。"]
  ],
  crisis:[
    ["golf","My ball is on the green. Unfortunately it’s the green on the weather map. Get it off before the forecast.",
      "我的球上了绿地。可惜是天气图上那片绿色。快趁预报开始前把球拿下来。"],
    ["overtime","The game has gone into overtime. My speech was timed for a victory, a loss or a tie. Nobody wrote me a snack break.",
      "比赛打到加时了。赢、输、打平，我都有相应的讲稿。偏偏没人给我写一段吃点心时用的。"],
    ["whistle","Both teams are following me down the hall. I thought that was a mint. It was the referee’s whistle.",
      "两支队伍都跟着我往走廊里跑。我以为嘴里那是颗薄荷糖。原来是裁判的哨子。"]
  ]
});

set("culture",{
  qa:[
    ["art","I sat for my portrait for three hours. The painter spent the first two getting the chair to relax.",
      "我坐了三个小时让人画像。头两个小时，画家一直在设法让椅子放松下来。"],
    ["music","I asked the orchestra for a little entrance music. I had to walk around the block twice to give them time to finish.",
      "我让乐团来一小段入场音乐。为了等他们奏完，我只好绕街区走了两圈。"],
    ["movie","I like a movie with a surprise ending. My favorite is when the lights come up and nobody asks me for a speech.",
      "我喜欢结局出人意料的电影。我最喜欢的结局是灯亮了，居然没人请我讲话。"]
  ],
  press:[
    ["movie","Who would play me in a movie? I went to the audition. They said they were looking for somebody a little more believable.",
      "拍电影谁来演我？我去试过镜。他们说想找个让人更信服一点的。"],
    ["music","The band knew exactly when to stop. They’ve been playing me off the stage for years.",
      "乐队很清楚什么时候该停。他们靠奏乐催我下台，已经催出多年经验了。"],
    ["book","I’m told my memoir needs a stronger opening. I’ve already been born. What else would you like me to do?",
      "有人说我的回忆录开头还不够有力。我都出生了。你们还想让我干什么？"]
  ],
  crisis:[
    ["art","The museum hung my portrait upside down. Leave it for a minute. That’s the best my hair has looked in years.",
      "博物馆把我的肖像挂倒了。先别动。这可是我这些年来发型最好看的一回。"],
    ["music","The orchestra keeps playing my entrance music. I’ve come in four times. Somebody tell them I’m here.",
      "乐团一直在奏我的入场曲。我都进来四次了。谁去告诉他们一声，我到了。"],
    ["movie","The film projector froze on the villain. Now the audience is applauding the coat. Who designed the coat?",
      "放映机卡在反派出场的画面上了。现在观众都在给他那件大衣鼓掌。大衣是谁设计的？"]
  ]
});

set("food",{
  qa:[
    ["coffee","I take my coffee seriously. It gets the first appointment of the day, alone, with no staff in the room.",
      "我对咖啡特别重视。每天头一个会面名额都给它，单独接见，幕僚回避。"],
    ["fridge","I open the fridge every ten minutes. I like to give the leftovers a chance to improve their proposal.",
      "我每十分钟就开一次冰箱。我想给剩菜一个机会，让它们改进一下自己的方案。"],
    ["straw","I tried to drink a milkshake through a paper straw. Halfway through, the straw and the milkshake had switched places.",
      "我试着用纸吸管喝奶昔。喝到一半，吸管和奶昔互换了位置。"]
  ],
  press:[
    ["lunch","Lunch was a sandwich cut into four pieces. Reports that I had four sandwiches are off by three.",
      "午餐是一个切成四块的三明治。说我吃了四个三明治的报道，多算了三个。"],
    ["fridge","What’s in my refrigerator? An extremely bright light and the opportunity to go out for dinner.",
      "我的冰箱里有什么？一盏亮得出奇的灯，外加一次出去吃晚饭的好机会。"],
    ["straw","The straw bent during questioning. In its defense, it had been under a great deal of pressure from the lid.",
      "吸管在盘问中弯了腰。替它说句公道话，杯盖给它的压力确实很大。"]
  ],
  crisis:[
    ["coffee","The coffee is decaf. Cancel the emergency meeting. Nobody’s going to make it.",
      "咖啡是低因的。取消紧急会议吧。没人醒得来。"],
    ["lunch","My lunch is missing. Release the sandwich description. Two slices of rye, last seen together.",
      "我的午餐失踪了。公布三明治的特征。两片黑麦面包，最后一次露面时还在一起。"],
    ["straw","The straw fell all the way into the drink. Send in a second straw. Tie a string to this one.",
      "吸管整个掉进饮料里了。派第二根吸管下去。这次给它拴根绳子。"]
  ]
});

set("holiday",{
  qa:[
    ["turkey","The Thanksgiving turkey asked for a pardon in writing. He’s seen what happens to verbal agreements around a dinner table.",
      "感恩节火鸡要求拿到书面赦免。它见识过饭桌上的口头承诺最后都是什么下场。"],
    ["vacation","My idea of a vacation is a beach where the only thing marked urgent is the tide coming in.",
      "我理想中的假期是在海滩上，唯一标着「紧急」的事就是涨潮了。"],
    ["christmas","I bought myself a Christmas present and asked them to wrap it so well I’d have no idea what it was. I’ve lost the car.",
      "我给自己买了件圣诞礼物，让人包到连我自己都认不出来。现在我找不到车了。"]
  ],
  press:[
    ["turkey","The turkey and I had a private conversation. I promised him a long life. He asked me for a short speech. I’ve let him down.",
      "我和火鸡私下谈过。我答应让它长命百岁。它只求我把话说短点。我让它失望了。"],
    ["vacation","Am I taking time off? You’re asking me that question on a beach. I’m answering it. So close.",
      "你问我是不是在休假？你在海滩上问我这个问题。我还在回答。差一点就休成了。"],
    ["newyear","My New Year’s resolution is to interrupt less. Sorry, were you still asking?",
      "我的新年决心是少打断别人。抱歉，你刚才还没问完？"]
  ],
  crisis:[
    ["turkey","The turkey has pardoned me first. Check the seating plan. I think I’m the guest of honor in entirely the wrong sense.",
      "火鸡抢先把我赦免了。查查座次表。我担心自己成了今晚的主角，而且是要上桌的那种。"],
    ["christmas","The tree is a foot too tall. Before anyone cuts anything, has the architect got a minute?",
      "圣诞树高了一英尺。动锯以前先问一声，建筑师现在有空吗？"],
    ["vacation","My out-of-office reply is arguing with somebody else’s out-of-office reply. Excellent. They can cover for us.",
      "我的休假自动回复和别人的休假自动回复吵起来了。很好。它俩可以替我们值班了。"]
  ]
});

set("weather",{
  qa:[
    ["rain","Rain makes the Rose Garden look magnificent. I’ve always said that, especially from the other side of a window.",
      "雨里的玫瑰园美极了。我一直这么说，尤其是隔着窗户看的时候。"],
    ["wind","I have an excellent relationship with the wind. We’ve agreed it can take the speech as long as it leaves the hair.",
      "我跟风的关系非常好。我们说定了，讲稿随它拿，头发给我留下。"],
    ["snow","I miss snow days. When I was a kid, six inches of snow meant school was closed. Now it means I’m up at five discussing salt.",
      "我怀念下雪放假的日子。小时候，雪下到六英寸就不用上学。现在呢，得五点起床讨论撒盐。"]
  ],
  press:[
    ["rain","The forecast gave us a ten percent chance of rain. As you can see, all ten percent is standing here at the microphone.",
      "预报说降雨概率是百分之十。各位看到了，这百分之十全落在麦克风前面这位身上了。"],
    ["heat","How hot is it? That’s the first time in my career a photographer has asked me to stand in somebody else’s shadow.",
      "有多热？干了这么多年，还是头一回有摄影师求我站到别人的影子里去。"],
    ["wind","I’m perfectly happy to take questions about the wind. Would the gentleman two blocks away please return page three?",
      "我很乐意回答关于风的问题。两个街区外的那位先生，能不能把讲稿第三页还给我？"]
  ],
  crisis:[
    ["wind","The weather vane is spinning. Stop asking it for a direction every two seconds. You’re making it nervous.",
      "风向标转个不停。别每两秒就问一次往哪儿走。你们把它问紧张了。"],
    ["snow","The snowman on the lawn is leaning. Prop him up with the forecast. It says this isn’t happening.",
      "草坪上的雪人歪了。拿天气预报给它撑一下。预报说压根儿没下雪。"],
    ["rain","One umbrella, twelve people. Everybody take a handle. I’ll be the gentleman in the middle coordinating.",
      "一把伞，十二个人。大家都来握伞柄。我就当中间那位负责协调的绅士。"]
  ]
});

set("absurd",{
  qa:[
    ["duck","A duck in the hallway? Show him in. Anybody who gets this far without an appointment has a system I’d like to study.",
      "走廊里有只鸭子？请它进来。没预约也能走到这儿，我得研究研究它是怎么办到的。"],
    ["lost","When I lose something I give a speech about it. By the end I’ve usually found a much bigger problem.",
      "我丢了东西就为它发表一通演讲。讲完的时候，通常已经发现了一个更大的问题。"],
    ["emergency","I have a plan for every emergency. Page one says “Turn to page two.” It buys me a very valuable second.",
      "什么紧急情况我都有预案。第一页写着「请翻到第二页」。这给我争取了宝贵的一秒。"]
  ],
  press:[
    ["duck","The duck in the front row has been very patient. One question, please. Both feet down.",
      "前排那只鸭子等了很久了。请提一个问题。两只脚都放下来。"],
    ["lost","We haven’t lost the lost-and-found box. We know exactly which other lost-and-found box it’s in.",
      "失物招领箱没丢。我们很清楚它在哪一个别的失物招领箱里。"],
    ["emergency","The situation is under control. Whose control is an excellent follow-up, and I see we’re out of time.",
      "局面已经得到控制。由谁控制，这个追问非常好。哎呀，时间到了。"]
  ],
  crisis:[
    ["duck","A duck has occupied my chair. Bring a second chair and some bread. I’d like to resolve this sitting down.",
      "一只鸭子占了我的椅子。再搬把椅子，拿点面包。我想坐下来解决这个问题。"],
    ["lost","We’ve misplaced the map of the building. Everyone stay exactly where you are. I’m going to draw around you.",
      "楼里的平面图找不到了。所有人原地别动。我照着你们的位置重画一张。"],
    ["emergency","There’s a smaller emergency inside the emergency box. Don’t open it. I know how these dolls work.",
      "应急箱里还有一个小一号的紧急情况。别打开。我知道这种套娃是怎么回事。"]
  ]
});

// These lines answer a challenge to one specific setup. Never draw one out of context.
export const callbacks=new Map();
function after(parent,en,zh) {
  const id=parent+"/reply";
  const setup=jokes.get(parent);
  if (!setup || callbacks.has(id)) throw Error("Unknown or repeated callback "+parent);
  callbacks.set(id,Object.freeze({id,scene:setup.scene,topic:setup.topic,parent,en,zh}));
}
export const lineFor=id=>jokes.get(id) || callbacks.get(id);

after("qa/space/mars",
  "On Earth, “next year” is a delay. On Mars, by the time the file comes back, it’s practically a memoir.",
  "在地球上，说「明年再办」算拖延。到了火星，等文件转回来，都快成回忆录了。");
after("qa/food/soup",
  "Of course I could reheat the soup. That would reopen the debate.",
  "汤当然可以再热。可那样一来，辩论也得重开。");
after("qa/tech/wifi",
  "The mop was in the closet before I got there. It has a permanent post. Mine folds up.",
  "我搬进扫帚间之前，拖把就在那儿了。人家有固定工位，我的工位是折叠的。");
after("qa/ai/speech",
  "I sent the chatbot a short example. It wrote back, “That’s the title.”",
  "我给聊天机器人发了个简短的例子。它回了一句：「这只是标题。」");
after("qa/holiday/turkey",
  "The turkey insisted on two signed copies. It wanted one for its lawyer and one for the chef.",
  "火鸡坚持要两份签过字的赦免书。一份给律师，一份给厨师。");
after("qa/sport/golf",
  "Watch the ball first. Once it stops rolling, point with absolute confidence.",
  "先盯着球看。等它滚停了，再满怀信心地伸手一指。");

after("press/space/mars",
  "It’s the signal delay to Mars. By the time my answer arrives, your follow-up is already halfway here.",
  "是火星通信有延迟。等我的回答传到那儿，你的追问都已经飞了一半了。");
after("press/tech/wifi",
  "Two words, all lowercase. If you’d put down the microphone and typed “no comment,” you’d be online.",
  "两个词，全小写。你要是放下话筒，敲进「no comment（无可奉告）」，早就连上网了。");
after("press/press/last",
  "The last question is a tradition. I like to observe it several times at every briefing.",
  "「最后一个问题」是个传统。每场记者会，我都喜欢把这个传统多发扬几次。");
after("press/ai/summary",
  "The AI left out every pause. I took one just now. You won’t find it in tomorrow’s summary.",
  "AI 把停顿全删了。我刚才就停了一下。明天的摘要里你可找不到它。");
after("press/holiday/turkey",
  "The turkey started looking at its watch. Have you ever seen a bird go to the trouble of buying a watch?",
  "火鸡都开始看表了。你见过哪只鸟会特意去买块表吗？");
after("press/budget/cut",
  "The figures haven’t changed. The margins are considerably tighter. Please get that part in the headline.",
  "数字没变，页边距确实紧缩了不少。标题里务必把「紧缩」写上。");

after("crisis/space/rocket",
  "We borrowed the model rocket. Nobody mentioned that the ladder was billed by the foot.",
  "火箭模型是借来的。可谁也没说，租梯子要按英尺收费。");
after("crisis/tech/printer",
  "The printer now has both pages. Send a postcard this time. I want a paper trail.",
  "现在两张纸都在打印机肚子里了。这次寄张明信片吧，得留点书面证据。");
after("crisis/absurd/duck",
  "The duck has the chair. I have the bread. For the first time today, both sides have something to offer.",
  "椅子在鸭子那儿，面包在我手里。今天头一回，双方都有了谈判的筹码。");
after("crisis/ai/loop",
  "Every “you’re welcome” starts another round of thanks. Whatever you do, don’t tell them you appreciate it.",
  "每句「不客气」都会引来新一轮道谢。千万别再跟它俩说「辛苦了」。");
after("crisis/holiday/turkey",
  "My name’s on the seating chart twice. Once beside the host. Once between the potatoes and the gravy.",
  "座次表上我的名字出现了两回。一回在主人旁边，一回在土豆和肉汁中间。");
after("crisis/budget/balance",
  "We weighed both halves of the budget. Without that paper clip, the spending side hits the desk.",
  "我们把预算的收支两边放在天平上称了称。没了那个回形针，支出那头就直接砸到桌面上了。");

// Presidential Edition. Each follow-up needs one particular preceding line.
after("qa/work/meeting",
  "They asked me for shorter meetings. They got them. If they wanted to spend less time in meetings, they should’ve said so.",
  "他们要我把会开短点，我办到了。要是想少花点时间开会，早说呀。");
after("qa/decor/oval",
  "I met the architect halfway. He drew a semicircle. Two corners. I only asked for one.",
  "我跟建筑师各让了一半。他画了个半圆。两个角！我只要了一个。");
after("qa/diplomacy/handshake",
  "By the third flash we were old friends. By the fourth we’d agreed to do something about the photographer.",
  "闪光灯闪到第三下，我们已经是老朋友了。第四下，两国达成共识，得想个法子对付这位摄影师。");
after("qa/congress/committee",
  "I turned to the last page. “Continued in Volume II.” And I’d asked for the short answer.",
  "我翻到最后一页，上面写着「下接第二卷」。这还是我特意要求长话短说的。");
after("qa/daily/mirror",
  "I’m modest. I step aside to let the other fellow take a bow. Wouldn’t you know it, he steps aside too.",
  "我很谦虚，往旁边让一步，请那位先生上来谢幕。你猜怎么着？他也让了一步。");
after("qa/press/leak",
  "I said “no comment.” The echo said “comment.” I’d like a more loyal room.",
  "我说「拒绝评论」。回声说「评论」。给我换间忠心点的屋子。");

after("press/press/headline",
  "Of course you can print a correction at the bottom. From where I’m standing, that’s top billing.",
  "更正当然可以登在最底下。从我这儿看，那可就是头条。");
after("press/press/record",
  "Turn the recorder back on. I’d like my denial of that last sentence to come through very clearly.",
  "把录音机再打开。我要否认刚才那句话，务必录清楚。");
after("press/congress/hearing",
  "They gave me five minutes to answer. Four minutes and fifty-nine seconds in, the senator found his question.",
  "他们给了我五分钟作答。到四分五十九秒，那位参议员总算说到他要问什么了。");
after("press/decor/ballroom",
  "That’s last night’s applause you’re hearing. I timed my entrance this morning to the second.",
  "各位现在听到的是昨晚的掌声。我今天早上进场的时机，掐得一秒不差。");
after("press/holiday/newyear",
  "In fairness, I gave you all of last year to finish. You started that question in December.",
  "说句公道话，去年剩下的时间我可都让给你了。你那问题是十二月开始问的。");
after("press/congress/votes",
  "You call it a nap. I call it a vote of confidence. Would you close both eyes if you didn’t trust me?",
  "你管这叫打盹，我管这叫投信任票。不信任我，你敢把两只眼睛都闭上吗？");

after("crisis/work/signature",
  "An acting pen can finish a sentence. Whether it can finish my name is a constitutional question.",
  "代理签字笔能写完一句话。至于能不能替我签完名字，那是个宪法问题。");
after("crisis/budget/ceiling",
  "Wait. Before you lift the roof, tell me who put the deficit in the attic.",
  "等等。掀屋顶之前，先告诉我是谁把赤字塞进阁楼的。");
after("crisis/diplomacy/toast",
  "The ambassador has proposed a second toast. Butter both sides this time. We’re neutral.",
  "大使提议再干一杯，又得烤面包了。这回黄油两面都抹，我们保持中立。");
after("crisis/congress/filibuster",
  "Don’t pick up. On second thought, pick up. If he gets my voicemail he’ll read that into the record too.",
  "别接。算了，快接！让他听见我的语音留言，他连那段也得念进会议记录。");
after("crisis/decor/sofa",
  "Put a plaque on it. The first White House waiting room with a view of the entire White House.",
  "给它挂块牌子。白宫有史以来第一间能看见白宫全景的等候室。");
after("crisis/press/question",
  "Parts two and three are talking to each other. Excellent. If they agree on an answer, have them brief me.",
  "第二问和第三问自己聊起来了。好极了。要是它俩商量出了答案，叫它们来给我作个简报。");
