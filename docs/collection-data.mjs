// Discovery produces unverified links only. No candidate or clipboard text enters the network client.
import {invalid,keysOnly,localRow,plainObject,platformFor,sourceKey,sourceURL} from "./manager-data.mjs";
import {previewImport} from "./manager-files.mjs";
import {validDate} from "./archive-data.mjs";

export const channels = {
  register:["Federal Register","联邦公报"],
  govinfo:["GovInfo · Presidential documents","总统文献汇编"],
  whitehouse:["White House · Documents","白宫文献"],
  videos:["White House · Videos","白宫视频"],
  nara:["NARA · First term","国家档案馆 · 第一任期"]
};
export const feedURL = "https://www.federalregister.gov/api/v1/documents.json?conditions%5Btype%5D%5B%5D=PRESDOCU&order=newest&per_page=10";
export const maxFeed = 256 * 1024;
const allowed = {
  register:/^https:\/\/www\.federalregister\.gov\/documents\/(20\d\d\/\d\d\/\d\d)\/(20\d\d-\d{4,6})\/[a-z0-9-]+$/,
  govinfo:/^https:\/\/www\.govinfo\.gov\/content\/pkg\/(DCPD-20\d{7})\/html\/\1\.htm$/,
  whitehouse:/^https:\/\/www\.whitehouse\.gov\/(?:remarks|briefings-statements|fact-sheets|presidential-actions)\/20\d\d\/(?:0[1-9]|1[0-2])\/[a-z0-9-]+\/$/,
  videos:/^https:\/\/www\.whitehouse\.gov\/videos\/[a-z0-9-]+\/$/,
  nara:/^https:\/\/trumpwhitehouse\.archives\.gov\/briefings-statements\/[a-z0-9-]+\/$/
};

function timestamp(s) {
  return typeof s === "string" && /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)
    && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().replace(".000Z","Z") === s;
}

function entry(channel,raw) {
  keysOnly(raw,["title","source","stamp"]);
  const {title,source,stamp} = raw;
  if (typeof title !== "string" || !title.trim() || title.length > 360 ||
      /[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(title)) invalid("directory");
  if (sourceURL(source).href !== source || !allowed[channel].test(source)) invalid("directory");
  if (channel === "register") {
    const match = source.match(allowed.register);
    if (!validDate(stamp) || stamp !== match[1].replaceAll("/","-")) invalid("directory");
  } else if (!timestamp(stamp)) invalid("directory");
  return {title:title.trim(),source,stamp};
}

// Only a freshly fetched response can update the browser's online success time.
export function readDirectory(data,{stored=false} = {}) {
  keysOnly(data,["format","version","channel","retrieved","items"]);
  const {format,version,channel,retrieved,items} = data;
  if (format !== "trumpgpt-directory" || version !== 1 ||
      typeof channel !== "string" || !Object.hasOwn(channels,channel) || (channel === "register" && !stored) ||
      !timestamp(retrieved) || Date.parse(retrieved)>Date.now()+300000 ||
      !Array.isArray(items) || !items.length || items.length > 25) invalid("directory");
  const seen = new Set(), result = [];
  for (const item of items) {
    const row = entry(channel,item);
    if (row.stamp > retrieved || seen.has(row.source)) invalid("directory");
    seen.add(row.source);
    result.push(row);
  }
  return {format,version,channel,retrieved,items:result};
}

export function federalDirectory(input,now = new Date()) {
  if (!plainObject(input) || !Array.isArray(input.results) || input.results.length > 10) invalid("directory");
  const today = now.toISOString().slice(0,10);
  const items = [], seen = new Set();
  for (const raw of input.results) {
    if (!plainObject(raw) || raw.type !== "Presidential Document") invalid("directory");
    const item = entry("register",{title:raw.title,source:raw.html_url,stamp:raw.publication_date});
    if (item.source.match(allowed.register)[2] !== raw.document_number) invalid("directory");
    if (item.stamp > today || seen.has(raw.document_number)) continue;
    seen.add(raw.document_number);
    items.push(item);
  }
  if (!items.length) invalid("directory");
  return {format:"trumpgpt-directory",version:1,channel:"register",retrieved:now.toISOString().slice(0,19)+"Z",items};
}

export async function refreshDirectory() {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),12000);
  try {
    const response = await fetch(feedURL,{mode:"cors",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
      signal:controller.signal,cache:"no-store"});
    if ([401,403,429,451].includes(response.status)) invalid("restricted");
    if (!response.ok || response.redirected || response.url !== feedURL) invalid("network");
    const mime = response.headers.get("content-type") || "";
    if (/^(?:text\/html|application\/xhtml\+xml)(?:;|$)/i.test(mime)) invalid("restricted");
    if (!/^application\/json(?:;|$)/i.test(mime) ||
        Number(response.headers.get("content-length")) > maxFeed || !response.body) invalid("directory");
    const reader = response.body.getReader(), decoder = new TextDecoder("utf-8",{fatal:true});
    let length=0, text="";
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxFeed) { controller.abort(); invalid("directory"); }
      text += decoder.decode(value,{stream:true});
    }
    return federalDirectory(JSON.parse(text+decoder.decode()));
  } finally {
    clearTimeout(timer);
  }
}

export function collectedLinks(rows) {
  return new Set(rows.filter(r=>r.source).map(r=>sourceKey(r.source)));
}

export function fromDirectory(item,channel) {
  const {source,title} = entry(channel,item);
  // A sitemap slug is a navigation hint only. Never substitute it for a title or spoken words.
  const document = ["govinfo","register"].includes(channel) && title.length <= 300 ? {en:title} : {};
  return localRow({source,platform:platformFor(source),document,state:"pending",kind:channel==="videos" ? "video" : ""});
}

const link = /https:\/\/[^\s<>"“”「」。，、；！【】]+/gi;
// A single link may have several lines of user-supplied text. For multiple links do not guess
// which person spoke which words. Split unambiguous rows, or ask the user to insert blank lines.
function splitBlock(block) {
  block = block.replace(/[,;](?=https:\/\/)/gi," ")
    .replace(/[(（](https:\/\/[^\s()（）]+)[)）]/gi,"$1");
  const links = [...block.matchAll(link)];
  if (links.length !== (block.match(/https:\/\//gi) || []).length) invalid("url");
  if (!links.length) return [{source:"",english:block}];
  if (links.length === 1) {
    const source = links[0][0].replace(/[.,;!）]+$/u,"");
    return [{source,english:block.replace(links[0][0],"").trim()}];
  }
  const lines = block.split("\n").map(s=>s.trim()).filter(Boolean);
  if (lines.length > 1 && lines.every(line=>line.match(link))) return lines.flatMap(splitBlock);
  if (block.replace(link,"").replace(/[\s,，。;；、]+/gu,"")) invalid("ambiguous");
  return links.map(m=>({source:m[0].replace(/[.,;!）]+$/u,""),english:""}));
}

export function batchPreview(text,image,local,published) {
  if (typeof text !== "string" || text.length > 24000) invalid("batchSize");
  const input = text.trim().replace(/\r\n?/g,"\n");
  if (!input && !image) invalid("empty");
  if (/"format"\s*:\s*"trumpgpt-local-backup"/.test(input)) invalid("format");
  if (/\b(?:http|javascript|file|ftp):|\bdata:(?:text|image|application)\/|https:(?!\/\/)/i.test(input)) invalid("url");
  const pieces = input.split(/\n[ \t]*\n+/).map(s=>s.trim()).filter(Boolean).flatMap(splitBlock);
  if (!pieces.length && image) pieces.push({source:"",english:""});
  if (pieces.length > 30) invalid("batchSize");
  if (image && pieces.length !== 1) invalid("photoBatch");
  const rows = pieces.map((part,i)=>{
    try {
      if (part.source) sourceURL(part.source,{sharing:true});
      return localRow({...part,image,platform:platformFor(part.source),state:"pending"});
    } catch (error) { error.line = i+1; throw error; }
  });
  const taken = collectedLinks([...published,...local]);
  return previewImport({rows},local,published).map(item=>{
    const key=sourceKey(item.row.source);
    if (key && taken.has(key)) item.locked=true;
    if (key) taken.add(key);
    return {...item,chosen:!item.locked && !item.conflict};
  });
}
