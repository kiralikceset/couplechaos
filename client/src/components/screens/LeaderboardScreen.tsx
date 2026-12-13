/**
 * Today's daily-challenge leaderboard. Scores come from the AI judge on the server.
 */
import { useEffect, useState } from "react";
import socket from "@/lib/socket";
import { useLocale } from "@/contexts/LocaleContext";
import { getProfile } from "@/lib/gameData";
import { playTap } from "@/lib/sounds";
import { CalendarDays, CloudOff, Heart, Target, Trophy } from "lucide-react";
import { Button, Card, Screen, ScreenHeader } from "@/components/ui/cc";

interface Entry {
  rank: number;
  names: string;
  avatars: string;
  score: number;
  correct: boolean;
  solo: boolean;
}

interface Props {
  onBack: () => void;
  onPlayDaily: () => void;
}

const PICTO = new RegExp("\\p{Extended_Pictographic}", "u");

/** Two partners' avatars share one circle: smaller emoji when there are two. */
function avatarSize(avatars: string, first: boolean): string {
  const count = Array.from(avatars || "😎").filter((ch) => PICTO.test(ch)).length;
  if (count > 1) return first ? "text-[22px]" : "text-[17px]";
  return first ? "text-[30px]" : "text-[22px]";
}

const MEDAL_COLORS = ["#FBBF24", "#CBD5E1", "#F59E0B99"];

export default function LeaderboardScreen({ onBack, onPlayDaily }: Props) {
  const { t } = useLocale();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const me = getProfile().username.trim();

  useEffect(() => {
    const base = socket.baseUrl;
    if (!base) {
      setFailed(true);
      return;
    }
    const controller = new AbortController();
    fetch(`${base}/api/leaderboard`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: { entries?: Entry[]; total?: number }) => {
        setEntries(Array.isArray(data.entries) ? data.entries : []);
        setTotal(Number(data.total) || 0);
      })
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const isMine = (entry: Entry) => Boolean(me) && entry.names.split(" & ").includes(me);
  const podium = entries ? entries.filter((entry) => entry.rank <= 3) : [];
  const rest = entries ? entries.filter((entry) => entry.rank > 3) : [];
  // Podium order: 2nd, 1st, 3rd.
  const podiumOrder = [2, 1, 3].map((rank) => podium.find((entry) => entry.rank === rank)).filter(Boolean) as Entry[];

  return (
    <Screen className="cc-leaderboard">
      <ScreenHeader onBack={() => { playTap(); onBack(); }} backLabel={t("common.back")} title={t("board.title")} />
      <p className="shrink-0 px-6 text-center text-[13px] leading-[18px] text-cc-ink-3">{t("board.sub")}</p>

      <main className="flex min-h-0 flex-1 flex-col px-5 pt-4">
        {failed ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-cc-surface-2 text-cc-ink-3"><CloudOff className="size-6" aria-hidden /></span>
            <p className="text-[15px] text-cc-ink-2">{t("board.error")}</p>
          </div>
        ) : entries === null ? (
          <div className="space-y-2" aria-busy="true">
            <div className="h-44 rounded-[22px] bg-cc-surface-1 motion-safe:animate-pulse" />
            {[0, 1, 2].map((index) => <div key={index} className="h-14 rounded-2xl bg-cc-surface-1 motion-safe:animate-pulse" />)}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-cc-surface-2 text-cc-gold"><Trophy className="size-6" aria-hidden /></span>
            <p className="max-w-[260px] text-[15px] text-cc-ink-2">{t("board.empty")}</p>
          </div>
        ) : (
          <>
            {/* Top three */}
            <ol className="cc-podium grid shrink-0 grid-cols-3 items-end gap-2" aria-label="Top 3">
              {podiumOrder.map((entry) => {
                const mine = isMine(entry);
                const first = entry.rank === 1;
                return (
                  <li key={`${entry.rank}-${entry.names}`} className="flex min-w-0 flex-col items-center text-center">
                    <span className={`flex items-center justify-center whitespace-nowrap rounded-full bg-cc-surface-2 leading-none tracking-[-0.12em] ${first ? "size-16" : "size-12"} ${avatarSize(entry.avatars, first)}`} style={{ boxShadow: `inset 0 0 0 2px ${MEDAL_COLORS[entry.rank - 1]}` }} aria-hidden>
                      {entry.avatars || "😎"}
                    </span>
                    <p className={`mt-1.5 line-clamp-2 w-full text-[12px] font-semibold leading-[14px] ${mine ? "text-cc-gold" : "text-cc-ink"}`}>
                      {entry.names}{mine ? ` · ${t("board.you")}` : ""}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-cc-ink-3">
                      {entry.solo ? t("board.solo") : <Heart className="size-3 fill-cc-pink text-cc-pink" aria-hidden />}
                      {entry.correct && <Target className="size-3 text-cc-green" aria-label="✓" />}
                    </p>
                    <div
                      className={`mt-1.5 flex w-full flex-col items-center justify-start rounded-t-[16px] border border-b-0 border-cc-hairline bg-cc-surface-1 pt-2 ${first ? "h-[84px]" : entry.rank === 2 ? "h-[66px]" : "h-[54px]"}`}
                    >
                      <span className="font-display text-[22px] font-bold leading-6 tabular-nums text-cc-gold">{entry.score}</span>
                      <span className="text-[11px] font-bold tabular-nums" style={{ color: MEDAL_COLORS[entry.rank - 1] }}>#{entry.rank}</span>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Everyone else */}
            <Card className="-mt-px min-h-0 flex-1 overflow-hidden rounded-t-none">
              <ol className="cc-scroll h-full divide-y divide-cc-hairline" start={4}>
                {rest.map((entry) => {
                  const mine = isMine(entry);
                  return (
                    <li key={`${entry.rank}-${entry.names}`} className={`flex min-h-[52px] items-center gap-3 px-4 py-2 ${mine ? "bg-cc-gold/10" : ""}`}>
                      <span className="w-6 shrink-0 text-center font-display text-[14px] font-bold tabular-nums text-cc-ink-3">{entry.rank}</span>
                      <span className="w-10 shrink-0 whitespace-nowrap text-center text-[18px] leading-none tracking-[-0.12em]" aria-hidden>{entry.avatars || "😎"}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold">{entry.names}{mine ? ` · ${t("board.you")}` : ""}</p>
                        <p className="flex items-center gap-1 text-[11px] text-cc-ink-3">
                          {entry.solo ? t("board.solo") : <Heart className="size-3 fill-cc-pink text-cc-pink" aria-hidden />}
                          {entry.correct && <Target className="size-3 text-cc-green" aria-label="✓" />}
                        </p>
                      </div>
                      <span className="font-display text-[17px] font-bold tabular-nums text-cc-gold">{entry.score}</span>
                    </li>
                  );
                })}
                {total > entries.length && <li className="py-3 text-center text-[12px] text-cc-ink-3">+{total - entries.length}</li>}
              </ol>
            </Card>
          </>
        )}
      </main>

      <footer className="shrink-0 px-5 pb-4 pt-3">
        <Button variant="gold" onClick={() => { playTap(); onPlayDaily(); }} className="w-full" icon={<CalendarDays className="size-[18px] shrink-0" aria-hidden />}>
          {t("board.play")}
        </Button>
      </footer>
    </Screen>
  );
}
