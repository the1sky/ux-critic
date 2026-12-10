/** 3-Layer Taste Lens + Personal Taste Profile: Universal Hygiene + 5-Axis Context + Surface Mode Benchmarks + Personal/Project Contracts. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parse as parseToml } from "smol-toml";
import {
  ContextAxesSchema,
  PersonalTasteProfile,
  PersonalTasteProfileSchema,
  ProductContext,
  ProjectTasteContract,
  ProjectTasteContractSchema,
  SurfaceMode,
  TasteExemplar,
  TasteExemplarSchema,
} from "./models.js";

export const UNIVERSAL_HYGIENE_RULES: Array<{ id: string; name: string; rule: string }> = [
  {
    id: "HYGIENE-01",
    name: "即时交互反馈 (<=150ms)",
    rule: "任何用户点击、输入或提交动作，必须在 150ms 内给出明确的视觉或状态反馈；异步操作必须防重并展示局部进度，绝不允许假死让用户反复点击。",
  },
  {
    id: "HYGIENE-02",
    name: "容错与零数据丢失",
    rule: "表单校验失败、网络超时或接口 500 报错时，绝不允许清空用户已填写的内容，且必须提供清晰的原因说明与原地重试路径。",
  },
  {
    id: "HYGIENE-03",
    name: "基础可读性与视觉完整性",
    rule: "不得出现文字重叠、意外裁切且无提示、对比度不足导致难以辨认、容器溢出或非预期横向滚动条。",
  },
  {
    id: "HYGIENE-04",
    name: "承诺与结果一致 (Honest Affordance)",
    rule: "长得像按钮的必须可点，不可点的必须有明确禁用态或移除；文案承诺的结果必须与实际动作一致（例如点‘取消’不该保留副作用，点‘保存’刷新不该丢失）。",
  },
  {
    id: "HYGIENE-05",
    name: "边界态体面兜底",
    rule: "空状态、加载态、错误态、超长文本和极限视口下不得出现原始堆栈/技术字段名/布局坍塌。",
  },
];

/** Impeccable-inspired surface modes with world-class Taste Anchors deciding what 95/100 craft looks like. */
export const SURFACE_MODE_PROFILES: Record<
  Exclude<SurfaceMode, "auto">,
  {
    label: string;
    priority: string;
    aesthetic_bar: string;
    preferred_moves: string[];
    benchmark_anchors: string[];
  }
> = {
  persuade: {
    label: "Persuade（说服 / 落地页 / 转化）",
    priority: "表现力、首屏视觉记忆点与信任感优先；但严禁廉价 AI 模板渐变与空洞口号。",
    aesthetic_bar: "要求鲜明字阶对比（H1/正文 >= 2x）、清晰视觉焦点（<= 1-2 个/屏）、真实产品细节与独特品牌签名（必须通过 Swap Test）。",
    preferred_moves: ["bolder", "clarify", "distill", "delight"],
    benchmark_anchors: [
      "Linear / Stripe / Apple：用真实产品交互细节与排版张力建立信任，而非紫蓝发光渐变与通用 3 栏图标卡。",
    ],
  },
  operate: {
    label: "Operate（高频操作 / 工作台 / 后台）",
    priority: "扫描效率、空间秩序与视觉安静度优先；界面退后，让用户数据与任务做主角。",
    aesthetic_bar: "严控视觉噪音与壳内容比（Chrome < 45%），遵循同心圆角与 tabular-nums 对齐，框架沉稳、独立信息浮层保留温润景深。",
    preferred_moves: ["quieter", "distill", "polish", "clarify"],
    benchmark_anchors: [
      "Linear：1px 视觉静音、极克制语义色预算与键盘优先流。",
      "Things 3：浅色模式下温润如纸的微悬浮景深与组内紧/组间松节奏。",
      "Raycast / Stripe Dashboard：零废话密度、0 延迟反馈与 tabular-nums 精准数据对齐。",
    ],
  },
  read: {
    label: "Read（沉浸阅读 / 文档 / 内容流）",
    priority: "排版韵律、行宽行距舒适度与信息层级清晰度优先。",
    aesthetic_bar: "正文行宽 55-75ch、标题 text-wrap: balance 防末行孤字、克制色彩体系与充足段落呼吸感。",
    preferred_moves: ["quieter", "polish", "clarify"],
    benchmark_anchors: [
      "Craft / Bear / Stripe Docs：最佳行宽控制、清晰标题阶梯与克制的目录/正文视觉主次。",
    ],
  },
  experience: {
    label: "Experience（情绪体验 / 品牌展示 / 创意产品）",
    priority: "独特美学张力、质感细节与微交互惊喜感优先。",
    aesthetic_bar: "允许大胆配色、定制字体与物理级动效曲线（ease-out 进 / ease-in 出），但必须服务于统一艺术方向。",
    preferred_moves: ["bolder", "delight", "polish"],
    benchmark_anchors: [
      "Apple / Arc / Things 3：克制而令人记住的物理质感与细节讲究，绝不沦为默认框架拼装感。",
    ],
  },
};

export interface ContextPreset {
  surface_mode: Exclude<SurfaceMode, "auto">;
  summary: string;
  target_user: string;
  axes: {
    user_expertise: number;
    usage_frequency: number;
    action_risk: number;
    primary_intent: number;
    mobility_context: number;
  };
}

export const CONTEXT_PRESETS: Record<string, ContextPreset> = {
  saas: {
    surface_mode: "operate",
    summary: "每日高频协作/管理型 SaaS 工作台",
    target_user: "团队成员与业务/研发用户",
    axes: { user_expertise: 3, usage_frequency: 5, action_risk: 2, primary_intent: 1, mobility_context: 3 },
  },
  landing: {
    surface_mode: "persuade",
    summary: "对外官网与转化落地页",
    target_user: "首次访问的潜在用户",
    axes: { user_expertise: 1, usage_frequency: 1, action_risk: 1, primary_intent: 5, mobility_context: 4 },
  },
  console: {
    surface_mode: "operate",
    summary: "高风险专业配置/运维/金融控制台",
    target_user: "专业工程师或操作员",
    axes: { user_expertise: 4, usage_frequency: 5, action_risk: 5, primary_intent: 1, mobility_context: 1 },
  },
  consumer: {
    surface_mode: "experience",
    summary: "面向大众的 C 端消费级产品",
    target_user: "普通移动/跨端消费者",
    axes: { user_expertise: 1, usage_frequency: 3, action_risk: 2, primary_intent: 4, mobility_context: 5 },
  },
  docs: {
    surface_mode: "read",
    summary: "文档、知识库或深度内容阅读产品",
    target_user: "查阅信息与深度学习的读者",
    axes: { user_expertise: 2, usage_frequency: 3, action_risk: 1, primary_intent: 1, mobility_context: 3 },
  },
};

const DEFAULT_CONTRACT_FILENAMES = [
  ".ux-critic.toml",
  ".ux-critic.json",
  "ux-critic.toml",
  "ux-critic.json",
];

function escapeTomlString(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("\n", "\\n");
}

export function resolvePersonalProfilePath(homeDir?: string | null): string {
  const baseHome = path.resolve(homeDir || process.env.UX_CRITIC_HOME || os.homedir());
  return path.join(baseHome, ".ux-critic", "taste_profile.toml");
}

export function loadPersonalTasteProfile(
  profilePath?: string | null,
  homeDir?: string | null,
): PersonalTasteProfile {
  const candidates: string[] = [];
  if (profilePath) {
    candidates.push(path.resolve(profilePath));
  } else {
    const baseHome = path.resolve(homeDir || process.env.UX_CRITIC_HOME || os.homedir());
    candidates.push(
      path.join(baseHome, ".ux-critic", "taste_profile.toml"),
      path.join(baseHome, ".ux-critic", "taste_profile.json"),
    );
  }

  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    return PersonalTasteProfileSchema.parse({});
  }

  const rawText = fs.readFileSync(found, "utf-8");
  const ext = path.extname(found).toLowerCase();
  const parsed =
    ext === ".toml"
      ? (parseToml(rawText) as Record<string, unknown>)
      : (JSON.parse(rawText) as Record<string, unknown>);
  return PersonalTasteProfileSchema.parse({ ...parsed, source_path: found });
}

export function serializePersonalTasteProfileToml(profile: PersonalTasteProfile): string {
  const lines: string[] = [
    "# UX Critic 个人品味记忆档案（Personal Taste Profile）",
    "# 每次评审自动加载；当你在改前/改后方案里拍板偏好时，可用 `ux-critic taste learn` 持续沉淀。",
    "",
    `favorite_benchmarks = [${profile.favorite_benchmarks.map((x) => `"${escapeTomlString(x)}"`).join(", ")}]`,
    `pet_peeves = [${profile.pet_peeves.map((x) => `"${escapeTomlString(x)}"`).join(", ")}]`,
    "",
    "[aesthetic_stances]",
    `depth_preference = "${escapeTomlString(profile.aesthetic_stances.depth_preference)}"`,
    `density_preference = "${escapeTomlString(profile.aesthetic_stances.density_preference)}"`,
    `motion_preference = "${escapeTomlString(profile.aesthetic_stances.motion_preference)}"`,
    `theme_preference = "${escapeTomlString(profile.aesthetic_stances.theme_preference)}"`,
    `creative_preference = "${escapeTomlString(profile.aesthetic_stances.creative_preference)}"`,
    "",
  ];

  if (profile.exemplars.length === 0) {
    lines.push("# 正反例品味记忆（可手动取消注释填写，或在对话拍板后运行 `ux-critic taste learn` 自动追加）：");
    lines.push("# [[exemplars]]");
    lines.push('# id = "TASTE-001"');
    lines.push('# title = "侧栏与信息卡景深层次"');
    lines.push('# rejected = "机械套用旧文档 flat/recessed，把独立信息卡压成和底色糊成一片的灰块"');
    lines.push('# preferred = "框架侧栏沉稳做底槽，独立语义信息卡保留微边框与克制悬浮阴影"');
    lines.push('# why = "浅色与暗色双主题下都能一眼区分框架与信息浮层，不发闷也不花哨"');
    lines.push('# tags = ["depth", "theme"]');
    lines.push("");
  } else {
    for (const ex of profile.exemplars) {
      lines.push("[[exemplars]]");
      lines.push(`id = "${escapeTomlString(ex.id)}"`);
      lines.push(`title = "${escapeTomlString(ex.title)}"`);
      lines.push(`rejected = "${escapeTomlString(ex.rejected)}"`);
      lines.push(`preferred = "${escapeTomlString(ex.preferred)}"`);
      lines.push(`why = "${escapeTomlString(ex.why)}"`);
      lines.push(`tags = [${ex.tags.map((t) => `"${escapeTomlString(t)}"`).join(", ")}]`);
      lines.push(`recorded_at = "${escapeTomlString(ex.recorded_at)}"`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

export function initPersonalTasteProfile(options?: {
  homeDir?: string | null;
  force?: boolean;
  dryRun?: boolean;
}): { created: boolean; already_existed: boolean; dry_run: boolean; path: string; profile: PersonalTasteProfile } {
  const targetPath = resolvePersonalProfilePath(options?.homeDir ?? null);
  const exists = fs.existsSync(targetPath);
  if (exists && !options?.force) {
    return {
      created: false,
      already_existed: true,
      dry_run: Boolean(options?.dryRun),
      path: targetPath,
      profile: loadPersonalTasteProfile(targetPath),
    };
  }

  const starter = PersonalTasteProfileSchema.parse({
    source_path: targetPath,
    favorite_benchmarks: ["Linear", "Things 3", "Raycast", "Stripe Dashboard"],
    aesthetic_stances: {
      depth_preference: "区分框架导航（沉稳底槽）与独立信息卡/浮层（温润微悬浮景深），拒绝教条化一刀切扁平。",
      density_preference: "组内紧、组间松；严控壳内容比，把舞台留给核心任务与数据。",
      motion_preference: "高频工具控件利落跟手（150-250ms ease-out/ease-in + inert）；创意/仪式感动效允许舒展曲线并兜底 prefers-reduced-motion。",
      theme_preference: "浅色与暗色同等讲究；同容器同辈选中态必须统一，浅色忌脏底配重灰边框。",
      creative_preference: "保创意、只修副作用：绝不为了规范把独特的配色/材质光影、非常规排版构图或特色动效磨平成千篇一律的通用模板。",
    },
    pet_peeves: [
      "复读机副标题与保姆式 Botsplaining 废话文案",
      "侧栏/抽屉硬挂载瞬移（无过渡动效）",
      "同容器相邻控件两套选中态打架",
      "未定义 CSS Token 静默回退导致暗色模式对比度崩溃",
      "假功能空壳（空 onClick / 死链 / 刷新丢失）",
      "为了套规范把原本有记忆点的创意设计改平庸、改成通用白板模板",
    ],
    exemplars: [],
  });

  if (!options?.dryRun) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, serializePersonalTasteProfileToml(starter), "utf-8");
  }
  return {
    created: !options?.dryRun,
    already_existed: exists,
    dry_run: Boolean(options?.dryRun),
    path: targetPath,
    profile: starter,
  };
}

export function appendTasteExemplar(
  input: {
    title: string;
    rejected: string;
    preferred: string;
    why: string;
    tags?: string[];
  },
  options?: { homeDir?: string | null },
): { path: string; exemplar: TasteExemplar; deduplicated: boolean; total_exemplars: number } {
  const targetPath = resolvePersonalProfilePath(options?.homeDir ?? null);
  const current = fs.existsSync(targetPath)
    ? loadPersonalTasteProfile(targetPath)
    : initPersonalTasteProfile({ homeDir: options?.homeDir ?? null }).profile;

  const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  const targetKey = norm(input.title);
  const existingIdx = current.exemplars.findIndex((ex) => norm(ex.title) === targetKey);

  let deduplicated = false;
  let exemplar: TasteExemplar;
  let nextExemplars: TasteExemplar[];

  if (existingIdx >= 0) {
    deduplicated = true;
    const prev = current.exemplars[existingIdx];
    exemplar = TasteExemplarSchema.parse({
      id: prev.id,
      title: input.title.trim(),
      rejected: input.rejected.trim(),
      preferred: input.preferred.trim(),
      why: input.why.trim(),
      tags: input.tags && input.tags.length > 0 ? input.tags : prev.tags,
    });
    nextExemplars = [...current.exemplars];
    nextExemplars[existingIdx] = exemplar;
  } else {
    const existingIds = new Set(current.exemplars.map((e) => e.id));
    let nextNum = current.exemplars.length + 1;
    while (existingIds.has(`TASTE-${String(nextNum).padStart(3, "0")}`)) {
      nextNum += 1;
    }
    exemplar = TasteExemplarSchema.parse({
      id: `TASTE-${String(nextNum).padStart(3, "0")}`,
      title: input.title.trim(),
      rejected: input.rejected.trim(),
      preferred: input.preferred.trim(),
      why: input.why.trim(),
      tags: input.tags ?? [],
    });
    nextExemplars = [...current.exemplars, exemplar];
  }

  const updated = PersonalTasteProfileSchema.parse({
    ...current,
    source_path: targetPath,
    exemplars: nextExemplars,
  });

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, serializePersonalTasteProfileToml(updated), "utf-8");
  return {
    path: targetPath,
    exemplar,
    deduplicated,
    total_exemplars: updated.exemplars.length,
  };
}

export function removeTasteExemplar(
  id: string,
  options?: { homeDir?: string | null },
): { path: string; removed: boolean; id: string; total_exemplars: number } {
  const targetPath = resolvePersonalProfilePath(options?.homeDir ?? null);
  if (!fs.existsSync(targetPath)) {
    return { path: targetPath, removed: false, id, total_exemplars: 0 };
  }
  const current = loadPersonalTasteProfile(targetPath);
  const next = current.exemplars.filter((ex) => ex.id.toLowerCase() !== id.trim().toLowerCase());
  const removed = next.length !== current.exemplars.length;
  if (removed) {
    const updated = PersonalTasteProfileSchema.parse({
      ...current,
      source_path: targetPath,
      exemplars: next,
    });
    fs.writeFileSync(targetPath, serializePersonalTasteProfileToml(updated), "utf-8");
  }
  return {
    path: targetPath,
    removed,
    id,
    total_exemplars: next.length,
  };
}

export function loadTasteContract(configPath?: string | null, searchDir?: string): ProjectTasteContract {
  let targetPath: string | null = null;
  if (configPath) {
    targetPath = path.resolve(configPath);
    if (!fs.existsSync(targetPath)) {
      throw new Error(`Taste contract file not found: ${targetPath}`);
    }
  } else {
    const base = path.resolve(searchDir || process.cwd());
    for (const name of DEFAULT_CONTRACT_FILENAMES) {
      const candidate = path.join(base, name);
      if (fs.existsSync(candidate)) {
        targetPath = candidate;
        break;
      }
    }
  }

  if (!targetPath) {
    return ProjectTasteContractSchema.parse({});
  }

  const rawText = fs.readFileSync(targetPath, "utf-8");
  const ext = path.extname(targetPath).toLowerCase();
  let parsed: Record<string, unknown>;
  if (ext === ".toml") {
    parsed = parseToml(rawText) as Record<string, unknown>;
  } else if (ext === ".json") {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } else {
    throw new Error(`Unsupported taste contract format '${ext}'. Use .toml or .json.`);
  }

  return ProjectTasteContractSchema.parse({ ...parsed, source_path: targetPath });
}

export function mergeContractIntoContext(
  context: ProductContext,
  contract: ProjectTasteContract,
): ProductContext {
  const merged: ProductContext = structuredClone(context);
  if (!merged.summary && contract.summary) {
    merged.summary = contract.summary;
  }
  if (!merged.target_user && contract.target_user) {
    merged.target_user = contract.target_user;
  }
  if (contract.platform && merged.calibration_mode === "uncalibrated") {
    merged.platform = contract.platform;
  }
  if (contract.surface_mode && merged.surface_mode === "auto") {
    merged.surface_mode = contract.surface_mode;
  }
  if (contract.reference_benchmarks.length > 0 && merged.reference_benchmarks.length === 0) {
    merged.reference_benchmarks = [...contract.reference_benchmarks];
  }
  if (Object.keys(contract.axes).length > 0 && merged.calibration_mode === "uncalibrated") {
    merged.axes = ContextAxesSchema.parse({ ...merged.axes, ...contract.axes });
    merged.calibration_mode = "explicit";
  }
  return merged;
}

function inferSurfaceMode(context: ProductContext): Exclude<SurfaceMode, "auto"> {
  if (context.surface_mode !== "auto") return context.surface_mode;
  if (context.axes.primary_intent >= 4) return "persuade";
  if (context.axes.usage_frequency >= 4 || context.axes.primary_intent <= 2) return "operate";
  return "operate";
}

function axisLabel(value: number, low: string, mid: string, high: string): string {
  if (value <= 2) return `${value}/5 (${low})`;
  if (value === 3) return `${value}/5 (${mid})`;
  return `${value}/5 (${high})`;
}

export interface ActiveTasteLens {
  calibration_mode: string;
  calibration_warning: string | null;
  resolved_surface_mode: Exclude<SurfaceMode, "auto">;
  surface_mode_guidance: (typeof SURFACE_MODE_PROFILES)[Exclude<SurfaceMode, "auto">];
  ai_slop_calibration_note: string;
  copy_economy_guidance: string;
  flow_coherence_guidance: string;
  micro_craft_and_subtraction_guidance: string;
  creative_preservation_guidance: string;
  ai_native_ux_guidance: string;
  calm_ui_and_motion_guidance: string;
  axes_summary: Record<string, string>;
  dimension_weights: Record<string, number>;
  layer0_personal_taste_profile: PersonalTasteProfile;
  layer1_universal_hygiene: typeof UNIVERSAL_HYGIENE_RULES;
  layer2_calibrated_guidance: string[];
  layer2_anti_misdiagnosis: string[];
  layer3_project_contract: {
    source_path: string | null;
    reference_benchmarks: string[];
    tone_notes: string[];
    pet_peeves: string[];
    intentional_tradeoffs: ProjectTasteContract["intentional_tradeoffs"];
  };
}

export function buildActiveTasteLens(
  context: ProductContext,
  contract?: ProjectTasteContract,
  personalProfile?: PersonalTasteProfile,
): ActiveTasteLens {
  const resolvedContract = contract ?? ProjectTasteContractSchema.parse({});
  const resolvedPersonal = personalProfile ?? loadPersonalTasteProfile();
  const axes = context.axes;
  const resolvedSurface = inferSurfaceMode(context);
  const surfaceGuidance = SURFACE_MODE_PROFILES[resolvedSurface];

  const calibratedGuidance: string[] = [];
  const antiMisdiagnosis: string[] = [
    "【反平庸均值回归铁律】绝不能把作者有意为之的独特配色/材质光影、非常规排版构图或仪式感特色动效误判成“不规范”而磨平；必须先列出 DO NOT FLATTEN 创意清单，坚持「保创意、只修副作用」（如留住毛玻璃/光影仅补对比度底膜、留住桌面大字阶仅补窄屏缩放、区分高频按钮与仪式感动效）。",
  ];

  if (axes.user_expertise <= 2) {
    calibratedGuidance.push(
      "面向首次/轻度用户：严查 5 秒首屏理解成本、专业术语/黑话、空状态下一步引导与明显的主路径视觉锚点。",
    );
    antiMisdiagnosis.push("不要要求增加复杂高级快捷键配置；清晰易懂优先于极致操作速度。");
  } else if (axes.user_expertise >= 4) {
    calibratedGuidance.push(
      "面向专业熟手：严查操作效率、键盘可达性、渐进式披露、信息扫描效率与不必要的打断式新手引导。",
    );
    antiMisdiagnosis.push("不要把合理的专业术语或紧凑的信息密度误判为‘门槛太高/不够极简’。");
  } else {
    calibratedGuidance.push("面向混合受众：主路径要让新人 5 秒看懂，高频高级能力应通过渐进式披露提供而不干扰首屏。");
  }

  if (axes.usage_frequency >= 4) {
    calibratedGuidance.push(
      "每日高频场景：严查重复操作步数、多余弹窗、高频交互控件拖沓动效（>300ms）与视觉疲劳（高饱和噪音、多余边框阴影）。",
    );
    antiMisdiagnosis.push("不要为了‘好看’而建议增加夸张的入场动效或宽大营销式留白，这会伤害高频效率；但对刻意标记的品牌/情绪入口动效，应区分于日常表单按钮。");
  } else if (axes.usage_frequency <= 2) {
    calibratedGuidance.push(
      "低频/一次性流程：用户不会记住界面结构，严查步骤进度感、明确预期说明、关键条款可读性与随时可回退修改的安全感。",
    );
  } else {
    calibratedGuidance.push("中频使用场景：兼顾回访时的肌肉记忆稳定性与关键节点的清晰提示。");
  }

  if (axes.action_risk >= 4) {
    calibratedGuidance.push(
      "高风险/不可逆操作：必须严查是否存在‘有益摩擦 (Good Friction)’——破坏性或资金/权限动作必须明示影响范围、二次确认或二次输入校验，严禁轻飘飘一键触发。",
    );
    antiMisdiagnosis.push("不要把高危操作的确认弹窗或核对摘要误判为‘步骤繁琐’——这里的摩擦是有益的。");
  } else if (axes.action_risk <= 2) {
    calibratedGuidance.push(
      "低风险可逆操作：推崇即时响应 + Undo（撤销）机制，严查对普通编辑/归档/删除滥用阻塞式确认弹窗。",
    );
  } else {
    calibratedGuidance.push("中等风险场景：普通操作保持丝滑，仅对批量或不可逆操作施加明确确认。");
  }

  if (axes.primary_intent <= 2) {
    calibratedGuidance.push(
      "工具/效率导向：界面本身应克制隐形，让用户的数据和任务成为主角；严查装饰性视觉噪音、花哨徽章与自嗨营销文案。",
    );
  } else if (axes.primary_intent >= 4) {
    calibratedGuidance.push(
      "品牌/增长/转化导向：严查首屏价值主张冲击力、社会认同/信任背书、CTA 视觉焦点唯一性、品牌调性统一与微文案的情绪共鸣。",
    );
    antiMisdiagnosis.push("不要拿极简工具的冷淡标准去否定合理的品牌表现力、创意构图与仪式感动效，应评判其是否真诚且不廉价。");
  } else {
    calibratedGuidance.push("体验与转化并重：既要传达清晰产品价值与专业信任感，又不能靠弹窗/视觉压迫感骚扰用户。");
  }

  if (axes.mobility_context >= 4) {
    calibratedGuidance.push(
      "移动/碎片场景权重极高：严查 375px 窄屏适配、拇指热区 (>=44px)、底部安全区/软键盘遮挡、单手操作顺手度及弱网/切后台恢复能力。",
    );
  } else if (axes.mobility_context <= 2) {
    calibratedGuidance.push(
      "桌面专注场景为主：严查宽屏空间利用、多栏信息层级、鼠标 Hover 反馈、窗口缩放自适应及键盘快捷键流。",
    );
    antiMisdiagnosis.push("若明确为纯桌面工作台，移动端仅检查不彻底崩坏即可，不必按 C 端手机 App 标准苛求单手操作。");
  } else {
    calibratedGuidance.push("跨端兼顾：桌面端严查视觉工艺与信息层级，移动端严查热区、溢出与核心流程可达性。");
  }

  const aiSlopNote =
    resolvedSurface === "experience"
      ? "当前为 Experience 模态：允许大胆视觉张力、独特配色光影与非常规排版，但仍需严查「千篇一律的 AI 紫蓝渐变/发光卡片/自嗨套话」与缺乏产品专属气质（Swap Test）。"
      : `当前为 ${resolvedSurface} 模态：严查千篇一律的 AI 紫蓝发光渐变、卡片套卡片、无意义大写 eyebrow / 01 // 编号、假 LIVE 绿点、Emoji 冒充图标与 AI 套话；但切勿把作者有意识的原创配色、光影材质或个性排版误杀为 AI 味。`;

  const copyEconomyGuidance =
    axes.action_risk >= 4
      ? "执行「删字测试 (Delete Test)」清理副标题复读、Botsplaining 废话与同屏重复说明；但因属于高风险操作，严禁删掉影响范围说明、关键条款或防呆确认提示。"
      : "对所有副标题、说明文案、胶囊标签执行「删字测试 (Delete Test)」：删掉后用户不会迷茫或犯错的文字一律删减；同时必须保留可见表单 label、格式/单位约束与无障碍名称。";

  const flowCoherenceGuidance =
    resolvedSurface === "operate" || axes.action_risk >= 3
      ? "必须走通 1–3 条核心端到端主链路（入口 → 创建/修改 → 刷新/返回核对持久化与计数 → 删除/取消闭环），严查假功能空壳（noop/死链）、跨屏状态脱节、术语分裂、流程死胡同与前置条件失控（如 0 选中却可批量删除）。"
      : "核查页面承诺与实际落点是否一致（无死链、无假入口、术语前后统一、表单或转化步骤有明确返回与成功落点）；若仅审静态截图，则重点查单屏内数据/术语/前置逻辑自相矛盾。";

  const microCraftAndSubtractionGuidance =
    "对照标杆（Linear / Things 3 / Raycast / Stripe）执行结构级减法与 90+ 微观工艺核查（只学其信息秩序、对比度与工艺精度，严禁把创意设计改造成冷淡极简克隆体）：给出 1–2 条「删噪音/降权」结构减法建议（控制首屏视觉焦点、压低无效壳面积），并检查同心圆角（R_outer ≈ R_inner + padding）、数字 tabular-nums、标题 text-wrap: balance 与物理动效曲线。";

  const creativePreservationGuidance =
    "【Step 0.5 创意保护与反平庸护栏】先认出并锁定 2–4 个「最值得保留的创意亮点（DO NOT FLATTEN）」——涵盖独特的配色/材质光影、非常规排版构图与特色仪式感动效；遇到张力坚持「保创意、只修副作用」，并尊重源码中的 `data-ux-keep` / `/* ux-critic-keep */` 标记；每条视觉改造建议落地前必须通过「平庸化自检（改完后会不会更像千篇一律的通用模板？）」；改代码时触及创意表达的调整必须给「方案 A：保创意改良」vs「方案 B：克制收敛」交由用户拍板，严禁擅自抹平。";

  const aiNativeUxGuidance =
    "若被测对象包含 AI 对话/生成/Agent 能力（条件触发，绝不对非 AI 页面误报）：严查 GLASS-BOX-AI（>2-3s 异步调用必须有分阶段进度与来源依据，禁止干转 Spinner）、AI-GUARDRAIL-MISSING（写入/动作必须有 Diff 预览与一键 Undo）、CHAT-ISOLATION-SMELL（反孤岛聊天气泡与无结构纯文本墙，提倡行内操作与结构化生成组件）以及 STREAMING-CLS（流式输出布局稳定且不抢滚动条）。";

  const calmUiAndMotionGuidance =
    "结合 Playwright 真机探针核查：GLASS-LEGIBILITY-HAZARD（毛玻璃叠在图片/渐变/表格上时优先保留材质并补底膜/描边提升对比度，勿一刀切删材质）、CALM-UI-NOISE（operate/read 模式下无意义的多个无限脉冲动画与冷启动遮罩）、FLUID-TYPE-BREAK（375px 窄屏大标题不溢出、行高不贴脸，保留桌面戏剧字阶）、SLUGGISH-MICRO-INTERACTION（仅严查高频工具按钮/下拉/Tab 拖沓 >300ms，不误杀创意仪式感动效）与 REDUCED-MOTION-RESPECT（prefers-reduced-motion: reduce 实测收敛）。";

  const weights: Record<string, number> = {
    clarity: axes.user_expertise <= 2 || axes.primary_intent >= 4 ? 5 : 3,
    visual_craft: 4,
    aesthetic: resolvedSurface === "persuade" || resolvedSurface === "experience" ? 5 : 4,
    ai_slop: 5,
    copy_redundancy: resolvedSurface === "operate" || axes.usage_frequency >= 4 ? 5 : 4,
    flow_coherence: resolvedSurface === "operate" || axes.action_risk >= 3 ? 5 : 4,
    ai_native_ux: context.platform === "ai_native" ? 5 : 3,
    interaction_feedback: axes.usage_frequency >= 4 || axes.action_risk >= 4 ? 5 : 4,
    microcopy: axes.user_expertise <= 2 || axes.action_risk >= 4 ? 5 : 4,
    cognitive_load: axes.usage_frequency >= 4 || axes.user_expertise <= 2 ? 5 : 4,
    edge_case: axes.action_risk >= 4 || axes.mobility_context >= 4 ? 5 : 4,
  };

  const mergedBenchmarks =
    context.reference_benchmarks.length > 0
      ? context.reference_benchmarks
      : resolvedContract.reference_benchmarks.length > 0
        ? resolvedContract.reference_benchmarks
        : resolvedPersonal.favorite_benchmarks;

  const mergedPetPeeves = Array.from(
    new Set([...resolvedPersonal.pet_peeves, ...resolvedContract.pet_peeves]),
  );

  return {
    calibration_mode: context.calibration_mode,
    calibration_warning:
      context.calibration_mode === "uncalibrated"
        ? "当前尚未完成 Stage 0 语境校准！请先观察首屏或读取产品说明后执行 `ux-critic session calibrate`，避免拿错尺子评审。"
        : null,
    resolved_surface_mode: resolvedSurface,
    surface_mode_guidance: surfaceGuidance,
    ai_slop_calibration_note: aiSlopNote,
    copy_economy_guidance: copyEconomyGuidance,
    flow_coherence_guidance: flowCoherenceGuidance,
    micro_craft_and_subtraction_guidance: microCraftAndSubtractionGuidance,
    creative_preservation_guidance: creativePreservationGuidance,
    ai_native_ux_guidance: aiNativeUxGuidance,
    calm_ui_and_motion_guidance: calmUiAndMotionGuidance,
    axes_summary: {
      user_expertise: axisLabel(axes.user_expertise, "首次访客/新手", "混合用户", "专业熟手"),
      usage_frequency: axisLabel(axes.usage_frequency, "低频/一次性", "中频", "每日高频"),
      action_risk: axisLabel(axes.action_risk, "低风险可逆", "中风险", "高风险不可逆"),
      primary_intent: axisLabel(axes.primary_intent, "纯粹效率工具", "平衡型", "品牌/转化导向"),
      mobility_context: axisLabel(axes.mobility_context, "桌面专注", "跨端兼顾", "移动碎片/单手"),
    },
    dimension_weights: weights,
    layer0_personal_taste_profile: resolvedPersonal,
    layer1_universal_hygiene: UNIVERSAL_HYGIENE_RULES,
    layer2_calibrated_guidance: calibratedGuidance,
    layer2_anti_misdiagnosis: antiMisdiagnosis,
    layer3_project_contract: {
      source_path: resolvedContract.source_path,
      reference_benchmarks: mergedBenchmarks,
      tone_notes: resolvedContract.tone_notes,
      pet_peeves: mergedPetPeeves,
      intentional_tradeoffs: resolvedContract.intentional_tradeoffs,
    },
  };
}
