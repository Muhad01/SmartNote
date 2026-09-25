"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { createDoc, db, uid } from "@/lib/db";
import { useSettings } from "@/lib/settings";
import { Icon } from "./icons";
import { NewSubjectDialog } from "./dialogs";
import { VoiceButton } from "./Voice";

export function useSubjects() {
  return useLiveQuery(() => db.subjects.orderBy("createdAt").toArray(), []) ?? [];
}

function SideNav({ open, activeSubject }: { open: boolean; activeSubject?: string | null }) {
  const path = usePathname();
  const subjects = useSubjects();
  const [creating, setCreating] = useState(false);
  const is = (p: string) => (path === p ? "active" : undefined);
  return (
    <nav className={`sidenav${open ? " open" : ""}`} aria-label="Library">
      <Link href="/" className={is("/")}><Icon name="home" />Home</Link>
      <Link href="/library/starred" className={is("/library/starred")}><Icon name="star" />Starred</Link>
      <Link href="/progress" className={is("/progress")}><Icon name="chart" />Progress</Link>
      <div className="section-label">Subjects</div>
      {subjects.map((s) => {
        const on = activeSubject === s.id || path.startsWith(`/subject/${s.id}`);
        return (
          <div key={s.id} style={{ display: "contents" }}>
            <Link href={`/subject/${s.id}`} className={on ? "active" : undefined}><Icon name="folder" />{s.name}</Link>
            {on && <>
              <Link href={`/subject/${s.id}#materials`} className="sub">Lectures</Link>
              <Link href={`/subject/${s.id}#results`} className="sub">My Notes</Link>
            </>}
          </div>
        );
      })}
      <button className="navlink muted" onClick={() => setCreating(true)}><Icon name="plus" />New subject</button>
      <div style={{ flex: 1, minHeight: 16 }} />
      <Link href="/library/loose" className={is("/library/loose")}><Icon name="file" />Loose notes</Link>
      <Link href="/library/trash" className={is("/library/trash")}><Icon name="trash" />Trash</Link>
      {creating && <NewSubjectDialog onClose={() => setCreating(false)} />}
    </nav>
  );
}

export function TopBar({ children, onMenu }: { children?: ReactNode; onMenu?: () => void }) {
  const router = useRouter();
  const { name } = useSettings();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className="topbar">
      {onMenu && <button className="icon-btn" aria-label="Menu" onClick={onMenu}><Icon name="menu" size={20} /></button>}
      <Link href="/" className="brand">SmartNote</Link>
      {children ?? (
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`); }}>
          <Icon name="search" size={16} />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes, lectures…" aria-label="Search notes and lectures" />
          <span className="kbd">Ctrl K</span>
        </form>
      )}
      {!children && <VoiceButton shortcut onText={async (text) => {
        // Voice to note: the spoken question is saved as text, and the answer appears under it.
        const d = await createDoc({ title: text.slice(0, 60), blocks: [{ id: uid(), type: "text", text }] });
        router.push(`/note/${d.id}?ask=1`);
      }} />}
      <Link href="/settings" className="icon-btn" aria-label="Settings"><Icon name="settings" size={20} /></Link>
      <span className="avatar" aria-label="Account">{(name || "Me").slice(0, 2).toUpperCase()}</span>
    </header>
  );
}

/** Header + library sidebar, as on the Home screen. */
export function AppShell({ children, activeSubject, top }: { children: ReactNode; activeSubject?: string | null; top?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <div className="shell">
      <TopBar onMenu={() => setOpen((o) => !o)}>{top}</TopBar>
      <div className="body-row">
        <SideNav open={open} activeSubject={activeSubject} />
        <main className="main">{children}</main>
      </div>
    </div>
  );
}

/** Narrow icon rail used beside the note editor. */
export function Rail({ activeSubject }: { activeSubject?: string | null }) {
  const subjects = useSubjects();
  return (
    <nav className="rail" aria-label="Library">
      <Link href="/" aria-label="Home"><Icon name="home" /></Link>
      {subjects.map((s) => (
        <Link key={s.id} href={`/subject/${s.id}`} aria-label={s.name} title={s.name} className={s.id === activeSubject ? "active" : undefined}><Icon name="folder" /></Link>
      ))}
    </nav>
  );
}
