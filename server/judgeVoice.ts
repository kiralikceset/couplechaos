// Spoken judge comments: the AI judge's verdict read aloud by an ElevenLabs voice.
// Optional: without ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID the game works as before (text only).
// The server makes the audio once per comment, keeps it in memory for a while and serves it
// at GET /api/judge-voice/:id. The phone only ever sees that id, never the API key.
import { Router, type Request, type Response } from "express";
import { createHash } from "node:crypto";

export type JudgeVoiceOptions = {
  fetchImpl?: typeof fetch;
  now?: () => number;
  env?: Record<string, string | undefined>;
};

type Clip = { audio: Buffer; at: number };

const DAY = 86_400_000;
const CLIP_TTL_MS = 30 * 60_000;
const MAX_CLIPS = 200;
const MAX_TEXT = 300;
const ID_RE = /^[a-f0-9]{32}$/;
// Built at run time: the type-check target does not allow the "u" flag in a regex literal.
const EMOJI_RE = new RegExp("[\\p{Extended_Pictographic}\\u{1F1E6}-\\u{1F1FF}\\u{FE0F}\\u{200D}\\u{20E3}]", "gu");

/** Emoji and pictographs are read out as words ("face with tears of joy"), so they go. */
export function speakableText(value: string): string {
  return value
    .replace(EMOJI_RE, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT);
}

export function createJudgeVoice(options: JudgeVoiceOptions = {}) {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  const apiKey = env.ELEVENLABS_API_KEY?.trim() || "";
  const voiceId = env.ELEVENLABS_VOICE_ID?.trim() || "";
  const model = env.ELEVENLABS_MODEL?.trim() || "eleven_multilingual_v2";
  const dailyCap = Math.max(0, Number(env.JUDGE_VOICE_DAILY_CAP) || 500);
  const timeoutMs = Math.max(1000, Number(env.JUDGE_VOICE_TIMEOUT_MS) || 8000);
  const enabled = Boolean(apiKey && voiceId && /^[A-Za-z0-9]{8,64}$/.test(voiceId));

  const clips = new Map<string, Clip>();
  const pending = new Map<string, Promise<string | null>>();
  let day = Math.floor(now() / DAY);
  let usedToday = 0;

  function prune(): void {
    const cutoff = now() - CLIP_TTL_MS;
    Array.from(clips.keys()).forEach((id) => { if ((clips.get(id)?.at ?? 0) < cutoff) clips.delete(id); });
    while (clips.size > MAX_CLIPS) clips.delete(clips.keys().next().value as string);
  }

  async function request(id: string, text: string): Promise<string | null> {
    const today = Math.floor(now() / DAY);
    if (today !== day) { day = today; usedToday = 0; }
    if (usedToday >= dailyCap) return null;
    usedToday += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_64`,
        {
          method: "POST",
          headers: { "xi-api-key": apiKey, "content-type": "application/json", accept: "audio/mpeg" },
          body: JSON.stringify({ text, model_id: model }),
          signal: controller.signal,
        },
      );
      if (!response.ok) {
        console.warn(`[judge-voice] ElevenLabs answered ${response.status}; comment stays text only`);
        return null;
      }
      const audio = Buffer.from(await response.arrayBuffer());
      if (audio.length < 100) return null;
      clips.set(id, { audio, at: now() });
      prune();
      return id;
    } catch (error) {
      console.warn(`[judge-voice] no audio: ${(error as Error).name === "AbortError" ? "timed out" : (error as Error).message}`);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Makes (or reuses) the audio for one comment. Resolves to a clip id, or null. Never throws. */
  function speak(comment: string | undefined): Promise<string | null> {
    if (!enabled || !comment) return Promise.resolve(null);
    const text = speakableText(comment);
    if (!text) return Promise.resolve(null);
    const id = createHash("sha256").update(`${model}|${voiceId}|${text}`).digest("hex").slice(0, 32);
    const cached = clips.get(id);
    if (cached && cached.at >= now() - CLIP_TTL_MS) return Promise.resolve(id);
    const inFlight = pending.get(id);
    if (inFlight) return inFlight;
    const job = request(id, text).finally(() => pending.delete(id));
    pending.set(id, job);
    return job;
  }

  const router = Router();
  router.get("/api/judge-voice/:id", (request: Request, response: Response) => {
    const id = String(request.params.id || "");
    const clip = ID_RE.test(id) ? clips.get(id) : undefined;
    if (!clip || clip.at < now() - CLIP_TTL_MS) {
      response.status(404).end();
      return;
    }
    response.set({ "content-type": "audio/mpeg", "cache-control": "private, max-age=1800", "content-length": String(clip.audio.length) });
    response.send(clip.audio);
  });

  return { enabled, speak, router };
}
