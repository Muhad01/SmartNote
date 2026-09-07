"use client";
// Small, safe Markdown renderer for AI answers: headings, lists, code, bold/italic, and LaTeX via KaTeX.
// Builds React elements, so HTML in model output is shown as text, never injected.
import katex from "katex";
import { Fragment, type ReactNode } from "react";

function Math({ tex, display }: { tex: string; display?: boolean }) {
  const html = katex.renderToString(tex, { displayMode: !!display, throwOnError: false, output: "html" });
  return display ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\$\$[^$]+\$\$|\\\([\s\S]+?\\\)|\$[^$\n]+\$|`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let last = 0, i = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith("$$")) out.push(<Math key={k} tex={t.slice(2, -2)} />);
    else if (t.startsWith("\\(")) out.push(<Math key={k} tex={t.slice(2, -2)} />);
    else if (t.startsWith("$")) out.push(<Math key={k} tex={t.slice(1, -1)} />);
    else if (t.startsWith("`")) out.push(<code key={k}>{t.slice(1, -1)}</code>);
    else if (t.startsWith("**")) out.push(<strong key={k}>{inline(t.slice(2, -2), i)}</strong>);
    else out.push(<em key={k}>{inline(t.slice(1, -1), i)}</em>);
    last = m.index! + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const nodes: ReactNode[] = [];
  let i = 0, k = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { i++; continue; }
    if (t.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      i++;
      nodes.push(<pre key={k++}><code>{code.join("\n")}</code></pre>);
      continue;
    }
    if (t.startsWith("$$") || t.startsWith("\\[")) {
      const close = t.startsWith("$$") ? "$$" : "\\]";
      let body = t.slice(2);
      if (body.trimEnd().endsWith(close) && body.length >= 2) { body = body.trimEnd().slice(0, -2); i++; }
      else {
        i++;
        while (i < lines.length && !lines[i].includes(close)) body += "\n" + lines[i++];
        if (i < lines.length) { body += "\n" + lines[i].slice(0, lines[i].indexOf(close)); i++; }
      }
      nodes.push(<Math key={k++} tex={body} display />);
      continue;
    }
    const h = t.match(/^(#{1,6})\s+(.*)/);
    if (h) { nodes.push(h[1].length <= 3 ? <h3 key={k++}>{inline(h[2])}</h3> : <h4 key={k++}>{inline(h[2])}</h4>); i++; continue; }
    if (/^([-*+]|\d+[.)])\s+/.test(t)) {
      const ordered = /^\d/.test(t);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
        let item = lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, "");
        i++;
        while (i < lines.length && lines[i].trim() && /^\s{2,}/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) item += " " + lines[i++].trim();
        items.push(item);
      }
      const L = ordered ? "ol" : "ul";
      nodes.push(<L key={k++}>{items.map((it, j) => <li key={j}>{inline(it, j)}</li>)}</L>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|\$\$|\\\[)/.test(lines[i].trim()) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) para.push(lines[i++]);
    const p = para.join(" ");
    nodes.push(/^\*\*(Answer|Final answer):?\*\*/i.test(p)
      ? <p key={k++}><span className="final">{inline(p)}</span></p>
      : <p key={k++}>{para.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l, j)}</Fragment>)}</p>);
  }
  return <>{nodes}</>;
}
