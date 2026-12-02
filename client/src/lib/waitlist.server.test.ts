import { afterEach, describe, expect, it, vi } from "vitest";
import express from "express";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createWaitlist, maskEmail } from "../../../server/waitlist";

const servers: Server[] = [];
afterEach(() => { servers.splice(0).forEach((s) => s.close()); });

async function setup(env: Record<string, string> = {}) {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "waitlist-")), "waitlist.json");
  const fetchImpl = vi.fn(async () => new Response("{}", { status: 201 }));
  const app = express();
  app.use(createWaitlist({ file, env, fetchImpl: fetchImpl as unknown as typeof fetch }));
  const server = await new Promise<Server>((resolve) => { const s = app.listen(0, () => resolve(s)); });
  servers.push(server);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (body: unknown) => fetch(`${base}/api/waitlist`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const count = (token?: string) => fetch(`${base}/api/waitlist/count`, { headers: token ? { "x-admin-token": token } : {} });
  return { file, fetchImpl, post, count };
}

describe("waitlist", () => {
  it("adds a new email, lowercased", async () => {
    const { post, file } = await setup();
    const res = await post({ email: "  Ada@Example.COM ", lang: "de", source: "hero" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const stored = JSON.parse(readFileSync(file, "utf8"));
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ email: "ada@example.com", lang: "de", source: "hero" });
    expect(typeof stored[0].at).toBe("string");
  });

  it("answers ok for a duplicate without storing it twice", async () => {
    const { post, file } = await setup();
    await post({ email: "a@b.co" });
    const res = await post({ email: "A@B.co" });
    expect(res.status).toBe(200);
    expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(1);
  });

  it("stops storing at WAITLIST_MAX but still answers ok", async () => {
    const { post, file } = await setup({ WAITLIST_MAX: "2" });
    for (const email of ["a@b.co", "c@d.co", "e@f.co"]) expect((await post({ email })).status).toBe(200);
    expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(2);
  });

  it("rejects invalid emails with 400", async () => {
    const { post } = await setup();
    for (const email of ["nope", "", 42, null, `${"a".repeat(250)}@b.co`]) {
      expect((await post({ email })).status).toBe(400);
    }
  });

  it("rate limits per IP (429 on the 6th) and by the global cap", async () => {
    const { post } = await setup();
    for (let i = 0; i < 5; i++) expect((await post({ email: `u${i}@b.co` })).status).toBe(200);
    expect((await post({ email: "u9@b.co" })).status).toBe(429);
    const capped = await setup({ WAITLIST_HOURLY_CAP: "2" });
    await capped.post({ email: "a@b.co" });
    await capped.post({ email: "b@b.co" });
    expect((await capped.post({ email: "c@b.co" })).status).toBe(429);
  });

  it("count needs the admin token, and is hidden when none is configured", async () => {
    const off = await setup();
    expect((await off.count("x")).status).toBe(404);
    const on = await setup({ WAITLIST_ADMIN_TOKEN: "secret" });
    await on.post({ email: "a@b.co" });
    expect((await on.count()).status).toBe(401);
    expect((await on.count("wrong")).status).toBe(401);
    const ok = await on.count("secret");
    expect(await ok.json()).toEqual({ count: 1 });
  });

  it("does not call Brevo without its env, and calls it with it", async () => {
    const off = await setup();
    await off.post({ email: "a@b.co" });
    expect(off.fetchImpl).not.toHaveBeenCalled();
    const on = await setup({ BREVO_API_KEY: "k", BREVO_WAITLIST_LIST_ID: "7" });
    await on.post({ email: "a@b.co", lang: "es" });
    expect(on.fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = on.fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.brevo.com/v3/contacts");
    expect(JSON.parse(init.body as string)).toMatchObject({ email: "a@b.co", updateEnabled: true, listIds: [7], attributes: { LANGUAGE: "es" } });
  });

  it("still stores locally when Brevo fails", async () => {
    const { file, fetchImpl, post } = await setup({ BREVO_API_KEY: "k", BREVO_WAITLIST_LIST_ID: "7" });
    fetchImpl.mockRejectedValueOnce(new Error("down"));
    expect((await post({ email: "a@b.co" })).status).toBe(200);
    expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(1);
  });

  it("masks emails for logs", () => {
    expect(maskEmail("ada@example.com")).toBe("a***@example.com");
  });
});
