import {isVerified,kinds,speakers} from "./archive-data.mjs";
import {wording} from "./citation.mjs";

const ink="#25251f", paper="#faf8ef", muted="#53524c", green="#14584b", red="#a32e24";
const roman='Georgia, "Times New Roman", serif';
const song='"Songti SC","Noto Serif CJK SC",serif';
const sans='-apple-system, Arial, "Noto Sans CJK SC", sans-serif';
const mono='"SFMono-Regular", Consolas, "Liberation Mono", monospace';
const width=1080, margin=68, bodyWidth=width-2*margin;

// These two constructors have disjoint inputs. A comic line never acquires
// archival metadata, including when the user shares only half a mixed reply.
export function excerptCard(row,lang) {
  if (!isVerified(row)) throw Error("Unverified excerpt");
  return {
    name:"trumpgpt-"+row.id+"-"+lang+".png",
    heading:wording(lang,"VERIFIED EXCERPT","真实引言"),
    label:wording(lang,...kinds[row.kind])+"   /   "+row.date,
    original:lang!=="zh" ? row.english : "",
    translation:lang!=="en" ? row.translation : "",
    byline:wording(lang,row.speaker,speakers[row.speaker]),
    context:[lang!=="zh" && row.context.en,lang!=="en" && row.context.zh].filter(Boolean),
    source:row.platform,url:row.source
  };
}
export function comedyCard([en,zh],lang) {
  return {
    name:"trumpgpt-satire-"+lang+".png",
    heading:wording(lang,"FICTIONAL SATIRE","虚构讽刺喜剧"),
    label:wording(lang,"Original comedy","原创喜剧"),
    original:lang!=="zh" ? en : "",
    translation:lang!=="en" ? zh : "",
    byline:wording(lang,"Fictional president","虚构总统"),
    context:[wording(lang,"Not a real quotation.","内容虚构，并非真实引言。")]
  };
}

// Retain every code point, including long URLs and punctuation in a quotation.
export function wrap(text,measure,maxWidth) {
  const tokens=text.match(/[A-Za-z0-9]+(?:['’][a-zA-Z]+)*[,.:;!?%]*|\s+|./gu) || [];
  const result=[];
  let line="";
  for (const token of tokens) {
    if (measure(line+token)<=maxWidth) { line+=token; continue; }
    if (line && /^[，。！？、；：」”》）]/u.test(token)) {
      const pair=Array.from(line);
      const last=pair.pop();
      if (pair.length) result.push(pair.join(""));
      line=last;
    } else if (line) { result.push(line); line=""; }
    for (const char of token) {
      if (line && measure(line+char)>maxWidth) {result.push(line);line="";}
      line+=char;
    }
  }
  if (line) result.push(line);
  return result;
}

export function layout(ctx,card) {
  const accent=card.url ? green : red;
  const operations=[];
  let y=55;
  function rule(color,thickness) {
    operations.push({y,color,thickness});
    y+=thickness;
  }
  function text(body,font,height,color=ink) {
    ctx.font=font;
    for (const line of wrap(body,s=>ctx.measureText(s).width,bodyWidth)) {
      operations.push({text:line,font,color,y:y+height*.5});
      y+=height;
    }
  }
  rule(ink,6);
  y+=19;
  text(card.heading,"bold 32px "+sans,44,accent);
  text(card.label,"28px "+sans,40,muted);
  y+=20;
  rule(ink,2);
  y+=37;
  if (card.original) text(card.original,(card.original.length>140?"53px ":"62px ")+roman,73);
  if (card.translation) {
    if (card.original) y+=28;
    text("中文译文","bold 26px "+sans,40,accent);
    y+=4;
    text(card.translation,(card.original?"43px ":"54px ")+song,card.original?63:78);
  }
  y+=40;
  text("— "+card.byline,"bold 34px "+sans,49,accent);
  y+=17;
  for (const paragraph of card.context) {
    text(paragraph,"30px "+sans,45,muted);
    y+=8;
  }
  if (card.url) {
    y+=16;
    text(card.source,"bold 26px "+sans,37,accent);
    text(card.url,"25px "+mono,35,muted);
  }
  y+=32;
  rule(ink,2);
  y+=5;
  rule(ink,2);
  y+=16;
  text("TrumpGPT  /  Unofficial AI Satire","bold 27px "+mono,39,muted);
  return {operations,height:Math.ceil(y+48)};
}

export async function toPNG(card) {
  const canvas=document.createElement("canvas");
  canvas.width=width;
  const ctx=canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const {operations,height}=layout(ctx,card);
  // Fail visibly rather than produce a clipped citation or exceed mobile memory.
  if (height>4096) throw Error("Card too tall");
  canvas.height=height;
  try {
    ctx.fillStyle=paper;
    ctx.fillRect(0,0,width,height);
    ctx.textBaseline="middle";
    for (const item of operations) {
      ctx.fillStyle=item.color;
      if (item.thickness) ctx.fillRect(margin,item.y,bodyWidth,item.thickness);
      else {
        ctx.font=item.font;
        ctx.fillText(item.text.trim(),margin,item.y);
      }
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
    if (!blob) throw Error("Image unavailable");
    return blob;
  } finally {canvas.width=canvas.height=1;}
}

function element(parent,tag,text="") {
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}

export async function previewCard(card,lang) {
  if (document.getElementById("card-modal")) return;
  const say=(en,zh)=>wording(lang,en,zh," / ");
  const dialog=element(document.body,"dialog");
  dialog.id="card-modal";
  dialog.setAttribute("aria-label",say("Share card","分享卡片"));
  const bar=element(dialog,"div");
  element(bar,"strong",say("Share card","分享卡片"));
  const close=element(bar,"button","×");
  close.setAttribute("aria-label",say("Close","关闭"));
  const status=element(dialog,"p",say("Preparing image…","正在生成图片…"));
  status.setAttribute("role","status");
  let url;
  function release() {
    if (url) URL.revokeObjectURL(url);
    dialog.remove();
    window.removeEventListener("pagehide",release);
  }
  dialog.addEventListener("close",release,{once:true});
  window.addEventListener("pagehide",release,{once:true});
  close.onclick=()=>dialog.close();
  dialog.showModal();
  try {
    const blob=await toPNG(card);
    if (!dialog.isConnected || !dialog.open) return;
    url=URL.createObjectURL(blob);
    const img=element(dialog,"img");
    img.alt=[card.heading,card.label,card.original,card.translation && "中文译文 "+card.translation,
      card.byline,...card.context,card.source,card.url].filter(Boolean).join("\n");
    img.src=url;
    await img.decode();
    if (!dialog.isConnected || !dialog.open) return;
    const save=element(dialog,"a",say("Save PNG","保存图片"));
    save.href=url;
    save.download=card.name;
    status.textContent=say("Made on this device. Save or press and hold the image.","本机生成。可下载或长按图片保存。");
  } catch {
    dialog.querySelector("img")?.remove();
    status.textContent=say("Could not create this image. You can still copy the text.","图片生成失败，仍可复制文字。");
  }
}
