/**
 * Home — a sketchbook page.
 * One big pink card for the main game (its doodle draws itself once on load),
 * two smaller tiles for the other modes, and a card for the
 * daily word with its letter boxes, time left and the leaderboard.
 */

import { useEffect, useState } from "react";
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

function Arrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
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

  return (
    <div className="cc-sketchbook relative flex flex-col h-[100dvh] w-full bg-[#07060A] overflow-hidden text-[#F7F3FF]">
      <header className="relative z-10 pt-11 px-5 flex items-center justify-between">
        <button
          onClick={tap(onAchievements)}
          className="flex items-center gap-1.5 h-10 pl-3 pr-3.5 rounded-full bg-[#17141D] text-sm font-semibold"
        >
          <span aria-hidden>🔥</span>
          {streak > 0 ? (
            <>
              <span className="tabular-nums">{streak}</span>
              <span className="text-[#8C8798] font-normal">{t("home.streak")}</span>
            </>
          ) : (
            <span className="text-[#B9B3C7] font-medium">{t("home.streakStart")}</span>
          )}
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={selling ? tap(openTokenShop) : undefined}
            aria-label={selling ? t("shop.title") : undefined}
            className={`flex items-center gap-1.5 h-10 pl-1.5 rounded-full bg-[#17141D] text-sm font-semibold ${selling ? "pr-1.5" : "pr-3.5"}`}
          >
            <span className="size-7 rounded-full bg-[#FBBF24] flex items-center justify-center shadow-[inset_0_-2px_0_rgba(91,58,0,0.35)]" aria-hidden>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5B3A00" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5.5l1.9 4 4.4.5-3.3 3 .9 4.3L12 15.2l-3.9 2.1.9-4.3-3.3-3 4.4-.5z" /></svg>
            </span>
            <span className="tabular-nums">{tokens}</span>
            {selling && <span className="size-7 rounded-full bg-[#FF1A6C] text-white text-lg leading-none flex items-center justify-center" aria-hidden>+</span>}
          </button>
          {selling && <button
            onClick={tap(onPremium)}
            aria-label={t("premium.title")}
            className={`size-10 rounded-full flex items-center justify-center ${premium ? "bg-[#FBBF24]" : "bg-[#17141D]"}`}
          >
            <svg width="22" height="18" viewBox="0 0 120 92" aria-hidden>
              <path
                d="M10 78 L6 26 L33 48 L60 10 L87 48 L114 26 L110 78 Z"
                fill={premium ? "#07060A" : "#FBBF24"}
                stroke={premium ? "#07060A" : "#FBBF24"}
                strokeWidth="8"
                strokeLinejoin="round"
              />
            </svg>
          </button>}
          <button
            onClick={tap(onProfile)}
            aria-label={t("profile.title")}
            className="size-10 rounded-full bg-[#17141D] flex items-center justify-center text-xl"
          >
            {profile.avatar || "😎"}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 overflow-y-auto px-5 pt-6 pb-8">
        <h1 className="font-display text-[2rem] leading-[1.05] font-bold tracking-[-0.02em]">
          {name ? t("home.hello").replace("{name}", name) : t("home.helloAnon")}
        </h1>
        <p className="mt-1.5 text-[#8C8798] text-base">{t("home.whatToDraw")}</p>
        {selling && !premium && freeLeft <= 2 && (
          <button onClick={tap(onPremium)} className="mt-3 inline-flex items-center gap-2 min-h-11 py-1 pl-3 pr-3.5 rounded-full bg-[#17141D] text-sm">
            <span className="text-[#FBBF24] font-semibold">
              {freeLeft === 1 ? t("home.lastFree") : freeLeft > 0 ? t("home.freeLeft").replace("{n}", String(freeLeft)) : t("home.freeUsed")}
            </span>
            <span className="text-[#F7F3FF] font-semibold">{t("home.goUnlimited")}</span>
          </button>
        )}

        {/* Main game */}
        <button
          onClick={tap(onPlayClassic)}
          className="cc-press cc-rise mt-6 w-full text-left relative overflow-hidden rounded-[28px] bg-[#FF1A6C] text-white p-5 pb-5 min-h-[208px] flex flex-col justify-end"
        >
          <div className="absolute right-3 top-3 w-[54%] max-w-[210px] aspect-[4/3] text-white/95" aria-hidden>
            <HeartDoodle />
          </div>
          <h2 className="relative font-display text-[1.75rem] leading-none font-bold tracking-[-0.02em]">{t("home.classic")}</h2>
          <div className="relative mt-2 flex items-end justify-between gap-3">
            <p className="text-white/85 text-sm leading-snug max-w-[60%]">{t("home.classicDesc")}</p>
            <span className="flex-shrink-0 inline-flex items-center gap-2 h-11 pl-4 pr-3 rounded-full bg-[#07060A] text-white text-sm font-bold">
              {t("home.play")}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5z" /></svg>
            </span>
          </div>
        </button>

        {/* Other modes */}
        <div className="cc-rise mt-3 grid grid-cols-2 gap-3" style={{ animationDelay: "60ms" }}>
          <button
            onClick={tap(onPlayCoDraw)}
            className="cc-press text-left rounded-[24px] bg-[#8B5CF6] text-white p-4 min-h-[156px] flex flex-col justify-between"
          >
            <div className="flex items-start justify-between">
              <div className="w-16 h-11 text-white" aria-hidden><CanvasDoodle /></div>
              <span className="size-8 rounded-full bg-white/20 flex items-center justify-center" aria-hidden><Arrow /></span>
            </div>
            <div>
              <h3 className="font-display text-lg font-bold leading-tight">{t("home.coDraw")}</h3>
              <p className="mt-1 text-white/80 text-xs leading-snug">{t("home.coDrawShort")}</p>
            </div>
          </button>
          <button
            onClick={tap(onPlaySolo)}
            className="cc-press text-left rounded-[24px] bg-[#FBBF24] text-[#07060A] p-4 min-h-[156px] flex flex-col justify-between"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-11" aria-hidden><BotDoodle /></div>
              <span className="size-8 rounded-full bg-[#07060A]/10 flex items-center justify-center" aria-hidden><Arrow /></span>
            </div>
            <div>
              <h3 className="font-display text-lg font-bold leading-tight">{t("home.solo")}</h3>
              <p className="mt-1 text-[#07060A]/70 text-xs leading-snug">{t("home.soloShort")}</p>
            </div>
          </button>
        </div>

        {/* Daily word: a notebook page */}
        <div className="cc-rise mt-3 rounded-[24px] bg-[#121016] border border-white/[0.06] p-4" style={{ animationDelay: "120ms" }}>
          <button onClick={tap(onDailyChallenge)} className="w-full text-left">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-lg font-bold">{t("home.dailyTitle")}</h3>
              <span className="text-[#8C8798] text-xs tabular-nums whitespace-nowrap">
                {dailyCompleted ? `✓ ${t("home.dailyPlayed")}` : timeLeft(msLeft, t("home.dailyLeft"))}
              </span>
            </div>
            {/* One row, always: boxes shrink to fit long words ("Christmas tree") on small phones. */}
            <div className="mt-3 flex flex-nowrap gap-1" aria-label={t("home.dailyLetters").replace("{n}", String(dailyWord.replace(/\s/g, "").length))}>
              {dailyShape.map((char, index) =>
                char === " " ? (
                  <span key={index} className="flex-[0_0_10px]" />
                ) : (
                  <span key={index} className="cc-tile flex-[0_1_28px] min-w-0 h-8 rounded-[6px] bg-[#1D1924] border-b-[3px] border-[#FBBF24]" style={{ animationDelay: `${200 + index * 40}ms` }} />
                ),
              )}
            </div>
            <p className="mt-3 text-[#8C8798] text-xs">{t("home.dailyLetters").replace("{n}", String(dailyWord.replace(/\s/g, "").length))}</p>
          </button>
          <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
            <button
              onClick={tap(onDailyChallenge)}
              className="cc-press h-12 rounded-2xl bg-[#FBBF24] text-[#07060A] text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              {dailyCompleted ? t("home.dailySeeResult") : t("home.dailyPlay")}
              <Arrow />
            </button>
            <button
              onClick={tap(onLeaderboard)}
              className="cc-press h-12 px-4 rounded-2xl bg-[#17141D] text-sm font-semibold"
            >
              🏆 {t("home.board")}
            </button>
          </div>
        </div>

        {onAlbum && (
          <button
            onClick={tap(onAlbum)}
            className="cc-press mt-3 w-full min-h-12 px-4 rounded-2xl bg-[#17141D] text-sm font-semibold inline-flex items-center justify-between"
          >
            <span>📸 {t("home.album")}</span>
            <span className="text-[#8C8798]" aria-hidden>›</span>
          </button>
        )}
      </main>
    </div>
  );
}
