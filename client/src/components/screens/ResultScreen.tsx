/**
 * Result — the brand's signature moment, on one screen: the word and verdict, the drawing
 * taped onto paper with the real thing pinned beside it, the score stamped on, the jury's
 * line in handwriting, your progress, the bet, and the actions.
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronRight, Clapperboard, Flag, Palette, RotateCcw, Share, Ticket, Timer, Trophy, X } from "lucide-react";
import { Badge, Button, CoinIcon, IconButton, ProgressOverlay, Screen, StatGroup } from "@/components/ui/cc";
import { m as motion } from "framer-motion";
import type { GameResult } from "@/pages/GameApp";
import { useLocale } from "@/contexts/LocaleContext";
import { track } from "@/lib/analytics";
import { playConfetti, playSuccess, playTap, playWordReveal, playError } from "@/lib/sounds";
import { getRoast, getScoreLabel, getScoreColor } from "@/lib/aiRoast";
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
  const [shownScore, setShownScore] = useState(0);
  const classic = result.mode !== "co-draw" && result.guessCorrect !== undefined;
  const correct = classic && !!result.guessCorrect;
  const color = getScoreColor(score);
  // Your progress: average of recent rounds, best ever, daily streak. Rounds the AI drew don't count.
  const stats = useRef(result.botDrew ? null : recordScore(score, `${result.word}|${result.imageData?.length || 0}|${(result.imageData || "").slice(-24)}`)).current;
  const streak = useRef(getStreakData().currentStreak).current;

  useEffect(() => {
    if (correct) { playSuccess(); window.setTimeout(playConfetti, 250); }
    else if (classic) playError();
    else if (score >= 60) playSuccess();
    else playWordReveal();
    const started = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - started) / 600);
      setShownScore(Math.round(score * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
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
      ? { icon: <Check className="size-4" strokeWidth={3} />, title: result.botDrew ? t("result.aiRight") : t("result.guessCorrect").replace(/\s*🎯\s*$/, ""), box: "bg-cc-green text-[#07240F]", sub: "text-[#07240F]/75" }
      : result.playerGuess
        ? { icon: <X className="size-4" strokeWidth={3} />, title: result.botDrew ? t("result.aiWrong") : t("result.guessWrong").replace(/\s*❌\s*$/, ""), box: "bg-cc-surface-2 text-cc-red", sub: "text-cc-ink-3" }
        : { icon: <Timer className="size-4" />, title: t("result.guessNone").replace(/\s*🤷\s*$/, ""), box: "bg-cc-surface-2 text-cc-ink", sub: "text-cc-ink-3" }
    : null;
  const drawingLabel = result.botDrew ? t("result.aiDrawing") : t("result.yourDrawing");
  const longWord = result.word.length > 16;

  return (
    <Screen>
      <header className="relative z-10 flex h-[60px] shrink-0 items-center gap-2 px-4 pt-2">
        <div className="flex min-w-11">
          {!peak && (
            <IconButton label={t("common.home")} onClick={() => { playTap(); onHome(); }}>
              <X className="size-5" aria-hidden />
            </IconButton>
          )}
        </div>
        <div className="flex-1" />
        <div className="flex min-w-11 items-center justify-end gap-2">
          {result.dailyRank && (
            <button
              onClick={() => { playTap(); onLeaderboard?.(); }}
              className="cc-press flex h-11 items-center gap-1.5 rounded-full bg-cc-gold/15 pl-3 pr-2.5 text-[13px] font-bold text-cc-gold"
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
        <div className="cc-in -mt-1 shrink-0 text-center">
          <p className="truncate text-[12px] font-semibold uppercase tracking-[0.08em] text-cc-ink-3">
            {result.mode === "co-draw" ? t("co.resultTitle") : t("result.wordWas")}
          </p>
          <h1 className={`line-clamp-2 break-words font-display font-bold leading-[1.05] tracking-[-0.02em] ${longWord ? "text-[26px]" : "text-[34px]"}`}>
            {result.word}
          </h1>
          {verdict && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", damping: 16, stiffness: 260, delay: 0.1 }}
              className={`mx-auto mt-2 flex h-9 max-w-full items-center gap-2 rounded-full pl-2 pr-1.5 ${verdict.box} w-fit`}
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-black/15" aria-hidden>{verdict.icon}</span>
              <span className="min-w-0 truncate text-[14px] font-bold">
                {verdict.title}
                {result.playerGuess && <span className={`font-medium ${verdict.sub}`}> · {t("result.guessLabel")}: {result.playerGuess}</span>}
              </span>
              {!!result.tokensEarned && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#07060A] py-0.5 pl-1 pr-2 text-[12px] font-bold text-cc-gold">
                  <CoinIcon size={16} />+{result.tokensEarned}
                </span>
              )}
            </motion.div>
          )}
        </div>

        {/* Signature: the drawing taped onto paper, the real thing pinned beside it, the score stamped on. */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center" style={{ containerType: "size" }}>
          <figure
            className="cc-paper cc-drop relative flex max-h-full flex-col rounded-[6px] p-3 pb-2.5"
            style={{ width: "min(100cqw, calc(100cqh - 40px))", "--r": "-1.5deg" } as CSSProperties}
          >
            <span className="cc-tape -top-2.5 left-1/2 -ml-9 -rotate-3" aria-hidden />
            {/* The drawing stays square while there is room, and gives way (never the jury's line) when there isn't. */}
            <div className="relative aspect-square min-h-0 w-full shrink">
              <div className="relative size-full overflow-hidden rounded-[3px] bg-[#0A0A0A]">
                {result.imageData
                  ? <img src={result.imageData} alt={drawingLabel} className="size-full object-contain" />
                  : <div className="flex size-full items-center justify-center text-cc-ink-3"><Palette className="size-10" aria-hidden /></div>}
                <span className="cc-hand absolute left-2.5 top-1.5 text-[17px] leading-none text-white/60">{drawingLabel}</span>
              </div>
              {/* Score stamp */}
              <div
                className="cc-stamp absolute -bottom-4 -right-4 flex size-[76px] flex-col items-center justify-center rounded-full border-[3px] bg-[#07060A] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.9)]"
                style={{ borderColor: color }}
                role="img"
                aria-label={`${t("result.drawingScore")}: ${score}/100, ${getScoreLabel(score)}`}
              >
                <span className="font-display text-[28px] font-bold leading-none tabular-nums" style={{ color }}>{shownScore}</span>
                <span className="text-[10px] font-bold text-white/55">/100</span>
              </div>
            </div>
            {/* The real thing */}
            <div className="absolute -right-3 top-6 flex w-[27%] rotate-[5deg] flex-col items-center rounded-[14px] border border-white/10 bg-[#1C1824] px-1 pb-1.5 pt-2 shadow-[0_14px_24px_-12px_rgba(0,0,0,0.8)]">
              <span className="text-[clamp(26px,9cqw,44px)] leading-none" role="img" aria-label={result.word}>{result.wordEmoji || "❓"}</span>
              <span className="cc-hand mt-1 line-clamp-2 max-w-full px-0.5 text-center text-[14px] leading-[13px] text-white/65">{t("result.reality")}</span>
            </div>
            {/* The jury, handwritten */}
            <figcaption className="cc-hand mt-3.5 shrink-0 pr-8 text-[20px] leading-[21px] text-[#07060A]">{comment}</figcaption>
          </figure>
        </div>

        {/* Score label + your progress */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="shrink-0">
          <div className="mb-1.5 flex items-center justify-center gap-2">
            <span className="text-[13px] font-bold" style={{ color }}>{getScoreLabel(score)}</span>
            {stats?.newBest && <Badge>{t("result.newBest")}</Badge>}
          </div>
          {stats && (
            <dl>
              <StatGroup
                items={[
                  { label: t("result.average"), value: String(stats.average) },
                  { label: t("result.best"), value: String(stats.best) },
                  { label: t("result.streak"), value: t("result.days").replace("{n}", String(streak)) },
                ]}
              />
            </dl>
          )}
        </motion.div>

        {/* Bet ticket */}
        {betText && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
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
          <Button variant="secondary" size="md" onClick={() => void handleVideo()} disabled={videoProgress !== null} className="text-cc-gold" icon={<Clapperboard className="size-4 shrink-0" aria-hidden />}>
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
