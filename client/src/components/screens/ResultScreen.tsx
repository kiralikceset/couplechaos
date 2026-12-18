import Muse from "@/components/game/Muse";
import {ScoreReveal,VerdictLine} from "@/components/game/ScoreReveal";
import {haptic,time,useReducedMotion,springs} from "@/lib/motion";
/**
 * Result — the brand's signature moment, on one screen: the word and verdict, the drawing,
 * the jury’s comment and score, the bet and the actions.
 */

import { useEffect, useRef, useState } from "react";
import { Check, Clapperboard, Flag, Image as ImageIcon, Palette, RotateCcw, Timer, Trophy, X } from "lucide-react";
import { Badge, Button, CoinIcon, IconButton, ProgressOverlay, Screen } from "@/components/ui/cc";
import { Texture, VoiceWave } from "@/components/ui/cl";
import { m as motion } from "framer-motion";
import type { GameResult } from "@/pages/GameApp";
import { useLocale } from "@/contexts/LocaleContext";
import { track } from "@/lib/analytics";
import { isSoundEnabled, playSuccess, playTap, playWordReveal, playError } from "@/lib/sounds";
import { getRoast, getScoreLabel } from "@/lib/aiRoast";
import { shareOrDownloadFile, shareOrDownloadImage } from "@/lib/imageUtils";
import { canMakeVideo, makeReplayVideo, makeResultCard } from "@/lib/replayVideo";
import { maybeAskForReview } from "@/lib/review";
import { getProfile } from "@/lib/gameData";
import { betLine, betOutcome, getBet } from "@/lib/bets";
import { foldText } from "@/lib/hintFilter";
import { recordScore } from "@/lib/scoreStats";
import { getTokens, TOKEN_EVENT } from "@/lib/tokens";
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
      ? { icon: <Check className="size-4" strokeWidth={3} />, title: result.botDrew ? t("result.aiRight") : t("result.guessCorrect").replace(/\s*🎯\s*$/, ""), tone: "good" }
      : result.playerGuess
        ? { icon: <X className="size-4" strokeWidth={3} />, title: result.botDrew ? t("result.aiWrong") : t("result.guessWrong").replace(/\s*❌\s*$/, ""), tone: "bad" }
        : { icon: <Timer className="size-4" />, title: t("result.guessNone").replace(/\s*🤷\s*$/, ""), tone: "bad" }
    : null;
  const drawingLabel = result.botDrew ? t("result.aiDrawing") : t("result.yourDrawing");
  const profile = getProfile();
  const pair = result.botDrew ? "" : playerNames()?.replace(/ (💞|🤖) /, " & ") || "";
  const longWord = result.word.length > 12;
  // The comment is spoken only when the server sent a clip and sound is on (GameApp plays it).
  const speaking = !!result.aiVoice && isSoundEnabled();
  const betCard = getBet(result.bet);
  const betHead = bet.kind === "none" ? "" : t(`bet.head.${bet.kind}`);
  const [tokens, setTokens] = useState(getTokens());
  useEffect(() => {
    const update = () => setTokens(getTokens());
    window.addEventListener(TOKEN_EVENT, update);
    return () => window.removeEventListener(TOKEN_EVENT, update);
  }, []);

  return (
    <Screen className="cc-result cl-result">
      <Texture />
      <header className="cl-head">
        <div className="cl-head-side">
          {!peak && (
            <IconButton label={t("common.home")} className="cl-round" onClick={() => { playTap(); onHome(); }}>
              <X className="size-[22px]" strokeWidth={2.5} aria-hidden />
            </IconButton>
          )}
        </div>
        <p className="cl-head-title">{result.mode === "co-draw" ? t("co.resultTitle") : t("result.wordWas")}</p>
        <div className="cl-head-side cl-head-end">
          {onReport && (
            <IconButton label={t("report.link")} className="cl-round" onClick={() => { playTap(); onReport(); }}>
              <Flag className="size-[18px]" aria-hidden />
            </IconButton>
          )}
          {result.dailyRank ? (
            <button onClick={() => { playTap(); onLeaderboard?.(); }} className="cl-pill cc-press">
              <Trophy className="size-4 text-[color:var(--lemon)]" aria-hidden />
              {t("board.rank").replace("{rank}", String(result.dailyRank)).replace("{total}", String(result.dailyTotal || result.dailyRank))}
            </button>
          ) : !onReport && (
            <span className="cl-pill" role="img" aria-label={t("shop.tokens").replace("{n}", String(tokens))}>
              <CoinIcon size={26} />
              <span aria-hidden className="tabular-nums">{tokens}</span>
            </span>
          )}
        </div>
      </header>

      <main className="cl-result-main">
        <div className="cl-verdict cc-in">
          <h1 data-correct={classic ? correct : undefined} className={longWord ? "cl-word cl-word-long" : "cl-word"}>{result.word}</h1>
          {verdict && (
            <motion.div
              initial={{ opacity: 0, scale: quiet ? 1 : 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={quiet ? { duration: time.fast } : { ...springs.bouncy, delay: time.reveal + time.slow }}
              className="cl-tag"
              data-tone={verdict.tone}
            >
              <span aria-hidden className="cl-tag-icon">{verdict.icon}</span>
              <span className="cl-tag-text">
                {verdict.title}
                {!correct && result.playerGuess && <> · {result.playerGuess}</>}
              </span>
              {!!result.tokensEarned && (
                <span className="cl-tag-coins" aria-label={t("result.tokensEarned").replace("{n}", String(result.tokensEarned))}>
                  <CoinIcon size={18} />+{result.tokensEarned}
                </span>
              )}
            </motion.div>
          )}
        </div>

        {/* Diva sits under the drawing, never on it. */}
        <figure className="cl-entry">
          <div className="cl-entry-top">
            <span aria-hidden className="cl-avatar">{result.botDrew ? "🤖" : profile.avatar || "😎"}</span>
            <b className="truncate">{pair || drawingLabel}</b>
            {stats?.newBest ? <Badge>{t("result.newBest")}</Badge> : <span className="cl-overline">{getScoreLabel(score)}</span>}
          </div>
          <div className="cl-board">
            {result.imageData
              ? <img src={result.imageData} alt={`${drawingLabel}: ${result.word}`} />
              : <Palette className="size-10 text-[color:var(--blush)]" aria-hidden />}
          </div>
          <figcaption className="cl-response">
            <Muse className="cl-response-muse" mood={score >= 70 ? "win" : score < 40 ? "low" : "judge"} />
            <div className="cl-response-copy">
              <div className="cl-response-name">
                <b>{t("result.diva")}</b>
                {speaking && <VoiceWave />}
              </div>
              <p className={comment.length > 60 ? "cc-hand cl-quote cl-quote-long" : "cc-hand cl-quote"}><VerdictLine text={comment} /></p>
            </div>
            <div className="cl-ring">
              <ScoreReveal value={score} label={t("result.drawingScore") + " " + score + "/100, " + getScoreLabel(score)} />
            </div>
          </figcaption>
        </figure>

        {betText && (
          <motion.div
            initial={{ opacity: 0, y: quiet ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={quiet ? { duration: time.fast } : { ...springs.smooth, delay: time.reveal + time.slow + time.base }}
            role="status"
            aria-label={t("bet.ticket")}
            className="cl-bet"
            data-kind={bet.kind}
          >
            <span aria-hidden className="cl-bet-icon">{betCard?.emoji || "🎟️"}</span>
            <div className="min-w-0">
              <b>{betHead}</b>
              <small>{betText}</small>
            </div>
          </motion.div>
        )}
      </main>

      <footer className="cl-result-foot">
        {peak && <p className="cl-peak">{t("result.lastFreeNote")}</p>}
        <div className={peak ? "cl-endrow cl-endrow-peak" : "cl-endrow"}>
          <Button onClick={() => { playTap(); if (peak) onPeakOffer?.(); else onPlayAgain(); }} icon={<RotateCcw className="size-5 shrink-0" strokeWidth={2.5} aria-hidden />}>
            {peak ? t("result.oneMore") : t("result.playAgain")}
          </Button>
          {peak && (
            <Button variant="secondary" size="md" onClick={() => { playTap(); onHome(); }}>
              {t("result.tomorrow")}
            </Button>
          )}
          <Button variant="secondary" size="md" onClick={() => void handleVideo()} disabled={videoProgress !== null} icon={<Clapperboard className="size-[18px] shrink-0" aria-hidden />}>
            {t("result.video")}
          </Button>
          <Button variant="secondary" size="md" onClick={() => void handleSave()} disabled={!result.imageData || cardBusy} icon={<ImageIcon className="size-[18px] shrink-0" aria-hidden />}>
            {t("result.image")}
          </Button>
        </div>
      </footer>
      {videoProgress !== null && <ProgressOverlay label={t("result.videoMaking")} progress={videoProgress} />}
    </Screen>
  );
}

