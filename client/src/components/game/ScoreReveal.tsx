import { useEffect, useRef, useState } from "react";
import {
  haptic,
  time,
  useReducedMotion,
  scoreReveal,
  ringColor,
} from "@/lib/motion";
import { palette } from "@/theme";
import { playConfetti } from "@/lib/sounds";

/** Keep per-frame writes local. Rendering the result again can also rerun stat lookups. */
export function ScoreReveal({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const quiet = useReducedMotion(),
    meter = useRef<HTMLDivElement>(null),
    number = useRef<HTMLSpanElement>(null);
  const [burst, setBurst] = useState(false),
    sent = useRef(false);
  useEffect(() => {
    const el = meter.current!,
      digits = number.current!;
    const start = performance.now();
    let id = 0,
      last = -1;
    function frame(now: number) {
      const progress = quiet
        ? 1
        : Math.min(1, (now - start) / (time.reveal * 1000));
      const score = Math.round(value * scoreReveal(progress));
      if (last !== score) {
        digits.textContent = String(score);
        el.style.color = ringColor(score);
        el.style.setProperty("--turn1", Math.min(score, 50) * 3.6 + "deg");
        el.style.setProperty("--turn2", Math.max(0, score - 50) * 3.6 + "deg");
        last = score;
      }
      if (progress < 1) id = requestAnimationFrame(frame);
      else if (!sent.current) {
        sent.current = true;
        if (value >= 80) {
          haptic("success");
          if (!quiet) {
            playConfetti();
            setBurst(true);
          }
        } else if (value < 40) {
          haptic("warning");
          if (!quiet) digits.classList.add("cc-wobble");
        }
      }
    }
    frame(start);
    return () => cancelAnimationFrame(id);
  }, [quiet, value]);
  return (
    <>
      <div ref={meter} role="img" aria-label={label} className="cc-meter">
        <i />
        <i />
        <span
          ref={number}
          className="font-display text-[29px] font-bold leading-none tabular-nums"
        >
          {quiet ? value : 0}
        </span>
        <span className="text-[11px] font-bold text-white/80">/100</span>
      </div>
      {burst && !quiet && <Sparkles />}
    </>
  );
}
function Sparkles() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pieces = Array.from({ length: 46 }, (_, i) => ({
      angle: i * 2.4,
      r: 60 + Math.random() * 134,
      spin: Math.random() * 10,
      h: 3 + Math.random() * 6,
    }));
    const start = performance.now();
    let id = 0;
    const frame = (now: number) => {
      const p = Math.min(1, (now - start) / (time.celebration * 1000));
      ctx.clearRect(0, 0, 480, 480);
      if (p >= 1) return;
      ctx.globalAlpha = 1 - p * p;
      pieces.forEach(({ angle, r, spin, h }, i) => {
        const d = r * (1 - (1 - p) ** 3);
        ctx.save();
        ctx.translate(
          240 + Math.cos(angle) * d,
          220 + Math.sin(angle) * d + p * p * 145
        );
        ctx.rotate(angle + spin * p);
        ctx.fillStyle = [palette.strawberry, palette.lemon, palette.white, palette.blush][i % 4];
        ctx.fillRect(-2, -h / 2, 4, h);
        ctx.restore();
      });
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <canvas
      ref={ref}
      className="cc-sparkles"
      aria-hidden
      width={480}
      height={480}
    />
  );
}
export function VerdictLine({ text }: { text: string }) {
  const words=text.split(/\s+/);
  return (
    <span aria-label={text}>
      {words.map((word, i) => (
        <span
          aria-hidden
          key={i}
          className="cc-syllable"
          style={{
            animationDelay:
              time.reveal +
              i * Math.min(time.step, 0.65 / words.length) +
              "s",
          }}
        >
          {word}{" "}
        </span>
      ))}
    </span>
  );
}
