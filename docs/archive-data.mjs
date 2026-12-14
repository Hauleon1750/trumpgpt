export const sections = {
  tradition:["Traditions","节庆传统"], space:["Space","航天探索"], diplomacy:["Diplomacy","外交"],
  politics:["Public life","公共事务"], presidency:["Presidency","总统与任期"],
  media:["Press & speech","媒体与言论"], economy:["Economy","经济与贸易"],
  life:["Society & culture","社会与文化"], environment:["Environment","环境与能源"]
};
export const speakers = {"Donald J. Trump":"唐纳德·特朗普","Mike Pence":"迈克·彭斯","The White House":"白宫"};
export const kinds = {
  speech:["Speech transcript","讲话实录"], prepared:["Prepared remarks","预备讲稿"],
  institutional:["White House document","白宫机构文件"]
};
export const govInfo = "GovInfo (GPO)";
export const ofr = "Office of the Federal Register (NARA)";
export const platforms = ["WhiteHouse.gov","Trump White House Archives (NARA)",govInfo];
export const govRights = "https://www.govinfo.gov/about/policies#copyright";
const text = value => typeof value === "string" && value.trim().length > 0;
const han = value => text(value) && /\p{Script=Han}/u.test(value);
const bilingual = value => value && text(value.en) && han(value.zh);
const keywords = (list,valid) => Array.isArray(list) && list.length > 0 && list.every(valid);
export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().startsWith(value);
}

export function fingerprint(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
}

export function isVerified(r) {
  if (!r || !text(r.id) || !/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(r.id) ||
      !text(r.english) || !/[a-z]/i.test(r.english) || r.english.length > 350 ||
      r.english.trim().split(/\s+/).length > 35 || !han(r.translation) ||
      !Object.keys(kinds).includes(r.kind) || !Object.keys(speakers).includes(r.speaker) ||
      !Object.keys(sections).includes(r.section) || !validDate(r.date) ||
      !bilingual(r.context) || !bilingual(r.document) ||
      !keywords(r.topics?.en,text) || !keywords(r.topics?.zh,han) ||
      r.verification?.status !== "verified" || !validDate(r.verification.checked) ||
      r.verification.checked < r.date) return false;
  if (r.platform === govInfo) {
    // Only the official HTML edition of a matching presidential transcript. No social links,
    // prepared material or interchangeable roles under this source rule.
    const match = typeof r.source === "string" &&
      r.source.match(/^https:\/\/www\.govinfo\.gov\/content\/pkg\/(DCPD-(20\d\d)\d{5})\/html\/\1\.htm$/);
    return !!match && match[2] === r.date.slice(0,4) && r.kind === "speech" &&
      r.speaker === "Donald J. Trump" && r.publisher === ofr;
  }
  if (r.publisher !== "The White House") return false;
  if ((r.kind === "institutional") !== (r.speaker === "The White House")) return false;
  try {
    const url = new URL(r.source);
    if (url.username || url.password || url.search || url.hash || url.href !== r.source) return false;
    if (url.origin === "https://www.whitehouse.gov" && r.platform === platforms[0]) {
      const folder = r.kind === "institutional" ? "fact-sheets" : "remarks";
      return url.pathname.startsWith("/" + folder + "/") && /^\/[\w-]+\/\d{4}\/\d{2}\/[\w-]+\/$/.test(url.pathname);
    }
    return r.kind !== "institutional" && url.origin === "https://trumpwhitehouse.archives.gov" &&
      r.platform === platforms[1] && /^\/briefings-statements\/[\w-]+\/$/.test(url.pathname);
  } catch { return false; }
}

export function collection(data) {
  if (data?.schemaVersion !== 1 || !Array.isArray(data.records)) throw Error("Unsupported catalogue");
  const seen = new Set(), excerpts = new Set();
  return data.records.filter(r => {
    if (!isVerified(r)) return false;
    if (seen.has(r.id)) throw Error("Duplicate archive ID");
    const key = fingerprint(r.english);
    if (excerpts.has(key)) throw Error("Duplicate excerpt");
    seen.add(r.id);
    excerpts.add(key);
    return true;
  });
}

export async function loadCollection(signal) {
  const response = await fetch("./data/quotes.json",{signal});
  if (!response.ok) throw Error("Catalogue unavailable");
  return collection(await response.json());
}

export {search} from "./search.mjs";
