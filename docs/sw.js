const scope = self.registration.scope;
const prefix = "trumpgpt:" + encodeURIComponent(scope) + ":";
const version = prefix + "v1.7-presidential-5";
const files = ["./", "./night.css", "./about.html", "./about.css", "./about.mjs", "./share.mjs", "./share.css", "./highlights.mjs", "./index.html", "./style.css",
  "./manager.html", "./collection.css", "./manager-collection.mjs", "./manager-clips.mjs", "./collection-data.mjs", "./assets/source-desk.svg", "./manager.css", "./manager.mjs", "./manager-db.mjs", "./manager-data.mjs", "./manager-files.mjs",
  "./manager-ui.mjs", "./manager-editor.mjs", "./manager-transfer.mjs", "./assets/card-file.svg",
  "./chat.css", "./app.js", "./chat-labels.mjs", "./chat-text.mjs", "./chat-view.mjs",
  "./chat-store.mjs", "./chat-history.mjs", "./dialogue.mjs", "./conversation.mjs", "./repertoire.mjs",
  "./archives.html", "./x-feed.html", "./archives.css", "./archives.mjs", "./archive-data.mjs", "./concepts.mjs", "./search.mjs", "./citation.mjs", "./assets/files.svg", "./data/quotes.json", "./comedy.mjs", "./locale.mjs", "./manifest.webmanifest", "./assets/press-mics.png", "./assets/icon-180.png", "./assets/icon-192.png", "./assets/icon-512.png"];
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    const requests = files.map(path => new Request(new URL(path, scope), {cache: "reload"}));
    await cache.addAll(requests);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const cached = await cache.match(request);
    if (cached) return cached;
    try { return await fetch(request); }
    catch (error) {
      if (request.mode === "navigate") {
        const page = new URL(request.url);
        page.search = "";
        return await cache.match(page.href) || await cache.match(new URL("./index.html",scope).href);
      }
      throw error;
    }
  })());
});
