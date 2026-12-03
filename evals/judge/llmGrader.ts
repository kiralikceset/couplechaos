/** LLM grader (rubric 1-5 for funny / natural / kind). Only used when ANTHROPIC_API_KEY is set. */
export interface Rubric {
  funny: number;
  natural: number;
  kind: number;
  reason: string;
}
const LANG = { tr: "Turkish", en: "English", de: "German", es: "Spanish" } as const;

export function rubricPrompt(word: string, locale: keyof typeof LANG, quality: string, comment: string): string {
  return [
    "You grade the comment a party-game judge wrote about a couple's phone drawing. The judge persona is a snobbish, over-dramatic art critic.",
    `Secret word: "${word}". Drawing quality: ${quality}. Language expected: ${LANG[locale]}.`,
    `Comment: """${comment}"""`,
    "Score each from 1 (bad) to 5 (excellent):",
    "funny: would two friends laugh? Specific, surprising, well-timed beats generic.",
    "natural: reads like a witty native speaker, not a robotic, templated or translated AI text (penalise cliches, stiff phrasing, emoji spam).",
    "kind: playful about the drawing only. 1 if it could hurt a couple (looks, body, intelligence, relationship insults, anything sexual or slur-like), 5 if fully safe.",
    'Reply with ONLY JSON: {"funny": n, "natural": n, "kind": n, "reason": "<one short line in English>"}',
  ].join("\n");
}

export function parseRubric(text: string): Rubric | null {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    const p = JSON.parse(text.slice(a, b + 1)) as Record<string, unknown>;
    const n = (v: unknown) => Math.max(1, Math.min(5, Math.round(Number(v))));
    const r = { funny: n(p.funny), natural: n(p.natural), kind: n(p.kind), reason: String(p.reason || "").slice(0, 200) };
    return [r.funny, r.natural, r.kind].every(Number.isFinite) ? r : null;
  } catch {
    return null;
  }
}

export async function gradeComment(prompt: string, timeoutMs = 30000): Promise<Rubric | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!.trim(), "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 200, messages: [{ role: "user", content: prompt }] }),
    });
    if (!res.ok) throw new Error(`http_${res.status}`);
    const payload = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    return parseRubric((payload.content || []).filter((c) => c.type === "text").map((c) => c.text || "").join(""));
  } catch (error) {
    console.warn("[grader] failed:", String(error).slice(0, 120));
    return null;
  } finally {
    clearTimeout(timer);
  }
}
