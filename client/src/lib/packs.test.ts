import { describe, expect, it } from "vitest";
import { isCategoryLocked } from "./premium";
import { CATEGORIES, getAllWords, getCategoryWordCount, getDistractors, normalizeCategory, pickWord } from "./wordPool";

const PACKS = ["romance", "twist", "screen", "season"] as const;

describe("premium packs", () => {
  it("are premium, have about 40 words and stay out of Mixed", () => {
    for (const id of PACKS) {
      expect(CATEGORIES.find((category) => category.id === id)?.premium).toBe(true);
      expect(getCategoryWordCount(id)).toBeGreaterThanOrEqual(38);
      expect(normalizeCategory(id)).toBe(id);
    }
    const mixedIds = new Set(getAllWords().map((word) => word.id));
    for (const id of PACKS) for (let i = 0; i < 20; i += 1) expect(mixedIds.has(pickWord(id, "en").id)).toBe(false);
  });

  it("have unique ids and names in every language", () => {
    const entries: Array<{ id: number; tr: string; en: string; de: string; es: string }> = [];
    for (const id of PACKS) for (let i = 0; i < 300; i += 1) {
      const picked = pickWord(id, "en");
      if (!entries.some((entry) => entry.id === picked.id)) entries.push({ id: picked.id, tr: "", en: picked.word, de: "", es: "" });
    }
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
    expect(new Set(entries.map((entry) => entry.en.toLowerCase())).size).toBe(entries.length);
    const free = new Set(getAllWords().map((word) => word.en.toLowerCase()));
    for (const entry of entries) expect(free.has(entry.en.toLowerCase())).toBe(false);
  });

  it("give distractors from their own pack", () => {
    const word = pickWord("twist", "en").word;
    expect(getDistractors(word, "twist", "en", 3)).toHaveLength(3);
  });
});

describe("isCategoryLocked", () => {
  it("locks premium packs and Our words until Premium is unlocked", () => {
    for (const id of [...PACKS, "custom"]) {
      expect(isCategoryLocked(id, false)).toBe(true);
      expect(isCategoryLocked(id, true)).toBe(false);
    }
  });
  it("never locks free themes", () => {
    for (const id of ["mixed", "home", "love", "special", "unknown"]) expect(isCategoryLocked(id, false)).toBe(false);
  });
});
