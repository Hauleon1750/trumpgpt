import {preferredLanguage} from "./locale.mjs";
import {wording} from "./citation.mjs";

export const $ = id => document.getElementById(id);
export const all = selector => [...document.querySelectorAll(selector)];
export const node = (tag,className = "",text = "") => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
};

const preference = "trumpgpt.displayLanguage";
export let language = "both";
try { language = preferredLanguage(localStorage.getItem(preference)); } catch {}
export const say = (en,zh,separator = " · ") => wording(language,en,zh,separator);

function pair(el,en,zh) {
  el.replaceChildren();
  if (language !== "zh") {
    const part = node("span","",en);
    part.lang = "en";
    el.append(part);
  }
  if (language !== "en") {
    const part = node("span","",zh);
    part.lang = "zh-Hans";
    el.append(part);
  }
  return el;
}

export function label(en,zh) {
  const el = node("span");
  el.dataset.zh = zh;
  return pair(el,en,zh);
}

export function options(select,entries,first) {
  const previous = select.value;
  select.replaceChildren();
  if (first) select.add(new Option(say(...first),""));
  for (const [value,words] of Object.entries(entries)) select.add(new Option(say(...words),value));
  if (Array.from(select.options).some(o => o.value === previous)) select.value = previous;
}

export function languages(redraw) {
  $("editor-language").append(document.querySelector(".languages").cloneNode(true));
  const items = all("[data-zh]").map(el => [el,el.textContent,el.dataset.zh]);
  function render() {
    document.documentElement.lang = language === "zh" ? "zh-Hans" : "en";
    document.documentElement.dataset.language = language;
    document.title = say("Archive Desk","档案管理中心") + " · TrumpGPT";
    for (const args of items) pair(...args);
    for (const btn of all("[data-lang]")) btn.setAttribute("aria-pressed",String(btn.dataset.lang === language));
    redraw();
  }
  for (const button of all("[data-lang]")) button.onclick = () => {
    language = button.dataset.lang;
    try { localStorage.setItem(preference,language); } catch {}
    render();
  };
  render();
}

const errors = {
  batchSize:["Use at most 30 entries and 24,000 characters.","最多 30 条、共 24,000 字符。"],
  photoBatch:["Attach the screenshot to one entry at a time.","截图只能附在单条记录上，请分开保存。"],
  ambiguous:["Separate each link and its own text with a blank line between entries.","请将每条链接和对应文字放在一起，记录之间留一空行。"],
  directory:["Invalid directory. Use an unmodified public index file. Previous entries are intact.","目录无效。请使用本地工具生成的原始目录，原有记录已保留。"],
  older:["This directory is older than the saved copy.","该文件早于已保留的目录。"],
  network:["Access failed. Previous entries kept. Paste a public link instead.","访问失败，已保留上次结果。可以改用手动粘贴。"],
  restricted:["Access restricted. Refresh paused. Use public links manually.","访问受限，已暂停刷新。请手动粘贴公开链接。"],
  url:["Use one public HTTPS link without credentials or access tokens.","请使用单个公开 HTTPS 链接，去掉登录信息及访问令牌。"],
  date:["Check the publication date.","请检查发表日期。"],
  id:["Invalid candidate ID.","候选 ID 不合法。"],
  empty:["Start with a link, screenshot or excerpt.","请先添加链接、截图或节选。"],
  format:["Unsupported fields, format or version.","字段、格式或版本不兼容。"],
  text:["Use plain text within the field limit. No markup or control characters.","请使用限长内的纯文本，勿含网页标签或控制字符。"],
  missing:["Complete this field for review.","提交审核前请补全此项。"],
  length:["Review excerpts allow up to 35 words and 350 characters.","审核节选限 35 个英文词、350 个字符。"],
  language:["Check the languages of the excerpt and translation.","请检查原文与译文的语言。"],
  file:["Choose a nonempty JSON file with up to 500 records and 32 MiB.","请选择非空 JSON 文件，最多 500 条、32 MiB。"],
  json:["Unreadable JSON. Check the file before trying again.","JSON 无法解析，请检查文件。"],
  image:["Use a valid PNG or JPEG up to 5 MiB and 20 megapixels.","请使用有效的 PNG 或 JPEG 图片，最大 5 MiB、2000 万像素。"],
  checksum:["Backup integrity check failed. No records changed.","备份校验失败，未更改任何记录。"],
  capacity:["Local limit reached (500 records or 32 MiB backed up). Back up before clearing space.","已达本机上限（500 条或备份 32 MiB）。请先备份再清理。"],
  conflict:["This record changed elsewhere. Reload the queue before editing again.","其他页面已修改此记录。请重新加载队列后再编辑。"],
  similar:["A similar record exists. Review duplicates first.","发现相似记录，请先核对重复项。"],
  duplicateId:["Repeated ID in this file. Check the original.","文件中有重复 ID，请核对原文件。"],
  selection:["Select at least one candidate.","请至少选择一条候选。"],
  notReady:["Packets require complete records marked ready for review.","审核包要求补全资料并标为待提交审核。"],
  taskSource:["Each task item needs a link and must be active.","复制任务需选用附有原始链接的在办候选。"],
  photoOnly:["Add a link or excerpt first, or use a private backup for screenshots.","请先补充链接或原文，只有截图时请使用私有备份。"],
  reviewDuplicate:["The review tool rejects repeated IDs or wording. Compare the archive and your selection.","审核工具不接受重复 ID 或原文，请比对正式库及所选记录。"],
  blocked:["Close other tabs of the manager, then reload to update local storage.","请关闭管理中心的其他页面，再重新加载以升级本机存储。"],
  quota:["Browser storage is full. The change was not saved. Export a backup before freeing space.","浏览器空间不足，本次更改未保存。请先备份，再释放空间。"],
  storage:["Local storage is unavailable. Try a normal browser tab with site storage enabled.","本地存储不可用，请在允许网站存储的普通浏览器标签页中重试。"],
  catalogue:["Public collection unavailable. Duplicate checks against published records and review packets are paused.","正式馆藏暂不可用，暂停正式库查重和审核包导出。"],
  paste:["Paste directly into the link field.","请长按链接输入框并选择粘贴。"],
  download:["File creation failed. Check available space or use a smaller selection.","生成文件失败。请检查可用空间或减少所选条目。"]
};

export function message(error,fallback = "storage") {
  const code = error?.name === "QuotaExceededError" ? "quota" : error?.message;
  // WebKit uses Error.line for the JavaScript source location, even for single-item errors.
  const number = error?.recordNumber;
  const prefix = number ? say("Record " + number,"第 " + number + " 条") + " — " : "";
  const field = error?.field && $(error.field.replace(".","-"));
  const name = field?.labels?.[0]?.querySelector("[data-zh]") || field?.labels?.[0];
  const suffix = name ? " (" + [...name.children].map(n => n.textContent).join(" / ") + ")" : "";
  return prefix + say(...(Object.hasOwn(errors,code) ? errors[code] : errors[fallback])) + suffix;
}

export function description(row) {
  return (language === "zh" ? row.translation || row.english : row.english || row.translation)
    || (language === "zh" ? row.document.zh || row.document.en : row.document.en || row.document.zh)
    || row.source || say("Screenshot","仅截图");
}

export function conflictText({reason,row}) {
  const names = {
    id:["Same ID","相同 ID"],source:["Same link","相同链接"],english:["Similar text","相似原文"],both:["Same text & link","原文与链接均相同"]
  };
  return [say(...names[reason]),row.deleted && say("Trash","回收站"),row.speaker,row.date,
    description(row).slice(0,85)].filter(Boolean).join(" · ");
}

let flashTimer;
export function flash(text) {
  clearTimeout(flashTimer);
  $("flash").textContent = text;
  $("flash").hidden = !text;
  flashTimer = setTimeout(() => { $("flash").hidden = true; },4200);
}
