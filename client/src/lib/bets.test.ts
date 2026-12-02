import { describe, expect, it } from "vitest";
import { BETS, betLine, betOutcome, validBetId } from "./bets";
import { translations } from "./i18n";

const t = (key: string) => translations.en[key] || key;
const classic = { classic: true, mine: 0, partner: 0, rounds: 0 };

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

  it("is pending after round 1, for the drawer and for the partner", () => {
    const drew = betOutcome("massage", { classic: true, mine: 64, partner: 0, rounds: 1 }, "en", "Ece");
    expect(drew.kind).toBe("pendingSelf");
    expect(betLine(drew, t)).toContain("64");
    const next = betOutcome("massage", { classic: true, mine: 0, partner: 64, rounds: 1 }, "en", "Ece");
    expect(next.kind).toBe("pendingPartner");
    expect(betLine(next, t)).toBe("Ece: 64 points. Your turn, the rematch decides it");
  });

  it("higher total wins after two rounds", () => {
    const win = betOutcome("massage", { classic: true, mine: 90, partner: 64, rounds: 2 }, "en", "Ece");
    expect(win.kind).toBe("win");
    expect(betLine(win, t)).toBe("Ece owes you: a 5-minute massage");
    expect(betOutcome("massage", { classic: true, mine: 40, partner: 64, rounds: 2 }, "en", "Ece").kind).toBe("lose");
  });

  it("equal totals are a draw", () => {
    const out = betOutcome("coffee", { classic: true, mine: 70, partner: 70, rounds: 2 }, "en", "Ece");
    expect(out.kind).toBe("draw");
    expect(betLine(out, t)).toBe("A draw, the bet waits for a rematch");
  });

  it("is a shared task outside classic", () => {
    expect(betOutcome("coffee", { classic: false, mine: 0, partner: 0, rounds: 0 }, "en", "Ece").kind).toBe("shared");
  });

  it("shows nothing without a bet", () => {
    expect(betLine(betOutcome("", classic, "en", "Ece"), t)).toBe("");
  });

  it("has ticket text in all languages", () => {
    for (const locale of ["tr", "en", "de", "es"] as const) {
      for (const kind of ["win", "lose", "draw", "shared", "pendingSelf", "pendingPartner"]) expect(translations[locale][`bet.line.${kind}`]).toBeTruthy();
    }
  });
});
