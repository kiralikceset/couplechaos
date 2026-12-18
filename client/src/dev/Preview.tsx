import { palette, pens } from "@/theme";
/**
 * DEV ONLY screen preview for screenshots (see boot.ts). Renders one screen with sample props.
 */
import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import type { Root } from "react-dom/client";
import { m, LazyMotion, MotionConfig, domAnimation } from "framer-motion";
import { routeMotion, useReducedMotion, time } from "@/lib/motion";
import { LocaleProvider } from "@/contexts/LocaleContext";
import { Toaster } from "@/components/ui/sonner";
import socket from "@/lib/socket";
import { addToAlbum } from "@/lib/album";
import { savePremiumStatus } from "@/lib/premium";
import {
  checkNewAchievements,
  incrementStat,
  recordGamePlayed,
  addCategoryPlayed,
} from "@/lib/retention";
import type { GameResult } from "@/pages/GameApp";

import LaunchIntro from "@/components/LaunchIntro";
import TokenShop from "@/components/TokenShop";
import { TOKEN_REWARD_ROUND, TOKEN_REWARD_CORRECT } from "@/lib/tokens";
import { TOKEN_SHOP_EVENT, TOKEN_PACKS } from "@/lib/tokenStore";
import { RetryScreen } from "@/components/ErrorBoundary";
import NotFound from "@/pages/NotFound";
import PrivacySheet, { type LegalPage } from "@/components/PrivacySheet";
import EmailSignInSheet from "@/components/EmailSignInSheet";
const S = {
  onboarding: lazy(() => import("@/components/screens/OnboardingScreen")),
  how: lazy(() => import("@/components/screens/HowItWorksScreen")),
  login: lazy(() => import("@/components/screens/LoginScreen")),
  home: lazy(() => import("@/components/screens/HomeScreen")),
  connect: lazy(() => import("@/components/screens/ConnectScreen")),
  invite: lazy(() => import("@/components/screens/InviteScreen")),
  waiting: lazy(() => import("@/components/screens/WaitingScreen")),
  game: lazy(() => import("@/components/screens/GameScreen")),
  codraw: lazy(() => import("@/components/screens/CoDrawScreen")),
  result: lazy(() => import("@/components/screens/ResultScreen")),
  premium: lazy(() => import("@/components/screens/PremiumScreen")),
  profile: lazy(() => import("@/components/screens/ProfileScreen")),
  achievements: lazy(() => import("@/components/screens/AchievementsScreen")),
  album: lazy(() => import("@/components/screens/AlbumScreen")),
  leaderboard: lazy(() => import("@/components/screens/LeaderboardScreen")),
};

const noop = () => {};

// Deliberately wonky one-finger sketches. Fixed jitter keeps both phones in sync.
const sketches = [
  ["M17 74L11 96 17 93 18 84 96 86 102 99 106 67 101 65 96 74 83 69 72 61 50 63 41 65 M15 78 L13 43 18 45 18 70 M20 61 Q21 39 39 46 Q55 53 43 65 Q32 76 20 61 M24 53l4 1 M38 51l3 1 M36 59q-3-4-5 0q4 7 5 0 M20 65q-9 4 0 9l28-2-4-9",
   "M44 65L50 56 75 53 88 57 92 72 51 71 46 63 M59 57 L68 68 M76 56L82 67 M30 39q-6-14-10-2",
   "M49 47l7-5-6 11 10-2 M58 33l15-4-10 12 10-1 M83 21l17 2-19 10 18 2"],
  ["M25 40L19 12 45 34 Q66 24 79 32 L95 20 89 54 C102 88 60 92 41 82 Q12 76 25 39 M36 52l5 4 1-6-5-1-2 4 M72 49q13-6 9 9q-14 6-9-9 M56 67l-5 5-6-4 M56 67q10 10 12 1 M24 62l-15-2M31 66L11 74 M80 67l27-11M80 70l22 5 M47 86l-8 14M71 89l8 11",
   "M50 61l12-3-6 8-4-6 M31 59l-2 6M34 60l-2 5 M86 57L82 62 M69 90q40 9 39-12"],
  ["M19 43Q41 5 98 33 L60 105 24 43 M18 43Q39 55 36 43Q38 35 46 50Q53 61 52 41L75 45 91 38",
   "M22 38Q46 16 90 30M27 31Q46 10 96 34 M31 50L46 77 53 88 61 94 71 76 93 38 M42 29L39 38",
   "M45 53q9-12 15 0q4 8-8 11Q42 62 45 53 M68 60q5-8 10 0l-5 8-8-4 3-7 M58 76q8-7 6 7l-8-1 4-8 M68 31l5 6 M98 45l10 8M102 34l7 1"],
  ["M15 89L13 36L21 39 23 60 94 62 99 46 105 47 103 84 M16 77L101 74 M24 61Q20 48 36 44Q53 48 49 61","M51 56l5-16 35 6-2 11 M22 70l69-2 M13 89l8 1 M102 86l-6 3"],
  ["M45 47Q21 39 27 70Q5 81 27 101Q51 119 64 82Q87 74 63 55L99 19 91 11 49 51 45 47 M45 63Q59 50 60 68Q55 86 43 68L46 63","M30 79L43 89 M31 81L99 10M41 86L105 15M95 8l12 10 M26 43L22 20 43 15 46 30 M17 43l10-3M40 34l9-5"],
  ["M21 103L17 26Q23 5 58 21L63 32 M40 51Q56 14 90 46L41 53","M47 60l-8 15 M61 54L50 89 M77 62l-6 12 M83 51l15 20 M88 79l3 21M39 87l-1 11 M61 88l-6 14"],
  ["M30 17L74 23 62 68 Q107 70 97 88Q92 111 68 93L20 80 32 21 M26 39L71 46","M31 25l40 7 M30 32l34 8 M25 61Q46 61 40 83 M75 96Q75 76 96 76"],
  ["M45 81L50 41 69 45 72 92 49 90 47 79 M52 43Q67 80 65 46 M25 99l60 3","M54 31Q34 23 60 7Q57 14 69 24Q69 34 54 31 M62 40l-5-15M42 14l-7-6M78 33l19-5"]
];
function doodle(seed: number, size = 460) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.scale(size / 120, size / 120);
  ctx.fillStyle = palette.board;
  ctx.fillRect(0, 0, 120, 120);
  ctx.lineJoin = ctx.lineCap = "round";
  let state = seed + 37;
  const wobble = () => ((state = (state * 16807) % 2147483647) / 2147483647 - 0.5);
  const colours = [palette.white, [pens[4], palette.strawberry, palette.lemon, pens[3], palette.lemon, pens[4], pens[5], palette.lemon][seed], seed === 2 ? palette.strawberry : palette.lemon];
  sketches[seed].forEach((path, i) => {
    ctx.strokeStyle = colours[i];
    for (const part of path.split("M").slice(1)) {
      const stroke = document.createElementNS("http://www.w3.org/2000/svg", "path");
      stroke.setAttribute("d", "M" + part);
      const length = stroke.getTotalLength();
      ctx.beginPath();
      ctx.lineWidth = 2.45 + wobble() * 1.1;
      for (let d = 0; d < length + 2; d += 2) {
        const point = stroke.getPointAtLength(Math.min(d, length));
        ctx.lineTo(point.x + wobble() * 1.65, point.y + wobble() * 1.55);
      }
      ctx.stroke();
    }
  });
  return c.toDataURL();
}

/** Paint only preview canvases. The live game has no fixture or drawing override. */
function SketchSample({ index }: { index: number }) {
  useEffect(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("[data-preview] canvas");
    if (!canvas) return;
    const image = new Image();
    image.src = doodle(index, 720);
    const draw = () => {
      if (!image.complete || !image.naturalWidth) return;
      const size = Math.min(canvas.width, canvas.height);
      const ctx = canvas.getContext("2d")!;
      ctx.save();
      ctx.resetTransform();
      ctx.drawImage(image, (canvas.width-size)/2, (canvas.height-size)/2, size, size);
      ctx.restore();
      const hint = canvas.parentElement?.querySelector<HTMLElement>(".cc-sketch-hint, .live-pen");
      if (hint) (hint.classList.contains("live-pen") ? hint.parentElement! : hint).style.display = "none";
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    image.onload = draw;
    return () => { observer.disconnect(); image.onload = null; };
  }, [index]);
  return null;
}

async function seedProgress(params: URLSearchParams) {
  for (let i = 0; i < 12; i++) incrementStat("totalGames");
  incrementStat("sharedResults");
  recordGamePlayed();
  ["home", "date", "food"].forEach(addCategoryPlayed);
  checkNewAchievements();
  const count = Number(params.get("album") ?? 14);
  const words = [
    ["Horlama", "😴"],
    ["Kedi", "🐱"],
    ["Pizza", "🍕"],
    ["Yatak", "🛏️"],
    ["Gitar", "🎸"],
    ["Duş", "🚿"],
    ["Çorap", "🧦"],
    ["Mum", "🕯️"],
  ];
  for (let i = 0; i < count; i++) {
    const [word, emoji] = words[i % words.length];
    const ts = Date.now() - i * 86_400_000 * 0.7;
    await addToAlbum({
      id: String(ts),
      ts,
      mode: "classic",
      partner: "Deniz",
      word,
      emoji,
      score: [84, 26, 72, 38, 63, 19, 45, 91][i % 8],
      guessCorrect: i % 3 !== 0,
      category: "home",
      imageData: doodle(i % 8),
    });
  }
}

function sampleResult(variant: string): GameResult {
  const base: GameResult = {
    word: variant === "long" ? "Tuvalet kağıdı" : "Horlama",
    wordEmoji: variant === "long" ? "🧻" : "😴",
    imageData: doodle(0),
    aiComment: "Sesini bile duydum. Maalesef.",
    aiScore: variant === "high" ? 94 : variant === "low" || variant === "full" ? 28 : 62,
    mode: "classic",
    guessCorrect: variant !== "wrong" && variant !== "full",
    playerGuess: variant === "wrong" || variant === "full" ? "Ampul" : "Horlama",
    tokensEarned: TOKEN_REWARD_ROUND + (variant === "wrong" || variant === "full" ? 0 : TOKEN_REWARD_CORRECT),
  };
  // A spoken comment (sample path) shows the voice indicator.
  if (variant === "high" || variant === "full")
    base.aiVoice = "/api/judge-voice/" + "0".repeat(32);
  // Round one of a bet: 94 points + 20 for the correct guess, the partner draws next.
  if (variant === "high")
    Object.assign(base, { bet: "coffee", betMine: 114, betPartner: 0, betRounds: 1 });
  if (variant === "bet" || variant === "full")
    Object.assign(base, {
      bet: "coffee",
      betMine: 62,
      betPartner: 48,
      betRounds: 2,
    });
  if (variant === "daily" || variant === "full")
    Object.assign(base, { dailyRank: 4, dailyTotal: 9 });
  if (variant === "codraw")
    Object.assign(base, {
      mode: "co-draw",
      word: "Pizza",
      wordEmoji: "🍕",
      imageData: doodle(2),
      tokensEarned: TOKEN_REWARD_ROUND,
      aiComment: "Bunu dilimlemek için iki kişi gerekmiş.",
      guessCorrect: undefined,
      playerGuess: undefined,
    });
  return base;
}

const PreviewJudge = lazy(() => import("@/components/game/JudgingView"));
function PreviewReveal() {
  const quiet = useReducedMotion();
  const [ready, set] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => set(true), time.pulse * 1000);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="relative min-h-[100dvh]">
      <m.div
        key={String(ready)}
        custom={1}
        className="cc-route"
        {...routeMotion(quiet)}
      >
        {ready ? (
          <S.result
            result={sampleResult("high")}
            partnerName="Deniz"
            onHome={noop}
            onPlayAgain={noop}
            onLeaderboard={noop}
          />
        ) : (
          <PreviewJudge image={doodle(0)} />
        )}
      </m.div>
    </div>
  );
}
function DocumentDemo({ page }: { page: LegalPage }) {
  const [doc, setDoc] = useState("");
  useEffect(() => {
    if (!["privacy", "terms", "support", "delete-account"].includes(page))
      return;
    Promise.all([
      fetch("/" + page + ".html").then(r => r.text()),
      fetch("/site/legal.css").then(r => r.text()),
    ]).then(([markup, css]) => {
      const section = new DOMParser()
        .parseFromString(markup, "text/html")
        .querySelector("#tr");
      setDoc(
        "<style>" +
          css +
          "</style><main>" +
          (section?.outerHTML ?? "").replaceAll(
            "{{CONTACT_EMAIL}}",
            "destek@example.com"
          ) +
          "</main>"
      );
    });
  }, [page]);
  return <PrivacySheet open sampleDocument={doc} page={page} onClose={noop} />;
}
function StoreDemo() {
  useEffect(() => {
    window.dispatchEvent(new Event(TOKEN_SHOP_EVENT));
  }, []);
  return (
    <TokenShop
      sample={TOKEN_PACKS.map(({ id }, i) => ({
        id,
        price: ["₺29,99", "₺89,99", "₺179,99"][i] ?? "—",
      }))}
    />
  );
}
function EmailDemo({ code }: { code: boolean }) {
  useEffect(() => {
    if (!code) return;
    const field = document.querySelector<HTMLInputElement>("#cc-email");
    if (!field) return;
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(field, "mira@example.com");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    const id = setTimeout(
      () =>
        field.form?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true })
        ),
      60
    );
    return () => clearTimeout(id);
  }, [code]);
  return <EmailSignInSheet open onClose={noop} onSignedIn={noop} />;
}
// Drive the same controls as the player. No production component checks preview flags.
function OpenExample({ panel }: { panel: string }) {
  useEffect(() => {
    const targets: Record<string, string> = {
      step2: 'button[aria-label="2/3"]',
      step3: 'button[aria-label="3/3"]',
      edit: ".identity>button",
      detail: ".cc-roll button",
      earned: "li[data-earned=true] button",
      locked: "li[data-earned=false] button",
      join: ".cc-connect footer .grid button",
      rules: ".cc-connect footer .grid button:nth-child(2)",
      bet: ".cc-connect [data-wager]",
      words: ".cc-connect main button.inline-flex",
    };
    const selector = targets[panel];
    if (!selector) return;
    let count = 0;
    const id = setInterval(() => {
      const el = document.querySelector<HTMLButtonElement>(selector);
      if (el || ++count > 40) clearInterval(id);
      el?.click();
    }, 40);
    return () => clearInterval(id);
  }, [panel]);
  return null;
}
function pick(name: string, params: URLSearchParams): ReactNode {
  const v = params.get("variant") || "";
  switch (name) {
    case "launch":
      return (
        <>
          <LaunchIntro />
          {pick("onboarding", params)}
        </>
      );
    case "shop":
      return (
        <>
          {pick("home", params)}
          <StoreDemo />
        </>
      );
    case "legal":
      return (
        <>
          {pick("profile", params)}
          <DocumentDemo page={v as LegalPage} />
        </>
      );
    case "email":
      return (
        <>
          {pick("login", params)}
          <EmailDemo code={v === "code"} />
        </>
      );
    case "error":
      return <RetryScreen />;
    case "missing":
      return <NotFound />;
    case "onboarding":
      return <S.onboarding onNext={noop} onProfile={noop} transport="online" />;
    case "how":
      return <S.how onBack={noop} onNext={noop} />;
    case "login":
      return <S.login onSignedIn={noop} />;
    case "judging":
      return <PreviewJudge image={doodle(0)} />;
    case "reveal":
      return <PreviewReveal />;
    case "home":
      return (
        <S.home
          onPlayClassic={noop}
          onPlayCoDraw={noop}
          onDailyChallenge={noop}
          onPlaySolo={noop}
          onLeaderboard={noop}
          onProfile={noop}
          onPremium={noop}
          onAchievements={noop}
          onAlbum={noop}
          partnerName={null}
        />
      );
    case "connect":
      return (
        <S.connect
          onBack={noop}
          onProfile={noop}
          onSelectCategory={noop}
          selectedCategory={
            v === "daily" ? "daily_challenge" : params.get("cat") || "home"
          }
          mode={v === "codraw" ? "co-draw" : "classic"}
          solo={v === "solo"}
          bet={params.get("bet") ?? "coffee"}
          onSelectBet={noop}
        />
      );
    case "invite":
      return <S.invite code="ABC123" onCancel={noop} />;
    case "waiting":
      return <S.waiting code="K7Q2MX" onBack={noop} onProfile={noop} />;
    case "game": {
      const phase = (v || "drawing") as
        | "describing"
        | "drawing"
        | "watch_drawing"
        | "generating";
      const role =
        params.get("role") || (phase === "drawing" ? "drawer" : "describer");
      return (
        <>
          {(phase === "drawing" || phase === "watch_drawing") && <SketchSample index={0} />}
          <S.game
            phase={v === "start" ? null : phase}
            role={role}
            word="Horlama"
            wordEmoji="😴"
            timeLimit={60}
            endsAt={Date.now() + 42_000}
            roundNumber={1}
            code="K7Q2MX"
            onProfile={noop}
            partnerName="Deniz"
            partnerGuess={phase === "watch_drawing" ? "Horlama" : null}
            receivedHints={[
              { id: "1", text: "Gece çok ses" },
              { id: "2", text: "Yatakta olur" },
              { id: "3", text: "Burnundan" },
            ]}
            hintOptions={[
              {
                id: "a",
                label: "İlk harf",
                cost: 2,
                kind: "letter",
                used: false,
              },
              {
                id: "b",
                label: "Harf sayısı",
                cost: 1,
                kind: "count",
                used: false,
              },
              {
                id: "c",
                label: "Yapay zekâ ipucu",
                cost: 4,
                kind: "ai",
                used: false,
              },
            ]}
            guessOptions={["Ampul", "Horlama", "Çorap", "Duş"]}
          />
        </>
      );
    }
    case "codraw":
      return (
        <>
          <SketchSample index={2} />
          <S.codraw
            word="Pizza"
            timeLimit={20}
            endsAt={Date.now() + (v === "count" ? 23_000 : 15_000)}
            roundNumber={1}
            seat={0}
            myName="Mira"
            myAvatar="🦊"
            partnerName="Deniz"
            partnerAvatar="🐼"
          />
        </>
      );
    case "result":
      return (
        <S.result
          result={sampleResult(v)}
          partnerName="Deniz"
          onPlayAgain={noop}
          onHome={noop}
          onLeaderboard={noop}
          onReport={params.has("report") ? noop : undefined}
          onPeakOffer={v === "peak" ? noop : undefined}
        />
      );
    case "premium":
      return (
        <S.premium
          sample={[
            {
              plan: "yearly",
              price: "₺599,99",
              amount: 599.99,
              currency: "TRY",
              trialDays: 7,
            },
            {
              plan: "monthly",
              price: "₺79,99",
              amount: 79.99,
              currency: "TRY",
              trialDays: 0,
            },
          ]}
          reason={v === "limit" ? "limit" : "upgrade"}
          onBack={noop}
          onPurchased={noop}
        />
      );
    case "profile":
      return (
        <S.profile
          onBack={noop}
          partnerName="Deniz"
          onPremium={noop}
          onAlbum={noop}
          onSignIn={noop}
          onAchievements={noop}
          onSignedOut={noop}
          onAccountDeleted={noop}
        />
      );
    case "achievements":
      return <S.achievements onBack={noop} />;
    case "album":
      return <S.album onBack={noop} onPremium={noop} />;
    case "leaderboard":
      return <S.leaderboard onBack={noop} onPlayDaily={noop} />;
    default:
      return (
        <p style={{ color: "white", padding: 40 }}>Unknown preview: {name}</p>
      );
  }
}

/** Simulated status bar and home indicator, so safe areas are visible in screenshots. */
function DeviceChrome() {
  return (
    <>
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: "var(--sat)",
          zIndex: 9999,
          pointerEvents: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 28px",
          color: "var(--cc-ink)",
          font: "600 15px system-ui",
        }}
      >
        <span>9:41</span>
        <span style={{ letterSpacing: 2 }}>●●● ▮</span>
      </div>
      <div
        style={{
          position: "fixed",
          bottom: "calc(var(--sab) / 2 - 2px)",
          left: "50%",
          width: 134,
          height: 5,
          marginLeft: -67,
          borderRadius: 3,
          background: "var(--cc-ink)",
          zIndex: 9999,
          pointerEvents: "none",
        }}
      />
    </>
  );
}

export async function renderPreview(root: Root, params: URLSearchParams) {
  const name = params.get("preview") || "home";
  if (params.get("native") === "1") {
    const cap = (window as unknown as { Capacitor?: Record<string, unknown> })
      .Capacitor;
    if (cap) cap.isNativePlatform = () => true;
  }
  // The screens should look connected; no real network is used.
  const fake = socket as unknown as {
    setTransport: (t: string) => void;
    connect: () => void;
    setActive: () => void;
  };
  fake.connect = noop;
  fake.setActive = noop;
  fake.setTransport("online");
  await seedProgress(params);
  if (params.get("premiumUser") === "1")
    savePremiumStatus({
      isPremium: true,
      expiresAt: new Date(Date.now() + 9e9).toISOString(),
      plan: "yearly",
      willRenew: true,
    });
  root.render(
    <LocaleProvider>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user" transition={{ duration: 0.16 }}>
          <Toaster position="top-center" />
          <div
            className="min-h-[100dvh] bg-cc-bg text-cc-ink font-body overflow-hidden"
            data-preview={name}
          >
            <Suspense fallback={null}>
              {pick(name, params)}
              <OpenExample panel={params.get("panel") || ""} />
            </Suspense>
          </div>
          <DeviceChrome />
        </MotionConfig>
      </LazyMotion>
    </LocaleProvider>
  );
}
