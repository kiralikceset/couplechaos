/**
 * Profile — who you are, three numbers, album and badges, settings, legal. One screen.
 * After saving the profile for the first time it navigates back by itself.
 */

import { useEffect, useState } from "react";
import { loadAlbum } from "@/lib/album";
import { m as motion } from "framer-motion";
import { getProfile, saveProfile, AVATARS } from "@/lib/gameData";
import { useLocale } from "@/contexts/LocaleContext";
import { AVAILABLE_LOCALES, type Locale } from "@/lib/i18n";
import { playTap, playSuccess } from "@/lib/sounds";
import { isSoundEnabled, toggleSound } from "@/lib/sounds";
import { isPremiumUser, premiumOffered } from "@/lib/premium";
import { deleteAccountAndData, getAccount, signOut, type Account } from "@/lib/auth";
import PrivacySheet, { type LegalPage } from "@/components/PrivacySheet";
import { toast } from "sonner";
import { Crown, Globe, Volume2, VolumeX, UserRound, Trophy, Lock, FileText, MessageCircle, Gamepad2, Target, Flame, Images, Pencil } from "lucide-react";
import { Button, Card, CoinIcon, IconTile, ListRow, Screen, ScreenHeader, StatGroup } from "@/components/ui/cc";

const APP_VERSION = "1.3.0";
import { getPlayerStats, getStreakData } from "@/lib/retention";
import { getTokens } from "@/lib/tokens";

interface HistoryItem {
  id: string;
  word: string;
  score: number;
  imageData?: string;
  emoji?: string;
  guessCorrect?: boolean;
}

/** 100 XP for level 2, +50 more per level after that. */
function computeLevel(xp: number) {
  let level = 1;
  let need = 100;
  let rest = Math.max(0, Math.floor(xp));
  while (rest >= need) {
    rest -= need;
    level += 1;
    need += 50;
  }
  return { level, xpInLevel: rest, xpForLevel: need, progress: rest / need };
}

interface Props {
  onBack: () => void;
  partnerName: string | null;
  onPremium?: () => void;
  onSignIn?: () => void;
  onAccountDeleted?: () => void;
  onSignedOut?: () => void;
  onAchievements?: () => void;
  onAlbum?: () => void;
}

export default function ProfileScreen({ onBack, partnerName, onPremium, onSignIn, onAccountDeleted, onSignedOut, onAchievements, onAlbum }: Props) {
  const { t, locale, setLocale } = useLocale();
  const [profile, setProfile] = useState(getProfile());
  const [editing, setEditing] = useState(!profile.username.trim());
  const [editData, setEditData] = useState<{ username: string; avatar: string; gender?: "f" | "m" }>({ username: profile.username, avatar: profile.avatar, gender: profile.gender });
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const premium = isPremiumUser();
  const streak = getStreakData().currentStreak;
  const tokens = getTokens();
  const [account, setAccount] = useState<Account | null>(getAccount());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [legal, setLegal] = useState<LegalPage | null>(null);

  async function handleSignOut() {
    playTap();
    await signOut();
    setAccount(null);
    onSignedOut?.();
  }

  async function handleDelete() {
    if (!confirmDelete) {
      playTap();
      setConfirmDelete(true);
      return;
    }
    await deleteAccountAndData();
    playSuccess();
    toast.success(t("profile.deleted"));
    onAccountDeleted?.();
  }

  function handleSave() {
    if (!editData.username.trim()) return;
    playSuccess();
    const updated = {
      ...profile,
      username: editData.username.trim().slice(0, 16),
      avatar: editData.avatar,
      gender: editData.gender,
    };
    setProfile(updated);
    saveProfile(updated);
    setEditing(false);
    // Auto-navigate back after first profile creation
    if (!profile.username.trim()) {
      onBack();
    }
  }

  function handleToggleSound() {
    const newState = toggleSound();
    setSoundOn(newState);
    if (newState) playTap();
  }

  const [history, setHistory] = useState<HistoryItem[]>([]);
  useEffect(() => {
    let alive = true;
    void loadAlbum(isPremiumUser()).then((items) => { if (alive) setHistory(items.slice(0, 12)); });
    return () => { alive = false; };
  }, []);
  const correctGuesses = Number(localStorage.getItem("cc_correct_guesses")) || 0;
  const playerStats = getPlayerStats();
  const level = computeLevel((profile.gamesPlayed ?? 0) * 10 + correctGuesses * 15 + playerStats.perfectGuesses * 20);
  const stats = [
    { label: t("profile.games"), value: profile.gamesPlayed ?? 0, icon: Gamepad2 },
    { label: t("profile.wins"), value: correctGuesses, icon: Target },
    { label: t("profile.streak"), value: streak, icon: Flame },
  ];

  const accountLabel = account ? (account.name || account.email || (account.provider === "apple" ? "Apple" : account.provider === "google" ? "Google" : "E-mail")) : t("profile.guest");

  return (
    <Screen className="cc-profile">
      <ScreenHeader
        onBack={() => { playTap(); onBack(); }}
        backLabel={t("common.back")}
        title={t("profile.title")}
        trailing={
          onPremium && premiumOffered() ? (
            <button
              onClick={() => { playTap(); onPremium(); }}
              className={`cc-press flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold ${premium ? "bg-cc-surface-2 text-cc-gold" : "border border-cc-hairline bg-cc-surface-2 text-cc-gold"}`}
            >
              <Crown className="size-4" aria-hidden />
              {t("premium.short")}
            </button>
          ) : null
        }
      />

      <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 px-5 pb-3 pt-2">
        {/* Who you are */}
        <Card className="cc-person identity flex shrink-0 items-center gap-3.5 p-3.5">
          <button
            onClick={() => { if (!editing) { playTap(); setEditing(true); } }}
            aria-label={t("profile.editProfile")}
            className="cc-press relative flex size-[60px] shrink-0 items-center justify-center rounded-[18px] bg-cc-surface-3 text-[34px]"
          >
            {editing ? editData.avatar : profile.avatar}
            {!editing && (
              <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-cc-surface-1 bg-cc-ink text-[color:var(--ink)]" aria-hidden>
                <Pencil className="size-3" strokeWidth={3} />
              </span>
            )}
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-[18px] font-bold leading-6">{profile.username || t("profile.newPlayer")}</h2>
            <p className="truncate text-[12.5px] text-cc-ink-3">
              {t("profile.level")} {level.level}{partnerName ? ` · 💞 ${partnerName}` : ""}
            </p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level.progress * 100)} aria-label={`${t("profile.level")} ${level.level}`}>
              <div className="xp-fill h-full rounded-full bg-cc-gold" style={{ width: `${Math.round(level.progress * 100)}%` }} />
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-0.5 pl-1">
            <CoinIcon size={28} />
            <span className="text-[13px] font-bold tabular-nums text-cc-gold">{tokens}</span>
          </div>
        </Card>

        {!editing && (
          <>
            <dl className="shrink-0">
              <StatGroup items={stats.map((item) => ({ label: item.label, value: item.value }))} />
            </dl>

            {(onAlbum || onAchievements) && (
              <Card className="shrink-0 divide-y divide-cc-hairline overflow-hidden">
                {onAlbum && (
                  <ListRow
                    onClick={() => { playTap(); onAlbum(); }}
                    icon={<IconTile tone="pink"><Images className="size-[18px]" /></IconTile>}
                    title={t("album.row")}
                    trailing={history.length > 0 ? (
                      <span className="flex shrink-0 -space-x-2" aria-label={t("profile.recent")}>
                        {history.slice(0, 3).map((item) => (
                          <span key={item.id} className="size-7 overflow-hidden rounded-lg border-2 border-cc-surface-1 bg-[var(--board)]">
                            {item.imageData ? <img src={item.imageData} alt={item.word} className="size-full object-cover" /> : <span className="flex size-full items-center justify-center text-sm">{item.emoji || "🎨"}</span>}
                          </span>
                        ))}
                      </span>
                    ) : undefined}
                    chevron
                  />
                )}
                {onAchievements && (
                  <ListRow onClick={() => { playTap(); onAchievements(); }} icon={<IconTile tone="gold"><Trophy className="size-[18px]" /></IconTile>} title={t("profile.achievements")} chevron />
                )}
              </Card>
            )}

            {/* Settings */}
            <Card className="shrink-0 divide-y divide-cc-hairline overflow-hidden">
              <div className="flex min-h-[52px] items-center justify-between gap-2 py-1 pl-4 pr-1">
                <span className="inline-flex min-w-0 items-center gap-3 text-[15px] font-medium">
                  <IconTile><Globe className="size-[18px]" /></IconTile>
                  <span className="truncate">{t("profile.language")}</span>
                </span>
                <div className="flex shrink-0" role="group" aria-label={t("profile.language")}>
                  {AVAILABLE_LOCALES.map(l => (
                    <button
                      key={l.code}
                      onClick={() => { playTap(); setLocale(l.code as Locale); }}
                      aria-label={l.name}
                      aria-pressed={locale === l.code}
                      className="cc-press flex size-11 items-center justify-center"
                    >
                      <span className={`flex size-9 items-center justify-center rounded-[10px] text-[20px] transition-colors ${locale === l.code ? "bg-cc-surface-3 ring-1 ring-white/40" : "opacity-70"}`}>{l.flag}</span>
                    </button>
                  ))}
                </div>
              </div>

              <ListRow
                onClick={handleToggleSound}
                role="switch"
                aria-checked={soundOn}
                icon={<IconTile>{soundOn ? <Volume2 className="size-[18px]" /> : <VolumeX className="size-[18px]" />}</IconTile>}
                title={t("profile.sound")}
                trailing={
                  <span className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors ${soundOn ? "bg-cc-green" : "bg-cc-ink-3"}`} aria-hidden>
                    <span className={`absolute top-[3px] size-6 rounded-full bg-white shadow transition-all ${soundOn ? "left-[23px]" : "left-[3px]"}`} />
                  </span>
                }
              />

              <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-1">
                <span className="inline-flex min-w-0 items-center gap-3 text-[15px] font-medium">
                  <IconTile><UserRound className="size-[18px]" /></IconTile>
                  <span className="line-clamp-2 leading-[18px]">{accountLabel}</span>
                </span>
                {account ? (
                  <button onClick={() => void handleSignOut()} className="cc-press -mr-2 h-11 shrink-0 rounded-full px-3 text-[13px] font-semibold text-cc-ink-2">{t("profile.signOut")}</button>
                ) : onSignIn ? (
                  <Button variant="secondary" size="md" onClick={() => { playTap(); onSignIn(); }} className="h-9 shrink-0 rounded-full px-3.5 text-[13px]">{t("profile.signIn")}</Button>
                ) : null}
              </div>
            </Card>

            {/* Legal, support, delete, version: quiet text at the bottom */}
            <div className="mt-auto shrink-0">
              <nav className="flex flex-wrap items-center justify-center gap-x-1 text-[12.5px] text-cc-ink-2" aria-label={t("legal.terms")}>
                {([
                  ["privacy", Lock, "profile.privacy"],
                  ["terms", FileText, "legal.terms"],
                  ["support", MessageCircle, "legal.support"],
                ] as const).map(([page, Icon, key]) => (
                  <button key={page} onClick={() => { playTap(); setLegal(page); }} className="cc-press inline-flex h-10 items-center gap-1.5 rounded-full px-2.5">
                    <Icon className="size-3.5 text-cc-ink-3" aria-hidden />
                    {t(key)}
                  </button>
                ))}
              </nav>
              {confirmDelete && <p className="mt-1 px-2 text-center text-[12px] leading-4 text-cc-red" role="alert">{t("profile.deleteConfirm")}</p>}
              <div className="mt-1 flex items-center justify-center gap-2">
                <button onClick={() => void handleDelete()} className={`cc-press h-10 rounded-full px-3 text-[12.5px] font-semibold ${confirmDelete ? "bg-red-500 text-white" : "text-cc-red"}`}>
                  {t("profile.deleteAccount")}
                </button>
                {confirmDelete ? (
                  <button onClick={() => setConfirmDelete(false)} className="cc-press h-10 rounded-full bg-cc-surface-2 px-3 text-[12.5px] text-cc-ink-2">{t("profile.cancel")}</button>
                ) : (
                  <span className="text-[11.5px] text-cc-ink-3">· {t("profile.version")} {APP_VERSION}</span>
                )}
              </div>
            </div>
          </>
        )}

        {/* Edit form */}
        {editing && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex min-h-0 flex-1 flex-col">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-cc-ink-3">
              {profile.username ? t("profile.editProfile") : t("profile.createProfile")}
            </h3>
            <label className="mt-3 text-[13px] font-semibold text-cc-ink-2" htmlFor="profile-username">{t("profile.username")}</label>
            <input
              id="profile-username"
              type="text"
              value={editData.username}
              maxLength={16}
              onChange={(event) => {
                const username = event.currentTarget.value;
                setEditData(current => ({ ...current, username }));
              }}
              className="mt-2 h-[54px] w-full rounded-2xl border border-cc-hairline bg-cc-surface-1 px-4 text-[16px] font-medium text-cc-ink transition-colors focus:border-cc-pink focus:outline-none"
              placeholder={t("profile.usernamePlaceholder")}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
            />
            <p className="mt-4 text-[13px] font-semibold text-cc-ink-2" id="profile-avatar-label">{t("profile.chooseAvatar")}</p>
            <div className="mt-2 grid grid-cols-5 gap-2" role="radiogroup" aria-labelledby="profile-avatar-label">
              {AVATARS.map(a => (
                <button
                  key={a}
                  role="radio"
                  aria-checked={editData.avatar === a}
                  onClick={() => { playTap(); setEditData(d => ({ ...d, avatar: a })); }}
                  className={`cc-press flex h-12 items-center justify-center rounded-2xl text-[24px] transition-colors ${
                    editData.avatar === a ? "border-2 border-cc-pink bg-cc-pink/15" : "border border-cc-hairline bg-cc-surface-1"
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
            <div className="mt-auto flex gap-2.5 pt-4">
              {profile.username && (
                <Button variant="secondary" onClick={() => { playTap(); setEditing(false); }} className="flex-1">
                  {t("profile.cancel")}
                </Button>
              )}
              <Button onClick={handleSave} disabled={!editData.username.trim()} className="flex-1">
                {profile.username ? t("profile.save") : t("profile.start")}
              </Button>
            </div>
          </motion.div>
        )}
      </main>
      <PrivacySheet open={legal !== null} page={legal ?? "privacy"} onClose={() => setLegal(null)} />
    </Screen>
  );
}
