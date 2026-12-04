/** Pure-JS DOM-free PNG visual probes (zero native addons, zero install scripts). */
import { PNG } from "pngjs";
export declare function readPng(filePath: string): PNG;
export declare function writePng(png: PNG, outPath: string): void;
export declare function fillRect(png: PNG, x: number, y: number, w: number, h: number, color: [number, number, number]): void;
export declare function strokeRect(png: PNG, x: number, y: number, w: number, h: number, thickness: number, color: [number, number, number]): void;
export declare function drawBadgeLabel(png: PNG, x: number, y: number, label: string, bgColor?: [number, number, number], fgColor?: [number, number, number]): void;
export interface FrameDiffResult {
    image_size: {
        w: number;
        h: number;
    };
    resized_after_to_match: boolean;
    changed_pixels: number;
    total_pixels: number;
    changed_ratio: number;
    changed_percent: number;
    mean_channel_delta: number;
    changed_bbox: {
        x: number;
        y: number;
        w: number;
        h: number;
    } | null;
    likely_frozen: boolean;
    diff_image: string | null;
}
export declare function computeFrameDiff(beforePath: string, afterPath: string, outDiffPath?: string | null, pixelThreshold?: number): Promise<FrameDiffResult>;
export interface ContrastResult {
    box: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    dark_sample_hex: string;
    light_sample_hex: string;
    contrast_ratio: number;
    passes_wcag_aa_normal: boolean;
    passes_wcag_aa_large: boolean;
    passes_wcag_aaa: boolean;
    verdict: "PASS_AAA" | "PASS_AA" | "AA_LARGE_ONLY" | "FAIL_LOW_CONTRAST";
}
export declare function measureRegionContrast(imagePath: string, box: [number, number, number, number]): Promise<ContrastResult>;
export declare function cropAndAnnotate(imagePath: string, box: [number, number, number, number], outPath: string, scale?: number, highlightFullOut?: string | null, label?: string | null): Promise<{
    box: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    scale: number;
    crop_image: string;
    highlight_image: string | null;
}>;
