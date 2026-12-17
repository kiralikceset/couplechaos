import Muse from "@/components/game/Muse";
/** Choose a theme and a classic wager, or join an existing room. */
import { useEffect, useState } from "react";
import { canPlayFree, isCategoryLocked, isPremiumUser } from "@/lib/premium";
import { m as motion, AnimatePresence } from "framer-motion";
import { Check, Crown, Link2, Lock, Pencil, Ticket, X, Zap } from "lucide-react";
import { Button, Card, IconButton, IconTile, ListRow, Screen, ScreenHeader, Sheet } from "@/components/ui/cc";
import socket from "@/lib/socket";
import { getProfile } from "@/lib/gameData";
import { useLocale } from "@/contexts/LocaleContext";
import { CATEGORIES, getCategorySamples, getCategoryWordCount, normalizeCategory } from "@/lib/wordPool";
import { getLocale } from "@/lib/i18n";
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

export default function ConnectScreen({ onBack, onProfile, selectedCategory, mode: gameMode = "classic", onSelectCategory, onNeedPremium, onLockedPack, bet = NO_BET, onSelectBet }: Props) {
  const outOfFreeGames = () => {
    if (canPlayFree()) return false;
    playTap();
    onNeedPremium?.();
    return true;
  };
  const { t, locale } = useLocale();
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState<"choose" | "join">("choose");
  const [submitting, setSubmitting] = useState(false);
  const [transport, setTransport] = useState(socket.transport);
  const profile = getProfile();
  const [customWords, setCustomWords] = useState<string[]>(getCustomWords);
  const [ownOpen, setOwnOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);
  const [betTab, setBetTab] = useState<"free" | "pro">("free");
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
    if (gameMode === "classic" && !bet) { setBetOpen(true); return; }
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
      bet: gameMode === "classic" ? bet : undefined,
      locale: getLocale(),
      premium: isPremiumUser(),
    });
    void requestNotificationPermission();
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

  const modeTitle = gameMode === "co-draw" ? t("home.coDraw") : t("home.classic");
  const freeThemes = CATEGORY_CHIPS.filter((c) => !c.premium);
  const premiumThemes = CATEGORY_CHIPS.filter((c) => c.premium);
  const premiumLocked = premiumThemes.length > 0 && isCategoryLocked(premiumThemes[0].id);
  const selectedChip = CATEGORY_CHIPS.find((c) => c.id === category);
  const themeDetail =
    category === "mixed"
      ? `${t("cat.mixedDesc")} · ${getCategoryWordCount(category)} ${t("cat.words")}`
      : category === "custom"
        ? customWords.length
          ? t("own.chipDetail").replace("{n}", String(customWords.length))
          : t("own.chipEmpty")
        : shortSamples(getCategorySamples(category, locale, 100), 40);
  const betCard = BETS.find((c) => c.id === bet);
  const betLabel = betCard ? betCard.owe[locale] || betCard.owe.en : t("classic.chooseBet");

  const themeTile = (chip: (typeof CATEGORY_CHIPS)[number], rail = false) => {
    const active = category === chip.id;
    const locked = isCategoryLocked(chip.id);
    return (
      <button
        key={chip.id}
        role="radio"
        aria-checked={active}
        aria-label={locked ? `${t(`cat.${chip.id}`)}, ${t("pack.lockedLabel")}` : undefined}
        onClick={() => pickCategory(chip.id)}
        className={`theme-pick cc-press relative flex h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 text-center transition-colors ${
          rail ? "w-[calc((100%-16px)/3)] shrink-0" : ""
        } ${active ? "border-cc-pink bg-cc-pink/12 shadow-[inset_0_0_0_1px_var(--cc-pink)]" : "border-cc-hairline bg-cc-surface-1"}`}
      >
        <span className={`text-[22px] leading-none ${locked ? "opacity-60" : ""}`} aria-hidden>{chip.emoji}</span>
        <span className={`line-clamp-2 w-full text-[12px] font-semibold leading-[14px] ${active ? "text-cc-ink" : locked ? "text-cc-ink-3" : "text-cc-ink-2"}`}>
          {t(`cat.${chip.id}`)}
        </span>
        {locked && <Lock className="absolute right-2 top-2 size-3 text-cc-gold" aria-hidden />}
        {active && (
          <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-cc-pink" aria-hidden>
            <Check className="size-2.5 text-white" strokeWidth={4} />
          </span>
        )}
      </button>
    );
  };

  return (
    <Screen className="cc-connect">
      <ScreenHeader
        onBack={() => { playTap(); onBack(); }}
        backLabel={t("common.back")}
        title={modeTitle}
        trailing={
          <IconButton label={profile.username || t("profile.title")} onClick={() => { playTap(); onProfile(); }} className="text-[22px]">
            <span aria-hidden>{profile.avatar || "😎"}</span>
          </IconButton>
        }
      />

      <main className={`relative z-10 flex min-h-0 flex-1 flex-col px-5 ${mode === "choose" ? "pt-2" : mode === "join" ? "pt-8" : "justify-center"}`}>
        <AnimatePresence mode="wait">
          {mode === "choose" ? (
            <motion.div key="choose" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-0 flex-1 flex-col">
                  <h2 className="font-display text-[26px] font-bold leading-[30px] tracking-[-0.02em]">{t("connect.pickTheme")}</h2>
                  <p className="mt-0.5 truncate text-[14px] text-cc-ink-3">{t("connect.pickThemeSub")}</p>

                  {/* All themes on one screen: free ones in a 3×3 grid, Premium packs in one row. */}
                  <div role="radiogroup" aria-label={t("connect.pickTheme")} className="mt-3">
                    <div className="topic-grid grid grid-cols-3 gap-2">{freeThemes.map((chip) => themeTile(chip))}</div>
                    {premiumThemes.length > 0 && (
                      <>
                        <div className="mb-2 mt-3 flex items-center justify-between gap-2">
                          <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-cc-gold">
                            <Crown className="size-3.5" aria-hidden />
                            {t("pack.groupTitle")}
                          </h3>
                          {premiumLocked && (
                            <button onClick={() => { playTap(); onLockedPack?.(); }} className="-my-3 truncate py-3 text-[12px] font-semibold text-cc-ink-2">
                              {t("pack.groupLocked")} ›
                            </button>
                          )}
                        </div>
                        <div className="cc-scroll-x cc-fade-r -mr-5 flex gap-2 pr-5">{premiumThemes.map((chip) => themeTile(chip, true))}</div>
                      </>
                    )}
                  </div>

                  {/* What the picked theme holds */}
                  <div className="mt-2 flex min-h-11 items-center gap-2" aria-live="polite">
                    <p className="min-w-0 flex-1 truncate text-[13px] text-cc-ink-3">
                      <span className="font-semibold text-cc-ink-2">{selectedChip ? t(`cat.${selectedChip.id}`) : ""}</span>
                      {themeDetail ? ` · ${themeDetail}` : ""}
                    </p>
                    {category === "custom" && !isCategoryLocked("custom") && (
                      <button onClick={() => { playTap(); setOwnOpen(true); }} className="cc-press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-cc-pink">
                        <Pencil className="size-3.5" aria-hidden />
                        {t("own.edit")}
                      </button>
                    )}
                  </div>
              {gameMode === "classic" && (
                <Card className="overflow-hidden mt-1">
                  <ListRow
                    onClick={() => { playTap(); setBetTab(BETS.find((c) => c.id === bet)?.premium ? "pro" : "free"); setBetOpen(true); }}
                    aria-haspopup="dialog" data-wager
                    icon={bet ? <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-cc-gold/15 text-[18px]" aria-hidden>{betCard?.emoji ?? "🎟️"}</span> : <IconTile><Ticket className="size-[18px]" /></IconTile>}
                    title={t("bet.title")}
                    detail={<span className={bet ? "text-cc-gold" : undefined}>{betLabel}</span>}
                    trailing={<span className="shrink-0 text-[13px] font-semibold text-cc-ink-2">{t("bet.change")}</span>}
                    chevron
                  />
                </Card>
              )}

              {transport !== "online" && transport !== "connecting" && (
                <p className={`mt-2 text-[12px] font-medium ${transport === "offline" ? "text-cc-red" : "text-cc-gold"}`}>
                  {transport === "offline" ? t("connect.offlineMode") : t("connect.localMode")}
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div key="join" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col gap-5">
              <div>
                <Muse mood="wait" className="studio-join"/>
                <h2 className="font-display text-[28px] font-bold leading-8 tracking-[-0.02em]">{t("connect.enterCode")}</h2>
                <p className="mt-1 text-[15px] text-cc-ink-2">{t("connect.askPartner")}</p>
              </div>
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
                aria-label={t("connect.enterCode")}
                className="room-input h-20 w-full rounded-[22px] border border-cc-hairline bg-cc-surface-1 px-4 text-center font-display text-[34px] font-bold tracking-[0.3em] tabular-nums text-cc-ink placeholder-white/15 transition-colors focus:border-cc-pink focus:outline-none"
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
              />
              <Button onClick={handleJoin} disabled={joinCode.length !== 6 || submitting} className="w-full">
                {t("connect.joinGame")}
              </Button>
              <Button variant="ghost" onClick={() => { playTap(); setMode("choose"); setJoinCode(""); }} className="w-full">
                {t("connect.backOptions")}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Actions — at the bottom, where the thumb is */}
      {mode === "choose" && (
        <footer className="relative z-10 flex shrink-0 flex-col gap-2 px-5 pb-4 pt-3">
          <Button onClick={handleCreate} disabled={submitting} className="w-full" icon={<Zap className="size-[18px] shrink-0 fill-current" aria-hidden />}>
            {t("connect.create")}
          </Button>
          <div className="grid">
            <Button variant="secondary" size="md" onClick={() => { playTap(); setMode("join"); }} icon={<Link2 className="size-4 shrink-0 text-cc-ink-2" aria-hidden />}>
              {t("connect.joinShort")}
            </Button>
          </div>
        </footer>
      )}

      {/* Bet picker */}
      <Sheet open={betOpen} onClose={() => setBetOpen(false)} title={t("bet.title")} subtitle={t("bet.sub")} closeLabel={t("common.close")}>
        {(() => {
          const freeCards = [...BETS.filter((c) => !c.premium).map((c) => ({ id: c.id, emoji: c.emoji, premium: false, label: c.owe[locale] || c.owe.en }))];
          const proCards = BETS.filter((c) => c.premium).map((c) => ({ id: c.id, emoji: c.emoji, premium: true, label: c.owe[locale] || c.owe.en }));
          const locked = isCategoryLocked("custom");
          const cards = betTab === "pro" ? proCards : freeCards;
          return (
            <div className="pb-2">
              {/* Two short tabs instead of one long list: each fits the sheet without scrolling. */}
              <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-[14px] bg-cc-surface-2 p-1" role="tablist" aria-label={t("bet.title")}>
                {(["free", "pro"] as const).map((tab) => (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={betTab === tab}
                    onClick={() => { playTap(); setBetTab(tab); }}
                    className={`cc-press flex min-h-[44px] items-center justify-center gap-1.5 rounded-[11px] text-[14px] font-semibold ${betTab === tab ? "bg-cc-surface-3 text-cc-ink" : "text-cc-ink-2"}`}
                  >
                    {tab === "pro" && <Crown className="size-3.5 text-cc-gold" aria-hidden />}
                    {tab === "free" ? t("bet.tabFree") : t("pack.groupTitle")}
                    {tab === "pro" && locked && <Lock className="size-3.5 text-cc-gold" aria-hidden />}
                  </button>
                ))}
              </div>
              <div role="radiogroup" aria-label={betTab === "pro" ? t("pack.groupTitle") : t("bet.tabFree")} className="grid grid-cols-2 gap-1.5">
                {cards.map((card) => {
                  const active = bet === card.id;
                  const isLocked = card.premium && locked;
                  return (
                    <button
                      key={card.id || "none"}
                      role="radio"
                      aria-checked={active}
                      aria-label={isLocked ? `${card.label}, ${t("pack.lockedLabel")}` : undefined}
                      onClick={() => pickBet(card.id, card.premium)}
                      className={`cc-press relative flex min-h-[54px] items-center gap-2 rounded-[14px] border px-2.5 py-1 text-left text-[13px] leading-[1.18] ${active ? "border-cc-pink bg-cc-pink/12 font-semibold text-cc-ink" : "border-cc-hairline bg-cc-surface-2 text-cc-ink"}`}
                    >
                      <span className="relative shrink-0 text-[17px]" aria-hidden>
                        <span className={isLocked ? "opacity-60" : ""}>{card.emoji}</span>
                        {isLocked && <Lock className="absolute -bottom-1 -right-1.5 size-3 text-cc-gold" />}
                      </span>
                      <span className={`line-clamp-3 min-w-0 flex-1 ${isLocked ? "text-cc-ink-2" : ""}`}>{card.label}</span>
                      {active && <Check aria-hidden className="size-4 shrink-0 text-cc-pink"/>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </Sheet>

      {/* "Our words" editor */}
      <Sheet
        open={ownOpen}
        onClose={() => setOwnOpen(false)}
        title={t("own.title")}
        subtitle={t("own.sub")}
        closeLabel={t("common.close")}
        footer={
          <>
            {customWords.length < CUSTOM_MIN_WORDS && <p className="mb-2 text-[12px] text-cc-ink-3">{t("own.min")}</p>}
            <Button onClick={() => { playTap(); setOwnOpen(false); }} className="w-full">
              {t("own.done")}
            </Button>
          </>
        }
      >
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); addOwnWord(); }}>
          <input
            value={ownDraft}
            onChange={(event) => { setOwnDraft(event.currentTarget.value); setOwnError(""); }}
            maxLength={30}
            placeholder={t("own.placeholder")}
            aria-label={t("own.placeholder")}
            enterKeyHint="done"
            autoComplete="off"
            className="h-[46px] min-w-0 flex-1 rounded-2xl border border-cc-hairline bg-cc-surface-2 px-4 text-[15px] text-cc-ink placeholder-white/30 focus:border-cc-pink focus:outline-none"
          />
          <Button type="submit" variant="gold" size="md" className="shrink-0">{t("own.add")}</Button>
        </form>
        <p className={`mt-2 min-h-4 text-[12px] ${ownError ? "text-cc-red" : "text-cc-ink-3"}`} role="status">
          {ownError || t("own.count").replace("{n}", String(customWords.length)).replace("{max}", String(CUSTOM_WORD_MAX))}
        </p>
        <ul className="mt-2 flex flex-col gap-1.5 pb-2">
          {customWords.length === 0 && <li className="text-[14px] text-cc-ink-3">{t("own.empty")}</li>}
          {customWords.map((word) => (
            <li key={word} className="flex items-center justify-between gap-2 rounded-2xl bg-cc-surface-2 pl-4">
              <span className="min-w-0 truncate text-[15px]">{word}</span>
              <button
                onClick={() => { playTap(); removeCustomWord(word); setCustomWords(getCustomWords()); }}
                aria-label={`${t("own.remove")}: ${word}`}
                className="cc-press flex size-11 shrink-0 items-center justify-center text-cc-ink-3"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

    </Screen>
  );
}
