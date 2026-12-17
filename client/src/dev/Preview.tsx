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

// Hand-drawn fixtures keep the demo album legible at thumbnail size.
function doodle(seed: number, size = 320) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.scale(size / 120, size / 120);
  ctx.fillStyle = "#100e14";
  ctx.fillRect(0, 0, 120, 120);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.lineWidth = 3;
  const drawings = [
    [
      "M28 71L83 68L83 78Q57 84 28 78ZM43 77L37 92L84 92L74 78M58 70L58 42L65 42L65 68",
      "M60 38Q42 32 65 11Q62 28 71 30Q70 40 60 38 M42 22L31 15M77 18L88 10",
    ],
    [
      "M15 80L15 42Q18 21 35 33L86 86Q96 90 105 79M22 91Q48 67 63 88Q77 100 101 92",
      "M30 51L73 32M41 63L82 42M50 73L91 53",
    ],
    [
      "M23 34Q58 4 101 35L57 106ZM24 33Q32 44 47 30Q57 21 70 29Q82 40 99 33",
      "M47 54a7 7 0 1 1 .1 0M75 47a6 6 0 1 1 .1 0M58 79a7 7 0 1 1 .1 0M47 65L48 65M67 59L69 60",
    ],
    [
      "M14 87V26Q23 21 23 35V64H99V49Q107 44 107 56V90M15 79H104M25 63Q21 47 38 48Q51 49 52 63",
      "M54 64V44H98V65M59 15H70L59 31H71M79 6H95L79 22H95",
    ],
    [
      "M63 49Q50 25 42 48Q45 61 27 60C-12 78 45 127 58 95Q61 77 74 76Q99 67 70 56L102 18L90 11Z M55 64a9 9 0 1 1 -.1 0",
      "M32 76L45 87M58 60L98 16M31 35V14L15 21V40M12 42L17 39M28 37L32 34",
    ],
    [
      "M18 104V30Q21 8 53 12Q67 12 67 30M42 49Q41 30 66 30Q90 29 92 49ZM45 40L90 40",
      "M47 61L40 71M61 62L56 76M77 61L77 74M90 59L98 73M49 86L43 98M70 84L66 96M92 86L99 99",
    ],
    [
      "M34 19L72 15L73 59L99 74C117 88 93 113 80 101L38 84Z M38 38L71 32",
      "M41 26L68 23M41 66Q55 66 58 91M84 100Q78 82 98 74",
    ],
  ];
  drawings[seed % drawings.length].forEach((d, k) => {
    ctx.strokeStyle = k
      ? [
          "#ffa6bb",
          "#75bbff",
          "#ff6894",
          "#b69aff",
          "#ffca63",
          "#76dbff",
          "#91eed4",
        ][seed % 7]
      : "#fff4df";
    ctx.stroke(new Path2D(d));
  });
  return c.toDataURL();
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
      score: ((i * 37) % 97) + 3,
      guessCorrect: i % 3 !== 0,
      category: "home",
      imageData: i % 8 < 2 ? cat() : doodle(i % 8 === 7 ? 0 : i % 8),
    });
  }
}

function cat() {
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = 480;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#100e14";
  ctx.fillRect(0, 0, 480, 480);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = 9;
  const line = (color: string, path: string) => {
    ctx.strokeStyle = color;
    ctx.stroke(new Path2D(path));
  };
  line(
    "#fff9f2",
    "M91 207 L100 80 L175 149 Q234 126 304 146 L378 78 L386 210 C452 390 46 412 87 223 Z M133 223 Q155 250 174 222 M283 220 Q310 248 330 220 M215 238 L249 238 L231 252 Z M231 250 Q227 285 195 264 M231 250 Q238 283 268 264 M45 236 L113 253 M47 285 L116 279 M350 249 L427 227 M351 277 L425 285"
  );
  line(
    "#ff5988",
    "M126 151 L127 126 L147 151 M328 151 L354 126 L355 153 M147 266 l-9 11 M163 266 l-8 12 M308 267 l-7 12 M321 266 l-6 12"
  );
  line(
    "#ffcd57",
    "M185 118 L210 118 L185 94 L207 94 M224 79 L254 79 L223 50 L254 50 M330 345 Q308 319 289 337 Q276 357 328 384 Q388 348 365 331 Q344 321 330 345"
  );
  return c.toDataURL();
}
function sampleResult(variant: string): GameResult {
  const base: GameResult = {
    word: variant === "long" ? "Tuvalet kağıdı" : "Horlama",
    wordEmoji: variant === "long" ? "🧻" : "😴",
    imageData: cat(),
    aiComment: "O bıyıklara bayıldım. Çerçeveyi ben seçerim.",
    aiScore: variant === "high" ? 94 : variant === "low" ? 28 : 62,
    mode: "classic",
    guessCorrect: variant !== "wrong",
    playerGuess: variant === "wrong" ? "Ampul" : "Horlama",
    tokensEarned: 5,
  };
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
          <PreviewJudge image={cat()} />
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
      bet: ".cc-connect main button:has(.bg-cc-gold\\/15)",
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
      return <PreviewJudge image={cat()} />;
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
      );
    }
    case "codraw":
      return (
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
              trialDays: 0,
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
          color: "#fff",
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
          background: "rgba(255,255,255,.55)",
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
            className="min-h-[100dvh] bg-[#07060A] text-white font-body overflow-hidden"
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
