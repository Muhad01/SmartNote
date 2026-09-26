"use client";
import { useSyncExternalStore } from "react";
import type { Detail, PageType } from "./db";

export interface Settings {
  apiKey: string;
  model: string;
  visionModel: string;
  detail: Detail;
  autoTrigger: boolean;
  tipBar: "show" | "collapsed" | "hidden";
  theme: "light" | "dark" | "system";
  pageType: PageType;
  language: "en" | "ur";
  voiceLanguage: "en" | "ur";
  name: string;
  /** Device-only pen settings. */
  penOnly: boolean;
  palmRejection: boolean;
  penWidth: number;
  penColor: string;
}

/** Settings that stay on this device: never exported or moved. */
export const DEVICE_ONLY: (keyof Settings)[] = ["apiKey", "penOnly", "palmRejection", "penWidth", "penColor"];

export const DEFAULTS: Settings = {
  apiKey: "",
  model: "mistral-large-latest",
  visionModel: "mistral-medium-latest",
  detail: "full",
  autoTrigger: true,
  tipBar: "show",
  theme: "system",
  pageType: "blank",
  language: "en",
  voiceLanguage: "en",
  name: "",
  penOnly: false,
  palmRejection: true,
  penWidth: 2.5,
  penColor: "ink",
};

const KEY = "smartnote.settings";
const listeners = new Set<() => void>();
let cache: Settings | null = null;

export function getSettings(): Settings {
  if (typeof window === "undefined") return DEFAULTS;
  if (!cache) {
    try { cache = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
    catch { cache = { ...DEFAULTS }; }
  }
  return cache!;
}

export function setSettings(patch: Partial<Settings>) {
  cache = { ...getSettings(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; l(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings, () => DEFAULTS);
}
