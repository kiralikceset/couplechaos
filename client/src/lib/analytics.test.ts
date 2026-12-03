import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();
const posthog = { init: vi.fn(), capture: vi.fn() };
vi.mock("posthog-js", () => ({ default: posthog }));
vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => "web" } }));

async function load() {
  vi.resetModules();
  return import("./analytics");
}
// The SDK loads with a dynamic import; under CPU load that takes longer than one tick.
const flush = () => new Promise((resolve) => setTimeout(resolve, 50));

beforeEach(() => {
  storage.clear();
  posthog.init.mockClear();
  posthog.capture.mockClear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("analytics", () => {
  it("is a no-op without a key", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const a = await load();
    a.init();
    a.track("app_opened");
    a.screen("onboarding");
    await flush();
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("sends events with a key, privacy config and the EU host", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const a = await load();
    a.track("game_finished", { score_bucket: "61-80" });
    await vi.waitFor(() => expect(posthog.capture).toHaveBeenCalled(), { timeout: 3000 });
    expect(posthog.init.mock.calls[0][1]).toMatchObject({
      api_host: "https://eu.i.posthog.com",
      autocapture: false,
      capture_pageview: false,
      disable_session_recording: true,
      persistence: "localStorage",
    });
    expect(posthog.capture).toHaveBeenCalledWith("game_finished", expect.objectContaining({ score_bucket: "61-80", platform: "web" }));
  });

  it("respects the opt-out flag", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    storage.set("cc.analytics.optout", "1");
    const a = await load();
    a.init();
    a.track("app_opened");
    await flush();
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("never throws", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    posthog.capture.mockImplementation(() => {
      throw new Error("boom");
    });
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    const a = await load();
    expect(() => a.track("app_opened")).not.toThrow();
    expect(() => a.track("login_success", { method: "email" })).not.toThrow();
    await flush();
    posthog.capture.mockReset();
  });

  it("buckets scores", async () => {
    const a = await load();
    expect(a.scoreBucket(5)).toBe("0-20");
    expect(a.scoreBucket(100)).toBe("81-100");
    expect(a.scoreBucket(NaN)).toBe("unknown");
  });

  it("scrubs URL properties that could carry a room code", async () => {
    const { scrubEvent } = await import("./analytics");
    const event = {
      properties: { $current_url: "https://x/join/ABCD", $pathname: "/join/ABCD", $referrer: "r", platform: "ios" },
      $set_once: { $initial_current_url: "https://x/join/ABCD", $initial_pathname: "/join/ABCD" },
    };
    const out = scrubEvent(event);
    expect(out.properties).toEqual({ platform: "ios" });
    expect(out.$set_once).toEqual({});
    expect(scrubEvent(null)).toBeNull();
  });
});
