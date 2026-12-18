import {preferredLanguage} from "./locale.mjs";

const key="trumpgpt.displayLanguage";
const buttons=document.querySelectorAll("button[data-lang]");
function show(value) {
  const lang=preferredLanguage(value);
  document.documentElement.dataset.language=lang;
  document.documentElement.lang=lang==="zh" ? "zh-Hans" : "en";
  for (const button of buttons) button.setAttribute("aria-pressed",String(lang===button.dataset.lang));
}
let language;
try { language=localStorage.getItem(key); } catch {}
show(language);
for(const button of buttons) button.onclick=()=>{
  show(button.dataset.lang);
  try { localStorage.setItem(key,button.dataset.lang); } catch {}
};
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(()=>{});
