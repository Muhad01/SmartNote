"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { TopBar } from "@/components/AppShell";
import { PracticePanel } from "@/components/PracticePanel";
import { SmartTipBar } from "@/components/SmartTipBar";
import { db } from "@/lib/db";

/** A practice session on its own screen (phones, and when opened from My Notes & Results). */
export default function PracticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const doc = useLiveQuery(() => db.docs.get(id).then((d) => d ?? null), [id]);
  if (doc === undefined) return null;
  if (!doc?.practice) return <div className="page"><h1>Practice not found</h1><Link href="/">Go home</Link></div>;
  return (
    <div className="shell">
      <TopBar />
      <SmartTipBar ctx="practice" />
      <div className="body-row" style={{ justifyContent: "center" }}>
        <div style={{ width: "100%", maxWidth: 760, display: "flex" }}>
          <PracticePanel id={id} full onOpen={(nid) => router.push(`/practice/${nid}`)} />
        </div>
      </div>
    </div>
  );
}
