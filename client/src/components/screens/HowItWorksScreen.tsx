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
  const slides = [1, 2, 3].map(step => ({
    title: t(`how.slide${step}.title`),
    description: t(`how.slide${step}.desc`),
    illustration: (
      <div className="flex flex-col items-center gap-3">
        <span className="text-5xl" aria-hidden>{["🥞", "✍️", "👏"][step - 1]}</span>
        <strong className="text-xl">{[t("classic.chooseBet"), t("classic.type"), "78 + 20 = 98"][step - 1]}</strong>
      </div>
    ),
  }));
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
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => { playTap(); setCurrentSlide(i); }}
              aria-label={`${i + 1}/${slides.length}`}
              aria-current={i === currentSlide ? "step" : undefined}
              className="py-5"
            >
              <span className="block h-1 rounded-full transition-colors" style={{ backgroundColor: i <= currentSlide ? "var(--strawberry)" : "var(--shadow)" }} />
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
