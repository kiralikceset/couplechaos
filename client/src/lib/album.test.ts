import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
  clear: () => storage.clear(),
});

import {
  FREE_ALBUM_LIMIT,
  PREMIUM_ALBUM_LIMIT,
  addToAlbum,
  hiddenAlbumCount,
  buildRecap,
  loadAlbum,
  localBackend,
  migrateLegacy,
  setAlbumBackend,
  trimAlbum,
  worstDrawings,
  type AlbumBackend,
  type AlbumEntry,
} from "./album";
import { isPeakPaywallMoment } from "./premium";

const entry = (n: number, score = 50, extra: Partial<AlbumEntry> = {}): AlbumEntry => ({
  id: String(n), ts: n, partner: "P", word: `w${n}`, score, imageData: "data:image/jpeg;base64,x", ...extra,
});

function memoryBackend(kind: "idb" | "local" = "idb"): AlbumBackend & { data: AlbumEntry[] } {
  const backend = {
    kind,
    data: [] as AlbumEntry[],
    async read() { return backend.data; },
    async write(entries: AlbumEntry[]) { backend.data = entries; },
  };
  return backend;
}

beforeEach(() => { storage.clear(); setAlbumBackend(null); });

describe("album limits", () => {
  it("keeps 20 for free and 300 for Premium", () => {
    const many = Array.from({ length: 400 }, (_, i) => entry(i));
    expect(trimAlbum(many, false)).toHaveLength(FREE_ALBUM_LIMIT);
    expect(trimAlbum(many, true)).toHaveLength(PREMIUM_ALBUM_LIMIT);
  });

  it("addToAlbum keeps drawings beyond the free view, newest first, capped at the Premium limit", async () => {
    const backend = memoryBackend("local");
    setAlbumBackend(backend);
    for (let i = 1; i <= 25; i += 1) await addToAlbum(entry(i), false);
    expect(backend.data).toHaveLength(25);
    expect(backend.data[0].id).toBe("25");
    expect(await loadAlbum(false)).toHaveLength(20);
    expect(await hiddenAlbumCount(false)).toBe(5);
    expect(await hiddenAlbumCount(true)).toBe(0);
    for (let i = 26; i <= 330; i += 1) await addToAlbum(entry(i), true);
    expect(backend.data).toHaveLength(300);
    expect((await loadAlbum(false))).toHaveLength(20);
  });

  it("the localStorage backend uses the old history key", async () => {
    const backend = localBackend();
    await backend.write([entry(1)]);
    expect(JSON.parse(storage.get("cc_game_history")!)).toHaveLength(1);
    expect((await backend.read())[0].word).toBe("w1");
  });
});

describe("migration", () => {
  it("moves cc_game_history into the new store once", async () => {
    storage.set("cc_game_history", JSON.stringify([entry(2), entry(1)]));
    const backend = memoryBackend("idb");
    await migrateLegacy(backend);
    expect(backend.data.map((item) => item.id)).toEqual(["2", "1"]);
    expect(storage.has("cc_game_history")).toBe(false);
    // A second run never duplicates or resurrects anything.
    storage.set("cc_game_history", JSON.stringify([entry(9)]));
    await migrateLegacy(backend);
    expect(backend.data).toHaveLength(2);
  });
});

describe("premium extras", () => {
  it("picks the 5 lowest scores", () => {
    const list = [90, 10, 50, 5, 70, 20, 30].map((score, i) => entry(i, score));
    expect(worstDrawings(list).map((item) => item.score)).toEqual([5, 10, 20, 30, 50]);
  });

  it("builds the recap", () => {
    const recap = buildRecap([entry(1, 80, { category: "food" }), entry(2, 20, { category: "food" }), entry(3, 50, { category: "love" })]);
    expect(recap).toMatchObject({ games: 3, average: 50, topCategory: "food" });
    expect(recap.best?.score).toBe(80);
    expect(recap.worst?.score).toBe(20);
    expect(buildRecap([]).games).toBe(0);
  });
});

describe("peak paywall moment", () => {
  it("only fires on the last free game for a free player when purchases are on", () => {
    expect(isPeakPaywallMoment(0, false, true)).toBe(true);
    expect(isPeakPaywallMoment(1, false, true)).toBe(false);
    expect(isPeakPaywallMoment(0, true, true)).toBe(false);
    expect(isPeakPaywallMoment(0, false, false)).toBe(false);
    expect(isPeakPaywallMoment(Infinity, false, true)).toBe(false);
  });
});
