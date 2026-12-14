import {sections} from "./archive-data.mjs";
import {cleanFields, duplicateIndex, localRow, pastedLink, platformFor, postHint, roleKeys, splitTopics, states, types} from "./manager-data.mjs";
import {checkedImage} from "./manager-files.mjs";
import {$, all, conflictText, flash, label, message, options, say} from "./manager-ui.mjs";

const fields = ["source","english","translation","speaker","publisher","platform","date","kind","section","state","note",...roleKeys];
const pairs = ["document","context","topics"];
const dialog = $("editor");

export function editor(app) {
  let current, image, imageURL, timer, writing, error, conflict;
  let dirty = false, composing = false, reading = false, finishing = false;
  let inferred = "", session = 0, linkRevision = 0;

  function preview() {
    if (imageURL) URL.revokeObjectURL(imageURL);
    imageURL = null;
    $("photo").removeAttribute("src");
    if (image) {
      imageURL = URL.createObjectURL(image);
      $("photo").src = imageURL;
    }
    $("photo").hidden = $("remove-photo").hidden = !image;
  }

  function info() {
    const platform = platformFor($("source").value.trim());
    const text = $("english").value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    const hint = postHint($("source").value.trim());
    $("recognition").textContent = [platform,hint?.handle,hint?.id,
      say("Link format only. No post read or verified.","仅识别链接格式，未读取或核实原帖。")].filter(Boolean).join(" · ");
    $("length").textContent = say(words + " / 35 words for review",words + " / 35 词（审核上限）") + " · " + text.length + " / 350";
    $("add-photo").textContent = image ? say("Replace image","更换截图") : say("Add screenshot","添加截图");
    $("edit-actions").hidden = !current.revision;
    $("save-state").classList.toggle("danger",!!error);
    $("save-state").textContent = reading ? say("Reading…","读取中…") : writing ? say("Saving…","保存中…") :
      dirty ? say("Unsaved","未保存") : current.revision ? say("Saved locally","已存本机") : say("Autosave","自动保存");
    $("duplicate").hidden = !conflict;
    $("duplicate-detail").textContent = conflict ? conflictText(conflict) : "";
    $("editor-message").hidden = !error;
    $("editor-message").textContent = error ? message(error) : "";
    for (const id of ["save","done","delete","export-one"]) $(id).disabled = reading || finishing;
  }

  function translate() {
    const empty = [ "Choose…","请选择" ];
    options($("state"),states);
    options($("kind"),types,empty);
    options($("section"),sections,empty);
    if (!dialog.open) return;
    $("editor-title").replaceChildren(label("Candidate","候选编辑"));
    if (error && !$("inline-error").hidden) $("inline-error").textContent = message(error);
    info();
  }

  function open(row) {
    session++;
    current = row || {...cleanFields({}),state:"draft",note:""};
    image = current.image || null;
    composing = dirty = reading = finishing = false;
    conflict = error = null;
    $("keep").checked = false;
    clearInvalid();
    for (const key of fields) $(key).value = current[key] ?? "";
    for (const key of pairs) for (const lang of ["en","zh"]) {
      const value = current[key][lang];
      $(key+"-"+lang).value = key === "topics" ? value.join(", ") : value;
    }
    inferred = platformFor(current.source);
    for (const element of all("#editor details")) element.open = false;
    preview();
    dialog.showModal();
    translate();
    dialog.scrollTop = 0;
    flash("");
  }

  function read() {
    const raw = {id:current.id,image,created:current.created};
    for (const key of fields) raw[key] = $(key).value;
    for (const key of pairs) {
      raw[key] = {};
      for (const lang of ["en","zh"]) {
        const value = $(key+"-"+lang).value;
        raw[key][lang] = key === "topics" ? splitTopics(value) : value;
      }
    }
    return localRow(raw);
  }

  function clearInvalid() {
    for (const field of all("#editor [aria-invalid]")) {
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    }
    $("inline-error").hidden = true;
  }

  function revealError() {
    clearInvalid();
    if (error?.field) {
      const input = $(error.field.replace(".","-"));
      const details = input?.closest("details");
      if (details) details.open = true;
      if (input) {
        input.focus({preventScroll:true});
        input.setAttribute("aria-invalid","true");
        input.setAttribute("aria-describedby","inline-error");
        const line = $("inline-error");
        line.textContent = message(error);
        line.hidden = false;
        const anchor = input.closest("label,.row") || input;
        anchor.after(line);
        input.scrollIntoView({block:"center"});
        return;
      }
    }
    (conflict && !$("keep").checked ? $("duplicate") : $("editor-message")).scrollIntoView({block:"center"});
  }

  async function persist() {
    clearTimeout(timer);
    while (writing) await writing;
    if (reading || composing || !dialog.open) return false;
    if (!dirty && current.revision) return true;
    try {
      const row = read();
      const unchanged = !!current.revision && current.english === row.english && current.source === row.source;
      const index = duplicateIndex([...(app.published || []),...app.rows]);
      conflict = unchanged ? null : index.check(row,!!current.revision);
      if (conflict && !$("keep").checked) {
        error = Error("similar");
        info();
        return false;
      }
      dirty = false;
      error = null;
      writing = app.write([{row,base:current.revision,allowSimilar:unchanged || $("keep").checked}])
        .then(() => {
          current = app.rows.find(item => item.id === row.id);
          conflict = null;
        }).catch(async reason => {
          dirty = true;
          error = reason;
          if (["conflict","similar"].includes(reason.message)) {
            try {
              await app.refresh();
              if (reason.message === "similar") conflict = duplicateIndex(app.rows).check(row,!!current.revision);
            } catch (refreshError) { error = refreshError; }
          }
        }).finally(() => {
          writing = null;
          info();
        });
      info();
      await writing;
      return !dirty;
    } catch (reason) {
      error = reason;
      info();
      return false;
    }
  }

  function changed(event) {
    const key = event?.target?.id;
    if (key === "screenshot") return;
    if (key === "source") {
      linkRevision++;
      const next = platformFor($("source").value.trim());
      if (!$("platform").value || $("platform").value === inferred) $("platform").value = next;
      inferred = next;
    }
    if (["source","english"].includes(key)) {
      conflict = null;
      $("keep").checked = false;
    }
    clearInvalid();
    dirty = true;
    error = null;
    clearTimeout(timer);
    info();
    if (!composing && !event?.isComposing && !reading) timer = setTimeout(persist,500);
  }

  function close() {
    clearTimeout(timer);
    session++;
    dialog.close();
    dirty = false;
    image = null;
    preview();
  }

  async function finish(action) {
    if (finishing || composing || reading) return;
    finishing = true;
    info();
    try {
      if (action === "close" && !dirty && !writing) { close(); return; }
      const ok = await persist();
      if (!ok) {
        if (action === "close" && confirm(say("Discard unsaved edits? Previously saved data will remain.","放弃未保存的修改？已保存的内容将保留。"))) close();
        else revealError();
        return;
      }
      if (action === "delete") {
        if (!await app.move(current,true)) return;
        close();
      } else {
        close();
        if (action === "export") app.export([current]);
        else if (action === "save") app.saved(current);
      }
    } catch (reason) {
      error = reason;
      revealError();
    } finally {
      finishing = false;
      if (dialog.open) info();
    }
  }

  // Safari date pickers and selects may only dispatch change on confirmation.
  const pickers = "select,input[type=date],input[type=checkbox]";
  dialog.addEventListener("input",event => { if (!event.target.matches(pickers)) changed(event); });
  dialog.addEventListener("change",event => { if (event.target.matches(pickers)) changed(event); });
  dialog.addEventListener("compositionstart",() => { composing = true; clearTimeout(timer); });
  dialog.addEventListener("compositionend",event => { composing = false; changed(event); });
  dialog.addEventListener("cancel",event => { event.preventDefault(); finish("close"); });
  document.addEventListener("visibilitychange",() => {
    if (document.hidden && dialog.open && dirty) persist();
  });
  window.addEventListener("pagehide",() => { if (dialog.open && dirty) persist(); });
  const paste = value => {
    $("source").value = pastedLink(value);
    changed({target:$("source")});
  };
  $("source").addEventListener("paste",event => {
    const value = event.clipboardData?.getData("text");
    if (value && /https:\/\//i.test(value)) { event.preventDefault(); paste(value); }
  });
  $("paste").onclick = async () => {
    const id = session, revision = ++linkRevision;
    try {
      const value = await navigator.clipboard.readText();
      if (!value.trim()) throw Error("paste");
      if (session === id && linkRevision === revision) paste(value);
    } catch {
      if (id !== session || linkRevision !== revision) return;
      $("source").focus();
      error = Error("paste");
      info();
    }
  };
  $("screenshot").onchange = async event => {
    const input = event.target, file = input.files[0];
    input.value = "";
    if (!file || reading) return;
    reading = true;
    clearTimeout(timer);
    info();
    try {
      image = await checkedImage(file);
      preview();
      reading = false;
      changed();
    } catch (reason) {
      reading = false;
      error = reason;
      info();
      revealError();
    }
  };
  $("remove-photo").onclick = () => {
    if (reading) return;
    image = null;
    preview();
    changed();
  };
  $("save").onclick = $("done").onclick = () => finish("save");
  $("leave").onclick = () => finish("close");
  $("delete").onclick = () => finish("delete");
  $("export-one").onclick = () => finish("export");
  return {open,translate};
}
