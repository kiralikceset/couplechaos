/**
 * DESIGN: Electric Pulse - Connect Screen
 * Create or join room with energetic UI, code input, playful messages
 * Mobile-first with thumb-friendly buttons
 * i18n + sound effects integrated
 */

import { useEffect, useRef, useState } from "react";
import { canPlayFree, isCategoryLocked, isPremiumUser } from "@/lib/premium";
import { m as motion, AnimatePresence } from "framer-motion";
import socket from "@/lib/socket";
import { getProfile } from "@/lib/gameData";
import { useLocale } from "@/contexts/LocaleContext";
import { CATEGORIES, getCategorySamples, getCategoryWordCount, normalizeCategory } from "@/lib/wordPool";
import { getLocale } from "@/lib/i18n";
import { saveProfile } from "@/lib/gameData";
import { playTap, playSend } from "@/lib/sounds";
import { requestNotificationPermission } from "@/lib/notifications";
import { toast } from "sonner";
import { BETS, NO_BET } from "@/lib/bets";
import { CUSTOM_WORD_MAX, addCustomWord, getCustomWords, removeCustomWord, type AddResult } from "@/lib/customWords";

/** Custom words need a few to be fun: with fewer the picker opens the editor instead of starting. */
const CUSTOM_MIN_WORDS = 3;

interface Props {
  onBack: () => void;
  onProfile: () => void;
  selectedCategory?: string | null;
  mode?: "classic" | "co-draw";
  onSelectCategory?: (category: string) => void;
  /** Opened from "play with AI": one start button, no rooms. */
  solo?: boolean;
  /** Free games for today are used up: show Premium. Joining a partner's room is always allowed. */
  onNeedPremium?: () => void;
  /** A locked Premium pack or bet was tapped: open the Premium screen. */
  onLockedPack?: () => void;
  /** Pre-game bet id ("" = no bet), picked by the host and shown to both partners on the result. */
  bet?: string;
  onSelectBet?: (bet: string) => void;
}

const CATEGORY_CHIPS = CATEGORIES.map(({ id, emoji, premium }) => ({ id, emoji, premium }));

/** One short example scene that fits a half-width card without being cut ("Pillow fight"). */
// A taste of the theme: as many short sample words as fit one line on a half-width card.
function shortSamples(scenes: string[], budget = 18): string {
  const picked: string[] = [];
  let used = 0;
  for (const scene of [...scenes].sort((a, b) => a.length - b.length)) {
    const cost = scene.length + (picked.length ? 2 : 0);
    if (used + cost > budget) break;
    picked.push(scene);
    used += cost;
    if (picked.length === 3) break;
  }
  return picked.length ? `${picked.join(", ")}…` : scenes[0] || "";
}

export default function ConnectScreen({ onBack, onProfile, selectedCategory, mode: gameMode = "classic", onSelectCategory, solo = false, onNeedPremium, onLockedPack, bet = NO_BET, onSelectBet }: Props) {
  const outOfFreeGames = () => {
    if (canPlayFree()) return false;
    playTap();
    onNeedPremium?.();
    return true;
  };
  const isDaily = selectedCategory === "daily_challenge" && gameMode === "classic";
  const { t, locale } = useLocale();
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState<"choose" | "join" | "searching">("choose");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [gender, setGender] = useState<"f" | "m" | undefined>(getProfile().gender);
  const [adult, setAdult] = useState(() => { try { return localStorage.getItem("cc_adult_ok") === "1"; } catch { return false; } });
  const [searchSeconds, setSearchSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [transport, setTransport] = useState(socket.transport);
  const profile = getProfile();
  const [customWords, setCustomWords] = useState<string[]>(getCustomWords);
  const [ownOpen, setOwnOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);
  const [ownDraft, setOwnDraft] = useState("");
  const [ownError, setOwnError] = useState("");
  const category = normalizeCategory(selectedCategory);

  function addOwnWord() {
    const result: AddResult = addCustomWord(ownDraft);
    if (result === "ok") {
      playTap();
      setOwnDraft("");
      setOwnError("");
      setCustomWords(getCustomWords());
    } else {
      setOwnError(t(`own.err.${result}`));
    }
  }

  function pickCategory(id: string) {
    playTap();
    if (isCategoryLocked(id)) {
      onLockedPack?.();
      return;
    }
    onSelectCategory?.(id);
    if (id === "custom" && customWords.length < CUSTOM_MIN_WORDS) setOwnOpen(true);
  }

  function pickBet(id: string, premium: boolean) {
    playTap();
    if (premium && isCategoryLocked("custom")) {
      setBetOpen(false);
      onLockedPack?.();
      return;
    }
    onSelectBet?.(id);
    setBetOpen(false);
  }

  // Random match only shows when the server has it switched on.
  const [randomEnabled, setRandomEnabled] = useState(false);
  useEffect(() => {
    const base = socket.baseUrl;
    if (!base) return;
    const controller = new AbortController();
    fetch(`${base}/api/health`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data: { features?: { randomMatch?: boolean } }) => setRandomEnabled(Boolean(data?.features?.randomMatch)))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const canRandom = randomEnabled && !solo && !isDaily && gameMode === "classic" && transport === "online";
  const canSolo = transport === "online" && gameMode === "classic" && (solo || isDaily);

  // Random match: listen for the queue, count the seconds.
  useEffect(() => {
    if (mode !== "searching") return;
    setSearchSeconds(0);
    const started = Date.now();
    const timer = window.setInterval(() => setSearchSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    const onTimeout = () => {
      setMode("choose");
      toast(t("match.timeout"));
    };
    const onError = () => setMode("choose");
    socket.on("match_timeout", onTimeout);
    socket.on("join_error", onError);
    return () => {
      window.clearInterval(timer);
      socket.off("match_timeout", onTimeout);
      socket.off("join_error", onError);
    };
  }, [mode, t]);

  // Leaving the screen while searching = leave the queue.
  useEffect(() => () => { if (searchingRef.current) socket.emit("cancel_match", {}); }, []);


  useEffect(() => {
    const handleTransport = ({ transport: nextTransport }: { transport: typeof socket.transport }) => {
      setTransport(nextTransport);
    };
    const handleSuccess = () => setSubmitting(false);
    const handleError = ({ message }: { message?: string }) => {
      setSubmitting(false);
      toast.error(message || t("connect.error"));
    };
    const handleConnectError = ({ message }: { message?: string }) => {
      setSubmitting((wasSubmitting) => {
        if (wasSubmitting) toast.error(message || t("connect.error"));
        return false;
      });
    };
    socket.on("transport_changed", handleTransport);
    socket.on("room_created", handleSuccess);
    socket.on("room_joined", handleSuccess);
    socket.on("join_error", handleError);
    socket.on("protocol_error", handleError);
    socket.on("connect_error", handleConnectError);
    setTransport(socket.transport);
    socket.connect();
    return () => {
      socket.off("transport_changed", handleTransport);
      socket.off("room_created", handleSuccess);
      socket.off("room_joined", handleSuccess);
      socket.off("join_error", handleError);
      socket.off("protocol_error", handleError);
      socket.off("connect_error", handleConnectError);
    };
  }, [t]);

  function handleCreate() {
    if (submitting || outOfFreeGames()) return;
    playTap();
    if (isCategoryLocked(category)) {
      onLockedPack?.();
      return;
    }
    if (category === "custom" && customWords.length < CUSTOM_MIN_WORDS) {
      setOwnOpen(true);
      return;
    }
    setSubmitting(true);
    socket.emit("create_room", {
      username: profile.username || "Player",
      avatar: profile.avatar,
      mode: gameMode,
      category: selectedCategory || "mixed",
      customWords: category === "custom" ? customWords : undefined,
      bet: solo || !bet ? undefined : bet,
      locale: getLocale(),
      premium: isPremiumUser(),
    });
    void requestNotificationPermission();
  }

  const searchingRef = useRef(false);
  searchingRef.current = mode === "searching";

  function sendFindMatch() {
    socket.emit("find_match", {
      username: profile.username || "Player",
      avatar: profile.avatar,
      mode: gameMode,
      category: selectedCategory || "mixed",
      locale: getLocale(),
      gender,
      adult,
      premium: isPremiumUser(),
    });
  }

  function startMatch() {
    if (!gender || !adult || outOfFreeGames()) return;
    playTap();
    try { localStorage.setItem("cc_adult_ok", "1"); } catch {}
    if (profile.gender !== gender) saveProfile({ ...getProfile(), gender });
    setRulesOpen(false);
    setMode("searching");
    sendFindMatch();
    void requestNotificationPermission();
  }

  function cancelMatch() {
    playTap();
    socket.emit("cancel_match", {});
    setMode("choose");
  }

  function handleSolo() {
    if (submitting || outOfFreeGames()) return;
    playTap();
    if (isCategoryLocked(category)) {
      onLockedPack?.();
      return;
    }
    if (category === "custom" && customWords.length < CUSTOM_MIN_WORDS) {
      setOwnOpen(true);
      return;
    }
    setSubmitting(true);
    socket.emit("start_solo", {
      username: profile.username || "Player",
      avatar: profile.avatar,
      category: selectedCategory || "mixed",
      customWords: category === "custom" ? customWords : undefined,
      locale: getLocale(),
      premium: isPremiumUser(),
    });
  }

  function handleJoin() {
    if (joinCode.trim().length !== 6 || submitting) return;
    playSend();
    setSubmitting(true);
    socket.emit("join_room", {
      code: joinCode.trim().toUpperCase(),
      username: profile.username || "Player",
      avatar: profile.avatar,
      locale: getLocale(),
      mode: "classic",
      category: selectedCategory || "mixed",
      premium: isPremiumUser(),
    });
    void requestNotificationPermission();
  }

  return (
    <div className="cc-sketchbook relative flex flex-col h-[100dvh] w-full bg-[#07060A] overflow-hidden">

      {/* Header */}
      <header className="relative z-10 pt-10 px-6 flex items-center justify-between">
        <button
          onClick={() => { playTap(); onBack(); }}
          aria-label={t("common.back")}
          className="size-10 rounded-full bg-[#17141D] flex items-center justify-center active:scale-90 transition-transform"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-white/60">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <p className="font-display text-base font-bold text-white">
          {isDaily ? `📅 ${t("home.dailyChallenge")}` : solo ? `🤖 ${t("home.solo")}` : gameMode === "co-draw" ? `🖌️ ${t("home.coDraw")}` : `🎨 ${t("home.classic")}`}
        </p>
        <button
          onClick={() => { playTap(); onProfile(); }}
          className="flex items-center gap-2 px-3 py-2 rounded-full bg-[#17141D] active:scale-95 transition-transform"
        >
          <span className="text-lg">{profile.avatar || "😎"}</span>
          <span className="text-xs font-medium text-white/50 max-w-[80px] truncate">{profile.username || "Player"}</span>
        </button>
      </header>

      {/* Content */}
      <main className={`relative z-10 flex-1 flex flex-col px-6 overflow-y-auto ${mode === "choose" ? "justify-start pt-6" : "justify-center"}`}>
        <AnimatePresence mode="wait">
          {mode === "searching" ? (
            <motion.div key="searching" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center text-center gap-4 py-10">
              <div className="relative size-28 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-amber-400/40 animate-ping" />
                <span className="absolute inset-3 rounded-full border-2 border-amber-400/60" />
                <span className="text-5xl">🎲</span>
              </div>
              <h2 className="font-display text-xl font-black text-white">{t("match.searching")}</h2>
              <p className="text-white/45 text-sm">{t("match.searchingSub")}</p>
              <p className="text-white/55 text-xs tabular-nums">{searchSeconds}s</p>
              <button onClick={cancelMatch} className="mt-2 px-6 py-3 rounded-xl bg-white/[0.06] border border-white/[0.1] text-white/70 text-sm font-semibold">
                {t("match.cancel")}
              </button>
            </motion.div>
          ) : mode === "choose" ? (
            <motion.div
              key="choose"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-5"
            >
              {isDaily ? (
                <div className="flex items-center gap-3 p-4 rounded-2xl bg-[#17141D] border border-[#FBBF24]/30">
                  <span className="text-3xl">📅</span>
                  <p className="text-white/75 text-sm leading-snug">{t("connect.dailyInfo")}</p>
                </div>
              ) : (
                <div>
                  <h1 className="font-display text-[2rem] leading-[1.05] font-bold tracking-[-0.02em] text-white">{t("connect.pickTheme")}</h1>
                  <p className="mt-1.5 mb-5 text-sm text-[#8C8798]">{t("connect.pickThemeSub")}</p>
                  {/* Each theme says what it holds: name and a couple of example words. Compact, so all nine fit without scrolling. */}
                  <div role="radiogroup" aria-label={t("connect.pickTheme")}>
                  {[CATEGORY_CHIPS.filter((c) => !c.premium), CATEGORY_CHIPS.filter((c) => c.premium)].map((group, gi) => (
                  <div key={gi}>
                  {gi === 1 && group.length > 0 && (
                    <div className="mt-5 mb-2 flex items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-white">👑 {t("pack.groupTitle")}</h2>
                      {isCategoryLocked(group[0].id) && <span className="text-xs text-[#FBBF24]">{t("pack.groupLocked")}</span>}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {group.map(chip => {
                      const active = category === chip.id;
                      const mixed = chip.id === "mixed";
                      const custom = chip.id === "custom";
                      const locked = isCategoryLocked(chip.id);
                      const detail = mixed
                        ? `${t("cat.mixedDesc")} · ${getCategoryWordCount(chip.id)} ${t("cat.words")}`
                        : custom
                          ? (customWords.length ? t("own.chipDetail").replace("{n}", String(customWords.length)) : t("own.chipEmpty"))
                          : shortSamples(getCategorySamples(chip.id, locale, 100));
                      return (
                        <div key={chip.id} className={`flex gap-2 ${mixed || custom ? "col-span-2" : ""}`}>
                          <button
                            role="radio"
                            aria-checked={active}
                            aria-label={locked ? `${t(`cat.${chip.id}`)}, ${t("pack.lockedLabel")}` : undefined}
                            onClick={() => pickCategory(chip.id)}
                            className={`cc-press flex-1 min-w-0 flex items-center gap-3 text-left rounded-[18px] border-2 px-3 min-h-[64px] py-2 transition-colors ${
                              active ? "bg-[#FBBF24] border-[#FBBF24] text-[#07060A]" : "bg-[#17141D] border-[#17141D] text-[#F7F3FF]"
                            } ${locked ? "opacity-80" : ""}`}
                          >
                            <span className="relative text-[1.6rem] leading-none shrink-0" aria-hidden>
                              {chip.emoji}
                              {locked && <span className="absolute -bottom-1 -right-1.5 text-[0.75rem]">🔒</span>}
                            </span>
                            <span className="min-w-0">
                              <span className="block font-display text-[0.95rem] font-bold leading-tight truncate">{t(`cat.${chip.id}`)}</span>
                              <span className={`block mt-0.5 text-[0.72rem] leading-snug truncate ${active ? "text-[#07060A]/65" : "text-[#8C8798]"}`}>{detail}</span>
                            </span>
                          </button>
                          {custom && !locked && (
                            <button
                              onClick={() => { playTap(); setOwnOpen(true); }}
                              aria-label={t("own.edit")}
                              className="cc-press shrink-0 min-w-[56px] min-h-[64px] rounded-[18px] bg-[#17141D] text-xl"
                            >
                              ✏️
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  </div>
                  ))}
                  </div>

                  {/* Pre-game bet: the loser pays. Hidden against the AI. */}
                  {!solo && (
                    <div className="mt-5">
                      <h2 className="font-display text-base font-bold text-white">🎟️ {t("bet.title")}</h2>
                      <p className="mt-0.5 mb-2 text-xs text-[#8C8798]">{t("bet.sub")}</p>
                      <button
                        onClick={() => { playTap(); setBetOpen(true); }}
                        aria-haspopup="dialog"
                        className={`cc-press w-full flex items-center gap-3 min-h-[56px] px-4 rounded-[18px] border-2 text-left transition-colors ${bet ? "bg-[#FBBF24] border-[#FBBF24] text-[#07060A]" : "bg-[#17141D] border-[#17141D] text-[#F7F3FF]"}`}
                      >
                        <span className="text-xl" aria-hidden>{bet ? (BETS.find((c) => c.id === bet)?.emoji ?? "🎟️") : "🎟️"}</span>
                        <span className="flex-1 min-w-0 font-semibold truncate">{bet ? ((() => { const c = BETS.find((x) => x.id === bet); return c ? (c.owe[locale] || c.owe.en) : t("bet.none"); })()) : t("bet.none")}</span>
                        <span className={`text-sm ${bet ? "text-[#07060A]/70" : "text-[#8C8798]"}`}>{t("bet.change")} ›</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {transport !== "online" && transport !== "connecting" && (
                <p className={`text-xs font-medium ${transport === "offline" ? "text-red-400/70" : "text-amber-400/70"}`}>
                  {transport === "offline" ? t("connect.offlineMode") : t("connect.localMode")}
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="join"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="mb-4">
                <h2 className="font-display text-3xl font-black tracking-tight text-white mb-2">
                  {t("connect.enterCode")}
                </h2>
                <p className="text-white/40 text-sm">
                  {t("connect.askPartner")}
                </p>
              </div>

              {/* Code Input */}
              <div className="relative">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(event) => {
                    const value = event.currentTarget.value.replace(/[^a-z0-9]/gi, "").toUpperCase();
                    setJoinCode(value);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                  maxLength={6}
                  placeholder="• • • • • •"
                  className="w-full text-center font-display text-4xl font-bold tracking-[0.3em] tabular-nums bg-[#17141D] border-2 border-dashed border-[#2A2533] rounded-[24px] px-6 py-6 text-white placeholder-white/15 focus:outline-none focus:border-[#FF1A6C] transition-colors"
                  autoFocus
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                />
              </div>

              {/* Join Button */}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleJoin}
                disabled={joinCode.length !== 6 || submitting}
                className="cc-press w-full bg-[#FF1A6C] text-white font-bold text-lg py-5 rounded-2xl disabled:opacity-30"
              >
                {t("connect.joinGame")}
              </motion.button>

              {/* Back */}
              <button
                onClick={() => { playTap(); setMode("choose"); setJoinCode(""); }}
                className="w-full text-white/40 text-sm font-medium py-2 active:text-white/60"
              >
                {t("connect.backOptions")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Actions — at the bottom, where the thumb is */}
      {mode === "choose" && solo && (
        <footer className="relative z-10 px-6 pb-8 pt-3">
          <button
            onClick={handleSolo}
            disabled={submitting || !canSolo}
            className="cc-press w-full py-4 rounded-2xl bg-[#FBBF24] text-[#07060A] font-bold text-base active:scale-[0.98] transition-transform disabled:opacity-40"
          >
            {t("connect.soloStart")}
          </button>
        </footer>
      )}
      {mode === "choose" && !solo && (
        <footer className="relative z-10 px-6 pb-8 pt-3 flex flex-col gap-2">
          <button
            onClick={handleCreate}
            disabled={submitting}
            className="cc-press w-full py-4 rounded-2xl bg-[#FF1A6C] text-white font-bold text-base active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            ⚡ {t("connect.create")}
          </button>
          <div className={`grid gap-2 ${canRandom || canSolo ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              onClick={() => { playTap(); setMode("join"); }}
              className="py-3.5 rounded-2xl bg-[#17141D] text-white/85 text-sm font-semibold active:scale-[0.98] transition-transform"
            >
              🔗 {t("connect.joinShort")}
            </button>
            {canSolo && (
              <button
                onClick={handleSolo}
                disabled={submitting}
                className="py-3.5 rounded-2xl bg-[#17141D] border border-[#FBBF24]/40 text-[#FBBF24] text-sm font-semibold active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                {t("connect.withAi")}
              </button>
            )}
            {canRandom && (
              <button
                onClick={() => { playTap(); setRulesOpen(true); }}
                className="py-3.5 rounded-2xl bg-[#17141D] border border-[#FBBF24]/40 text-[#FBBF24] text-sm font-semibold active:scale-[0.98] transition-transform"
              >
                🎲 {t("match.button")}
              </button>
            )}
          </div>
        </footer>
      )}

      {/* "Our words" editor */}
      <AnimatePresence>
        {betOpen && (
          <motion.div
            key="bet"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-end"
            onClick={() => setBetOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t("bet.title")}
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-[#17141D] border-t border-white/10 p-6 pb-8"
            >
              <h3 className="font-display text-xl font-black text-white">🎟️ {t("bet.title")}</h3>
              <p className="mt-1 mb-4 text-white/60 text-sm leading-relaxed">{t("bet.sub")}</p>
              {[
                { title: "", cards: [{ id: NO_BET, emoji: "🚫", premium: false, label: t("bet.none") }, ...BETS.filter((c) => !c.premium).map((c) => ({ id: c.id, emoji: c.emoji, premium: false, label: c.owe[locale] || c.owe.en }))] },
                { title: t("pack.groupTitle"), cards: BETS.filter((c) => c.premium).map((c) => ({ id: c.id, emoji: c.emoji, premium: true, label: c.owe[locale] || c.owe.en })) },
              ].map((group) => {
                const groupLocked = group.title !== "" && isCategoryLocked("custom");
                return (
                  <div key={group.title || "free"} role="radiogroup" aria-label={group.title || t("bet.title")}>
                    {group.title && (
                      <div className="mt-5 mb-2 flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-bold text-white">👑 {group.title}</h4>
                        {groupLocked && <span className="text-xs text-[#FBBF24]">{t("pack.groupLocked")}</span>}
                      </div>
                    )}
                    <div className="flex flex-col gap-2">
                      {group.cards.map((card) => {
                        const active = bet === card.id;
                        return (
                          <button
                            key={card.id || "none"}
                            role="radio"
                            aria-checked={active}
                            aria-label={groupLocked ? `${card.label}, ${t("pack.lockedLabel")}` : undefined}
                            onClick={() => pickBet(card.id, card.premium)}
                            className={`cc-press flex items-center gap-3 min-h-[52px] px-4 rounded-2xl text-left font-semibold transition-colors ${
                              active ? "bg-[#FBBF24] text-[#07060A]" : "bg-[#07060A] text-[#F7F3FF]"
                            } ${groupLocked ? "opacity-75" : ""}`}
                          >
                            <span className="text-lg" aria-hidden>{card.emoji}</span>
                            <span className="flex-1 min-w-0">{card.label}</span>
                            {groupLocked && <span aria-hidden>🔒</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </motion.div>
        )}
        {ownOpen && (
          <motion.div
            key="own"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-end"
            onClick={() => setOwnOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t("own.title")}
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-h-[85dvh] flex flex-col rounded-t-3xl bg-[#17141D] border-t border-white/10 p-6 pb-8 gap-3"
            >
              <h3 className="font-display text-xl font-black text-white">💭 {t("own.title")}</h3>
              <p className="text-white/60 text-sm leading-relaxed">{t("own.sub")}</p>
              <form
                className="flex gap-2"
                onSubmit={(event) => { event.preventDefault(); addOwnWord(); }}
              >
                <input
                  value={ownDraft}
                  onChange={(event) => { setOwnDraft(event.currentTarget.value); setOwnError(""); }}
                  maxLength={30}
                  placeholder={t("own.placeholder")}
                  aria-label={t("own.placeholder")}
                  enterKeyHint="done"
                  autoComplete="off"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#07060A] border border-white/10 px-3 text-white placeholder-white/30 focus:outline-none focus:border-[#FBBF24]"
                />
                <button type="submit" className="cc-press min-h-[44px] px-4 rounded-xl bg-[#FBBF24] text-[#07060A] font-bold text-sm">{t("own.add")}</button>
              </form>
              <p className={`text-xs min-h-[1rem] ${ownError ? "text-red-300" : "text-[#8C8798]"}`} role="status">
                {ownError || t("own.count").replace("{n}", String(customWords.length)).replace("{max}", String(CUSTOM_WORD_MAX))}
              </p>
              <ul className="flex-1 overflow-y-auto flex flex-col gap-1.5">
                {customWords.length === 0 && <li className="text-sm text-[#8C8798]">{t("own.empty")}</li>}
                {customWords.map((word) => (
                  <li key={word} className="flex items-center justify-between gap-2 rounded-xl bg-[#07060A] pl-3">
                    <span className="min-w-0 truncate text-sm text-white">💭 {word}</span>
                    <button
                      onClick={() => { playTap(); removeCustomWord(word); setCustomWords(getCustomWords()); }}
                      aria-label={`${t("own.remove")}: ${word}`}
                      className="cc-press min-w-[44px] min-h-[44px] text-white/60 text-lg"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[#8C8798]">{customWords.length < CUSTOM_MIN_WORDS ? t("own.min") : ""}</p>
              <button onClick={() => { playTap(); setOwnOpen(false); }} className="cc-press w-full min-h-[48px] rounded-2xl bg-[#FF1A6C] text-white font-bold">
                {t("own.done")}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Random match rules: gender + 18+ */}
      <AnimatePresence>
        {rulesOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-end"
            onClick={() => setRulesOpen(false)}
          >
            <motion.div
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full rounded-t-3xl bg-[#17141D] border-t border-white/10 p-6 pb-8 space-y-4"
            >
              <h3 className="font-display text-xl font-black text-white">🎲 {t("match.rulesTitle")}</h3>
              <p className="text-white/60 text-sm leading-relaxed">{t("match.rules")}</p>
              <div>
                <p className="text-xs font-semibold text-white/45 mb-2">{t("profile.gender")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["f", "m"] as const).map(value => (
                    <button
                      key={value}
                      onClick={() => { playTap(); setGender(value); }}
                      aria-pressed={gender === value}
                      className={`py-3 rounded-xl text-sm font-bold border transition-colors ${gender === value ? "bg-white text-black border-white" : "bg-white/[0.04] text-white/70 border-white/[0.08]"}`}
                    >
                      {value === "f" ? `👩 ${t("profile.female")}` : `👨 ${t("profile.male")}`}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-3 py-1 cursor-pointer">
                <input type="checkbox" checked={adult} onChange={(event) => setAdult(event.currentTarget.checked)} className="size-5 accent-amber-400" />
                <span className="text-white/80 text-sm font-semibold">{t("match.adult")}</span>
              </label>
              <button
                onClick={startMatch}
                disabled={!gender || !adult}
                className="cc-press w-full py-4 rounded-2xl bg-[#FBBF24] text-[#07060A] font-bold text-base disabled:opacity-30"
              >
                {t("match.start")}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
