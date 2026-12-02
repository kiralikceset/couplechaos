/**
 * Memories album: the finished drawings, with word, score, date and partner.
 *
 * Free keeps the last 20 (as before), Premium up to 300. Storage is IndexedDB when it exists
 * (localStorage is too small for 300 drawings) and falls back to localStorage under the old
 * `cc_game_history` key. Existing history is moved over once.
 */

export const FREE_ALBUM_LIMIT = 20;
export const PREMIUM_ALBUM_LIMIT = 300;
export const WORST_COUNT = 5;

const LEGACY_KEY = "cc_game_history";
const MIGRATED_KEY = "cc_album_migrated";
const DB_NAME = "cc_album";
const STORE = "kv";
const RECORD = "entries";

export interface AlbumEntry {
  id: string;
  mode?: string;
  partner: string;
  word: string;
  score: number;
  emoji?: string;
  guessCorrect?: boolean;
  /** Theme id the round was played in, when known. */
  category?: string;
  /** Milliseconds since 1970. Older entries only have the id (also a timestamp). */
  ts?: number;
  /** Legacy display date, kept for old entries. */
  date?: string;
  /** Small JPEG thumbnail as a data URL (may be empty). */
  imageData: string;
}

export function albumLimit(premium: boolean): number {
  return premium ? PREMIUM_ALBUM_LIMIT : FREE_ALBUM_LIMIT;
}

/** Newest first, capped to the plan's limit. Pure. */
export function trimAlbum(entries: AlbumEntry[], premium: boolean): AlbumEntry[] {
  return entries.slice(0, albumLimit(premium));
}

export function entryTime(entry: AlbumEntry): number {
  if (typeof entry.ts === "number" && Number.isFinite(entry.ts)) return entry.ts;
  const fromId = Number(entry.id);
  return Number.isFinite(fromId) ? fromId : 0;
}

function sanitize(value: unknown): AlbumEntry[] {
  if (!Array.isArray(value)) return [];
  const result: AlbumEntry[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.word !== "string" || !item.word) continue;
    const score = Number(item.score);
    result.push({
      id: String(item.id ?? `${result.length}-${item.word}`),
      mode: typeof item.mode === "string" ? item.mode : undefined,
      partner: typeof item.partner === "string" ? item.partner : "",
      word: item.word,
      score: Number.isFinite(score) ? score : 0,
      emoji: typeof item.emoji === "string" ? item.emoji : "",
      guessCorrect: typeof item.guessCorrect === "boolean" ? item.guessCorrect : undefined,
      category: typeof item.category === "string" ? item.category : undefined,
      ts: typeof item.ts === "number" ? item.ts : undefined,
      date: typeof item.date === "string" ? item.date : undefined,
      imageData: typeof item.imageData === "string" ? item.imageData : "",
    });
  }
  return result;
}

// ── Backends ──────────────────────────────────────────────────────────────
export interface AlbumBackend {
  kind: "idb" | "local";
  read(): Promise<AlbumEntry[]>;
  write(entries: AlbumEntry[]): Promise<void>;
}

export function localBackend(): AlbumBackend {
  return {
    kind: "local",
    async read() {
      try {
        return sanitize(JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]"));
      } catch {
        return [];
      }
    },
    async write(entries) {
      // localStorage is small: drop the oldest drawings until it fits, last resort without pictures.
      let list = entries;
      while (list.length) {
        try {
          localStorage.setItem(LEGACY_KEY, JSON.stringify(list));
          return;
        } catch {
          if (list.length <= 5) break;
          list = list.slice(0, Math.floor(list.length * 0.75));
        }
      }
      try {
        localStorage.setItem(LEGACY_KEY, JSON.stringify(entries.slice(0, 5).map((item) => ({ ...item, imageData: "" }))));
      } catch {
        // The album is optional; a finished round must still reach its result.
      }
    },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function idbBackend(db: IDBDatabase): AlbumBackend {
  return {
    kind: "idb",
    read: () =>
      new Promise((resolve) => {
        try {
          const request = db.transaction(STORE, "readonly").objectStore(STORE).get(RECORD);
          request.onsuccess = () => resolve(sanitize(request.result));
          request.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      }),
    write: (entries) =>
      new Promise((resolve, reject) => {
        try {
          const transaction = db.transaction(STORE, "readwrite");
          transaction.objectStore(STORE).put(entries, RECORD);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
          transaction.onabort = () => reject(transaction.error);
        } catch (error) {
          reject(error);
        }
      }),
  };
}

let backendPromise: Promise<AlbumBackend> | null = null;

async function chooseBackend(): Promise<AlbumBackend> {
  if (typeof indexedDB !== "undefined") {
    try {
      return idbBackend(await openDb());
    } catch {
      /* private mode / blocked: fall back */
    }
  }
  return localBackend();
}

function getBackend(): Promise<AlbumBackend> {
  if (!backendPromise) backendPromise = chooseBackend().then((backend) => migrateLegacy(backend));
  return backendPromise;
}

/** Test hook: use a given backend (and run the migration on it). */
export function setAlbumBackend(backend: AlbumBackend | null): void {
  backendPromise = backend ? migrateLegacy(backend).then(() => backend) : null;
}

/** Moves the old localStorage history into IndexedDB, once. Returns the backend. */
export async function migrateLegacy(backend: AlbumBackend): Promise<AlbumBackend> {
  if (backend.kind !== "idb") return backend;
  try {
    if (localStorage.getItem(MIGRATED_KEY)) return backend;
    const legacy = sanitize(JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]"));
    if (legacy.length) {
      const existing = await backend.read();
      const known = new Set(existing.map((item) => item.id));
      const merged = [...existing, ...legacy.filter((item) => !known.has(item.id))].sort((a, b) => entryTime(b) - entryTime(a));
      await backend.write(merged.slice(0, PREMIUM_ALBUM_LIMIT));
    }
    localStorage.setItem(MIGRATED_KEY, "1");
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* try again next launch; the old data is still where it was */
  }
  return backend;
}

/** Forget every saved drawing (account deletion). Never throws. */
export async function resetAlbum(): Promise<void> {
  backendPromise = null;
  try {
    if (typeof indexedDB !== "undefined") {
      await new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase(DB_NAME);
        request.onsuccess = request.onerror = request.onblocked = () => resolve();
      });
    }
  } catch {
    /* ignore */
  }
}

// ── Public API ────────────────────────────────────────────────────────────
/** All saved drawings, newest first (capped to what the plan keeps). */
export async function loadAlbum(premium: boolean): Promise<AlbumEntry[]> {
  const backend = await getBackend();
  return trimAlbum(await backend.read(), premium);
}

/**
 * Stores up to PREMIUM_ALBUM_LIMIT for everyone and only *shows* the plan's share (loadAlbum),
 * so a lapsed or future subscriber never loses drawings. The localStorage fallback still sheds
 * the oldest entries on its own when the quota is hit.
 */
export async function addToAlbum(entry: AlbumEntry, _premium?: boolean): Promise<void> {
  const backend = await getBackend();
  const entries = await backend.read();
  await backend.write(trimAlbum([entry, ...entries.filter((item) => item.id !== entry.id)], true)).catch(() => undefined);
}

/** How many saved drawings the current plan hides (shown as a Premium hint). */
export async function hiddenAlbumCount(premium: boolean): Promise<number> {
  if (premium) return 0;
  const backend = await getBackend();
  return Math.max(0, (await backend.read()).length - FREE_ALBUM_LIMIT);
}

// ── Premium extras (pure) ─────────────────────────────────────────────────
/** The lowest-scoring drawings (with a picture), worst first. */
export function worstDrawings(entries: AlbumEntry[], count = WORST_COUNT): AlbumEntry[] {
  return entries
    .filter((entry) => entry.imageData)
    .sort((a, b) => a.score - b.score || entryTime(b) - entryTime(a))
    .slice(0, count);
}

export interface Recap {
  games: number;
  average: number;
  best: AlbumEntry | null;
  worst: AlbumEntry | null;
  topCategory: string | null;
}

export function buildRecap(entries: AlbumEntry[]): Recap {
  if (!entries.length) return { games: 0, average: 0, best: null, worst: null, topCategory: null };
  let best = entries[0];
  let worst = entries[0];
  let sum = 0;
  const categories = new Map<string, number>();
  for (const entry of entries) {
    sum += entry.score;
    if (entry.score > best.score) best = entry;
    if (entry.score < worst.score) worst = entry;
    if (entry.category) categories.set(entry.category, (categories.get(entry.category) || 0) + 1);
  }
  let topCategory: string | null = null;
  let topCount = 0;
  for (const [id, count] of Array.from(categories.entries())) {
    if (count > topCount) {
      topCount = count;
      topCategory = id;
    }
  }
  return { games: entries.length, average: Math.round(sum / entries.length), best, worst, topCategory };
}
