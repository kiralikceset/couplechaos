import { beforeEach, describe, expect, it } from "vitest";
import { CUSTOM_WORD_MAX, addCustomWord, getCustomWords, removeCustomWord, sanitizeCustomWords } from "./customWords";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
});

describe("customWords", () => {
  it("trims, adds and removes", () => {
    expect(addCustomWord("  Kedi   evi ")).toBe("ok");
    expect(getCustomWords()).toEqual(["Kedi evi"]);
    removeCustomWord("kedi evi");
    expect(getCustomWords()).toEqual([]);
  });

  it("enforces 2-30 characters", () => {
    expect(addCustomWord("a")).toBe("short");
    expect(addCustomWord("x".repeat(31))).toBe("long");
    expect(addCustomWord("x".repeat(30))).toBe("ok");
  });

  it("dedupes case-insensitively (Turkish i)", () => {
    expect(addCustomWord("Işık")).toBe("ok");
    expect(addCustomWord("IŞIK")).toBe("duplicate");
    expect(addCustomWord("ışık")).toBe("duplicate");
  });

  it("stops at 60 words", () => {
    for (let i = 0; i < CUSTOM_WORD_MAX; i += 1) expect(addCustomWord(`word ${i}`)).toBe("ok");
    expect(addCustomWord("one more")).toBe("full");
    expect(getCustomWords()).toHaveLength(CUSTOM_WORD_MAX);
  });

  it("filters blocked words but not look-alikes", () => {
    expect(addCustomWord("porn")).toBe("blocked");
    expect(addCustomWord("Essex")).toBe("ok");
    expect(addCustomWord("kamkat")).toBe("ok");
  });

  it("sanitizes lists from the network", () => {
    const messy = ["Ok word", "ok WORD", "a", 5, null, "x".repeat(40), "Fine"];
    expect(sanitizeCustomWords(messy)).toEqual(["Ok word", "Fine"]);
    expect(sanitizeCustomWords("nope")).toEqual([]);
    expect(sanitizeCustomWords(Array.from({ length: 100 }, (_, i) => `word ${i}`))).toHaveLength(CUSTOM_WORD_MAX);
  });
});
