// "Notify me at launch" email waitlist: POST /api/waitlist, GET /api/waitlist/count (admin only).
import express, { Router, type Request, type Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

type Entry = { email: string; at: string; lang: string; source: string };

export type WaitlistOptions = {
  file?: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  env?: Record<string, string | undefined>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LANGS = new Set(["tr", "en", "de", "es"]);
const HOUR = 3_600_000;
const PER_IP = 5;

export function normalizeWaitlistEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}***@${domain}`;
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function cleanTag(value: unknown, fallback: string): string {
  return typeof value === "string" && /^[a-z0-9_-]{1,32}$/i.test(value) ? value.toLowerCase() : fallback;
}

export function createWaitlist(options: WaitlistOptions = {}) {
  const env = options.env ?? process.env;
  const file = options.file ?? path.join(env.DATA_DIR || path.join(process.cwd(), ".data"), "waitlist.json");
  const doFetch = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;

  let entries: Entry[] = [];
  try {
    const stored = JSON.parse(readFileSync(file, "utf8"));
    if (Array.isArray(stored)) entries = stored.filter((e) => e && typeof e.email === "string");
  } catch { /* first run */ }
  const known = new Set(entries.map((e) => e.email));

  function save() {
    try {
      mkdirSync(path.dirname(file), { recursive: true });
      const tmp = `${file}.tmp`;
      writeFileSync(tmp, JSON.stringify(entries));
      renameSync(tmp, file);
    } catch (error) {
      console.warn("[waitlist] could not save file:", (error as Error).message);
    }
  }

  const ipHits = new Map<string, number[]>();
  let globalHits: number[] = [];
  function allow(ip: string): boolean {
    const t = now();
    const cap = Number(env.WAITLIST_HOURLY_CAP) > 0 ? Number(env.WAITLIST_HOURLY_CAP) : 300;
    globalHits = globalHits.filter((h) => t - h < HOUR);
    const mine = (ipHits.get(ip) ?? []).filter((h) => t - h < HOUR);
    if (ipHits.size > 5000) ipHits.forEach((hits, key) => { if (!hits.some((h: number) => t - h < HOUR)) ipHits.delete(key); });
    if (mine.length >= PER_IP || globalHits.length >= cap || (!ipHits.has(ip) && ipHits.size >= 20000)) {
      if (mine.length > 0) ipHits.set(ip, mine);
      else ipHits.delete(ip);
      return false;
    }
    mine.push(t);
    globalHits.push(t);
    ipHits.set(ip, mine);
    return true;
  }

  async function addToBrevo(email: string, lang: string, source: string) {
    const key = env.BREVO_API_KEY;
    const listId = Number(env.BREVO_WAITLIST_LIST_ID);
    if (!key || !Number.isInteger(listId) || listId <= 0) return;
    try {
      const res = await doFetch("https://api.brevo.com/v3/contacts", {
        method: "POST",
        headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email, updateEnabled: true, listIds: [listId], attributes: { LANGUAGE: lang, SOURCE: source } }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) console.warn(`[waitlist] Brevo ${res.status} for ${maskEmail(email)}`);
    } catch (error) {
      console.warn(`[waitlist] Brevo failed for ${maskEmail(email)}:`, (error as Error).message);
    }
  }

  const router = Router();

  router.post("/api/waitlist", express.json({ limit: "2kb" }), async (request: Request, response: Response) => {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const email = normalizeWaitlistEmail(body.email);
    if (!email) {
      response.status(400).json({ error: "INVALID_EMAIL" });
      return;
    }
    if (!allow(request.ip || "unknown")) {
      response.status(429).json({ error: "RATE_LIMITED" });
      return;
    }
    const lang = typeof body.lang === "string" && LANGS.has(body.lang) ? body.lang : "en";
    const source = cleanTag(body.source, "site");
    const max = Number(env.WAITLIST_MAX) > 0 ? Number(env.WAITLIST_MAX) : 50000;
    if (!known.has(email) && entries.length < max) {
      known.add(email);
      entries.push({ email, at: new Date(now()).toISOString(), lang, source });
      save();
      console.log(`[waitlist] added ${maskEmail(email)}`);
    }
    await addToBrevo(email, lang, source);
    response.json({ ok: true });
  });

  router.get("/api/waitlist/count", (request: Request, response: Response) => {
    const expected = env.WAITLIST_ADMIN_TOKEN;
    if (!expected) {
      response.status(404).json({ error: "NOT_FOUND" });
      return;
    }
    const given = request.header("x-admin-token") || "";
    if (!safeEqual(given, expected)) {
      response.status(401).json({ error: "UNAUTHORIZED" });
      return;
    }
    response.json({ count: entries.length });
  });

  return router;
}
