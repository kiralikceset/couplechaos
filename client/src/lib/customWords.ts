/**
 * "Our words" (Premium): words only the two of you understand (inside jokes, places, pet names).
 * Kept on this phone; the host's list travels with the room so the partner sees the same words.
 */

import { foldText } from "./hintFilter";

export const CUSTOM_WORD_KEY = "cc_custom_words";
export const CUSTOM_WORD_MAX = 60;
export const CUSTOM_WORD_MIN_LEN = 2;
export const CUSTOM_WORD_MAX_LEN = 30;
/** Shown next to custom words (no picture exists for them). */
export const CUSTOM_WORD_EMOJI = "💭";

export type AddResult = "ok" | "short" | "long" | "duplicate" | "full" | "blocked";

/** Small family-friendly guard (App Store 12+): a short list of words that never go into a round. */
const BLOCKED = ["fuck", "shit", "bitch", "cunt", "porn", "sex", "nazi", "orospu", "amk", "siktir", "piç", "yarrak", "scheisse", "scheiße", "arschloch", "puta", "mierda", "joder"];

function blocked(word: string): boolean {
  const tokens = word.toLocaleLowerCase("tr").split(/[\s.,;:!?_\-/()"']+/).filter(Boolean).map(foldText);
  return BLOCKED.some((bad) => {
    const root = foldText(bad);
    return tokens.some((token) => token === root || (root.length >= 5 && token.includes(root)));
  });
}

/** Trim and collapse spaces. */
export function cleanCustomWord(raw: unknown): string {
  return String(raw ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();
}

function key(word: string): string {
  return word.toLocaleLowerCase("tr");
}

/** Cleans a whole list (storage, or a list from the network): valid, deduped, capped. */
export function sanitizeCustomWords(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const word = cleanCustomWord(raw);
    if (word.length < CUSTOM_WORD_MIN_LEN || word.length > CUSTOM_WORD_MAX_LEN || blocked(word)) continue;
    if (seen.has(key(word))) continue;
    seen.add(key(word));
    out.push(word);
    if (out.length >= CUSTOM_WORD_MAX) break;
  }
  return out;
}

export function getCustomWords(): string[] {
  try {
    return sanitizeCustomWords(JSON.parse(localStorage.getItem(CUSTOM_WORD_KEY) || "[]"));
  } catch {
    return [];
  }
}

function save(words: string[]): void {
  try { localStorage.setItem(CUSTOM_WORD_KEY, JSON.stringify(words)); } catch { /* storage full or blocked */ }
}

export function addCustomWord(raw: string): AddResult {
  const word = cleanCustomWord(raw);
  if (word.length < CUSTOM_WORD_MIN_LEN) return "short";
  if (word.length > CUSTOM_WORD_MAX_LEN) return "long";
  if (blocked(word)) return "blocked";
  const words = getCustomWords();
  if (words.some((item) => key(item) === key(word))) return "duplicate";
  if (words.length >= CUSTOM_WORD_MAX) return "full";
  save([...words, word]);
  return "ok";
}

export function removeCustomWord(word: string): void {
  save(getCustomWords().filter((item) => key(item) !== key(word)));
}
