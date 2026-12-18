/**
 * Çilek ve Limon decorative pieces shared by the welcome, home, judging, result and
 * Premium screens. Purely visual: every element is aria-hidden and never takes input.
 * Styles live in surfaces.css under "Çilek ve Limon screens".
 */
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The dotted pink canvas texture from the reference screens. */
export function Texture() {
  return <i aria-hidden className="cl-texture" />;
}

const SCRIBBLES = {
  heart: { box: "0 0 54 52", d: "M23 45C14 29 -2 19 7 10Q15 3 24 21C33 -1 52 -1 48 16C46 28 27 38 21 46" },
  line: { box: "0 0 182 30", d: "M4 18Q51 2 139 6Q54 13 30 24Q108 10 176 13" },
} as const;

/** Hand-drawn heart or underline. */
export function Scribble({ type = "heart", className }: { type?: keyof typeof SCRIBBLES; className?: string }) {
  const s = SCRIBBLES[type];
  return (
    <svg aria-hidden className={cn("cl-scribble", className)} viewBox={s.box} fill="none" stroke="currentColor" strokeWidth={type === "line" ? 5 : 4} strokeLinecap="round" strokeLinejoin="round">
      <path d={s.d} pathLength={1} />
    </svg>
  );
}

/** Orbit line, glints and pencil ticks around a mascot. */
export function Shine({ className }: { className?: string }) {
  const glints: Array<[number, number, number, string]> = [
    [21, 75, 1, "lemon"],
    [154, 27, 0.81, "strawberry"],
    [12, 88, 0.42, "white"],
    [181, 144, 1.1, "lemon"],
    [82, 180, 0.7, "strawberry"],
    [190, 129, 0.4, "white"],
  ];
  return (
    <svg aria-hidden className={cn("cl-shine", className)} viewBox="0 0 200 200" fill="none">
      <path className="cl-orbit" pathLength={1} d="M22 141C-20 174 79 165 148 114S198 59 163 61" stroke="var(--blush)" strokeWidth="1.5" strokeLinecap="round" />
      {glints.map(([x, y, z, c], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${z}) rotate(${i % 2 ? 18 : -10})`}>
          <path className="cl-glint" style={{ animationDelay: `${-i * 0.45}s` }} d="M-9 0Q0 -1 0 -12Q1 -1 9 0Q1 0 0 12Q0 0 -9 0" fill={`var(--${c})`} />
        </g>
      ))}
      <path d="M39 35l-6 -10 M47 31l-1 -13 M29 41l-10 -5" strokeWidth="3" stroke="var(--lemon)" strokeLinecap="round" />
    </svg>
  );
}

/** A plush pose on its own, without the Muse orbit. Used where Shine supplies the orbit. */
export function Plush({ pose, className }: { pose: "play" | "judge" | "win" | "low"; className?: string }) {
  return <img aria-hidden alt="" draggable={false} src={`/muse/${pose}.webp`} className={cn("cl-plush", className)} />;
}

/** Speaker + bars: tells the player Diva's comment is spoken. */
export function VoiceWave() {
  return (
    <span aria-hidden className="cl-wave">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H3v6h3l5 4z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      </svg>
      {[3, 7, 12, 8, 5, 11, 14, 6, 4, 9, 5, 2].map((h, i) => (
        <i key={i} style={{ height: h, animationDelay: `${(i % 5) * -0.13}s` }} />
      ))}
    </span>
  );
}

/** Small dark pill (tokens, streak) used in headers. */
export function Pill({ children, className, ...rest }: { children: ReactNode; className?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={cn("cl-pill cc-press", className)} {...rest}>
      {children}
    </button>
  );
}
