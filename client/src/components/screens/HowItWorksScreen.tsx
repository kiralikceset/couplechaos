import Muse from "@/components/game/Muse";
/**
 * How it works: three steps, each a tiny game screen on a card. Fits one screen.
 */
import { useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap, playSlide } from "@/lib/sounds";
import { ChevronLeft, ChevronsRight } from "lucide-react";
import { Button, Card, IconButton, Screen } from "@/components/ui/cc";
interface Props {
  onBack: () => void;
  onNext: () => void;
}
export default function HowItWorksScreen({ onBack, onNext }: Props) {
  const { t } = useLocale();
  const [currentSlide, setCurrentSlide] = useState(0);
  const coin = (
    <span className="inline-flex items-center justify-center size-4 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-amber-900 text-[0.55rem] font-black">J</span>
  );
  const slides = [
    {
      title: t("how.slide1.title"),
      description: t("how.slide1.desc"),
      funNote: t("how.slide1.fun"),
      accentColor: "#FF1A6C",
      illustration: (
        <div className="w-60 flex flex-col gap-2.5">
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/[0.05] border border-white/[0.1]">
            <span className="text-3xl leading-none">😴</span>
            <div className="text-left">
              <p className="text-[0.65rem] text-[#8C8798] font-semibold">{t("game.secretWord")}</p>
              <p className="text-white font-black text-lg leading-tight">{t("how.demo.word")}</p>
            </div>
          </div>
          <div className="self-end px-4 py-2 rounded-2xl rounded-br-sm bg-primary/25 border border-primary/40 text-white text-sm font-semibold">
            {t("how.demo.hint")}
          </div>
          <div className="self-end flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.12] text-white/85 text-xs font-semibold">
            🅰️ {t("how.demo.ready")} <span className="flex items-center gap-0.5 pl-1.5 border-l border-white/10">{coin}<span className="text-amber-300 font-black">2</span></span>
          </div>
        </div>
      ),
    },
    {
      title: t("how.slide2.title"),
      description: t("how.slide2.desc"),
      funNote: t("how.slide2.fun"),
      accentColor: "#8B5CF6",
      illustration: (
        <div className="w-60 flex flex-col gap-2.5">
          <div className="relative h-32 rounded-2xl bg-[#0a0a0a] border border-white/[0.08] overflow-hidden">
            {/* A bed, someone asleep, and the Z's doing all the work */}
            <svg className="w-full h-full" viewBox="0 0 120 64" fill="none" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 54 V26 M14 42 H106 V54 M14 49 H106" />
              <circle cx="30" cy="34" r="5.5" />
              <path d="M38 41 C 52 35, 64 39, 78 36 S 96 35, 104 38" />
              <path d="M56 22 h6 l-6 7 h6 M67 13 h8 l-8 9 h8 M80 3 h10 l-10 11 h10" />
            </svg>
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/30 text-red-300 text-[0.6rem] font-bold">0:12</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[t("how.demo.opt1"), t("how.demo.word"), t("how.demo.opt2"), t("how.demo.opt3")].map((option, index) => (
              <span
                key={option}
                className={`min-h-[30px] px-1.5 py-1 flex items-center justify-center rounded-xl text-[0.65rem] leading-tight font-bold text-center border ${index === 1 ? "bg-amber-400 text-black border-amber-300" : "bg-white/[0.05] text-white/70 border-white/[0.1]"}`}
              >
                {index === 1 ? "✓ " : ""}{option}
              </span>
            ))}
          </div>
        </div>
      ),
    },
    {
      title: t("how.slide3.title"),
      description: t("how.slide3.desc"),
      funNote: t("how.slide3.fun"),
      accentColor: "#FBBF24",
      illustration: (
        <div className="w-60 flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="aspect-square rounded-2xl bg-[#0a0a0a] border border-white/[0.12] flex items-center justify-center">
              <svg className="w-3/4 h-3/4" viewBox="0 0 64 64" fill="none" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M6 52 V30 M6 44 H58 V52 M6 49 H58" /><circle cx="16" cy="38" r="4.5" /><path d="M22 42 C 32 37, 40 40, 56 39" /><path d="M30 24 h5 l-5 6 h5 M40 13 h7 l-7 8 h7" /></svg>
            </div>
            <div className="aspect-square rounded-2xl bg-gradient-to-br from-secondary/15 to-primary/10 border border-secondary/30 flex items-center justify-center text-5xl">😴</div>
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-green-500/10 border border-green-400/40">
            <span className="text-green-300 text-sm font-black">{t("result.guessCorrect")}</span>
            <span className="flex items-center gap-1 text-amber-300 text-xs font-black">+5 {coin}</span>
          </div>
        </div>
      ),
    },
  ];
  const isLast = currentSlide === slides.length - 1;
  const slide = slides[currentSlide];
  function handleNext() {
    playTap();
    if (isLast) {
      onNext();
    } else {
      playSlide();
      setCurrentSlide(prev => prev + 1);
    }
  }
  function handleSkip() {
    playTap();
    onNext();
  }
  return (
    <Screen className="cc-howitworks">
      {/* Header: back · progress · skip */}
      <header className="relative z-10 flex h-[60px] shrink-0 items-center gap-3 px-4 pt-2">
        <IconButton
          label={t("common.back")}
          onClick={() => {
            playTap();
            currentSlide > 0 ? setCurrentSlide(prev => prev - 1) : onBack();
          }}
        >
          <ChevronLeft className="size-[22px] -ml-0.5" aria-hidden />
        </IconButton>
        <div className="flex-1 grid grid-cols-3 gap-1.5" role="group" aria-label={`${currentSlide + 1}/${slides.length}`}>
          {slides.map((item, i) => (
            <button
              key={i}
              onClick={() => { playTap(); setCurrentSlide(i); }}
              aria-label={`${i + 1}/${slides.length}`}
              aria-current={i === currentSlide ? "step" : undefined}
              className="py-5"
            >
              <span className="block h-1 rounded-full transition-colors" style={{ backgroundColor: i <= currentSlide ? item.accentColor : "#2A2533" }} />
            </button>
          ))}
        </div>
        <button
          onClick={handleSkip}
          className="cc-press shrink-0 inline-flex items-center gap-0.5 h-11 px-3 rounded-full text-cc-ink-2 text-[14px] font-semibold"
        >
          {t("how.skip")}
          <ChevronsRight className="size-4 text-cc-ink-3" aria-hidden />
        </button>
      </header>

      {/* Slide: a small game screen on a card, then the words */}
      <main key={currentSlide} className="intro-slide cc-slide relative z-10 flex min-h-0 flex-1 flex-col justify-center px-5">
        <Muse className="mo-coach" mood={isLast?"judge":currentSlide===0?"wait":"draw"}/>
        <Card className="demo-sheet relative flex justify-center overflow-hidden py-6">
          {slide.illustration}
        </Card>
        <p className="mt-7 text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: "var(--accent)" }}>
          {t("how.step")} {currentSlide + 1}/{slides.length}
        </p>
        <h2 className="mt-1.5 font-display text-[28px] leading-8 font-bold tracking-[-0.02em]">{slide.title}</h2>
        <p className="mt-2.5 text-cc-ink-2 text-[15px] leading-[22px] max-w-[340px]">{slide.description}</p>
      </main>

      <footer className="relative z-10 shrink-0 px-5 pb-5 pt-4">
        <Button onClick={handleNext} className="w-full">
          {isLast ? t("how.letsgo") : t("how.continue")}
        </Button>
      </footer>
    </Screen>
  );
}
