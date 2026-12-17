/**
 * End-to-end: the real game server + two real GameSocket clients (the exact
 * transport code shipped in the app), talking over HTTP on localhost.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

process.env.DRAW_SECONDS = "1";
process.env.START_DELAY_MS = "40";
process.env.LONG_POLL_MS = "1500";
process.env.RESULT_MIN_MS = "40";
process.env.PHASE_GRACE_MS = "200";
process.env.SUBMIT_GRACE_MS = "400";
process.env.PLAY_GRACE_MS = "1500";
process.env.RESULT_GRACE_MS = "1500";
process.env.CO_DRAW_SECONDS = "2";
process.env.CO_COUNTDOWN_SECONDS = "0";
process.env.RANDOM_MATCH = "1";
process.env.DATA_DIR = `${process.env.TMPDIR || "/tmp"}/cc-test-${process.pid}`;
delete process.env.ANTHROPIC_API_KEY;
delete process.env.GROQ_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.OPENAI_API_KEY;

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
  clear: () => storage.clear(),
});
vi.stubGlobal("navigator", { language: "tr" });
vi.stubGlobal("window", globalThis);

type Logged = { event: string; data: any };
const EVENTS = [
  "connect", "room_created", "room_joined", "player_joined", "game_started", "your_role", "start_drawing",
  "watch_drawing", "live_stroke", "hint_received", "drawing_time_up", "generating_result", "show_result",
  "partner_disconnected", "join_error", "protocol_error",
  "co_draw_stroke", "co_draw_react", "co_draw_partner_ready", "co_draw_time_up",
  "guess_rejected", "guess_closed", "partner_guess",
  "match_waiting", "match_cancelled", "report_received",
];

let baseUrl = "";
let stop: () => Promise<void> = async () => {};
let GameSocketClass: typeof import("./socket").GameSocket;

beforeAll(async () => {
  const { startServer } = await import("../../../server/index");
  const started = await startServer(0);
  baseUrl = `http://127.0.0.1:${started.port}`;
  stop = () => new Promise((resolve) => {
    started.server.closeAllConnections?.();
    started.server.close(() => resolve());
  });
  GameSocketClass = (await import("./socket")).GameSocket;
});

afterAll(async () => {
  await stop();
});

function client() {
  const socket = new GameSocketClass(baseUrl);
  const log: Logged[] = [];
  EVENTS.forEach((event) => socket.on(event, (data) => log.push({ event, data })));
  return { socket, log };
}

async function waitFor(log: Logged[], event: string, count = 1, timeout = 6000): Promise<Logged> {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const matches = log.filter((entry) => entry.event === event);
    if (matches.length >= count) return matches[count - 1];
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`timeout waiting for ${event} x${count}; got ${log.map((entry) => entry.event).join(",")}`);
}

const TINY_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";

async function startedRoom(hostPremium = false) {
  const host = client();
  const guest = client();
  host.socket.emit("create_room", { username: "Yusuf", avatar: "😎", mode: "classic", category: "funny", bet: hostPremium ? "breakfast" : "dishes", locale: "tr", premium: hostPremium });
  const created = await waitFor(host.log, "room_created");
  const code = created.data.code as string;
  guest.socket.emit("join_room", { code: code.toLowerCase(), username: "Elif", avatar: "🦄", locale: "tr" });
  await waitFor(guest.log, "room_joined");
  await waitFor(host.log, "your_role");
  await waitFor(guest.log, "your_role");
  return { host, guest, code };
}

describe("protocol 2 server with the real app transport", () => {
  it("marks rounds in a Premium player's room as free for both players", async () => {
    const { host, guest, code } = await startedRoom(true);
    host.socket.emit("submit_guess", { code, guess: (await waitFor(guest.log, "your_role")).data.word });
    await waitFor(guest.log, "drawing_time_up");
    guest.socket.emit("submit_drawing", { code, imageData: TINY_JPEG, score: 50, comment: "ok" });
    expect((await waitFor(guest.log, "show_result")).data.premiumRoom).toBe(true);
    expect((await waitFor(host.log, "show_result")).data.premiumRoom).toBe(true);
  });

  it("keeps the word private, relays live strokes and ends early once, then swaps roles", async () => {
    const { host, guest, code } = await startedRoom(true);
    const first = (await waitFor(guest.log, "your_role")).data;
    expect(first.role).toBe("drawer");
    expect(first.word).toBeTruthy();
    expect((await waitFor(host.log, "your_role")).data).toMatchObject({ role: "guesser", word: null });
    expect((await waitFor(host.log, "watch_drawing")).data).not.toHaveProperty("options");
    expect((await waitFor(guest.log, "start_drawing")).data).not.toHaveProperty("options");
    expect(host.log.every(({ data }) => !data?.wordEmoji && !data?.hintOptions)).toBe(true);

    host.socket.emit("live_stroke", { t: "x" });
    guest.socket.emit("live_stroke", { t: "s", s: "a", w: 0.02, a: 0.7, p: [[0.5, 0.2]] });
    expect((await waitFor(host.log, "live_stroke")).data.p).toEqual([[0.5, 0.2]]);
    expect(guest.log.some(({event}) => event === "live_stroke")).toBe(false);
    guest.socket.emit("submit_guess", { guess: first.word });
    host.socket.emit("submit_guess", { guess: "my own typed answer", round: 1 });
    expect((await waitFor(guest.log, "partner_guess")).data).toMatchObject({ correct: false, guess: "my own typed answer" });
    expect(guest.log.some(({event}) => event === "drawing_time_up")).toBe(false);

    host.socket.emit("submit_guess", { guess: "  " + first.word.toLocaleUpperCase("tr") + "  ", round: 1 });
    host.socket.emit("submit_guess", { guess: "too late", round: 1 });
    await waitFor(guest.log, "drawing_time_up");
    expect(Date.now()).toBeLessThan(first.localEndsAt);
    expect((await waitFor(host.log, "guess_closed")).data.round).toBe(1);
    expect(guest.log.filter(({event}) => event === "partner_guess")).toHaveLength(2);
    guest.socket.emit("submit_drawing", { code, round: 1, imageData: TINY_JPEG, score: 78, guess: "tampered" });
    guest.socket.emit("submit_drawing", { code, round: 1, imageData: TINY_JPEG, score: 10 });
    expect((await waitFor(host.log, "show_result")).data).toMatchObject({
      guessCorrect: true, betPartner: 98, betMine: 0, bet: "breakfast", betRounds: 1, drew: false,
    });
    expect((await waitFor(guest.log, "show_result")).data).toMatchObject({ betMine: 98, betPartner: 0, drew: true });
    host.socket.emit("play_again", { round: 1 });
    expect((await waitFor(guest.log, "your_role", 2)).data).toMatchObject({ role: "guesser", word: null });
    const second = (await waitFor(host.log, "your_role", 2)).data;
    expect(second.role).toBe("drawer");
    guest.socket.emit("submit_guess", { guess: second.word, round: 1 });
    guest.socket.emit("submit_guess", { guess: "wrong again", round: 2 });
    await waitFor(host.log, "drawing_time_up");
    host.socket.emit("submit_drawing", { code, round: 2, score: 89, guess: second.word, imageData: TINY_JPEG });
    expect((await waitFor(guest.log, "show_result", 2)).data).toMatchObject({
      guessCorrect: false, betMine: 98, betPartner: 89, betRounds: 2, drew: false,
    });
    expect((await waitFor(host.log, "show_result", 2)).data).toMatchObject({ betMine: 89, betPartner: 98 });
    guest.socket.emit("play_again", { round: 2 });
    const next = (await waitFor(guest.log, "your_role", 3)).data;
    host.socket.emit("submit_guess", { round: 3, guess: next.word });
    await waitFor(guest.log, "drawing_time_up", 2);
    guest.socket.emit("submit_drawing", { round: 3, score: 60, imageData: TINY_JPEG });
    expect((await waitFor(guest.log, "show_result", 3)).data).toMatchObject({ betMine: 80, betPartner: 0, betRounds: 1 });
    host.socket.disconnect();
    guest.socket.disconnect();
  }, 15000);

  it("finishes the round on the server even if nobody presses anything", async () => {
    const { host, guest } = await startedRoom();
    // Nobody sends a guess or drawing: server timers must carry the round to a result.
    await waitFor(guest.log, "start_drawing", 1, 5000);
    await waitFor(guest.log, "drawing_time_up", 1, 5000);
    const result = (await waitFor(host.log, "show_result", 1, 6000)).data;
    expect(result.imageData).toBe("");
    expect(result.aiScore).toBe(1);
    expect(String(result.aiComment).length).toBeGreaterThan(5);
    host.socket.disconnect();
    guest.socket.disconnect();
  }, 20_000);

  it("rejects bad codes and your own room with a clear message", async () => {
    const a = client();
    a.socket.emit("join_room", { code: "ZZZZZ9", locale: "tr" });
    expect((await waitFor(a.log, "join_error")).data.message).toMatch(/bulunamadı/);
    a.socket.emit("create_room", { locale: "en" });
    const code = (await waitFor(a.log, "room_created")).data.code;
    a.socket.emit("join_room", { code, locale: "en" });
    expect((await waitFor(a.log, "join_error", 2)).data.message).toMatch(/own room/);
    a.socket.disconnect();
  }, 10_000);

  it("tells the partner when someone leaves", async () => {
    const { host, guest, code } = await startedRoom();
    guest.socket.emit("cancel_room", { code });
    await waitFor(host.log, "partner_disconnected");
    host.socket.disconnect();
    guest.socket.disconnect();
  }, 10_000);

  it("drops a partner whose phone stopped polling, after the grace period", async () => {
    const { host, guest } = await startedRoom();
    guest.socket.setActive(false); // app went to background and never came back
    await waitFor(host.log, "partner_disconnected", 1, 6000);
    host.socket.disconnect();
    guest.socket.disconnect();
  }, 12_000);

  it("applies a retried action only once and answers CORS preflight", async () => {
    const preflight = await fetch(`${baseUrl}/api/actions`, { method: "OPTIONS", headers: { origin: "capacitor://localhost" } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("*");

    const session = await (await fetch(`${baseUrl}/api/session`, { method: "POST" })).json() as { sessionId: string; token: string };
    const headers = { authorization: `Bearer ${session.token}`, "x-session-id": session.sessionId, "content-type": "application/json" };
    const body = JSON.stringify({ actions: [{ id: "same", event: "create_room", data: {} }], after: 0 });
    const first = await (await fetch(`${baseUrl}/api/actions`, { method: "POST", headers, body })).json() as { events: Logged[] };
    const second = await (await fetch(`${baseUrl}/api/actions`, { method: "POST", headers, body })).json() as { events: Logged[] };
    expect(first.events.filter((entry) => entry.event === "room_created")).toHaveLength(1);
    expect(second.events.filter((entry) => entry.event === "room_created")).toHaveLength(1); // same event, not a 2nd room

    const bad = await fetch(`${baseUrl}/api/events?after=0`, { headers: { ...headers, authorization: "Bearer wrong" } });
    expect(bad.status).toBe(401);
  }, 10_000);
});

describe("Ortak Tuval (co-draw) mode", () => {
  async function coRoom() {
    const host = client();
    const guest = client();
    host.socket.emit("create_room", { username: "Yusuf", mode: "co-draw", category: "daily", locale: "tr" });
    const created = await waitFor(host.log, "room_created");
    expect(created.data.mode).toBe("co-draw");
    // The guest picked "classic" on their phone, but must follow the room's mode.
    guest.socket.emit("join_room", { code: created.data.code, username: "Elif", mode: "classic", locale: "tr" });
    expect((await waitFor(guest.log, "room_joined")).data.mode).toBe("co-draw");
    return { host, guest };
  }

  it("shares the word, relays live strokes and reactions, ends when both are done", async () => {
    const { host, guest } = await coRoom();
    const hostRole = (await waitFor(host.log, "your_role")).data;
    const guestRole = (await waitFor(guest.log, "your_role")).data;
    expect(hostRole.mode).toBe("co-draw");
    expect(hostRole.role).toBe("artist");
    expect(guestRole.word).toBe(hostRole.word); // both know the word
    expect(hostRole.seat).toBe(0);
    expect(guestRole.seat).toBe(1);
    expect(guestRole.partnerName).toBe("Yusuf");

    host.socket.emit("co_draw_stroke", { s: "a1", c: "#FF1A6C", w: 0.01, p: [[0.1, 0.1], [0.5, 2], ["x", 0]] });
    const stroke = (await waitFor(guest.log, "co_draw_stroke")).data;
    expect(stroke.p).toEqual([[0.1, 0.1], [0.5, 1]]); // clamped, junk point dropped
    expect(stroke.c).toBe("#FF1A6C");
    expect(host.log.some((entry) => entry.event === "co_draw_stroke")).toBe(false);

    guest.socket.emit("co_draw_react", { emoji: "😂", id: "r1" });
    guest.socket.emit("co_draw_react", { emoji: "<script>", id: "r2" });
    expect((await waitFor(host.log, "co_draw_react")).data.emoji).toBe("😂");

    host.socket.emit("co_draw_ready", {});
    await waitFor(guest.log, "co_draw_partner_ready");
    guest.socket.emit("co_draw_ready", {});
    await waitFor(host.log, "co_draw_time_up", 1, 1500); // before the 2s timer: both said done

    guest.socket.emit("co_draw_submit", { imageData: TINY_JPEG, score: 55, comment: "Uyumlu kaos" });
    host.socket.emit("co_draw_submit", { imageData: TINY_JPEG, score: 99, comment: "ikinci" });
    const result = (await waitFor(host.log, "show_result")).data;
    expect(result.mode).toBe("co-draw");
    expect(result.word).toBe(hostRole.word);
    expect(result.aiScore).toBe(55); // first upload wins, the second is ignored
    expect((await waitFor(guest.log, "show_result")).data.aiScore).toBe(55);

    host.socket.emit("play_again", {});
    const round2 = (await waitFor(guest.log, "your_role", 2)).data;
    expect(round2.mode).toBe("co-draw");
    expect(round2.round).toBe(2);
    host.socket.disconnect();
    guest.socket.disconnect();
  }, 20_000);

  it("ends on the server timer and still shows a result if nobody uploads", async () => {
    const { host, guest } = await coRoom();
    await waitFor(host.log, "co_draw_time_up", 1, 4000);
    const result = (await waitFor(guest.log, "show_result", 1, 6000)).data;
    expect(result.mode).toBe("co-draw");
    expect(result.imageData).toBe("");
    host.socket.disconnect();
    guest.socket.disconnect();
  }, 15_000);
});

describe("random match", () => {
  const player = (name: string, gender: "f" | "m") => ({ username: name, avatar: "😎", mode: "classic", category: "animals", locale: "tr", gender, adult: true });

  it("needs gender + 18+, never pairs same gender, pairs a woman with a man", async () => {
    const a = client(); const b = client(); const c = client();
    a.socket.emit("find_match", { ...player("A", "m"), adult: false });
    expect((await waitFor(a.log, "join_error")).data.message).toContain("18");

    a.socket.emit("find_match", player("A", "m"));
    await waitFor(a.log, "match_waiting");
    b.socket.emit("find_match", player("B", "m"));
    await waitFor(b.log, "match_waiting"); // two men: both keep waiting
    expect(a.log.some((entry) => entry.event === "room_created")).toBe(false);

    c.socket.emit("find_match", player("C", "f"));
    const created = await waitFor(a.log, "room_created"); // A waited longest → host
    expect(created.data).toMatchObject({ role: "host", random: true });
    expect((await waitFor(c.log, "room_joined")).data).toMatchObject({ role: "guest", random: true, code: created.data.code });
    expect((await waitFor(c.log, "player_joined")).data.partnerName).toBe("A");
    await waitFor(a.log, "your_role");
    expect(b.log.some((entry) => entry.event === "room_created" || entry.event === "room_joined")).toBe(false);

    // Private contact details are also blocked in typed guesses.
    const guesser = (await waitFor(a.log, "your_role")).data.role === "guesser" ? a : c;
    guesser.socket.emit("submit_guess", { guess: "insta: yusuf_123" });
    guesser.socket.emit("submit_guess", { guess: "0532 123 45 67" });
    expect((await waitFor(guesser.log, "guess_rejected")).data.message).toContain("sosyal medya");
    await waitFor(guesser.log, "guess_rejected", 2);

    // a random room can't be joined by code
    const d = client();
    d.socket.emit("join_room", { code: created.data.code, username: "D", avatar: "😎", locale: "tr" });
    await waitFor(d.log, "join_error");

    // report → game ends for both; they are never matched again
    c.socket.emit("report_partner", { reason: "rude" });
    await waitFor(c.log, "report_received");
    await waitFor(a.log, "partner_disconnected");
    b.socket.emit("cancel_match", {});
    await waitFor(b.log, "match_cancelled");
    a.socket.emit("find_match", player("A", "m"));
    await waitFor(a.log, "match_waiting", 2);
    c.socket.emit("find_match", player("C", "f"));
    await waitFor(c.log, "match_waiting");
    expect(a.log.filter((entry) => entry.event === "room_created")).toHaveLength(1);
    [a, b, c, d].forEach((item) => item.socket.disconnect());
  }, 15_000);
});

describe("invite links and replay strokes", () => {
  it("shows who invites, sends strokes with the result, serves assetlinks", async () => {
    const host = client(); const guest = client();
    host.socket.emit("create_room", { username: "Yusuf", avatar: "🔥", mode: "classic", category: "animals", locale: "tr" });
    const code = (await waitFor(host.log, "room_created")).data.code;
    expect(await (await fetch(`${baseUrl}/api/room/${code}`)).json()).toEqual({ open: true, mode: "classic", hostName: "Yusuf", hostAvatar: "🔥" });
    expect(await (await fetch(`${baseUrl}/api/room/ZZZZZZ`)).json()).toEqual({ open: false });
    const links = await (await fetch(`${baseUrl}/.well-known/assetlinks.json`)).json();
    expect(links[0].target.package_name).toBe("com.couplechaos.app");

    guest.socket.emit("join_room", { code, username: "Elif", avatar: "🦄", locale: "tr" });
    await waitFor(guest.log, "room_joined");
    expect(await (await fetch(`${baseUrl}/api/room/${code}`)).json()).toEqual({ open: false }); // full now
    const drawer = (await Promise.race([waitFor(host.log, "start_drawing", 1, 8000).then(() => host), waitFor(guest.log, "start_drawing", 1, 8000).then(() => guest)]));
    await waitFor(drawer.log, "drawing_time_up");
    drawer.socket.emit("submit_drawing", {
      code, imageData: TINY_JPEG, score: 40, comment: "x", aspect: 0.6,
      strokes: [{ c: "#FF1A6C", w: 0.02, p: [[0.1, 0.2], [0.5, 0.55555], [9, -3]] }, { c: "javascript:", w: 99, p: [["a", 1]] }],
    });
    const result = (await waitFor(host.log, "show_result", 1, 8000)).data;
    expect(result.strokes).toEqual([{ c: "#FF1A6C", w: 0.02, p: [[0.1, 0.2], [0.5, 0.556], [1, 0]] }]);
    expect(result.strokeAspect).toBe(0.6);
    [host, guest].forEach((item) => item.socket.disconnect());
  }, 15_000);
});

describe("February release scope", () => {
  it("does not offer solo or daily modes", async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    expect((await response.json()).features).toMatchObject({ solo: false, leaderboard: false });
    const me = client();
    me.socket.emit("start_solo", {});
    me.socket.emit("play_again", { solo: true });
    await waitFor(me.log, "join_error");
    expect(me.log.some(({event}) => event === "game_started")).toBe(false);
    me.socket.disconnect();
  });
  it("a lost two-player room still says so", async () => {
    const me = client();
    me.socket.emit("play_again", { code: "ABCDEF" });
    expect((await waitFor(me.log, "join_error")).data.message).toContain("oda");
    me.socket.disconnect();
  });
});

describe("fair AI scoring (blind look)", () => {
  it("scores by where the real word lands among blind guesses", async () => {
    const { __test } = await import("../../../server/aiJudge");
    const look = (labels: Array<[string, number]>) => ({ guesses: labels.map(([label, confidence]) => ({ label, confidence })), looksLike: "" });
    // a scene the blind look names in its own words: the key thing ("luggage", "Koffer") counts
    expect(__test.scoreFromBlind(look([["suitcase", 80], ["box", 60], ["bag", 40]]), "Lost luggage")).toBeLessThan(20);
    expect(__test.scoreFromBlind(look([["backpack on a bench", 85], ["bag", 40]]), "Sırt çantası")).toBe(85);
    expect(__test.scoreFromBlind(look([["dog", 60], ["sofa", 50], ["cat", 50]]), "Kedi")).toBe(33);
    expect(__test.scoreFromBlind(look([["person snoring in bed", 30]]), "Horlama")).toBe(55); // recognised but unsure → fair floor
    // blind miss, but the judge who knows the word says a stranger would get it → a pass, not a fail
    expect(__test.scoreFromBlind(look([["suitcase", 80]]), "Lost luggage", true)).toBe(45);
    expect(__test.scoreFromBlind(look([["suitcase", 80]]), "Lost luggage", false)).toBeLessThan(20);
    expect(__test.blindPrompt("classic")).not.toMatch(/secret word/i);
    expect(__test.parseBlind('{"guesses":[{"label":"cat","confidence":"70"}],"looks_like":"x"}')?.guesses[0]).toEqual({ label: "cat", confidence: 70 });
    expect(__test.commentPrompt("Kaybolan valiz", "classic", ["tr"])).toContain("STRICT");
    // the comment is the shareable part: a snob's short spoken put-down, never a polite "nice try"
    expect(__test.commentPrompt("Kaybolan valiz", "classic", ["tr"])).toMatch(/snobbish/);
    expect(__test.commentPrompt("Kaybolan valiz", "classic", ["tr"])).toContain('Never say "nice try"');
  });
});

describe("AI judge parsing", () => {
  it("accepts JSON with chatter around it and clamps the score", async () => {
    const { __test } = await import("../../../server/aiJudge");
    const parsed = __test.parseJudgeJson('Sure! {"score": 140, "guess": "uçan patates", "comment": "Bu bir uçak değil 🥔"} ok');
    expect(parsed).toMatchObject({ score: 100, guess: "uçan patates", comment: "Bu bir uçak değil 🥔", comments: { tr: "Bu bir uçak değil 🥔" }, source: "ai" });
    expect(__test.parseJudgeJson("no json")).toBeNull();
    expect(__test.buildPrompt("Kedi", "tr")).toContain("Turkish");
  });

  it("asks for, and reads, one comment per player language", async () => {
    const { __test } = await import("../../../server/aiJudge");
    const prompt = __test.buildPrompt("Kedi", "tr", "classic", ["tr", "en"]);
    expect(prompt).toContain("tr = Turkish");
    expect(prompt).toContain("en = English");
    expect(__test.buildPrompt("Cat", "en", "classic", ["en", "en"])).not.toContain("different app languages");
    const parsed = __test.parseJudgeJson(
      '{"score": 30, "guess": {"tr": "erimiş vergi müfettişi", "en": "a melted tax inspector"}, "comment": {"tr": "Jüri istifa etti 🎭", "en": "The jury resigned 🎭"}}',
      ["tr", "en"],
    );
    expect(parsed?.comments).toEqual({ tr: "Jüri istifa etti 🎭", en: "The jury resigned 🎭" });
    expect(parsed?.guesses.en).toBe("a melted tax inspector");
    expect(parsed?.comment).toBe("Jüri istifa etti 🎭");
  });
});
