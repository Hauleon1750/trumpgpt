// This module runs only in scripts/bench-browser.py's local test server.
const read=async path=>(await fetch(path)).json();
const now=()=>performance.now();
const ranks=(rows,scores)=>rows.map((r,i)=>[r.id,scores[i]]).sort((a,b)=>b[1]-a[1]);
const quantile=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*q)-1];

function documentText(row) {
  return [row.english,row.translation,row.speaker,row.topics.en.join(" "),row.topics.zh.join(" ")].join(" ");
}

async function vectors(key,rows,mode) {
  const start=now();
  const {pipeline,env}=await import("./dist/transformers.min.js");
  env.allowLocalModels=true;
  env.allowRemoteModels=false;
  env.useBrowserCache=false;
  env.localModelPath="/models/";
  env.backends.onnx.wasm.wasmPaths=new URL("./dist/",location.href).href;
  env.backends.onnx.wasm.numThreads=1;
  const e5=key==="e5";
  const model=e5?"multilingual-e5-small":"paraphrase-multilingual-MiniLM-L12-v2";
  const encode=await pipeline("feature-extraction","Xenova/"+model,{device:"wasm",dtype:"q8",local_files_only:true});
  const extract=async(text,passage=false)=>{
    const prefix=e5 ? (passage ? "passage: " : "query: ") : "";
    const result=await encode(prefix+text,{pooling:"mean",normalize:true});
    if(result.data.length!==384 || !result.data.every(Number.isFinite)) throw Error("Invalid embedding");
    return result.data;
  };
  if(mode==="build") {
    const index=now();
    const data=[];
    for (const row of rows) data.push(...await extract(documentText(row),true));
    return {vectors:data,indexMs:now()-index,initMs:index-start};
  }
  const docs=new Float32Array(await (await fetch("vectors.bin")).arrayBuffer());
  if (docs.length!==384*rows.length) throw Error("Wrong vector index");
  const initMs=now()-start;
  async function query(text) {
    const q=await extract(text);
    const scores=rows.map((_,i)=>{
      let n=0;
      for(let j=0;j<384;j++) n+=q[j]*docs[384*i+j];
      return n;
    });
    return ranks(rows,scores);
  }
  return {query,initMs};
}

// Independent bag-of-words BM25 and character bigram TF-IDF cosine.
function sparse(rows,grams) {
  const start=now();
  const df=new Map();
  function tokens(text) {
    const a=text.toLowerCase().normalize("NFKC").match(/[a-z0-9]+|\p{Script=Han}+/gu)||[];
    return a.flatMap(w=>{
      if(!grams&&!/\p{Script=Han}/u.test(w)) return [w.replace(/(?:es|s)$/,"")];
      return w.length===1?[w]:Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2));
    });
  }
  function freq(text) {
    const map=new Map(),terms=tokens(text);
    for (const w of terms) map.set(w,(map.get(w)||0)+1);
    return {map,length:terms.length};
  }
  const docs=rows.map(r=>freq(documentText(r)));
  for(const doc of docs) for(const key of doc.map.keys()) df.set(key,(df.get(key)||0)+1);
  const avg=docs.reduce((s,d)=>s+d.length,0)/docs.length;
  const idf=t=>Math.log((rows.length+1)/((df.get(t)||0)+.5));
  const norm=doc=>Math.hypot(...Array.from(doc.map,([w,n])=>idf(w)*n))||1;
  if(grams) docs.forEach(d=>d.norm=norm(d));
  function query(text) {
    const input=freq(text);
    const weight=grams?norm(input):1;
    return ranks(rows,docs.map(d=>{
      let s=0;
      for(const [w,n] of input.map) {
        const f=d.map.get(w);
        if(!f) continue;
        s+=grams? n*f*idf(w)**2/(weight*d.norm):idf(w)*f*2.2/(f+1.2*(.25+.75*d.length/avg));
      }
      return s;
    }));
  }
  return {query,initMs:now()-start};
}

export async function run(key,mode) {
  const ids=await read("original.json");
  const dataset=(await read("quotes.json")).records;
  const docs=ids.map(id=>dataset.find(r=>r.id===id));
  const questions=(await read("presidential-cases.json")).filter(x=>x[1]!=="follow").map(x=>x[2]);
  const model=key==="mini"||key==="e5";
  let tool;
  if(model) {
    tool=await vectors(key,docs,mode);
    if(mode==="build") return tool;
  } else if(key==="rules") {
    const start=now();
    const {respond}=await import("./conversation.mjs");
    const query=q=>[[respond("qa","quote",q,[],docs).quote,1]];
    query("space");
    tool={query,initMs:now()-start};
  } else tool=sparse(docs,key==="grams");
  const times=[],results=[];
  // Batched timing for low-resolution browser clocks.
  const repeat=model?1:15;
  for(const q of questions) {
    const before=now();
    let scored;
    for(let i=0;i<repeat;i++) scored=await tool.query(q);
    times.push((now()-before)/repeat);
    results.push(scored.slice(0,6));
  }
  const resources=performance.getEntriesByType("resource").map(r=>[new URL(r.name).pathname,r.decodedBodySize]);
  const gpu=!!(await navigator.gpu?.requestAdapter().catch(()=>null));
  return {key,initMs:tool.initMs,firstMs:times[0],medianMs:quantile(times,.5),p95Ms:quantile(times,.95),gpu,
          times,resources,results};
}
