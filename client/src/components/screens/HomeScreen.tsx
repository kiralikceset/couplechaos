/**
 * Home — fits one screen. One pink card for the main game (its doodle draws itself
 * once), two quiet tiles for the other modes, the daily word, and the album.
 */

import { useEffect, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronRight, Crown, Flame, Images, Play, Plus, Trophy } from "lucide-react";
import { Button, Card, CoinIcon, IconButton, IconTile, ListRow, Screen } from "@/components/ui/cc";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap } from "@/lib/sounds";
import { getDailyChallenge, getStreakData } from "@/lib/retention";
import { getRemainingFreeGames, isPremiumUser, PREMIUM_EVENT, premiumOffered } from "@/lib/premium";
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

/** Pen-stroke doodles (white lines, drawn like the game's own canvas). */
function HeartDoodle() {
  return (
    <svg viewBox="0 0 160 120" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="cc-draw w-full h-full">
      <path pathLength={1} strokeWidth={5} d="M80 104 C 40 78, 14 56, 22 32 C 30 10, 62 10, 76 34 C 88 10, 124 6, 136 30 C 146 54, 116 80, 80 104 Z" />
      <path pathLength={1} strokeWidth={4} className="cc-draw-2" d="M118 18 l 22 -12 M130 30 l 20 -4 M110 8 l 6 -6" />
      <path pathLength={1} strokeWidth={3.5} className="cc-draw-3" d="M44 44 q 6 -12 18 -10" />
    </svg>
  );
}

function CanvasDoodle() {
  return (
    <svg viewBox="0 0 80 56" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <path strokeWidth={4} d="M6 44 C 20 10, 34 10, 40 30 S 62 50, 74 12" />
      <path strokeWidth={4} opacity={0.55} d="M6 16 C 22 46, 40 48, 48 24 S 66 8, 74 40" />
    </svg>
  );
}

function BotDoodle() {
  return (
    <svg viewBox="0 0 64 56" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
      <rect x="10" y="16" width="44" height="32" rx="10" strokeWidth={4} />
      <path strokeWidth={4} d="M32 16 V 6 M28 6 h 8" />
      <circle cx="24" cy="31" r="3.5" fill="currentColor" stroke="none" />
      <circle cx="40" cy="31" r="3.5" fill="currentColor" stroke="none" />
      <path strokeWidth={3.5} d="M25 40 q 7 5 14 0" />
    </svg>
  );
}

function timeLeft(ms: number, template: string): string {
  const minutes = Math.floor(ms / 60_000);
  return template.replace("{h}", String(Math.floor(minutes / 60))).replace("{m}", String(minutes % 60));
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
    const update = () => { setPremium(isPremiumUser()); setFreeLeft(getRemainingFreeGames()); setSelling(premiumOffered()); };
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
    const timer = window.setInterval(() => setMsLeft(msUntilNextDailyWord()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const tap = (action: () => void) => () => { playTap(); action(); };
  const lettersLabel = t("home.dailyLetters").replace("{n}", String(dailyWord.replace(/\s/g, "").length));

  return (
    <Screen>
      <header className="relative z-10 flex h-[60px] shrink-0 items-center justify-between gap-2 px-5 pt-2">
        <button
          onClick={tap(onAchievements)}
          className="cc-press flex h-11 min-w-0 items-center gap-1.5 rounded-full border border-cc-hairline bg-cc-surface-2 pl-3 pr-3.5 text-[14px] font-semibold"
        >
          <Flame className={`size-[18px] shrink-0 ${streak > 0 ? "text-[#FF8A3D]" : "text-cc-ink-3"}`} aria-hidden />
          {streak > 0 ? (
            <>
              <span className="tabular-nums">{streak}</span>
              <span className="truncate font-normal text-cc-ink-3">{t("home.streak")}</span>
            </>
          ) : (
            <span className="truncate font-medium text-cc-ink-2">{t("home.streakStart")}</span>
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
              <span className="flex size-6 items-center justify-center rounded-full bg-cc-pink text-white" aria-hidden>
                <Plus className="size-3.5" strokeWidth={3} />
              </span>
            )}
          </button>
          {selling && (
            <IconButton label={t("premium.title")} onClick={tap(onPremium)} className={premium ? "bg-cc-gold border-cc-gold text-[#07060A]" : "text-cc-gold"}>
              <Crown className="size-5" aria-hidden />
            </IconButton>
          )}
          <IconButton label={t("profile.title")} onClick={tap(onProfile)} className="text-[22px]">
            <span aria-hidden>{profile.avatar || "😎"}</span>
          </IconButton>
        </div>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 px-5 pb-4 pt-3">
        <div className="cc-in shrink-0">
          <h1 className="truncate font-display text-[28px] font-bold leading-8 tracking-[-0.02em]">
            {name ? t("home.hello").replace("{name}", name) : t("home.helloAnon")}
          </h1>
          <div className="mt-0.5 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-[15px] text-cc-ink-3">{t("home.whatToDraw")}</p>
            {selling && !premium && freeLeft <= 2 && (
              <button onClick={tap(onPremium)} className="cc-press -my-2.5 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold">
                <span className="rounded-full bg-cc-gold/15 px-2.5 py-1 text-cc-gold">
                  {freeLeft === 1 ? t("home.lastFree") : freeLeft > 0 ? t("home.freeLeft").replace("{n}", String(freeLeft)) : t("home.freeUsed")}
                </span>
                <span className="text-cc-ink">{t("home.goUnlimited")} ›</span>
              </button>
            )}
          </div>
        </div>

        {/* Main game: the one saturated block on the screen. It absorbs the spare height. */}
        <button
          onClick={tap(onPlayClassic)}
          className="cc-press cc-in relative flex min-h-[128px] max-h-[280px] flex-1 flex-col justify-end overflow-hidden rounded-[28px] bg-cc-pink p-5 text-left text-white shadow-[0_18px_40px_-22px_rgba(255,26,108,0.8)]"
          style={{ "--d": "40ms" } as CSSProperties}
        >
          <div className="pointer-events-none absolute right-2 top-2 aspect-[4/3] h-[56%] max-h-[170px] text-white/95" aria-hidden>
            <HeartDoodle />
          </div>
          <h2 className="relative font-display text-[30px] font-bold leading-none tracking-[-0.02em]">{t("home.classic")}</h2>
          <div className="relative mt-2 flex items-end justify-between gap-3">
            <p className="line-clamp-2 max-w-[62%] text-[14px] leading-[19px] text-white/85">{t("home.classicDesc")}</p>
            <span className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#07060A] pl-4 pr-3.5 text-[14px] font-bold text-white">
              {t("home.play")}
              <Play className="size-3.5 fill-current" aria-hidden />
            </span>
          </div>
        </button>

        {/* Other modes: quiet tiles, the colour lives in the doodle. */}
        <div className="cc-in grid shrink-0 grid-cols-2 gap-3" style={{ "--d": "80ms" } as CSSProperties}>
          {[
            { onClick: onPlayCoDraw, title: t("home.coDraw"), text: t("home.coDrawShort"), art: <CanvasDoodle />, color: "text-[#A78BFA]" },
            { onClick: onPlaySolo, title: t("home.solo"), text: t("home.soloShort"), art: <BotDoodle />, color: "text-cc-gold" },
          ].map((mode) => (
            <button
              key={mode.title}
              onClick={tap(mode.onClick)}
              className="cc-press cc-e1 relative flex min-h-[104px] min-w-0 flex-col justify-between gap-2 rounded-[22px] border border-cc-hairline bg-cc-surface-1 p-3.5 text-left"
            >
              <span className={`h-7 w-11 ${mode.color}`} aria-hidden>{mode.art}</span>
              <ChevronRight className="absolute right-3 top-3.5 size-4 text-cc-ink-3" aria-hidden />
              <span className="min-w-0">
                <span className="line-clamp-2 font-display text-[15.5px] font-bold leading-[19px]">{mode.title}</span>
                <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-4 text-cc-ink-3">{mode.text}</span>
              </span>
            </button>
          ))}
        </div>

        {/* Daily word */}
        <Card className="cc-in shrink-0 p-4" style={{ "--d": "120ms" } as CSSProperties}>
          <button onClick={tap(onDailyChallenge)} className="block w-full text-left">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate font-display text-[16px] font-bold">{t("home.dailyTitle")}</span>
              <span className="shrink-0 whitespace-nowrap text-[12px] tabular-nums text-cc-ink-3">
                {dailyCompleted ? `✓ ${t("home.dailyPlayed")}` : timeLeft(msLeft, t("home.dailyLeft"))}
              </span>
            </span>
            {/* One row, always: boxes shrink to fit long words on small phones. */}
            <span className="mt-2.5 flex flex-nowrap gap-1" role="img" aria-label={lettersLabel}>
              {dailyShape.map((char, index) =>
                char === " " ? (
                  <span key={index} className="flex-[0_0_10px]" />
                ) : (
                  <span key={index} className="cc-tile h-7 min-w-0 flex-[0_1_26px] rounded-[6px] border-b-[3px] border-cc-gold bg-cc-surface-3" style={{ animationDelay: `${200 + index * 40}ms` }} />
                ),
              )}
            </span>
            <span className="mt-1.5 block truncate text-[12px] text-cc-ink-3">{lettersLabel}</span>
          </button>
          <div className="mt-3 flex gap-2">
            <Button variant="gold" size="md" className="flex-1" onClick={tap(onDailyChallenge)} aria-label={dailyCompleted ? t("home.dailySeeResult") : t("home.dailyPlay")} trailingIcon={<ArrowRight className="size-4 shrink-0" aria-hidden />}>
              {dailyCompleted ? t("home.dailySeeResult") : t("home.play")}
            </Button>
            <Button variant="secondary" size="md" className="shrink-0 px-3.5" onClick={tap(onLeaderboard)} icon={<Trophy className="size-4 shrink-0 text-cc-gold" aria-hidden />}>
              {t("home.board")}
            </Button>
          </div>
        </Card>

        {onAlbum && (
          <Card className="cc-in shrink-0 overflow-hidden" style={{ "--d": "160ms" } as CSSProperties}>
            <ListRow onClick={tap(onAlbum)} icon={<IconTile tone="pink"><Images className="size-[18px]" /></IconTile>} title={t("home.album")} chevron />
          </Card>
        )}
      </main>
    </Screen>
  );
}
