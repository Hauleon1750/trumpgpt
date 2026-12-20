import {filterRecords} from "./search.mjs";

// Editorial order only. The text, source, date and speaker always come from the
// same reviewed catalogue entry used by chat, search and the saved shelf.
export const picks=Object.freeze([
  "2018-carrots-recount","2026-fifth-favorite","2020-vacuum","2026-coin-or-trump",
  "2025-other-than-that","2019-french-wine","2020-accord","2026-tallest-governor",
  "2025-paper-straws","2026-beast-travel","2018-powerful-woman","2026-light-in-my-face",
  "2020-entire-branch","2021-luck","2017-tough-cookie","2026-not-artificial",
  "2020-hot-coach","2019-bread-and-butter","2026-ballroom-budget","2025-mars"
]);

export function deck(records,{scope,year,section}) {
  const pool=filterRecords(records,{year,section});
  if (scope==="all") return pool;
  const index=new Map(pool.map(r=>[r.id,r]));
  return picks.map(id=>index.get(id)).filter(Boolean);
}

export function pickNext(pool,id,direction,random=Math.random) {
  if (!pool.length) return;
  const current=pool.findIndex(r=>r.id===id);
  if (current===-1 || pool.length===1) return pool[0];
  // A random pick always moves if the active filter has another entry.
  const step=direction || 1+Math.floor(random()*(pool.length-1));
  return pool[(current+step+pool.length)%pool.length];
}

const broad=new Set(["at the white house","trump","pence","speech","diplomacy","politics",
  "economy","press","reporters","press conference","media","government","president","usa"]);

export function related(records,item) {
  const tags=new Set(item.topics.en.filter(t=>!broad.has(t)));
  const rows=[];
  for (const r of records) {
    if (r.id===item.id) continue;
    const common=r.topics.en.filter(t=>tags.has(t));
    if (common.length || r.source===item.source)
      rows.push({row:r,score:common.length*2+Number(r.source===item.source)});
  }
  return rows.sort((a,b)=>b.score-a.score).slice(0,3).map(hit=>hit.row);
}

// Distinguish excerpts with identical dates and bylines without rewriting
// their text. Use reviewed topic tags, never a generated title.
export function readingTopic(row,others) {
  const peers=others.filter(r=>r!==row && r.date===row.date && r.speaker===row.speaker);
  if (!peers.length) return null;
  return ["en","zh"].map(lang=>row.topics[lang].find(t=>
    !peers.some(r=>r.topics[lang].includes(t))) || row.topics[lang][0]);
}
