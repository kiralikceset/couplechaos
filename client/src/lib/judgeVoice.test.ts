import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playJudgeVoice, stopJudgeVoice } from "./judgeVoice";
import { isSoundEnabled } from "./sounds";

vi.mock("./sounds", () => ({ isSoundEnabled: vi.fn(() => true) }));

describe("Diva result audio", () => {
  const url = "/api/judge-voice/" + "a".repeat(32);
  const play = vi.fn(async () => {});
  const pause = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("Audio", class extends EventTarget {
      constructor(public src: string) { super(); }
      play = play;
      pause = pause;
    });
  });

  afterEach(() => {
    stopJudgeVoice();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("waits for the score reveal and then plays the clip once", () => {
    playJudgeVoice(url);
    vi.advanceTimersByTime(899);
    expect(play).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(play).toHaveBeenCalledTimes(1);
    expect(play.mock.contexts[0]).toMatchObject({ src: url });
  });

  it("cancels a pending comment when the player leaves the result", () => {
    playJudgeVoice(url);
    stopJudgeVoice();
    vi.runAllTimers();
    expect(play).not.toHaveBeenCalled();
  });

  it("stops the previous clip even if the next result has no voice", () => {
    playJudgeVoice(url);
    vi.runAllTimers();
    playJudgeVoice(null);
    vi.runAllTimers();
    expect(pause).toHaveBeenCalledTimes(1);
    expect(play.mock.contexts[0]).toMatchObject({ src: "" });
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("respects the game's mute setting", () => {
    vi.mocked(isSoundEnabled).mockReturnValueOnce(false);
    playJudgeVoice(url);
    vi.runAllTimers();
    expect(play).not.toHaveBeenCalled();
  });
});
