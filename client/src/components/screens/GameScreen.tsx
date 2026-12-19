import Muse from "@/components/game/Muse";

/**
 * Game screen, one phase at a time: describing → drawing → watch_drawing → generating.
 * Every phase fits one screen; the canvas takes the spare height.
 */

import { useState, useEffect, useRef } from "react";
import { m as motion } from "framer-motion";
import { toast } from "sonner";
import socket from "@/lib/socket";
import { MAX_HINT_LENGTH } from "@/lib/gameData";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap, playSend, playWordReveal, playTick, playError, playSuccess } from "@/lib/sounds";
import type { GamePhase, HintOptionView } from "@/pages/GameApp";
import CountdownTimer from "@/components/game/CountdownTimer";
import DrawingCanvas, { type DrawingCanvasRef, type LiveOp } from "@/components/game/DrawingCanvas";
import LiveCanvas from "@/components/game/LiveCanvas";
import JudgingView from "@/components/game/JudgingView";
import { assessDrawing } from "@/lib/drawingScore";
import { hintRevealsWord } from "@/lib/hintFilter";
import { getTokens, spendTokens, TOKEN_EVENT } from "@/lib/tokens";
import { canBuyTokens, openTokenShop } from "@/lib/tokenStore";
import { Check, Flag, MessageCircle, Pencil, SendHorizontal, Sparkles } from "lucide-react";
import { Button, CoinIcon, IconButton, Screen } from "@/components/ui/cc";

interface Props {
  phase: GamePhase;
  role: string | null;
  word: string | null;
  timeLimit: number;
  endsAt?: number;
  roundNumber: number;
  receivedHints: Array<{ id: string; text: string; fromSelf?: boolean }>;
  code: string | null;
  onProfile: () => void;
  hintOptions?: HintOptionView[];
  guessOptions?: string[];
  partnerGuess?: string | null;
  wordEmoji?: string;
  partnerName?: string | null;
  /** Only for random matches: report + block the stranger. */
  onReport?: () => void;
}

/** "Don't say it! 🤫" → "Don't say it!" for the small label. */
const TRAILING_EMOJI = new RegExp("\\s*\\p{Extended_Pictographic}+$", "u");

interface Message {
  id: string;
  text: string;
  mine: boolean;
}

/** Small gold coin used for the hint-token counter and prices. */
export function Coin({ size = 16 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-[var(--lemon)] text-[color:var(--ink)] font-black flex-shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.55 }}
    >
      J
    </span>
  );
}

function useTokens(): number {
  const [tokens, setTokens] = useState(getTokens());
  useEffect(() => {
    const update = () => setTokens(getTokens());
    window.addEventListener(TOKEN_EVENT, update);
    return () => window.removeEventListener(TOKEN_EVENT, update);
  }, []);
  return tokens;
}

export default function GameScreen({
  phase, role, word, timeLimit, endsAt, roundNumber, receivedHints, code, onProfile,
  hintOptions = [], guessOptions = [], partnerGuess = null, wordEmoji = "", partnerName = null, onReport,
}: Props) {
  const { t } = useLocale();
  const tokens = useTokens();
  const [messages, setMessages] = useState<Message[]>([]);
  const [hintInput, setHintInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [myGuess, setMyGuess] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [blockedNote, setBlockedNote] = useState<string | null>(null);
  /** The finished drawing, shown while the AI scores it. */
  const [judgedImage, setJudgedImage] = useState<string | null>(null);
  useEffect(() => { setJudgedImage(null); }, [roundNumber]);
  const canvasRef = useRef<DrawingCanvasRef>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const submittedRef = useRef(false);
  const guessRef = useRef<string | null>(null);
  guessRef.current = myGuess;
  const isDescriber = role === "describer";
  const partner = partnerName || t("game.partner");

  // Play word reveal sound when game starts
  useEffect(() => {
    if (phase === "describing" || phase === "drawing") playWordReveal();
  }, [phase]);

  useEffect(() => {
    if (phase === "drawing") { submittedRef.current = false; setSubmitting(false); }
  }, [phase]);

  // New round → clean slate.
  useEffect(() => {
    setMessages([]);
    setMyGuess(null);
    setHintInput("");
  }, [roundNumber]);

  // Hints are collected by the mounted app controller, including while this
  // screen's code is loading, so the first fast hint cannot be lost.
  useEffect(() => {
    setMessages(previous => {
      const known = new Set(previous.map(message => message.id));
      const incoming = receivedHints.filter(hint => !known.has(hint.id));
      return incoming.length ? [...previous, ...incoming.map(hint => ({ id: hint.id, text: hint.text, mine: !!hint.fromSelf }))] : previous;
    });
  }, [receivedHints]);

  // The server refused a hint that gave the word away: take it back off the screen.
  useEffect(() => {
    const onRejected = (data: { id: string; message?: string }) => {
      setMessages(previous => previous.filter(message => message.id !== data.id));
      playError();
      setShake(value => value + 1);
      setBlockedNote(data.message || t("game.hintBlocked"));
    };
    socket.on("hint_rejected", onRejected);
    return () => { socket.off("hint_rejected", onRejected); };
  }, [t]);

  const canHint = isDescriber && (phase === "describing" || phase === "watch_drawing");

  function sendHint() {
    const text = hintInput.trim();
    if (!text || !code || !canHint) return;
    if (word && hintRevealsWord(text, word)) {
      playError();
      setShake(value => value + 1);
      setBlockedNote(t("game.hintBlocked"));
      return;
    }
    playSend();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    socket.emit("send_hint", { code, text, id });
    setMessages(prev => [...prev, { id, text, mine: true }]);
    setHintInput("");
    inputRef.current?.focus();
  }

  useEffect(() => {
    if (!blockedNote) return;
    const timer = window.setTimeout(() => setBlockedNote(null), 2600);
    return () => window.clearTimeout(timer);
  }, [blockedNote, shake]);

  function applyReadyHint(option: HintOptionView) {
    if (!canHint || option.used) return;
    if (!spendTokens(option.cost)) {
      playError();
      toast.error(t("game.notEnoughTokens"), canBuyTokens() ? { action: { label: t("shop.buy"), onClick: openTokenShop } } : undefined);
      return;
    }
    playSuccess();
    socket.emit("use_hint_option", { code, optionId: option.id });
  }

  function chooseGuess(option: string) {
    if (submittedRef.current) return;
    playTap();
    setMyGuess(option);
    guessRef.current = option;
    socket.emit("submit_guess", { code, guess: option });
    // Picking an answer ends the turn: show the tap for a moment, then send the drawing.
    window.setTimeout(() => { void submitDrawing(); }, 350);
  }

  function sendLive(op: LiveOp) {
    if (code && !submittedRef.current) socket.emit("live_stroke", op);
  }

  async function submitDrawing() {
    if (!canvasRef.current || !code || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    playTap();
    const imageData = canvasRef.current.getImageData();
    setJudgedImage(imageData);
    const replay = canvasRef.current.getStrokes();
    const assessment = await assessDrawing(imageData, word || "");
    socket.emit("submit_drawing", {
      code,
      imageData,
      strokes: replay.strokes,
      aspect: replay.aspect,
      score: assessment.score,
      comment: assessment.comment,
      guess: guessRef.current || undefined,
    });
  }

  useEffect(() => {
    const timeUp = () => { if (phase === "drawing") void submitDrawing(); };
    socket.on("drawing_time_up", timeUp);
    return () => { socket.off("drawing_time_up", timeUp); };
  }, [phase, code, word]);

  function handleDescriptionDone() {
    if (!code) return;
    socket.emit("description_done", { code });
  }

  const reportButton = onReport ? (
    <IconButton label={t("report.do")} onClick={() => { playTap(); onReport(); }} className="text-cc-red">
      <Flag className="size-[18px]" aria-hidden />
    </IconButton>
  ) : null;

  const tokenBadge = (
    <div className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-cc-hairline bg-cc-surface-2 pl-1.5 pr-3" aria-label={`${tokens}`}>
      <CoinIcon size={22} />
      <span className="text-[14px] font-bold tabular-nums text-cc-gold">{tokens}</span>
    </div>
  );

  // ═══════════════════════════════════════════
  // DESCRIBER — sees the drawing live, sends hints, sees the live guess
  // ═══════════════════════════════════════════
  if (isDescriber && (phase === "describing" || phase === "watch_drawing")) {
    const sent = messages.filter(m => m.mine).slice().reverse();
    const drawingNow = phase === "watch_drawing";
    return (
      <Screen className={"cc-game phase-"+phase}>
        <header className="flex shrink-0 items-center gap-2.5 px-4 pt-3">
          <CountdownTimer key={`${phase}-${endsAt}`} endsAt={endsAt} duration={timeLimit} size="sm" onComplete={phase === "describing" ? handleDescriptionDone : undefined} onTick={playTick} />
          <div className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-cc-hairline bg-cc-surface-1 px-3 py-1.5">
            <span className="text-[26px] leading-none" aria-hidden>{wordEmoji || "🤫"}</span>
            <div className="min-w-0">
              <p className="text-[12px] font-bold leading-[15px] text-cc-ink">{t("game.roleDescribe")}</p>
              <p className="text-[10.5px] font-bold uppercase leading-[13px] tracking-[0.05em] text-cc-pink">{t("game.dontSay").replace(TRAILING_EMOJI, "")}</p>
              {/* Scenes can be a few words: wrap instead of cutting, the describer must see all of it. */}
              <h1 className={`line-clamp-2 font-display font-bold leading-tight text-cc-ink ${(word || "").length > 18 ? "text-[15px]" : "text-[18px]"}`}>{word || "???"}</h1>
            </div>
          </div>
          {tokenBadge}
          {reportButton}
        </header>

        {/* Before drawing: hints first. While drawing: live canvas + live guess */}
        <div className="relative flex min-h-0 flex-1 flex-col px-4 pt-3">
          {drawingNow ? (
            <>
              <LiveCanvas roundNumber={roundNumber} placeholder={t("game.partnerDrawingNow").replace("{name}", partner)} onSnapshot={setJudgedImage} />
              <div className="absolute left-6 top-5 flex max-w-[calc(100%-48px)] items-center gap-1.5 rounded-full border border-white/10 bg-black/70 px-3 py-1.5 text-[12px] backdrop-blur-sm" aria-live="polite">
                <span className="size-1.5 shrink-0 rounded-full bg-red-500 motion-safe:animate-pulse" aria-hidden />
                <span className="truncate text-white/60">{t("game.partnerGuess").replace("{name}", partner)}</span>
                <span key={partnerGuess} className={`cc-guess shrink-0 font-bold ${partnerGuess ? "text-cc-gold" : "text-white/55"}`}>{partnerGuess || t("game.noGuessYet")}</span>
              </div>
            </>
          ) : (
            <div className="studio-describe flex flex-1 flex-col items-center justify-center gap-4 rounded-[22px] border border-dashed border-white/12 px-6 text-center">
              <Muse mood="wait" className="studio-empty"/>
              <p className="text-[15px] font-medium leading-[21px] text-cc-ink-2">{t("game.hintFirst").replace("{name}", partner)}</p>
              <Button variant="gold" size="md" onClick={() => { playTap(); handleDescriptionDone(); }} icon={<Pencil className="size-4 shrink-0" aria-hidden />}>
                {t("game.startDrawingNow").replace("{name}", partner)}
              </Button>
            </div>
          )}
        </div>

        {/* Hints already sent */}
        {sent.length > 0 && (
          <div className="cc-scroll-x flex shrink-0 gap-1.5 px-4 pt-2.5">
            {sent.map(m => (
              <span key={m.id} className="shrink-0 whitespace-nowrap rounded-full bg-cc-pink/15 px-3 py-1.5 text-[12px] font-semibold text-cc-ink">{m.text}</span>
            ))}
          </div>
        )}

        {/* Ready hints (tokens) */}
        {hintOptions.some(option => !option.used) && (
          <div className="flex shrink-0 flex-wrap gap-1.5 px-4 pt-2">
            {hintOptions.filter(option => !option.used).map(option => (
              <button
                key={option.id}
                onClick={() => applyReadyHint(option)}
                className={`cc-press flex h-10 max-w-full min-w-0 items-center gap-1.5 rounded-full border pl-3 pr-1.5 text-[13px] font-semibold ${
                  tokens >= option.cost ? "border-cc-gold/30 bg-cc-gold/[0.08] text-cc-ink" : "border-cc-hairline bg-cc-surface-1 text-cc-ink-3"
                }`}
              >
                {option.kind === "ai" && <Sparkles className="size-3.5 shrink-0 text-cc-gold" aria-hidden />}
                <span className="truncate">{option.label}</span>
                <span className="flex items-center gap-1 rounded-full bg-black/30 py-0.5 pl-0.5 pr-2 font-bold text-cc-gold"><Coin size={16} />{option.cost}</span>
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <motion.div key={shake} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.35 }} className="shrink-0 px-4 pb-4 pt-2.5">
          {blockedNote && <p className="mb-1.5 px-1 text-[12px] font-semibold text-cc-red" role="alert">{blockedNote}</p>}
          <div className={`hint-field flex items-center gap-2 rounded-2xl border bg-cc-surface-2 py-1.5 pl-4 pr-1.5 ${blockedNote ? "border-cc-red/50" : "border-cc-hairline"}`}>
            <input
              ref={inputRef}
              type="text"
              placeholder={t("game.typeHint")}
              aria-label={t("game.typeHint")}
              maxLength={MAX_HINT_LENGTH}
              value={hintInput}
              onChange={(e) => setHintInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sendHint(); } }}
              className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-cc-ink placeholder-white/30"
            />
            <button
              onClick={sendHint}
              disabled={!hintInput.trim()}
              aria-label={t("game.sendHint")}
              className="cc-press flex size-11 shrink-0 items-center justify-center rounded-xl studio-send bg-cc-gold text-[color:var(--ink)] disabled:opacity-30"
            >
              <SendHorizontal className="size-[18px]" aria-hidden />
            </button>
          </div>
        </motion.div>
      </Screen>
    );
  }

  // ═══════════════════════════════════════════
  // DRAWER — draws AND guesses from the buttons
  // ═══════════════════════════════════════════
  if (phase === "drawing") {
    const latest = messages.filter(m => !m.mine).slice().reverse();
    return (
      <Screen className={"cc-game phase-"+phase}>
        <header className="flex shrink-0 items-center gap-2.5 px-4 pt-3">
          <CountdownTimer key={`${phase}-${endsAt}`} endsAt={endsAt} duration={timeLimit} size="sm" onComplete={submitDrawing} onTick={playTick} />
          <div className="min-w-0 flex-1 text-center">
            <h2 className="truncate font-display text-[17px] font-bold leading-tight">{t("game.roleDraw")}</h2>
            <p className="truncate text-[12px] text-cc-ink-3">{t("game.drawAndGuess")}</p>
          </div>
          {reportButton}
          <Button size="md" onClick={submitDrawing} disabled={submitting} className="shrink-0 px-4" trailingIcon={<Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />}>
            {submitting ? t("game.sending") : t("game.done")}
          </Button>
        </header>

        {/* Hints from the partner (newest first) */}
        <div className="clues cc-scroll-x flex min-h-[44px] shrink-0 items-center gap-1.5 px-4 pt-2" aria-live="polite">
          {latest.length === 0 ? (
            <span className="flex items-center gap-1.5 text-[13px] text-cc-ink-3"><MessageCircle className="size-4" aria-hidden />{t("game.waitHints")}</span>
          ) : latest.map((m, index) => (
            <motion.span
              key={m.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold ${index === 0 ? "bg-cc-pink text-[color:var(--ink)]" : "bg-cc-surface-2 text-cc-ink-2"}`}
            >
              {m.text}
            </motion.span>
          ))}
        </div>

        <main className="flex min-h-0 flex-1 flex-col px-4 py-2">

          <DrawingCanvas ref={canvasRef} disabled={submitting} onLive={sendLive} />
        </main>

        {guessOptions.length > 0 && (
          <div className="shrink-0 px-4 pb-4">
            <p className="mb-1.5 text-center text-[12px] text-cc-ink-3">{t("game.guessTitle")}</p>
            <div className="cc-options grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("game.guessTitle")}>
              {guessOptions.map(option => {
                const selected = myGuess === option;
                return (
                  <button
                    key={option}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => chooseGuess(option)}
                    disabled={submitting}
                    className={`cc-press flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border px-2 py-1.5 text-center text-[14px] font-semibold leading-tight transition-colors ${
                      selected ? "border-cc-gold bg-cc-gold text-[color:var(--ink)]" : "border-cc-hairline bg-cc-surface-1 text-cc-ink"
                    }`}
                  >
                    {selected && <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />}
                    <span className="line-clamp-2">{option}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Screen>
    );
  }

  // Drawer before the canvas opens: read the first hints
  if (phase === "watch_drawing" || phase === "describing") {
    return (
      <Screen className={"cc-game phase-"+phase}>
        <header className="flex shrink-0 items-center gap-3 px-4 pt-3">
          <CountdownTimer key={endsAt} endsAt={endsAt} duration={timeLimit} size="sm" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[18px] font-bold leading-tight">{t("game.roleDraw")}</h2>
            <p className="text-[13px] leading-tight text-cc-ink-3">{t("game.readHints")} · {t("game.canvasSoon")}</p>
          </div>
          {reportButton}
        </header>
        <div className="studio-chat cc-scroll flex min-h-0 flex-1 flex-col gap-2 px-4 py-5">
          <Muse className="studio-empty self-center" mood="wait"/>
          {messages.map((m, index) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`max-w-[88%] self-start rounded-[20px] rounded-tl-md px-4 py-3 text-[16px] font-semibold ${index === messages.length - 1 ? "bg-cc-pink text-[color:var(--ink)]" : "bg-cc-surface-2 text-cc-ink"}`}
            >
              {m.text}
            </motion.div>
          ))}
          {/* The partner (or the AI) is still writing: keep the screen alive between hints. */}
          <div className="flex items-center gap-2.5 self-start" aria-live="polite">
            <span className="flex items-center gap-1 rounded-[20px] rounded-tl-md bg-cc-surface-2 px-4 py-3.5" aria-hidden>
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="size-1.5 rounded-full bg-white/60"
                  animate={{ opacity: [0.25, 1, 0.25] }}
                  transition={{ duration: 1.1, delay: i * 0.18, repeat: Infinity }}
                />
              ))}
            </span>
            <span className="text-[13px] font-medium text-cc-ink-3">{t("game.typing").replace("{name}", partner)}</span>
          </div>
          {messages.length === 0 && (
            <p className="mt-2 text-[15px] leading-snug text-cc-ink-3">{t("game.readHintsSub").replace("{name}", partner)}</p>
          )}
        </div>
      </Screen>
    );
  }

  // ═══════════════════════════════════════════
  // GENERATING PHASE
  // ═══════════════════════════════════════════
  if (phase === "generating") {
    // The describer knows the word and watched the partner draw; the artist only learns the word on the result.
    return <JudgingView image={judgedImage} word={isDescriber ? word || undefined : undefined} artist={isDescriber ? partner : undefined} />;
  }

  // ═══════════════════════════════════════════
  // DEFAULT - Waiting for game start
  // ═══════════════════════════════════════════
  return (
    <Screen className="items-center justify-center">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center" role="status">
        <Muse mood="play" className="studio-empty mx-auto"/>
        <div className="mb-5 flex justify-center gap-2" aria-hidden>
          {[0, 1, 2].map(i => (
            <motion.div key={i} animate={{ scale: [1, 1.4, 1] }} transition={{ duration: 1.2, delay: i * 0.2, repeat: Infinity }} className="size-2.5 rounded-full bg-cc-pink" />
          ))}
        </div>
        <h2 className="mb-1.5 font-display text-[22px] font-bold">{t("game.starting")}</h2>
        <p className="text-[15px] text-cc-ink-3">{t("game.getReady")}</p>
      </motion.div>
    </Screen>
  );
}
