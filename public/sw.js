// SmartNote service worker: open saved notes offline, and receive images shared from other apps (Android).
const CACHE = "smartnote-v1";
const PAGES = ["/note", "/chat", "/practice", "/quiz", "/flashcards", "/subject", "/search"];
const SHELL = ["/", "/settings", "/progress", "/library/loose", ...PAGES, "/manifest.webmanifest", "/icon.svg", "/pdf.worker.min.mjs"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Shared files are kept in IndexedDB until the app picks them up.
function saveShared(file) {
  return new Promise((ok, fail) => {
    const req = indexedDB.open("smartnote-share", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction("files", "readwrite");
      tx.objectStore("files").put(file, "latest");
      tx.oncomplete = () => ok();
      tx.onerror = () => fail(tx.error);
    };
  });
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  if (e.request.method === "POST" && url.pathname === "/share-target") {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const file = form.getAll("files").find((f) => f instanceof File);
      if (file) await saveShared(file);
      return Response.redirect("/?shared=1", 303);
    })());
    return;
  }
  if (e.request.method !== "GET" || url.pathname.startsWith("/api/")) return;

  // Pages: network first, the saved copy when offline. Notes themselves live in IndexedDB.
  // Note, chat, practice... pages are the same page for every id (?id=), so any saved copy works.
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || caches.match("/")));
    return;
  }
  // Scripts, styles, fonts, images: cache first.
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  })));
});
