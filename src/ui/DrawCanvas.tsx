import { useEffect, useRef } from "react";
import { CANVAS_H, CANVAS_SCALE, CANVAS_W, paintStroke, prepCanvas, type StrokeStore } from "../lib/strokes";

/** the live drawing; shows nothing until strokes for round `rk` arrive */
export function DrawCanvas({ store, rk, className = "hostcanvas" }: { store: StrokeStore; rk: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = prepCanvas(c);
    const redraw = () => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      if (store.rk === rk) store.strokes.forEach((s) => paintStroke(ctx, s));
    };
    redraw();
    const l = (ev: string, s?: { pts: [number, number][] } & any, n?: number) => {
      if (ev === "redraw" || store.rk !== rk) return redraw();
      if (ev === "stroke" && s) paintStroke(ctx, s, Math.max(0, s.pts.length - (n ?? 1) - 1));
    };
    store.listeners.add(l);
    return () => void store.listeners.delete(l);
  }, [store, rk]);
  return <canvas ref={ref} width={CANVAS_W * CANVAS_SCALE} height={CANVAS_H * CANVAS_SCALE} className={className} />;
}
