"use client";
// React versions of the AI Notes design-system components (ds/ainotes/components/bundle.js).
import type { ButtonHTMLAttributes, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Button({ variant = "quiet", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "quiet" | "primary" | "practice" }) {
  return <button type="button" {...rest} className={cx("ain-btn", "ain-btn-" + variant, className)} />;
}

export function SourceChip({ children, onClick, icon }: { children: ReactNode; onClick?: () => void; icon?: string }) {
  return (
    <button type="button" className="ain-chip" onClick={onClick}>
      <span aria-hidden="true">{icon ?? "📄"}</span> {children}
    </button>
  );
}

export function Thinking({ label = "Thinking" }: { label?: string }) {
  return (
    <div className="ain-thinking" role="status">
      {label}<span className="ain-dots" aria-hidden="true"><i /><i /><i /></span>
    </div>
  );
}

export function TipBar({ children, collapsed, onToggle, onShowMe }: { children: ReactNode; collapsed: boolean; onToggle: () => void; onShowMe?: () => void }) {
  return (
    <div className={cx("ain-tip", collapsed && "ain-tip-collapsed")}>
      <button type="button" className="ain-tip-toggle" onClick={collapsed ? onToggle : undefined} aria-hidden={!collapsed} tabIndex={collapsed ? 0 : -1} style={{ width: 20, cursor: collapsed ? "pointer" : "default" }} aria-label="Show tips">💡</button>
      <span className="ain-tip-text">{collapsed ? null : children}</span>
      {!collapsed && onShowMe && <button type="button" className="ain-mini" onClick={onShowMe}>Show me</button>}
      <button type="button" className="ain-tip-toggle" aria-expanded={!collapsed} aria-label={collapsed ? "Show tips" : "Hide tips"} onClick={onToggle}>{collapsed ? "⌄" : "⌃"}</button>
    </div>
  );
}

export function LassoPopup({ actions = ["Ask", "Solve", "Practice", "Explain", "Copy"], onAction }: { actions?: string[]; onAction: (a: string) => void }) {
  return (
    <div className="ain-lasso" role="toolbar" aria-label="Selection actions">
      {actions.map((a, i) => (
        <span key={a} style={{ display: "contents" }}>
          {i > 0 && <span className="ain-lasso-sep" aria-hidden="true">·</span>}
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onAction(a)}>{a}</button>
        </span>
      ))}
    </div>
  );
}

export function ModeSwitch({ value, onChange }: { value: "chat" | "note"; onChange: (v: "chat" | "note") => void }) {
  const opts: ["chat" | "note", string][] = [["chat", "💬 Chat"], ["note", "✏️ Note"]];
  return (
    <div className="ain-seg" role="radiogroup" aria-label="Mode">
      {opts.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={cx("ain-seg-opt", value === k && "is-on")} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  );
}

export function HintButton({ level, max = 3, onClick, disabled }: { level: number; max?: number; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="ain-hint" onClick={onClick} disabled={disabled} aria-label={`Hint, ${level} of ${max} used`}>
      <span aria-hidden="true">💡</span> Hint{" "}
      <span className="ain-hint-dots" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => <i key={i} className={i < level ? "on" : ""} />)}
      </span>
    </button>
  );
}

export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
