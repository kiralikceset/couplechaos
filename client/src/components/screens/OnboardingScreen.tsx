import { useState } from "react";
import { ArrowRight, ChevronDown, CircleHelp, Globe, Volume2, VolumeX } from "lucide-react";
import { useLocale } from "@/contexts/LocaleContext";
import { AVAILABLE_LOCALES, type Locale } from "@/lib/i18n";
import { isSoundEnabled, playTap, toggleSound } from "@/lib/sounds";
import { Plush, Scribble, Shine, Texture } from "@/components/ui/cl";

interface Props {
  onNext: () => void;
  onProfile: () => void;
  transport: "online" | "local" | "connecting" | "offline";
}

/** Welcome: Diva introduces herself. Language and sound map to the same settings as Profile. */
export default function OnboardingScreen({ onNext }: Props) {
  const { t, locale, setLocale } = useLocale();
  const [sound, setSound] = useState(isSoundEnabled());
  const go = () => {
    playTap();
    onNext();
  };
  const current = AVAILABLE_LOCALES.find((l) => l.code === locale) ?? AVAILABLE_LOCALES[0];

  return (
    <div className="cc-welcome cl-welcome relative flex h-[100dvh] w-full flex-col overflow-hidden bg-cc-bg text-cc-ink">
      <Texture />
      <div className="cl-welcome-bar">
        <label className="cl-lang">
          <Globe className="size-[18px]" strokeWidth={2.2} aria-hidden />
          <span aria-hidden>{current.name}</span>
          <ChevronDown className="size-4" strokeWidth={2.4} aria-hidden />
          <select
            aria-label={t("profile.language")}
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value as Locale);
              playTap();
            }}
          >
            {AVAILABLE_LOCALES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="cl-round cl-sound cc-press"
          aria-label={t("profile.sound")}
          aria-pressed={sound}
          onClick={() => {
            const on = toggleSound();
            setSound(on);
            if (on) playTap();
          }}
        >
          {sound ? <Volume2 className="size-5" strokeWidth={2.4} aria-hidden /> : <VolumeX className="size-5" strokeWidth={2.4} aria-hidden />}
        </button>
      </div>

      <main className="cl-splash">
        <h1 className="cl-titlemark">
          Couple
          <br />
          <span>Chaos</span>
          <Scribble className="cl-titlemark-heart" />
        </h1>
        <div className="cl-halo cl-halo-big" aria-hidden>
          <Shine />
          <Plush pose="judge" />
        </div>
        <div className="cl-welcome-lines">
          <h2>{t("onboarding.line1")}</h2>
          <p className="cc-hand">{t("onboarding.line2")}</p>
        </div>
      </main>

      <div className="cl-welcome-actions">
        <button type="button" className="cc-press cc-e2 cl-btn" onClick={go}>
          {t("onboarding.start")}
          <ArrowRight className="size-[22px]" strokeWidth={2.5} aria-hidden />
        </button>
        <button type="button" className="cc-press cl-btn cl-btn-ink" onClick={go}>
          <CircleHelp className="size-[22px]" strokeWidth={2.2} aria-hidden />
          {t("onboarding.how")}
        </button>
      </div>
    </div>
  );
}
