"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createDoc, uid, type Block } from "@/lib/db";
import type { Msg } from "@/lib/ai";
import { detectTrigger } from "@/lib/answer";
import type { DocApi } from "@/lib/useDoc";
import { AnswerView, type AnswerBlock } from "./AnswerView";
import { renderPNG } from "./InkCanvas";
import { PromptDialog } from "./dialogs";
import { Icon } from "./icons";
import { Markdown } from "./Markdown";
import { SmartTipBar } from "./SmartTipBar";
import { VoiceButton } from "./Voice";

export const CHAT_ACTIONS = ["Explain", "Solve", "Save to notes", "Follow-up", "Regenerate", "Delete"];

export interface ChatHooks {
  answerActions?: (b: AnswerBlock) => string[];
  onAction?: (action: string, b: AnswerBlock) => boolean;
  composerExtra?: ReactNode;
  /** Show the push-to-talk mic in the composer. */
  voice?: boolean;
  suggestions?: [string, () => void][];
}

/** Chat view of a document: typed text = your messages, answer blocks = AI replies. */
export function ChatView({ api, hooks = {} }: { api: DocApi; hooks?: ChatHooks }) {
  const router = useRouter();
  const { doc, blocks, ask, run, update } = api;
  const [q, setQ] = useState("");
  const [followUp, setFollowUp] = useState<AnswerBlock | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const count = blocks.length;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [count]);
  if (!doc) return null;

  const history = (): Msg[] => {
    const out: Msg[] = [];
    for (const b of api.getBlocks().slice(-12)) {
      if (b.type === "text" && b.text.trim()) out.push({ role: "user", content: b.text });
      if (b.type === "answer" && b.status === "done") out.push({ role: "assistant", content: b.content });
    }
    return out;
  };

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const hist = history();
    const qb: Block = { id: uid(), type: "text", text: t };
    update((bs) => [...bs, qb]);
    const trig = detectTrigger(t);
    ask({ kind: trig?.kind === "solve" ? "solve" : "ask", question: trig?.question ?? t, afterId: qb.id, forBlock: qb.id, history: hist, detail: "full" });
    setQ("");
  };

  const action = async (b: AnswerBlock, a: string) => {
    if (hooks.onAction?.(a, b)) return;
    const afterId = b.id;
    const ctx: Msg[] = [{ role: "user", content: b.question }, { role: "assistant", content: b.content }];
    switch (a) {
      case "Explain": return ask({ kind: "explain", question: `Explain this in more depth, simply:\n${b.content}`, afterId, history: ctx });
      case "Solve": return ask({ kind: "solve", question: b.question, afterId });
      case "Follow-up": return setFollowUp(b);
      case "Regenerate": return run(b.id, { kind: b.kind, question: b.question, detail: b.detail, history: history() });
      case "Delete": return update((bs) => bs.filter((x) => x.id !== b.id));
      case "Collapse": return api.patchBlock(b.id, { collapsed: !b.collapsed }, true);
      case "Save to notes": {
        const qb: Block = { id: uid(), type: "text", text: b.question };
        const nd = await createDoc({
          title: b.question.slice(0, 60), subjectId: doc.subjectId, kind: "note", scope: doc.scope,
          blocks: [qb, { ...b, id: uid(), forBlock: qb.id }],
        });
        router.push(`/note?id=${nd.id}`);
      }
    }
  };

  return (
    <>
      <SmartTipBar ctx="chat" />
      <div className="chat-col" role="log" aria-live="polite">
        {blocks.length === 0 && <p className="muted" style={{ textAlign: "center", marginTop: 40 }}>{doc.subjectId ? "Ask anything about your lectures." : "Ask anything."}</p>}
        {blocks.map((b) => {
          if (b.type === "text") return b.text.trim() ? <div key={b.id} className="bubble">{b.text.includes("$") ? <Markdown text={b.text} /> : b.text}</div> : null;
          if (b.type === "ink" && b.strokes.length) {
            const png = renderPNG(b.strokes);
            return png ? <img key={b.id} src={png} alt={b.text ?? "Handwriting"} className="bubble" style={{ maxWidth: 360 }} /> : null;
          }
          if (b.type === "answer") {
            return <AnswerView key={b.id} b={b} actions={hooks.answerActions?.(b) ?? CHAT_ACTIONS} onAction={(a) => action(b, a)}
              onEdit={(content) => api.patchBlock(b.id, { content }, true)} showQuestion={!b.forBlock} />;
          }
          return null;
        })}
        <div ref={end} />
      </div>
      <div className="composer-wrap">
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(q); }}>
          <label>
            <Icon name="search" size={18} color="var(--muted)" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={doc.subjectId ? "Ask about your lectures…" : "Ask anything…"} aria-label="Message" />
            {hooks.composerExtra}
            {hooks.voice && <VoiceButton onText={send} shortcut />}
            <button type="submit" className="send-btn" aria-label="Send"><Icon name="send" /></button>
          </label>
          {hooks.suggestions && hooks.suggestions.length > 0 && (
            <div className="btn-row muted" style={{ fontSize: 13 }}>
              Suggestions:
              {hooks.suggestions.map(([l, fn]) => <button key={l} type="button" className="sugg" onClick={fn}>{l}</button>)}
            </div>
          )}
        </form>
      </div>
      {followUp && <PromptDialog title="Follow-up" label="Your follow-up question" ok="Ask" onClose={() => setFollowUp(null)}
        onSubmit={(t) => send(t)} />}
    </>
  );
}

