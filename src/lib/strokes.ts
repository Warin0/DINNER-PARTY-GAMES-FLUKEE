import type { DrawMsg } from "./protocol";

export const CANVAS_W = 960;
export const CANVAS_H = 720;

export interface Stroke {
  sid: number;
  c: string;
  w: number;
  pts: [number, number][];
}

/** paints one stroke (or only its newest segment, from point index `from`) onto a canvas */
export function paintStroke(ctx: CanvasRenderingContext2D, s: Stroke, from = 0) {
  ctx.strokeStyle = s.c;
  ctx.fillStyle = s.c;
  ctx.lineWidth = s.w * 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const pts = s.pts;
  if (!pts.length) return;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0] * CANVAS_W, pts[0][1] * CANVAS_H, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const start = Math.max(0, from);
  ctx.beginPath();
  ctx.moveTo(pts[start][0] * CANVAS_W, pts[start][1] * CANVAS_H);
  for (let i = start + 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * CANVAS_W, pts[i][1] * CANVAS_H);
  ctx.stroke();
}

const clamp01 = (n: number) => (Number.isFinite(+n) ? Math.max(0, Math.min(1, +n)) : 0);

/** the live drawing of the current round, rebuilt from the pad's stroke messages */
export class StrokeStore {
  rk = "";
  strokes: Stroke[] = [];
  listeners = new Set<(ev: "stroke" | "redraw", s?: Stroke, n?: number) => void>();

  apply(m: DrawMsg) {
    if (!m || typeof m !== "object" || typeof m.rk !== "string" || !m.rk) return;
    if (m.rk !== this.rk) {
      this.rk = m.rk;
      this.strokes = [];
      this.listeners.forEach((l) => l("redraw"));
    }
    if (m.t === "clear") {
      this.strokes = [];
      this.listeners.forEach((l) => l("redraw"));
    } else if (m.t === "undo") {
      this.strokes.pop();
      this.listeners.forEach((l) => l("redraw"));
    } else if (m.t === "stroke") {
      const pts = (m.pts || []).slice(0, 120).map(([x, y]) => [clamp01(x), clamp01(y)] as [number, number]);
      if (!pts.length) return;
      let s = this.strokes.find((x) => x.sid === m.sid);
      if (!s) {
        s = { sid: m.sid, c: String(m.c).slice(0, 9), w: Math.max(1, Math.min(40, Number(m.w) || 4)), pts: [] };
        this.strokes.push(s);
      }
      s.pts.push(...pts);
      this.listeners.forEach((l) => l("stroke", s, pts.length));
    }
  }
}
