/**
 * DEV ONLY. Seeds local storage with sample data, then renders one screen.
 * Reached through `?preview=<screen>` (see main.tsx); never part of a production build.
 * URL params: preview, lang (tr|en|de|es), sat/sab (simulated safe-area insets, px), variant.
 */
import type { Root } from "react-dom/client";

export async function boot(root: Root) {
  const params = new URLSearchParams(window.location.search);
  const lang = params.get("lang") || "tr";
  const sat = Number(params.get("sat") ?? 47);
  const sab = Number(params.get("sab") ?? 34);
  document.documentElement.style.setProperty("--sat", `${sat}px`);
  document.documentElement.style.setProperty("--sab", `${sab}px`);

  // Fresh, deterministic storage for every preview load (dev origin only).
  // Isolate the sample profile from real game progress, including IndexedDB.
  const samples = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => samples.get(key) ?? null,
      setItem: (key: string, value: string) => samples.set(key, String(value)),
      removeItem: (key: string) => samples.delete(key),
      clear: () => samples.clear(),
      key: (i: number) => Array.from(samples.keys())[i] ?? null,
      get length() {
        return samples.size;
      },
    },
  });
  Object.defineProperty(window, "indexedDB", {
    configurable: true,
    value: undefined,
  });
  localStorage.setItem("couple_chaos_locale", lang);
  // A server URL is needed so the screens show their online layout; requests are stubbed below.
  localStorage.setItem("cc_game_server_url", "https://preview.invalid");
  localStorage.setItem("cc_onboarded", "true");
  localStorage.setItem("cc_feature_purchases", "1");
  localStorage.setItem("cc_tokens", "47");
  localStorage.setItem(
    "couple_chaos_profile",
    JSON.stringify({
      username: params.get("name") ?? "Mira",
      avatar: "🦊",
      gamesPlayed: 12,
      streak: 4,
    })
  );
  stubFetch(params.get("variant"));

  // i18n was already loaded by main.tsx: switch its language explicitly.
  const { setLocale } = await import("@/lib/i18n");
  setLocale(lang as "tr" | "en" | "de" | "es");
  const { renderPreview } = await import("./Preview");
  await renderPreview(root, params);
}

const SAMPLE_BOARD = {
  total: 9,
  entries: [
    {
      rank: 1,
      names: "Duru & Can",
      avatars: "🦊🐼",
      score: 91,
      correct: true,
      solo: false,
    },
    {
      rank: 2,
      names: "Ege & Ada",
      avatars: "🌸🔥",
      score: 84,
      correct: true,
      solo: false,
    },
    {
      rank: 3,
      names: "Mavi",
      avatars: "🦄",
      score: 77,
      correct: false,
      solo: true,
    },
    {
      rank: 4,
      names: "Mira & Deniz",
      avatars: "🦊🐱",
      score: 70,
      correct: true,
      solo: false,
    },
    {
      rank: 5,
      names: "Ali & Ece",
      avatars: "👾😎",
      score: 64,
      correct: false,
      solo: false,
    },
    {
      rank: 6,
      names: "Işıl",
      avatars: "🐼",
      score: 58,
      correct: true,
      solo: true,
    },
    {
      rank: 7,
      names: "Bora & Defne",
      avatars: "🌙⚡",
      score: 41,
      correct: false,
      solo: false,
    },
  ],
};

function stubFetch(variant: string | null) {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://preview.invalid")) return real(input, init);
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), {
        headers: { "content-type": "application/json" },
      });
    if (url.includes("/api/auth/email/start")) return json({ ok: true });
    if (url.includes("/api/auth/email/verify"))
      return new Response("{}", { status: 400 });
    if (url.includes("/api/leaderboard")) {
      if (variant === "offline") return new Response("", { status: 503 });
      return json(
        variant === "empty" ? { entries: [], total: 0 } : SAMPLE_BOARD
      );
    }
    if (url.includes("/api/health"))
      return json({ features: { randomMatch: true } });
    if (url.includes("/api/room/"))
      return json({
        open: variant !== "closed",
        mode: "classic",
        hostName: "Deniz",
        hostAvatar: "🦊",
      });
    return new Promise<Response>(() => {}); // the game socket waits forever: no network in preview
  };
}
