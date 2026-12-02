import { describe, expect, it } from "vitest";
import { BETS, betLine, betOutcome, validBetId } from "./bets";
import { translations } from "./i18n";

const t = (key: string) => translations.en[key] || key;
const classic = { classic: true, iGuessed: true, correct: true, guessed: true };

describe("bets", () => {
  it("has 6 free and 12 premium cards in every language", () => {
    expect(BETS.filter((bet) => !bet.premium)).toHaveLength(6);
    expect(BETS.filter((bet) => bet.premium)).toHaveLength(12);
    expect(new Set(BETS.map((bet) => bet.id)).size).toBe(BETS.length);
    for (const bet of BETS) for (const locale of ["tr", "en", "de", "es"] as const) expect(bet.owe[locale].length).toBeGreaterThan(2);
  });

  it("locks premium cards for free players", () => {
    expect(validBetId("coffee", false)).toBe("coffee");
    expect(validBetId("serenade", false)).toBe("");
    expect(validBetId("serenade", true)).toBe("serenade");
    expect(validBetId("nope", true)).toBe("");
  });

  it("guesser wins on a correct guess: the partner owes", () => {
    const out = betOutcome("massage", classic, "en", "Ece");
    expect(out.kind).toBe("win");
    expect(betLine(out, t)).toBe("Ece owes you: a 5-minute massage");
  });

  it("guesser loses on a wrong guess; the hint-giver wins", () => {
    expect(betOutcome("massage", { ...classic, correct: false }, "en", "Ece").kind).toBe("lose");
    expect(betOutcome("massage", { ...classic, iGuessed: false, correct: false }, "en", "Ece").kind).toBe("win");
    expect(betOutcome("massage", { ...classic, iGuessed: false }, "en", "Ece").kind).toBe("lose");
  });

  it("is a draw without a guess and a shared task outside classic", () => {
    expect(betLine(betOutcome("coffee", { ...classic, guessed: false, correct: false }, "en", "Ece"), t)).toBe("A draw, the bet waits for a rematch");
    expect(betOutcome("coffee", { ...classic, classic: false }, "en", "Ece").kind).toBe("shared");
  });

  it("shows nothing without a bet", () => {
    expect(betLine(betOutcome("", classic, "en", "Ece"), t)).toBe("");
  });

  it("has ticket text in all languages", () => {
    for (const locale of ["tr", "en", "de", "es"] as const) {
      for (const kind of ["win", "lose", "draw", "shared"]) expect(translations[locale][`bet.line.${kind}`]).toBeTruthy();
    }
  });
});
