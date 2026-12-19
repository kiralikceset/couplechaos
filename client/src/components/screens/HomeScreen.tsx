import { useFirstView } from "@/lib/motion";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  Clock3,
  Gamepad2,
  Images,
  Play,
  Plus,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { CoinIcon, Screen } from "@/components/ui/cc";
import { Pill, Plush, Scribble, Shine, Texture } from "@/components/ui/cl";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap } from "@/lib/sounds";
import { getDailyChallenge, getStreakData } from "@/lib/retention";
import {
  getRemainingFreeGames,
  isPremiumUser,
  PREMIUM_EVENT,
  premiumOffered,
} from "@/lib/premium";
import { FEATURES_EVENT } from "@/lib/features";
import { getProfile } from "@/lib/gameData";
import { getDailyWord, msUntilNextDailyWord } from "@/lib/wordPool";
import { getLocale } from "@/lib/i18n";
import { getTokens, TOKEN_EVENT } from "@/lib/tokens";
import { openTokenShop } from "@/lib/tokenStore";

interface Props {
  onPlayClassic: () => void;
  onPlayCoDraw: () => void;
  onDailyChallenge: () => void;
  onPlaySolo: () => void;
  onLeaderboard: () => void;
  onProfile: () => void;
  onPremium: () => void;
  onAchievements: () => void;
  onAlbum?: () => void;
  partnerName: string | null;
}

function timeLeft(ms: number, template: string): string {
  const minutes = Math.floor(ms / 60_000);
  return template
    .replace("{h}", String(Math.floor(minutes / 60)))
    .replace("{m}", String(minutes % 60));
}

export default function HomeScreen({
  onPlayClassic,
  onPlayCoDraw,
  onDailyChallenge,
  onPlaySolo,
  onLeaderboard,
  onProfile,
  onPremium,
  onAchievements,
  onAlbum,
}: Props) {
  const first = useFirstView("home");
  const { t } = useLocale();
  const [streak, setStreak] = useState(0);
  const [tokens, setTokens] = useState(getTokens());
  useEffect(() => {
    const update = () => setTokens(getTokens());
    window.addEventListener(TOKEN_EVENT, update);
    return () => window.removeEventListener(TOKEN_EVENT, update);
  }, []);
  const [dailyCompleted, setDailyCompleted] = useState(false);
  const [msLeft, setMsLeft] = useState(() => msUntilNextDailyWord());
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
  const dailyWord = getDailyWord(getLocale()).word;
  // One box per letter; a space between words stays a gap.
  const dailyShape = Array.from(dailyWord);

  useEffect(() => {
    setStreak(getStreakData().currentStreak);
    setDailyCompleted(Boolean(getDailyChallenge()?.completed));
    const timer = window.setInterval(
      () => setMsLeft(msUntilNextDailyWord()),
      30_000
    );
    return () => window.clearInterval(timer);
  }, []);

  const tap = (action: () => void) => () => {
    playTap();
    action();
  };
  const lettersLabel = t("home.dailyLetters").replace(
    "{n}",
    String(dailyWord.replace(/\s/g, "").length)
  );

  const classicTitle = t("home.classic");
  const longestWord = Math.max(...classicTitle.split(/\s+/).map((w) => w.length));
  const titleSize = longestWord <= 7 ? "" : longestWord <= 9 ? " cl-hero-mid" : " cl-hero-small";
  const quota = selling && !premium && freeLeft <= 2;

  return (
    <Screen className={first ? "cc-home cl-home cc-first" : "cc-home cl-home"}>
      <Texture />
      <header className="cl-home-head">
        <button className="cl-me cc-press" onClick={tap(onProfile)} aria-label={t("profile.title")}>
          <span aria-hidden className="cl-avatar cl-avatar-lg">{profile.avatar || "😎"}</span>
          <span className="min-w-0 text-left">
            {name ? (
              <>
                <span className="cl-overline">{t("home.welcome")}</span>
                <b>{name}</b>
              </>
            ) : (
              <b>{t("home.helloAnon")}</b>
            )}
          </span>
        </button>
        <div className="cl-home-chips">
          <Pill onClick={tap(onAchievements)} aria-label={streak === 1 ? `1 ${t("common.oneDay")}` : `${streak} ${t("home.streak")}`} className="cl-streak">
            <img src="/items/flame.webp" alt="" aria-hidden className="cl-toy cl-toy-chip" width={27} height={27} decoding="async" data-on={streak > 0} />
            <span aria-hidden className="tabular-nums">{streak}</span>
          </Pill>
          <Pill
            onClick={selling ? tap(openTokenShop) : undefined}
            aria-label={selling ? t("shop.title") : t("shop.tokens").replace("{n}", String(tokens))}
            className={selling ? "" : "cl-static"}
          >
            <CoinIcon size={28} />
            <span className="tabular-nums">{tokens}</span>
            {selling && <Plus className="size-4 text-[color:var(--lemon)]" strokeWidth={3} aria-hidden />}
          </Pill>
          {selling && (
            <button className="cl-round cl-crown cc-press" onClick={tap(onPremium)} aria-label={t("premium.title")} data-premium={premium}>
              <img src="/items/crown.webp" alt="" aria-hidden className="cl-toy" width={30} height={30} decoding="async" />
            </button>
          )}
        </div>
      </header>

      <main className="cl-home-main">
        <p className="cl-logo" aria-hidden>
          Couple Chaos
          <Scribble className="cl-logo-heart" />
        </p>

        <section className="cl-hero">
          <button className="cl-hero-hit" onClick={tap(onPlayClassic)} aria-label={`${classicTitle}. ${t("home.play")}`} />
          <div className="cl-hero-top">
            <div className="cl-hero-lead">
              <span className="cl-stamp">
                <Users className="size-[15px]" strokeWidth={2.4} aria-hidden />
                {t("home.twoPlayers")}
              </span>
              <h1 className={"cl-hero-title" + titleSize}>
                {classicTitle}
                <Scribble type="line" className="cl-hero-line" />
              </h1>
            </div>
            <div className="cl-hero-art" aria-hidden>
              <Shine />
              <Plush pose="play" />
            </div>
          </div>
          {quota ? (
            <button className="cl-quota cc-press" onClick={tap(onPremium)}>
              {freeLeft === 1
                ? t("home.lastFree")
                : freeLeft > 0
                  ? t("home.freeLeft").replace("{n}", String(freeLeft))
                  : t("home.freeUsed")}{" "}
              · {t("home.goUnlimited")} ›
            </button>
          ) : (
            <p className="cl-hero-desc">{t("home.classicDesc")}</p>
          )}
          <span className="cl-hero-play cc-e2" aria-hidden>
            <Play className="size-5" fill="currentColor" aria-hidden />
            {t("home.play")}
            <ArrowRight className="size-6" strokeWidth={2.4} aria-hidden />
          </span>
        </section>

        <div className="cl-modes">
          <button className="cc-press" onClick={tap(onPlayCoDraw)}>
            <img src="/items/pencils.webp" alt="" aria-hidden className="cl-toy cl-toy-mode" width={68} height={68} decoding="async" />
            <ArrowUpRight className="cl-mode-arrow" aria-hidden />
            <b>{t("home.coDraw")}</b>
          </button>
          <button className="cc-press" onClick={tap(onPlaySolo)}>
            <img src="/items/robot.webp" alt="" aria-hidden className="cl-toy cl-toy-mode" width={68} height={68} decoding="async" />
            <ArrowUpRight className="cl-mode-arrow" aria-hidden />
            <b>{t("home.solo")}</b>
          </button>
        </div>

        <button className="cl-day cc-press" onClick={tap(onDailyChallenge)} aria-label={dailyCompleted ? t("home.dailySeeResult") : t("home.dailyPlay")}>
          <img src="/items/calendar.webp" alt="" aria-hidden className="cl-toy cl-toy-day" width={54} height={54} decoding="async" />
          <span className="cl-day-copy">
            <b>{t("home.dailyTitle")}</b>
            <small>
              <Clock3 className="size-[15px]" aria-hidden />
              {dailyCompleted ? t("home.dailyPlayed") : timeLeft(msLeft, t("home.dailyLeft"))}
            </small>
          </span>
          <span className="cl-tiles" role="img" aria-label={lettersLabel}>
            {dailyShape.map((c, i) => (
              <i key={i} className={c === " " ? "gap" : ""} style={{ animationDelay: 300 + i * 40 + "ms" }} />
            ))}
          </span>
          <ChevronRight className="size-6 shrink-0" strokeWidth={2.4} aria-hidden />
        </button>
      </main>

      <nav className="cl-dock" aria-label={t("home.tabs")}>
        <button aria-current="page" className="cl-on">
          <Gamepad2 aria-hidden />
          {t("home.play")}
        </button>
        <button onClick={onAlbum ? tap(onAlbum) : undefined} disabled={!onAlbum}>
          <Images aria-hidden />
          {t("home.album")}
        </button>
        <button onClick={tap(onLeaderboard)}>
          <Trophy aria-hidden />
          {t("home.board")}
        </button>
        <button onClick={tap(onProfile)}>
          <UserRound aria-hidden />
          {t("profile.title")}
        </button>
      </nav>
    </Screen>
  );
}
