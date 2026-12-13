import {govInfo, kinds, speakers} from "./archive-data.mjs";

export function wording(lang,en,zh,join = " · ") {
  return lang === "en" ? en : lang === "zh" ? zh : en + join + zh;
}

export function citationParts(row,lang) {
  const [en,zh] = kinds[row.kind];
  const platform = row.platform === govInfo ?
    wording(lang,"GovInfo · Office of the Federal Register","GovInfo · 美国国家档案馆联邦公报办公室") :
    row.platform === "WhiteHouse.gov" ? row.platform : wording(lang,row.platform,"美国国家档案馆保存的白宫旧站");
  return {
    heading:wording(lang,"Verified quotation · " + en,"真实引言 · " + zh," / "),
    excerpt:[
      lang !== "zh" && row.english,
      lang !== "en" && "中文译文　" + row.translation
    ].filter(Boolean).join("\n"),
    byline:wording(lang,row.speaker,speakers[row.speaker]) + " · " + row.date,
    context:wording(lang,row.context.en,row.context.zh,"\n"),
    source:wording(lang,row.document.en,row.document.zh) + " · " + platform
  };
}

export function citation(row,lang) {
  const {heading,excerpt,byline,context,source} = citationParts(row,lang);
  return [heading,excerpt,byline,context,source,row.source].join("\n");
}

export async function copyText(text,fallback) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.className = "sr";
    field.value = text;
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    field.remove();
    if (!copied) window.prompt(fallback,text);
    return copied;
  }
}
