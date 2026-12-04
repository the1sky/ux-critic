/** Pure-JS DOM-free PNG visual probes (zero native addons, zero install scripts). */

import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";

// Minimal 5x7 pixel bitmap font for crisp Set-of-Mark badges and callout labels
const FONT_5X7: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

export function readPng(filePath: string): PNG {
  return PNG.sync.read(fs.readFileSync(filePath));
}

export function writePng(png: PNG, outPath: string): void {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, PNG.sync.write(png));
}

function setPixel(png: PNG, x: number, y: number, r: number, g: number, b: number): void {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const idx = (y * png.width + x) << 2;
  png.data[idx] = r;
  png.data[idx + 1] = g;
  png.data[idx + 2] = b;
  png.data[idx + 3] = 255;
}

export function fillRect(
  png: PNG,
  x: number,
  y: number,
  w: number,
  h: number,
  color: [number, number, number],
): void {
  const x1 = Math.max(0, Math.floor(x));
  const y1 = Math.max(0, Math.floor(y));
  const x2 = Math.min(png.width, Math.ceil(x + w));
  const y2 = Math.min(png.height, Math.ceil(y + h));
  for (let py = y1; py < y2; py++) {
    for (let px = x1; px < x2; px++) {
      setPixel(png, px, py, color[0], color[1], color[2]);
    }
  }
}

export function strokeRect(
  png: PNG,
  x: number,
  y: number,
  w: number,
  h: number,
  thickness: number,
  color: [number, number, number],
): void {
  fillRect(png, x, y, w, thickness, color);
  fillRect(png, x, y + h - thickness, w, thickness, color);
  fillRect(png, x, y, thickness, h, color);
  fillRect(png, x + w - thickness, y, thickness, h, color);
}

export function drawBadgeLabel(
  png: PNG,
  x: number,
  y: number,
  label: string,
  bgColor: [number, number, number] = [239, 68, 68],
  fgColor: [number, number, number] = [255, 255, 255],
): void {
  const text = label.toUpperCase();
  const padX = 4;
  const padY = 4;
  const charW = 6;
  const badgeW = Math.max(16, text.length * charW + padX * 2 - 1);
  const badgeH = 7 + padY * 2;
  const bx = Math.max(0, Math.min(x, png.width - badgeW));
  const by = Math.max(0, Math.min(y, png.height - badgeH));

  fillRect(png, bx, by, badgeW, badgeH, bgColor);
  for (let i = 0; i < text.length; i++) {
    const glyph = FONT_5X7[text[i]] ?? FONT_5X7[" "];
    const gx = bx + padX + i * charW;
    const gy = by + padY;
    for (let row = 0; row < glyph.length; row++) {
      for (let col = 0; col < glyph[row].length; col++) {
        if (glyph[row][col] === "1") {
          setPixel(png, gx + col, gy + row, fgColor[0], fgColor[1], fgColor[2]);
        }
      }
    }
  }
}

function resizeNearest(src: PNG, newW: number, newH: number): PNG {
  const dst = new PNG({ width: newW, height: newH });
  for (let y = 0; y < newH; y++) {
    const sy = Math.min(src.height - 1, Math.floor((y * src.height) / newH));
    for (let x = 0; x < newW; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x * src.width) / newW));
      const sIdx = (sy * src.width + sx) << 2;
      const dIdx = (y * newW + x) << 2;
      dst.data[dIdx] = src.data[sIdx];
      dst.data[dIdx + 1] = src.data[sIdx + 1];
      dst.data[dIdx + 2] = src.data[sIdx + 2];
      dst.data[dIdx + 3] = 255;
    }
  }
  return dst;
}

function relativeLuminance(r: number, g: number, b: number): number {
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

export interface FrameDiffResult {
  image_size: { w: number; h: number };
  resized_after_to_match: boolean;
  changed_pixels: number;
  total_pixels: number;
  changed_ratio: number;
  changed_percent: number;
  mean_channel_delta: number;
  changed_bbox: { x: number; y: number; w: number; h: number } | null;
  likely_frozen: boolean;
  diff_image: string | null;
}

export async function computeFrameDiff(
  beforePath: string,
  afterPath: string,
  outDiffPath?: string | null,
  pixelThreshold = 18,
): Promise<FrameDiffResult> {
  const before = readPng(beforePath);
  const rawAfter = readPng(afterPath);
  const w = before.width;
  const h = before.height;
  const resizedAfter = rawAfter.width !== w || rawAfter.height !== h;
  const after = resizedAfter ? resizeNearest(rawAfter, w, h) : rawAfter;

  const totalPixels = Math.max(w * h, 1);
  let changedPixels = 0;
  let deltaSum = 0;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  const overlay = outDiffPath ? new PNG({ width: w, height: h }) : null;
  if (overlay) {
    after.data.copy(overlay.data);
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) << 2;
      const dr = Math.abs(before.data[idx] - after.data[idx]);
      const dg = Math.abs(before.data[idx + 1] - after.data[idx + 1]);
      const db = Math.abs(before.data[idx + 2] - after.data[idx + 2]);
      const lumaDelta = 0.299 * dr + 0.587 * dg + 0.114 * db;
      deltaSum += lumaDelta;

      if (lumaDelta >= pixelThreshold) {
        changedPixels += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;

        if (overlay) {
          overlay.data[idx] = Math.round(after.data[idx] * 0.45 + 255 * 0.55);
          overlay.data[idx + 1] = Math.round(after.data[idx + 1] * 0.45 + 59 * 0.55);
          overlay.data[idx + 2] = Math.round(after.data[idx + 2] * 0.45 + 48 * 0.55);
          overlay.data[idx + 3] = 255;
        }
      }
    }
  }

  const changedRatio = changedPixels / totalPixels;
  const meanDelta = deltaSum / totalPixels;
  const changedBbox =
    maxX >= minX && maxY >= minY
      ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
      : null;

  let savedDiff: string | null = null;
  if (outDiffPath && overlay) {
    if (changedBbox) {
      strokeRect(overlay, changedBbox.x, changedBbox.y, changedBbox.w, changedBbox.h, 3, [255, 59, 48]);
    }
    writePng(overlay, outDiffPath);
    savedDiff = outDiffPath;
  }

  return {
    image_size: { w, h },
    resized_after_to_match: resizedAfter,
    changed_pixels: changedPixels,
    total_pixels: totalPixels,
    changed_ratio: Number(changedRatio.toFixed(6)),
    changed_percent: Number((changedRatio * 100).toFixed(3)),
    mean_channel_delta: Number(meanDelta.toFixed(3)),
    changed_bbox: changedBbox,
    likely_frozen: changedRatio < 0.0015,
    diff_image: savedDiff,
  };
}

export interface ContrastResult {
  box: { x: number; y: number; w: number; h: number };
  dark_sample_hex: string;
  light_sample_hex: string;
  contrast_ratio: number;
  passes_wcag_aa_normal: boolean;
  passes_wcag_aa_large: boolean;
  passes_wcag_aaa: boolean;
  verdict: "PASS_AAA" | "PASS_AA" | "AA_LARGE_ONLY" | "FAIL_LOW_CONTRAST";
}

export async function measureRegionContrast(
  imagePath: string,
  box: [number, number, number, number],
): Promise<ContrastResult> {
  const img = readPng(imagePath);
  const [bx, by, bw, bh] = box;
  const x1 = Math.max(0, Math.min(bx, img.width - 1));
  const y1 = Math.max(0, Math.min(by, img.height - 1));
  const x2 = Math.max(x1 + 1, Math.min(bx + bw, img.width));
  const y2 = Math.max(y1 + 1, Math.min(by + bh, img.height));
  const cw = x2 - x1;
  const ch = y2 - y1;

  // Subsample stride if region is very large (>40k px)
  const stride = cw * ch > 40000 ? Math.max(1, Math.floor(Math.sqrt((cw * ch) / 40000))) : 1;
  const pixels: Array<{ lum: number; r: number; g: number; b: number }> = [];
  for (let y = y1; y < y2; y += stride) {
    for (let x = x1; x < x2; x += stride) {
      const idx = (y * img.width + x) << 2;
      const r = img.data[idx];
      const g = img.data[idx + 1];
      const b = img.data[idx + 2];
      pixels.push({ lum: relativeLuminance(r, g, b), r, g, b });
    }
  }
  if (pixels.length === 0) {
    throw new Error("Selected crop box contains no pixels.");
  }

  pixels.sort((a, b) => a.lum - b.lum);
  const n = pixels.length;
  const lowSlice = pixels.slice(Math.max(0, Math.floor(n * 0.03)), Math.max(1, Math.floor(n * 0.12)));
  const highSlice = pixels.slice(Math.min(n - 1, Math.floor(n * 0.88)), Math.max(1, Math.floor(n * 0.97)));

  const avg = (slice: typeof pixels): [number, number, number] => {
    const k = Math.max(slice.length, 1);
    return [
      Math.round(slice.reduce((acc, p) => acc + p.r, 0) / k),
      Math.round(slice.reduce((acc, p) => acc + p.g, 0) / k),
      Math.round(slice.reduce((acc, p) => acc + p.b, 0) / k),
    ];
  };

  const [dr, dg, db] = avg(lowSlice);
  const [lr, lg, lb] = avg(highSlice);
  const lDark = relativeLuminance(dr, dg, db);
  const lLight = relativeLuminance(lr, lg, lb);
  const l1 = Math.max(lDark, lLight);
  const l2 = Math.min(lDark, lLight);
  const ratio = (l1 + 0.05) / (l2 + 0.05);

  return {
    box: { x: x1, y: y1, w: cw, h: ch },
    dark_sample_hex: rgbToHex(dr, dg, db),
    light_sample_hex: rgbToHex(lr, lg, lb),
    contrast_ratio: Number(ratio.toFixed(2)),
    passes_wcag_aa_normal: ratio >= 4.5,
    passes_wcag_aa_large: ratio >= 3.0,
    passes_wcag_aaa: ratio >= 7.0,
    verdict:
      ratio >= 7.0
        ? "PASS_AAA"
        : ratio >= 4.5
          ? "PASS_AA"
          : ratio >= 3.0
            ? "AA_LARGE_ONLY"
            : "FAIL_LOW_CONTRAST",
  };
}

export async function cropAndAnnotate(
  imagePath: string,
  box: [number, number, number, number],
  outPath: string,
  scale = 2,
  highlightFullOut?: string | null,
  label?: string | null,
): Promise<{
  box: { x: number; y: number; w: number; h: number };
  scale: number;
  crop_image: string;
  highlight_image: string | null;
}> {
  const img = readPng(imagePath);
  const [bx, by, bw, bh] = box;
  const x1 = Math.max(0, Math.min(bx, img.width - 1));
  const y1 = Math.max(0, Math.min(by, img.height - 1));
  const x2 = Math.max(x1 + 1, Math.min(bx + bw, img.width));
  const y2 = Math.max(y1 + 1, Math.min(by + bh, img.height));
  const cw = x2 - x1;
  const ch = y2 - y1;

  const crop = new PNG({ width: cw, height: ch });
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const sIdx = ((y1 + y) * img.width + (x1 + x)) << 2;
      const dIdx = (y * cw + x) << 2;
      crop.data[dIdx] = img.data[sIdx];
      crop.data[dIdx + 1] = img.data[sIdx + 1];
      crop.data[dIdx + 2] = img.data[sIdx + 2];
      crop.data[dIdx + 3] = 255;
    }
  }
  const scaled = scale > 1 ? resizeNearest(crop, cw * scale, ch * scale) : crop;
  writePng(scaled, outPath);

  let highlightSaved: string | null = null;
  if (highlightFullOut) {
    const hl = new PNG({ width: img.width, height: img.height });
    img.data.copy(hl.data);
    strokeRect(hl, x1, y1, cw, ch, 4, [255, 59, 48]);
    if (label) {
      drawBadgeLabel(hl, x1, Math.max(0, y1 - 18), label, [255, 59, 48], [255, 255, 255]);
    }
    writePng(hl, highlightFullOut);
    highlightSaved = highlightFullOut;
  }

  return {
    box: { x: x1, y: y1, w: cw, h: ch },
    scale,
    crop_image: outPath,
    highlight_image: highlightSaved,
  };
}
