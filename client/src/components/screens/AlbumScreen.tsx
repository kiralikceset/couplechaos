import Muse from "@/components/game/Muse";
import {useFirstView} from "@/lib/motion";
/**
 * Memories album: every saved drawing with word, score, date and partner.
 * Premium extras: "Our worst drawings" video and a shareable recap card.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ChartNoAxesColumn, Clapperboard, Lock } from "lucide-react";
import { IconButton, ProgressOverlay, Screen, ScreenHeader, Sheet, StatGroup } from "@/components/ui/cc";
import { useLocale } from "@/contexts/LocaleContext";
import { track } from "@/lib/analytics";
import { playTap } from "@/lib/sounds";
import { getRoast } from "@/lib/aiRoast";
import { getProfile } from "@/lib/gameData";
import { isPremiumUser, PREMIUM_EVENT } from "@/lib/premium";
import { shareOrDownloadFile } from "@/lib/imageUtils";
import { canMakeVideo, makeRecapCard, makeSlideshowVideo } from "@/lib/replayVideo";
import { CATEGORIES } from "@/lib/wordPool";
import {
  FREE_ALBUM_LIMIT,
  PREMIUM_ALBUM_LIMIT,
  buildRecap,
  entryTime,
  loadAlbum,
  hiddenAlbumCount,
  worstDrawings,
  type AlbumEntry,
} from "@/lib/album";

interface Props {
  onBack: () => void;
  /** Non-Premium player taps a locked extra: open the paywall with source "album". */
  onPremium: () => void;
}

export default function AlbumScreen({ onBack, onPremium }: Props) {
  const first=useFirstView("Album");
  const { t, locale } = useLocale();
  const [premium, setPremium] = useState(isPremiumUser());
  const [entries, setEntries] = useState<AlbumEntry[] | null>(null);
  const [hidden, setHidden] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [recapBusy, setRecapBusy] = useState(false);
  const [open, setOpen] = useState<AlbumEntry | null>(null);

  useEffect(() => {
    const update = () => setPremium(isPremiumUser());
    window.addEventListener(PREMIUM_EVENT, update);
    return () => window.removeEventListener(PREMIUM_EVENT, update);
  }, []);
  useEffect(() => {
    let alive = true;
    void loadAlbum(premium).then((items) => { if (alive) setEntries(items); });
    void hiddenAlbumCount(premium).then((n) => { if (alive) setHidden(n); }).catch(() => undefined);
    return () => { alive = false; };
  }, [premium]);

  const list = entries ?? [];
  const recap = useMemo(() => buildRecap(list), [list]);
  const worst = useMemo(() => worstDrawings(list), [list]);
  const dateOf = (entry: AlbumEntry) => {
    const time = entryTime(entry);
    return time > 0 ? new Date(time).toLocaleDateString(locale, { day: "numeric", month: "short" }) : entry.date || "";
  };
  const categoryName = (id: string | null) => {
    const category = CATEGORIES.find((item) => item.id === id);
    return category ? `${category.emoji} ${t(category.nameKey)}` : "";
  };

  const locked = (action: () => void) => () => {
    playTap();
    if (!premium) onPremium();
    else action();
  };

  const makeVideo = async () => {
    if (progress !== null) return;
    if (worst.length < 2) { toast(t("album.needMore")); return; }
    if (!canMakeVideo()) { toast.error(t("album.noVideo")); return; }
    setProgress(0);
    try {
      const me = getProfile().username.trim();
      const scenes = worst.map((entry) => ({
        strokes: [],
        imageData: entry.imageData,
        aspect: 1,
        word: entry.word,
        emoji: entry.emoji || "",
        comment: getRoast(entry.score, entry.word),
        score: entry.score,
        labels: { should: t("video.should"), cta: t("video.cta") },
        players: me && entry.partner ? `${me} 💞 ${entry.partner}` : me || entry.partner || undefined,
      }));
      const { blob, extension } = await makeSlideshowVideo(scenes, setProgress);
      setProgress(null);
      await shareOrDownloadFile(blob, `couple-chaos-worst.${extension}`, "Couple Chaos", `${t("album.worstTitle")} #couplechaos`);
      track("result_shared", { kind: "worst_video" });
    } catch (error) {
      setProgress(null);
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error(t("album.failed"));
    }
  };

  const shareRecap = async () => {
    if (recapBusy || !recap.games) return;
    setRecapBusy(true);
    try {
      const top = categoryName(recap.topCategory);
      const lines = [
        t("album.games").replace("{n}", String(recap.games)),
        `${t("album.average")}: ${recap.average}/100`,
        ...(top ? [`${t("album.topCategory")}: ${top}`] : []),
      ];
      const tile = (entry: AlbumEntry | null) =>
        entry ? { image: entry.imageData, caption: `${entry.emoji || ""} ${entry.word} · ${entry.score}/100`.trim() } : undefined;
      const card = await makeRecapCard({
        title: t("album.recapShare"),
        lines,
        bestLabel: t("album.best"),
        worstLabel: t("album.worst"),
        best: tile(recap.best),
        worst: tile(recap.worst),
        cta: t("video.cta"),
      });
      await shareOrDownloadFile(card, "couple-chaos-recap.png", "Couple Chaos", `${t("album.recapShare")} #couplechaos`);
      track("result_shared", { kind: "recap" });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error(t("album.failed"));
    } finally {
      setRecapBusy(false);
    }
  };

  const extra = (title: string, text: string, onClick: () => void, busy: boolean, icon: ReactNode) => (
    <IconButton
      label={premium ? `${title}. ${text}` : `${title}. ${t("album.locked")}`}
      title={title}
      onClick={onClick}
      disabled={busy}
      className="relative text-cc-gold"
    >
      {icon}
      {!premium && (
        <span className="absolute -right-0.5 -top-0.5 flex size-[18px] items-center justify-center rounded-full border-2 border-cc-bg bg-cc-gold text-[color:var(--ink)]" aria-hidden>
          <Lock className="size-2.5" strokeWidth={3} />
        </span>
      )}
    </IconButton>
  );

  return (
    <Screen className="cc-album">
      <ScreenHeader
        onBack={() => { playTap(); onBack(); }}
        backLabel={t("common.back")}
        title={t("album.title")}
        trailing={
          <>
            {extra(t("album.worstTitle"), t("album.worstText"), locked(() => void makeVideo()), progress !== null, <Clapperboard className="size-5" aria-hidden />)}
            {extra(t("album.recapTitle"), t("album.recapText"), locked(() => void shareRecap()), recapBusy, <ChartNoAxesColumn className="size-5" aria-hidden />)}
          </>
        }
      />

      <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 px-5 pt-1">
        <p className="shrink-0 text-center text-[12px] leading-4 text-cc-ink-3">
          {(premium ? t("album.keepPremium") : t("album.keepFree")).replace("{n}", String(premium ? PREMIUM_ALBUM_LIMIT : FREE_ALBUM_LIMIT))}
          {!premium && hidden > 0 && (
            <> <button onClick={() => { playTap(); onPremium(); }} className="-my-3 py-3 font-semibold text-cc-gold">{t("album.hidden").replace("{n}", String(hidden))}</button></>
          )}
        </p>

        {premium && recap.games > 0 && (
          <dl className="shrink-0">
            <StatGroup
              items={[
                { label: t("album.games").replace("{n}", "").trim() || "#", value: String(recap.games) },
                { label: t("album.average"), value: String(recap.average) },
                { label: t("album.best"), value: String(recap.best?.score ?? 0), tone: "gold" },
              ]}
            />
          </dl>
        )}

        {entries && list.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-10 text-center">
            <Muse mood="play" className="studio-empty"/>
            <p className="max-w-[260px] text-[15px] text-cc-ink-2">{t("album.empty")}</p>
          </div>
        ) : (
          /* Two-column print wall; it scrolls inside, the header actions stay put. */
          <ul data-enter={first} className="cc-roll cc-scroll -mx-5 grid min-h-0 flex-1 grid-cols-2 content-start gap-3 px-5 pb-5" aria-label={t("album.title")}>
            {list.map((entry) => (
              <li key={entry.id} className="[content-visibility:auto] [contain-intrinsic-size:auto_120px]">
                <button
                  onClick={() => { playTap(); setOpen(entry); }}
                  aria-label={`${t("album.drawing")}: ${entry.word}, ${t("album.score").replace("{n}", String(entry.score))}, ${dateOf(entry)}`}
                  className="print cc-press relative block aspect-square w-full overflow-hidden rounded-[14px] border border-cc-hairline bg-[var(--board)]"
                >
                  {entry.imageData
                    ? <img src={entry.imageData} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                    : <span className="flex size-full items-center justify-center text-3xl" aria-hidden>{entry.emoji || "🎨"}</span>}
                  <span className="print-title">{entry.word}</span>
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/85 px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-cc-gold">
                    {entry.score}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? `${open.emoji ? `${open.emoji} ` : ""}${open.word}` : ""} closeLabel={t("common.close")}>
        {open && (
          <div className="pb-4">
            <div className="mx-auto aspect-square w-full max-w-[min(100%,48dvh)] overflow-hidden rounded-[18px] border border-cc-hairline bg-[var(--board)]">
              {open.imageData
                ? <img src={open.imageData} alt={`${t("album.drawing")}: ${open.word}`} className="size-full object-contain" />
                : <span className="flex size-full items-center justify-center text-6xl" aria-hidden>{open.emoji || "🎨"}</span>}
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="min-w-0 text-[14px] leading-5 text-cc-ink-2">
                {dateOf(open)}{open.partner ? ` · ${t("album.with").replace("{name}", open.partner)}` : ""}
                {open.category && categoryName(open.category) ? <><br />{categoryName(open.category)}</> : null}
              </p>
              <span className="shrink-0 font-display text-[28px] font-bold tabular-nums text-cc-gold">{t("album.score").replace("{n}", String(open.score))}</span>
            </div>
          </div>
        )}
      </Sheet>

      {progress !== null && <ProgressOverlay label={t("album.making")} progress={progress} />}
    </Screen>
  );
}
