"use client";
import { useState } from "react";
import type { Block, Detail } from "@/lib/db";
import { openSource } from "@/lib/rag";
import { Markdown } from "./Markdown";
import { SourceChip, Thinking } from "./ds";

export type AnswerBlock = Extract<Block, { type: "answer" }>;

const KIND_LABEL: Record<AnswerBlock["kind"], string> = { ask: "", solve: "Solve", practice: "Practice", explain: "Explain", summary: "Summary" };

export function AnswerView({ b, actions, onAction, onDetail, onEdit, showQuestion }: {
  b: AnswerBlock;
  actions: string[];
  onAction: (a: string) => void;
  onDetail?: (d: Detail) => void;
  onEdit?: (content: string) => void;
  showQuestion?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(b.content);
  const label = "✦ AI" + (KIND_LABEL[b.kind] ? " · " + KIND_LABEL[b.kind] : "") + (b.method ? ` · ${b.method}` : "");
  const thinking = b.status === "thinking" && !b.content;

  return (
    <section className={`ain-answer${thinking ? " ain-answer-ghost" : ""}${b.collapsed ? " collapsed" : ""}`} aria-label="AI answer">
      <div className="answer-head">
        <div className="ain-answer-label">{label}{b.offSource && <span style={{ color: "var(--muted)", fontWeight: 500 }}> · Not from your lectures</span>}</div>
        {b.kind === "ask" && onDetail && b.status !== "thinking" && (
          <select className="detail-pick no-print" aria-label="Detail level" value={b.detail} onChange={(e) => onDetail(e.target.value as Detail)}>
            <option value="short">Short</option><option value="full">Full</option><option value="hint">Hint only</option>
          </select>
        )}
        <button className="ain-tip-toggle no-print" aria-expanded={!b.collapsed} aria-label={b.collapsed ? "Expand answer" : "Collapse answer"} onClick={() => onAction("Collapse")}>{b.collapsed ? "⌄" : "⌃"}</button>
      </div>
      {showQuestion && b.question && <div className="answer-q">{b.question}</div>}
      <div className="ain-answer-body">
        {thinking ? <Thinking /> : b.status === "error" ? <p className="error">{b.content}</p>
          : editing ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <textarea className="answer-edit" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Edit answer" />
              <div className="btn-row">
                <button className="ain-mini" onClick={() => { onEdit?.(draft); setEditing(false); }}>Save</button>
                <button className="ain-mini" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </div>
          ) : <Markdown text={b.content} />}
      </div>
      {b.verify === "failed" && <div className="ain-verify" role="note">Please double-check this answer</div>}
      {b.verify === "ok" && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>✓ Answer checked</div>}
      {b.sources.length > 0 && (
        <div className="ain-answer-sources">
          {b.sources.map((s, i) => <SourceChip key={i} onClick={() => openSource(s)}>{s.label}</SourceChip>)}
        </div>
      )}
      {b.status !== "thinking" && !editing && (
        <div className="ain-answer-actions no-print">
          {actions.map((a) => (
            <button key={a} type="button" className="ain-mini" onClick={() => {
              if (a === "Edit") { setDraft(b.content); setEditing(true); } else onAction(a);
            }}>{a}</button>
          ))}
        </div>
      )}
    </section>
  );
}
