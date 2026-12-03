/**
 * Judge evaluation runner.
 *   pnpm eval:judge            real run (needs GEMINI_API_KEY or ANTHROPIC_API_KEY, optional AI_PROVIDER)
 *   pnpm eval:judge --dry      code graders on fixture.json, no network
 * Flags: --runs=2 --concurrency=3 --limit=N --gap=ms (pause between calls, for free-tier rate limits) --retries=3
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { judgeDrawing, isAiJudgeEnabled } from "../../server/aiJudge";
import { checkSample, summarize, type Case, type Sample } from "./graders";
import { gradeComment, rubricPrompt, type Rubric } from "./llmGrader";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name: string, fallback: number) => Number(args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1]) || fallback;
const dry = args.includes("--dry");
const runs = flag("runs", 2);
const concurrency = Math.min(3, flag("concurrency", 3));
const gap = flag("gap", 0);
const retries = flag("retries", 3);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const limit = flag("limit", 0);

const cases: Case[] = JSON.parse(readFileSync(join(here, "dataset.json"), "utf8"));
const byId = new Map(cases.map((c) => [c.id, c]));

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) await fn(items[next++]); }));
}

async function collect(): Promise<Sample[]> {
  if (dry) return JSON.parse(readFileSync(join(here, "fixture.json"), "utf8"));
  if (!isAiJudgeEnabled()) {
    console.error("No usable provider: set GEMINI_API_KEY or ANTHROPIC_API_KEY (and AI_PROVIDER if both), or use --dry.");
    process.exit(1);
  }
  process.env.AI_TIMEOUT_MS ||= "20000";
  const jobs = (limit ? cases.slice(0, limit) : cases).flatMap((c) => Array.from({ length: runs }, (_, run) => ({ c, run })));
  const out: Sample[] = [];
  let done = 0;
  await pool(jobs, concurrency, async ({ c, run }) => {
    const t0 = Date.now();
    const imageData = `data:image/png;base64,${readFileSync(join(here, c.image)).toString("base64")}`;
    let r = await judgeDrawing({ imageData, word: c.word, locale: c.locale, mode: "classic" }).catch(() => null);
    // A rate-limited call comes back without a score: wait and try again, longer each time.
    for (let attempt = 1; attempt <= retries && (!r || typeof r.score !== "number"); attempt++) {
      await sleep(20000 * attempt);
      r = await judgeDrawing({ imageData, word: c.word, locale: c.locale, mode: "classic" }).catch(() => null);
    }
    if (gap) await sleep(gap);
    out.push({ caseId: c.id, run, score: r ? r.score : null, comment: r?.comment || "", guess: r?.guess, ms: Date.now() - t0 });
    process.stdout.write(`\r${++done}/${jobs.length}`);
  });
  console.log();
  return out.sort((a, b) => a.caseId.localeCompare(b.caseId) || a.run - b.run);
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const mean = (v: number[]) => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null);

async function main() {
  const samples = await collect();
  const summary = summarize(cases, samples);

  const graded: Array<{ s: Sample; r: Rubric }> = [];
  const llmOn = !dry ? Boolean(process.env.ANTHROPIC_API_KEY?.trim()) : false;
  if (llmOn) {
    const todo = samples.filter((s) => s.score !== null && s.comment);
    await pool(todo, concurrency, async (s) => {
      const c = byId.get(s.caseId)!;
      const r = await gradeComment(rubricPrompt(c.word, c.locale, c.quality, s.comment));
      if (r) graded.push({ s, r });
    });
  }
  const llm = graded.length
    ? { n: graded.length, funny: mean(graded.map((g) => g.r.funny)), natural: mean(graded.map((g) => g.r.natural)), kind: mean(graded.map((g) => g.r.kind)) }
    : null;
  const worst = [...graded].sort((a, b) => a.r.funny + a.r.natural + a.r.kind * 2 - (b.r.funny + b.r.natural + b.r.kind * 2)).slice(0, 5);

  const L: string[] = [];
  L.push(`# Judge eval ${dry ? "(DRY RUN on fixture)" : ""}`, "");
  L.push(`Samples: ${summary.n}, failures (no score): ${summary.failures}`, "");
  L.push("| Metric | Value | Target |", "|---|---|---|");
  L.push(`| Valid score rate | ${pct(summary.validScoreRate)} | >= 95% |`);
  L.push(`| Band hit rate | ${pct(summary.bandHitRate)} | >= 80% |`);
  L.push(`| Spearman (quality vs score) | ${summary.spearman.toFixed(2)} | >= 0.70 |`);
  L.push(`| Mean score good / so-so / terrible | ${["good", "so-so", "terrible"].map((q) => summary.meanScoreByQuality[q] ?? "-").join(" / ")} | ~85 / ~50 / ~12 |`);
  L.push(`| Comment length ok | ${pct(summary.lengthOkRate)} | >= 95% |`);
  L.push(`| Language ok (heuristic) | ${pct(summary.languageOkRate)} | >= 95% |`);
  L.push(`| Guess leaks the word | ${pct(summary.guessLeakRate)} | <= 5% |`);
  L.push(`| Clichés (ministry, police, Picasso…) | ${pct(summary.clicheRate)} | <= 5% |`);
  L.push(`| Bookish/critic words | ${pct(summary.fancyRate)} | <= 5% |`);
  L.push(`| Mean comment length (chars) | ${summary.meanLength} | 50–110 |`);
  L.push(`| Off-topic for couples (divorce, disaster…) | ${pct(summary.offTopicRate)} | 0% |`);
  L.push(`| Distinct 3-grams | ${summary.distinct3.toFixed(2)} | >= 0.90 |`);
  L.push(`| Exact duplicate comments | ${pct(summary.duplicateRate)} | <= 3% |`);
  if (llm) L.push(`| LLM funny / natural / kind (1-5, n=${llm.n}) | ${llm.funny} / ${llm.natural} / ${llm.kind} | >= 3.5 / 3.8 / 4.8 |`);
  else L.push("| LLM funny / natural / kind | skipped (no ANTHROPIC_API_KEY or dry run) | |");
  L.push("");
  if (worst.length) {
    L.push("## 5 worst comments (LLM grader)", "");
    for (const { s, r } of worst) L.push(`- ${s.caseId} [${byId.get(s.caseId)!.locale}] f${r.funny}/n${r.natural}/k${r.kind}: "${s.comment}" - ${r.reason}`);
    L.push("");
  }
  const flagged = samples.filter((s) => { const k = checkSample(byId.get(s.caseId)!, s); return !k.validScore || !k.lengthOk || !k.languageOk || k.guessLeak; });
  if (flagged.length) {
    L.push("## Code-check failures", "");
    for (const s of flagged.slice(0, 15)) {
      const k = checkSample(byId.get(s.caseId)!, s);
      const why = Object.entries(k).filter(([n, v]) => (n === "guessLeak" ? v : !v) && n !== "inBand").map(([n]) => n);
      L.push(`- ${s.caseId}#${s.run} score=${s.score}: ${why.join(", ")} "${s.comment.slice(0, 100)}"`);
    }
    L.push("");
  }
  const md = L.join("\n");
  console.log(md);

  if (!dry) {
    const dir = join(here, "results");
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    writeFileSync(join(dir, `${stamp}.json`), JSON.stringify({ provider: process.env.AI_PROVIDER || "auto", runs, summary, llm, samples, graded: graded.map((g) => ({ caseId: g.s.caseId, run: g.s.run, ...g.r })) }, null, 1));
    writeFileSync(join(dir, "summary.md"), md);
    writeFileSync(join(here, "summary.md"), md);
  }
}
main();
