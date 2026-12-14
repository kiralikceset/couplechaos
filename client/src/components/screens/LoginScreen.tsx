import Muse from "@/components/game/Muse";
/**
 * Login: the couple draws itself on a card, and what sign-in keeps (streak,
 * drawings, tokens) floats around it. Apple, Google or email sign-in.
 * Flow: After onboarding → Login → Premium → Home
 */

import { useEffect, useRef, useState } from "react";
import { m as motion } from "framer-motion";
import { useLocale } from "@/contexts/LocaleContext";
import { track } from "@/lib/analytics";
import { playError, playSuccess, playTap } from "@/lib/sounds";
import { toast } from "sonner";
import { AuthCancelled, getAvailableProviders, isWebPlatform, renderGoogleWebButton, signIn, type AuthProvider } from "@/lib/auth";
import PrivacySheet, { type LegalPage } from "@/components/PrivacySheet";
import EmailSignInSheet from "@/components/EmailSignInSheet";
import { Flame, Images } from "lucide-react";
import { CoinIcon, Screen } from "@/components/ui/cc";

interface Props {
  onSignedIn: () => void;
}

/** There is no guest mode: Apple, Google or email (a 6-digit code). */
export default function LoginScreen({ onSignedIn }: Props) {
  const { t, locale } = useLocale();
  const webGoogleRef = useRef<HTMLDivElement>(null);
  const useWebGoogle = isWebPlatform() && getAvailableProviders().includes("google");
  const providers = getAvailableProviders();
  const [busy, setBusy] = useState<AuthProvider | null>(null);
  const [legal, setLegal] = useState<LegalPage | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);

  async function handleProviderLogin(provider: AuthProvider) {
    if (busy) return;
    playTap();
    setBusy(provider);
    try {
      await signIn(provider);
      track("login_success", { method: provider });
      playSuccess();
      onSignedIn();
    } catch (error) {
      if (error instanceof AuthCancelled) {
        toast(t("login.cancelled"));
      } else {
        console.warn("[auth]", error);
        playError();
        toast.error(t("login.failed"));
      }
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    if (!useWebGoogle || !webGoogleRef.current) return;
    renderGoogleWebButton(webGoogleRef.current, ({ account, error }) => {
      if (account) {
        track("login_success", { method: "google" });
        playSuccess();
        onSignedIn();
      } else if (error instanceof AuthCancelled) {
        toast(t("login.cancelled"));
      } else if (error) {
        console.warn("[auth]", error);
        playError();
        toast.error(t("login.failed"));
      }
    }, locale).catch((error) => console.warn("[auth] Google button unavailable", error));
  }, [useWebGoogle, locale]);

  return (
    <Screen className="cc-login">
      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-center px-6 pt-6">
        {/* Hero: the two of you, drawing yourselves. What you keep sits around it. */}
        <div className="cc-login-hero cc-charm relative mx-auto w-full max-w-[280px]" aria-hidden>
          <Muse className="mo-login"/>
          <div className="cc-login-card relative mx-auto w-[76%] rounded-[28px] bg-[#FF1A6C] p-2.5 shadow-[0_26px_50px_-24px_rgba(255,26,108,0.7)]">
            <div className="aspect-[1.15] rounded-[20px] bg-[#FFF4F8] text-[#07060A]">
              <svg viewBox="0 10 230 160" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="cc-login-draw h-full w-full">
                <path pathLength={1} strokeWidth={5} d="M38 118 C 30 82, 52 58, 82 60 C 110 62, 122 88, 116 116 C 110 144, 46 148, 38 118 Z" />
                <path pathLength={1} strokeWidth={5} className="cc-d2" d="M120 112 C 116 80, 138 58, 166 62 C 196 66, 206 94, 196 120 C 186 146, 126 142, 120 112 Z" />
                <path pathLength={1} strokeWidth={4.5} className="cc-d3" d="M44 76 C 54 50, 92 44, 108 70 M126 74 C 136 52, 176 46, 192 76 M150 58 l -4 -14 M164 58 l 6 -14" />
                <path pathLength={1} strokeWidth={4} className="cc-d4" d="M64 100 h 2 M92 98 h 2 M66 118 q 12 12 24 0 M146 98 q 5 -6 10 0 M174 98 q 5 -6 10 0 M150 118 q 12 10 26 0" />
                <path pathLength={1} strokeWidth={4.5} stroke="#FF1A6C" className="cc-d5" d="M118 52 C 104 40, 98 30, 106 24 C 112 19, 118 24, 118 30 C 118 24, 124 19, 130 24 C 138 30, 132 40, 118 52 Z" />
              </svg>
            </div>
            <p className="mt-2 mb-0.5 text-center font-display text-[15px] font-bold text-white">{t("login.caption")}</p>
          </div>
          <span className="cc-login-chip cc-chip-1 absolute -left-1 top-5 flex size-12 items-center justify-center rounded-2xl border border-cc-hairline bg-cc-surface-2 text-[#FF8A3D] shadow-lg"><Flame className="size-6" /></span>
          <span className="cc-login-chip cc-chip-2 absolute -right-1 top-[40%] flex size-12 items-center justify-center rounded-2xl border border-cc-hairline bg-cc-surface-2 text-[#A78BFA] shadow-lg"><Images className="size-6" /></span>
          <span className="cc-login-chip cc-chip-3 absolute -left-1 bottom-[24%] flex size-11 items-center justify-center rounded-2xl border border-cc-hairline bg-cc-surface-2 shadow-lg"><CoinIcon size={24} /></span>
        </div>
        <h1 className="mt-8 font-display text-[28px] leading-8 font-bold tracking-[-0.02em]">{t("login.heading")}</h1>
        <p className="mt-2 text-cc-ink-2 text-[15px] leading-[22px] max-w-[330px]">{t("login.lead")}</p>
      </main>

        <div className="relative z-10 shrink-0 px-6 pb-5 pt-5 space-y-2.5">
          {providers.includes("apple") && (
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => void handleProviderLogin("apple")}
              disabled={busy !== null}
              className="w-full h-[54px] flex items-center justify-center gap-3 bg-[#F7F3FF] text-black font-semibold text-base rounded-2xl disabled:opacity-60"
            >
              <svg width="18" height="20" viewBox="0 0 17 20" fill="currentColor" aria-hidden="true">
                <path d="M13.545 10.239c-.022-2.234 1.823-3.306 1.906-3.358-.037-.054-1.494-2.159-3.816-2.159-1.624 0-2.94.968-3.726.968-.81 0-2.04-.943-3.36-.918C2.612 4.797.877 6.093.877 8.874c0 1.661.645 3.42 1.44 4.56.79 1.14 1.657 2.293 2.84 2.25 1.14-.044 1.57-.737 2.95-.737 1.36 0 1.75.737 2.95.713 1.23-.02 1.98-1.16 2.76-2.3.87-1.32 1.23-2.6 1.25-2.67-.027-.01-2.4-.92-2.42-3.65l-.1-.8z"/>
                <path d="M11.15 3.21c.66-.8 1.1-1.9 .98-3.01-.95.04-2.1.63-2.78 1.43-.6.7-1.13 1.82-.99 2.9 1.06.08 2.14-.54 2.79-1.32z"/>
              </svg>
              {busy === "apple" ? t("login.signingIn") : t("login.apple")}
            </motion.button>
          )}

          {useWebGoogle && (
            <div ref={webGoogleRef} className="w-full min-h-[44px] flex justify-center" />
          )}

          {providers.includes("google") && !useWebGoogle && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => void handleProviderLogin("google")}
              disabled={busy !== null}
              className="w-full h-[54px] flex items-center justify-center gap-3 bg-[#131314] text-[#E3E3E3] font-semibold text-base rounded-2xl border border-[#8E918F] disabled:opacity-60"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {busy === "google" ? t("login.signingIn") : t("login.google")}
            </motion.button>
          )}

          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => { playTap(); setEmailOpen(true); }}
            disabled={busy !== null}
            className={`w-full h-[54px] flex items-center justify-center gap-3 font-semibold text-base rounded-2xl disabled:opacity-60 ${
              providers.length || useWebGoogle
                ? "bg-cc-surface-2 text-cc-ink border border-cc-hairline"
                : "bg-[#F7F3FF] text-[#07060A]"
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <path d="m4 7 8 6 8-6" />
            </svg>
            {t("login.email")}
          </motion.button>

          <p className="text-cc-ink-3 text-[12px] text-center leading-[18px] px-2 pt-1">
            {t("login.agree")}{" "}
            <button onClick={() => { playTap(); setLegal("terms"); }} className="-my-3 inline-block py-3 underline decoration-white/30 underline-offset-2 text-cc-ink-2">{t("legal.terms")}</button>
            {" · "}
            <button onClick={() => { playTap(); setLegal("privacy"); }} className="-my-3 inline-block py-3 underline decoration-white/30 underline-offset-2 text-cc-ink-2">{t("profile.privacy")}</button>
          </p>
        </div>
      <PrivacySheet open={legal !== null} page={legal ?? "privacy"} onClose={() => setLegal(null)} />
      <EmailSignInSheet open={emailOpen} onClose={() => setEmailOpen(false)} onSignedIn={() => { track("login_success", { method: "email" }); setEmailOpen(false); onSignedIn(); }} />
    </Screen>
  );
}
