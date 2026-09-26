"use client";
import { useEffect } from "react";
import { useSettings } from "@/lib/settings";

/** Puts data-theme on <html> from Settings → Theme (light / dark / system). */
export function ThemeSync() {
  const { theme, penOnly, palmRejection } = useSettings();
  useEffect(() => {
    document.body.dataset.penOnly = penOnly ? "1" : "0";
    document.body.dataset.palm = palmRejection ? "1" : "0";
  }, [penOnly, palmRejection]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme = theme === "system" ? (mq.matches ? "dark" : "light") : theme;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  return null;
}
