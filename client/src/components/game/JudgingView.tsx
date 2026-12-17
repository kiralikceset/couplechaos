import Muse from "./Muse";
import { fade, popIn } from "@/lib/motion";
/**
 * Shown while the AI scores the drawing (a few seconds).
 * The drawing itself sits in the middle with a scan line passing over it, and three steps
 * tick off underneath, so the wait reads as work being done rather than a spinner.
 */
import { useEffect, useState } from "react";
import { m as motion, useReducedMotion } from "framer-motion";
import { useLocale } from "@/contexts/LocaleContext";

const STEP_MS = 1500;

function Check() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
      <path
        d="M3.5 8.5 6.5 11.5 12.5 4.5"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function JudgingView({ image }: { image: string | null }) {
  const { t } = useLocale();
  const reduceMotion = useReducedMotion();
  const steps = [
    t("game.judgeStep1"),
    t("game.judgeStep2"),
    t("game.judgeStep3"),
  ];
  const [done, setDone] = useState(0);

  useEffect(() => {
    // The last step stays "in progress" until the result arrives.
    const timers = [1, 2].map(n =>
      window.setTimeout(() => setDone(n), n * STEP_MS)
    );
    return () => timers.forEach(window.clearTimeout);
  }, []);

  return (
    <div className="cc-judging relative flex flex-col items-center justify-center h-[100dvh] w-full bg-cc-bg px-8">
      <div className="cc-studio">
        <Muse mood="judge" className="cc-judge-muse" />
        <motion.div className="cc-easel" {...(reduceMotion ? fade : popIn)}>
          {image ? (
            <img src={image} alt="" />
          ) : (
            <svg viewBox="0 0 100 100" aria-hidden>
              <path
                d="M18 70 C 30 40, 48 78, 60 44 S 82 30, 84 52"
                fill="none"
                stroke="white"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          )}
          <i className="cc-light" aria-hidden />
        </motion.div>
        <div className="cc-dots" aria-hidden>
          <i />
          <i />
          <i />
        </div>
      </div>

      <h2 className="mt-4 font-display text-[1.6rem] leading-tight font-bold tracking-[-0.02em] text-cc-ink text-center">
        {t("game.judgingTitle")}
      </h2>

      <ol
        className="mt-5 flex flex-col gap-3 w-full max-w-[260px]"
        aria-live="polite"
      >
        {steps.map((label, index) => {
          const state =
            index < done ? "done" : index === done ? "active" : "todo";
          return (
            <li
              key={label}
              aria-current={state === "active" ? "step" : undefined}
              className="flex items-center gap-3"
            >
              <span
                className={`size-6 shrink-0 rounded-full flex items-center justify-center transition-colors duration-300 ${
                  state === "done"
                    ? "bg-[var(--lemon)]"
                    : state === "active"
                      ? "border-2 border-[var(--lemon)]"
                      : "border-2 border-[var(--blush)]"
                }`}
              >
                {state === "done" ? (
                  <Check />
                ) : state === "active" ? (
                  <motion.span
                    className="size-2 rounded-full bg-[var(--lemon)]"
                    animate={
                      reduceMotion ? undefined : { opacity: [1, 0.3, 1] }
                    }
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                ) : null}
              </span>
              <span
                className={`text-[0.95rem] font-semibold transition-colors duration-300 ${state === "todo" ? "text-cc-ink-3" : "text-cc-ink"}`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
