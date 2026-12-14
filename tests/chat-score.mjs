// Compare the same inputs with the UI's local engine. No network or persisted prompts.
import {readFileSync} from "node:fs";
import {collection} from "../docs/archive-data.mjs";
import {respond} from "../docs/conversation.mjs";

const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url)));
export const records=collection(read("../docs/data/quotes.json"));

export function score(file) {
  const {topics,threads,evidence,misses}=read(file);
  const scenes=["qa","press","crisis"];
  const results=[];
  const log=(group,q,expected,actual)=>results.push({group,q,expected,actual,pass:actual===expected});
  for (const [index,dialogue] of [...topics.map(r=>[r]),...threads].entries()) {
    const turns=[];
    for (const [q,topic,intent="new"] of dialogue) {
      const t=respond(scenes[index%3],"comedy",q,turns,records);
      log(index<topics.length ? "topics" : "threads",q,topic+"/"+intent,t.topic+"/"+t.intent);
      turns.push(t);
    }
  }
  for (const [q,speaker,tag] of evidence) {
    const t=respond("qa","quote",q,[],records);
    const r=records.find(r=>r.id===t.quote);
    log("evidence",q,speaker+"/"+tag,r ? r.speaker+"/"+(r.topics.en.includes(tag) ? tag : r.id) : t.view);
  }
  for (const q of misses) {
    const t=respond("press","quote",q,[],records);
    log("misses",q,"miss",t.quote || t.view);
  }
  return results;
}

if (process.argv[1]?.endsWith("chat-score.mjs")) {
  for (const path of process.argv.length>2 ? process.argv.slice(2) : ["chat-cases.json","chat-holdout.json","chat-field.json"]) {
    const rows=score(path);
    const summary={};
    for (const key of ["topics","threads","evidence","misses"]) {
      const group=rows.filter(r=>r.group===key);
      summary[key]=group.filter(r=>r.pass).length+"/"+group.length;
    }
    console.log(path,summary,rows.filter(r=>r.pass).length+"/"+rows.length);
    for (const {q,expected,actual} of rows.filter(r=>!r.pass)) console.log(" ",q,"expected",expected,"got",actual);
  }
}
