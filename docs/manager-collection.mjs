import {channels, collectedLinks, fromDirectory, maxFeed, readDirectory, refreshDirectory} from "./collection-data.mjs";
import {dbName} from "./manager-db.mjs";
import {sourceKey} from "./manager-data.mjs";
import {clippingDesk} from "./manager-clips.mjs";
import {$, all, flash, label, message, node, options, say} from "./manager-ui.mjs";

const prefix = dbName+":directories:";
const filters = {
  unseen:["Unchecked","待检查"], seen:["Checked","已检查"],
  available:["Not collected","未收集"], saved:["Collected","已收集"]
};
const basics = {
  "x.com":["X","X"], "truthsocial.com":["Truth Social","Truth Social"],
  "www.whitehouse.gov":["WhiteHouse.gov","白宫官网"], "www.archives.gov":["NARA","国家档案馆"]
};
const time = stamp => stamp.slice(0,16).replace("T"," ") + " UTC";
const stored = {stored:true};

// This small, replaceable public index is separate from private IndexedDB and its backups.
export function collectionDesk(app) {
  const clips = clippingDesk(app);
  const feeds = new Map(), checked = new Set();
  let networkError, fileError, restricted = false, checking = false, loading = false;
  let loaded, saving = false, limit = 10;
  function read(key) {
    try { return localStorage.getItem(prefix+key); }
    catch { $("desk-storage").hidden = false; return null; }
  }
  function keep(key,value) {
    try { localStorage.setItem(prefix+key,value); }
    catch { $("desk-storage").hidden = false; }
  }
  function restoreDirectory(channel) {
    const raw = read(channel);
    if (!raw) return;
    try {
      const data = readDirectory(JSON.parse(raw),stored);
      if (channel !== data.channel) throw Error("directory");
      feeds.set(channel,data);
    } catch { $("desk-storage").hidden = false; }
  }
  for (const channel of Object.keys(channels)) restoreDirectory(channel);
  restricted = read("paused")==="yes";
  if (restricted || read("failed")==="yes") networkError=Error(restricted ? "restricted" : "network");

  function entries() {
    return [...feeds.values()].flatMap(({channel,items,retrieved})=>items.map(row=>({...row,channel,retrieved})));
  }
  function restoreChecks() {
    try {
      const safe = new Set(entries().map(item=>item.source));
      const list = JSON.parse(read("checked") || "[]");
      if (!Array.isArray(list)) throw Error("directory");
      checked.clear();
      for (const source of list) if (safe.has(source)) checked.add(source);
    } catch { $("desk-storage").hidden = false; }
  }
  restoreChecks();
  function updateChecks() {
    const valid = new Set(entries().map(item=>item.source));
    for (const key of checked) if (!valid.has(key)) checked.delete(key);
    keep("checked",JSON.stringify([...checked]));
  }
  window.addEventListener("storage",event=>{
    if (!event.key?.startsWith(prefix)) return;
    const key = event.key.slice(prefix.length);
    if (Object.hasOwn(channels,key)) restoreDirectory(key);
    if (key==="checked") restoreChecks();
    if (key==="paused" && read(key)==="yes") {
      restricted=true;
      networkError=Error("restricted");
    }
    render();
  });

  function saveIndex(data) {
    const previous = feeds.get(data.channel);
    if (previous && previous.retrieved > data.retrieved) throw Error("older");
    for (const item of data.items) {
      const old = previous?.items.find(row=>row.source===item.source);
      if (old && (old.title!==item.title || old.stamp!==item.stamp)) checked.delete(item.source);
    }
    feeds.set(data.channel,data);
    keep(data.channel,JSON.stringify(data));
    updateChecks();
    $("channel").value = data.channel;
    $("progress").value = "";
    limit=10;
  }
  $("check-now").onclick = async () => {
    if (checking || restricted || loading) return;
    checking=true;
    fileError=loaded=networkError=null;
    render();
    try {
      saveIndex(await refreshDirectory());
      keep("failed","no");
    } catch (error) {
      if (error.message==="restricted") {
        restricted=true;
        keep("paused","yes");
      }
      networkError=error;
      keep("failed","yes");
    } finally { checking=false; render(); }
  };
  $("directory-file").onchange = async event=>{
    const file=event.target.files[0];
    event.target.value="";
    if (!file || loading || checking) return;
    loading=true;
    fileError=loaded=null;
    render();
    try {
      if (!file.size || file.size > maxFeed) throw Error("directory");
      const data = readDirectory(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer())));
      saveIndex(data);
      loaded=data;
    } catch (error) { fileError=error; }
    finally { loading=false; render(); }
  };

  async function saveItem(item) {
    if (saving || !app.db) return;
    saving=true;
    render();
    try {
      const {source,title,stamp,channel}=item;
      const row=fromDirectory({source,title,stamp},channel);
      await app.write([{row,uniqueLink:true}]);
      loaded=null;
      flash(say("Saved to the verification queue.","已保存到待核实队列。"));
    } catch (error) {
      if (error.message==="similar") await app.refresh().catch(()=>{});
      flash(message(error));
    } finally { saving=false; render(); }
  }

  function card(item) {
    const article=node("article","find");
    const {source,title,channel,stamp,seen,saved}=item;
    const published = channel==="register", uploaded=channel==="govinfo";
    const dateLabel=published ? say("Published","刊登") : uploaded ? say("RSS","上架") : say("Updated","修改");
    const meta=node("div","find-meta");
    meta.append(node("b","",say(...channels[channel])),node("span","",dateLabel+" "+stamp.slice(0,10)));
    const link=node("a","",title+" ↗");
    link.href=source;
    link.target="_blank";
    link.rel="noopener noreferrer";
    const heading=node("h3");
    heading.append(link);
    const detail=published ? say("Presidential document","总统文件") + " · " + source.split("/")[7] :
      uploaded ? say("Presidential papers","总统文献") + " · " + source.split("/")[5] :
      say("Label inferred from URL","标签由网址生成");
    const actions=node("div","row");
    const seenButton=node("button","mark",seen ? say("✓ Checked","已检查","\n") : say("Unchecked","待检查","\n"));
    seenButton.setAttribute("aria-pressed",String(seen));
    seenButton.onclick=()=>{
      if (seen) checked.delete(source); else checked.add(source);
      updateChecks();
      render();
    };
    const button=node("button",saved ? "collected" : "primary");
    button.append(saved ? label("Collected","已收集") : label("＋ Save","存入队列"));
    button.disabled=saved || !app.db || saving;
    button.onclick=()=>saveItem(item);
    actions.append(seenButton,button);
    article.append(meta,heading,node("div","small",detail),actions);
    return article;
  }

  function render() {
    if ($("collect").hidden) return;
    clips.render();
    $("check-now").disabled=restricted || checking || loading;
    $("directory-file").disabled=loading || checking;
    const last=feeds.get("register");
    $("check-status").textContent=checking ? say("Checking…","检查中…") : networkError ? say("Access failed","访问失败") :
      last ? say("Checked","已检查") : say("Unchecked","待检查");
    $("checked-at").textContent=last ? say("Last success","上次成功检查")+" · "+time(last.retrieved) : "";
    $("check-error").hidden=$("register-home").hidden=!networkError;
    $("check-error").textContent=networkError ? message(networkError,"network") : "";
    const notice=$("directory-status");
    notice.hidden=!fileError && !loaded && !loading;
    notice.classList.toggle("danger",!!fileError);
    notice.textContent=fileError ? message(fileError,"directory") : loading ? say("Checking…","检查中…") :
      loaded ? say("Loaded "+loaded.items.length+" links. No candidates saved.","已读入 "+loaded.items.length+" 条链接，尚未存入队列。") : "";
    $("finds").hidden=!feeds.size;
    $("no-finds").hidden=!!feeds.size;
    if (!feeds.size) return;
    const links=collectedLinks([...app.rows,...(app.published || [])]);
    const channel=$("channel").value, progress=$("progress").value;
    const list=entries().filter(item=>!channel || item.channel===channel)
      .map(item=>({...item,seen:checked.has(item.source),saved:links.has(sourceKey(item.source))}))
      .filter(r=>!progress || ({seen:r.seen,unseen:!r.seen,saved:r.saved,available:!r.saved})[progress])
      .sort((a,b)=>b.retrieved.localeCompare(a.retrieved) || b.stamp.localeCompare(a.stamp));
    $("find-count").textContent=say("Finds","目录条目")+" · "+list.length;
    const data=feeds.get(channel);
    const retrieved=data && channel!=="register" ? say("File time","文件时间")+" "+time(data.retrieved)+" · " : "";
    $("find-tip").textContent=retrieved+say("Checked means viewed, not verified. Saved items include trash and archives.",
      "已检查仅表示看过。已收集含回收站和正式馆藏。");
    $("discoveries").replaceChildren(...list.slice(0,limit).map(card));
    $("find-more").hidden=limit>=list.length;
  }

  function tab(batch) {
    $("flash").hidden=true;
    $("batch").hidden=!batch;
    $("discover").hidden=batch;
    $("discover-tab").setAttribute("aria-pressed",String(!batch));
    $("batch-tab").setAttribute("aria-pressed",String(batch));
    render();
  }
  $("other-btn").onclick=()=>{
    $("how-discover").hidden=!$("how-discover").hidden;
    $("other-btn").setAttribute("aria-expanded",String(!$("how-discover").hidden));
  };
  $("discover-tab").onclick=()=>tab(false);
  $("batch-tab").onclick=()=>tab(true);
  $("paste-instead").onclick=() => { tab(true); $("clippings").focus(); };
  $("guide-paste").onclick=()=>{ tab(true); location.hash="collect"; };
  $("source-platform").onchange=()=>{
    const host=$("source-platform").value;
    for (const link of all(".directory a")) link.hidden=!!host && link.hostname!==host;
  };
  $("channel").onchange=$("progress").onchange=()=>{ limit=10; render(); };
  $("find-more").onclick=()=>{ limit+=10; render(); };
  function translate() {
    options($("source-platform"),basics,["All platforms","全部平台"]);
    for (const opt of $("source-platform").options) if (["x.com","truthsocial.com"].includes(opt.value)) opt.text=basics[opt.value][0];
    options($("channel"),channels,["All indexes","全部目录"]);
    options($("progress"),filters,["All items","全部进度"]);
    clips.translate();
  }
  return {render,translate};
}
