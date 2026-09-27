"use client";
import { useEffect } from "react";

/** Registers the service worker (production only) so saved notes open offline and the app can be installed. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/** An image shared to the installed app from another app (Android share menu). */
export function takeSharedFile(): Promise<File | null> {
  return new Promise((ok) => {
    const req = indexedDB.open("smartnote-share", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onerror = () => ok(null);
    req.onsuccess = () => {
      const tx = req.result.transaction("files", "readwrite");
      const store = tx.objectStore("files");
      const get = store.get("latest");
      get.onsuccess = () => { store.delete("latest"); ok(get.result ?? null); };
      get.onerror = () => ok(null);
    };
  });
}
