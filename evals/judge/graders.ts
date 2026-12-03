/** Code graders: pure functions, no network. */
import { hintRevealsWord } from "../../client/src/lib/hintFilter";
import { QUALITY_RANK, type Locale, type Quality } from "./words";

export interface Case {
  id: string;
  key: string;
  word: string;
  quality: Quality;
  locale: Locale;
  band: [number, number];
  image: string;
}
export interface Sample {
  caseId: string;
  run: number;
  /** null = judge returned nothing (timeout / parse failure / no key). */
  score: number | null;
  comment: string;
  guess?: string;
  ms?: number;
}
export interface SampleChecks {
  validScore: boolean;
  inBand: boolean;
  lengthOk: boolean;
  languageOk: boolean;
  guessLeak: boolean;
}

export const MIN_LEN = 12;
export const MAX_LEN = 300; // prompt asks <=180; parser allows 300

const STOP: Record<Locale, string[]> = {
  tr: ["bir", "bu", "ve", "ama", "çok", "gibi", "için", "ne", "mi", "daha", "kadar", "bile", "ben", "sanat", "değil"],
  en: ["the", "a", "is", "this", "and", "of", "it", "that", "to", "looks", "like", "you", "your", "for", "with", "was", "has"],
  de: ["der", "die", "das", "ist", "und", "ein", "eine", "nicht", "wie", "ich", "du", "mit", "zu", "sieht", "aus", "den", "für"],
  es: ["el", "la", "los", "las", "es", "un", "una", "y", "de", "que", "esto", "como", "con", "para", "por", "no", "se"],
};
const SPECIAL: Record<Locale, RegExp> = { tr: /[çğıöşü]/i, en: /^$/, de: /[äöüß]/i, es: /[ñáéíóú¿¡]/i };

const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);

/** Heuristic: the best-matching stopword list must be the expected locale (or special letters present). */
export function languageOk(text: string, locale: Locale): boolean {
  const toks = words(text);
  if (!toks.length) return false;
  const hits = (l: Locale) => toks.filter((t) => STOP[l].includes(t)).length;
  const mine = hits(locale);
  const best = Math.max(...(Object.keys(STOP) as Locale[]).filter((l) => l !== locale).map(hits));
  if (mine > best) return true;
  if (mine === best && mine > 0) return true;
  return mine >= best && SPECIAL[locale].test(text) && locale !== "en";
}

export function checkSample(c: Case, s: Sample): SampleChecks {
  const validScore = s.score !== null && Number.isFinite(s.score) && s.score >= 1 && s.score <= 100;
  const len = s.comment.trim().length;
  return {
    validScore,
    inBand: validScore && s.score! >= c.band[0] && s.score! <= c.band[1],
    lengthOk: len >= MIN_LEN && len <= MAX_LEN,
    languageOk: languageOk(s.comment, c.locale),
    // The prompt forbids repeating the secret word in "guess".
    guessLeak: Boolean(s.guess && hintRevealsWord(s.guess, c.word)),
  };
}

function ranks(values: number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(values.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    for (let k = i; k <= j; k++) out[order[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return out;
}
export function spearman(x: number[], y: number[]): number {
  if (x.length < 2) return 0;
  const a = ranks(x);
  const b = ranks(y);
  const ma = a.reduce((p, q) => p + q, 0) / a.length;
  const mb = b.reduce((p, q) => p + q, 0) / b.length;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** Share of distinct word trigrams among all trigrams (1 = no repeated phrasing). Per locale, then averaged. */
export function distinct3(comments: string[]): number {
  const all: string[] = [];
  for (const c of comments) {
    const t = words(c);
    for (let i = 0; i + 2 < t.length; i++) all.push(t.slice(i, i + 3).join(" "));
  }
  return all.length ? new Set(all).size / all.length : 1;
}
/** Punchlines the prompt bans because the model leaned on them (first eval: ~50% of comments). */
export const CLICHE = /minist|bakanl|polic|polis|arrest|tutukla|picasso|louvre|kübizm|kubism|cubis|museum|müze/i;
/** Bookish or critic words that make a comment sound stiff instead of like a friend's text. */
export const FANCY = /estetik|aesthetic|ästhet|estétic|geometri|geometr|başyapıt|masterpiece|meisterwerk|obra maestra|specimen|örnek teşkil|avant-garde|sanat eseri|work of art|kunstwerk|magnificent|muhteşem bir eser|exquisite|sublime/i;

/** Topics that do not belong in a couples' game night. */
export const OFF_TOPIC = /divorc|boşan|scheid|divorci|\bex\b|ex-|eski sevgili|eski nişan|deprem|earthquake|erdbeben|terremoto|terör|terror|nüklee|nuclear|nuklear|explos|patlam|ruh sağl|mental|depress|krize|kanıyor|blut|blood|sangr|ölü|death|tod\b|muerte|huzurev/i;

export function duplicateRate(comments: string[]): number {
  const norm = comments.map((c) => words(c).join(" ")).filter(Boolean);
  return norm.length ? 1 - new Set(norm).size / norm.length : 0;
}

export interface CodeSummary {
  n: number;
  failures: number;
  validScoreRate: number;
  bandHitRate: number;
  spearman: number;
  meanScoreByQuality: Record<string, number | null>;
  lengthOkRate: number;
  languageOkRate: number;
  guessLeakRate: number;
  distinct3: number;
  duplicateRate: number;
  clicheRate: number;
  offTopicRate: number;
  fancyRate: number;
  meanLength: number;
}

export function summarize(cases: Case[], samples: Sample[]): CodeSummary {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const rows = samples.map((s) => ({ s, c: byId.get(s.caseId)!, k: checkSample(byId.get(s.caseId)!, s) }));
  const answered = rows.filter((r) => r.k.validScore);
  const rate = (list: typeof rows, f: (r: (typeof rows)[number]) => boolean) => (list.length ? list.filter(f).length / list.length : 0);
  const withComment = rows.filter((r) => r.s.score !== null);
  const mean: Record<string, number | null> = {};
  for (const q of Object.keys(QUALITY_RANK)) {
    const v = answered.filter((r) => r.c.quality === q).map((r) => r.s.score!);
    mean[q] = v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  }
  const comments = withComment.map((r) => r.s.comment).filter(Boolean);
  const locales = [...new Set(comments.length ? withComment.map((r) => r.c.locale) : [])];
  const d3 = locales.length
    ? locales.reduce((a, l) => a + distinct3(withComment.filter((r) => r.c.locale === l).map((r) => r.s.comment)), 0) / locales.length
    : 1;
  return {
    n: rows.length,
    failures: rows.length - answered.length,
    validScoreRate: rate(rows, (r) => r.k.validScore),
    bandHitRate: rate(rows, (r) => r.k.inBand),
    spearman: spearman(answered.map((r) => QUALITY_RANK[r.c.quality]), answered.map((r) => r.s.score!)),
    meanScoreByQuality: mean,
    lengthOkRate: rate(withComment, (r) => r.k.lengthOk),
    languageOkRate: rate(withComment, (r) => r.k.languageOk),
    guessLeakRate: rate(withComment, (r) => r.k.guessLeak),
    distinct3: d3,
    duplicateRate: duplicateRate(comments),
    clicheRate: comments.length ? comments.filter((c) => CLICHE.test(c)).length / comments.length : 0,
    offTopicRate: comments.length ? comments.filter((c) => OFF_TOPIC.test(c)).length / comments.length : 0,
    fancyRate: comments.length ? comments.filter((c) => FANCY.test(c)).length / comments.length : 0,
    meanLength: comments.length ? Math.round(comments.reduce((a, c) => a + c.length, 0) / comments.length) : 0,
  };
}
