/**
 * Premium — the paywall and, for subscribers, their status.
 * Shows what Premium adds, two plans (yearly preselected), the price and renewal terms the
 * App Store requires, and Restore / Terms / Privacy.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useLocale } from "@/contexts/LocaleContext";
import PrivacySheet from "@/components/PrivacySheet";
import { Camera, Check, Crown, Layers, Ticket, X } from "lucide-react";
import { Button, CoinIcon, IconButton, Screen } from "@/components/ui/cc";
import { Plush, Shine } from "@/components/ui/cl";
import { BETS } from "@/lib/bets";
import { PREMIUM_ALBUM_LIMIT } from "@/lib/album";
import { track } from "@/lib/analytics";
import { playError, playTap } from "@/lib/sounds";
import {
  FREE_DAILY_LIMIT,
  PREMIUM_EVENT,
  PREMIUM_TOKEN_MULTIPLIER,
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


function Perk({ icon, tone, children }: { icon: ReactNode; tone: string; children: ReactNode }) {
  return (
    <li>
      <span className="cl-perk-icon" style={{ background: tone }} aria-hidden>{icon}</span>
      <span className="min-w-0">{children}</span>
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
      : t("premium.heroTitle");
  const lead = status.isPremium
    ? (status.willRenew ? t("premium.renews") : t("premium.ends")).replace("{date}", renewDate)
    : limited
      ? t("premium.limitLead").replace("{n}", String(FREE_DAILY_LIMIT))
      : t("premium.heroLead");

  const ctaLabel = selected?.trialDays
    ? t("premium.ctaTrial").replace("{n}", String(selected.trialDays))
    : t("premium.cta");
  const afterTrial = selected
    ? (selected.plan === "yearly" ? t("premium.perYear") : t("premium.perMonth")).replace("{price}", selected.price)
    : "";

  const premiumBets = BETS.filter((bet) => bet.premium).length;

  return (
    <Screen className="cc-premium cl-premium">
      <header className="cl-head">
        <div className="cl-head-side">
          <IconButton label={t("common.close")} className="cl-round" onClick={() => { playTap(); onBack(); }}>
            <X className="size-[22px]" strokeWidth={2.5} aria-hidden />
          </IconButton>
        </div>
        <p className="cl-head-title">{t("premium.short")}</p>
        <div className="cl-head-side cl-head-end">
          {native && !status.isPremium && (
            <button onClick={() => void restore()} className="cl-restore">
              {busy === "restore" ? "…" : t("premium.restore")}
            </button>
          )}
        </div>
      </header>

      <main className="cl-premium-main">
        <section className="cl-vip-card">
          <div className="cl-vip" aria-hidden>
            <Shine />
            <Plush pose="win" />
            <Crown className="cl-vip-crown" strokeWidth={2} />
          </div>
          <div className="cl-vip-head">
            <h1>{title}</h1>
            <p>{lead}</p>
            {limited && !status.isPremium && (
              <p className="cl-vip-refill">{t("premium.refill").replace("{h}", String(hours)).replace("{m}", String(minutes))}</p>
            )}
          </div>
          <ul className="cl-perks">
            <Perk tone="var(--lemon)" icon={<Layers className="size-[18px]" strokeWidth={2.2} />}>{t("premium.perk.packs")}</Perk>
            <Perk tone="var(--blush)" icon={<Ticket className="size-[18px]" strokeWidth={2.2} />}>{t("premium.perk.bets").replace("{n}", String(premiumBets))}</Perk>
            <Perk tone="var(--strawberry)" icon={<Camera className="size-[18px]" strokeWidth={2.2} />}>{t("premium.perk.memories").replace("{n}", String(PREMIUM_ALBUM_LIMIT))}</Perk>
            <Perk tone="transparent" icon={<CoinIcon size={30} />}>
              {t("premium.perk.tokens").replace("{n}", String(WEEKLY_BONUS_TOKENS)).replace("{x}", String(PREMIUM_TOKEN_MULTIPLIER))}
            </Perk>
          </ul>
        </section>
        {!native && !status.isPremium && <p className="cl-app-only">{t("premium.appOnly")}</p>}
      </main>

      <footer className="cl-premium-foot">
        {status.isPremium ? (
          <Button variant="secondary" onClick={() => { if (!sample) {playTap(); void manageSubscription();} }} className="cl-manage w-full">
            {t("premium.manage")}
          </Button>
        ) : native ? (
          <>
            <div className="cl-offer" role="radiogroup" aria-label={t("premium.plans")}>
              {(["yearly", "monthly"] as PlanId[]).map((id) => {
                const product = byPlan(id);
                const active = plan === id;
                return (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => { playTap(); setPlan(id); }}
                    className="cl-plan cc-press"
                  >
                    <span className="cl-plan-mark" aria-hidden>{active && <Check className="size-[15px]" strokeWidth={3.2} />}</span>
                    <b>{t(id === "yearly" ? "premium.yearly" : "premium.monthly")}</b>
                    <span className="cl-plan-price tabular-nums">{product?.price ?? (failed ? "—" : "…")}</span>
                    <small>
                      {product
                        ? product.trialDays
                          ? t("premium.trialDays").replace("{n}", String(product.trialDays))
                          : id === "yearly"
                            ? (savings > 0 ? t("premium.save").replace("{n}", String(savings)) : t("premium.perMonthShort").replace("{price}", formatMoney(product.amount / 12, product.currency, locale)))
                            : t("premium.monthlyDetail")
                        : ""}
                    </small>
                  </button>
                );
              })}
            </div>
            {failed && (
              <button onClick={load} className="cl-retry">
                {t("premium.retry")}
              </button>
            )}
            <Button onClick={() => void subscribe()} disabled={!selected || busy !== null} className="cc-trial cl-cta w-full">
              {busy === "buy" ? "…" : ctaLabel}
            </Button>
            {selected && (
              <p className="cl-then">
                {selected.trialDays ? t("premium.thenPrice").replace("{price}", afterTrial) : afterTrial}
                {" · "}{t("premium.cancelAnytime")}
              </p>
            )}
          </>
        ) : null}
        {native && !status.isPremium && (
          <p className="cl-legal">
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
