import type { DrawMsg } from "./protocol";

export const CANVAS_W = 960;
export const CANVAS_H = 720;

export interface Stroke {
  sid: number;
  c: string;
  w: number;
  pts: [number, number][];
}

/** canvases are backed at 2x so strokes stay crisp on retina screens; everything is still drawn in 960x720 units */
export const CANVAS_SCALE = 2;
export function prepCanvas(c: HTMLCanvasElement): CanvasRenderingContext2D {
  c.width = CANVAS_W * CANVAS_SCALE;
  c.height = CANVAS_H * CANVAS_SCALE;
  const ctx = c.getContext("2d")!;
  ctx.setTransform(CANVAS_SCALE, 0, 0, CANVAS_SCALE, 0, 0);
  return ctx;
}

/**
 * Paints a stroke, or only its newest part (from point index `from`). Points are joined with
 * quadratic curves through the midpoints, which hides the jagged corners of sparse samples.
 */
export function paintStroke(ctx: CanvasRenderingContext2D, s: Stroke, from = 0) {
  const pts = s.pts.map(([x, y]) => [x * CANVAS_W, y * CANVAS_H] as const);
  ctx.strokeStyle = s.c;
  ctx.fillStyle = s.c;
  ctx.lineWidth = s.w * 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (!pts.length) return;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0], pts[0][1], ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const start = Math.max(0, from - 1);
  const mid = (a: readonly [number, number], b: readonly [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  ctx.beginPath();
  const first = start === 0 ? pts[0] : mid(pts[start - 1], pts[start]);
  ctx.moveTo(first[0], first[1]);
  for (let i = start; i < pts.length - 1; i++) {
    const m = mid(pts[i], pts[i + 1]);
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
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
