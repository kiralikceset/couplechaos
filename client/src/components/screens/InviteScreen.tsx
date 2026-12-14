import Muse from "@/components/game/Muse";
/**
 * Opened from an invite link: shows who is inviting, asks for a name, joins.
 * Works for brand-new players too (no onboarding in the way).
 */
import { useEffect, useState, type CSSProperties } from "react";
import { DoorClosed, Heart } from "lucide-react";
import { Button, Screen } from "@/components/ui/cc";
import { isPremiumUser } from "@/lib/premium";
import socket from "@/lib/socket";
import { useLocale } from "@/contexts/LocaleContext";
import { getProfile, saveProfile } from "@/lib/gameData";
import { getLocale } from "@/lib/i18n";
import { playTap } from "@/lib/sounds";
import { toast } from "sonner";
import { isSignedIn } from "@/lib/auth";
import LoginScreen from "@/components/screens/LoginScreen";

interface Props {
  code: string;
  onCancel: () => void;
}

interface RoomInfo {
  open: boolean;
  mode?: "classic" | "co-draw";
  hostName?: string;
  hostAvatar?: string;
}

const AVATARS = ["😎", "🦊", "🐱", "🦄", "🔥", "🌸", "🐼", "👾"];

export default function InviteScreen({ code, onCancel }: Props) {
  const { t } = useLocale();
  const profile = getProfile();
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [name, setName] = useState(profile.username || "");
  const [avatar, setAvatar] = useState(profile.avatar || "😎");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const base = socket.baseUrl;
    if (!base) {
      setInfo({ open: false });
      return;
    }
    const controller = new AbortController();
    fetch(`${base}/api/room/${code}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data: RoomInfo) => setInfo(data))
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) setInfo({ open: false });
      });
    return () => controller.abort();
  }, [code]);

  useEffect(() => {
    const onError = (data: { message?: string }) => {
      setJoining(false);
      toast.error(data?.message || t("invite.closed"));
    };
    socket.on("join_error", onError);
    return () => { socket.off("join_error", onError); };
  }, [t]);

  const [needLogin, setNeedLogin] = useState(false);

  function join() {
    const username = name.trim();
    if (!username || joining) return;
    // No guest mode: an invited partner signs in first, then joins straight away.
    if (!isSignedIn()) {
      playTap();
      setNeedLogin(true);
      return;
    }
    playTap();
    setJoining(true);
    saveProfile({ ...getProfile(), username, avatar });
    try {
      // Someone who arrives through a link has seen enough intro: skip it next time.
      localStorage.setItem("cc_onboarded", "true");
      localStorage.setItem("cc_how_seen", "true");
    } catch {
      /* continue in memory */
    }
    socket.emit("join_room", { code, username, avatar, locale: getLocale(), premium: isPremiumUser() });
  }

  const mode = info?.mode === "co-draw" ? t("home.coDraw") : t("home.classic");

  return (
    <Screen className="cc-invite">
      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-center px-5 pt-6">
        {info === null ? (
          <div className="h-40 rounded-[22px] bg-cc-surface-1 motion-safe:animate-pulse" aria-busy="true" />
        ) : info.open ? (
          <>
            <div className="cc-in flex justify-center items-center gap-3" aria-hidden>
              <Muse mood="wait" className="w-16"/>
              <span className="flex size-[72px] items-center justify-center rounded-[22px] bg-cc-pink text-[40px]">{info.hostAvatar || "😎"}</span>
              <Heart className="size-5 fill-cc-pink text-cc-pink" />
              <span className="flex size-[72px] items-center justify-center rounded-[22px] border border-dashed border-white/20 bg-cc-surface-1 text-[40px]">{avatar}</span>
            </div>
            <h1 className="cc-in mt-6 font-display text-[28px] font-bold leading-8 tracking-[-0.02em]" style={{ "--d": "40ms" } as CSSProperties}>
              {t("invite.title").replace("{name}", info.hostName || t("invite.someone"))}
            </h1>
            <p className="mt-2 text-[15px] leading-[22px] text-cc-ink-2">{t("invite.lead").replace("{mode}", mode)}</p>
            {isPremiumUser() && <p className="mt-2 text-[13px] font-semibold text-cc-gold">{t("invite.partnerFree")}</p>}

            <label className="mt-7 block text-[13px] font-semibold text-cc-ink-2" htmlFor="invite-name">{t("invite.yourName")}</label>
            <input
              id="invite-name"
              value={name}
              maxLength={20}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") join(); }}
              placeholder={t("profile.usernamePlaceholder")}
              className="mt-2 h-[54px] w-full rounded-2xl border border-cc-hairline bg-cc-surface-1 px-4 text-[16px] text-cc-ink focus:border-cc-pink focus:outline-none"
            />
            <div className="cc-scroll-x cc-fade-r -mr-5 mt-3 flex gap-2 pr-5" role="group" aria-label={t("profile.chooseAvatar")}>
              {AVATARS.map((item) => (
                <button
                  key={item}
                  onClick={() => { playTap(); setAvatar(item); }}
                  aria-pressed={avatar === item}
                  className={`cc-press flex size-11 shrink-0 items-center justify-center rounded-2xl text-[22px] ${avatar === item ? "bg-cc-ink" : "border border-cc-hairline bg-cc-surface-1"}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-cc-surface-2 text-cc-ink-3"><DoorClosed className="size-7" aria-hidden /></span>
            <h1 className="mt-4 font-display text-[22px] font-bold leading-[26px]">{t("invite.closed")}</h1>
            <p className="mt-2 text-[15px] text-cc-ink-2">{t("invite.closedLead")}</p>
          </div>
        )}
      </main>

      <footer className="relative z-10 flex shrink-0 flex-col gap-1 px-5 pb-5 pt-5">
        {info?.open && (
          <Button onClick={join} disabled={!name.trim() || joining} className="w-full">
            {joining ? "…" : t("invite.join")}
          </Button>
        )}
        <Button variant="ghost" onClick={() => { playTap(); onCancel(); }} className="w-full">
          {info && !info.open ? t("invite.home") : t("common.cancel")}
        </Button>
      </footer>
      {needLogin && (
        <div className="fixed inset-0 z-[70]">
          <LoginScreen onSignedIn={() => { setNeedLogin(false); window.setTimeout(join, 0); }} />
        </div>
      )}
    </Screen>
  );
}
