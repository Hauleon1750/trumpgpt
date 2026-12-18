// Ordered, synthetic questions. Target is the final turn's first ID or abstention.
// Keep the same 82 documents when comparing retrieval methods.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {collection} from "../docs/archive-data.mjs";
import {respond} from "../docs/conversation.mjs";
const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
export const cases=json("./presidential-cases.json");
export const acceptance=json("./edition-acceptance.json");
export const all=collection(json("../docs/data/quotes.json"));
export const original=json("../review/retrieval/original.json").map(id=>all.find(r=>r.id===id));

export function score(records=original,questions=cases) {
  return questions.map(([language,kind,input,expected],i)=>{
    if (expected && !records.some(r=>r.id===expected)) throw Error(expected);
    const history=[];
    for(const q of [input].flat()) history.push(respond("qa","quote",q,history,records));
    const answer=history.at(-1);
    return {n:i+1,language,kind,split:questions===cases ? (i%3===2?"check":"dev") : "acceptance",expected,actual:answer.quote,
      view:answer.view,...(history.length>1?{first:history[0].quote}:{})};
  });
}

export function summary(rows){
  const hits=rows.filter(r=>r.actual===r.expected);
  const wrong=rows.filter(r=>r.actual && r.actual!==r.expected);
  const negatives=rows.filter(r=>!r.expected);
  const count=rows=>rows.filter(r=>r.actual===r.expected).length+"/"+rows.length;
  const by=key=>Object.fromEntries([...new Set(rows.map(r=>r[key]))].map(name=>[name,count(rows.filter(r=>r[key]===name))]));
  return {correct:hits.length+"/"+rows.length,wrong:wrong.map(r=>r.n),falsePositives:negatives.filter(r=>r.actual).length,
    languages:by("language"),kinds:by("kind"),splits:by("split")};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const rows=process.argv.includes("--acceptance") ? score(all,acceptance) :
    score(process.argv.includes("--all")?all:original);
  if(process.argv.includes("--json")) console.log(JSON.stringify(rows,null,2));
  else console.log(summary(rows));
}
