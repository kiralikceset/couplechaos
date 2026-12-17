/**
 * Couple Chaos realtime game server — protocol 2 (HTTP long-polling).
 *
 * This matches client/src/lib/socket.ts exactly:
 *   POST /api/session                 → { sessionId, token, protocol: 2 }
 *   GET  /api/events?after=<cursor>   → { events, cursor, serverTime, pollAfterMs }   (long-poll)
 *   POST /api/actions { actions, after } → { accepted, events, cursor, serverTime }
 *
 * HTTP polling (instead of WebSocket) survives mobile network switches, app
 * backgrounding and corporate proxies much better; a session only "drops" when
 * it stops polling for longer than the grace period.
 *
 * Timers are enforced by the server, so a round always finishes even if one
 * phone freezes or goes to the background.
 */
import express, { type NextFunction, type Request, type Response } from "express";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES, normalizeCategory, pickWord } from "../client/src/lib/wordPool";
import { CUSTOM_WORD_EMOJI, sanitizeCustomWords } from "../client/src/lib/customWords";
import { validBetId } from "../client/src/lib/bets";
import { foldText } from "../client/src/lib/hintFilter";
import { isAiJudgeEnabled, judgeDrawing, type Locale } from "./aiJudge";

import { AuthError, isProviderConfigured, verifyIdToken } from "./auth";
import { createEmailAuth } from "./emailAuth";
import { createWaitlist } from "./waitlist";

// ── Tunables (env-overridable, mostly for tests) ───────────────────────────
const num = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};
const DRAW_SECONDS = num("DRAW_SECONDS", 20);
const CO_DRAW_SECONDS = num("CO_DRAW_SECONDS", 15);
const CO_COUNTDOWN_SECONDS = num("CO_COUNTDOWN_SECONDS", 3);
const CO_STROKE_LATE_MS = 500; // strokes still in flight when the timer ends
const LONG_POLL_MS = num("LONG_POLL_MS", 8000);
const PLAY_GRACE_MS = num("PLAY_GRACE_MS", 25_000); // partner silent this long during a game → gone
const WAITING_GRACE_MS = num("WAITING_GRACE_MS", 10 * 60_000); // host may go to WhatsApp to share the code
const RESULT_GRACE_MS = num("RESULT_GRACE_MS", 5 * 60_000); // result screen: people leave the app to share the video
const SESSION_TTL_MS = num("SESSION_TTL_MS", 30 * 60_000);
const START_DELAY_MS = num("START_DELAY_MS", 650);
const PHASE_GRACE_MS = num("PHASE_GRACE_MS", 1500); // latency allowance after a client-side timer
const SUBMIT_GRACE_MS = num("SUBMIT_GRACE_MS", 6000); // wait for the drawing upload after time-up
const RESULT_MIN_MS = num("RESULT_MIN_MS", 700);
const MAX_SESSIONS = num("MAX_SESSIONS", 20_000);
const MAX_ROOMS = num("MAX_ROOMS", 10_000);
/** Random match with strangers: off until there are enough players (RANDOM_MATCH=1 turns it on). */
const RANDOM_MATCH = process.env.RANDOM_MATCH === "1";
/** PURCHASES=off: the app hides Premium and lifts the free daily limit. */
const PURCHASES = process.env.PURCHASES !== "off";
const MAX_EVENTS_PER_SESSION = 400;
const MAX_IMAGE_CHARS = 4_000_000;

type RoomState = "waiting" | "collecting" | "drawing" | "co_drawing" | "co_collecting" | "judging" | "result" | "closed";
type GameMode = "classic" | "co-draw";

interface ServerEvent {
  id: number;
  event: string;
  data?: Record<string, unknown>;
}

interface Waiter {
  resolve: () => void;
  timer: NodeJS.Timeout;
}

interface Session {
  id: string;
  token: Buffer;
  nextEventId: number;
  events: ServerEvent[];
  waiters: Set<Waiter>;
  lastSeen: number;
  createdAt: number;
  roomCode: string | null;
  username: string;
  avatar: string;
  /** App language of this player (AI comments come in this language). */
  locale: Locale;
  /** Set when the player uses random match. */
  gender?: Gender;
  /** Player says they have Premium (rooms with a Premium player don't count toward free limits). */
  premium?: boolean;
  seenActions: Set<string>;
  seenActionOrder: string[];
}

interface Room {
  code: string;
  mode: GameMode;
  coReady: Set<string>;
  category: string;
  /** Pre-game bet card id ("" = no bet). Both partners see it on the result. */
  bet: string;
  /** Bet score over two classic rounds: points per player (their drawing score, +20 when the partner guessed it) and rounds counted. */
  betTally: { points: Record<string, number>; rounds: number };
  /** "Our words" pack: the host's own words, used when category is "custom". */
  customWords: string[];
  locale: Locale;
  players: string[]; // session ids, [host, guest]
  state: RoomState;
  round: number;
  word: string;
  wordEmoji: string;
  guesserId: string;
  drawerId: string;
  phaseEndsAt: number;
  timers: NodeJS.Timeout[];
  guesses: number;
  guess: string;
  /** Strangers matched by "random match": stricter hint rules, report button. */
  random: boolean;
  /** This round's drawing as strokes, for the replay video. */
  strokes: ReplayStroke[];
  strokeAspect: number;
  createdAt: number;
}

type Gender = "f" | "m";

interface ReplayStroke {
  c: string;
  w: number;
  p: number[][];
}

interface MatchTicket {
  sessionId: string;
  gender: Gender;
  mode: GameMode;
  category: string;
  since: number;
}

const sessions = new Map<string, Session>();
const rooms = new Map<string, Room>();
/** Players waiting for a random partner (oldest first). */
const matchQueue: MatchTicket[] = [];
/** Session ids a player reported/blocked: they are never matched again. */
const blockedPairs = new Map<string, Set<string>>();
const BET_ROUNDS = 2;
const BET_GUESS_BONUS = 20;
const MATCH_WAIT_MS = num("MATCH_WAIT_MS", 120_000);
const VALID_LOCALES = new Set<Locale>(["tr", "en", "de", "es"]);
const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CO_REACTIONS = new Set(["😂", "🔥", "😱", "😍", "🤡", "👏"]);
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const MESSAGES: Record<string, Record<Locale, string>> = {
  contactBlocked: {
    tr: "Rastgele oyunlarda telefon, link veya sosyal medya paylaşılamaz.",
    en: "Phone numbers, links and social handles can't be shared with random players.",
    de: "Telefonnummern, Links und Social-Media-Namen sind bei Zufallsspielen nicht erlaubt.",
    es: "No se pueden compartir teléfonos, enlaces ni redes con jugadores aleatorios.",
  },
  botName: { tr: "Yapay Zekâ", en: "AI", de: "KI", es: "IA" },
  matchOff: {
    tr: "Rastgele eşleşme şu an kapalı.",
    en: "Random match is turned off for now.",
    de: "Zufallsspiele sind gerade aus.",
    es: "El emparejamiento aleatorio está desactivado por ahora.",
  },
  categoryHint: { tr: "Kategori", en: "Category", de: "Kategorie", es: "Categoría" },
  matchRules: {
    tr: "Rastgele eşleşme için cinsiyet seçimi ve 18 yaş onayı gerekli.",
    en: "Random match needs your gender and an 18+ confirmation.",
    de: "Für Zufallsspiele brauchst du Geschlecht und 18+-Bestätigung.",
    es: "El emparejamiento aleatorio requiere tu género y confirmar que tienes 18+.",
  },
  roomNotFound: {
    tr: "Oda bulunamadı veya süresi doldu.",
    en: "Room not found or it has expired.",
    de: "Raum nicht gefunden oder abgelaufen.",
    es: "Sala no encontrada o caducada.",
  },
  roomFull: {
    tr: "Bu oda dolu veya oyun başlamış.",
    en: "This room is full or the game has started.",
    de: "Dieser Raum ist voll oder das Spiel läuft schon.",
    es: "La sala está llena o la partida ya empezó.",
  },
  ownRoom: {
    tr: "Kendi odana katılamazsın. Kodu partnerine gönder.",
    en: "You can't join your own room. Send the code to your partner.",
    de: "Du kannst deinem eigenen Raum nicht beitreten. Schick den Code deinem Partner.",
    es: "No puedes unirte a tu propia sala. Envía el código a tu pareja.",
  },
  noRoom: {
    tr: "Aktif oda bulunamadı.",
    en: "No active room.",
    de: "Kein aktiver Raum.",
    es: "No hay sala activa.",
  },
  busy: {
    tr: "Sunucu şu an çok yoğun, birazdan tekrar dene.",
    en: "The server is very busy, please try again shortly.",
    de: "Der Server ist gerade ausgelastet, bitte gleich nochmal versuchen.",
    es: "El servidor está muy ocupado, inténtalo de nuevo en un momento.",
  },
  hintBlocked: {
    tr: "Bu ipucu gizli kelimeyi ele veriyor. Kelimeyi (ya da kökünü) yazamazsın!",
    en: "That hint gives the word away. You can't write the word (or its root)!",
    de: "Dieser Tipp verrät das Wort. Du darfst das Wort (oder seinen Stamm) nicht schreiben!",
    es: "Esa pista revela la palabra. ¡No puedes escribir la palabra (ni su raíz)!",
  },
  emptyDrawing: {
    tr: "Tuval bomboş kaldı... Bu çizim değil, meditasyon 🧘",
    en: "The canvas stayed empty... that's not a drawing, that's meditation 🧘",
    de: "Die Leinwand blieb leer... das ist keine Zeichnung, das ist Meditation 🧘",
    es: "El lienzo quedó vacío... eso no es un dibujo, es meditación 🧘",
  },
};

const msg = (key: string, locale: Locale) => MESSAGES[key]?.[locale] || MESSAGES[key]?.tr || key;

// ── Helpers ────────────────────────────────────────────────────────────────
function cleanText(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return cleaned.slice(0, maxLength) || fallback;
}

function cleanScore(value: unknown): number {
  const score = Math.round(Number(value));
  return Number.isFinite(score) ? Math.max(1, Math.min(100, score)) : 3;
}

function cleanImage(value: unknown): string {
  if (typeof value !== "string") return "";
  if (!value.startsWith("data:image/png;base64,") && !value.startsWith("data:image/jpeg;base64,") && !value.startsWith("data:image/webp;base64,")) return "";
  return value.length <= MAX_IMAGE_CHARS ? value : "";
}

function getLocale(value: unknown): Locale {
  return VALID_LOCALES.has(value as Locale) ? (value as Locale) : "tr";
}

function createRoomCode(): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const bytes = randomBytes(6);
    let code = "";
    for (let i = 0; i < 6; i += 1) code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
    if (!rooms.has(code)) return code;
  }
  throw new Error("ROOM_CODE_EXHAUSTED");
}

function chooseWord(room: Room): string {
  if (room.category === "custom" && room.customWords.length) {
    // Avoid the same word twice in a row when there is a choice.
    const pool = room.customWords.length > 1 ? room.customWords.filter((word) => word !== room.word) : room.customWords;
    room.wordEmoji = CUSTOM_WORD_EMOJI;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const picked = pickWord(normalizeCategory(room.category), room.locale);
  room.wordEmoji = picked.emoji;
  return picked.word;
}

// ── Event queue ────────────────────────────────────────────────────────────
function push(sessionId: string, event: string, data: Record<string, unknown> = {}): void {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.nextEventId += 1;
  session.events.push({ id: session.nextEventId, event, data });
  if (session.events.length > MAX_EVENTS_PER_SESSION) session.events.splice(0, session.events.length - MAX_EVENTS_PER_SESSION);
  session.waiters.forEach((waiter) => waiter.resolve());
}

function pushRoom(room: Room, event: string, data: Record<string, unknown> = {}, exceptId?: string): void {
  room.players.forEach((id) => {
    if (id !== exceptId) push(id, event, data);
  });
}

function acknowledge(session: Session, after: number): void {
  if (!Number.isFinite(after) || after <= 0) return;
  // Events at or below the client's cursor were delivered; drop them so the queue stays small.
  let index = 0;
  while (index < session.events.length && session.events[index].id <= after) index += 1;
  if (index) session.events.splice(0, index);
}

function pending(session: Session, after: number): ServerEvent[] {
  return session.events.filter((item) => item.id > after);
}

// ── Room lifecycle ─────────────────────────────────────────────────────────
function clearRoomTimers(room: Room): void {
  room.timers.forEach((timer) => clearTimeout(timer));
  room.timers = [];
}

function later(room: Room, delay: number, fn: () => void): void {
  const timer = setTimeout(() => {
    room.timers = room.timers.filter((item) => item !== timer);
    if (room.state !== "closed") fn();
  }, Math.max(0, delay));
  room.timers.push(timer);
}

function closeRoom(room: Room, leavingId: string | null): void {
  if (room.state === "closed") return;
  room.state = "closed";
  clearRoomTimers(room);
  const leaver = leavingId ? sessions.get(leavingId) : undefined;
  room.players.forEach((id) => {
    const session = sessions.get(id);
    if (session && session.roomCode === room.code) session.roomCode = null;
    if (id !== leavingId) push(id, "partner_disconnected", { partnerName: leaver?.username || "Partner" });
  });
  rooms.delete(room.code);
}

function leaveCurrentRoom(session: Session): void {
  if (!session.roomCode) return;
  const room = rooms.get(session.roomCode);
  session.roomCode = null;
  if (room) closeRoom(room, session.id);
}

// One private word, one live canvas. The guessing phone gets no word, emoji or options.
function matchesWord(answer: string, word: string): boolean {
  const key = foldText(word);
  return key ? foldText(answer) === key : answer.normalize("NFC") === word.normalize("NFC");
}

function startRound(room: Room): void {
  if (room.players.length !== 2 || room.state !== "result") return;
  if (room.mode === "co-draw") return startCoDraw(room);
  clearRoomTimers(room);
  const round = ++room.round;
  room.state = "drawing";
  room.guesserId = room.players[(round - 1) % BET_ROUNDS];
  room.drawerId = room.players[round % BET_ROUNDS];
  room.word = chooseWord(room);
  room.guess = "";
  room.guesses = 0;
  room.strokes = [];
  room.phaseEndsAt = Date.now() + DRAW_SECONDS * 1000;
  const clock = { mode: "classic", round, timeLimit: DRAW_SECONDS, endsAt: room.phaseEndsAt };
  pushRoom(room, "game_started", { mode: "classic", round });
  push(room.drawerId, "your_role", { ...clock, role: "drawer", word: room.word, wordEmoji: room.wordEmoji });
  push(room.guesserId, "your_role", { ...clock, role: "guesser", word: null });
  push(room.drawerId, "start_drawing", clock);
  push(room.guesserId, "watch_drawing", clock);
  later(room, DRAW_SECONDS * 1000, () => {
    if (room.round === round) collectDrawing(room);
  });
}

// Lock inputs first. A second answer or late stroke cannot change a settled round.
function collectDrawing(room: Room): void {
  if (room.state !== "drawing") return;
  clearRoomTimers(room);
  room.state = "collecting";
  const round = room.round;
  push(room.drawerId, "drawing_time_up", { round });
  push(room.guesserId, "guess_closed", { round });
  later(room, PHASE_GRACE_MS + SUBMIT_GRACE_MS, () => {
    if (room.round === round && room.state === "collecting") {
      void finishRound(room, { imageData: "", score: 1, comment: msg("emptyDrawing", room.locale) });
    }
  });
}

function startCoDraw(room: Room): void {
  clearRoomTimers(room);
  room.round += 1;
  room.word = chooseWord(room);
  room.state = "co_drawing";
  room.coReady = new Set();
  const startsAt = Date.now() + CO_COUNTDOWN_SECONDS * 1000;
  room.phaseEndsAt = startsAt + CO_DRAW_SECONDS * 1000;
  pushRoom(room, "game_started", { mode: "co-draw", round: room.round });
  room.players.forEach((id, index) => {
    const partner = sessions.get(room.players[1 - index] || "");
    push(id, "your_role", {
      mode: "co-draw",
      role: "artist",
      word: room.word,
      wordEmoji: room.wordEmoji,
      timeLimit: CO_DRAW_SECONDS,
      countdown: CO_COUNTDOWN_SECONDS,
      endsAt: room.phaseEndsAt,
      round: room.round,
      seat: index,
      partnerName: partner?.username || "Partner",
      partnerAvatar: partner?.avatar || "😎",
    });
  });
  const round = room.round;
  later(room, room.phaseEndsAt - Date.now() + 150, () => {
    if (room.round === round) coTimeUp(room);
  });
}

function coTimeUp(room: Room): void {
  if (room.state !== "co_drawing") return;
  clearRoomTimers(room);
  room.state = "co_collecting";
  room.phaseEndsAt = Math.min(room.phaseEndsAt, Date.now());
  pushRoom(room, "co_draw_time_up", {});
  const round = room.round;
  // Neither phone uploaded the canvas (both went offline): still show a result.
  later(room, PHASE_GRACE_MS + SUBMIT_GRACE_MS, () => {
    if (room.round === round && room.state === "co_collecting") {
      void finishRound(room, { imageData: "", score: 1, comment: msg("emptyDrawing", room.locale) });
    }
  });
}

function num01(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(1, n)) * 10000) / 10000 : null;
}

/** Strokes for the replay video: capped so a submission stays small. */
function cleanReplay(value: unknown): ReplayStroke[] {
  if (!Array.isArray(value)) return [];
  const out: ReplayStroke[] = [];
  let budget = 4000;
  for (const raw of value.slice(0, 300)) {
    if (!raw || typeof raw !== "object" || budget <= 0) break;
    const item = raw as Record<string, unknown>;
    const color = typeof item.c === "string" && /^#[0-9a-f]{6}$/i.test(item.c) ? item.c : "#FFFFFF";
    const width = Math.max(0.002, Math.min(0.1, Number(item.w) || 0.012));
    const points = (Array.isArray(item.p) ? item.p : [])
      .slice(0, budget)
      .filter((point): point is number[] => Array.isArray(point) && Number.isFinite(Number(point[0])) && Number.isFinite(Number(point[1])))
      .map((point) => [Math.max(0, Math.min(1, Math.round(Number(point[0]) * 1000) / 1000)), Math.max(0, Math.min(1, Math.round(Number(point[1]) * 1000) / 1000))]);
    if (!points.length) continue;
    budget -= points.length;
    out.push({ c: color, w: width, p: points });
  }
  return out;
}

function cleanLiveOp(data: Record<string, unknown>): Record<string, unknown> | null {
  if (data.t === "u" || data.t === "x") return { t: data.t };
  if (data.t !== "s") return null;
  const stroke = cleanStroke(data);
  if (!stroke) return null;
  const aspect = Number(data.a);
  return { t: "s", ...stroke, a: Number.isFinite(aspect) ? Math.max(0.3, Math.min(3, aspect)) : 0.75 };
}

function cleanStroke(data: Record<string, unknown>): Record<string, unknown> | null {
  const points = Array.isArray(data.p) ? data.p.slice(0, 240) : [];
  const clean: number[][] = [];
  for (const point of points) {
    if (!Array.isArray(point)) continue;
    const x = num01(point[0]);
    const y = num01(point[1]);
    if (x !== null && y !== null) clean.push([x, y]);
  }
  if (!clean.length) return null;
  const width = Number(data.w);
  return {
    s: cleanText(data.s, "s", 40),
    c: typeof data.c === "string" && HEX_COLOR.test(data.c) ? data.c : "#FFFFFF",
    w: Number.isFinite(width) ? Math.max(0.002, Math.min(0.08, width)) : 0.01,
    p: clean,
  };
}

async function finishRound(room: Room, submission: { imageData: string; score: number; comment: string }): Promise<void> {
  if (room.state !== "collecting" && room.state !== "co_collecting") return;
  clearRoomTimers(room);
  room.state = "judging";
  const round = room.round;
  const startedAt = Date.now();
  pushRoom(room, "generating_result");

  let score = submission.score;
  let comment = submission.comment;
  let guess: string | undefined;
  let comments: Partial<Record<Locale, string>> = {};
  let guesses: Partial<Record<Locale, string>> = {};
  let judgedBy: "ai" | "offline" = "offline";
  if (submission.imageData) {
    const locales = room.players.map((id) => sessions.get(id)?.locale).filter((value): value is Locale => Boolean(value));
    const verdict = await judgeDrawing({ imageData: submission.imageData, word: room.word, locale: room.locale, locales, mode: room.mode });
    if (verdict) {
      score = verdict.score;
      comment = verdict.comment;
      guess = verdict.guess;
      comments = verdict.comments;
      guesses = verdict.guesses;
      judgedBy = "ai";
    }
  }
  if (room.state !== "judging" || room.round !== round) return; // someone left meanwhile

  const wait = Math.max(0, RESULT_MIN_MS - (Date.now() - startedAt));
  later(room, wait, () => {
    if (room.state !== "judging" || room.round !== round) return;
    room.state = "result";
    const correct = room.mode === "classic" && Boolean(room.guess) && matchesWord(room.guess, room.word);
    const betActive = room.mode === "classic" && room.players.length === 2;
    let betTotals: Record<string, number> = {};
    let betRounds = 0;
    if (betActive) {
      const tally = room.betTally;
      tally.points[room.drawerId] = (tally.points[room.drawerId] || 0) + score + (correct ? BET_GUESS_BONUS : 0);
      tally.rounds += 1;
      betRounds = tally.rounds;
      betTotals = { ...tally.points };
      if (tally.rounds >= BET_ROUNDS) room.betTally = { points: {}, rounds: 0 }; // resolved: the next bet round starts fresh
    }
    room.players.forEach((id) => {
      // Each player reads the comment in their own app language. If there is none in
      // that language, the phone writes its own (offline) comment in that language.
      const playerLocale = sessions.get(id)?.locale || room.locale;
      const sameLanguage = playerLocale === room.locale;
      push(id, "show_result", {
      premiumRoom: room.players.some((playerId) => sessions.get(playerId)?.premium === true),
      bet: room.bet,
      betMine: betActive ? betTotals[id] || 0 : undefined,
      betPartner: betActive ? betTotals[room.players.find((other) => other !== id) || ""] || 0 : undefined,
      betRounds: betActive ? betRounds : undefined,
      word: room.word,
      wordEmoji: room.wordEmoji,
      imageData: submission.imageData,
      aiScore: score,
      aiComment: judgedBy === "ai" ? comments[playerLocale] || (sameLanguage ? comment : undefined) : undefined,
      aiGuess: guesses[playerLocale] || (sameLanguage ? guess : undefined),
      judgedBy,
      round,
      mode: room.mode,
      playerGuess: room.mode === "classic" ? room.guess || null : undefined,
      guessCorrect: room.mode === "classic" ? correct : undefined,
      drew: room.mode === "classic" ? room.drawerId === id : undefined,
      strokes: room.mode === "classic" ? room.strokes : undefined,
      strokeAspect: room.strokeAspect,
      });
    });
  });
}

// ── Rooms, random match, blocking ─────────────────────────────────────────
function rememberPlayer(session: Session, data: Record<string, unknown>): void {
  session.username = cleanText(data.username, "Player", 24);
  session.avatar = cleanText(data.avatar, "😎", 8);
  session.locale = getLocale(data.locale);
  session.premium = data.premium === true;
}

function openRoom(host: Session, mode: GameMode, category: unknown, random: boolean, extras: Record<string, unknown> = {}): Room {
  let chosen = normalizeCategory(category);
  // Premium packs and "Our words" need a Premium host; bets only in private rooms with a partner.
  if (CATEGORIES.some((item) => item.id === chosen && item.premium) && host.premium !== true) chosen = "mixed";
  const customWords = chosen === "custom" && !random ? sanitizeCustomWords(extras.customWords) : [];
  if (chosen === "custom" && customWords.length === 0) chosen = "mixed";
  const room: Room = {
    code: createRoomCode(),
    mode,
    coReady: new Set(),
    category: chosen,
    bet: mode === "classic" && !random ? (validBetId(extras.bet, host.premium === true) || "coffee") : "",
    betTally: { points: {}, rounds: 0 },
    customWords,
    locale: host.locale,
    players: [host.id],
    state: "waiting",
    round: 0,
    word: "",
    wordEmoji: "",
    guesserId: "",
    drawerId: "",
    phaseEndsAt: 0,
    timers: [],
    guesses: 0,
    guess: "",
    random,
    strokes: [],
    strokeAspect: 0.75,
    createdAt: Date.now(),
  };
  rooms.set(room.code, room);
  host.roomCode = room.code;
  return room;
}

function seatGuest(room: Room, session: Session): void {
  room.players.push(session.id);
  session.roomCode = room.code;
  push(session.id, "room_joined", { code: room.code, role: "guest", mode: room.mode, random: room.random });
  room.players.forEach((id) => {
    const partner = sessions.get(room.players.find((other) => other !== id) || "");
    push(id, "player_joined", {
      partnerName: partner?.username || "Partner",
      partnerAvatar: partner?.avatar || "😎",
      playerCount: room.players.length,
      requiredPlayers: 2,
      random: room.random,
      bet: room.bet,
    });
  });
  room.state = "result"; // "between rounds" until the first round starts
  later(room, START_DELAY_MS, () => {
    if (room.round === 0) startRound(room);
  });
}

// Tell waiting players when nobody turned up, even if no one else is searching.
setInterval(pruneQueue, 10_000).unref();

function removeFromQueue(sessionId: string): void {
  const index = matchQueue.findIndex((ticket) => ticket.sessionId === sessionId);
  if (index >= 0) matchQueue.splice(index, 1);
}

/** Drops tickets of players who left, closed the app or waited too long. */
function pruneQueue(): void {
  const now = Date.now();
  for (let i = matchQueue.length - 1; i >= 0; i -= 1) {
    const ticket = matchQueue[i];
    const session = sessions.get(ticket.sessionId);
    if (!session || now - ticket.since > MATCH_WAIT_MS || now - session.lastSeen > 30_000) {
      matchQueue.splice(i, 1);
      if (session) push(session.id, "match_timeout");
    }
  }
}

function isBlocked(a: string, b: string): boolean {
  return Boolean(blockedPairs.get(a)?.has(b) || blockedPairs.get(b)?.has(a));
}

function block(a: string, b: string): void {
  if (!blockedPairs.has(a)) blockedPairs.set(a, new Set());
  blockedPairs.get(a)!.add(b);
}

/** Phone numbers, links, @handles and app names: kept out of chats between strangers. */
const CONTACT_WORDS = /(instagram|insta|snapchat|snap|whatsapp|watsap|telegram|tiktok|discord|facebook|twitter|numara|numaram|number|telefon|phone|gmail|hotmail|outlook|mail)/;
export function sharesContact(text: string): boolean {
  const lowered = text.toLocaleLowerCase("tr");
  if (/https?:|www\.|\.(com|net|org|tr|io|me|ly)\b|@\w{2,}/.test(lowered)) return true;
  if ((lowered.match(/\d/g) || []).length >= 6) return true;
  const squashed = foldText(text);
  return CONTACT_WORDS.test(squashed) || /\big\b|\bwp\b|\bdm\b/.test(lowered);
}

// ── Action handling ────────────────────────────────────────────────────────
function handleAction(session: Session, event: string, data: Record<string, unknown>): void {
  if (event === "create_room") {
    leaveCurrentRoom(session);
    removeFromQueue(session.id);
    const locale = getLocale(data.locale);
    if (rooms.size >= MAX_ROOMS) {
      push(session.id, "join_error", { message: msg("busy", locale) });
      return;
    }
    rememberPlayer(session, data);
    const room = openRoom(session, data.mode === "co-draw" ? "co-draw" : "classic", data.category, false, data);
    push(session.id, "room_created", { code: room.code, role: "host", mode: room.mode, requiredPlayers: 2, category: room.category, bet: room.bet });
    return;
  }

  if (event === "join_room") {
    const locale = getLocale(data.locale);
    const code = cleanText(data.code, "", 6).toUpperCase();
    const room = rooms.get(code);
    if (!room || room.random) {
      push(session.id, "join_error", { message: msg("roomNotFound", locale) });
      return;
    }
    if (room.players.includes(session.id)) {
      push(session.id, "join_error", { message: msg("ownRoom", locale) });
      return;
    }
    if (room.players.length >= 2 || room.state !== "waiting") {
      push(session.id, "join_error", { message: msg("roomFull", locale) });
      return;
    }
    leaveCurrentRoom(session);
    removeFromQueue(session.id);
    rememberPlayer(session, data);
    seatGuest(room, session);
    return;
  }

  // Random match: pairs a woman with a man (as the players chose), same game mode.
  if (event === "find_match") {
    const locale = getLocale(data.locale);
    if (!RANDOM_MATCH) {
      push(session.id, "join_error", { message: msg("matchOff", locale) });
      return;
    }
    const gender = data.gender === "f" || data.gender === "m" ? data.gender : null;
    if (!gender || data.adult !== true) {
      push(session.id, "join_error", { message: msg("matchRules", locale) });
      return;
    }
    if (rooms.size >= MAX_ROOMS) {
      push(session.id, "join_error", { message: msg("busy", locale) });
      return;
    }
    leaveCurrentRoom(session);
    removeFromQueue(session.id);
    rememberPlayer(session, data);
    session.gender = gender;
    const mode: GameMode = data.mode === "co-draw" ? "co-draw" : "classic";
    pruneQueue();
    const index = matchQueue.findIndex((ticket) =>
      ticket.mode === mode
      && ticket.gender !== gender
      && ticket.sessionId !== session.id
      && !isBlocked(ticket.sessionId, session.id)
      && !sessions.get(ticket.sessionId)?.roomCode);
    if (index < 0) {
      matchQueue.push({ sessionId: session.id, gender, mode, category: String(data.category || "mixed"), since: Date.now() });
      push(session.id, "match_waiting", { mode });
      return;
    }
    const [ticket] = matchQueue.splice(index, 1);
    const host = sessions.get(ticket.sessionId)!;
    // The one who waited longer hosts; their category is used.
    const room = openRoom(host, ticket.mode, ticket.category, true);
    push(host.id, "room_created", { code: room.code, role: "host", mode: room.mode, requiredPlayers: 2, random: true });
    seatGuest(room, session);
    return;
  }

  if (event === "start_solo") return;

  if (event === "cancel_match") {
    removeFromQueue(session.id);
    push(session.id, "match_cancelled");
    return;
  }

  // Legacy event from older servers that let the phone pick the word. Words are chosen here now.
  if (event === "round_word") return;

  const room = session.roomCode ? rooms.get(session.roomCode) : undefined;
  if (!room) {
    if (event !== "cancel_room") push(session.id, "join_error", { message: msg("noRoom", getLocale(data.locale)) });
    return;
  }

  if (event === "cancel_room") {
    leaveCurrentRoom(session);
    return;
  }

  // Report + block in a random match: ends the game and they never meet again.
  if (event === "report_partner") {
    const partnerId = room.players.find((id) => id !== session.id);
    if (partnerId) {
      block(session.id, partnerId);
      const reason = cleanText(data.reason, "other", 40);
      console.warn(`[report] room=${room.code} random=${room.random} reason=${reason} reporter=${session.id.slice(0, 8)} reported=${partnerId.slice(0, 8)}`);
    }
    push(session.id, "report_received");
    leaveCurrentRoom(session);
    return;
  }

  if (event === "submit_guess") {
    if (room.state !== "drawing" || session.id !== room.guesserId ||
        (data.round !== undefined && data.round !== room.round) || Date.now() >= room.phaseEndsAt) return;
    const guess = cleanText(data.guess, "", 80);
    if (!guess || room.guesses >= 80) return;
    if (room.random && sharesContact(guess)) {
      push(session.id, "guess_rejected", { message: msg("contactBlocked", session.locale) });
      return;
    }
    room.guess = guess;
    const correct = matchesWord(guess, room.word);
    pushRoom(room, "partner_guess", { guess, correct, round: room.round, index: ++room.guesses });
    if (correct) collectDrawing(room);
    return;
  }

  if (event === "submit_drawing") {
    if (session.id !== room.drawerId || room.mode !== "classic" ||
        (data.round !== undefined && data.round !== room.round)) return;
    if (room.state === "drawing" && Date.now() >= room.phaseEndsAt) collectDrawing(room);
    if (room.state !== "collecting") return;
    room.strokes = cleanReplay(data.strokes);
    const aspect = Number(data.aspect);
    room.strokeAspect = Number.isFinite(aspect) ? Math.max(0.3, Math.min(3, aspect)) : 0.75;
    void finishRound(room, {
      imageData: cleanImage(data.imageData),
      score: cleanScore(data.score),
      comment: cleanText(data.comment, "Çizim tamamlandı.", 300),
    });
    return;
  }

  if (event === "live_stroke") {
    // Classic mode: the drawer's strokes are relayed to the guessing phone as they happen.
    if (room.mode !== "classic" || room.state !== "drawing" || session.id !== room.drawerId) return;
    const op = cleanLiveOp(data);
    if (op && (data.round === undefined || data.round === room.round)) push(room.guesserId, "live_stroke", op);
    return;
  }

  if (event === "co_draw_stroke") {
    const lateOk = room.state === "co_collecting" && Date.now() - room.phaseEndsAt < CO_STROKE_LATE_MS;
    if (room.mode !== "co-draw" || (room.state !== "co_drawing" && !lateOk)) return;
    const stroke = cleanStroke(data);
    if (stroke) pushRoom(room, "co_draw_stroke", stroke, session.id);
    return;
  }

  if (event === "co_draw_react") {
    if (room.mode !== "co-draw" || room.state !== "co_drawing") return;
    const emoji = String(data.emoji || "");
    if (CO_REACTIONS.has(emoji)) pushRoom(room, "co_draw_react", { emoji, id: cleanText(data.id, randomUUID(), 64) }, session.id);
    return;
  }

  if (event === "co_draw_ready") {
    if (room.mode !== "co-draw" || room.state !== "co_drawing") return;
    room.coReady.add(session.id);
    pushRoom(room, "co_draw_partner_ready", { ready: true }, session.id);
    if (room.players.every((id) => room.coReady.has(id))) coTimeUp(room);
    return;
  }

  if (event === "co_draw_submit") {
    if (room.mode !== "co-draw" || room.state !== "co_collecting") return;
    void finishRound(room, {
      imageData: cleanImage(data.imageData),
      score: cleanScore(data.score),
      comment: cleanText(data.comment, "Ortak eser tamamlandı.", 300),
    });
    return;
  }

  if (event === "play_again") {
    if (typeof data.premium === "boolean") session.premium = data.premium;
    if (room.players.length === 2 && room.state === "result" && room.round > 0 &&
        (data.round === undefined || data.round === room.round)) startRound(room);
  }
}

// ── HTTP layer ─────────────────────────────────────────────────────────────
function authenticate(request: Request): Session | null {
  const sessionId = String(request.header("x-session-id") || "");
  const auth = String(request.header("authorization") || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const session = sessions.get(sessionId);
  if (!session || !token) return null;
  const given = Buffer.from(token);
  if (given.length !== session.token.length || !timingSafeEqual(given, session.token)) return null;
  session.lastSeen = Date.now();
  return session;
}

const sessionRate = new Map<string, { windowStart: number; count: number }>();
function allowSessionCreate(ip: string): boolean {
  const now = Date.now();
  const entry = sessionRate.get(ip);
  if (!entry || now - entry.windowStart > 60_000) {
    sessionRate.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 40;
}

function sweep(): void {
  const now = Date.now();
  rooms.forEach((room) => {
    const grace = room.state === "waiting" ? WAITING_GRACE_MS
      : room.state === "result" ? RESULT_GRACE_MS
      : PLAY_GRACE_MS;
    for (const id of room.players) {
      const session = sessions.get(id);
      const silent = !session || (session.waiters.size === 0 && now - session.lastSeen > grace);
      if (silent) {
        if (session) session.roomCode = null;
        closeRoom(room, id);
        break;
      }
    }
  });
  sessions.forEach((session, id) => {
    if (!session.roomCode && session.waiters.size === 0 && now - session.lastSeen > SESSION_TTL_MS) sessions.delete(id);
  });
  sessionRate.forEach((entry, ip) => {
    if (now - entry.windowStart > 120_000) sessionRate.delete(ip);
  });
}

function createGameServer() {
  const app = express();
  const server = createServer(app);
  server.keepAliveTimeout = LONG_POLL_MS + 5000;
  server.headersTimeout = LONG_POLL_MS + 6000;
  app.disable("x-powered-by");
  // Client IPs (rate limits) come from X-Forwarded-For. Render appends to that header instead of replacing it,
  // so set TRUST_PROXY to the hop count (e.g. 3) once confirmed; "true" keeps the old behaviour.
  const trustProxy = (process.env.TRUST_PROXY || "true").trim();
  app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === "true");
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  // The app runs from https://localhost (Android) and capacitor://localhost (iOS),
  // so every API call is cross-origin. Auth is a bearer token, not a cookie, so "*" is safe.
  app.use("/api", (request: Request, response: Response, next: NextFunction) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "authorization, content-type, x-session-id");
    response.setHeader("Access-Control-Max-Age", "86400");
    response.setHeader("Cache-Control", "no-store");
    if (request.method === "OPTIONS") {
      response.status(204).end();
      return;
    }
    next();
  });
  app.use(createWaitlist()); // own small body limit, so it must come before the 6mb parser
  app.use("/api", express.json({ limit: "6mb" }));

  app.get("/api/health", (_request, response) => {
    response.json({
      status: "ok",
      protocol: 2,
      release: "v13",
      rooms: rooms.size,
      sessions: sessions.size,
      ai: isAiJudgeEnabled(),
      features: { randomMatch: RANDOM_MATCH, solo: false, leaderboard: false, purchases: PURCHASES },
      auth: { apple: isProviderConfigured("apple"), google: isProviderConfigured("google") },
    });
  });

  // Who is inviting? Lets an invite link show "Yusuf invites you" before joining.
  app.get("/api/room/:code", (request, response) => {
    const room = rooms.get(String(request.params.code || "").toUpperCase().slice(0, 6));
    const host = room ? sessions.get(room.players[0]) : undefined;
    const open = Boolean(room && !room.random && room.state === "waiting" && room.players.length < 2);
    response.setHeader("Cache-Control", "no-store");
    response.json(open && room ? { open, mode: room.mode, hostName: host?.username || "", hostAvatar: host?.avatar || "😎" } : { open: false });
  });

  // Android App Links: lets /join/... links open the installed app directly.
  app.get("/.well-known/assetlinks.json", (_request, response) => {
    const fingerprints = (process.env.ANDROID_CERT_SHA256 || "4E:80:1E:01:C5:BA:E9:8A:BC:BC:2C:7B:CF:9C:63:2A:D0:84:46:1D:D0:8B:AD:A1:D3:BC:53:32:29:B4:FD:9E")
      .split(",").map((value) => value.trim()).filter(Boolean);
    response.json([{
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: "com.couplechaos.app", sha256_cert_fingerprints: fingerprints },
    }]);
  });

  // iOS Universal Links: invite links open the installed iPhone app.
  // Needs APPLE_TEAM_ID (10 characters, developer.apple.com → Membership).
  app.get(["/.well-known/apple-app-site-association", "/apple-app-site-association"], (_request, response) => {
    const team = (process.env.APPLE_TEAM_ID || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(team)) {
      response.status(404).end();
      return;
    }
    response.setHeader("Content-Type", "application/json");
    response.json({
      applinks: {
        details: [{ appIDs: [`${team}.com.couplechaos.app`], components: [{ "/": "/join/*" }] }],
      },
    });
  });

  app.post("/api/auth/verify", async (request, response) => {
    if (!allowSessionCreate(`auth:${request.ip || "unknown"}`)) {
      response.status(429).json({ error: "RATE_LIMITED" });
      return;
    }
    const body = (request.body || {}) as { provider?: unknown; idToken?: unknown; name?: unknown };
    const provider = body.provider === "apple" || body.provider === "google" ? body.provider : null;
    if (!provider) {
      response.status(400).json({ error: "BAD_PROVIDER" });
      return;
    }
    try {
      const user = await verifyIdToken(provider, String(body.idToken || ""), typeof body.name === "string" ? body.name : "");
      response.json({ user });
    } catch (error) {
      const status = error instanceof AuthError ? error.status : 500;
      response.status(status).json({ error: error instanceof Error ? error.message : "AUTH_FAILED" });
    }
  });

  const emailAuth = createEmailAuth();
  const emailError = (response: Response, error: unknown) => {
    const status = error instanceof AuthError ? error.status : 500;
    response.status(status).json({ error: error instanceof AuthError ? error.message : "AUTH_FAILED" });
  };
  app.post("/api/auth/email/start", async (request, response) => {
    if (!allowSessionCreate(`email:${request.ip || "unknown"}`) || !allowSessionCreate(`auth:${request.ip || "unknown"}`)) {
      response.status(429).json({ error: "RATE_LIMITED" });
      return;
    }
    const body = (request.body || {}) as { email?: unknown; locale?: unknown };
    try {
      await emailAuth.start(body.email, body.locale);
      response.json({ ok: true });
    } catch (error) {
      emailError(response, error);
    }
  });
  app.post("/api/auth/email/verify", (request, response) => {
    if (!allowSessionCreate(`auth:${request.ip || "unknown"}`)) {
      response.status(429).json({ error: "RATE_LIMITED" });
      return;
    }
    const body = (request.body || {}) as { email?: unknown; code?: unknown };
    try {
      response.json({ user: emailAuth.verify(body.email, body.code) });
    } catch (error) {
      emailError(response, error);
    }
  });

  app.post("/api/session", (request, response) => {
    if (!allowSessionCreate(request.ip || "unknown")) {
      response.status(429).json({ error: msg("busy", "tr") });
      return;
    }
    if (sessions.size >= MAX_SESSIONS) sweep();
    if (sessions.size >= MAX_SESSIONS) {
      response.status(503).json({ error: msg("busy", "tr") });
      return;
    }
    const id = randomUUID();
    const token = randomBytes(24).toString("base64url");
    const now = Date.now();
    sessions.set(id, {
      id,
      token: Buffer.from(token),
      nextEventId: 0,
      events: [],
      waiters: new Set(),
      lastSeen: now,
      createdAt: now,
      roomCode: null,
      username: "Player",
      avatar: "😎",
      seenActions: new Set(),
      seenActionOrder: [],
      locale: "tr",
    });
    response.status(201).json({ sessionId: id, token, protocol: 2 });
  });

  app.get("/api/events", (request, response) => {
    const session = authenticate(request);
    if (!session) {
      response.status(401).json({ error: "SESSION_EXPIRED" });
      return;
    }
    const after = Number(request.query.after) || 0;
    acknowledge(session, after);
    const reply = () => {
      if (response.writableEnded) return;
      session.lastSeen = Date.now();
      response.json({ events: pending(session, after), cursor: session.nextEventId, serverTime: Date.now(), pollAfterMs: 0 });
    };
    if (pending(session, after).length || LONG_POLL_MS === 0) {
      reply();
      return;
    }
    // Long-poll: answer as soon as something happens, or after LONG_POLL_MS with an empty list.
    const waiter: Waiter = {
      resolve: () => {
        clearTimeout(waiter.timer);
        session.waiters.delete(waiter);
        // Let a burst of events (e.g. game_started + your_role) land in one reply.
        setTimeout(reply, 15);
      },
      timer: setTimeout(() => {
        session.waiters.delete(waiter);
        reply();
      }, LONG_POLL_MS),
    };
    session.waiters.add(waiter);
    request.on("close", () => {
      if (session.waiters.delete(waiter)) clearTimeout(waiter.timer);
      session.lastSeen = Date.now();
    });
  });

  app.post("/api/actions", (request, response) => {
    const session = authenticate(request);
    if (!session) {
      response.status(401).json({ error: "SESSION_EXPIRED" });
      return;
    }
    const body = (request.body || {}) as { actions?: unknown; after?: unknown };
    const actions = Array.isArray(body.actions) ? body.actions.slice(0, 50) : [];
    for (const raw of actions) {
      if (!raw || typeof raw !== "object") continue;
      const action = raw as { id?: unknown; event?: unknown; data?: unknown };
      if (typeof action.event !== "string") continue;
      const actionId = typeof action.id === "string" ? action.id.slice(0, 80) : "";
      // The phone retries a batch after a network error; never apply the same action twice.
      if (actionId) {
        if (session.seenActions.has(actionId)) continue;
        session.seenActions.add(actionId);
        session.seenActionOrder.push(actionId);
        if (session.seenActionOrder.length > 600) session.seenActions.delete(session.seenActionOrder.shift()!);
      }
      const data = action.data && typeof action.data === "object" ? (action.data as Record<string, unknown>) : {};
      try {
        handleAction(session, action.event, data);
      } catch (error) {
        console.error("[action]", action.event, error);
        push(session.id, "protocol_error", { message: msg("busy", getLocale(data.locale)) });
      }
    }
    const after = Number(body.after) || 0;
    acknowledge(session, after);
    response.json({ accepted: true, events: pending(session, after), cursor: session.nextEventId, serverTime: Date.now() });
  });

  app.use("/api", (_request, response) => {
    response.status(404).json({ error: "NOT_FOUND" });
  });

  // JSON errors (e.g. body too large) instead of HTML pages.
  app.use((error: Error & { status?: number; type?: string }, _request: Request, response: Response, next: NextFunction) => {
    if (response.headersSent) return next(error);
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
    response.status(status).json({ error: status === 413 ? "PAYLOAD_TOO_LARGE" : "SERVER_ERROR" });
  });

  // Optional: serve the web build too (handy for testing in a browser).
  const staticPath = process.env.NODE_ENV === "production"
    ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "public")
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "public");
  // Website, privacy policy, terms, account deletion and support pages (store links). CONTACT_EMAIL is set on the server,
  // so the address can change without a new app release.
  const legalPages: Record<string, string> = {
    "/privacy": "privacy.html", "/privacy.html": "privacy.html",
    "/support": "support.html", "/support.html": "support.html",
    "/terms": "terms.html", "/terms.html": "terms.html",
    "/delete-account": "delete-account.html", "/delete-account.html": "delete-account.html",
    "/site": "site/index.html", "/site/": "site/index.html", "/site/index.html": "site/index.html",
  };
  // Absolute links (canonical, Open Graph, sitemap). PUBLIC_URL wins once a domain is set, e.g. https://couplechaos.app
  const siteUrl = (request: Request) =>
    (process.env.PUBLIC_URL || `${request.protocol}://${request.get("host") || "couple-chaos-server.onrender.com"}`).replace(/\/+$/, "");
  const sitePaths = ["/site", "/privacy", "/terms", "/support", "/delete-account"];
  app.get("/robots.txt", (request, response) => {
    response.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /join/\n\nSitemap: ${siteUrl(request)}/sitemap.xml\n`);
  });
  app.get("/sitemap.xml", (request, response) => {
    const base = siteUrl(request);
    response.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitePaths.map((p) => `  <url><loc>${base}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
  });
  // For AI assistants and answer engines: a short, factual summary with links.
  app.get("/llms.txt", (request, response) => {
    const base = siteUrl(request);
    response.type("text/plain").send(`# Couple Chaos

> A two-player drawing and guessing game for couples. One partner draws the secret word while the other watches live and types guesses. A correct guess ends the round and earns the artist 20 points on top of the AI score. Players swap roles and settle their wager after two rounds.

- Modes: Classic (two rounds, switching roles) and Shared Canvas.
- Rounds take about two minutes. Partners join with one invite link; the second player can play in a browser.
- Languages: English, Turkish, German, Spanish
- Price: free with 5 games a day, no ads; Premium subscription unlocks unlimited games and all themes
- Platforms: Android, iOS, web

## Links
- [Website](${base}/site)
- [Privacy policy](${base}/privacy)
- [Terms of use](${base}/terms)
- [Support](${base}/support)
- [Delete account](${base}/delete-account)
`);
  });
  app.get(Object.keys(legalPages), (request, response) => {
    let page: string;
    try {
      page = readFileSync(path.join(staticPath, legalPages[request.path]), "utf8");
    } catch {
      response.status(404).end();
      return;
    }
    const email = (process.env.CONTACT_EMAIL || "").trim();
    const contact = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)
      ? `<a href="mailto:${email}" style="color:#FF1A6C">${email}</a>`
      : "—";
    response.setHeader("Cache-Control", "public, max-age=300");
    response.type("html").send(page.replaceAll("{{CONTACT_EMAIL}}", contact).replaceAll("{{SITE_URL}}", siteUrl(request)));
  });
  // Invite links: the chat preview says who is inviting ("Yusuf invited you to a drawing duel").
  let indexHtml: string | null = null;
  const INVITE_PREVIEW: Record<string, { title: string; description: string }> = {
    en: { title: "{name} invited you to a drawing duel 💞", description: "Tap to join. No app needed: it opens in your browser." },
    tr: { title: "{name} seni çizim düellosuna çağırıyor 💞", description: "Katılmak için dokun. Uygulama gerekmez, tarayıcıda açılır." },
    de: { title: "{name} fordert dich zum Zeichenduell heraus 💞", description: "Tippe zum Mitmachen. Keine App nötig: Es öffnet sich im Browser." },
    es: { title: "{name} te reta a un duelo de dibujo 💞", description: "Toca para unirte. No necesitas la app: se abre en el navegador." },
  };
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
  app.get("/join/:code", (request, response, next) => {
    const room = rooms.get(String(request.params.code || "").toUpperCase().slice(0, 6));
    const host = room ? sessions.get(room.players[0]) : undefined;
    const open = Boolean(room && !room.random && room.state === "waiting" && room.players.length < 2);
    const name = (host?.username || "").trim().slice(0, 24);
    if (!open || !name || name === "Player") return next();
    try {
      indexHtml ??= readFileSync(path.join(staticPath, "index.html"), "utf8");
    } catch {
      return next();
    }
    const text = INVITE_PREVIEW[host!.locale] || INVITE_PREVIEW.en;
    const title = escapeHtml(text.title.replace("{name}", name));
    response.setHeader("Cache-Control", "no-store");
    response.type("html").send(indexHtml
      .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`)
      .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escapeHtml(text.description)}" />`));
  });
  app.use(express.static(staticPath));
  app.get("*", (_request, response) => response.sendFile(path.join(staticPath, "index.html"), (error) => {
    if (error && !response.headersSent) response.status(404).end();
  }));

  const sweeper = setInterval(sweep, 2000);
  sweeper.unref();
  server.on("close", () => {
    clearInterval(sweeper);
    rooms.forEach((room) => clearRoomTimers(room));
    sessions.forEach((session) => session.waiters.forEach((waiter) => clearTimeout(waiter.timer)));
  });

  return { app, server };
}

export async function startServer(requestedPort = Number(process.env.PORT) || 3000) {
  const gameServer = createGameServer();
  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => reject(error);
    gameServer.server.once("error", onError);
    gameServer.server.listen(requestedPort, "0.0.0.0", () => {
      gameServer.server.off("error", onError);
      keepAwake();
      resolve();
    });
  });
  const address = gameServer.server.address();
  const port = typeof address === "object" && address ? address.port : requestedPort;
  return { ...gameServer, port };
}

export const __internals = { sessions, rooms };

const isMainModule = process.argv[1] ? path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;
if (isMainModule) {
  startServer()
    .then(({ port }) => {
      console.log(`Couple Chaos server (protocol 2) on port ${port} — AI judge ${isAiJudgeEnabled() ? "ON" : "OFF (offline comments)"}`);
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}

/**
 * Render's free plan puts the server to sleep after 15 idle minutes, and the first
 * visitor then waits ~50 s. A light ping through the public URL keeps it awake.
 * Render sets RENDER_EXTERNAL_URL itself; KEEP_AWAKE=0 turns this off.
 */
function keepAwake(): void {
  const base = process.env.KEEP_AWAKE_URL || process.env.RENDER_EXTERNAL_URL;
  if (!base || process.env.KEEP_AWAKE === "0") return;
  const url = `${base.replace(/\/$/, "")}/api/health`;
  const timer = setInterval(() => {
    void fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => undefined);
  }, 10 * 60_000);
  timer.unref();
}
