import {citationParts,copyText} from "./citation.mjs";
import {loadCollection,search} from "./archive-data.mjs";
import {modes, createResponder, transcript} from "./comedy.mjs";
import {variants, displayText, preferredLanguage} from "./locale.mjs";

const $ = id => document.getElementById(id);
const answer = createResponder();
const histories = Object.fromEntries(Object.entries(modes).map(([key, mode]) => [key, [{user:false, text:mode.greeting}]]));
const drafts = {};
const preferenceKey = "trumpgpt.displayLanguage";
let language = "both";
try { language = preferredLanguage(localStorage.getItem(preferenceKey)); } catch {}
let current = "qa";
let statusText = "";
let installPrompt;
const labels = Array.from(document.querySelectorAll("[data-i18n]"), node => [node, node.textContent]);

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "#" + name);
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  return svg;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderText(node, text, authored = true) {
  const parts = variants(text, language, authored).map(({lang, text}) => {
    const part = element("span", "variant", text);
    part.lang = lang;
    return part;
  });
  node.replaceChildren(...parts);
}

function setStatus(text) {
  statusText = text;
  renderText($("notice"), text);
}

// Opt in per fictional turn. Keep each result separate and tied to the original question.
let catalogue;
function relatedPanel(message) {
  const panel = element("aside","related-panel");
  const button = element("button","related-toggle");
  button.type = "button";
  function refresh() {
    const row = message.related;
    panel.replaceChildren(button);
    button.setAttribute("aria-expanded",String(!!row));
    renderText(button,row ? "Hide real quote" : "Find a related quote");
    if (!row) {
      if (message.reason) {
        const hint = element("p","related-hint");
        hint.setAttribute("role","status");
        renderText(hint,message.reason);
        panel.append(hint);
      }
      return;
    }
    const note = element("section","related-quote");
    const parts = citationParts(row,language);
    const source = element("a","",parts.source + " ↗");
    source.href = row.source;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    note.append(element("strong","",parts.heading),element("blockquote","",parts.excerpt),
      element("strong","",parts.byline),element("p","",parts.context),source);
    panel.append(note);
  }
  button.onclick = async () => {
    if (message.related) {
      delete message.related;
      refresh();
      return;
    }
    button.disabled = true;
    try {
      catalogue ??= loadCollection();
      const [row] = search(await catalogue,message.question);
      if (row) {
        message.related = row;
        delete message.reason;
      } else message.reason = "No verified match in the archive.";
    } catch {
      catalogue = null;
      message.reason = "Archive unavailable.";
    } finally {
      button.disabled = false;
    }
    if (panel.isConnected) {
      refresh();
      panel.scrollIntoView({block:"nearest"});
    } else renderThread();
  };
  refresh();
  return panel;
}

function showMessage(message) {
  const {user, text, preset} = message;
  const row = element("div", user ? "msg user" : "msg");
  const avatar = element("span", "avatar");
  avatar.setAttribute("aria-hidden", "true");
  avatar.append(user ? (language === "zh" ? "问" : "Q") : icon("mic"));
  const content = element("div", "content");
  const who = element("span", "who", "TRUMPGPT");
  if (user) renderText(who, "YOU");
  const body = element("p", "answer");
  renderText(body, text, !user || preset === true);
  content.append(who, body);
  if (message.question) content.append(relatedPanel(message));
  row.append(avatar, content);
  $("thread").append(row);
}

function renderThread() {
  $("thread").replaceChildren();
  histories[current].forEach(showMessage);
}

function renderPrompts() {
  $("prompts").replaceChildren();
  for (const prompt of modes[current].prompts) {
    const button = element("button", "");
    renderText(button, prompt);
    button.onclick = () => submit(prompt, true);
    $("prompts").append(button);
  }
}

function selectMode(key) {
  drafts[current] = $("question").value;
  current = key;
  $("question").value = drafts[key] || "";
  for (const button of $("modes").querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.mode === key));
  renderPrompts();
  renderThread();
  $("thread").scrollTop = $("thread").scrollHeight;
  setStatus("");
}

function submit(question, preset = false) {
  const text = question.trim();
  if (!text) {
    setStatus("Enter a question first.");
    $("question").focus();
    return;
  }
  setStatus("");
  for (const message of [{user:true, text, preset}, {user:false, text:answer(current, text), question:text}]) {
    histories[current].push(message);
    showMessage(message);
  }
  $("thread").scrollTop = $("thread").scrollHeight;
}

for (const [key, mode] of Object.entries(modes)) {
  const button = element("button", "mode");
  button.dataset.mode = key;
  button.setAttribute("aria-pressed", String(key === current));
  const badge = element("span", "mode-icon");
  badge.append(icon(mode.icon));
  const names = element("span", "mode-text");
  for (const [style, text] of [["name", mode.name], ["desc", mode.description]]) {
    const label = element("span", style);
    labels.push([label, text]);
    names.append(label);
  }
  button.append(badge, names);
  button.onclick = () => selectMode(key);
  $("modes").append(button);
}

const archiveMode = element("a", "mode archive-mode");
archiveMode.href = "./archives.html#ask";
const archiveBadge = element("span", "mode-icon", "¶");
archiveBadge.setAttribute("aria-hidden", "true");
const archiveName = element("span", "name");
labels.push([archiveName, "Verified quotations"]);
archiveMode.append(archiveBadge, archiveName);
$("modes").append(archiveMode);

function renderLanguage() {
  const thread = $("thread");
  const atEnd = thread.scrollHeight - thread.scrollTop - thread.clientHeight <= 2;
  // Keep the same turn in view when the translated paragraphs change height.
  const anchor = Array.from(thread.children).findIndex(row =>
    row.getBoundingClientRect().bottom > thread.getBoundingClientRect().top);
  document.documentElement.lang = language === "zh" ? "zh-Hans" : "en";
  document.documentElement.dataset.language = language;
  for (const button of $("languages").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === language));
  }
  for (const [node, text] of labels) renderText(node, text);
  $("question").placeholder = displayText("Ask the fictional president…", language, "\n");
  $("question").rows = language === "both" ? 2 : 1;
  thread.setAttribute("aria-label", displayText("Fictional conversation", language));
  renderPrompts();
  renderThread();
  if (atEnd) thread.scrollTop = thread.scrollHeight;
  else if (anchor >= 0) thread.scrollTop += thread.children[anchor].getBoundingClientRect().top - thread.getBoundingClientRect().top;
  setStatus(statusText);
}
for (const button of $("languages").querySelectorAll("button")) {
  button.onclick = () => {
    if (language === button.dataset.lang) return;
    language = button.dataset.lang;
    try { localStorage.setItem(preferenceKey, language); } catch {}
    renderLanguage();
  };
}
renderLanguage();

$("composer").onsubmit = event => {
  event.preventDefault();
  submit($("question").value);
  $("question").value = "";
};
$("question").onkeydown = event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    $("composer").requestSubmit();
  }
};

$("copyBtn").onclick = async () => {
  const text = transcript(current, histories[current], language);
  if (!await copyText(text,displayText("Copy this conversation.",language))) return;
  $("copyBtn").focus();
  setStatus("Conversation copied. Ready to paste into X.");
};

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
});
$("install").onclick = async () => {
  if (!installPrompt) return $("help").showModal();
  await installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
};
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    setStatus("Offline setup unavailable. You can still chat here.");
  });
}
