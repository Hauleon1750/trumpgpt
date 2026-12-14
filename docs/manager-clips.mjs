import {batchPreview} from "./collection-data.mjs";
import {postHint} from "./manager-data.mjs";
import {checkedImage} from "./manager-files.mjs";
import {$, conflictText, flash, label, message, node, say} from "./manager-ui.mjs";

// Only committed selections are written to IndexedDB. Clipboard text stays on this page.
export function clippingDesk(app) {
  const input=$("clippings");
  let photo=null, photoURL, items=[], composing=false, busy=false, error, count=0;
  function changed() {
    items=[];
    error=null;
    count=0;
    render();
  }
  input.oninput=changed;
  input.addEventListener("compositionstart",()=>{ composing=true; changed(); });
  input.addEventListener("compositionend",()=>{ composing=false; changed(); });

  function attach(blob) {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photo=blob;
    photoURL=null;
    $("clip-thumb").removeAttribute("src");
    if (photo) {
      photoURL=URL.createObjectURL(photo);
      $("clip-thumb").src=photoURL;
    }
    $("clip-image").hidden=!photo;
    changed();
  }
  async function load(file) {
    if (!file || busy) return;
    busy=true;
    changed();
    try { attach(await checkedImage(file)); }
    catch (reason) { error=reason; }
    finally { busy=false; render(); }
  }
  $("batch-photo").onchange=event=>{
    const file=event.target.files[0];
    event.target.value="";
    load(file);
  };
  input.onpaste=event=>{
    const file=event.clipboardData?.files?.[0];
    if (!file) return;
    event.preventDefault();
    if (event.clipboardData.files.length>1) {
      changed();
      error=Error("photoBatch");
      render();
      return;
    }
    const plain=event.clipboardData.getData("text/plain");
    if (plain && !busy && !composing) input.setRangeText(plain,input.selectionStart,input.selectionEnd,"end");
    load(file);
  };
  $("remove-clip").onclick=()=>attach(null);
  $("clear-clips").onclick=()=>{
    if ((input.value || photo) && confirm(say("Clear this unsaved input?","清空尚未保存的输入？"))) {
      input.value="";
      attach(null);
    }
  };
  $("preview-clips").onclick=async()=>{
    if (busy || composing || !app.db) return;
    input.blur();
    busy=true;
    changed();
    try {
      const local=await app.refresh();
      items=batchPreview(input.value,photo,local,app.published || []);
    } catch (reason) { error=reason; }
    finally { busy=false; render(); }
    $(error ? "clip-status" : "clip-preview").scrollIntoView({block:"start"});
  };

  function controls() {
    const n=items.filter(item=>item.chosen).length;
    $("save-clips").disabled=!n || !app.db || busy;
    $("save-clips").textContent=say("Save "+n+" to queue","存入待核实队列 "+n+" 条","\n");
    $("toggle-clips").disabled=busy || !items.some(item=>!item.locked && !item.conflict);
    $("toggle-clips").textContent=n ? say("Deselect","取消全选","\n") : say("Select new","勾选新项","\n");
  }
  function card(item) {
    const {row,conflict,locked}=item;
    const block=node("label",locked ? "repeated" : "");
    const checkbox=node("input");
    checkbox.type="checkbox";
    checkbox.checked=item.chosen;
    checkbox.disabled=locked || busy;
    checkbox.onchange=()=>{ item.chosen=checkbox.checked; controls(); };
    const body=node("span");
    const post=postHint(row.source);
    const meta=[row.platform || (row.source && new URL(row.source).hostname),post?.handle,post?.id,
      row.image && say("Image","截图")].filter(Boolean);
    body.append(node("strong","",meta.join(" · ") || say("Text only","仅原文")));
    if (row.english) body.append(node("span","clip-text",row.english));
    if (row.source) body.append(node("span","small",row.source));
    if (locked) body.append(node("b","danger",say("Repeated link · skipped","重复链接 · 跳过")));
    else if (conflict) body.append(node("b","danger",conflictText(conflict)+" · "+say("Select to keep both","勾选则保留两条")));
    block.append(checkbox,body);
    return block;
  }
  $("toggle-clips").onclick=()=>{
    const select=!items.some(item=>item.chosen);
    for (const item of items) item.chosen=select && !item.locked && !item.conflict;
    render();
  };
  $("save-clips").onclick=async()=>{
    const chosen=items.filter(item=>item.chosen && !item.locked);
    if (!chosen.length || busy || composing || !app.db) return;
    busy=true;
    error=null;
    render();
    try {
      await app.write(chosen.map(({row,conflict})=>({row,uniqueLink:true,allowSimilar:!!conflict})));
      // A duplicate link can carry unique user text. Never delete that text on partial save.
      const remaining=items.filter(i=>!i.chosen && (!i.locked || i.row.english));
      input.value=remaining.map(({row})=>[row.source,row.english].filter(Boolean).join("\n")).join("\n\n");
      attach(null);
      count=chosen.length;
    } catch (reason) {
      error=reason;
      if (reason.message==="similar") {
        items=[];
        await app.refresh().catch(()=>{});
      }
    } finally { busy=false; render(); }
    if (count) flash($("clip-status").textContent);
    $("clip-status").scrollIntoView({block:"center"});
  };
  function render() {
    input.readOnly=busy;
    for (const key of ["clear-clips","batch-photo","remove-clip"]) $(key).disabled=busy || composing;
    $("preview-clips").disabled=busy || composing || !app.db || (!input.value.trim() && !photo);
    $("clip-status").hidden=!error && !count;
    $("clip-status").classList.toggle("danger",!!error);
    const kept = input.value.trim() ? " "+say("Unselected text remains above.","未保存的文字留在输入框中。") : "";
    $("clip-status").textContent=error ? message(error) :
      count ? say("Saved "+count+" for verification.","已存入待核实队列 "+count+" 条。")+kept : "";
    $("clips-queue").hidden=!count;
    $("clip-preview").hidden=!items.length;
    $("clip-count").replaceChildren(label("Preview · "+items.length,"预览 · "+items.length));
    $("clip-list").replaceChildren(...items.map(card));
    controls();
  }
  function translate() {
    input.placeholder=say("Paste a link or excerpt…","粘贴原帖链接或原文…","\n");
    render();
  }
  return {translate,render};
}
