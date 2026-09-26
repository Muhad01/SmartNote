"use client";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ds";
import { PAGE_TYPES } from "@/components/dialogs";
import { setSettings, useSettings, type Settings } from "@/lib/settings";
import { getUsage } from "@/lib/ai";
import { deleteAllData, exportAll, importAll } from "@/lib/backup";
import { download } from "@/lib/export";
import { useEffect, useRef } from "react";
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
  const [usage, setUsage] = useState<ReturnType<typeof getUsage> | null>(null);
  useEffect(() => setUsage(getUsage()), []);
  const backup = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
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
          {usage && <div className="field">
            <span>Usage this month</span>
            <span className="muted">{usage.requests} AI requests{usage.tokens ? ` · ${usage.tokens.toLocaleString()} tokens` : ""} — see exact costs at console.mistral.ai</span>
          </div>}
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
        <Section title="Pen">
          <label style={{ fontSize: 14 }}><input type="checkbox" checked={s.penOnly} onChange={(e) => set({ penOnly: e.target.checked })} /> Pen-only mode: only a stylus writes, fingers scroll</label>
          <label style={{ fontSize: 14 }}><input type="checkbox" checked={s.palmRejection} onChange={(e) => set({ palmRejection: e.target.checked })} /> Palm rejection: ignore touches while you use a pen</label>
          <label className="field">Default thickness
            <input type="range" min={1} max={8} step={0.5} value={s.penWidth} onChange={(e) => set({ penWidth: Number(e.target.value) })} />
          </label>
          <label className="field">Default colour
            <select value={s.penColor} onChange={(e) => set({ penColor: e.target.value })}>
              <option value="ink">Ink (follows theme)</option><option value="#2563eb">Blue</option><option value="#e5484d">Red</option><option value="#0f9d76">Green</option><option value="#b45309">Brown</option>
            </select>
          </label>
          <span className="hint" style={{ fontSize: 12, color: "var(--muted)" }}>Pen settings stay on this device.</span>
        </Section>

        <Section title="Sync & privacy">
          <p style={{ margin: 0, fontSize: 14 }}>Your notes, subjects and uploads are stored only on this device, in this browser. Nothing is kept on a server. AI requests send the text or image being asked about to Mistral.</p>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>To move to another device, export all data here and import the file there. Notes changed on both devices keep the newer copy. Settings move too, except your API key and pen settings.</p>
          <div className="btn-row">
            <Button variant="primary" onClick={async () => { setMsg("Exporting…"); download(`smartnote-${new Date().toISOString().slice(0, 10)}.json`, await exportAll()); setMsg(""); }}>Export all data</Button>
            <Button onClick={() => backup.current?.click()}>Import data</Button>
            <input ref={backup} type="file" accept="application/json,.json" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try { const r = await importAll(f); setMsg(`Imported. ${r.docs} notes added or updated.`); } catch (err) { setMsg((err as Error).message); }
            }} />
            <Button onClick={async () => {
              if (!confirm("Delete ALL notes, subjects, uploads and settings on this device? This cannot be undone. Export first if you want a copy.")) return;
              await deleteAllData();
              location.href = "/";
            }}>Delete all data</Button>
          </div>
          {msg && <p role="status" style={{ margin: 0, fontSize: 14 }}>{msg}</p>}
        </Section>
      </div>
    </AppShell>
  );
}
