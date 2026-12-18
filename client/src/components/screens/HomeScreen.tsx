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
  Plus,
  Trophy,
  Bot,
  PencilRuler,
  Timer,
  Users,
} from "lucide-react";
import { CoinIcon, IconButton, Screen } from "@/components/ui/cc";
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
          <button
            onClick={selling ? tap(openTokenShop) : undefined}
            aria-label={selling ? t("shop.title") : undefined}
            className={`flex h-11 items-center gap-1.5 rounded-full border border-cc-hairline bg-cc-surface-2 pl-2 text-[14px] font-semibold ${selling ? "cc-press pr-2" : "pr-3.5"}`}
          >
            <CoinIcon size={24} />
            <span className="tabular-nums">{tokens}</span>
            {selling && (
              <span
                className="flex size-6 items-center justify-center rounded-full bg-cc-surface-2 text-cc-ink-2"
                aria-hidden
              >
                <Plus className="size-3.5" strokeWidth={3} />
              </span>
            )}
          </button>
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
          <button onClick={tap(onPlaySolo)}>
            <Bot />
            <ArrowUpRight />
            {t("home.solo")}
          </button>
        </div>
        <button
          className="daily-ticket"
          onClick={tap(onDailyChallenge)}
          aria-label={
            dailyCompleted ? t("home.dailySeeResult") : t("home.dailyPlay")
          }
        >
          <strong>{t("home.dailyTitle")}</strong>
          <span>
            <Timer size={15} />
            {dailyCompleted
              ? t("home.dailyPlayed")
              : timeLeft(msLeft, t("home.dailyLeft"))}
          </span>
          <span className="letters" role="img" aria-label={lettersLabel}>
            {dailyShape.map((c, i) => (
              <i
                key={i}
                className={c === " " ? "gap" : ""}
                style={{ animationDelay: 300 + i * 40 + "ms" }}
              />
            ))}
          </span>
          <ArrowUpRight />
        </button>
        <nav>
          {onAlbum && (
            <button onClick={tap(onAlbum)}>
              <Images />
              {t("home.album")}
            </button>
          )}
          <button onClick={tap(onLeaderboard)}>
            <Trophy />
            {t("home.board")}
          </button>
        </nav>
      </main>
    </Screen>
  );
}
