/**
 * Shown while Diva scores the drawing (a few seconds).
 * A big "Diva is judging." heading with the judging pose, the drawing on its board with a
 * scan line passing over it, and three steps that tick off, so the wait reads as work.
 */
import { useEffect, useState } from "react";
import { Check, LoaderCircle, PencilLine } from "lucide-react";
import { m as motion, useReducedMotion } from "framer-motion";
import { fade, popIn } from "@/lib/motion";
import { useLocale } from "@/contexts/LocaleContext";
import { Plush, Shine, Texture } from "@/components/ui/cl";

const STEP_MS = 1500;

export default function JudgingView({
  image,
  word,
  artist,
}: {
  image: string | null;
  /** Optional: the word, shown on the drawing card when the caller knows it. */
  word?: string;
  /** Optional: who drew it, e.g. "Mira". Falls back to a neutral label. */
  artist?: string;
}) {
  const { t } = useLocale();
  const reduceMotion = useReducedMotion();
  // Each step reads in the present while running and in the past once done.
  const steps = [
    [t("game.judgeStep1"), t("judge.done1")],
    [t("game.judgeStep2"), t("judge.done2")],
    [t("judge.thinking"), t("judge.thinking")],
  ];
  const [done, setDone] = useState(0);

  useEffect(() => {
    // The last step stays "in progress" until the result arrives.
    const timers = [1, 2].map((n) => window.setTimeout(() => setDone(n), n * STEP_MS));
    return () => timers.forEach(window.clearTimeout);
  }, []);

  return (
    <div className="cc-judging cl-judging relative flex h-[100dvh] w-full flex-col overflow-hidden bg-cc-bg">
      <Texture />
      <header className="cl-judge-head">
        <div className="min-w-0">
          <p className="cl-overline">{t("judge.kicker")}</p>
          <h1 aria-label={t("game.judgingTitle")}>{t("judge.title")}</h1>
        </div>
        <div className="cl-halo" aria-hidden>
          <Shine />
          <Plush pose="judge" />
        </div>
      </header>

      <motion.figure className="cl-artwork" {...(reduceMotion ? fade : popIn)}>
        <div className="cl-entry-top">
          <span aria-hidden className="cl-avatar cl-avatar-pen">
            <PencilLine className="size-4" strokeWidth={2.4} />
          </span>
          <b className="truncate">{artist || t("judge.drawing")}</b>
          {word && <span className="cl-overline">{word}</span>}
        </div>
        <div className="cl-board">
          {image ? (
            <img src={image} alt={t("judge.drawing")} />
          ) : (
            <svg viewBox="0 0 100 100" aria-hidden className="size-1/2">
              <path d="M18 70 C 30 40, 48 78, 60 44 S 82 30, 84 52" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" />
            </svg>
          )}
          <i aria-hidden className="cl-scan" />
        </div>
      </motion.figure>

      <ol className="cl-steps" aria-live="polite">
        {steps.map(([running, finished], index) => {
          const state = index < done ? "done" : index === done ? "active" : "todo";
          const label = state === "done" ? finished : running;
          return (
            <li key={index} data-state={state} aria-current={state === "active" ? "step" : undefined}>
              <span className="cl-step-dot" aria-hidden>
                {state === "done" ? (
                  <Check className="size-[17px]" strokeWidth={3} />
                ) : state === "active" ? (
                  <LoaderCircle className="cl-spin size-5" strokeWidth={2.4} />
                ) : null}
              </span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
