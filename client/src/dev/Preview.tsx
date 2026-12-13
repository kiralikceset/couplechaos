/**
 * DEV ONLY screen preview for screenshots (see boot.ts). Renders one screen with sample props.
 */
import { Suspense, lazy, useEffect,useState, type ReactNode } from "react";
import type { Root } from "react-dom/client";
import { AnimatePresence,m,LazyMotion, MotionConfig, domAnimation } from "framer-motion";
import {routeMotion,useReducedMotion,time} from "@/lib/motion";
import { LocaleProvider } from "@/contexts/LocaleContext";
import { Toaster } from "@/components/ui/sonner";
import socket from "@/lib/socket";
import { addToAlbum } from "@/lib/album";
import { savePremiumStatus } from "@/lib/premium";
import { checkNewAchievements, incrementStat, recordGamePlayed, addCategoryPlayed } from "@/lib/retention";
import type { GameResult } from "@/pages/GameApp";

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

/** A wobbly doodle on the game's dark canvas, as a data URL. */
function doodle(seed: number, size = 480): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const colors = ["#FFFFFF", "#FF1A6C", "#FBBF24", "#60A5FA", "#4ADE80"];
  let r = seed * 9301 + 49297;
  const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let s = 0; s < 4 + (seed % 3); s++) {
    ctx.strokeStyle = colors[(seed + s) % colors.length];
    ctx.lineWidth = size * (0.012 + rand() * 0.012);
    ctx.beginPath();
    const cx = size * (0.3 + rand() * 0.4);
    const cy = size * (0.3 + rand() * 0.4);
    const rad = size * (0.12 + rand() * 0.18);
    for (let a = 0; a <= Math.PI * 2 + 0.2; a += 0.25) {
      const wob = rad * (0.85 + rand() * 0.3);
      const x = cx + Math.cos(a) * wob;
      const y = cy + Math.sin(a) * wob * (0.7 + (s % 2) * 0.3);
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return canvas.toDataURL("image/jpeg", 0.85);
}

async function seedProgress(params: URLSearchParams) {
  for (let i = 0; i < 12; i++) incrementStat("totalGames");
  incrementStat("sharedResults");
  recordGamePlayed();
  ["home", "date", "food"].forEach(addCategoryPlayed);
  checkNewAchievements();
  const count = Number(params.get("album") ?? 14);
  const words = [["Horlama", "😴"], ["Kedi", "🐱"], ["Pizza", "🍕"], ["Yatak", "🛏️"], ["Gitar", "🎸"], ["Duş", "🚿"], ["Çorap", "🧦"], ["Mum", "🕯️"]];
  for (let i = 0; i < count; i++) {
    const [word, emoji] = words[i % words.length];
    const ts = Date.now() - i * 86_400_000 * 0.7;
    await addToAlbum({ id: String(ts), ts, mode: "classic", partner: "Deniz", word, emoji, score: (i * 37) % 97 + 3, guessCorrect: i % 3 !== 0, category: "home", imageData: i===0?cat():doodle(i + 1, 240) });
  }
}

function cat(){
 const c=document.createElement("canvas"); c.width=480;c.height=480;
 const ctx=c.getContext("2d")!;
 ctx.fillStyle="#100e14";ctx.fillRect(0,0,480,480);
 ctx.lineCap=ctx.lineJoin="round";ctx.lineWidth=9;
 const line=(color:string,path:string)=>{ctx.strokeStyle=color;ctx.stroke(new Path2D(path))}
 line("#fff9f2","M91 207 L100 80 L175 149 Q234 126 304 146 L378 78 L386 210 C452 390 46 412 87 223 Z M133 223 Q155 250 174 222 M283 220 Q310 248 330 220 M215 238 L249 238 L231 252 Z M231 250 Q227 285 195 264 M231 250 Q238 283 268 264 M45 236 L113 253 M47 285 L116 279 M350 249 L427 227 M351 277 L425 285")
 line("#ff5988","M126 151 L127 126 L147 151 M328 151 L354 126 L355 153 M147 266 l-9 11 M163 266 l-8 12 M308 267 l-7 12 M321 266 l-6 12")
 line("#ffcd57","M185 118 L210 118 L185 94 L207 94 M224 79 L254 79 L223 50 L254 50 M330 345 Q308 319 289 337 Q276 357 328 384 Q388 348 365 331 Q344 321 330 345")
 return c.toDataURL()
}
function sampleResult(variant: string): GameResult {
  const base: GameResult = {
    word: variant === "long" ? "Tuvalet kağıdı" : "Horlama",
    wordEmoji: variant === "long" ? "🧻" : "😴",
    imageData: cat(),
    aiComment: "Bu bir horlama değil, bu bir uzay gemisinin kalkış anı.",
    aiScore: variant === "high" ? 94 : variant === "low" ? 28 : 62,
    mode: "classic",
    guessCorrect: variant !== "wrong",
    playerGuess: variant === "wrong" ? "Ampul" : "Horlama",
    tokensEarned: 5,
  };
  if (variant === "bet" || variant === "full") Object.assign(base, { bet: "coffee", betMine: 62, betPartner: 48, betRounds: 2 });
  if (variant === "daily" || variant === "full") Object.assign(base, { dailyRank: 4, dailyTotal: 9 });
  if (variant === "codraw") Object.assign(base, { mode: "co-draw", guessCorrect: undefined, playerGuess: undefined });
  return base;
}

const PreviewJudge = lazy(()=>import("@/components/game/JudgingView"));
function PreviewReveal(){
 const quiet=useReducedMotion()
 const [ready,set]=useState(false)
 useEffect(()=>{const id=setTimeout(()=>set(true),time.pulse*1000);return()=>clearTimeout(id)},[])
 return <div className="relative min-h-[100dvh]"><AnimatePresence initial={false} custom={1}>
 <m.div key={String(ready)} custom={1} className="cc-route" {...routeMotion(quiet)}>
 {ready?<S.result result={sampleResult("high")} partnerName="Deniz" onHome={noop} onPlayAgain={noop} onLeaderboard={noop}/>:<PreviewJudge image={cat()}/>}
 </m.div></AnimatePresence></div>
}
function pick(name: string, params: URLSearchParams): ReactNode {
  const v = params.get("variant") || "";
  switch (name) {
    case "onboarding": return <S.onboarding onNext={noop} onProfile={noop} transport="online" />;
    case "how": return <S.how onBack={noop} onNext={noop} />;
    case "login": return <S.login onSignedIn={noop} />;
    case "judging": return <PreviewJudge image={cat()} />;
    case "reveal": return <PreviewReveal />;
    case "home": return <S.home onPlayClassic={noop} onPlayCoDraw={noop} onDailyChallenge={noop} onPlaySolo={noop} onLeaderboard={noop} onProfile={noop} onPremium={noop} onAchievements={noop} onAlbum={noop} partnerName={null} />;
    case "connect": return (
      <S.connect
        onBack={noop} onProfile={noop} onSelectCategory={noop}
        selectedCategory={v === "daily" ? "daily_challenge" : params.get("cat") || "home"}
        mode={v === "codraw" ? "co-draw" : "classic"} solo={v === "solo"}
        bet={params.get("bet") ?? "coffee"} onSelectBet={noop}
      />
    );
    case "invite": return <S.invite code="ABC123" onCancel={noop} />;
    case "waiting": return <S.waiting code="K7Q2MX" onBack={noop} onProfile={noop} />;
    case "game": {
      const phase = (v || "drawing") as "describing" | "drawing" | "watch_drawing" | "generating";
      const role = params.get("role") || (phase === "drawing" ? "drawer" : "describer");
      return (
        <S.game
          phase={phase} role={role} word="Horlama" wordEmoji="😴" timeLimit={60} endsAt={Date.now() + 42_000} roundNumber={1}
          code="K7Q2MX" onProfile={noop} partnerName="Deniz" partnerGuess={null}
          receivedHints={[{ id: "1", text: "Gece çok ses" }, { id: "2", text: "Yatakta olur" }, { id: "3", text: "Burnundan" }]}
          hintOptions={[{ id: "a", label: "İlk harf", cost: 2, kind: "letter", used: false }, { id: "b", label: "Harf sayısı", cost: 1, kind: "count", used: false }, { id: "c", label: "Yapay zekâ ipucu", cost: 4, kind: "ai", used: false }]}
          guessOptions={["Ampul", "Horlama", "Çorap", "Duş"]}
        />
      );
    }
    case "codraw": return <S.codraw word="Pizza" timeLimit={20} endsAt={Date.now() + 15_000} roundNumber={1} seat={0} myName="Mira" myAvatar="🦊" partnerName="Partner" partnerAvatar="🐼" />;
    case "result": return <S.result result={sampleResult(v)} partnerName="Deniz" onPlayAgain={noop} onHome={noop} onLeaderboard={noop} onReport={params.has("report") ? noop : undefined} onPeakOffer={v === "peak" ? noop : undefined} />;
    case "premium": return <S.premium reason={v === "limit" ? "limit" : "upgrade"} onBack={noop} onPurchased={noop} />;
    case "profile": return <S.profile onBack={noop} partnerName="Deniz" onPremium={noop} onAlbum={noop} onSignIn={noop} onAchievements={noop} onSignedOut={noop} onAccountDeleted={noop} />;
    case "achievements": return <S.achievements onBack={noop} />;
    case "album": return <S.album onBack={noop} onPremium={noop} />;
    case "leaderboard": return <S.leaderboard onBack={noop} onPlayDaily={noop} />;
    default: return <p style={{ color: "white", padding: 40 }}>Unknown preview: {name}</p>;
  }
}

/** Simulated status bar and home indicator, so safe areas are visible in screenshots. */
function DeviceChrome() {
  return (
    <>
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: "var(--sat)", zIndex: 9999, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 28px", color: "#fff", font: "600 15px system-ui" }}>
        <span>9:41</span><span style={{ letterSpacing: 2 }}>●●● ▮</span>
      </div>
      <div style={{ position: "fixed", bottom: "calc(var(--sab) / 2 - 2px)", left: "50%", width: 134, height: 5, marginLeft: -67, borderRadius: 3, background: "rgba(255,255,255,.55)", zIndex: 9999, pointerEvents: "none" }} />
    </>
  );
}

export async function renderPreview(root: Root, params: URLSearchParams) {
  const name = params.get("preview") || "home";
  if (params.get("native") === "1") {
    const cap = (window as unknown as { Capacitor?: Record<string, unknown> }).Capacitor;
    if (cap) cap.isNativePlatform = () => true;
  }
  // The screens should look connected; no real network is used.
  const fake = socket as unknown as { setTransport: (t: string) => void; connect: () => void; setActive: () => void };
  fake.connect = noop;
  fake.setActive = noop;
  fake.setTransport("online");
  await seedProgress(params);
  if (params.get("premiumUser") === "1") savePremiumStatus({ isPremium: true, expiresAt: new Date(Date.now() + 9e9).toISOString(), plan: "yearly", willRenew: true });
  root.render(
    <LocaleProvider>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user" transition={{ duration: 0.16 }}>
          <Toaster position="top-center" />
          <div className="min-h-[100dvh] bg-[#07060A] text-white font-body overflow-hidden" data-preview={name}>
            <Suspense fallback={null}>{pick(name, params)}</Suspense>
          </div>
          <DeviceChrome />
        </MotionConfig>
      </LazyMotion>
    </LocaleProvider>,
  );
}
