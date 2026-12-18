import { ArrowRight } from "lucide-react";
import Muse from "@/components/game/Muse";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap } from "@/lib/sounds";

interface Props {
  onNext: () => void;
  onProfile: () => void;
  transport: "online" | "local" | "connecting" | "offline";
}

export default function OnboardingScreen({ onNext }: Props) {
  const { t } = useLocale();
  return (
    <div className="cc-welcome relative flex flex-col h-[100dvh] w-full bg-cc-bg text-cc-ink overflow-hidden">
      <main className="opening">
        <p className="open-tag">{t("onboarding.kicker")}</p>
        <h1>
          Couple
          <br />
          <em>Chaos</em>
        </h1>
        <Muse className="opening-star" />
      </main>
      <footer>
        <p>{t("onboarding.pitch")}</p>
        <button
          className="cc-press cc-e2"
          onClick={() => {
            playTap();
            onNext();
          }}
        >
          {t("onboarding.cta")} <ArrowRight />
        </button>
        <small>{t("onboarding.note")}</small>
      </footer>
    </div>
  );
}
