/**
 * First screen — the game in one picture: a doodle draws itself, the real thing
 * sits next to it, and the AI jury delivers its verdict. Then one button.
 * Same sketchbook look as the home screen.
 */
import Muse from "@/components/game/Muse";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap } from "@/lib/sounds";

interface Props {
  onNext: () => void;
  onProfile: () => void;
  transport: "online" | "local" | "connecting" | "offline";
}

/** A wobbly cat, drawn the way people actually draw on a phone. */
function CatDoodle() {
  return (
    <svg viewBox="0 0 140 120" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="cc-draw w-full h-full">
      <path pathLength={1} strokeWidth={4.5} d="M30 92 C 22 62, 34 38, 62 36 C 92 33, 112 54, 108 84 C 104 104, 44 108, 30 92 Z" />
      <path pathLength={1} strokeWidth={4.5} className="cc-draw-3" d="M40 44 L 34 16 L 58 36 M88 36 L 106 14 L 104 46" />
      <path pathLength={1} strokeWidth={4} className="cc-draw-2" d="M54 64 h 2 M84 62 h 2 M66 76 q 4 4 8 0 M38 74 l -24 -4 M38 82 l -22 4 M104 72 l 26 -6 M104 80 l 24 4" />
    </svg>
  );
}

export default function OnboardingScreen({ onNext }: Props) {
  const { t } = useLocale();
  return (
    <div className="cc-welcome relative flex flex-col h-[100dvh] w-full bg-cc-bg text-cc-ink overflow-hidden">
      <main className="mo-welcome">
        <Muse />
        <div className="mo-note"><CatDoodle /></div>
      </main>
      <footer className="relative z-10 shrink-0 px-6 pb-6 pt-4">
        <p className="cc-w-up inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/10 px-3 py-1 text-[0.75rem] font-semibold text-white/75">
          <span className="text-[#FF1A6C]">♥</span>{t("onboarding.kicker")}
        </p>
        <h1 className="cc-w-up font-display mt-3 text-[2.9rem] leading-[0.92] font-bold tracking-[-0.035em]" style={{ animationDelay: ".08s" }}>
          Couple Chaos
        </h1>
        <p className="cc-w-up mt-3 text-[#B9B3C7] text-[0.95rem] leading-relaxed max-w-[320px]" style={{ animationDelay: ".16s" }}>{t("onboarding.pitch")}</p>
        <button
          onClick={() => { playTap(); onNext(); }}
          className="cc-press cc-e2 cc-w-up relative overflow-hidden mt-5 w-full h-[56px] rounded-2xl bg-[#FF1A6C] text-white font-bold text-[1.05rem]"
          style={{ animationDelay: ".24s" }}
        >
          {t("onboarding.cta")}
        </button>
        <p className="cc-w-up mt-3 text-center text-[0.75rem] text-[#8C8798]" style={{ animationDelay: ".3s" }}>{t("onboarding.note")}</p>
      </footer>
    </div>
  );
}
