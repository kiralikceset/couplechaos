# AI judge evaluation

Measures `server/aiJudge.ts` (score 0-100 + funny comment) on 36 fixed drawings so prompt changes can be compared with numbers.

## Dataset
`dataset.json` + `images/*.png`: 12 words x 3 quality levels (good / so-so / terrible), 768x576 white strokes on `#0a0a0a`
(same look and max side as the app's `getImageData`, but PNG). Locales: 18 tr, 6 each en/de/es.
Regenerate (deterministic, seeded): `npx tsx evals/judge/generate.ts`. Strokes live in `strokes.ts`, bands in `words.ts`
(good 60-100, so-so 25-75, terrible 1-35).

## Run
- Offline proof of the pipeline: `pnpm eval:judge --dry` (code graders on `fixture.json`, writes nothing).
- Real: `GEMINI_API_KEY=... pnpm eval:judge` or `ANTHROPIC_API_KEY=... AI_PROVIDER=anthropic pnpm eval:judge`.
  Flags: `--runs=2 --concurrency=3 --limit=N`. `AI_TIMEOUT_MS` defaults to 20000 here. Results: `results/<timestamp>.json`, `results/summary.md`.
- If `ANTHROPIC_API_KEY` is set, the LLM grader (`claude-haiku-5-5`) also scores every comment.
- CI: Actions > "Judge eval" > Run workflow (pick provider). Results are pushed to the `eval-results` branch (`summary.md` + json).
  Repo secrets: `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`.

## Metrics (suggested targets)
| Metric | Meaning | Target |
|---|---|---|
| Valid score rate | judge returned a score 1-100 | >= 95% |
| Band hit rate | score inside the expected band for its quality | >= 80% |
| Spearman | rank correlation of quality (1-3) with score | >= 0.70 |
| Mean score per quality | sanity of the spread | ~85 / ~50 / ~12 |
| Comment length ok | 12-300 chars (prompt asks <=180) | >= 95% |
| Language ok | stopword/special-letter heuristic matches locale (rough) | >= 95% |
| Guess leaks the word | `guess` reveals the secret word (`hintRevealsWord`); prompt forbids it | <= 5% |
| Distinct 3-grams | share of unique word trigrams per locale (variety) | >= 0.90 |
| Duplicate comments | identical comments across the set | <= 3% |
| LLM funny / natural / kind | rubric 1-5 means | >= 3.5 / 3.8 / 4.8 |

Notes: the language check is a heuristic, treat misses as hints. Runs are noisy (N=2); compare means across several runs before concluding.
Each real run makes about 144 judge calls (2 calls each) plus up to 72 grader calls.
