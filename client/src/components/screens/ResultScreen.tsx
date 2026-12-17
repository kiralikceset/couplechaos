import Muse from "@/components/game/Muse";
import {ScoreReveal,VerdictLine} from "@/components/game/ScoreReveal";
import {haptic,time,useReducedMotion,springs} from "@/lib/motion";
/**
 * Result — the brand's signature moment, on one screen: the word and verdict, the drawing,
 * the jury’s comment and score, the bet and the actions.
 */

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Clapperboard, Flag, Palette, RotateCcw, Share, Ticket, Timer, Trophy, X } from "lucide-react";
import { Badge, Button, CoinIcon, IconButton, ProgressOverlay, Screen, StatGroup } from "@/components/ui/cc";
import { m as motion } from "framer-motion";
import type { GameResult } from "@/pages/GameApp";
import { useLocale } from "@/contexts/LocaleContext";
import { track } from "@/lib/analytics";
import { playSuccess, playTap, playWordReveal, playError } from "@/lib/sounds";
import { getRoast, getScoreLabel } from "@/lib/aiRoast";
import { shareOrDownloadFile, shareOrDownloadImage } from "@/lib/imageUtils";
import { canMakeVideo, makeReplayVideo, makeResultCard } from "@/lib/replayVideo";
import { maybeAskForReview } from "@/lib/review";
import { getProfile } from "@/lib/gameData";
import { betLine, betOutcome } from "@/lib/bets";
import { foldText } from "@/lib/hintFilter";
import { recordScore } from "@/lib/scoreStats";
import { getStreakData } from "@/lib/retention";
import { getRemainingFreeGames, isPeakPaywallMoment, isPremiumUser, premiumOffered } from "@/lib/premium";
import { toast } from "sonner";

interface Props {
  result: GameResult;
  onPlayAgain: () => void;
  onHome: () => void;
  partnerName?: string | null;
  /** Only for random matches: report + block the stranger. */
  onReport?: () => void;
  /** Daily challenge: open today's leaderboard. */
  onLeaderboard?: () => void;
  /** Last free game finished: open the Premium offer (source limit_peak). */
  onPeakOffer?: () => void;
}

export default function ResultScreen({ result, onPlayAgain, onHome, onReport, onLeaderboard, onPeakOffer, partnerName }: Props) {
  const { t, locale } = useLocale();
  const score = useRef(Number.isFinite(result.aiScore) ? Math.max(1, Math.min(100, Math.round(result.aiScore!))) : 3).current;
  const comment = useRef(result.aiComment || getRoast(score, result.word)).current;
  const quiet = useReducedMotion();
  const classic = result.mode !== "co-draw" && result.guessCorrect !== undefined;
  const correct = classic && !!result.guessCorrect;
  // Your progress: average of recent rounds, best ever, daily streak. Rounds the AI drew don't count.
  const stats = useRef(result.botDrew ? null : recordScore(score, `${result.word}|${result.imageData?.length || 0}|${(result.imageData || "").slice(-24)}`)).current;
  const streak = useRef(getStreakData().currentStreak).current;

  useEffect(() => {
    if (correct) { playSuccess(); if(score<80 && score>=40) haptic("success"); }
    else if (classic) playError();
    else if (score >= 60) playSuccess();
    else playWordReveal();
  }, [score, classic, correct]);

  // Ask for a store rating right after a happy moment (rate-limited inside).
  useEffect(() => {
    const happy = correct || score >= 70;
    const timer = window.setTimeout(() => void maybeAskForReview(happy, getProfile().gamesPlayed ?? 0), 2200);
    return () => window.clearTimeout(timer);
  }, [correct, score]);

  // The last free game of the day (rounds in a Premium player's room are free and never count).
  const peak = useRef(!!onPeakOffer && !result.premiumRoom && isPeakPaywallMoment(getRemainingFreeGames(), isPremiumUser(), premiumOffered())).current;
  const [videoProgress, setVideoProgress] = useState<number | null>(null);

  // Pre-game bet: who owes what. Only classic rounds with a person have a loser.
  const bet = betOutcome(
    result.bet,
    { classic: classic && !result.solo, mine: result.betMine ?? 0, partner: result.betPartner ?? 0, rounds: result.betRounds ?? 0 },
    locale,
    (partnerName || "").trim() || t("bet.partnerFallback"),
  );
  const betText = betLine(bet, t);

  // "Yusuf 💞 Elif" (or "Yusuf 🤖 Yapay Zekâ" against the AI)
  const playerNames = () => {
    const me = getProfile().username.trim();
    const partner = (partnerName || "").trim();
    if (me && partner) return `${me} ${result.solo ? "🤖" : "💞"} ${partner}`;
    return me || partner || undefined;
  };

  // Same scene for the replay video and the still story card.
  const sceneInput = () => ({
    strokes: result.strokes || [],
    imageData: result.imageData,
    aspect: result.strokeAspect || 0.75,
    word: result.word,
    emoji: result.wordEmoji || "",
    comment,
    score,
    verdict: verdict && classic ? { text: verdict.title, good: correct } : undefined,
    labels: { should: t("video.should"), cta: t("video.cta") },
    players: playerNames(),
  });

  const handleVideo = async () => {
    if (videoProgress !== null) return;
    playTap();
    if (!canMakeVideo()) {
      toast.error(t("result.videoFailed"));
      return;
    }
    setVideoProgress(0);
    try {
      const { blob, extension } = await makeReplayVideo({ ...sceneInput(), onProgress: setVideoProgress });
      setVideoProgress(null);
      await shareOrDownloadFile(blob, `couple-chaos-${foldText(result.word) || "cizim"}.${extension}`, "Couple Chaos", `“${result.word}” ${result.wordEmoji || ""} #couplechaos`.trim());
      track("result_shared", { kind: "video" });
    } catch (error) {
      setVideoProgress(null);
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error(t("result.videoFailed"));
    }
  };

  // A story-sized card (drawing, real thing, score, the AI's verdict, logo) instead of the bare drawing.
  const [cardBusy, setCardBusy] = useState(false);
  const handleSave = async () => {
    if (!result.imageData || cardBusy) return;
    playTap();
    setCardBusy(true);
    const name = `couple-chaos-${foldText(result.word) || "cizim"}`;
    const caption = `“${result.word}” ${result.wordEmoji || ""} ${score}/100${bet.kind === "win" || bet.kind === "lose" || bet.kind === "draw" ? ` ${betText}` : ""} #couplechaos`.replace(/\s+/g, " ").trim();
    try {
      let card: Blob | null = null;
      try {
        card = await makeResultCard(sceneInput());
      } catch {
        card = null; // very old WebView: fall back to the drawing itself
      }
      if (card) await shareOrDownloadFile(card, `${name}.png`, "Couple Chaos", caption);
      else await shareOrDownloadImage(result.imageData, `${name}.jpg`, "Couple Chaos", caption);
      track("result_shared", { kind: "card" });
      toast.success(t("share.saved"));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error(t("share.saveFailed"));
    } finally {
      setCardBusy(false);
    }
  };

  const verdict = classic
    ? correct
      ? { icon: <Check className="size-4" strokeWidth={3} />, title: result.botDrew ? t("result.aiRight") : t("result.guessCorrect").replace(/\s*🎯\s*$/, ""), box: "bg-cc-green text-white", sub: "text-white" }
      : result.playerGuess
        ? { icon: <X className="size-4" strokeWidth={3} />, title: result.botDrew ? t("result.aiWrong") : t("result.guessWrong").replace(/\s*❌\s*$/, ""), box: "bg-cc-surface-2 text-cc-red", sub: "text-cc-red" }
        : { icon: <Timer className="size-4" />, title: t("result.guessNone").replace(/\s*🤷\s*$/, ""), box: "bg-cc-surface-2 text-cc-ink", sub: "text-cc-ink-3" }
    : null;
  const drawingLabel = result.botDrew ? t("result.aiDrawing") : t("result.yourDrawing");
  const longWord = result.word.length > 16;

  return (
    <Screen className="cc-result">
      <header className="relative z-10 flex h-[60px] shrink-0 items-center gap-2 px-4 pt-2">
        <div className="flex min-w-11">
          {!peak && (
            <IconButton label={t("common.home")} onClick={() => { playTap(); onHome(); }}>
              <X className="size-5" aria-hidden />
            </IconButton>
          )}
        </div>
        <p className="flex-1 truncate text-center text-[12px] font-semibold uppercase tracking-[0.08em] text-cc-ink-3">
          {result.mode === "co-draw" ? t("co.resultTitle") : t("result.wordWas")}
        </p>
        <div className="flex min-w-11 items-center justify-end gap-2">
          {result.dailyRank && (
            <button
              onClick={() => { playTap(); onLeaderboard?.(); }}
              className="cc-press flex h-11 items-center gap-1.5 rounded-full bg-cc-surface-2 pl-3 pr-2.5 text-[13px] font-bold text-cc-gold"
            >
              <Trophy className="size-4" aria-hidden />
              {t("board.rank").replace("{rank}", String(result.dailyRank)).replace("{total}", String(result.dailyTotal || result.dailyRank))}
              <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
          {onReport && (
            <IconButton label={t("report.link")} onClick={() => { playTap(); onReport(); }} className="text-cc-red">
              <Flag className="size-[18px]" aria-hidden />
            </IconButton>
          )}
        </div>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-2.5 px-5 pb-1">
        {/* Word + verdict */}
        <div className="verdict-title cc-in -mt-1 shrink-0 text-center">
          <h1 data-correct={classic?correct:undefined} className={`line-clamp-2 break-words font-display font-bold leading-[1.05] tracking-[-0.02em] ${longWord ? "text-[26px]" : "text-[34px]"}`}>
            {result.word}
          </h1>
          {verdict && (
            <motion.div
              initial={{ opacity: 0, scale: quiet?1:0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={quiet?{duration:time.fast}:{...springs.bouncy,delay:time.reveal+time.slow}}
              className={`mx-auto mt-2 flex h-9 max-w-full items-center gap-2 rounded-full pl-2 pr-1.5 ${verdict.box} w-fit`}
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-black/15" aria-hidden>{verdict.icon}</span>
              <span className="min-w-0 truncate text-[14px] font-bold">
                {verdict.title}
                {result.playerGuess && <span className={`font-medium ${verdict.sub}`}> · {t("result.guessLabel")}: {result.playerGuess}</span>}
              </span>
              {!!result.tokensEarned && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--ink)] py-0.5 pl-1 pr-2 text-[12px] font-bold text-cc-gold">
                  <CoinIcon size={16} />+{result.tokensEarned}
                </span>
              )}
            </motion.div>
          )}
        </div>

        {/* Keep every stroke visible, including strokes along the edges. */}
        <figure className="result-print cc-paper cc-masterpiece">
          <div className="print-meta">
            <span>{drawingLabel}</span>
            <span>{t("result.reality")} <span role="img" aria-label={result.word}>{result.wordEmoji || "❓"}</span></span>
          </div>
          <div className="print-art">
            {result.imageData
              ? <img src={result.imageData} alt={drawingLabel} className="size-full object-contain" />
              : <Palette className="size-10 text-cc-ink-3" aria-hidden />}
          </div>
          <figcaption>
            <Muse className="verdict-muse" mood={score >= 70 ? "win" : score < 40 ? "low" : "judge"} />
            <div className="cc-hand cc-scroll"><VerdictLine text={comment} /></div>
            <div className="print-score">
              <ScoreReveal value={score} label={t("result.drawingScore") + " " + score + "/100, " + getScoreLabel(score)} />
            </div>
          </figcaption>
        </figure>

        {/* Score label + your progress */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay:quiet?0:time.reveal }} className="shrink-0">
          <div className="mb-1.5 flex items-center justify-center gap-2">
            <span className="text-[13px] font-bold">{getScoreLabel(score)}</span>
            {stats?.newBest && <Badge>{t("result.newBest")}</Badge>}
          </div>
          {stats && (
            <dl>
              <StatGroup
                items={[
                  { label: t("result.average"), value: String(stats.average) },
                  { label: t("result.best"), value: String(stats.best) },
                  { label: t("result.streak"), value: streak===1?"1 "+t("common.oneDay"):t("result.days").replace("{n}", String(streak)) },
                ]}
              />
            </dl>
          )}
        </motion.div>

        {/* Bet ticket */}
        {betText && (
          <motion.div
            initial={{ opacity: 0, rotateX:quiet?0:80 }}
            animate={{ opacity: 1, rotateX: 0 }}
            transition={quiet?{duration:time.fast}:{...springs.smooth,delay:time.reveal+time.slow+time.base}}
            role="status"
            aria-label={t("bet.ticket")}
            className={`flex shrink-0 items-center gap-3 rounded-[18px] border border-dashed bg-cc-surface-1 px-3.5 py-2.5 ${bet.kind === "lose" ? "border-cc-red/50" : "border-cc-gold/50"}`}
          >
            <Ticket className={`size-5 shrink-0 ${bet.kind === "lose" ? "text-cc-red" : "text-cc-gold"}`} aria-hidden />
            <p className="line-clamp-2 min-w-0 text-[14px] font-semibold leading-[18px] text-cc-ink">{betText}</p>
          </motion.div>
        )}
      </main>

      <footer className="relative z-10 shrink-0 px-5 pb-4 pt-3">
        {peak && <p className="mb-2 text-center text-[12px] font-medium text-cc-gold">{t("result.lastFreeNote")}</p>}
        <Button onClick={() => { playTap(); if (peak) onPeakOffer?.(); else onPlayAgain(); }} className="w-full" icon={<RotateCcw className="size-[18px] shrink-0" aria-hidden />}>
          {peak ? t("result.oneMore") : t("result.playAgain")}
        </Button>
        <div className={`mt-2 grid gap-2 ${peak ? "grid-cols-3" : "grid-cols-2"}`}>
          {peak && (
            <Button variant="secondary" size="md" onClick={() => { playTap(); onHome(); }}>
              {t("result.tomorrow")}
            </Button>
          )}
          <Button variant="secondary" size="md" onClick={() => void handleVideo()} disabled={videoProgress !== null} icon={<Clapperboard className="size-4 shrink-0" aria-hidden />}>
            {t("result.video")}
          </Button>
          <Button variant="secondary" size="md" onClick={() => void handleSave()} disabled={!result.imageData || cardBusy} icon={<Share className="size-4 shrink-0 text-cc-ink-2" aria-hidden />}>
            {t("result.image")}
          </Button>
        </div>
      </footer>
      {videoProgress !== null && <ProgressOverlay label={t("result.videoMaking")} progress={videoProgress} />}
    </Screen>
  );
}

