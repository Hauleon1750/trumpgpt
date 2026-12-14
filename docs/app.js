import {copyText} from "./citation.mjs";
import {loadCollection} from "./archive-data.mjs";
import {modes} from "./comedy.mjs";
import {displayText,preferredLanguage} from "./locale.mjs";
import {respond,reference,reroll} from "./conversation.mjs";
import {active,beginRoom,chooseRoom,dropRoom,dropTurn,emptyBook,limitReason,limits} from "./chat-store.mjs";
import {historyController} from "./chat-history.mjs";
import {conversationText,questionText,quoteText} from "./chat-text.mjs";
import {$,node,view} from "./chat-view.mjs";

const preference="trumpgpt.displayLanguage";
const thread=$("thread"), field=$("question"), library=$("library");
const byId=new Map(), drafts=new WeakMap();
let language="both", book=emptyBook(), records=null;
try { language=preferredLanguage(localStorage.getItem(preference)); } catch {}
let ui=view(language,byId), composing=false, installPrompt, timer, ready=false;
const session=historyController(storageStatus);
const room=()=>active(book);
const turns=()=>room().turns;
const changed=()=>session.commit(book);

function notice(key) {
  clearTimeout(timer);
  const area=$("notice");
  area.textContent=key ? ui.label(key) : "";
  area.hidden=!key;
  if (key) timer=setTimeout(()=>{area.hidden=true;},3700);
}

const temporaryOnly=()=>["storage","conflict","unsupported"].includes(session.state.error);
function storageStatus() {
  const {busy,enabled,error}=session.state;
  $("history").dataset.state=error ? "error" : enabled ? "on" : "off";
  const toggle=$("save-local");
  toggle.disabled=busy || !!error && !(error==="failed" && enabled);
  toggle.setAttribute("aria-checked",String(enabled));
  ui.setLabel(toggle,busy ? "saving" : error ? "paused" : enabled ? "on" : "off");
  ui.setLabel($("storage-info"),enabled ? "device" : "memory");
  $("storage-error").hidden=!error;
  $("storage-error").textContent=error ? ui.label(error) : "";
  $("clear").disabled=busy;
  ui.setLabel($("clear"),temporaryOnly() ? "clearPage" : "clear");
  if (error && !library.open) notice(error);
}
function renderLibrary() {
  storageStatus();
  $("history-mode").textContent=displayText(modes[book.scene].name,language);
  const list=$("rooms");
  list.replaceChildren();
  for (const item of book.rooms[book.scene]) {
    const line=node("div","room");
    const open=node("button","open-room");
    if (item===room()) open.setAttribute("aria-current","true");
    const title=item.turns.length ? questionText(book.scene,item.turns[0],language) : ui.label("untitled");
    open.append(node("span","",title),node("small","",String(item.turns.length)));
    open.onclick=()=>{
      if (item!==room()) switchRoom(()=>chooseRoom(book,item.id));
      library.close();
    };
    line.append(open,ui.action("deleteChat","bin","delete-chat",()=>{
      if (!confirm(ui.label("deleteCheck"))) return;
      const current=item===room();
      drafts.delete(item);
      dropRoom(book,item.id);
      if (current) { field.value=drafts.get(room()) || ""; render(); }
      renderLibrary();
      changed();
    }));
    list.append(line);
  }
}
$("history").onclick=()=>{
  if (!ready) return;
  renderLibrary();
  library.showModal();
};
// The room list contains user text and handlers for the previous book. It is
// rebuilt on every open, so don't keep a hidden copy after a delete or clear.
library.onclose=()=>{ if (!library.open) $("rooms").replaceChildren(); };
// A consent or clear transaction must finish before the user can close the
// dialog and start typing into a conversation which is about to be replaced.
async function changeStorage(next,operation) {
  library.inert=true;
  library.oncancel=event=>event.preventDefault();
  try { return await session.commit(next,operation); }
  finally { library.inert=false;library.oncancel=null; }
}
$("save-local").onclick=async()=>{
  const enabled=session.state.enabled;
  if (!confirm(ui.label(enabled ? "stop" : "start"))) return;
  if (await changeStorage(book,enabled ? "off" : "on")) {
    library.close();
    notice(enabled ? "stopped" : "enabled");
  }
};
$("clear").onclick=async()=>{
  const temporary=temporaryOnly();
  if (!confirm(ui.label(temporary ? "clearPageCheck" : "clearCheck"))) return;
  const fresh=emptyBook();
  fresh.scene=book.scene;
  fresh.strategy=book.strategy;
  if (!temporary && (session.state.enabled || session.state.error)) {
    if (!await changeStorage(fresh,"clear")) return;
  }
  book=fresh;
  field.value="";
  library.close();
  render();
  notice(temporary ? "pageReset" : "reset");
};
for (const close of document.querySelectorAll(".close")) close.onclick=()=>close.closest("dialog").close();

function switchRoom(select) {
  drafts.set(room(),field.value);
  select();
  field.value=drafts.get(room()) || "";
  render();
  changed();
}
function newChat() {
  if (!ready) return;
  if (!turns().length && !field.value) {library.close();field.focus();return;}
  if (book.rooms[book.scene].length>=limits.rooms) {
    if (library.open) {
      $("storage-error").textContent=ui.label("tooMany");
      $("storage-error").hidden=false;
    } else notice("tooMany");
    return;
  }
  library.close();
  switchRoom(()=>beginRoom(book));
}
$("new-chat").onclick=$("new-room").onclick=newChat;

const atEnd=()=>thread.scrollHeight-thread.scrollTop-thread.clientHeight<5;
function position() {
  const top=thread.getBoundingClientRect().top;
  const row=Array.from(thread.children).find(el=>el.getBoundingClientRect().bottom>top);
  return {end:atEnd(),id:row?.dataset.turn,offset:row ? row.getBoundingClientRect().top-top : 0};
}
const elementFor=id=>thread.querySelector('[data-turn="'+id+'"]');
function scrollState() {
  $("latest").hidden=!turns().length || thread.scrollHeight-thread.scrollTop-thread.clientHeight<thread.clientHeight*.75;
}
function restoreScroll(pos) {
  const anchor=pos?.id ? elementFor(pos.id) : thread.firstElementChild;
  if (!pos) thread.scrollTop=turns().length ? thread.scrollHeight : 0;
  else if (pos.end) thread.scrollTop=thread.scrollHeight;
  else if (anchor) thread.scrollTop+=anchor.getBoundingClientRect().top-thread.getBoundingClientRect().top-pos.offset;
  scrollState();
}
thread.onscroll=scrollState;
$("latest").onclick=()=>restoreScroll();
function follow(row) {
  // A tall bilingual answer opens at the start instead of skipping straight to the source.
  const box=thread.getBoundingClientRect();
  const focus=row.querySelector(".user")?.offsetHeight>box.height/2 ? row.querySelector(".response") : row;
  const rect=focus.getBoundingClientRect();
  if (rect.height>box.height-12 || rect.top<box.top) thread.scrollTop+=rect.top-box.top;
  else if (rect.bottom>box.bottom) thread.scrollTop+=rect.bottom-box.bottom+5;
  scrollState();
}
function resizeField() {
  field.style.height="auto";
  field.style.height=Math.min(field.scrollHeight,Math.max(44,Math.min(108,innerHeight/6)))+"px";
}
function render(pos) {
  notice("");
  ui=view(language,byId);
  ui.chrome(book);
  storageStatus();
  document.body.classList.toggle("started",!!turns().length);
  thread.replaceChildren(ui.opening(book.scene,book.strategy,turns(),send),
    ...turns().map(t=>ui.turn(book.scene,t,events)));
  resizeField();
  restoreScroll(pos);
}

async function copy(text) {
  if (await copyText(text,ui.label("manual"))) notice("copied");
}
function transcript(single) {
  return conversationText({scene:book.scene,strategy:book.strategy,turns:single ? [single] : turns(),language,byId,single:!!single});
}
$("copyBtn").onclick=()=>copy(transcript());

function replace(turn,next,focus) {
  const index=turns().indexOf(turn);
  if (index<0) return;
  turns()[index]=next;
  const block=ui.turn(book.scene,next,events);
  elementFor(turn.id).replaceWith(block);
  const btn=block.querySelector(focus);
  if (btn) btn.focus({preventScroll:true});
  follow(block.querySelector(".related-quote") && focus===".related-toggle" ? block.querySelector(".related-quote") : block);
  changed();
}

const events={
  copy:t=>copy(transcript(t)),
  copyQuote:doc=>copy(quoteText(doc,language)),
  remove:t=>{
    if (!confirm(ui.label("removeCheck"))) return;
    const pos=position();
    dropTurn(book,t.id);
    render(turns().length ? pos : null);
    changed();
  },
  reroll:t=>replace(t,reroll(t,turns()),".reroll"),
  async toggle(t) {
    if (t.view==="shown" && byId.has(t.quote)) return replace(t,{...t,view:"hidden"},".related-toggle");
    if (t.view==="hidden" && byId.has(t.quote)) return replace(t,{...t,view:"shown"},".related-toggle");
    if (!records) {
      const saved=!!t.quote;
      await loadArchive();
      // All restored cards share the same catalogue. Refresh them together so
      // the visible transcript and the clipboard agree, even after a room switch.
      if (records) render(position());
      if (!turns().includes(t)) return;
      if (saved) {
        // Failed retries must not clear an ID, successful ones must not re-rank it.
        if (!records) return notice("archiveError");
        if (t.view==="hidden") return replace(t,{...t,view:"shown"},".related-toggle");
        const card=elementFor(t.id).querySelector(".related-quote");
        if (card) follow(card);
        return;
      }
    }
    if (turns().includes(t)) replace(t,reference(t,turns(),records),".related-toggle");
  }
};

function send(input,preset=false) {
  if (!ready || composing) return;
  const text=input.trim();
  if (!text) {notice("empty");field.focus();return;}
  if (text.length>limits.question) {notice("tooLong");return;}
  const full=limitReason(book);
  if (full) return notice(full);
  notice("");
  const t=respond(book.scene,book.strategy,text,turns(),records,{preset});
  turns().push(t);
  if (!preset) {field.value="";drafts.delete(room());resizeField();}
  document.body.classList.add("started");
  if (turns().length===1) thread.firstElementChild.replaceWith(ui.opening(book.scene,book.strategy,turns(),send));
  const row=ui.turn(book.scene,t,events);
  thread.append(row);
  thread.scrollTop=thread.scrollHeight;
  follow(row);
  changed();
}

$("composer").onsubmit=event=>{ event.preventDefault();send(field.value); };
field.oncompositionstart=()=>{composing=true;};
field.oncompositionend=()=>{composing=false;};
field.oninput=resizeField;
field.onkeydown=event=>{
  if (event.key==="Enter" && !event.shiftKey && !event.isComposing && !composing && event.keyCode!==229) {
    event.preventDefault();
    if (!event.repeat) send(field.value);
  }
};
$("modes").onclick=event=>{
  const scene=event.target.closest("[data-mode]")?.dataset.mode;
  if (ready && scene && scene!==book.scene) switchRoom(()=>{book.scene=scene;});
};
$("strategies").onclick=event=>{
  const strategy=event.target.closest("[data-strategy]")?.dataset.strategy;
  if (!ready || !strategy || strategy===book.strategy) return;
  const pos=position();
  book.strategy=strategy;
  render(turns().length ? pos : null);
  changed();
};
$("languages").onclick=event=>{
  const lang=event.target.closest("[data-lang]")?.dataset.lang;
  if (!ready || !lang || language===lang) return;
  const pos=position();
  language=lang;
  try { localStorage.setItem(preference,language); } catch {}
  render(turns().length ? pos : null);
};
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;});
$("install").onclick=async()=>{
  if (!installPrompt) return $("help").showModal();
  await installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt=null;
};

let loading;
function loadArchive() {
  if (loading) return loading;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),ready ? 8000 : 2500);
  loading=loadCollection(controller.signal).then(rows=>{
    if (ready) session.verify(book,rows);
    records=rows;
    for (const r of rows) byId.set(r.id,r);
  }).catch(()=>{records=null;}).finally(()=>{clearTimeout(timeout);loading=null;});
  return loading;
}

// Follow the visible viewport when iOS raises the software keyboard.
const viewport=window.visualViewport;
function fit() {
  if (viewport && viewport.scale!==1) return;
  const end=ready && atEnd();
  document.documentElement.style.setProperty("--height",(viewport?.height || innerHeight)+"px");
  document.documentElement.style.setProperty("--top",(viewport?.offsetTop || 0)+"px");
  document.body.classList.toggle("short",(viewport?.height || innerHeight)<490);
  if (ready) {
    resizeField();
    if (end) restoreScroll();
    else scrollState();
  }
}
window.addEventListener("resize",fit);
viewport?.addEventListener("resize",fit);
viewport?.addEventListener("scroll",fit);
fit();

async function start() {
  field.disabled=true;
  const [saved]=await Promise.all([session.restore(),loadArchive()]);
  book=saved || emptyBook();
  if (records && saved) session.verify(book,records);
  field.disabled=false;
  ready=true;
  render();
  if (!records && !session.state.error) notice("archiveError");
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(()=>notice("setup"));
}
start();
