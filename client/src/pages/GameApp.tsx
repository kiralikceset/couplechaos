import type { Guess } from "@/components/screens/GameScreen";
/**
 * DESIGN: Electric Pulse - Main Game Controller
 * Professional flow: Splash → Onboarding → Login → Premium → Home → Connect/Game
 * Features: Multiple game modes, Home screen hub, Login, Premium paywall
 * Proper back navigation, device back button support, no amateur UX
 */

import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
  lazy,
  Suspense,
} from "react";
import socket from "@/lib/socket";
import {
  LoginScreen,
  HomeScreen,
  ProfileScreen,
  GameScreen,
  ResultScreen,
  loadLoginScreen,
  loadHomeScreen,
  loadProfileScreen,
  loadGameScreen,
  loadResultScreen,
} from "@/lib/preparedScreens";
import { getProfile, incrementGamesPlayed } from "@/lib/gameData";
import {
  requestNotificationPermission,
  startPartnerWaitingNotifications,
  stopPartnerWaitingNotifications,
} from "@/lib/notifications";
import {
  playWordReveal,
  playPartnerJoined,
  playError,
  playSuccess,
  playAchievement,
} from "@/lib/sounds";
import {
  recordGamePlayed,
  checkNewAchievements,
  incrementStat,
  addCategoryPlayed,
  updateCompatibility,
} from "@/lib/retention";
import { addToAlbum } from "@/lib/album";
import { canPlayFree, initPremium, isPremiumUser, recordFreeGame } from "@/lib/premium";
import { getLocale, t } from "@/lib/i18n";
import { findWordEmoji } from "@/lib/wordPool";
import { getRoast } from "@/lib/aiRoast";
import { scoreBucket, screen as trackScreen, track } from "@/lib/analytics";
import OnboardingScreen from "@/components/screens/OnboardingScreen";
import { isSignedIn } from "@/lib/auth";
import ConnectScreen from "@/components/screens/ConnectScreen";
import InviteScreen from "@/components/screens/InviteScreen";
import type { ReplayStroke } from "@/components/game/DrawingCanvas";
import { INVITE_EVENT, takePendingInvite } from "@/lib/invite";
import WaitingScreen from "@/components/screens/WaitingScreen";
import CoDrawScreen from "@/components/screens/CoDrawScreen";
import { createThumbnail } from "@/lib/imageUtils";
import { m } from "framer-motion";
import { routeMotion, haptic, time, useReducedMotion } from "@/lib/motion";
import { toast } from "sonner";
import { refreshFeatures } from "@/lib/features";

// These screens are packaged in the APK but parsed only when needed.
import HowItWorksScreen from "@/components/screens/HowItWorksScreen";
const AlbumScreen = lazy(() => import("@/components/screens/AlbumScreen"));
const PremiumScreen = lazy(() => import("@/components/screens/PremiumScreen"));
const AchievementsScreen = lazy(
  () => import("@/components/screens/AchievementsScreen")
);

export type GamePhase =
  | "drawing"
  | "watch_drawing"
  | "generating"
  | "co_drawing"
  | null;
export type GameMode = "classic" | "co-draw";
export type ScreenState =
  | "onboarding"
  | "how-it-works"
  | "login"
  | "home"
  | "connect"
  | "waiting"
  | "game"
  | "result"
  | "share"
  | "profile"
  | "category"
  | "premium"
  | "album"
  | "achievements"
  | "invite";

export interface GameResult {
  word: string;
  imageData: string;
  aiComment: string;
  aiScore?: number;
  outcome?: "win" | "loss" | "draw";
  opponentScore?: number;
  mode?: GameMode;
  judgedBy?: "ai" | "offline";
  wordEmoji?: string;
  aiGuess?: string;
  playerGuess?: string | null;
  guessCorrect?: boolean;
  drew?: boolean;
  /** The drawing as strokes, for the replay video. */
  strokes?: ReplayStroke[];
  strokeAspect?: number;
  /** A Premium player is in this room: the round doesn't count toward free games. */
  premiumRoom?: boolean;
  /** Bet card id picked before the game ("" = none). */
  bet?: string;
  /** Bet points so far: mine, the partner's, and bet rounds played (the server keeps the tally). */
  betMine?: number;
  betPartner?: number;
  betRounds?: number;
}

export interface GameAppStart {
  initialScreen?: ScreenState;
  initialHistory?: ScreenState[];
  pushEntry?: boolean;
}

export default function GameApp({
  initialScreen,
  initialHistory = [],
  pushEntry = false,
}: GameAppStart) {
  useLayoutEffect(() => {
    if (pushEntry)
      window.history.pushState({ coupleChaos: true }, "", window.location.href);
  }, []);
  // Determine initial screen based on whether user has completed onboarding
  const getInitialScreen = (): ScreenState => {
    let hasOnboarded: string | null = null;
    let isLoggedIn: string | null = null;
    try {
      hasOnboarded = localStorage.getItem("cc_onboarded");
      // Old guest sessions ("guest") must sign in now: only a real account counts.
      isLoggedIn = isSignedIn() ? "yes" : null;
    } catch {
      // Continue with onboarding if persistent storage is temporarily blocked.
    }
    if (hasOnboarded && isLoggedIn) return "home";
    if (hasOnboarded) return "login";
    return "onboarding";
  };

  const [screen, commitScreen] = useState<ScreenState>(
    () => initialScreen ?? getInitialScreen()
  );
  const quiet = useReducedMotion();
  const [direction,setDirection]=useState(1);
  const setScreen=useCallback((to:ScreenState,back=false)=>{
    setDirection(back||to==="home"?-1:1);
    commitScreen(to);
  },[]);
  const [history, setHistory] = useState<ScreenState[]>(initialHistory);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  /** Pre-game bet the host picked on the connect screen. */
  const [selectedBet, setSelectedBet] = useState("");
  const [word, setWord] = useState<string | null>(null);
  const [timeLimit, setTimeLimit] = useState(10);
  const [phaseEndsAt, setPhaseEndsAt] = useState<number | undefined>();
  const [roundNumber, setRoundNumber] = useState(1);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [gamePhase, setGamePhase] = useState<GamePhase>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [partnerAvatar, setPartnerAvatar] = useState<string | null>(null);
  /** Matched with a stranger: show report/block. */
  const [isRandom, setIsRandom] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>("classic");
  const [seat, setSeat] = useState(0);
  const [transport, setTransport] = useState(socket.transport);
  /** Room code from an invite link (shows the invite screen). */
  const [inviteCode, setInviteCode] = useState<string | null>(() => (initialScreen === "invite" ? takePendingInvite() : null));
  useEffect(() => {
    void refreshFeatures(socket.baseUrl).then(() => initPremium());
  }, []);
  useEffect(() => {
    const onInvite = () => {
      const code = takePendingInvite();
      if (!code) return;
      setInviteCode(code);
      setHistory(["home"]);
      setScreen("invite");
    };
    window.addEventListener(INVITE_EVENT, onInvite);
    return () => window.removeEventListener(INVITE_EVENT, onInvite);
  }, []);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    "mixed"
  );
  const roundStartedAtRef = useRef(Date.now());
  const suppressNextPopRef = useRef(false);
  const gameModeRef = useRef<GameMode>("classic");
  gameModeRef.current = gameMode;
  useEffect(() => trackScreen(screen), [screen]);

  /** Why the Premium screen is open: the free limit was hit, or the player opened it. */
  const [paywallReason, setPaywallReason] = useState<"limit" | "limit_peak" | "upgrade" | "album">("upgrade");
  function openPaywall(reason: "limit" | "limit_peak" | "upgrade" | "album") {
    setPaywallReason(reason);
    navigate("premium");
  }

  // Prepare only the next likely screen, after the current screen is visible.
  useEffect(() => {
    const load =
      screen === "how-it-works"
        ? loadLoginScreen
        : screen === "login"
          ? loadHomeScreen
          : screen === "onboarding"
            ? loadProfileScreen
            : screen === "connect" || screen === "waiting"
              ? loadGameScreen
              : screen === "game"
                ? loadResultScreen
                : null;
    if (!load) return;
    const timer = window.setTimeout(() => {
      void load().catch(() => {});
    }, 300);
    return () => window.clearTimeout(timer);
  }, [screen]);

  useEffect(() => {
    const needsConnection =
      ["home", "connect", "waiting", "game", "result"].includes(screen) ||
      roomCode !== null;
    const visible = () =>
      socket.setActive(
        needsConnection && document.visibilityState !== "hidden"
      );
    const online = () => {
      if (needsConnection) socket.connect();
    };
    visible();
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", online);
    };
  }, [screen, roomCode]);

  // Navigate forward - push current screen to history
  const navigate = useCallback(
    (to: ScreenState) => {
      window.history.pushState({ coupleChaos: true }, "", window.location.href);
      setHistory(prev => [...prev, screen]);
      setScreen(to);
    },
    [screen]
  );

  const popScreen = useCallback(() => {
    setHistory(prev => {
      if (prev.length === 0) {
        if (screen === "home") return [];
        setScreen("home");
        return [];
      }
      const newHistory = [...prev];
      const last = newHistory.pop()!;
      setScreen(last,true);
      return newHistory;
    });
  }, [screen]);

  // UI back buttons update both the app stack and the WebView history stack.
  const goBack = useCallback(() => {
    suppressNextPopRef.current = true;
    window.history.back();
    popScreen();
  }, [popScreen]);

  // Handle browser/device back button
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (suppressNextPopRef.current) {
        suppressNextPopRef.current = false;
        return;
      }

      // During game or waiting, don't allow back (would break game flow)
      if (screen === "game" || screen === "waiting") {
        window.history.pushState(
          { coupleChaos: true },
          "",
          window.location.href
        );
        return;
      }

      // At root screens Android handles Back normally and can close the app.
      if (screen === "home" || screen === "onboarding" || screen === "login")
        return;
      popScreen();
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [screen, popScreen]);

  // Game transport status
  useEffect(() => {
    const onTransportChanged = ({
      transport: nextTransport,
    }: {
      transport: typeof socket.transport;
    }) => {
      setTransport(nextTransport);
    };
    socket.on("transport_changed", onTransportChanged);
    return () => {
      socket.off("transport_changed", onTransportChanged);
    };
  }, []);

  // Game transport events
  useEffect(() => {
    const onRoomCreated = ({
      code,
      role: nextRole,
      mode,
      random,
    }: {
      code: string;
      role: string;
      mode?: GameMode;
      random?: boolean;
    }) => {
      setIsRandom(Boolean(random));
      if (mode) setGameMode(mode);
      setRoomCode(code);
      setRole(nextRole);
      if (!random) track("invite_created");
      setHistory(["home", "connect"]);
      setScreen("waiting");
    };
    const onRoomJoined = ({
      code,
      role: nextRole,
      mode,
      random,
    }: {
      code: string;
      role: string;
      mode?: GameMode;
      random?: boolean;
    }) => {
      setIsRandom(Boolean(random));
      if (mode) setGameMode(mode);
      setRoomCode(code);
      setRole(nextRole);
      setHistory(["home", "connect"]);
      setScreen("waiting");
    };
    const onPlayerJoined = (data: { partnerName?: string; partnerAvatar?: string }) => {
      if (data?.partnerName) setPartnerName(data.partnerName);
      if (data?.partnerAvatar) setPartnerAvatar(data.partnerAvatar);
      track("partner_joined");
      playPartnerJoined();
      haptic("medium");
      toast.custom(()=><div aria-hidden className="cc-pair"><span>{getProfile().avatar || "💗"}</span><span>{data.partnerAvatar || "💕"}</span></div>, {duration:time.celebration*1000});
      stopPartnerWaitingNotifications();
    };
    const onGameStarted = () => {
      setGuesses([]);
      setResult(null);
      setWord(null);
      roundStartedAtRef.current = Date.now();
      setGamePhase(null);
      setHistory(["home"]);
      setScreen("game");
      track("game_started", { mode: gameModeRef.current });
      playWordReveal();
      stopPartnerWaitingNotifications();
    };
    const onYourRole = ({
      role: nextRole,
      word: nextWord,
      timeLimit: nextLimit,
      localEndsAt,
      round,
      mode,
      seat: nextSeat,
      partnerName: nextPartner,
      partnerAvatar: nextPartnerAvatar,
    }: {
      wordEmoji?: string;
      role: string;
      word?: string | null;
      timeLimit?: number;
      localEndsAt?: number;
      round?: number;
      mode?: GameMode;
      seat?: number;
      partnerName?: string;
      partnerAvatar?: string;
    }) => {
      if (mode === "co-draw") {
        setGameMode("co-draw");
        setRole(nextRole);
        setSeat(nextSeat || 0);
        if (nextPartner) setPartnerName(nextPartner);
        if (nextPartnerAvatar) setPartnerAvatar(nextPartnerAvatar);
        setRoundNumber(round || 1);
        setWord(nextWord || null);
        setTimeLimit(nextLimit || 20);
        setPhaseEndsAt(localEndsAt);
        setGamePhase("co_drawing");
        return;
      }
      if (mode === "classic") setGameMode("classic");
      setRole(nextRole);
      setRoundNumber(round || 1);
      setWord(nextWord || null);
      setTimeLimit(nextLimit || 10);
      setPhaseEndsAt(localEndsAt);
      setGamePhase(nextRole === "drawer" ? "drawing" : "watch_drawing");
    };
    const onGenerating = () => setGamePhase("generating");
    const onShowResult = ({
      word: resultWord,
      imageData,
      aiComment,
      aiScore,
      outcome,
      opponentScore,
      mode: resultMode,
      judgedBy,
      wordEmoji,
      aiGuess,
      playerGuess,
      guessCorrect,
      drew,
      strokes,
      strokeAspect,
      premiumRoom,
      bet,
      betMine,
      betPartner,
      betRounds,
    }: GameResult) => {
      const numericScore = Number.isFinite(aiScore)
        ? Math.max(1, Math.min(100, Math.round(aiScore!)))
        : 3;
      const nextResult = {
        word: resultWord || word || "Çizim",
        imageData: imageData || "",
        // No AI comment for this language → a funny offline one in this phone's language.
        aiComment: aiComment || getRoast(numericScore, resultWord || word || undefined),
        aiScore: numericScore,
        outcome,
        opponentScore: Number.isFinite(opponentScore)
          ? opponentScore
          : undefined,
        mode: resultMode,
        judgedBy,
        wordEmoji: wordEmoji || findWordEmoji(resultWord || word || ""),
        aiGuess,
        playerGuess,
        guessCorrect,
        drew,
        strokes: Array.isArray(strokes) ? strokes : undefined,
        strokeAspect,
        premiumRoom,
        bet: bet || "",
        betMine,
        betPartner,
        betRounds,
      };
      if (guessCorrect && !drew) {
        try {
          localStorage.setItem("cc_correct_guesses", String((Number(localStorage.getItem("cc_correct_guesses")) || 0) + 1));
        } catch { /* ignore */ }
      }
      setResult(nextResult);
      track("game_finished", { score_bucket: scoreBucket(numericScore) });
      incrementGamesPlayed();
      if (betRounds !== 1) recordFreeGame(Boolean(premiumRoom));
      incrementStat("totalGames");
      if (outcome === "win") incrementStat("gamesWon");
      if (numericScore === 100) incrementStat("perfectGuesses");
      const elapsedSeconds = Math.max(
        1,
        Math.min(
          300,
          Math.round((Date.now() - roundStartedAtRef.current) / 1000)
        )
      );
      updateCompatibility(
        numericScore >= 60,
        elapsedSeconds,
        numericScore <= 20
      );
      recordGamePlayed();
      if (selectedCategory) addCategoryPlayed(selectedCategory);
      void saveGameHistory(nextResult);

      const [badge] = checkNewAchievements();
      if(badge){
        haptic("medium");
        playAchievement();
        toast.custom(()=><div className="cc-award" role="status"><span>{badge.emoji}</span>{t(badge.nameKey)}</div>,{duration:time.pulse*1000});
      }

      setHistory(["home"]);
      setScreen("result");

    };
    const onPartnerDisconnected = () => {
      resetGame();
      setHistory(["home"]);
      setScreen("connect");
      playError();
    };
    const onJoinError = ({ message }: { message?: string } = {}) => {
      playError();
      if (screen === "result") {
        // The room is gone (partner left long ago / server restarted): back to the start.
        toast.error(t("game.roomClosed"));
        resetGame();
        setHistory([]);
        setScreen("home");
        return;
      }
      if (screen !== "connect") toast.error(message || t("net.joinFailed"));
    };
    const onProtocolError = ({ message }: { message?: string } = {}) => {
      playError();
      toast.error(message || "Oyun işlemi tamamlanamadı.");
    };

    const onGuess = (item: Guess) => setGuesses(current => [...current.slice(-79), item]);
    socket.on("partner_guess", onGuess);
    socket.on("guess_rejected", onProtocolError);
    socket.on("room_created", onRoomCreated);
    socket.on("room_joined", onRoomJoined);
    socket.on("player_joined", onPlayerJoined);
    socket.on("game_started", onGameStarted);
    socket.on("your_role", onYourRole);
    socket.on("generating_result", onGenerating);
    socket.on("show_result", onShowResult);
    socket.on("partner_disconnected", onPartnerDisconnected);
    socket.on("join_error", onJoinError);
    socket.on("protocol_error", onProtocolError);

    return () => {
      socket.off("partner_guess", onGuess);
      socket.off("guess_rejected", onProtocolError);
      socket.off("room_created", onRoomCreated);
      socket.off("room_joined", onRoomJoined);
      socket.off("player_joined", onPlayerJoined);
      socket.off("game_started", onGameStarted);
      socket.off("your_role", onYourRole);
      socket.off("generating_result", onGenerating);
      socket.off("show_result", onShowResult);
      socket.off("partner_disconnected", onPartnerDisconnected);
      socket.off("join_error", onJoinError);
      socket.off("protocol_error", onProtocolError);
    };
  }, [partnerName, screen, selectedCategory, word]);

  // Save game to history
  async function saveGameHistory(game: {
    word: string;
    imageData: string;
    aiComment: string;
    aiScore?: number;
    mode?: GameMode;
    wordEmoji?: string;
    guessCorrect?: boolean;
  }) {
    const premium = isPremiumUser();
    const thumbnail = await createThumbnail(game.imageData, premium ? 240 : 160);
    const now = Date.now();
    await addToAlbum({
      id: now.toString(),
      ts: now,
      mode: game.mode || "classic",
      partner: partnerName || "Partner",
      word: game.word,
      score: game.aiScore ?? 3,
      emoji: game.wordEmoji || "",
      guessCorrect: game.guessCorrect,
      category: selectedCategory || undefined,
      date: new Date().toLocaleDateString(),
      imageData: thumbnail,
    }, premium);
  }

  /** Report + block the stranger: ends the game for both, never matched again. */
  function reportPartner() {
    toast(t("report.ask"), {
      action: {
        label: t("report.do"),
        onClick: () => {
          socket.emit("report_partner", { reason: "user_report" });
          toast.success(t("report.done"));
          resetGame();
          setPartnerName(null);
          setHistory([]);
          setScreen("home");
        },
      },
    });
  }

  function resetGame() {
    setIsRandom(false);
    setRoomCode(null);
    setRole(null);
    setWord(null);
    setGamePhase(null);
    setResult(null);
  }

  function leaveGame() {
    socket.emit("cancel_room", { code: roomCode });
    resetGame();
  }

  function playAgain() {
    // A classic match consumes one free game, never split the two turns with a paywall.
    if (result?.betRounds !== 1 && !result?.premiumRoom && !canPlayFree()) {
      openPaywall("limit");
      return;
    }
    socket.emit("play_again", { code: roomCode, round: roundNumber, premium: isPremiumUser() });
  }

  // Request notification permission
  useEffect(() => {
    const timer = setTimeout(() => requestNotificationPermission(), 3000);
    return () => clearTimeout(timer);
  }, []);

  // Partner waiting notifications
  useEffect(() => {
    if (screen === "waiting") {
      startPartnerWaitingNotifications();
    } else {
      stopPartnerWaitingNotifications();
    }
    return () => stopPartnerWaitingNotifications();
  }, [screen]);

  // === FLOW HANDLERS ===

  // Onboarding complete → Login
  function handleOnboardingDone() {
    track("onboarding_completed");
    try {
      localStorage.setItem("cc_onboarded", "true");
    } catch {
      /* Continue in memory. */
    }
    setHistory([]);
    setScreen("login");
  }

  // Signed in → Home (or profile setup the first time)
  function handleSignedIn() {
    setHistory([]);
    const profile = getProfile();
    setScreen(profile.username.trim() ? "home" : "profile");
  }

  // Start game mode
  function handlePlayCoDraw() {
    setGameMode("co-draw");
    navigate("connect");
  }

  function handlePlayClassic() {
    setGameMode("classic");
    navigate("connect");
  }

  return (
    <div className="relative min-h-[100dvh] bg-cc-bg text-white font-body overflow-hidden">
      <Suspense
        fallback={<div className="h-[100dvh] bg-cc-bg" aria-busy="true" />}
      >
        {/* Unmount outgoing timers and socket listeners before the next turn enters. */}
          <m.div key={screen} data-screen={screen} className="cc-route" custom={direction} {...routeMotion(quiet)}>
        {/* === ONBOARDING FLOW === */}
        {screen === "onboarding" && (
          <OnboardingScreen
            onNext={() => navigate("how-it-works")}
            onProfile={() => navigate("profile")}
            transport={transport}
          />
        )}
        {screen === "how-it-works" && (
          <HowItWorksScreen onBack={goBack} onNext={handleOnboardingDone} />
        )}

        {/* === AUTH FLOW === */}
        {screen === "login" && <LoginScreen onSignedIn={handleSignedIn} />}

        {/* === HOME === */}
        {screen === "home" && (
          <HomeScreen
            onPlayClassic={handlePlayClassic}
            onPlayCoDraw={handlePlayCoDraw}
            onProfile={() => navigate("profile")}
            onPremium={() => openPaywall("upgrade")}
            onAchievements={() => navigate("achievements")}
            onAlbum={() => navigate("album")}
            partnerName={partnerName}
          />
        )}

        {/* === GAME SETUP === */}
        {screen === "connect" && (
          <ConnectScreen
            onBack={goBack}
            onProfile={() => navigate("profile")}
            onSelectCategory={setSelectedCategory}
            selectedCategory={selectedCategory}
            mode={gameMode}
            onNeedPremium={() => openPaywall("limit")}
            onLockedPack={() => openPaywall("upgrade")}
            bet={selectedBet}
            onSelectBet={setSelectedBet}
          />
        )}
        {screen === "invite" && inviteCode && (
          <InviteScreen
            code={inviteCode}
            onCancel={() => {
              setInviteCode(null);
              setHistory([]);
              setScreen("home");
            }}
          />
        )}
        {screen === "waiting" && (
          <WaitingScreen
            code={roomCode}
            onBack={() => {
              leaveGame();
              setHistory(["home"]);
              setScreen("connect");
            }}
            onProfile={() => navigate("profile")}
          />
        )}

        {/* === CLASSIC GAME === */}
        {screen === "game" && gameMode === "co-draw" && gamePhase === "co_drawing" && (
          <CoDrawScreen
            word={word}
            timeLimit={timeLimit}
            endsAt={phaseEndsAt}
            roundNumber={roundNumber}
            seat={seat}
            myName={getProfile().username}
            myAvatar={getProfile().avatar}
            partnerName={partnerName}
            partnerAvatar={partnerAvatar}
          />
        )}
        {screen === "game" && !(gameMode === "co-draw" && gamePhase === "co_drawing") && (
          <GameScreen
            phase={gamePhase}
            role={role}
            word={word}
            timeLimit={timeLimit}
            endsAt={phaseEndsAt}
            roundNumber={roundNumber}
            key={roundNumber}
            guesses={guesses}
            code={roomCode}
            partnerName={partnerName}
            onReport={isRandom ? reportPartner : undefined}
          />
        )}
        {/* === RESULTS === */}
        {screen === "result" && result && (
          <ResultScreen
            result={result}
            partnerName={partnerName}
            onPlayAgain={playAgain}
            onReport={isRandom ? reportPartner : undefined}
            onPeakOffer={() => openPaywall("limit_peak")}
            onHome={() => {
              leaveGame();
              setHistory([]);
              setScreen("home");
            }}
          />
        )}

        {/* === UTILITY SCREENS === */}
        {screen === "profile" && (
          <ProfileScreen
            onBack={() => {
              const profile = getProfile();
              if (history.length > 0) {
                goBack();
              } else if (profile.username.trim()) {
                setScreen("home");
              } else {
                setScreen("login");
              }
            }}
            partnerName={partnerName}
            onPremium={() => openPaywall("upgrade")}
            onAlbum={() => navigate("album")}
            onSignIn={() => navigate("login")}
            onAchievements={() => navigate("achievements")}
            onSignedOut={() => {
              if (roomCode) leaveGame();
              setHistory([]);
              setScreen("login");
            }}
            onAccountDeleted={() => {
              if (roomCode) leaveGame();
              setPartnerName(null);
              setHistory([]);
              setScreen("onboarding");
            }}
          />
        )}
        {screen === "premium" && (
          <PremiumScreen
            reason={paywallReason}
            onBack={goBack}
            onPurchased={() => {
              playSuccess();
              toast.success(t("premium.welcome"));
              goBack();
            }}
          />
        )}
        {screen === "album" && <AlbumScreen onBack={goBack} onPremium={() => openPaywall("album")} />}
        {screen === "achievements" && <AchievementsScreen onBack={goBack} />}

          </m.div>

      </Suspense>
      {/* Connection indicator */}
      {(screen === "connect" || screen === "waiting" || screen === "game") && (
        <div
          className={`fixed top-[calc(env(safe-area-inset-top)+12px)] right-3 z-50 size-2.5 rounded-full transition-all duration-300 ${
            transport === "online"
              ? "bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.8)]"
              : transport === "connecting"
                ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)] animate-pulse"
                : transport === "offline"
                  ? "bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.8)]"
                  : "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]"
          }`}
        />
      )}
    </div>
  );
}
