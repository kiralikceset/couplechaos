/** Classic games count once after both turns. Premium covers both players.
 * Refresh native subscriptions at launch, on renewal, and after a purchase.
 */
import { purchasesEnabled } from "./features";
import { CATEGORIES } from "./wordPool";
const PREMIUM_PRODUCT_IDS = ["com.couplechaos.app.premium.monthly", "com.couplechaos.app.premium.yearly"];
type Plugin = typeof import("@capgo/native-purchases")["NativePurchases"];
let pluginPromise: Promise<Plugin | null> | null = null;

function storePlugin(): Promise<Plugin | null> {
  if (!canBuyPremium()) return Promise.resolve(null);
  pluginPromise ??= import("@capgo/native-purchases")
    .then(async ({ NativePurchases }) => {
      await NativePurchases.configure({ autoFinishTransactions: false });
      return NativePurchases;
    })
    .catch(() => null);
  return pluginPromise;
}


export const FREE_DAILY_LIMIT = 5;
export const PREMIUM_EVENT = "cc-premium-changed";
/** Apple's standard licence agreement (Terms of Use) for apps without their own EULA. */
export const TERMS_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

export type PlanId = "monthly" | "yearly";
export const PLAN_PRODUCT: Record<PlanId, string> = {
  monthly: PREMIUM_PRODUCT_IDS[0],
  yearly: PREMIUM_PRODUCT_IDS[1],
};

const PREMIUM_KEY = "couple_chaos_premium";
const GAMES_TODAY_KEY = "couple_chaos_games_today";

function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function readStoredObject(key: string): Record<string, unknown> | null {
  try {
    const stored = localStorage.getItem(key);
    const parsed = stored ? JSON.parse(stored) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredObject(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Premium state must never make the rest of the app unusable.
  }
}

/** True where Premium can actually be bought (the iPhone app). */
export function canBuyPremium(): boolean {
  const capacitor = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(capacitor?.isNativePlatform?.()) && purchasesEnabled();
}

export interface PremiumStatus {
  isPremium: boolean;
  /** ISO date the current period ends (renews or expires). */
  expiresAt: string | null;
  plan: PlanId | null;
  willRenew: boolean;
}

const FREE: PremiumStatus = { isPremium: false, expiresAt: null, plan: null, willRenew: false };

export function getPremiumStatus(now = Date.now()): PremiumStatus {
  const stored = readStoredObject(PREMIUM_KEY);
  if (!stored || !stored.isPremium) return { ...FREE };
  const expiresAt = typeof stored.expiresAt === "string" ? stored.expiresAt : null;
  const end = expiresAt ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(end) || end <= now) return { ...FREE };
  return {
    isPremium: true,
    expiresAt,
    plan: stored.plan === "monthly" || stored.plan === "yearly" ? stored.plan : null,
    willRenew: stored.willRenew !== false,
  };
}

export function isPremiumUser(): boolean {
  return getPremiumStatus().isPremium;
}

/** Kept for older call sites: premium features are unlocked for Premium users. */
export function arePremiumFeaturesUnlocked(): boolean {
  return isPremiumUser();
}

export function savePremiumStatus(status: PremiumStatus): void {
  const before = isPremiumUser();
  writeStoredObject(PREMIUM_KEY, status);
  if (typeof window !== "undefined" && before !== status.isPremium) {
    window.dispatchEvent(new CustomEvent(PREMIUM_EVENT, { detail: status.isPremium }));
  }
}

interface SubscriptionTransaction {
  productIdentifier?: string;
  expirationDate?: string;
  isActive?: boolean;
  revocationDate?: string;
  willCancel?: boolean | null;
  verificationError?: string;
}

/** Picks the active Premium subscription (latest expiry) out of App Store transactions. Pure: tested. */
export function statusFromTransactions(transactions: SubscriptionTransaction[], now = Date.now()): PremiumStatus {
  let best: PremiumStatus = { ...FREE };
  let bestEnd = 0;
  for (const transaction of transactions) {
    const plan = (Object.keys(PLAN_PRODUCT) as PlanId[]).find((id) => PLAN_PRODUCT[id] === transaction.productIdentifier);
    if (!plan || transaction.revocationDate || transaction.verificationError) continue;
    const end = transaction.expirationDate ? Date.parse(transaction.expirationDate) : NaN;
    if (!Number.isFinite(end) || end <= now || transaction.isActive === false) continue;
    if (end > bestEnd) {
      bestEnd = end;
      best = { isPremium: true, expiresAt: new Date(end).toISOString(), plan, willRenew: transaction.willCancel !== true };
    }
  }
  return best;
}

/** Asks the App Store for the current subscription and caches it. */
export async function refreshPremium(): Promise<PremiumStatus> {
  const store = await storePlugin();
  if (!store) return getPremiumStatus();
  try {
    const { PURCHASE_TYPE } = await import("@capgo/native-purchases");
    const { purchases } = await store.getPurchases({ productType: PURCHASE_TYPE.SUBS, onlyCurrentEntitlements: true });
    const status = statusFromTransactions(purchases);
    savePremiumStatus(status);
    return status;
  } catch {
    return getPremiumStatus(); // offline: keep the cached status until it expires
  }
}

let started = false;
/** Listen for subscription changes without activating consumable products. */
export async function initPremium(): Promise<void> {
  const store = await storePlugin();
  if (!store) return;
  if (!started) {
    started = true;
    const settle = async (tx: SubscriptionTransaction & { transactionId?: string }) => {
      if (!PREMIUM_PRODUCT_IDS.includes(tx.productIdentifier || "")) return;
      if (tx.transactionId && !tx.verificationError) {
        await store.finishTransaction({ transactionId: tx.transactionId }).catch(() => undefined);
      }
      await refreshPremium();
    };
    try {
      await store.addListener("transactionUpdated", tx => { void settle(tx); });
    } catch {
      started = false;
    }
    const pending = await store.getUnfinishedTransactions().catch(() => null);
    for (const tx of pending?.transactions ?? []) await settle(tx);
  }
  await refreshPremium();
}

export interface PremiumProduct {
  plan: PlanId;
  price: string;
  /** Numeric price and currency, for "per month" and savings maths. */
  amount: number;
  currency: string;
  /** Free-trial length in days when the player is eligible, else 0. */
  trialDays: number;
  offerToken?: string;
  planIdentifier?: string;
}

/** Native Purchases maps free trials to mode 0 and paid instalments to 2. */
export function eligibleTrialDays(intro: {
  paymentMode: number;
  numberOfPeriods?: number;
  subscriptionPeriod?: { unitString?: string; numberOfUnits?: number } | null;
} | null | undefined, eligible: boolean): number {
  if (!eligible || !intro || intro.paymentMode !== 0) return 0;
  const period = intro.subscriptionPeriod;
  const units = (period?.numberOfUnits ?? 0) * (intro.numberOfPeriods || 1);
  const unit = period?.unitString?.toLowerCase();
  return unit === "week" ? units * 7 : unit === "day" ? units : 0;
}

export async function loadPremiumProducts(): Promise<PremiumProduct[]> {
  const store = await storePlugin();
  if (!store) return [];
  const { PURCHASE_TYPE, INTRO_ELIGIBILITY_STATUS } = await import("@capgo/native-purchases");
  const { products } = await store.getProducts({ productIdentifiers: PREMIUM_PRODUCT_IDS, productType: PURCHASE_TYPE.SUBS });
  const result: PremiumProduct[] = [];
  for (const product of products) {
    // On Play, identifier names the base plan and planIdentifier names the product.
    const plan = (Object.keys(PLAN_PRODUCT) as PlanId[]).find(id =>
      PLAN_PRODUCT[id] === (product.planIdentifier || product.identifier));
    if (!plan) continue;
    const eligible = product.introEligibility === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE
      || (!!product.offerToken && product.introEligibility === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_UNKNOWN);
    const trialDays = eligibleTrialDays(product.introductoryPrice, eligible);
    result.push({
      plan, price: product.priceString, amount: product.price, currency: product.currencyCode,
      trialDays, offerToken: product.offerToken,
      planIdentifier: product.planIdentifier ? product.identifier : undefined,
    });
  }
  return result.sort((a, b) => Number(b.trialDays === 7) - Number(a.trialDays === 7));
}

export type PremiumResult = "subscribed" | "cancelled" | "pending" | "failed";

export async function buyPremium({ plan, offerToken, planIdentifier }: PremiumProduct): Promise<PremiumResult> {
  const store = await storePlugin();
  if (!store) return "failed";
  try {
    const { PURCHASE_TYPE } = await import("@capgo/native-purchases");
    const transaction = await store.purchaseProduct({
      productIdentifier: PLAN_PRODUCT[plan],
      offerToken, planIdentifier,
      productType: PURCHASE_TYPE.SUBS,
      quantity: 1,
      autoAcknowledgePurchases: false,
    });
    if (!transaction?.transactionId) return "pending";
    if (transaction.verificationError) return "failed";
    await store.finishTransaction({ transactionId: transaction.transactionId }).catch(() => undefined);
    const status = await refreshPremium();
    if (!status.isPremium) {
      // StoreKit sometimes lags a moment behind the purchase sheet.
      savePremiumStatus(statusFromTransactions([transaction]));
    }
    return isPremiumUser() ? "subscribed" : "pending";
  } catch (error) {
    const text = String((error as { message?: string })?.message || error).toLowerCase();
    if (/cancel/.test(text)) return "cancelled";
    if (/pending|deferred|ask to buy/.test(text)) return "pending";
    return "failed";
  }
}

/** "Restore purchases": brings back Premium on a new phone or after reinstalling. */
export async function restorePremium(): Promise<boolean> {
  const store = await storePlugin();
  if (!store) return false;
  try {
    await store.restorePurchases();
  } catch {
    /* still read what we have */
  }
  return (await refreshPremium()).isPremium;
}

export async function manageSubscription(): Promise<void> {
  const store = await storePlugin();
  await store?.manageSubscriptions().catch(() => undefined);
}

// ── Free games per day ───────────────────────────────────────────────────
export function getGamesToday(now = new Date()): number {
  const data = readStoredObject(GAMES_TODAY_KEY);
  if (!data || data.date !== localDateKey(now)) return 0;
  const count = Math.floor(Number(data.count));
  return Number.isFinite(count) ? Math.max(0, count) : 0;
}

/** Counts a finished match. Matches in a Premium player's room are free and not counted. */
export function recordFreeGame(premiumRoom: boolean, now = new Date()): number {
  if (premiumRoom || isPremiumUser()) return getGamesToday(now);
  const count = getGamesToday(now) + 1;
  writeStoredObject(GAMES_TODAY_KEY, { date: localDateKey(now), count });
  return count;
}

/** May this player start a new game (create a room or play again)? */
export function canPlayFree(now = new Date()): boolean {
  // With purchases switched off there is no way to unlock more, so there is no limit either.
  return !purchasesEnabled() || isPremiumUser() || getGamesToday(now) < FREE_DAILY_LIMIT;
}

/** Show the crown, the Premium screen and the free-games hint at all? */
export function premiumOffered(): boolean {
  return purchasesEnabled();
}

export function getRemainingFreeGames(now = new Date()): number {
  if (!purchasesEnabled() || isPremiumUser()) return Infinity;
  return Math.max(0, FREE_DAILY_LIMIT - getGamesToday(now));
}

/** Milliseconds until the free games refill (local midnight). */
export function msUntilFreeGamesReset(now = new Date()): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(0, midnight.getTime() - now.getTime());
}

/** Premium packs (and "Our words") are locked until Premium features are unlocked for this player or room. */
export function isCategoryLocked(categoryId: string, unlocked: boolean = arePremiumFeaturesUnlocked()): boolean {
  const info = CATEGORIES.find((category) => category.id === categoryId);
  return Boolean(info?.premium) && !unlocked;
}

/**
 * Peak moment: the result of the player's last free game. The result itself is never blocked;
 * only the bottom call to action changes. Pure: tested.
 */
export function isPeakPaywallMoment(remaining: number, premium: boolean, offered: boolean): boolean {
  return offered && !premium && remaining === 0;
}
