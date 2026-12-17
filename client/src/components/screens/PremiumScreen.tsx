import Muse from "@/components/game/Muse";
/**
 * Premium — the paywall and, for subscribers, their status.
 * Shows what Premium adds, two plans (yearly preselected), the price and renewal terms the
 * App Store requires, and Restore / Terms / Privacy.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useLocale } from "@/contexts/LocaleContext";
import PrivacySheet from "@/components/PrivacySheet";
import { Check, Crown } from "lucide-react";
import { Badge, Button, Screen, ScreenHeader } from "@/components/ui/cc";
import { track } from "@/lib/analytics";
import { playError, playTap } from "@/lib/sounds";
import {
  FREE_DAILY_LIMIT,
  PREMIUM_EVENT,
  TERMS_URL,
  WEEKLY_BONUS_TOKENS,
  buyPremium,
  canBuyPremium,
  getPremiumStatus,
  loadPremiumProducts,
  manageSubscription,
  msUntilFreeGamesReset,
  restorePremium,
  type PlanId,
  type PremiumProduct,
} from "@/lib/premium";

interface Props {
  sample?: PremiumProduct[];
  reason: "limit" | "limit_peak" | "upgrade" | "album";
  onBack: () => void;
  onPurchased: () => void;
}


const PERK_ICONS: Record<string, ReactNode> = {
  unlimited: <path d="M7 12c0-2.2 1.6-4 3.6-4 3.6 0 4.2 8 7.8 8 2 0 3.6-1.8 3.6-4s-1.6-4-3.6-4c-3.6 0-4.2 8-7.8 8C8.6 16 7 14.2 7 12z" transform="translate(-3 0)" />,
  partner: <path d="M9 19s-6-3.6-6-8.2C3 8.6 4.6 7 6.6 7 7.8 7 9 7.8 9 9c0-1.2 1.2-2 2.4-2 2 0 3.6 1.6 3.6 3.8M15 21s-4.5-2.7-4.5-6.1c0-1.6 1.2-2.9 2.7-2.9.9 0 1.8.6 1.8 1.5 0-.9.9-1.5 1.8-1.5 1.5 0 2.7 1.3 2.7 2.9 0 3.4-4.5 6.1-4.5 6.1z" />,
  packs: <path d="M4 7l8-4 8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4" />,
  album: <><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M4 16l5-4 4 3 3-2 4 3" /></>,
  weekly: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5l1.4 2.9 3.2.4-2.4 2.2.6 3.1L12 14.6l-2.8 1.5.6-3.1-2.4-2.2 3.2-.4z" /></>,
  double: <path d="M5 8l5 8M10 8l-5 8M14.5 9.5c0-1.4 1.1-2.5 2.6-2.5s2.6 1 2.6 2.4c0 2.6-5.2 3.9-5.2 6.6h5.4" />,
};

function Perk({ kind, color, title, text, delay }: { kind: string; color: string; title: string; text: string; delay: number }) {
  return (
    <li className="cc-rise flex items-center gap-3" style={{ animationDelay: `${delay}ms` }}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px]" style={{ background: color }} aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#07060A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{PERK_ICONS[kind]}</svg>
      </span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-semibold leading-[18px] text-cc-ink">{title}</span>
        {/* Details only where there is room (tall phones); the titles carry the offer. */}
        <span className="mt-0.5 hidden text-[12.5px] leading-4 text-cc-ink-3 [@media(min-height:860px)]:block">{text}</span>
      </span>
    </li>
  );
}

function formatMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export default function PremiumScreen({ sample, reason, onBack, onPurchased }: Props) {
  const { t, locale } = useLocale();
  const native = !!sample || canBuyPremium();
  const [status, setStatus] = useState(getPremiumStatus());
  const [products, setProducts] = useState<PremiumProduct[] | null>(sample ?? null);
  const [failed, setFailed] = useState(false);
  const [plan, setPlan] = useState<PlanId>("yearly");
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [msLeft, setMsLeft] = useState(() => msUntilFreeGamesReset());

  useEffect(() => {
    track("paywall_viewed", { source: reason });
  }, [reason]);
  useEffect(() => {
    const update = () => setStatus(getPremiumStatus());
    window.addEventListener(PREMIUM_EVENT, update);
    const timer = window.setInterval(() => setMsLeft(msUntilFreeGamesReset()), 30_000);
    return () => {
      window.removeEventListener(PREMIUM_EVENT, update);
      window.clearInterval(timer);
    };
  }, []);

  function load() {
    setFailed(false);
    loadPremiumProducts()
      .then((list) => (list.length ? setProducts(list) : setFailed(true)))
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    if (!sample && native && !status.isPremium) load();
  }, [native, status.isPremium, sample]);

  const byPlan = (id: PlanId) => products?.find((product) => product.plan === id);
  const yearly = byPlan("yearly");
  const monthly = byPlan("monthly");
  const savings = useMemo(() => {
    if (!yearly || !monthly || monthly.amount <= 0) return 0;
    return Math.round((1 - yearly.amount / (monthly.amount * 12)) * 100);
  }, [yearly, monthly]);
  const selected = byPlan(plan);

  async function subscribe() {
    if (sample || !selected || busy) return;
    playTap();
    setBusy("buy");
    track("purchase_started", { plan });
    const result = await buyPremium(plan);
    setBusy(null);
    if (result === "subscribed") track("purchase_success", { plan });
    else if (result === "failed") track("purchase_failed", { plan });
    if (result === "subscribed") onPurchased();
    else if (result === "pending") toast(t("premium.pending"));
    else if (result === "failed") {
      playError();
      toast.error(t("premium.failed"));
    }
  }

  async function restore() {
    if (sample || busy || !native) return;
    playTap();
    setBusy("restore");
    const restored = await restorePremium();
    setBusy(null);
    if (restored) track("restore_success");
    if (restored) onPurchased();
    else toast(t("premium.nothingToRestore"));
  }

  const hours = Math.floor(msLeft / 3_600_000);
  const minutes = Math.floor((msLeft % 3_600_000) / 60_000);
  const renewDate = status.expiresAt ? new Date(status.expiresAt).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) : "";

  const limited = reason === "limit" || reason === "limit_peak";
  const title = status.isPremium
    ? t("premium.activeTitle")
    : limited
      ? t("premium.limitTitle").replace("{n}", String(FREE_DAILY_LIMIT))
      : t("premium.title");
  const lead = status.isPremium
    ? (status.willRenew ? t("premium.renews") : t("premium.ends")).replace("{date}", renewDate)
    : limited
      ? t("premium.limitLead").replace("{n}", String(FREE_DAILY_LIMIT))
      : t("premium.lead");

  const ctaLabel = selected?.trialDays
    ? t("premium.ctaTrial").replace("{n}", String(selected.trialDays))
    : t("premium.cta");
  const afterTrial = selected
    ? (selected.plan === "yearly" ? t("premium.perYear") : t("premium.perMonth")).replace("{price}", selected.price)
    : "";

  return (
    <Screen className="cc-premium">
      <ScreenHeader
        onBack={() => { playTap(); onBack(); }}
        backLabel={t("common.close")}
        backIcon="close"
        title={
          <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.12em] text-cc-gold">
            <Crown className="size-4" aria-hidden />
            Premium
          </span>
        }
        trailing={
          native && !status.isPremium ? (
            <button onClick={() => void restore()} className="-mr-1 h-11 max-w-[120px] truncate rounded-full px-2 text-[13px] font-semibold text-cc-ink-2">
              {busy === "restore" ? "…" : t("premium.restore")}
            </button>
          ) : null
        }
      />

      <main className="relative z-10 flex min-h-0 flex-1 flex-col px-6">
        <div className="relative flex min-h-0 flex-1 justify-center py-1 [max-height:150px]">
          <div className="absolute inset-x-[-24px] inset-y-0 bg-[radial-gradient(50%_70%_at_50%_55%,rgba(247,172,81,0.21),transparent_70%)]" aria-hidden />
          <Muse mood="win" className="premium-muse"/>
        </div>
        <h1 className="mt-2 text-balance text-center font-display text-[24px] font-bold leading-[28px] tracking-[-0.02em]">{title}</h1>
        <p className="mt-1.5 text-balance text-center text-[15px] leading-[20px] text-cc-ink-2">{lead}</p>
        {limited && !status.isPremium && (
          <p className="mt-1 text-center text-[13px] font-semibold text-cc-gold">
            {t("premium.refill").replace("{h}", String(hours)).replace("{m}", String(minutes))}
          </p>
        )}

        <ul className="mx-auto mt-4 flex w-full max-w-[360px] flex-col gap-2.5">
          <Perk kind="partner" color="#F6B79A" delay={80} title={t("premium.perk.couple")} text={t("premium.perk.coupleText")} />
          <Perk kind="unlimited" color="#AFDAC9" delay={130} title={t("premium.perk.unlimited")} text={t("premium.perk.unlimitedText").replace("{n}", String(FREE_DAILY_LIMIT))} />
          <Perk kind="packs" color="#FFD28B" delay={180} title={t("premium.perk.packs")} text={t("premium.perk.packsText")} />
          <Perk kind="album" color="#F6D3BD" delay={230} title={t("premium.perk.album")} text={t("premium.perk.albumText")} />
          <Perk kind="weekly" color="#A8D6C4" delay={280} title={t("premium.perk.weekly").replace("{n}", String(WEEKLY_BONUS_TOKENS))} text={t("premium.perk.weeklyText")} />
        </ul>

        {selected?.trialDays ? (
          <ol className="mx-auto mt-3 flex w-full max-w-[360px] items-start gap-2 text-[12px] leading-4">
            <li className="flex min-w-0 flex-1 items-start gap-2">
              <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-cc-pink" aria-hidden><Check className="size-2.5 text-white" strokeWidth={4} /></span>
              <span><b className="font-semibold">{t("premium.timelineToday")}</b> <span className="text-cc-ink-3">{t("premium.timelineTodayText")}</span></span>
            </li>
            <li className="flex min-w-0 flex-1 items-start gap-2">
              <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-cc-surface-3 text-[9px] font-bold tabular-nums" aria-hidden>{selected.trialDays}</span>
              <span><b className="font-semibold">{t("premium.timelineDay").replace("{n}", String(selected.trialDays))}</b> <span className="text-cc-ink-3">{t("premium.timelineDayText").replace("{price}", afterTrial)}</span></span>
            </li>
          </ol>
        ) : null}

        {!native && !status.isPremium && (
          <p className="mt-4 rounded-[18px] border border-cc-hairline bg-cc-surface-1 px-4 py-3 text-center text-[14px] text-cc-ink-2">{t("premium.appOnly")}</p>
        )}
      </main>

      <footer className="relative z-10 shrink-0 px-5 pb-3 pt-3">
        {status.isPremium ? (
          <Button variant="secondary" onClick={() => { if (!sample) {playTap(); void manageSubscription();} }} className="w-full">
            {t("premium.manage")}
          </Button>
        ) : native ? (
          <>
            <div className="mb-2.5 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t("premium.plans")}>
              {(["yearly", "monthly"] as PlanId[]).map((id) => {
                const product = byPlan(id);
                const active = plan === id;
                return (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => { playTap(); setPlan(id); }}
                    className={`cc-press relative rounded-[18px] border-2 px-3 pb-2.5 pt-3 text-left transition-colors ${
                      active ? "border-cc-pink bg-cc-pink/10" : "border-cc-hairline bg-cc-surface-1"
                    }`}
                  >
                    {id === "yearly" && (
                      <span className="absolute -top-2.5 left-3"><Badge>{savings > 0 ? t("premium.save").replace("{n}", String(savings)) : t("premium.bestValue")}</Badge></span>
                    )}
                    <span className={`absolute right-2.5 top-2.5 flex size-5 items-center justify-center rounded-full border-2 ${active ? "border-cc-pink bg-cc-pink" : "border-[#4A4453]"}`} aria-hidden>
                      {active && <Check className="size-3 text-white" strokeWidth={4} />}
                    </span>
                    <span className="block pr-6 text-[13px] font-semibold text-cc-ink-2">{t(id === "yearly" ? "premium.yearly" : "premium.monthly")}</span>
                    <span className="mt-0.5 block font-display text-[19px] font-bold tabular-nums">{product?.price ?? (failed ? "—" : "…")}</span>
                    <span className="block min-h-4 truncate text-[12px] leading-4 text-cc-ink-3">
                      {product
                        ? product.trialDays
                          ? t("premium.trialDays").replace("{n}", String(product.trialDays))
                          : id === "yearly"
                            ? t("premium.perMonthShort").replace("{price}", formatMoney(product.amount / 12, product.currency, locale))
                            : t("premium.monthlyDetail")
                        : ""}
                    </span>
                  </button>
                );
              })}
            </div>
            {failed && (
              <button onClick={load} className="-mt-1 mb-1 h-11 w-full text-[13px] text-cc-ink-2 underline underline-offset-4">
                {t("premium.retry")}
              </button>
            )}
            <Button onClick={() => void subscribe()} disabled={!selected || busy !== null} className="cc-trial w-full text-[17px]">
              {busy === "buy" ? "…" : ctaLabel}
            </Button>
            {selected && (
              <p className="mt-1.5 text-center text-[12px] text-cc-ink-2">
                {selected.trialDays ? t("premium.thenPrice").replace("{price}", afterTrial) : afterTrial}
                {" · "}{t("premium.cancelAnytime")}
              </p>
            )}
          </>
        ) : null}
        {native && !status.isPremium && (
          <p className="mt-1.5 text-center text-[10.5px] leading-[14px] text-cc-ink-3">
            {t("premium.legal")}{" "}
            <a href={TERMS_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">{t("premium.terms")}</a>
            {" · "}
            <button onClick={() => setPrivacyOpen(true)} className="underline underline-offset-2">{t("profile.privacy")}</button>
          </p>
        )}
      </footer>
      <PrivacySheet open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Screen>
  );
}
