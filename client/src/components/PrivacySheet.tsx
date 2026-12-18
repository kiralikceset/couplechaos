import { m as motion, AnimatePresence } from "framer-motion";
import { useLocale } from "@/contexts/LocaleContext";

// The hosted copy carries the live contact address; the bundled copy is only a web fallback.
const PRIVACY_BASE = String(import.meta.env.VITE_GAME_SERVER_URL || "").replace(/\/$/, "");

export type LegalPage = "privacy" | "terms" | "support" | "delete-account";

const TITLE_KEY: Record<LegalPage, string> = {
  privacy: "profile.privacy", terms: "legal.terms", support: "legal.support", "delete-account": "legal.deleteAccount",
};

/** In-app viewer for the privacy policy, terms, support and account deletion pages
 *  (works on iOS too, where there is no system back button). */
export default function PrivacySheet({ sampleDocument, open, onClose, page = "privacy" }: { sampleDocument?:string; open: boolean; onClose: () => void; page?: LegalPage }) {
  const { t, locale } = useLocale();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] studio-veil bg-black/70 flex items-end"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            onClick={(event) => event.stopPropagation()}
            role="dialog" aria-modal="true" aria-label={t(TITLE_KEY[page])} className="w-full h-[88%] studio-panel bg-cc-bg rounded-t-[28px] border-t border-white/10 flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
              <h2 className="text-cc-ink font-display text-xl font-bold">{t(TITLE_KEY[page])}</h2>
              <button onClick={onClose} aria-label={t("common.close")} className="size-11 rounded-full bg-cc-surface-2 text-cc-ink-2 text-lg">×</button>
            </div>
            <iframe srcDoc={sampleDocument} title={page} src={`${PRIVACY_BASE}/${page}.html#${locale === "tr" ? "tr" : "en"}`} className="flex-1 w-full bg-[#0b0b0d]" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
