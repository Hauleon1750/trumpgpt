import {packet, reviewModes, reviewTask, states} from "./manager-data.mjs";
import {backup, backupSize, MAX_FILE, parseFile, previewImport} from "./manager-files.mjs";
import {$, conflictText, description, language, message, node, options, say} from "./manager-ui.mjs";

const privacy = () => say(
  "Include private notes, screenshots and their metadata in an unencrypted file? Keep it off public sites.",
  "确认将私人备注、截图及图片元数据导出至未加密的备份文件？请勿上传到公开网站。"
);

// Redraw active notices on a language switch without recreating download URLs.
const notices = new Map();
function status(target,words,bad = false) {
  const line = $(target);
  line.classList.toggle("danger",bad);
  line.replaceChildren();
  if (!words) { notices.delete(target); return; }
  const label = node("span");
  line.append(label);
  const refresh = () => {
    label.textContent = words();
    const link = line.querySelector("a");
    if (link) link.textContent = say("Save JSON again","重新保存 JSON");
  };
  notices.set(target,refresh);
  refresh();
  if (bad) line.scrollIntoView({block:"center"});
}

function download(text,name,target) {
  const file = new Blob([text],{type:"application/json;charset=utf-8"});
  const link = node("a","link",say("Save JSON again","重新保存 JSON"));
  link.href = URL.createObjectURL(file);
  link.download = "trumpgpt-" + name + "-" + new Date().toISOString().slice(0,10) + ".json";
  // Keep a user-tappable link for Safari when an asynchronous click is suppressed.
  status(target,() => say("File ready.","文件已生成。") + " ");
  $(target).append(link);
  $(target).scrollIntoView({block:"nearest"});
  link.click();
  setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); },60000);
}

export function transfers(app) {
  let selected = [], incoming, taskText, busy = false;

  function usage() {
    const count = app.rows.length, bytes = count ? backupSize(app.rows) : 0;
    const size = bytes < 1048576 ? Math.ceil(bytes/1024) + " KiB" : (bytes/1048576).toFixed(2) + " MiB";
    $("usage").textContent = say(count + " on device, including trash","本机共 " + count + " 条，含回收站") + " · ≈ " + size;
    $("backup").disabled = !app.db || busy || !count;
    $("import-file").disabled = !app.db || busy;
  }

  function exportView() {
    $("export-info").textContent = say("Selected " + selected.length,"已选 " + selected.length + " 条");
    $("outgoing").replaceChildren(...selected.map(row => {
      const entry = node("div");
      const title = description(row);
      entry.append(node("strong","",title === row.source ? title : title.slice(0,110)),
        node("span","small",[row.speaker,row.date].filter(Boolean).join(" · ")));
      if (title !== row.source) entry.append(node("span","small",row.source));
      return entry;
    }));
    let reason;
    if (!app.published) reason = Error("catalogue");
    else try { packet(selected,app.published,true); } catch (error) { reason = error; }
    $("export-review").disabled = !!reason;
    $("review-help").textContent = reason ? message(reason) :
      say("For independent review only. This does not publish anything.","仅供人工复核，不会发布。");
    taskText = "";
    try {
      taskText = reviewTask(selected,{mode:$("task-mode").value});
      $("task-help").textContent = reason ? say("You can start a check with the link alone.","有公开链接即可先发起查证。") : "";
    } catch (error) { $("task-help").textContent = message(error); }
    $("copy-task").disabled = !taskText;
  }

  function open(rows) {
    selected = rows;
    status("export-status");
    $("manual-copy").hidden = true;
    exportView();
    $("outbox").showModal();
    $("outbox").scrollTop = 0;
  }

  function regular(forReview) {
    try {
      const data = packet(selected,app.published || [],forReview);
      download(JSON.stringify(data),forReview ? "review" : "candidates","export-status");
    } catch (error) { status("export-status",() => message(error,"download"),true); }
  }

  async function privateCopy(single) {
    if (busy || !confirm(privacy())) return;
    busy = true;
    const target = single ? "export-status" : "file-status";
    const button = single ? $("private-selection") : $("backup");
    button.disabled = true;
    status(target,() => say("Preparing backup…","正在生成备份…"));
    try {
      const rows = single ? selected : await app.refresh();
      download(await backup(rows),"PRIVATE-backup",target);
    } catch (error) { status(target,() => message(error,"download"),true); }
    finally { busy = false; button.disabled = false; usage(); }
  }

  function updateImportButton() {
    const n = incoming.items.filter(entry => entry.chosen).length;
    $("apply-import").textContent = incoming.restoring ?
      say("Restore " + n,"恢复 " + n + " 条") : say("Import " + n,"导入 " + n + " 条");
    $("include-distinct").hidden = !incoming.restoring ||
      !incoming.items.some(item => !item.chosen && !item.locked && !item.replace && item.conflict);
    $("apply-import").disabled = busy || !n;
  }

  function renderPreview() {
    $("preview").hidden = !incoming;
    if (!incoming) { $("incoming").replaceChildren(); return; }
    const {items,restoring} = incoming;
    $("preview-title").textContent = (restoring ? say("Restore preview","恢复预览") : say("Import preview","导入预览")) + " · " + items.length;
    const count = items.filter(item => item.conflict).length;
    $("preview-info").textContent = say(count + " possible duplicates. Only checked items will be saved.",
      count + " 项可能重复，仅写入勾选内容。") + (restoring ? " " + say("Matching local IDs can be explicitly replaced.","可单独勾选以替换本机同 ID 记录。") : "");
    $("incoming").replaceChildren(...items.map(entry => {
      const {row,conflict,locked,replace} = entry;
      const label = node("label",conflict ? "conflict" : "");
      const input = node("input");
      input.type = "checkbox";
      input.disabled = locked || busy;
      input.checked = entry.chosen;
      input.onchange = () => { entry.chosen = input.checked; updateImportButton(); };
      const details = node("span");
      const title = node("strong","",description(row).slice(0,100));
      const meta = [row.speaker,row.date,row.platform,say(...states[row.state]),
        row.deleted && say("Trash","回收站"),row.image && say("Image","截图"),
        row.note && say("Private note","私人备注")].filter(Boolean);
      details.append(title,node("div","small",meta.join(" · ")),node("div","small",row.source));
      if (conflict) details.append(node("div","",conflictText(conflict)));
      if (locked) details.append(node("strong","",say("ID locked. Skipped.","已有 ID，跳过此项。")));
      else if (replace) details.append(node("strong","",say("Replace local copy","替换本机版本")));
      else if (conflict) details.append(node("strong","",say("Select to keep both","勾选后两条均保留")));
      label.append(input,details);
      return label;
    }));
    updateImportButton();
  }

  function cancel() {
    incoming = null;
    renderPreview();
    status("file-status");
  }

  $("import-file").onchange = async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (busy || !file) return;
    busy = true;
    cancel();
    usage();
    status("file-status",() => say("Checking file…","正在检查文件…"));
    try {
      if (!file.size || file.size > MAX_FILE) throw Error("file");
      let text;
      try { text = new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()); }
      catch { throw Error("json"); }
      const parsed = await parseFile(text);
      const local = await app.refresh();
      const items = previewImport(parsed,local,app.published || []);
      for (const item of items) item.chosen = !item.conflict && !item.locked;
      incoming = {items,restoring:parsed.restoring};
      status("file-status");
    } catch (error) { status("file-status",() => message(error,"format"),true); }
    finally {
      busy = false;
      usage();
      renderPreview();
      if (incoming) $("preview").scrollIntoView({block:"center"});
    }
  };

  $("apply-import").onclick = async () => {
    if (!incoming || busy) return;
    const chosen = incoming.items.filter(item => !item.locked && item.chosen);
    if (!chosen.length) return;
    const replace = chosen.filter(item => item.replace).length;
    if (replace && !confirm(say("Replace " + replace + " local versions, including their private data? This cannot be undone.",
      "将替换 " + replace + " 条本机记录及其中的私人资料，无法撤销。确认替换？"))) return;
    busy = true;
    usage();
    $("cancel-import").disabled = true;
    $("include-distinct").disabled = true;
    for (const box of $("incoming").querySelectorAll("input")) box.disabled = true;
    updateImportButton();
    try {
      await app.write(chosen.map(item => ({
        row:item.row,base:item.replace || undefined,allowSimilar:!!item.conflict,restore:incoming.restoring
      })));
      cancel();
      const count = chosen.length;
      status("file-status",() => say("Saved locally · " + count + ". No publication.","已保存 " + count + " 条至本机，未发布。"));
    } catch (error) { status("file-status",() => message(error),true); }
    finally {
      busy = false;
      $("cancel-import").disabled = false;
      $("include-distinct").disabled = false;
      if (incoming) renderPreview();
      usage();
      $("file-status").scrollIntoView({block:"center"});
    }
  };

  $("task-mode").onchange = () => {
    $("manual-copy").hidden = true;
    $("task").value = "";
    status("export-status");
    exportView();
  };
  $("copy-task").onclick = async () => {
    const text = taskText;
    try {
      await navigator.clipboard.writeText(text);
      if (text !== taskText) return;
      status("export-status",() => say("Review task copied. Nothing sent.","审核任务已复制，未发送。"));
    } catch {
      if (text !== taskText) return;
      $("manual-copy").hidden = false;
      $("task").value = text;
      $("task").focus();
      $("task").select();
    }
  };
  $("include-distinct").onclick = () => {
    for (const item of incoming.items) if (!item.locked && !item.replace && item.conflict) item.chosen = true;
    renderPreview();
  };
  $("cancel-import").onclick = cancel;
  $("export-candidates").onclick = () => regular(false);
  $("export-review").onclick = () => regular(true);
  $("close-outbox").onclick = () => $("outbox").close();
  $("outbox").onclose = () => {
    $("task").value = "";
    $("outgoing").replaceChildren();
    selected = [];
    taskText = "";
    status("export-status");
  };
  $("backup").onclick = () => privateCopy(false);
  $("private-selection").onclick = () => privateCopy(true);

  return {open,usage,translate() {
    options($("task-mode"),reviewModes);
    if (language === "both") {
      const names = {source:"Sources · 仅核实来源",excerpt:"Extract · 核实来源并摘录",
        speaker:"Who & when · 发言人与日期",translation:"Translation · 中英文校对",
        complete:"Full review · 批量完整审核",json:"JSON · 生成待审入库 JSON"};
      for (const option of $("task-mode").options) option.text = names[option.value];
    }
    usage();
    renderPreview();
    if ($("outbox").open) exportView();
    for (const refresh of notices.values()) refresh();
  }};
}
