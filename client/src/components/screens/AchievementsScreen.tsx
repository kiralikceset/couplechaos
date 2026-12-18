import {useFirstView} from "@/lib/motion";
/**
 * Achievements — a compact summary (streak, numbers) and every badge in a 4-column grid.
 * Tapping a badge opens its details in a sheet. Only the grid scrolls, and only if it must.
 */

import { useState, useEffect } from "react";
import { Check, Flame, Lock } from "lucide-react";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap } from "@/lib/sounds";
import { getStreakData, getPlayerStats, getUnlockedAchievements, ACHIEVEMENTS } from "@/lib/retention";
import { Badge, Card, Screen, ScreenHeader, Sheet, StatGroup } from "@/components/ui/cc";

interface Props {
  onBack: () => void;
}

type Achievement = (typeof ACHIEVEMENTS)[number];

const RARITY_RING: Record<string, string> = {
  common: "var(--blush)",
  rare: "var(--powder)",
  epic: "var(--strawberry)",
  legendary: "var(--lemon)",
};

export default function AchievementsScreen({ onBack }: Props) {
  const first=useFirstView("Achievements");
  const { t } = useLocale();
  const [streak, setStreak] = useState({ currentStreak: 0, longestStreak: 0, lastPlayDate: "" });
  const [stats, setStats] = useState({ totalGames: 0, sharedResults: 0, categoriesPlayed: 0 });
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [open, setOpen] = useState<Achievement | null>(null);

  useEffect(() => {
    setStreak(getStreakData());
    const s = getPlayerStats(); setStats({ totalGames: s.totalGames, sharedResults: s.sharedResults, categoriesPlayed: s.categoriesPlayed.size });
    setUnlockedIds(getUnlockedAchievements());
  }, []);

  const unlockedCount = ACHIEVEMENTS.filter(a => unlockedIds.includes(a.id)).length;
  const openUnlocked = open ? unlockedIds.includes(open.id) : false;

  return (
    <Screen className="cc-achievements">
      <ScreenHeader onBack={() => { playTap(); onBack(); }} backLabel={t("common.back")} title={t("ach.title")} />

      <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 px-5 pt-2">
        {/* Streak */}
        <Card className="streak-banner cc-in flex shrink-0 items-center gap-3 p-4">
          <span className={`flex size-14 shrink-0 items-center justify-center rounded-[18px] ${streak.currentStreak > 0 ? "bg-cc-pink/15 text-[color:var(--lemon)]" : "bg-cc-surface-3 text-cc-ink-3"}`} aria-hidden>
            <Flame className="size-7" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-cc-ink-3">{t("ach.currentStreak")}</p>
            <p className="flex items-baseline gap-1.5">
              <span className="font-display text-[32px] font-bold leading-9 tabular-nums">{streak.currentStreak}</span>
              <span className="text-[14px] text-cc-ink-2">{t("ach.days")}</span>
            </p>
          </div>
          <div className="shrink-0 text-right text-[12px] leading-[18px] text-cc-ink-3">
            <p>{t("ach.longest")}: <span className="font-semibold text-cc-ink-2 tabular-nums">{streak.longestStreak}</span></p>
            <p>{t("ach.totalGames")}: <span className="font-semibold text-cc-ink-2 tabular-nums">{stats.totalGames}</span></p>
          </div>
        </Card>

        <dl className="cc-in shrink-0" style={{ animationDelay: "40ms" }}>
          <StatGroup
            items={[
              { label: t("ach.played"), value: stats.totalGames },
              { label: t("ach.shared"), value: stats.sharedResults },
              { label: t("ach.badges"), value: `${unlockedCount}/${ACHIEVEMENTS.length}`, tone: "gold" },
            ]}
          />
        </dl>

        <h2 className="mt-1 shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-cc-ink-3">{t("ach.allBadges")}</h2>

        {/* Badges: 3 columns; scrolls inside only if a phone is too short. */}
        <ul data-enter={first} className="cc-medals cc-scroll -mx-1 grid min-h-0 flex-1 grid-cols-3 content-start gap-x-2 gap-y-2 px-1 pb-4" aria-label={t("ach.allBadges")}>
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = unlockedIds.includes(ach.id);
            return (
              <li key={ach.id} data-earned={unlocked}>
                <button
                  onClick={() => { playTap(); setOpen(ach); }}
                  aria-label={`${t(ach.nameKey)}${unlocked ? "" : `, ${t("ach.locked")}`}`}
                  className="cc-press flex w-full flex-col items-center gap-1.5 rounded-2xl px-0.5 py-1.5"
                >
                  <span
                    className={`relative flex size-[52px] items-center justify-center rounded-full text-[24px] ${unlocked ? "bg-cc-surface-2" : "bg-cc-surface-1"}`}
                    style={unlocked ? { boxShadow: `inset 0 0 0 2px ${RARITY_RING[ach.rarity] || RARITY_RING.common}` } : { boxShadow: "inset 0 0 0 1px var(--line)" }}
                    aria-hidden
                  >
                    <span className={unlocked ? "" : "opacity-30 grayscale"}>{ach.emoji}</span>
                    {!unlocked && <Lock className="absolute -bottom-0.5 -right-0.5 size-4 rounded-full bg-cc-bg p-0.5 text-cc-ink-3" />}
                  </span>
                  <span className={`line-clamp-2 w-full text-center text-[11px] font-semibold leading-[13px] ${unlocked ? "text-cc-ink" : "text-cc-ink-3"}`}>
                    {t(ach.nameKey)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </main>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? t(open.nameKey) : ""} closeLabel={t("common.close")}>
        {open && (
          <div className="flex flex-col items-center pb-4 pt-2 text-center">
            <span
              className="flex size-24 items-center justify-center rounded-full bg-cc-surface-2 text-[48px]"
              style={{ boxShadow: `inset 0 0 0 3px ${openUnlocked ? RARITY_RING[open.rarity] || RARITY_RING.common : "var(--line)"}` }}
              aria-hidden
            >
              <span className={openUnlocked ? "" : "opacity-30 grayscale"}>{open.emoji}</span>
            </span>
            <p className="mt-4 text-[16px] leading-[22px] text-cc-ink-2">{t(open.descKey)}</p>
            <div className="mt-4 flex items-center gap-2">
              <Badge tone="neutral" className="normal-case tracking-normal text-[12px]" >
                <span style={{ color: RARITY_RING[open.rarity] }}>{t(`ach.rarity.${open.rarity}`)}</span>
              </Badge>
              {openUnlocked ? (
                <Badge tone="green" className="gap-1 normal-case tracking-normal text-[12px]"><Check className="size-3" strokeWidth={3} aria-hidden />{t("ach.unlocked").replace(/!$/, "")}</Badge>
              ) : (
                <Badge tone="neutral" className="gap-1 normal-case tracking-normal text-[12px]"><Lock className="size-3" aria-hidden />{t("ach.locked")}</Badge>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
