/**
 * Waiting room: invite by WhatsApp or link (joins by itself), or say the code.
 * i18n + sound effects + push notifications integrated
 */

import { useState, useEffect, type CSSProperties } from "react";
import { Check, Copy, Share, UserRound } from "lucide-react";
import { Button, IconButton, Screen, ScreenHeader } from "@/components/ui/cc";
import Muse from "@/components/game/Muse";
import { time } from "@/lib/motion";
import { m as motion } from "framer-motion";
import { useLocale } from "@/contexts/LocaleContext";
import { playTap, playCopy } from "@/lib/sounds";
import { startPartnerWaitingNotifications, stopPartnerWaitingNotifications } from "@/lib/notifications";
import { toast } from "sonner";
import { copyText } from "@/lib/imageUtils";
import socket from "@/lib/socket";
import { inviteUrl } from "@/lib/invite";

interface Props {
  code: string | null;
  onBack: () => void;
  onProfile: () => void;
}

export default function WaitingScreen({ code, onBack, onProfile }: Props) {
  const [tip,setTip]=useState(0);
  useEffect(()=>{const id=setInterval(()=>setTip(i=>(i+1)%3),time.tip*1000);return ()=>clearInterval(id)},[]);
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);

  // Start push notifications when waiting (partner hasn't joined yet)
  useEffect(() => {
    startPartnerWaitingNotifications();
    return () => stopPartnerWaitingNotifications();
  }, []);

  const link = code ? inviteUrl(code, socket.baseUrl) : "";
  const inviteMessage = t("waiting.inviteText").replace("{url}", link);

  function inviteOnWhatsApp() {
    playTap();
    window.open(`https://wa.me/?text=${encodeURIComponent(inviteMessage)}`, "_blank", "noopener");
  }

  async function shareLink() {
    playTap();
    const capacitor = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    try {
      if (capacitor?.isNativePlatform?.()) {
        const { Share } = await import("@capacitor/share");
        await Share.share({ title: "Couple Chaos", text: inviteMessage });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: "Couple Chaos", text: inviteMessage });
        return;
      }
    } catch (error) {
      const text = String((error as { message?: string })?.message || error).toLowerCase();
      if ((error instanceof DOMException && error.name === "AbortError") || text.includes("cancel")) return;
    }
    if (await copyText(link)) toast.success(t("waiting.codeCopied"));
  }

  async function copyCode() {
    if (!code) return;
    playCopy();
    if (await copyText(code)) {
      setCopied(true);
      toast.success(t("waiting.codeCopied"));
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.info(`Room code: ${code}`);
    }
  }

  return (
    <Screen className="cc-waiting">
      <ScreenHeader
        onBack={() => { playTap(); onBack(); }}
        backLabel={t("common.back")}
        trailing={
          <IconButton label={t("profile.title")} onClick={() => { playTap(); onProfile(); }}>
            <UserRound className="size-5" aria-hidden />
          </IconButton>
        }
      />

      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-center px-5">
        <Muse className="cc-wait-muse" mood="wait" />
        <h1 className="cc-in font-display text-[28px] font-bold leading-8 tracking-[-0.02em]">{t("waiting.heading")}</h1>
        <p className="cc-in mt-2 text-[15px] leading-[22px] text-cc-ink-2" style={{ "--d": "40ms" } as CSSProperties}>{t("waiting.lead")}</p>

        {code && (
          <div className="invite-actions cc-in flex flex-col gap-2.5" style={{ "--d": "80ms" } as CSSProperties}>
            {/* The code, for telling it out loud */}
            <button onClick={copyCode} className="cc-press mb-1 rounded-[22px] border border-dashed border-white/15 px-5 py-5 text-center">
              <span className="block text-[13px] text-cc-ink-3">{t("waiting.roomCode")}</span>
              <span className="mt-1 block font-display text-[40px] font-bold leading-[44px] tracking-[0.18em] tabular-nums">{code.split("").map((c,i)=><span className="cc-digit" key={i} style={{animationDelay:i*time.step+"s"}}>{c}</span>)}</span>
              <span className={`mt-1 inline-flex items-center gap-1.5 text-[12px] font-medium ${copied ? "text-cc-green" : "text-cc-ink-3"}`}>
                {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copied ? t("waiting.copied") : t("waiting.tapCopy")}
              </span>
            </button>
            <button
              onClick={inviteOnWhatsApp}
              className="cc-press flex h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-[16px] font-bold text-[#07240F]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z" /></svg>
              {t("waiting.whatsapp")}
            </button>
            <Button variant="secondary" onClick={() => void shareLink()} icon={<Share className="size-[18px] shrink-0 text-cc-ink-2" aria-hidden />}>
              {t("waiting.shareLink")}
            </Button>

          </div>
        )}
      </main>

      <footer className="relative z-10 flex shrink-0 items-center justify-center gap-2.5 px-5 pb-6 pt-4 text-[14px] text-cc-ink-3" role="status" aria-live="polite">
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="size-1.5 rounded-full bg-cc-pink"
              animate={{ opacity: [0.25, 1, 0.25] }}
              transition={{ duration: time.celebration, repeat: Infinity, delay: i * time.fast }}
            />
          ))}
        </span>
        <span className="cc-tip" key={tip}>{t(["waiting.status","waiting.tip1","waiting.tip2"][tip])}</span>
      </footer>
    </Screen>
  );
}
