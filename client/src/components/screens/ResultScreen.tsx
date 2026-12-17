import Muse from "@/components/game/Muse";
import {ScoreReveal,VerdictLine} from "@/components/game/ScoreReveal";
import {haptic,time,useReducedMotion,springs} from "@/lib/motion";
/**
 * Result — the brand's signature moment, on one screen: the word and verdict, the drawing
 * taped onto paper with the real thing pinned beside it, the score stamped on, the jury's
 * line in handwriting, your progress, the bet, and the actions.
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Clapperboard, Flag, Palette, RotateCcw, Share, Ticket, Timer, X } from "lucide-react";
import { Badge, Button, IconButton, ProgressOverlay, Screen } from "@/components/ui/cc";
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
import { getRemainingFreeGames, isPeakPaywallMoment, isPremiumUser, premiumOffered } from "@/lib/premium";
import { toast } from "sonner";

interface Props {
  result: GameResult;
  onPlayAgain: () => void;
  onHome: () => void;
  partnerName?: string | null;
  /** Only for random matches: report + block the stranger. */
  onReport?: () => void;
  /** Last free game finished: open the Premium offer (source limit_peak). */
  onPeakOffer?: () => void;
}

export default function ResultScreen({ result, onPlayAgain, onHome, onReport, onPeakOffer, partnerName }: Props) {
  const { t, locale } = useLocale();
  const score = useRef(Number.isFinite(result.aiScore) ? Math.max(1, Math.min(100, Math.round(result.aiScore!))) : 3).current;
  const comment = useRef(result.aiComment || getRoast(score, result.word)).current;
  const quiet = useReducedMotion();
  const classic = result.mode !== "co-draw" && result.guessCorrect !== undefined;
  const correct = classic && !!result.guessCorrect;
  // Record only the artist’s score once per result.
  useEffect(() => {
    if (result.drew !== false) recordScore(score, `${result.word}|${result.imageData?.length || 0}|${(result.imageData || "").slice(-24)}`);
  }, [result, score]);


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
  const peak = useRef(result.betRounds !== 1 && !!onPeakOffer && !result.premiumRoom && isPeakPaywallMoment(getRemainingFreeGames(), isPremiumUser(), premiumOffered())).current;
  const [videoProgress, setVideoProgress] = useState<number | null>(null);

  // Pre-game bet: who owes what. Only classic rounds with a person have a loser.
  const bet = betOutcome(
    result.bet,
    { classic, mine: result.betMine ?? 0, partner: result.betPartner ?? 0, rounds: result.betRounds ?? 0 },
    locale,
    (partnerName || "").trim() || t("bet.partnerFallback"),
  );
  const betText = betLine(bet, t);
  const winner = bet.kind === "win" ? t("classic.win") : bet.kind === "lose"
    ? t("classic.winner").replace("{name}", bet.name) : t("classic.drawn");

  const playerNames = () => {
    const me = getProfile().username.trim();
    const partner = (partnerName || "").trim();
    if (me && partner) return `${me} 💞 ${partner}`;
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
      ? { icon: <Check className="size-4" strokeWidth={3} />, title: t("result.guessCorrect").replace(/\s*🎯\s*$/, ""), box: "bg-cc-green text-white", sub: "text-white" }
      : result.playerGuess
        ? { icon: <X className="size-4" strokeWidth={3} />, title: t("result.guessWrong").replace(/\s*❌\s*$/, ""), box: "bg-cc-surface-2 text-cc-red", sub: "text-cc-red" }
        : { icon: <Timer className="size-4" />, title: t("result.guessNone").replace(/\s*🤷\s*$/, ""), box: "bg-cc-surface-2 text-cc-ink", sub: "text-cc-ink-3" }
    : null;
  const drawingLabel = result.drew === false ? t("classic.theirArt") : t("result.yourDrawing");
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
        <div className="flex-1"/>
        <div className="flex min-w-11 items-center justify-end gap-2">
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
          {!onReport && <Muse className="judge-pin" mood={score >= 70 ? "win" : score < 40 ? "low" : "judge"}/>}
          <p className="truncate text-[12px] font-semibold uppercase tracking-[0.08em] text-cc-ink-3">
            {result.betRounds === 2 ? t("classic.final") : result.betRounds === 1 ? t("classic.first") : result.mode === "co-draw" ? t("co.resultTitle") : t("result.wordWas")}
          </p>
          <h1 data-correct={classic?correct:undefined} className={`line-clamp-2 break-words font-display font-bold leading-[1.05] tracking-[-0.02em] ${longWord ? "text-[26px]" : "text-[34px]"}`}>
            {result.betRounds === 2 ? winner : result.word}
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
                <span className={`font-medium ${verdict.sub}`}> · {result.betRounds === 2 && !correct && result.playerGuess ? result.playerGuess + " → " + result.word : result.playerGuess || result.word}</span>
              </span>
              {correct && <strong className="bonus">+20</strong>}
            </motion.div>
          )}
        </div>

        {/* Signature: the drawing taped onto paper, the real thing pinned beside it, the score stamped on. */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center" style={{ containerType: "size" }}>
          <figure
            className="result-print cc-paper cc-masterpiece relative flex max-h-full flex-col rounded-[6px] p-3 pb-2.5"
            style={{ width: "min(100cqw, calc(100cqh - 40px))", "--r": "-1.5deg" } as CSSProperties}
          >
            <span className="cc-tape -top-2.5 left-1/2 -ml-9 -rotate-3" aria-hidden />
            {/* The drawing stays square while there is room, and gives way (never the jury's line) when there isn't. */}
            <div className="print-art relative aspect-square min-h-0 w-full shrink">
              <div className="relative size-full overflow-hidden rounded-[3px] bg-[var(--board)]">
                {result.imageData
                  ? <img src={result.imageData} alt={drawingLabel} className="size-full object-contain" />
                  : <div className="flex size-full items-center justify-center text-cc-ink-3"><Palette className="size-10" aria-hidden /></div>}
                <span className="cc-hand absolute left-2.5 top-1.5 text-[17px] leading-none text-white/60">{drawingLabel}</span>
              </div>
              <ScoreReveal value={score} label={t("result.drawingScore")+" "+score+"/100, "+getScoreLabel(score)} />
            </div>
            {/* The real thing */}
            <div className="absolute -right-3 top-6 flex w-[27%] rotate-[5deg] flex-col items-center rounded-[14px] border border-white/10 bg-[var(--ink)] px-1 pb-1.5 pt-2 shadow-[0_14px_24px_-12px_rgba(0,0,0,0.8)]">
              <span className="text-[clamp(26px,9cqw,44px)] leading-none" role="img" aria-label={result.word}>{result.wordEmoji || "❓"}</span>
              <span className="cc-hand mt-1 line-clamp-2 max-w-full px-0.5 text-center text-[14px] leading-[13px] text-white/65">{t("result.reality")}</span>
            </div>
            {/* The jury, handwritten */}
            <figcaption className="cc-hand mt-3.5 shrink-0 pr-8 text-[20px] leading-[21px] text-white"><VerdictLine text={comment}/></figcaption>
          </figure>
        </div>

        {classic && result.betRounds ? (
          <div className="match-tally">
            <div><span>{t("classic.you")}</span><b>{result.betMine || "–"}</b></div>
            <p>{score}{correct ? " + 20" : " + 0"}<small>{t("classic.points")}</small></p>
            <div><span>{partnerName || t("game.partner")}</span><b>{result.betPartner || "–"}</b></div>
          </div>
        ) : (
          <div className="text-center font-bold">{getScoreLabel(score)}</div>
        )}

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
          {result.betRounds === 1 ? t("classic.swap") : peak ? t("result.oneMore") : t("result.playAgain")}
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

