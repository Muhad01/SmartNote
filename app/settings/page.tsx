"use client";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ds";
import { PAGE_TYPES } from "@/components/dialogs";
import { setSettings, useSettings, type Settings } from "@/lib/settings";
import type { Detail, PageType } from "@/lib/db";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="ain-paper" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const s = useSettings();
  const [key, setKey] = useState("");
  const set = (p: Partial<Settings>) => setSettings(p);
  const masked = s.apiKey ? `${s.apiKey.slice(0, 3)}••••••••${s.apiKey.slice(-4)}` : "";
  return (
    <AppShell>
      <div className="page" style={{ maxWidth: 760, gap: 20 }}>
        <h1>Settings</h1>

        <Section title="AI / API">
          <form className="field" onSubmit={(e) => { e.preventDefault(); if (key.trim()) { set({ apiKey: key.trim() }); setKey(""); } }}>
            <span>Mistral API key {s.apiKey && <span className="muted">· saved: {masked}</span>}</span>
            <div className="btn-row" style={{ flexWrap: "nowrap" }}>
              <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={s.apiKey ? "Paste a new key to replace it" : "Paste your key"} style={{ flex: 1 }} aria-label="Mistral API key" />
              <Button variant="primary" type="submit">Save</Button>
              {s.apiKey && <Button onClick={() => set({ apiKey: "" })}>Remove</Button>}
            </div>
            <span className="hint">Kept only in this browser. It goes with each AI request to the Mistral API and is never stored on a server. Get one at console.mistral.ai.</span>
          </form>
          <label className="field">Model
            <select value={s.model} onChange={(e) => set({ model: e.target.value })}>
              <option value="mistral-large-latest">Mistral Large (best answers)</option>
              <option value="mistral-medium-latest">Mistral Medium</option>
              <option value="mistral-small-latest">Mistral Small (fast, cheap)</option>
              <option value="magistral-medium-latest">Magistral Medium (step-by-step reasoning)</option>
            </select>
          </label>
          <label className="field">Model for handwriting and photos
            <select value={s.visionModel} onChange={(e) => set({ visionModel: e.target.value })}>
              <option value="mistral-medium-latest">Mistral Medium</option>
              <option value="mistral-small-latest">Mistral Small</option>
              <option value="pixtral-large-latest">Pixtral Large</option>
            </select>
          </label>
        </Section>

        <Section title="Answers">
          <label className="field">Default detail level
            <select value={s.detail} onChange={(e) => set({ detail: e.target.value as Detail })}>
              <option value="short">Short — just the answer</option>
              <option value="full">Full — answer + explanation</option>
              <option value="hint">Hint only — a nudge, no answer</option>
            </select>
          </label>
          <label style={{ fontSize: 14 }}><input type="checkbox" checked={s.autoTrigger} onChange={(e) => set({ autoTrigger: e.target.checked })} /> Answer automatically when a line ends with ? or = (off: manual only, Ctrl+Enter or circle → Ask)</label>
        </Section>

        <Section title="Language">
          <label className="field">Answer language
            <select value={s.language} onChange={(e) => set({ language: e.target.value as "en" | "ur" })}><option value="en">English</option><option value="ur">Urdu</option></select>
          </label>
          <label className="field">Read-aloud voice language
            <select value={s.voiceLanguage} onChange={(e) => set({ voiceLanguage: e.target.value as "en" | "ur" })}><option value="en">English</option><option value="ur">Urdu</option></select>
            <span className="hint">Speech input understands English, Urdu and mixed Urdu-English. Hold the mic or press Alt+V.</span>
          </label>
        </Section>

        <Section title="Look">
          <label className="field">Your name (for the greeting)<input value={s.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="field">Theme
            <select value={s.theme} onChange={(e) => set({ theme: e.target.value as Settings["theme"] })}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select>
          </label>
          <label className="field">Tip bar
            <select value={s.tipBar} onChange={(e) => set({ tipBar: e.target.value as Settings["tipBar"] })}><option value="show">Show</option><option value="collapsed">Collapsed</option><option value="hidden">Hidden</option></select>
          </label>
          <label className="field">Default page type
            <select value={s.pageType} onChange={(e) => set({ pageType: e.target.value as PageType })}>{PAGE_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
        </Section>
      </div>
    </AppShell>
  );
}
