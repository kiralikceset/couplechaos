import { afterEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createJudgeVoice, speakableText } from "../../../server/judgeVoice";
import { judgeVoiceUrl } from "./judgeVoice";

const servers: Server[] = [];
afterEach(() => { servers.splice(0).forEach((s) => s.close()); });

const ENV = { ELEVENLABS_API_KEY: "test-key", ELEVENLABS_VOICE_ID: "Voice123abc" };
const mp3 = () => new Response(new Uint8Array(400).fill(7), { status: 200, headers: { "content-type": "audio/mpeg" } });

async function serve(voice: ReturnType<typeof createJudgeVoice>) {
  const app = express();
  app.use(voice.router);
  const server = await new Promise<Server>((resolve) => { const s = app.listen(0, () => resolve(s)); });
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe("judge voice", () => {
  it("is off without a key or voice, and makes no calls", async () => {
    const fetchImpl = vi.fn();
    const voice = createJudgeVoice({ env: { ELEVENLABS_API_KEY: "k" }, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(voice.enabled).toBe(false);
    expect(await voice.speak("34 puan.")).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("drops emoji before speaking", () => {
    expect(speakableText("Bu zürafa değil 💀🦒  tatlım ✨")).toBe("Bu zürafa değil tatlım");
    expect(speakableText("🇹🇷❤️‍🔥")).toBe("");
  });

  it("calls ElevenLabs once per comment, then serves the clip", async () => {
    const fetchImpl = vi.fn(async () => mp3());
    const voice = createJudgeVoice({ env: ENV, fetchImpl: fetchImpl as unknown as typeof fetch });
    const [a, b] = await Promise.all([voice.speak("34 puan 💀"), voice.speak("34 puan")]);
    expect(a).toMatch(/^[a-f0-9]{32}$/);
    expect(b).toBe(a);
    expect(await voice.speak("34 puan")).toBe(a);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/v1/text-to-speech/Voice123abc");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("test-key");
    expect(JSON.parse(String(init.body))).toEqual({ text: "34 puan", model_id: "eleven_multilingual_v2" });

    const base = await serve(voice);
    const res = await fetch(`${base}/api/judge-voice/${a}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/mpeg");
    expect((await res.arrayBuffer()).byteLength).toBe(400);
    expect((await fetch(`${base}/api/judge-voice/${"0".repeat(32)}`)).status).toBe(404);
    expect((await fetch(`${base}/api/judge-voice/nope`)).status).toBe(404);
  });

  it("returns null (text only) when ElevenLabs fails, and never throws", async () => {
    const failing = createJudgeVoice({ env: ENV, fetchImpl: (async () => new Response("no", { status: 401 })) as unknown as typeof fetch });
    expect(await failing.speak("Merhaba")).toBeNull();
    const broken = createJudgeVoice({ env: ENV, fetchImpl: (async () => { throw new Error("offline"); }) as unknown as typeof fetch });
    expect(await broken.speak("Merhaba")).toBeNull();
  });

  it("stops at the daily cap", async () => {
    const fetchImpl = vi.fn(async () => mp3());
    const voice = createJudgeVoice({ env: { ...ENV, JUDGE_VOICE_DAILY_CAP: "1" }, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(await voice.speak("bir")).not.toBeNull();
    expect(await voice.speak("iki")).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("forgets clips after 30 minutes", async () => {
    let t = 1_000_000;
    const voice = createJudgeVoice({ env: ENV, now: () => t, fetchImpl: (async () => mp3()) as unknown as typeof fetch });
    const id = await voice.speak("eski");
    const base = await serve(voice);
    t += 31 * 60_000;
    expect((await fetch(`${base}/api/judge-voice/${id}`)).status).toBe(404);
  });

  it("client only builds URLs for real clip paths", () => {
    const path = `/api/judge-voice/${"a".repeat(32)}`;
    expect(judgeVoiceUrl("https://x.example/", path)).toBe(`https://x.example${path}`);
    expect(judgeVoiceUrl("", path)).toBeNull();
    expect(judgeVoiceUrl("https://x.example", "https://evil.example/a.mp3")).toBeNull();
    expect(judgeVoiceUrl("https://x.example", undefined)).toBeNull();
  });
});
