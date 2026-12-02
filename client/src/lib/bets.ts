/**
 * Pre-game bets: "loser buys / does ...". Picked before the game, shown on the result as a ticket.
 * Free: 6 cards. Premium: 12 more (funny, never rude).
 */

import type { Locale } from "./i18n";

export interface BetCard {
  id: string;
  emoji: string;
  premium: boolean;
  /** What the loser owes, as a noun phrase that fits "You owe Ece: ..." */
  owe: Record<Locale, string>;
}

export const NO_BET = "";

export const BETS: BetCard[] = [
  { id: "coffee", emoji: "☕", premium: false, owe: { tr: "bir kahve", en: "a coffee", de: "einen Kaffee", es: "un café" } },
  { id: "dishes", emoji: "🍽️", premium: false, owe: { tr: "bulaşıkları yıkamak", en: "doing the dishes", de: "den Abwasch", es: "fregar los platos" } },
  { id: "movie", emoji: "🎬", premium: false, owe: { tr: "bu akşam film seçme hakkını vermek", en: "picking no movie tonight", de: "heute Abend nicht den Film aussuchen", es: "no elegir película esta noche" } },
  { id: "massage", emoji: "💆", premium: false, owe: { tr: "5 dakika masaj", en: "a 5-minute massage", de: "eine 5-Minuten-Massage", es: "un masaje de 5 minutos" } },
  { id: "dessert", emoji: "🍰", premium: false, owe: { tr: "bir tatlı", en: "a dessert", de: "ein Dessert", es: "un postre" } },
  { id: "compliments", emoji: "💬", premium: false, owe: { tr: "3 içten iltifat", en: "3 sincere compliments", de: "3 ehrliche Komplimente", es: "3 cumplidos sinceros" } },

  { id: "serenade", emoji: "🎤", premium: true, owe: { tr: "bir şarkılık serenat", en: "a serenade", de: "ein Ständchen", es: "una serenata" } },
  { id: "outfit", emoji: "👗", premium: true, owe: { tr: "kazananın seçtiği kıyafeti bir saat giymek", en: "wearing the winner's chosen outfit for an hour", de: "eine Stunde das Outfit der Gewinnerin/des Gewinners tragen", es: "llevar durante una hora el conjunto que elija quien gane" } },
  { id: "story", emoji: "📲", premium: true, owe: { tr: "en kötü çizimi hikâyede paylaşmak", en: "posting the worst drawing as a story", de: "die schlimmste Zeichnung als Story zu posten", es: "publicar el peor dibujo en una historia" } },
  { id: "breakfast", emoji: "🥞", premium: true, owe: { tr: "yatakta kahvaltı", en: "breakfast in bed", de: "Frühstück im Bett", es: "desayuno en la cama" } },
  { id: "dance", emoji: "💃", premium: true, owe: { tr: "mutfakta 1 dakika dans", en: "a 1-minute kitchen dance", de: "1 Minute Tanzen in der Küche", es: "1 minuto de baile en la cocina" } },
  { id: "accent", emoji: "🎭", premium: true, owe: { tr: "bir saat boyunca şive yapmak", en: "talking in a silly accent for an hour", de: "eine Stunde im albernen Akzent sprechen", es: "hablar con un acento tonto durante una hora" } },
  { id: "chores", emoji: "🧺", premium: true, owe: { tr: "bir ev işini üstlenmek", en: "taking over one chore", de: "eine Hausarbeit übernehmen", es: "encargarse de una tarea de casa" } },
  { id: "poem", emoji: "📜", premium: true, owe: { tr: "bir şiir yazmak", en: "writing a poem", de: "ein Gedicht schreiben", es: "escribir un poema" } },
  { id: "snack", emoji: "🍿", premium: true, owe: { tr: "film gecesi atıştırmalıkları", en: "movie-night snacks", de: "Snacks für den Filmabend", es: "tentempiés para la noche de cine" } },
  { id: "servant", emoji: "👑", premium: true, owe: { tr: "bir akşam kraliyet hizmetkârı olmak", en: "an evening as a royal servant", de: "einen Abend als königlicher Diener", es: "una tarde como sirviente real" } },
  { id: "selfie", emoji: "🤳", premium: true, owe: { tr: "komik bir ortak selfie", en: "a silly selfie together", de: "ein albernes Selfie zusammen", es: "un selfie tonto juntos" } },
  { id: "pick", emoji: "🍕", premium: true, owe: { tr: "akşam yemeğini kazananın seçmesi", en: "dinner chosen by the winner", de: "das Abendessen nach Wahl des Gewinners", es: "la cena que elija quien gane" } },
];

export function getBet(id: unknown): BetCard | undefined {
  return BETS.find((bet) => bet.id === id);
}

/** A bet id that is allowed for this player; anything unknown or locked falls back to "no bet". */
export function validBetId(id: unknown, premium: boolean): string {
  const bet = getBet(id);
  return bet && (!bet.premium || premium) ? bet.id : NO_BET;
}

export type BetOutcomeKind = "none" | "win" | "lose" | "draw" | "shared";

export interface BetOutcome {
  kind: BetOutcomeKind;
  /** Name of the other person (for "You owe {name}: ..."). */
  name: string;
  /** What is owed, in the viewer's language. */
  task: string;
}

export interface BetRound {
  /** Classic round with two people. Co-draw and AI games have no loser. */
  classic: boolean;
  /** This phone is the one who guessed (the drawer in classic). */
  iGuessed: boolean;
  /** The guess was correct. */
  correct: boolean;
  /** The guesser actually picked something. */
  guessed: boolean;
}

/**
 * Classic round: the guesser wins when the guess is right (the hint-giver owes the bet),
 * and loses when it is wrong (the guesser owes). No guess in time = a draw, the bet waits for a rematch.
 * Other modes have no winner: the bet is a shared task.
 */
export function betOutcome(betId: string | undefined, round: BetRound, locale: Locale, partnerName: string): BetOutcome {
  const bet = getBet(betId);
  if (!bet) return { kind: "none", name: partnerName, task: "" };
  const task = bet.owe[locale] || bet.owe.en;
  if (!round.classic) return { kind: "shared", name: partnerName, task };
  if (!round.guessed) return { kind: "draw", name: partnerName, task };
  const guesserWon = round.correct;
  const iWon = round.iGuessed ? guesserWon : !guesserWon;
  return { kind: iWon ? "win" : "lose", name: partnerName, task };
}

/** The ticket sentence, in the viewer's language ("" when there is no bet). */
export function betLine(outcome: BetOutcome, t: (key: string) => string): string {
  if (outcome.kind === "none") return "";
  return t(`bet.line.${outcome.kind}`).replace("{name}", outcome.name).replace("{task}", outcome.task);
}
