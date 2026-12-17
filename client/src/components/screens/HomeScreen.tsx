import Muse from "@/components/game/Muse";
import { useFirstView } from "@/lib/motion";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Crown,
  Flame,
  Images,
  Play,
  PencilRuler,
  Users,
} from "lucide-react";
import { IconButton, Screen } from "@/components/ui/cc";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap } from "@/lib/sounds";
import { getStreakData } from "@/lib/retention";
import {
  getRemainingFreeGames,
  isPremiumUser,
  PREMIUM_EVENT,
  premiumOffered,
} from "@/lib/premium";
import { FEATURES_EVENT } from "@/lib/features";
import { getProfile } from "@/lib/gameData";

interface Props {
  onPlayClassic: () => void;
  onPlayCoDraw: () => void;
  onProfile: () => void;
  onPremium: () => void;
  onAchievements: () => void;
  onAlbum?: () => void;
  partnerName: string | null;
}

export default function HomeScreen({
  onPlayClassic,
  onPlayCoDraw,
  onProfile,
  onPremium,
  onAchievements,
  onAlbum,
}: Props) {
  const first = useFirstView("home");
  const { t } = useLocale();
  const [streak, setStreak] = useState(0);
  const [premium, setPremium] = useState(isPremiumUser());
  const [freeLeft, setFreeLeft] = useState(getRemainingFreeGames());
  const [selling, setSelling] = useState(premiumOffered());
  useEffect(() => {
    const update = () => {
      setPremium(isPremiumUser());
      setFreeLeft(getRemainingFreeGames());
      setSelling(premiumOffered());
    };
    window.addEventListener(PREMIUM_EVENT, update);
    window.addEventListener(FEATURES_EVENT, update);
    return () => {
      window.removeEventListener(PREMIUM_EVENT, update);
      window.removeEventListener(FEATURES_EVENT, update);
    };
  }, []);
  const profile = getProfile();
  const name = profile.username.trim();
  useEffect(() => setStreak(getStreakData().currentStreak), []);
  const tap = (action: () => void) => () => {
    playTap();
    action();
  };
  return (
    <Screen className={first ? "cc-home cc-first" : "cc-home"}>
      <header className="relative z-10 flex h-[60px] shrink-0 items-center justify-between gap-2 px-5 pt-2">
        <button
          onClick={tap(onAchievements)}
          className="cc-press flex h-11 min-w-0 items-center gap-1.5 rounded-full border border-cc-hairline bg-cc-surface-2 pl-3 pr-3.5 text-[14px] font-semibold"
        >
          <Flame
            className={`size-[18px] shrink-0 ${streak > 0 ? "text-[color:var(--lemon)]" : "text-cc-ink-3"}`}
            aria-hidden
          />
          {streak > 0 ? (
            <>
              <span className="tabular-nums">{streak}</span>
              <span className="truncate font-normal text-cc-ink-3">
                {t(streak === 1 ? "common.oneDay" : "home.streak")}
              </span>
            </>
          ) : (
            <span className="truncate font-medium text-cc-ink-2">
              {t("home.streakStart")}
            </span>
          )}
        </button>
        <div className="flex shrink-0 items-center gap-2">
          {selling && (
            <IconButton
              label={t("premium.title")}
              onClick={tap(onPremium)}
              className={
                premium
                  ? "bg-cc-surface-2 border-cc-pink text-cc-gold"
                  : "text-cc-ink-2"
              }
            >
              <Crown className="size-5" aria-hidden />
            </IconButton>
          )}
          <IconButton
            label={t("profile.title")}
            onClick={tap(onProfile)}
            className="text-[22px]"
          >
            <span aria-hidden>{profile.avatar || "😎"}</span>
          </IconButton>
        </div>
      </header>

      <main className="lobby">
        <div className="hello">
          <h1>
            {name
              ? t("home.hello").replace("{name}", name)
              : t("home.helloAnon")}
          </h1>
          {selling && !premium && freeLeft <= 2 ? (
            <button className="quota" onClick={tap(onPremium)}>
              {freeLeft === 1
                ? t("home.lastFree")
                : freeLeft > 0
                  ? t("home.freeLeft").replace("{n}", String(freeLeft))
                  : t("home.freeUsed")}{" "}
              · {t("home.goUnlimited")} ›
            </button>
          ) : (
            <p>{t("home.whatToDraw")}</p>
          )}
        </div>
        <button className="duet" onClick={tap(onPlayClassic)}>
          <span className="duet-copy">
            <span className="duet-count">
              <Users size={16} /> 2
            </span>
            <strong>{t("home.classic")}</strong>
            <span>{t("home.classicDesc")}</span>
          </span>
          <Muse className="cover-star" />
          <span className="play-band">
            <Play size={17} fill="currentColor" />
            {t("home.play")}
            <ArrowRight size={21} />
          </span>
        </button>
        <div className="side-games">
          <button onClick={tap(onPlayCoDraw)}>
            <PencilRuler />
            <ArrowUpRight />
            {t("home.coDraw")}
          </button>
          {onAlbum && (
            <button onClick={tap(onAlbum)}>
              <Images />
              <ArrowUpRight />
              {t("home.album")}
            </button>
          )}
        </div>
      </main>
    </Screen>
  );
}
