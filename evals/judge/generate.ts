/**
 * Deterministic dataset generator: `tsx evals/judge/generate.ts`.
 * Renders hand-authored strokes (strokes.ts) with seeded wobble into 768x576 PNGs
 * (white strokes on the app's #0a0a0a canvas, max side 768 like DrawingCanvas.getImageData).
 * No dependencies: a tiny rasteriser plus a PNG encoder on node:zlib.
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DRAWINGS, type Pt, type Stroke } from "./strokes";
import { WORDS, BANDS, type Locale, type Quality } from "./words";

const W = 768;
const H = 576;
const BG = 10; // #0a0a0a
const LINE = 7;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/** Resample a stroke to roughly even spacing so wobble is smooth, then jitter it. */
function wobble(stroke: Stroke, amount: number, rand: () => number, shift: Pt): Stroke {
  const out: Stroke = [];
  for (let i = 0; i < stroke.length - 1; i++) {
    const [ax, ay] = stroke[i];
    const [bx, by] = stroke[i + 1];
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.03));
    for (let k = 0; k < steps; k++) out.push([ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps]);
  }
  out.push(stroke[stroke.length - 1]);
  let dx = 0;
  let dy = 0;
  return out.map(([x, y]) => {
    dx = dx * 0.7 + (rand() - 0.5) * amount;
    dy = dy * 0.7 + (rand() - 0.5) * amount;
    return [x + dx + shift[0], y + dy + shift[1]] as Pt;
  });
}

function build(word: string, quality: Quality): Stroke[] {
  const rand = rng(hash(`${word}:${quality}`));
  const base = DRAWINGS[word];
  if (quality === "good") return base.map((s) => wobble(s, 0.006, rand, [0, 0]));
  if (quality === "so-so") {
    // Main shapes only, visibly shaky and slightly misplaced.
    const keep = base.slice(0, Math.max(2, Math.ceil(base.length * 0.55)));
    return keep.map((s) => wobble(s, 0.03, rand, [(rand() - 0.5) * 0.05, (rand() - 0.5) * 0.05]));
  }
  // Terrible: one or two distorted strokes plus scribbles that ignore the subject.
  const out: Stroke[] = [wobble(base[0], 0.08, rand, [(rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2])];
  for (let i = 0; i < 3; i++) {
    const s: Stroke = [];
    let x = 0.15 + rand() * 0.7;
    let y = 0.15 + rand() * 0.7;
    for (let k = 0; k < 14; k++) {
      x = Math.min(0.95, Math.max(0.05, x + (rand() - 0.5) * 0.3));
      y = Math.min(0.95, Math.max(0.05, y + (rand() - 0.5) * 0.3));
      s.push([x, y]);
    }
    out.push(s);
  }
  return out;
}

function render(strokes: Stroke[]): Uint8Array {
  const cov = new Float32Array(W * H);
  const r = LINE / 2;
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      const [ax, ay] = [stroke[i][0] * W, stroke[i][1] * H];
      const [bx, by] = [stroke[i + 1][0] * W, stroke[i + 1][1] * H];
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r + 1));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r - 1));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + r + 1));
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * (bx - ax) + (y + 0.5 - ay) * (by - ay)) / len2));
          const d = Math.hypot(x + 0.5 - (ax + t * (bx - ax)), y + 0.5 - (ay + t * (by - ay)));
          const c = Math.max(0, Math.min(1, r + 0.5 - d));
          if (c > cov[y * W + x]) cov[y * W + x] = c;
        }
      }
    }
  }
  // RGB raw scanlines with filter byte 0.
  const raw = new Uint8Array((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    const row = y * (W * 3 + 1);
    for (let x = 0; x < W; x++) {
      const v = Math.round(BG + (255 - BG) * cov[y * W + x]);
      raw.fill(v, row + 1 + x * 3, row + 4 + x * 3);
    }
  }
  return raw;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
function png(raw: Uint8Array): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", new Uint8Array())]);
}

const here = dirname(fileURLToPath(import.meta.url));
const locales: Locale[] = ["tr", "en", "tr", "de", "tr", "es"]; // half tr, rotated per word
const qualities: Quality[] = ["good", "so-so", "terrible"];
const cases: unknown[] = [];
mkdirSync(join(here, "images"), { recursive: true });
Object.keys(WORDS).forEach((word, wi) => {
  qualities.forEach((quality, qi) => {
    const locale = locales[(wi + qi) % locales.length];
    const file = `${word}-${quality}.png`;
    writeFileSync(join(here, "images", file), png(render(build(word, quality))));
    cases.push({ id: `${word}-${quality}`, key: word, word: WORDS[word][locale], quality, locale, band: BANDS[quality], image: `images/${file}` });
  });
});
writeFileSync(join(here, "dataset.json"), JSON.stringify(cases, null, 1) + "\n");
console.log(`wrote ${cases.length} cases`);
