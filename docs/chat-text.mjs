import {citation,wording} from "./citation.mjs";
import {modes,disclaimer} from "./comedy.mjs";
import {displayText} from "./locale.mjs";
import {lineFor} from "./repertoire.mjs";

export const separated="Unofficial AI Satire. Comedy answers are fictional. Archive excerpts are cited separately.";
const archiveNotice=["Unofficial AI Satire · Presidential Archives. Only attributed excerpts are quotations.",
  "非官方 AI 讽刺作品 · 总统言论档案馆。仅署名节选为真实引言。"];
export const relatedNotice=["For context only. Fictional replies are never quotations.",
  "仅供对照。喜剧回答是虚构的，不能当作原话。"];
export const guidance=["Search 82 verified excerpts by topic. Add a speaker to narrow the results.",
  "按主题查找 82 条已核实引言，可加上发言人缩小范围。"];
export const fallback=["I missed the subject. Here’s one from the general file.",
  "我没听出主题，先从杂谈栏里挑一则。"];
export const reasons={
  miss:["No verified match in the archive.","馆藏中没有相关的已核实引言。"],
  end:["No more verified matches for that question.","这道问题没有更多已核实引言了。"],
  hidden:["Archive excerpt hidden.","真实引言已收起。"],
  unavailable:["Archive unavailable. Try again when the files are available.","暂时无法读取馆藏。请在文件可用后重试。"]
};

// Short, authored replies to reactions. These only introduce a fictional line.
// Keep the original pair intact and never attach an introduction to a citation.
const replies={
  qa:{
    why:[["My reasoning?","你问我的理由？"],["Let me put it another way.","换个说法吧。"]],
    doubt:[["Fair question. Even my notes have a question mark.","问得好。连我的笔记都打了个问号。"],["I had the same doubt.","我也犯过同样的嘀咕。"]],
    more:[["Here’s another one.","再来一则。"],["While we’re on the subject…","说到这个……"]]
  },
  press:{
    why:[["For the back row, an example.","举个例子，让后排也听明白。"],["Let me try that again.","容我重新说一次。"]],
    doubt:[["Tough room today.","今天这屋里的人可不好糊弄。"],["You caught the weak spot.","你问到我的软肋了。"]],
    more:[["One more for your column.","再给你的专栏添一笔。"],["A follow-up? All right.","还要追问？好吧。"]]
  },
  crisis:{
    why:[["Here’s how we got here.","事情是这么发展到这一步的。"],["Let’s review the situation.","咱们来捋捋情况。"]],
    doubt:[["Good instinct. Check the fine print.","直觉不错。看看那行小字。"],["I’d question it too.","换我也得打个问号。"]],
    more:[["Another twist.","情况又变了。"],["An update from the desk.","桌上又来了一条消息。"]]
  }
};

const samples={
  quote:[["Trump on Mars","特朗普谈火星"],["Pence on Apollo","彭斯谈阿波罗"],["White House documents on straws","白宫文件谈吸管"]],
  mix:[["Turkey pardons","赦免火鸡"],["AI safety","人工智能安全"],["Trump on golf","特朗普谈高尔夫"]]
};
export function suggestions(scene,strategy) {
  return samples[strategy] || modes[scene].prompts.map(en=>[en,displayText(en,"zh")]);
}
export function questionText(scene,turn,language) {
  const pair=turn.preset && suggestions(scene,turn.strategy).find(([en])=>en===turn.question);
  return pair ? wording(language,...pair,"\n") : turn.question;
}

export function comicPair(turn) {
  const row=lineFor(turn.joke);
  if (!row) return null;
  if (row.parent) return [row.en,row.zh];
  const options=replies[row.scene][turn.intent];
  const intro=row.topic==="general" ? fallback : options?.[(turn.id+row.slug.length)%options.length];
  return intro ? [intro[0]+" "+row.en,intro[1]+row.zh] : [row.en,row.zh];
}

export function greeting(scene,strategy,turns,lang) {
  const archive=turns.length ? !turns[0].joke : strategy==="quote";
  return archive ? wording(lang,...guidance,"\n") : displayText(modes[scene].greeting,lang,"\n");
}

export function conversationText({scene,strategy,turns,language,byId,single=false}) {
  const pick=pair=>wording(language,...pair,"\n");
  const localized=text=>displayText(text,language,"\n");
  const hasJokes=turns.length ? turns.some(t=>t.joke) : strategy!=="quote";
  const hasArchive=turns.some(t=>!t.joke || t.view==="shown");
  const headline=!hasJokes ? pick(archiveNotice) : localized(hasArchive ? separated : disclaimer);
  const lines=["TrumpGPT — "+headline,localized(modes[scene].name)];
  const speaker=localized("Fictional president");
  if (!single) {
    const text=greeting(scene,strategy,turns,language);
    lines.push((turns.length ? turns[0].joke : hasJokes) ? speaker+"\n"+text : text);
  }
  for (const t of turns) {
    if (!single) {
      // Keep pasted headings and additional lines inside the question in plain text.
      const body=questionText(scene,t,language).replace(/[\u202a-\u202e\u2066-\u2069]/gu,"")
        .replace(/\r\n?|[\n\u0085\u2028\u2029]/gu,"\n│ ");
      lines.push(localized("Question")+"\n│ "+body);
    }
    if (t.joke) lines.push(speaker+"\n"+pick(comicPair(t)));
    if (t.view==="shown") {
      const row=byId.get(t.quote);
      if (row) {
        if (t.joke || t.intent==="source") lines.push(pick(relatedNotice));
        lines.push(citation(row,language));
      } else lines.push(pick(reasons.unavailable));
    } else if (reasons[t.view] && (!t.joke || t.view!=="hidden")) lines.push(pick(reasons[t.view]));
  }
  return lines.join("\n\n");
}

export function quoteText(row,language) {
  return "TrumpGPT — "+wording(language,...archiveNotice,"\n")+"\n\n"+citation(row,language);
}
