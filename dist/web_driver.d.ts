/** Native Node Playwright Web Probe & Adversarial Torture Driver with system Chrome fallback. */
export declare function runWebProbe(options: {
    url: string;
    framesDir: string;
    viewports?: string[];
    runTorture?: boolean;
    waitMs?: number;
}): Promise<Record<string, unknown>>;
