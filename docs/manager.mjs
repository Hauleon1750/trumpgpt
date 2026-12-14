import {loadCollection, sections} from "./archive-data.mjs";
import {matches, states, types} from "./manager-data.mjs";
import {openLibrary, list, save} from "./manager-db.mjs";
import {editor} from "./manager-editor.mjs";
import {transfers} from "./manager-transfer.mjs";
import {collectionDesk} from "./manager-collection.mjs";
import {$, all, description, flash, label, language, languages, message, node, options, say} from "./manager-ui.mjs";

const keys = ["state","section","kind","platform"];
const filter = key => $("queue-" + key);
const selected = new Set();
let limit = 16, storageError, catalogueError, offlineError;
const app = {
  db:null,rows:[],published:null,
  async refresh() {
    const rows = await list(app.db);
    replace(rows);
    return rows;
  },
  async write(changes) { replace(await save(app.db,changes)); },
  saved(row) {
    if (!visible(row)) clearFilters();
    if ($("queue").hidden) location.hash = "queue";
    flash(say("Saved on this device.","已保存到本机。"));
    scrollTo(0,0);
  },
  async move(row,deleted) {
    if (deleted && !confirm(say("Move this candidate to trash? You can restore it later.","将这条候选移到回收站？之后可以恢复。"))) return false;
    await app.write([{row:{...row,deleted},base:row.revision,allowSimilar:true}]);
    flash(deleted ? say("Moved to trash.","已移至回收站。") : say("Restored to the queue.","已恢复至队列。"));
    return true;
  }
};
const edit = editor(app), files = transfers(app), desk = collectionDesk(app);
app.export = files.open;

function notices() {
  desk.render();
  const warnings = [];
  if (storageError) warnings.push(message(storageError));
  if (catalogueError) warnings.push(message(Error("catalogue")));
  if (offlineError) warnings.push(say("Offline setup unavailable. Back up before leaving.","暂时无法启用离线访问，请先备份。"));
  $("storage-error").hidden = !warnings.length;
  $("storage-error").textContent = warnings.join(" ");
  $("new").disabled = !app.db;
  $("published").textContent = app.published ?
    say("Published " + app.published.length,"正式入库 " + app.published.length + " 条") :
    say("Archives","正式馆藏");
}

function replace(rows) {
  app.rows = rows.sort((a,b) => b.updated - a.updated || a.id.localeCompare(b.id));
  for (const id of selected) if (!rows.some(row => row.id === id && !row.deleted)) selected.delete(id);
  const platforms = [...new Set(rows.map(row => row.platform).filter(Boolean))].sort();
  options(filter("platform"),Object.fromEntries(platforms.map(p => [p,[p,p,""]])),["All platforms","全部平台"]);
  // Platform names are user data. Keep a single original in every language.
  for (const opt of filter("platform").options) if (opt.value) opt.text = opt.value;
  files.usage();
  notices();
  render();
}

function visible(row) {
  const state = filter("state").value;
  if (state === "trash" ? !row.deleted : row.deleted || (state ? row.state !== state : row.state === "withdrawn")) return false;
  return keys.slice(1).every(key => !filter(key).value || row[key] === filter(key).value)
    && matches(row,$("search").value);
}

function selectState(key) {
  filter("state").value = filter("state").value === key ? "" : key;
  reset();
  scrollTo(0,0);
}

function selection(pool) {
  $("selection").hidden = !selected.size;
  $("selected-count").replaceChildren(label(selected.size + " selected","已选 " + selected.size + " 条"));
  $("select-all").hidden = !pool.length || filter("state").value === "trash";
  const checked = pool.length && pool.every(row => selected.has(row.id));
  $("select-all").textContent = checked ? say("Deselect","取消全选","\n") : say("Select all","全选","\n");
  $("select-all").onclick = () => {
    for (const row of pool) if (checked) selected.delete(row.id); else selected.add(row.id);
    render();
  };
}

function card(row,pool) {
  const article = node("article","entry");
  article.dataset.state = row.state;
  const name = description(row);
  if (!row.deleted) {
    const check = node("input");
    check.type = "checkbox";
    check.setAttribute("aria-label",say("Select","选择") + " " + name.slice(0,80));
    check.checked = selected.has(row.id);
    check.onchange = () => {
      if (check.checked) selected.add(row.id); else selected.delete(row.id);
      selection(pool);
    };
    const tick = node("label","tick");
    tick.append(check);
    article.append(tick);
  }
  const body = node(row.deleted ? "div" : "button","record");
  const meta = node("span","meta");
  meta.append(node("b","",say(...states[row.state])));
  if (row.date) meta.append(node("span","",row.date));
  if (row.image) meta.append(node("span","",say("Image","截图")));
  body.append(meta,node("span","headline",name));
  if (language === "both" && row.english && row.translation) body.append(node("span","subline",row.translation));
  const source = [row.speaker || row.publisher,row.platform || (row.source && new URL(row.source).hostname)].filter(Boolean);
  if (source.length) body.append(node("span","byline",source.join(" · ")));
  article.append(body);
  if (row.deleted) {
    const restore = node("button","restore",say("Restore","恢复"));
    restore.onclick = () => app.move(row,false).catch(error => flash(message(error)));
    article.append(restore);
  } else body.onclick = () => edit.open(row);
  return article;
}

function render() {
  const counts = {draft:0,pending:0,needs:0,ready:0,withdrawn:0,trash:0};
  for (const row of app.rows) counts[row.deleted ? "trash" : row.state]++;
  const state = filter("state").value;
  const ledger = {draft:["Drafts","草稿"],pending:["To verify","待核实"],needs:["Incomplete","待补充"],ready:["Ready","待提交审核"]};
  $("counts").replaceChildren(...Object.entries(ledger).map(([key,title]) => {
    const btn = node("button");
    btn.dataset.queue = key;
    btn.setAttribute("aria-pressed",String(state === key));
    btn.append(node("b","",counts[key]),label(...title));
    btn.onclick = () => selectState(key);
    return btn;
  }));
  const trash = ["Trash","回收站"];
  for (const key of ["withdrawn","trash"]) {
    $(key).textContent = say(...(key === "trash" ? trash : states[key])) + " " + counts[key];
    $(key).setAttribute("aria-pressed",String(state === key));
  }
  const pool = app.rows.filter(visible);
  const filtered = keys.some(key => filter(key).value);
  const searching = filtered || $("search").value.trim();
  $("filters").classList.toggle("filtered",filtered);
  $("list-title").replaceChildren(node("span","",say(...(states[state] || (state === "trash" ? trash : ["Candidates","候选记录"])))),
    node("small","",pool.length));
  $("cards").replaceChildren(...pool.slice(0,limit).map(row => card(row,pool)));
  $("more").hidden = pool.length <= limit;
  $("purge").hidden = state !== "trash" || !counts.trash;
  $("empty").hidden = !!pool.length || !app.db;
  $("empty-title").replaceChildren(searching ? label("No matches","没有匹配记录") : label("Save your first source","保存第一份资料"));
  $("empty-tip").textContent = searching ? say("Try another term or clear the filters.","请换个关键词，或清除筛选条件。") :
    say("A link or screenshot is enough for a draft.","只用链接或截图就能保存草稿。");
  $("start").textContent = searching ? say("Clear filters","清除筛选") : "＋ " + say("New candidate","新增候选");
  $("start").onclick = () => searching ? clearFilters() : edit.open();
  selection(pool);
}

function reset() { limit = 16; render(); }
function clearFilters() {
  keys.forEach(key => { filter(key).value = ""; });
  $("search").value = "";
  reset();
}
function translate() {
  $("flash").hidden = true;
  options(filter("state"),{...states,trash:["Trash","回收站"]},["Active queue","在办候选"]);
  options(filter("section"),sections,["All sections","全部栏目"]);
  options(filter("kind"),types,["All types","全部类型"]);
  $("search").placeholder = say("Search","搜索候选");
  edit.translate();
  files.translate();
  desk.translate();
  replace(app.rows);
}

function navigate() {
  $("flash").hidden = true;
  const view = ["files","sources","collect"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "queue";
  for (const btn of all("[data-view]")) {
    const active = btn.dataset.view === view;
    $(btn.dataset.view).hidden = !active;
    if (active) btn.setAttribute("aria-current","page");
    else btn.removeAttribute("aria-current");
  }
  selected.clear();
  if (view === "collect") desk.render();
  render();
  scrollTo(0,0);
}

$("new").onclick = () => edit.open();
$("withdrawn").onclick = () => selectState("withdrawn");
$("trash").onclick = () => selectState("trash");
$("purge").onclick = async () => {
  const trash = app.rows.filter(row => row.deleted);
  if (!trash.length || !confirm(say("Permanently erase all " + trash.length + " items in trash, including hidden ones? Back up first. This cannot be undone.",
    "永久清空回收站的全部 " + trash.length + " 条，含筛选隐藏的记录？请先备份，此操作无法撤销。"))) return;
  try {
    await app.write(trash.map(row => ({row,base:row.revision,purge:true})));
    flash(say("Trash emptied.","回收站已清空。"));
  } catch (error) { flash(message(error)); }
};
$("search").oninput = reset;
for (const key of keys) filter(key).onchange = reset;
$("filters").onclick = () => {
  $("facets").hidden = !$("facets").hidden;
  $("filters").setAttribute("aria-expanded",String(!$("facets").hidden));
};
$("reset").onclick = clearFilters;
$("more").onclick = () => { limit += 16; render(); };
$("cancel-selection").onclick = () => { selected.clear(); render(); };
$("export").onclick = () => app.export(app.rows.filter(row => selected.has(row.id)));
$("to-queue").onclick = () => { location.hash = "queue"; };
for (const btn of all("[data-view]")) btn.onclick = () => {
  if (location.hash === "#" + btn.dataset.view) navigate();
  else location.hash = btn.dataset.view;
};
window.addEventListener("hashchange",navigate);

function unavailable(error) {
  storageError = error;
  app.db = null;
  notices();
  files.usage();
}
languages(translate);
navigate();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => { offlineError = true; notices(); });
} else { offlineError = true; notices(); }
loadCollection().then(records => { app.published = records; notices(); })
  .catch(() => { catalogueError = true; notices(); });
try {
  app.db = await openLibrary(() => unavailable(Error("blocked")));
  await app.refresh();
} catch (error) { unavailable(error); }
window.addEventListener("pageshow",event => {
  if (event.persisted && app.db) app.refresh().catch(unavailable);
});
