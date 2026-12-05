/** One-command setup helper: installs the ux-critic Agent Skill and optional Playwright Chromium. */
export declare function findSkillSource(): string;
export declare function resolveTargetDirs(agent: string, homeDir?: string | null): Record<string, string>;
export declare function installSkillFiles(options: {
    agent?: string;
    homeDir?: string | null;
    dryRun?: boolean;
}): {
    source: string;
    dry_run: boolean;
    installed_targets: Record<string, string>;
};
export declare function installPlaywrightChromium(dryRun?: boolean): Record<string, unknown>;
export interface CompanionSkillInfo {
    installed: boolean;
    skill_name: string | null;
    skill_path: string | null;
    recommended_priority: "recommended" | "optional";
    repo_url: string;
    action_required: string;
}
export declare function discoverCompanionSkills(homeDir?: string | null, cwd?: string | null): {
    impeccable: CompanionSkillInfo;
    unslop: CompanionSkillInfo;
    unslop_ui: CompanionSkillInfo;
    ux_writing: CompanionSkillInfo;
};
