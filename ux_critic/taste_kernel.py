"""3-Layer Taste Lens: Universal Hygiene + 5-Axis Dynamic Context + Project Contract."""

from __future__ import annotations

import json
import tomllib
from pathlib import Path
from typing import Any

from .models import ContextAxes, ProductContext, ProjectTasteContract

UNIVERSAL_HYGIENE_RULES: list[dict[str, str]] = [
    {
        "id": "HYGIENE-01",
        "name": "即时交互反馈 (<=150ms)",
        "rule": "任何用户点击、输入或提交动作，必须在 150ms 内给出明确的视觉或状态反馈；异步操作必须防重并展示局部进度，绝不允许假死让用户反复点击。",
    },
    {
        "id": "HYGIENE-02",
        "name": "容错与零数据丢失",
        "rule": "表单校验失败、网络超时或接口 500 报错时，绝不允许清空用户已填写的内容，且必须提供清晰的原因说明与原地重试路径。",
    },
    {
        "id": "HYGIENE-03",
        "name": "基础可读性与视觉完整性",
        "rule": "不得出现文字重叠、意外裁切且无提示、对比度不足导致难以辨认、容器溢出或非预期横向滚动条。",
    },
    {
        "id": "HYGIENE-04",
        "name": "承诺与结果一致 (Honest Affordance)",
        "rule": "长得像按钮的必须可点，不可点的必须有明确禁用态或移除；文案承诺的结果必须与实际动作一致（例如点‘取消’不该保留副作用，点‘保存’刷新不该丢失）。",
    },
    {
        "id": "HYGIENE-05",
        "name": "边界态体面兜底",
        "rule": "空状态、加载态、错误态、超长文本和极限视口下不得出现原始堆栈/技术字段名/布局坍塌。",
    },
]

DEFAULT_CONTRACT_FILENAMES = (
    ".ux-critic.toml",
    ".ux-critic.json",
    "ux-critic.toml",
    "ux-critic.json",
)


def load_taste_contract(config_path: str | Path | None = None, search_dir: str | Path | None = None) -> ProjectTasteContract:
    """Load Layer 3 Project Taste Contract from TOML or JSON."""
    path: Path | None = None
    if config_path:
        path = Path(config_path).expanduser().resolve()
        if not path.exists():
            raise FileNotFoundError(f"Taste contract file not found: {path}")
    else:
        base = Path(search_dir or Path.cwd()).resolve()
        for name in DEFAULT_CONTRACT_FILENAMES:
            candidate = base / name
            if candidate.exists():
                path = candidate
                break

    if path is None:
        return ProjectTasteContract()

    raw_text = path.read_text(encoding="utf-8")
    if path.suffix.lower() == ".toml":
        data = tomllib.loads(raw_text)
    elif path.suffix.lower() == ".json":
        data = json.loads(raw_text)
    else:
        raise ValueError(f"Unsupported taste contract format '{path.suffix}'. Use .toml or .json.")

    data["source_path"] = str(path)
    return ProjectTasteContract.model_validate(data)


def merge_contract_into_context(context: ProductContext, contract: ProjectTasteContract) -> ProductContext:
    """Apply Layer 3 defaults into ProductContext where the CLI did not explicitly override."""
    merged = context.model_copy(deep=True)
    if not merged.summary and contract.summary:
        merged.summary = contract.summary
    if not merged.target_user and contract.target_user:
        merged.target_user = contract.target_user
    if contract.platform and merged.calibration_mode == "uncalibrated":
        merged.platform = contract.platform
    if contract.reference_benchmarks and not merged.reference_benchmarks:
        merged.reference_benchmarks = list(contract.reference_benchmarks)
    if contract.axes and merged.calibration_mode == "uncalibrated":
        axes_data = merged.axes.model_dump()
        for key, value in contract.axes.items():
            if key in axes_data:
                axes_data[key] = value
        merged.axes = ContextAxes.model_validate(axes_data)
        merged.calibration_mode = "explicit"
    return merged


def _axis_label(value: int, low: str, mid: str, high: str) -> str:
    if value <= 2:
        return f"{value}/5 ({low})"
    if value == 3:
        return f"{value}/5 ({mid})"
    return f"{value}/5 ({high})"


def build_active_taste_lens(
    context: ProductContext,
    contract: ProjectTasteContract | None = None,
) -> dict[str, Any]:
    """Compute the active calibrated Taste Lens from Layer 1 + Layer 2 (5 axes) + Layer 3."""
    contract = contract or ProjectTasteContract()
    axes = context.axes

    calibrated_guidance: list[str] = []
    anti_misdiagnosis: list[str] = []

    # Axis 1: User Expertise (1=novice .. 5=power user)
    if axes.user_expertise <= 2:
        calibrated_guidance.append(
            "面向首次/轻度用户：严查 5 秒首屏理解成本、专业术语/黑话、空状态下一步引导与明显的主路径视觉锚点。"
        )
        anti_misdiagnosis.append("不要要求增加复杂高级快捷键配置；清晰易懂优先于极致操作速度。")
    elif axes.user_expertise >= 4:
        calibrated_guidance.append(
            "面向专业熟手：严查操作效率、键盘可达性、渐进式披露、信息扫描效率与不必要的打断式新手引导。"
        )
        anti_misdiagnosis.append("不要把合理的专业术语或紧凑的信息密度误判为‘门槛太高/不够极简’。")
    else:
        calibrated_guidance.append("面向混合受众：主路径要让新人 5 秒看懂，高频高级能力应通过渐进式披露提供而不干扰首屏。")

    # Axis 2: Usage Frequency (1=rare .. 5=daily high-frequency)
    if axes.usage_frequency >= 4:
        calibrated_guidance.append(
            "每日高频场景：严查重复操作步数、多余弹窗、拖沓动效（>300ms）与视觉疲劳（高饱和噪音、多余边框阴影）。"
        )
        anti_misdiagnosis.append("不要为了‘好看’而建议增加夸张的入场动效或宽大营销式留白，这会伤害高频效率。")
    elif axes.usage_frequency <= 2:
        calibrated_guidance.append(
            "低频/一次性流程：用户不会记住界面结构，严查步骤进度感、明确预期说明、关键条款可读性与随时可回退修改的安全感。"
        )
    else:
        calibrated_guidance.append("中频使用场景：兼顾回访时的肌肉记忆稳定性与关键节点的清晰提示。")

    # Axis 3: Action Risk (1=low reversible .. 5=high irreversible)
    if axes.action_risk >= 4:
        calibrated_guidance.append(
            "高风险/不可逆操作：必须严查是否存在‘有益摩擦 (Good Friction)’——破坏性或资金/权限动作必须明示影响范围、二次确认或二次输入校验，严禁轻飘飘一键触发。"
        )
        anti_misdiagnosis.append("不要把高危操作的确认弹窗或核对摘要误判为‘步骤繁琐’——这里的摩擦是有益的。")
    elif axes.action_risk <= 2:
        calibrated_guidance.append(
            "低风险可逆操作：推崇即时响应 + Undo（撤销）机制，严查对普通编辑/归档/删除滥用阻塞式确认弹窗。"
        )
    else:
        calibrated_guidance.append("中等风险场景：普通操作保持丝滑，仅对批量或不可逆操作施加明确确认。")

    # Axis 4: Primary Intent (1=utility/efficiency .. 5=brand/emotion/conversion)
    if axes.primary_intent <= 2:
        calibrated_guidance.append(
            "工具/效率导向：界面本身应克制隐形，让用户的数据和任务成为主角；严查装饰性视觉噪音、花哨徽章与自嗨营销文案。"
        )
    elif axes.primary_intent >= 4:
        calibrated_guidance.append(
            "品牌/增长/转化导向：严查首屏价值主张冲击力、社会认同/信任背书、CTA 视觉焦点唯一性、品牌调性统一与微文案的情绪共鸣。"
        )
        anti_misdiagnosis.append("不要拿极简工具的冷淡标准去否定合理的品牌表现力与转化引导，应评判其是否真诚且不廉价。")
    else:
        calibrated_guidance.append("体验与转化并重：既要传达清晰产品价值与专业信任感，又不能靠弹窗/视觉压迫感骚扰用户。")

    # Axis 5: Mobility Context (1=desktop focused .. 5=mobile on-the-go)
    if axes.mobility_context >= 4:
        calibrated_guidance.append(
            "移动/碎片场景权重极高：严查 375px 窄屏适配、拇指热区 (>=44px)、底部安全区/软键盘遮挡、单手操作顺手度及弱网/切后台恢复能力。"
        )
    elif axes.mobility_context <= 2:
        calibrated_guidance.append(
            "桌面专注场景为主：严查宽屏空间利用、多栏信息层级、鼠标 Hover 反馈、窗口缩放自适应及键盘快捷键流。"
        )
        anti_misdiagnosis.append("若明确为纯桌面工作台，移动端仅检查不彻底崩坏即可，不必按 C 端手机 App 标准苛求单手操作。")
    else:
        calibrated_guidance.append("跨端兼顾：桌面端严查视觉工艺与信息层级，移动端严查热区、溢出与核心流程可达性。")

    # Dynamic dimension weights (1..5)
    weights = {
        "clarity": 5 if axes.user_expertise <= 2 or axes.primary_intent >= 4 else 3,
        "visual_craft": 4 if axes.primary_intent >= 4 else 4,
        "interaction_feedback": 5 if axes.usage_frequency >= 4 or axes.action_risk >= 4 else 4,
        "microcopy": 5 if axes.user_expertise <= 2 or axes.action_risk >= 4 else 4,
        "cognitive_load": 5 if axes.usage_frequency >= 4 or axes.user_expertise <= 2 else 4,
        "edge_case": 5 if axes.action_risk >= 4 or axes.mobility_context >= 4 else 4,
    }

    return {
        "calibration_mode": context.calibration_mode,
        "calibration_warning": (
            "当前尚未完成 Stage 0 语境校准！请先观察首屏或读取产品说明后执行 `ux-critic session calibrate`，"
            "避免拿错尺子评审。"
            if context.calibration_mode == "uncalibrated"
            else None
        ),
        "axes_summary": {
            "user_expertise": _axis_label(axes.user_expertise, "首次访客/新手", "混合用户", "专业熟手"),
            "usage_frequency": _axis_label(axes.usage_frequency, "低频/一次性", "中频", "每日高频"),
            "action_risk": _axis_label(axes.action_risk, "低风险可逆", "中风险", "高风险不可逆"),
            "primary_intent": _axis_label(axes.primary_intent, "纯粹效率工具", "平衡型", "品牌/转化导向"),
            "mobility_context": _axis_label(axes.mobility_context, "桌面专注", "跨端兼顾", "移动碎片/单手"),
        },
        "dimension_weights": weights,
        "layer1_universal_hygiene": UNIVERSAL_HYGIENE_RULES,
        "layer2_calibrated_guidance": calibrated_guidance,
        "layer2_anti_misdiagnosis": anti_misdiagnosis,
        "layer3_project_contract": {
            "source_path": contract.source_path,
            "reference_benchmarks": context.reference_benchmarks or contract.reference_benchmarks,
            "tone_notes": contract.tone_notes,
            "pet_peeves": contract.pet_peeves,
            "intentional_tradeoffs": [t.model_dump() for t in contract.intentional_tradeoffs],
        },
    }
