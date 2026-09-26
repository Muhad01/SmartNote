"use client";
// Handwriting block: pen, pencil, highlighter, eraser, shapes, and lasso select (returns a cropped image of the selection).
import { useEffect, useRef, useState } from "react";
import type { Stroke, Tool } from "@/lib/db";

export const WIDTH = 760;

// Palm rejection: after a pen is used, touches on the canvas are ignored for a minute.
let lastPen = 0;

const style = (s: Stroke) => ({
  alpha: s.tool === "highlighter" ? 0.35 : s.tool === "pencil" ? 0.75 : 1,
  width: s.tool === "highlighter" ? s.width * 5 : s.tool === "pencil" ? Math.max(1, s.width * 0.7) : s.width,
});

export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke) {
  const pts = s.points;
  if (!pts.length) return;
  const st = style(s);
  ctx.save();
  ctx.globalAlpha = st.alpha;
  ctx.strokeStyle = s.color;
  ctx.lineWidth = st.width;
  ctx.lineCap = s.tool === "highlighter" ? "square" : "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (s.tool === "line" || s.tool === "rect" || s.tool === "ellipse") {
    const [a, b] = [pts[0], pts[pts.length - 1]];
    if (s.tool === "line") { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    if (s.tool === "rect") ctx.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    if (s.tool === "ellipse") ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const l = pts[pts.length - 1];
    ctx.lineTo(l[0], l[1]);
  }
  ctx.stroke();
  ctx.restore();
}

function bbox(strokes: Stroke[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) for (const [x, y] of s.points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
}

function inside(p: [number, number], poly: [number, number][]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Render strokes to a PNG data URL on white (for handwriting recognition). */
export function renderPNG(strokes: Stroke[], pad = 16): string | null {
  if (!strokes.length) return null;
  const b = bbox(strokes);
  const w = Math.max(40, b.x1 - b.x0 + pad * 2), h = Math.max(40, b.y1 - b.y0 + pad * 2);
  const c = document.createElement("canvas");
  c.width = w * 2; c.height = h * 2;
  const ctx = c.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.translate(pad - b.x0, pad - b.y0);
  for (const s of strokes) drawStroke(ctx, { ...s, color: s.tool === "highlighter" ? s.color : "#111" });
  return c.toDataURL("image/png");
}

export interface LassoHit { image: string; x: number; y: number; strokes: number[] }

/** Crop a region of a page image plus the ink on it (for lasso on imported pages). */
async function cropRegion(bg: string, bgW: number, bgH: number, strokes: Stroke[], box: { x0: number; y0: number; x1: number; y1: number }) {
  const img = new Image();
  img.src = bg;
  await img.decode();
  const w = Math.max(20, box.x1 - box.x0), h = Math.max(20, box.y1 - box.y0);
  const c = document.createElement("canvas");
  c.width = w * 2; c.height = h * 2;
  const ctx = c.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.translate(-box.x0, -box.y0);
  ctx.drawImage(img, 0, 0, bgW, bgH);
  for (const s of strokes) drawStroke(ctx, { ...s, color: s.color === "ink" ? "#111" : s.color });
  return c.toDataURL("image/png");
}

export function InkCanvas({ strokes, height, tool, color, width, onChange, onLasso, onResize, logicalWidth = WIDTH, background, overlay }: {
  strokes: Stroke[]; height: number; tool: Tool; color: string; width: number;
  onChange: (s: Stroke[]) => void; onLasso: (hit: LassoHit | null) => void; onResize: (h: number) => void;
  /** Drawing width in page units (default: note width). */
  logicalWidth?: number;
  /** Page image under the ink: lasso then selects a region of the page, not only strokes. */
  background?: { url: string; w: number; h: number };
  /** Transparent layer over a page, without the dashed frame. */
  overlay?: boolean;
}) {
  const WIDTH = logicalWidth;
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<Stroke | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    const c = ref.current!;
    const dpr = window.devicePixelRatio || 1;
    c.width = WIDTH * dpr; c.height = height * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WIDTH, height);
    const ink = getComputedStyle(c).color;
    for (const s of strokes) drawStroke(ctx, { ...s, color: s.color === "ink" ? ink : s.color });
    if (live.current) {
      const l = live.current;
      if (l.tool === "lasso") {
        ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1.5; ctx.beginPath();
        l.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke(); ctx.restore();
      } else drawStroke(ctx, { ...l, color: l.color === "ink" ? ink : l.color });
    }
  });

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * WIDTH, ((e.clientY - r.top) / r.height) * height];
  };

  const eraseAt = (p: [number, number]) => {
    const keep = strokes.filter((s) => !s.points.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 10));
    if (keep.length !== strokes.length) onChange(keep);
  };

  return (
    <div className="ink-wrap" style={overlay ? { border: 0, borderRadius: 0, position: "absolute", inset: 0 } : undefined}>
      <canvas
        ref={ref}
        style={{ aspectRatio: `${WIDTH} / ${height}`, width: "100%", height: overlay ? "100%" : undefined, cursor: tool === "eraser" ? "cell" : "crosshair", color: "var(--ink)" }}
        aria-label="Handwriting area"
        onPointerDown={(e) => {
          if (e.pointerType === "pen") lastPen = Date.now();
          if (e.pointerType === "touch" && (document.body.dataset.penOnly === "1" || (document.body.dataset.palm === "1" && Date.now() - lastPen < 60000))) return;
          (e.target as Element).setPointerCapture(e.pointerId);
          const p = pos(e);
          if (tool === "eraser") { eraseAt(p); live.current = { tool, color, width, points: [p] }; return; }
          onLasso(null);
          live.current = { tool, color, width, points: [p] };
          force((n) => n + 1);
        }}
        onPointerMove={(e) => {
          if (!live.current) return;
          const p = pos(e);
          if (tool === "eraser") { eraseAt(p); return; }
          live.current.points.push(p);
          force((n) => n + 1);
          if (p[1] > height - 30) onResize(height + 120);
        }}
        onPointerUp={() => {
          const l = live.current;
          live.current = null;
          if (!l || tool === "eraser") return;
          if (l.tool === "lasso" && background) {
            const b = bbox([l]);
            const r = ref.current!.getBoundingClientRect();
            force((n) => n + 1);
            if (b.x1 - b.x0 < 8 || b.y1 - b.y0 < 8) return onLasso(null);
            const hits = strokes.map((s, i) => (s.points.some((p) => inside(p, l.points)) ? i : -1)).filter((i) => i >= 0);
            void cropRegion(background.url, background.w, background.h, strokes, b).then((image) =>
              onLasso({ image, x: (b.x0 / WIDTH) * r.width, y: (b.y1 / height) * r.height + 8, strokes: hits }));
            return;
          }
          if (l.tool === "lasso") {
            const hits = strokes.map((s, i) => (s.points.some((p) => inside(p, l.points)) ? i : -1)).filter((i) => i >= 0);
            force((n) => n + 1);
            if (!hits.length) return onLasso(null);
            const sel = hits.map((i) => strokes[i]);
            const b = bbox(sel);
            const r = ref.current!.getBoundingClientRect();
            onLasso({ image: renderPNG(sel)!, x: (b.x0 / WIDTH) * r.width, y: (b.y1 / height) * r.height + 8, strokes: hits });
            return;
          }
          if (l.points.length > 1 || l.tool === "pen" || l.tool === "pencil") onChange([...strokes, l]);
        }}
      />
    </div>
  );
}
