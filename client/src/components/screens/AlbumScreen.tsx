/**
 * Memories album: every saved drawing with word, score, date and partner.
 * Premium extras: "Our worst drawings" video and a shareable recap card.
 */
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Lock } from "lucide-react";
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
  const { t, locale } = useLocale();
  const [premium, setPremium] = useState(isPremiumUser());
  const [entries, setEntries] = useState<AlbumEntry[] | null>(null);
  const [hidden, setHidden] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [recapBusy, setRecapBusy] = useState(false);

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

  const extra = (title: string, text: string, onClick: () => void, busy: boolean, icon: string) => (
    <button
      onClick={onClick}
      disabled={busy}
      aria-label={premium ? title : `${title}. ${t("album.locked")}`}
      className="cc-press w-full min-h-[64px] px-4 py-3 rounded-[22px] bg-[#17141D] text-left flex items-center gap-3 disabled:opacity-60"
    >
      <span className="size-11 shrink-0 rounded-[14px] bg-[#FBBF24] text-[#07060A] flex items-center justify-center text-xl" aria-hidden>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-semibold text-[0.95rem] leading-tight">{title}</span>
        <span className="block mt-0.5 text-xs text-[#8C8798] leading-snug">{premium ? text : t("album.unlock")}</span>
      </span>
      {!premium && <Lock className="size-4 text-[#FBBF24] shrink-0" aria-hidden />}
    </button>
  );

  return (
    <div className="cc-sketchbook relative flex flex-col h-[100dvh] w-full bg-[#07060A] text-[#F7F3FF] overflow-hidden">
      <header className="relative z-10 pt-11 px-5 flex items-center gap-3">
        <button
          onClick={() => { playTap(); onBack(); }}
          aria-label={t("common.back")}
          className="size-11 rounded-full bg-[#17141D] text-white/80 text-xl leading-none flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
        >
          ‹
        </button>
        <h1 className="font-display text-[1.6rem] font-bold tracking-[-0.02em]">{t("album.title")}</h1>
      </header>

      <main className="relative z-10 flex-1 overflow-y-auto px-5 pt-4 pb-8">
        <div className="mx-auto w-full max-w-[420px] flex flex-col gap-3">
          <p className="text-xs text-[#8C8798]">
            {(premium ? t("album.keepPremium") : t("album.keepFree")).replace("{n}", String(premium ? PREMIUM_ALBUM_LIMIT : FREE_ALBUM_LIMIT))}
            {!premium && hidden > 0 && <> {t("album.hidden").replace("{n}", String(hidden))}</>}
          </p>

          {extra(t("album.worstTitle"), t("album.worstText"), locked(() => void makeVideo()), progress !== null, "🎬")}
          {extra(t("album.recapTitle"), t("album.recapText"), locked(() => void shareRecap()), recapBusy, "📊")}

          {premium && recap.games > 0 && (
            <dl className="grid grid-cols-3 gap-2.5">
              {[
                { label: t("album.games").replace("{n}", "").trim() || "#", value: String(recap.games) },
                { label: t("album.average"), value: String(recap.average) },
                { label: t("album.best"), value: String(recap.best?.score ?? 0) },
              ].map((item) => (
                <div key={item.label} className="rounded-[18px] bg-[#17141D] px-3 py-2.5">
                  <dt className="text-xs text-[#8C8798]">{item.label}</dt>
                  <dd className="mt-0.5 font-display text-xl font-bold tabular-nums">{item.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {entries && list.length === 0 && (
            <p className="mt-6 text-center text-[#8C8798] text-sm">{t("album.empty")}</p>
          )}
          <ul className="grid grid-cols-2 gap-2.5 mt-1">
            {list.map((entry) => (
              <li key={entry.id} className="rounded-[20px] bg-[#17141D] p-2">
                <div className="aspect-square rounded-[14px] overflow-hidden bg-[#0A0A0A] flex items-center justify-center">
                  {entry.imageData
                    ? <img src={entry.imageData} alt={`${t("album.drawing")}: ${entry.word}`} loading="lazy" className="w-full h-full object-contain" />
                    : <span className="text-4xl" aria-hidden>{entry.emoji || "🎨"}</span>}
                </div>
                <p className="mt-2 px-1 font-semibold text-sm leading-tight truncate">{entry.emoji} {entry.word}</p>
                <p className="px-1 text-xs text-[#FBBF24] font-bold tabular-nums">{t("album.score").replace("{n}", String(entry.score))}</p>
                <p className="px-1 text-xs text-[#8C8798] truncate">
                  {dateOf(entry)}{entry.partner ? ` · ${t("album.with").replace("{name}", entry.partner)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </main>

      {progress !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center gap-4 px-10" role="status" aria-live="polite">
          <span className="text-4xl">🎬</span>
          <p className="text-white font-bold">{t("album.making")}</p>
          <div className="w-full max-w-[260px] h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-amber-400 transition-[width] duration-200" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
