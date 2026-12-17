import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Flag, Radio, SendHorizontal } from "lucide-react";
import socket from "@/lib/socket";
import { useLocale } from "@/contexts/LocaleContext";
import { playSend, playTick, playSuccess, playTap } from "@/lib/sounds";
import type { GamePhase } from "@/pages/GameApp";
import CountdownTimer from "@/components/game/CountdownTimer";
import DrawingCanvas, { type DrawingCanvasRef, type LiveOp } from "@/components/game/DrawingCanvas";
import LiveCanvas from "@/components/game/LiveCanvas";
import JudgingView from "@/components/game/JudgingView";
import { assessDrawing } from "@/lib/drawingScore";
import { IconButton, Screen } from "@/components/ui/cc";
import { BET_ROUNDS } from "@/lib/bets";

export interface Guess {
  round: number;
  index: number;
  guess: string;
  correct: boolean;
}

interface Props {
  phase: GamePhase;
  role: string | null;
  word: string | null;
  timeLimit: number;
  endsAt?: number;
  roundNumber: number;
  guesses: Guess[];
  code: string | null;
  partnerName?: string | null;
  onReport?: () => void;
}

export default function GameScreen({
  phase, role, word, timeLimit, endsAt, roundNumber, guesses, code, partnerName, onReport,
}: Props) {
  const { t } = useLocale();
  const drawing = role === "drawer" && phase === "drawing";
  const watching = role === "guesser" && phase === "watch_drawing";
  const partner = partnerName || t("game.partner");
  const [text, setText] = useState("");
  const [closed, setClosed] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const canvas = useRef<DrawingCanvasRef>(null);
  const submitted = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const chat = useRef<HTMLDivElement>(null);
  const solved = guesses.at(-1)?.correct === true;

  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
    if (solved) {
      input.current?.blur();
      playSuccess();
    }
  }, [guesses, solved]);

  useEffect(() => {
    // The server alone closes a round. Keep the drawing mounted until its final
    // bitmap is captured, even if the answer and timeout happen at the same time.
    const finish = async ({ round }: { round: number }) => {
      if (round !== roundNumber || !drawing || !code || !canvas.current || submitted.current) return;
      submitted.current = true;
      setClosed(true);
      const imageData = canvas.current.getImageData();
      const replay = canvas.current.getStrokes();
      setImage(imageData);
      const assessment = await assessDrawing(imageData, word || "");
      socket.emit("submit_drawing", {
        code, round, imageData, strokes: replay.strokes, aspect: replay.aspect,
        score: assessment.score, comment: assessment.comment,
      });
    };
    const close = ({ round }: { round: number }) => {
      if (round === roundNumber) {
        setClosed(true);
        input.current?.blur();
      }
    };
    socket.on("drawing_time_up", finish);
    socket.on("guess_closed", close);
    return () => {
      socket.off("drawing_time_up", finish);
      socket.off("guess_closed", close);
    };
  }, [drawing, code, roundNumber, word]);

  function sendLive(op: LiveOp) {
    if (code && !submitted.current) socket.emit("live_stroke", { ...op, round: roundNumber });
  }
  function send(event: FormEvent) {
    event.preventDefault();
    const guess = text.trim();
    if (!watching || closed || solved || !guess || !code) return;
    socket.emit("submit_guess", { code, round: roundNumber, guess });
    playSend();
    setText("");
    input.current?.focus();
  }

  if (phase === "generating") return <JudgingView image={image} />;
  if (!drawing && !watching) return <Screen className="items-center justify-center"><h2>{t("game.starting")}</h2></Screen>;
  return (
    <Screen className="cc-game classic">
      <header className="classic-bar">
        <CountdownTimer duration={timeLimit} endsAt={endsAt} size="sm" onTick={playTick} />
        <div className="min-w-0">
          <p>{t("classic.round").replace("{n}", String((roundNumber - 1) % BET_ROUNDS + 1))}
            {" · "}{t(drawing ? "classic.draw" : "classic.guess")}</p>
          <h2>{drawing ? word : t("classic.drawing").replace("{name}", partner)}</h2>
        </div>
        {onReport ? (
          <IconButton label={t("report.do")} onClick={() => { playTap(); onReport(); }}><Flag /></IconButton>
        ) : <span><Radio size={16} />{t("classic.live")}</span>}
      </header>
      <main className="flex flex-1 min-h-0 flex-col gap-2 px-4">
        {drawing ? (
          <DrawingCanvas ref={canvas} disabled={closed || solved} onLive={sendLive} />
        ) : (
          <LiveCanvas roundNumber={roundNumber} placeholder={t("classic.wait")} onSnapshot={setImage} />
        )}
      </main>
      <footer className="classic-chat">
        <p>{drawing ? t("classic.their").replace("{name}", partner) : t("classic.mine")}</p>
        <div ref={chat} role="log" aria-live="polite" className="bubbles cc-scroll">
          {!guesses.length && <span>{t(drawing ? "classic.waitGuess" : "classic.type")}</span>}
          {guesses.map(g => <div key={g.index} data-mine={watching} data-correct={g.correct}>
            {g.correct && <Check size={16} aria-label={t("result.guessCorrect")} />}{g.guess}
          </div>)}
        </div>
        {watching && (
          <form onSubmit={send}>
            <input ref={input} autoComplete="off" autoCorrect="off" enterKeyHint="send" maxLength={80}
              placeholder={t("classic.type")} aria-label={t("classic.type")} value={text}
              onChange={e => setText(e.target.value)} disabled={closed || solved} />
            <button aria-label={t("classic.send")} type="submit" className="cc-e2"
              disabled={!text.trim() || closed || solved} onPointerDown={e => e.preventDefault()}>
              <SendHorizontal size={21} />
            </button>
          </form>
        )}
      </footer>
    </Screen>
  );
}
