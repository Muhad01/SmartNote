"use client";
import { chat, chatJSON, type Msg, type Part } from "./ai";
import { retrieve, sourceOf } from "./rag";
import { getSettings } from "./settings";
import type { AnswerKind, Detail, ID, Source } from "./db";

export interface AnswerResult { content: string; sources: Source[]; offSource: boolean; verify?: "ok" | "failed" }

export interface AnswerInput {
  kind: AnswerKind;
  question: string;
  detail?: Detail;
  pageContext?: string;
  subjectId?: ID | null;
  scope?: ID[] | null;
  method?: string;
  image?: string;
  history?: Msg[];
  extra?: string;
  onToken?: (text: string) => void;
  signal?: AbortSignal;
}

const OFF = "NOT_FROM_LECTURES";

function base() {
  const lang = getSettings().language === "ur" ? "Urdu (Roman Urdu is fine if the student writes that way)" : "English";
  return `You are SmartNote, a patient study assistant inside a student's notes app. Answer in ${lang}. Use Markdown. Write all math in LaTeX: $...$ inline, $$...$$ for display. Keep answers clear and focused.`;
}

const DETAIL: Record<Detail, string> = {
  short: "Give just the answer in 1-2 lines. No explanation.",
  full: "Give the answer first, then a clear explanation.",
  hint: "Do NOT give the answer. Give one short nudge or guiding question that helps the student find it.",
};

const SOLVE = `Solve the problem step by step like a teacher. Use exactly these sections, as Markdown headings:
### Method
Which method you use and why it fits. If the student named a method, use it. If not, pick one and say which.
### General form
The general form of this kind of problem (e.g. augmented matrix [A | b]).
### Formula / rule
The formula or rule used at each stage (e.g. $R_2 \\to R_2 - R_1$).
### Steps
A numbered list. Each step shows the work, then one line saying why.
### Final answer
The final answer only, written as: **Answer:** ...
### Verification
Plug the answer back into the original problem and show it holds.

If the question is not math (a theory question), use these headings instead: ### Concept, ### Explanation, ### Example, ### Summary.`;

const KIND: Record<AnswerKind, string> = {
  ask: "",
  solve: SOLVE,
  practice: "",
  explain: "Explain the selected text in simple words, with a short example.",
  summary: "Write a short, well-organized summary with the key points as a bulleted list.",
};

function sourcesPrompt(ctx: string) {
  return `Use the student's lecture materials below. Follow the instructor's terms, examples and notation. Cite every fact you take from them with its tag, like [S1] or [S2][S3].
If the answer is NOT in the materials, start your reply with the exact line ${OFF} and then give a general answer.

Materials:
${ctx}`;
}

export async function answer(input: AnswerInput): Promise<AnswerResult> {
  const { kind, question } = input;
  const sys: string[] = [base()];
  if (KIND[kind]) sys.push(KIND[kind]);
  if (kind === "ask") sys.push(DETAIL[input.detail ?? getSettings().detail]);
  if (input.method) sys.push(`Use this method: ${input.method}. Do not use the method used before.`);
  if (input.extra) sys.push(input.extra);

  let sources: Source[] = [];
  let tags: Source[] = [];
  if (input.subjectId) {
    const hits = await retrieve(input.subjectId, question, input.scope ?? null);
    if (hits.length) {
      tags = hits.map(sourceOf);
      sys.push(sourcesPrompt(hits.map((h, i) => `[S${i + 1}] (${tags[i].label})\n${h.chunk.text}`).join("\n\n---\n\n")));
    } else {
      sys.push(`This subject has no readable lecture materials yet. Start your reply with the exact line ${OFF} and give a general answer.`);
    }
  }
  if (input.pageContext?.trim()) sys.push(`The student's current note page, for context ("above", "this paragraph"):\n"""\n${input.pageContext.slice(-6000)}\n"""`);

  const userContent: string | Part[] = input.image
    ? [{ type: "text", text: question || "Answer the question in the image." }, { type: "image_url", image_url: input.image }]
    : question;
  const messages: Msg[] = [{ role: "system", content: sys.join("\n\n") }, ...(input.history ?? []), { role: "user", content: userContent }];

  const clean = (t: string) => t.replace(new RegExp(`^\\s*${OFF}\\s*`), "");
  let text = await chat(messages, { onToken: input.onToken && ((t) => input.onToken!(clean(t))), signal: input.signal });
  const offSource = !!input.subjectId && text.trimStart().startsWith(OFF);
  text = clean(text);

  if (tags.length) {
    const used = new Set<number>();
    for (const m of text.matchAll(/\[S(\d+)\]/g)) used.add(Number(m[1]) - 1);
    sources = [...used].filter((i) => tags[i]).map((i) => tags[i]);
    text = text.replace(/\s?\[S(\d+)\]/g, "");
  }

  let verify: AnswerResult["verify"];
  if (kind === "solve") {
    const check = await verifySolution(question, text, input.signal);
    if (check && !check.correct) {
      // One re-solve with the checker's feedback; warn if it still fails.
      text = clean(await chat([...messages, { role: "assistant", content: text },
        { role: "user", content: `A check found a problem: ${check.reason}. Solve it again carefully, using the same sections.` }],
        { onToken: input.onToken && ((t) => input.onToken!(clean(t))), signal: input.signal }));
      const again = await verifySolution(question, text, input.signal);
      verify = again && !again.correct ? "failed" : "ok";
    } else if (check) verify = "ok";
  }
  return { content: text, sources, offSource, verify };
}

/** Independent check of a math solution. Returns null for non-math questions. */
async function verifySolution(question: string, solution: string, signal?: AbortSignal) {
  try {
    const r = await chatJSON<{ isMath: boolean; correct: boolean; reason: string }>([
      { role: "system", content: 'You check math solutions. Re-derive the result yourself and substitute it into the original problem. Reply as JSON: {"isMath": boolean, "correct": boolean, "reason": "short reason"}. isMath is false for theory questions.' },
      { role: "user", content: `Problem:\n${question}\n\nSolution:\n${solution}` },
    ], { signal });
    return r.isMath ? r : null;
  } catch { return null; }
}

/** Rewrite an existing answer (Shorter, Simpler, another language...). */
export async function rewrite(content: string, how: string, onToken?: (t: string) => void): Promise<string> {
  return chat([
    { role: "system", content: `${base()} Rewrite the text you are given: ${how}. Keep facts and math correct. Return only the rewritten text.` },
    { role: "user", content },
  ], { onToken });
}

/** What a line asks for, from the triggers in the tip bar: "?" ask, "=" solve, "solve:", "practice:", "/ask". */
export function detectTrigger(line: string): { kind: AnswerKind; question: string } | null {
  const t = line.trim();
  if (!t) return null;
  let m = t.match(/^\/ask\s+(.+)/i);
  if (m) return { kind: "ask", question: m[1] };
  m = t.match(/^solve:\s*(.+)/i);
  if (m) return { kind: "solve", question: m[1] };
  m = t.match(/^practice:\s*(.+)/i);
  if (m) return { kind: "practice", question: m[1] };
  if (t.endsWith("?") && t.length > 2) return { kind: "ask", question: t };
  if (t.endsWith("=") && /[0-9a-z]/i.test(t)) return { kind: "solve", question: t };
  return null;
}
