/** DOM-free visual probes powered by sharp (C++ libvips) — works for Playwright and Computer Use. */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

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

function escapeXml(str: string): string {
  return str.replace(/[<>&"']/g, (ch) => {
    switch (ch) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case '"':
        return "&quot;";
      case "'":
        return "&apos;";
      default:
        return ch;
    }
  });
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
  const beforeImg = sharp(beforePath).removeAlpha();
  const bMeta = await beforeImg.metadata();
  const w = bMeta.width ?? 1;
  const h = bMeta.height ?? 1;

  const afterBase = sharp(afterPath).removeAlpha();
  const aMeta = await afterBase.metadata();
  const resizedAfter = aMeta.width !== w || aMeta.height !== h;

  const beforeBuf = await beforeImg.raw().toBuffer();
  const afterResized = resizedAfter
    ? afterBase.resize(w, h, { fit: "fill", kernel: sharp.kernel.linear })
    : afterBase;
  const afterBuf = await afterResized.raw().toBuffer();

  const totalPixels = Math.max(w * h, 1);
  let changedPixels = 0;
  let deltaSum = 0;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  const overlayBuf = outDiffPath ? Buffer.from(afterBuf) : null;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 3;
      const dr = Math.abs(beforeBuf[idx] - afterBuf[idx]);
      const dg = Math.abs(beforeBuf[idx + 1] - afterBuf[idx + 1]);
      const db = Math.abs(beforeBuf[idx + 2] - afterBuf[idx + 2]);
      const lumaDelta = 0.299 * dr + 0.587 * dg + 0.114 * db;
      deltaSum += lumaDelta;

      if (lumaDelta >= pixelThreshold) {
        changedPixels += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;

        if (overlayBuf) {
          overlayBuf[idx] = Math.round(afterBuf[idx] * 0.45 + 255 * 0.55);
          overlayBuf[idx + 1] = Math.round(afterBuf[idx + 1] * 0.45 + 59 * 0.55);
          overlayBuf[idx + 2] = Math.round(afterBuf[idx + 2] * 0.45 + 48 * 0.55);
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
  if (outDiffPath && overlayBuf) {
    fs.mkdirSync(path.dirname(outDiffPath), { recursive: true });
    let pipeline = sharp(overlayBuf, { raw: { width: w, height: h, channels: 3 } });
    if (changedBbox) {
      const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <rect x="${changedBbox.x}" y="${changedBbox.y}" width="${changedBbox.w}" height="${changedBbox.h}"
              fill="none" stroke="#ff3b30" stroke-width="3" />
      </svg>`;
      pipeline = pipeline.composite([{ input: Buffer.from(svg), top: 0, left: 0 }]);
    }
    await pipeline.png().toFile(outDiffPath);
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
  const base = sharp(imagePath).removeAlpha();
  const meta = await base.metadata();
  const imgW = meta.width ?? 1;
  const imgH = meta.height ?? 1;

  const [bx, by, bw, bh] = box;
  const x1 = Math.max(0, Math.min(bx, imgW - 1));
  const y1 = Math.max(0, Math.min(by, imgH - 1));
  const x2 = Math.max(x1 + 1, Math.min(bx + bw, imgW));
  const y2 = Math.max(y1 + 1, Math.min(by + bh, imgH));
  const cw = x2 - x1;
  const ch = y2 - y1;

  let region = base.extract({ left: x1, top: y1, width: cw, height: ch });
  if (cw * ch > 40000) {
    region = region.resize(200, 200, { fit: "inside", withoutEnlargement: true });
  }
  const { data, info } = await region.raw().toBuffer({ resolveWithObject: true });

  const pixels: Array<{ lum: number; r: number; g: number; b: number }> = [];
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    pixels.push({ lum: relativeLuminance(r, g, b), r, g, b });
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
  const base = sharp(imagePath);
  const meta = await base.metadata();
  const imgW = meta.width ?? 1;
  const imgH = meta.height ?? 1;

  const [bx, by, bw, bh] = box;
  const x1 = Math.max(0, Math.min(bx, imgW - 1));
  const y1 = Math.max(0, Math.min(by, imgH - 1));
  const x2 = Math.max(x1 + 1, Math.min(bx + bw, imgW));
  const y2 = Math.max(y1 + 1, Math.min(by + bh, imgH));
  const cw = x2 - x1;
  const ch = y2 - y1;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let cropped = sharp(imagePath).extract({ left: x1, top: y1, width: cw, height: ch });
  if (scale > 1) {
    cropped = cropped.resize(cw * scale, ch * scale, { kernel: sharp.kernel.nearest });
  }
  await cropped.png().toFile(outPath);

  let highlightSaved: string | null = null;
  if (highlightFullOut) {
    fs.mkdirSync(path.dirname(highlightFullOut), { recursive: true });
    const tagY = Math.max(0, y1 - 24);
    const labelSvg = label
      ? `<rect x="${x1}" y="${tagY}" width="${Math.max(80, label.length * 9 + 16)}" height="22" rx="3" fill="#ff3b30" />
         <text x="${x1 + 8}" y="${tagY + 15}" font-family="sans-serif" font-size="13" font-weight="bold" fill="#ffffff">${escapeXml(label)}</text>`
      : "";
    const svg = `<svg width="${imgW}" height="${imgH}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${x1}" y="${y1}" width="${cw}" height="${ch}" fill="none" stroke="#ff3b30" stroke-width="4" />
      ${labelSvg}
    </svg>`;
    await sharp(imagePath)
      .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
      .png()
      .toFile(highlightFullOut);
    highlightSaved = highlightFullOut;
  }

  return {
    box: { x: x1, y: y1, w: cw, h: ch },
    scale,
    crop_image: outPath,
    highlight_image: highlightSaved,
  };
}
