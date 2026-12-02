/**
 * Privacy-friendly product analytics (PostHog, EU region).
 * - Complete no-op unless VITE_POSTHOG_KEY is set (tests and local dev send nothing).
 * - Anonymous random id only: identify() is never called; no drawings, words, names, emails, codes or tokens.
 * - Users can switch it off with localStorage "cc.analytics.optout" = "1".
 * - Nothing in here ever throws.
 */
import { Capacitor } from "@capacitor/core";
import { getLocale } from "./i18n";

export const OPTOUT_KEY = "cc.analytics.optout";
const DEFAULT_HOST = "https://eu.i.posthog.com";

export type AnalyticsEvent =
  | "app_opened"
  | "onboarding_viewed"
  | "onboarding_completed"
  | "login_success"
  | "invite_created"
  | "partner_joined"
  | "game_started"
  | "game_finished"
  | "result_shared"
  | "paywall_viewed"
  | "purchase_started"
  | "purchase_success"
  | "purchase_failed"
  | "restore_success";

export type AnalyticsProps = Record<string, string | number | boolean>;

type Client = {
  init: (key: string, config: Record<string, unknown>) => unknown;
  capture: (event: string, props?: Record<string, unknown>) => unknown;
};

let client: Promise<Client | null> | null = null;

function apiKey(): string {
  try {
    return String(import.meta.env.VITE_POSTHOG_KEY ?? "").trim();
  } catch {
    return "";
  }
}

export function isOptedOut(): boolean {
  try {
    return localStorage.getItem(OPTOUT_KEY) === "1";
  } catch {
    return false;
  }
}

function enabled(): boolean {
  return apiKey() !== "" && !isOptedOut();
}

function platform(): string {
  try {
    return Capacitor.getPlatform();
  } catch {
    return "web";
  }
}

/** Score 1-100 → coarse bucket, so exact scores are never sent. */
export function scoreBucket(score: number): string {
  if (!Number.isFinite(score)) return "unknown";
  if (score <= 20) return "0-20";
  if (score <= 40) return "21-40";
  if (score <= 60) return "41-60";
  if (score <= 80) return "61-80";
  return "81-100";
}

// PostHog adds the page URL and referrer to every event; invite links carry a room code there.
const URL_PROPS = ["$current_url", "$referrer", "$referring_domain", "$initial_referrer", "$initial_referring_domain", "$initial_current_url", "$pathname", "$initial_pathname", "$host", "$initial_host"];

/** Drops URL-like properties (from the event and from $set / $set_once) so no room code or path ever leaves the device. */
export function scrubEvent<T extends { properties?: Record<string, unknown>; $set?: Record<string, unknown>; $set_once?: Record<string, unknown> } | null>(event: T): T {
  if (!event) return event;
  for (const bag of [event.properties, event.$set, event.$set_once]) {
    if (bag) for (const key of URL_PROPS) delete bag[key];
  }
  return event;
}

export function init(): void {
  try {
    if (!enabled() || client) return;
    const key = apiKey();
    const host = String(import.meta.env.VITE_POSTHOG_HOST ?? "").trim() || DEFAULT_HOST;
    client = import("posthog-js")
      .then(({ default: posthog }) => {
        posthog.init(key, {
          api_host: host,
          autocapture: false,
          capture_pageview: false,
          capture_pageleave: false,
          disable_session_recording: true,
          persistence: "localStorage",
          before_send: (event) => scrubEvent(event),
        });
        return posthog as unknown as Client;
      })
      .catch(() => null);
  } catch {
    client = null;
  }
}

export function track(event: AnalyticsEvent, props?: AnalyticsProps): void {
  try {
    if (!enabled()) return;
    if (!client) init();
    void client
      ?.then((ph) => {
        try {
          if (ph && !isOptedOut()) ph.capture(event, { ...props, platform: platform(), language: getLocale() });
        } catch {
          /* analytics must never break the app */
        }
      })
      .catch(() => undefined);
  } catch {
    /* analytics must never break the app */
  }
}

/** Screens are tracked as one event with the screen name (no automatic page views). */
export function screen(name: string): void {
  if (name === "onboarding") track("onboarding_viewed");
}
