// Plays the AI judge's spoken comment on the result screen (when the server sent one).
import { isSoundEnabled } from "./sounds";

const VOICE_PATH = /^\/api\/judge-voice\/[a-f0-9]{32}$/;

let current: HTMLAudioElement | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Full URL of the clip, or null when the server sent none (or something unexpected). */
export function judgeVoiceUrl(base: string, path: unknown): string | null {
  if (!base || typeof path !== "string" || !VOICE_PATH.test(path)) return null;
  return `${base.replace(/\/+$/, "")}${path}`;
}

export function stopJudgeVoice(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (current) {
    current.pause();
    current.src = "";
  }
  current = null;
}

/** Starts after the score has counted up; respects the app's sound setting. */
export function playJudgeVoice(url: string | null, delayMs = 900): void {
  stopJudgeVoice();
  if (!url || !isSoundEnabled() || typeof Audio === "undefined") return;
  timer = setTimeout(() => {
    timer = null;
    const audio = new Audio(url);
    current = audio;
    audio.addEventListener("ended", () => { if (current === audio) current = null; });
    void audio.play().catch(() => { if (current === audio) current = null; });
  }, delayMs);
}
