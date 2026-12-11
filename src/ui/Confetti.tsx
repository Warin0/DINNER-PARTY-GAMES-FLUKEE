import { useMemo } from "react";

const COLORS = ["#ff5d73", "#ffd166", "#2ee6a8", "#48dbfb", "#c56cf0", "#ff9f43"];

/** a one-shot burst of falling confetti (pure CSS) */
export function Confetti({ count = 46 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.8,
        dur: 2.2 + Math.random() * 2,
        size: 8 + Math.random() * 10,
        rot: Math.random() * 360,
        color: COLORS[i % COLORS.length]
      })),
    [count]
  );
  return (
    <div className="confetti" aria-hidden>
      {bits.map((b, i) => (
        <i key={i} style={{ left: `${b.left}%`, width: b.size, height: b.size * 0.5, background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, transform: `rotate(${b.rot}deg)` }} />
      ))}
    </div>
  );
}
