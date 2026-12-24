#!/usr/bin/env python3
"""Compile root Markdown knowledge base into studio/src/generated/kb-ir.json.

Single-source compiler (zero third-party dependencies, Python 3.10+).
Reuses scripts/sync_picker.py for guides/01..05 section 4.1/4.2 parity.

Usage:
  python studio/scripts/build_kb_ir.py          # Generate kb-ir.json (if changed) and run checks
  python studio/scripts/build_kb_ir.py --check  # Assert integrity & parity without writing files
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
import textwrap
from pathlib import Path
from typing import Any

# Prevent creating __pycache__ inside root scripts/ when importing sync_picker
sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[2]
OUT_PATH = ROOT / "studio" / "src" / "generated" / "kb-ir.json"

SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import sync_picker  # noqa: E402

DOMAIN_SECTION_MAP = {
    "一、": ("visual", "平面视觉与排版"),
    "二、": ("3d", "三维造型与光影"),
    "三、": ("motion", "动态与声画物理"),
    "四、": ("perf", "交互与性能兼容"),
}

WARZONE_DOMAIN_MAP = {
    "网页": ("web", "交互网页"),
    "场景": ("world", "3D 数字场景"),
    "短片": ("film", "影视短片"),
    "演示": ("deck", "交互演示文稿"),
    "游戏": ("game", "浏览器小游戏"),
    "验收": ("qa", "质量验收"),
}

DOMAIN_ORDER = [
    ("visual", "平面视觉与排版"),
    ("3d", "三维造型与光影"),
    ("motion", "动态与声画物理"),
    ("perf", "交互与性能兼容"),
    ("web", "交互网页"),
    ("world", "3D 数字场景"),
    ("film", "影视短片"),
    ("deck", "交互演示文稿"),
    ("game", "浏览器小游戏"),
    ("qa", "质量验收"),
]

# Explicit high-precision aliases per term id for reverse-linking guide prompt lines.
# Pure ASCII alphanumeric aliases use word boundaries to avoid mid-identifier matches.
TERM_ALIASES: dict[str, list[str]] = {
    # visual (learn/01)
    "whitespace": ["留白", "padding-block", "60ch", "垂直节律", "Vertical Rhythm", "Whitespace"],
    "grid-overflow": ["12-Column Grid", "12 列", "栅格", "scrollWidth", "innerWidth", "overflow", "390×844", "390x844", "零溢出", "横向溢出"],
    "hierarchy-scale": ["Type Scale", "字号阶梯", "clamp(32px", "2.25x", "H1", "Visual Hierarchy", "视觉层级", "行高", "line-height"],
    "bento": ["Bento", "便当盒"],
    "gestalt": ["Gestalt", "格式塔", "padding", "gap", "粘连", "内窄外宽", "亲密性", "内边距", "间距"],
    "asymmetric-radius": ["Asymmetric", "非对称", "Role-Based Radius", "角色化圆角", "圆角", "60/40", "标签 4px"],
    "color-603010": ["60-30-10", "Hue-Rotation", "色相偏移", "琥珀强调", "陶土红", "高亮强调色", "主色"],
    "color-script": ["Color Script", "色彩情绪", "情绪节奏", "情绪脚本", "暗色", "明暗"],
    "tonal-hairline": ["Hairline", "极细边框", "灰阶海拔", "冷炭灰", "1px rgba", "1px 细", "冷灰描边", "Tonal Elevation", "#0E0F12", "#16181D"],
    "glass-grain": ["backdrop-filter", "玻璃", "Glassmorphism", "噪点", "颗粒", "Film Grain", "feTurbulence", "磨砂"],
    "typography-styles": ["Precision Dark", "Swiss Style", "Editorial", "Minimalist Daylight", "Neubrutalism", "新粗野", "衬线", "tabular-nums", "等宽数字", "Inter", "Geist", "风格", "画风", "流派", "字体"],
    "tokens-wcag-states": ["Design Tokens", "WCAG", "对比度", "4.5:1", "3.0:1", ":focus-visible", ":hover", "Loading", "Empty State", "Error", "令牌", "变量表", "--bg-base", "状态机", "完整状态"],
    # 3d (learn/02)
    "bevel": ["Bevel", "Chamfer", "微倒角", "倒角", "圆角边缘"],
    "topology-normals": ["Topology", "Normals", "拓扑", "法线", "朝外", "双面"],
    "z-fighting": ["Z-fighting", "深度缓冲", "共面", "Z-fighting 闪烁", "共面闪烁", "2mm", "polygonOffset"],
    "real-scale": ["真实物理尺度", "1 单位", "1 unit = 1m", "米制", "Real-World Scale", "Texel Density", "纹素密度", "真实比例"],
    "silhouette-cutaway": ["Silhouette", "Cutaway", "剪影", "剖面", "爆炸拆解", "模块化", "Modular", "层次"],
    "pbr-roughness": ["PBR", "roughness", "粗糙度", "metalness", "金属度", "微瑕疵", "CanvasTexture", "划痕", "程序化纹理", "材质"],
    "sss-refraction": ["SSS", "次表面散射", "Transmission", "IOR", "Fresnel", "折射", "玻璃", "透光"],
    "custom-shader": ["Shader", "GLSL", "WGSL", "TSL", "着色器", "NodeMaterial", "ShaderMaterial"],
    "ibl-three-point": ["RoomEnvironment", "IBL", "HDRI", "三点光", "三点布光", "环境光", "PMREMGenerator", "Key/Fill/Rim"],
    "shadow-aces": ["PCFShadowMap", "PCFSoftShadowMap", "ACES", "AgX", "toneMapping", "shadow.bias", "接触阴影", "色调映射", "过曝"],
    "baking-post-budget": ["EffectComposer", "RenderPipeline", "SSAO", "后处理", "烘焙", "Light Baking", "Bloom", "Tier 1", "Tier 2", "分档"],
    # motion (learn/03)
    "easing-spring": ["cubic-bezier", "Easing", "缓动", "Spring", "弹簧", "阻尼", "禁用 linear", "匀速", "0.22, 1, 0.36, 1"],
    "stagger-micro": ["Stagger", "交错", "微交互", "Micro-interaction", "40~60ms", "按压", "弹入"],
    "zero-cls": ["Zero CLS", "CLS = 0", "CLS", "transform", "opacity", "ResizeObserver", "GPU 合成", "布局偏移", "重排"],
    "character-motion": ["Anticipation", "Follow-through", "预备动作", "跟随重叠", "IK", "FK", "惯性", "蓄力", "角色动画"],
    "camera-staging": ["Staging", "Orbit", "Dolly", "DoF", "Rack Focus", "运镜", "机位", "景深", "推拉", "环绕", "焦点"],
    "fx-sim": ["粒子", "Particle", "风场", "布料", "Cloth", "雨雪", "微尘", "涟漪", "Noise"],
    "audio-lifecycle": ["AudioContext", "Web Audio", "Foley", "Room Tone", "Ducking", "静音", "pointerdown", "底噪", "拟音", "音频", "配乐", "音效"],
    # perf (learn/04)
    "state-feedback": ["State Machine", "状态机", "即时反馈", "100ms", "Affordance", "Loading", "Empty State", "Error", "状态", "防狂点"],
    "mobile-a11y": ["44×44", "44x44", "44px", "a11y", "无障碍", "prefers-reduced-motion", "减弱动态", "keyboard", "键盘", "触控", "热区", "Tab", "aria-"],
    "fps-drawcalls": ["16.7ms", "Draw Calls", "DrawCall", "InstancedMesh", "LOD", "60 FPS", "60FPS", "实例化", "合批", "帧率", "帧预算"],
    "svg-canvas-preloader": ["autoReset", "renderer.info", "Preloader", "预加载", "SVG", "Canvas 2D", "剖析", "compile"],
    "delivery-cors": ["file://", "CORS", "importmap", "isSecureContext", "Draco", "KTX2", "wasm", "basis", "单文件", "离线", "本地服务", "Vite", "WebGPU"],
    # web (learn/05)
    "web-spine": ["Spine", "核心主张", "唯一核心"],
    "web-hero-cta": ["Hero", "CTA", "首屏", "100vh", "行动号召"],
    "web-pacing-proof": ["Proof Chain", "Section Pacing", "证据链", "叙事分段", "叙事顺序"],
    "web-literal-copy": ["Literal Copy", "Lorem ipsum", "99.9%", "假数据", "实值", "业务文案"],
    "web-scrollytelling": ["Scrollytelling", "Lenis", "ScrollTrigger", "lagSmoothing", "gsap.ticker", "滚动叙事"],
    "web-parallax": ["Parallax", "视差", "translate3d"],
    "web-dom-canvas": ["DOM + Canvas", "DOM/Canvas", "语义化 HTML", "WebGL 纹理", "混合架构"],
    "web-spotlight-magnetic": ["Cursor Spotlight", "Magnetic Button", "聚光灯", "磁吸", "原生鼠标", "光标"],
    "web-scope-lock": ["Scope Lock", "范围冻结", "Stage 1 Gate", "5 行", "逐段精修", "5 阶段"],
    # world (learn/06)
    "world-terrain": ["FBM", "Simplex", "高度图", "地形", "terrain", "heightmap", "山脉", "坡度", "散播"],
    "world-fmb-leading": ["前中远景", "F/M/B", "Leading Lines", "视线引导", "框景", "构图"],
    "world-set-dressing": ["Environmental Storytelling", "Set Dressing", "环境叙事", "布景", "磨损", "青苔", "细节"],
    "world-sky-fog": ["SkyMesh", "FogExp2", "大气散射", "指数雾", "天色", "天空", "地平线"],
    "world-water": ["WaterMesh", "水体", "涟漪", "波纹", "倒影", "water"],
    "world-stylized": ["Stylized", "Toon", "Ink-wash", "Low-Poly", "水墨", "卡通", "低多边形", "风格化"],
    "world-cruise-audio": ["巡航", "漫游", "Cruise", "Free Roam", "WASD", "声景", "环境风", "环境音"],
    # film (learn/07)
    "film-arc-shotlist": ["Narrative Arc", "Beat Sheet", "Shot List", "分镜表", "叙事弧", "节拍表", "逐镜"],
    "film-animatic": ["Animatic", "Previs", "动态分镜", "预演", "低采样"],
    "film-shot-progression": ["Establishing", "Close-up", "景别", "远景", "中景", "特写"],
    "film-match-jlcut": ["Match Cut", "J-cut", "L-cut", "Cross Dissolve", "匹配剪辑", "叠化", "切镜"],
    "film-aspect-ratio": ["2.39:1", "16:9", "画幅", "宽银幕", "Aspect Ratio", "安全区"],
    "film-agx-aces": ["AgX", "ACES", "色彩管理", "滚降", "高光滚降", "高光不惨白"],
    "film-grading-lut": ["LUT", "Grading", "调色", "胶片"],
    "film-compositing": ["Compositing", "Render Passes", "Z Depth", "Mist", "分层合成", "通道", "EXR"],
    "film-mg-beatsync": ["Remotion", "Manim", "Motion Graphics", "Beat Sync", "卡点", "鼓点", "动态图形"],
    "film-render-spec": ["H.264", "yuv420p", "MP4", "抽帧", "输出帧率", "24fps", "60fps", "Render Spec", "交付规格"],
    # deck (learn/08)
    "deck-spine-talktrack": ["Talk Track", "讲稿", "备注栏", "备注抽屉", "N 键", "Spine"],
    "deck-one-idea": ["One Idea", "Action Title", "一页一核心", "结论标题", "45 字", "Bullet"],
    "deck-master-beat": ["Master Layout", "Page Beat", "母版", "翻页节拍", "标题锚点"],
    "deck-progressive": ["Progressive Disclosure", "渐进式披露", "分步高亮", "逐步展开"],
    "deck-metrics-dataviz": ["Hero Metrics", "DataViz", "大号指标", "图表降噪", "数据焦点"],
    "deck-magic-move": ["Magic Move", "Spatial Morph", "神奇移动", "空间变形", "共用元素"],
    "deck-exploded-view": ["Exploded View", "Callouts", "爆炸拆解", "悬浮标注", "标签投影"],
    "deck-explorable": ["Explorable", "Simulation", "参数滑块", "滑块", "交互式原理"],
    "deck-presenter-controls": ["Presenter", "演讲者", "快捷键", ".pptx", "方向键", "全屏"],
    # game (learn/09)
    "game-core-loop": ["Core Loop", "核心循环", "一键重开", "Instant Restart", "重开", "胜负", "闭环"],
    "game-grayboxing": ["Grayboxing", "灰盒", "原型测试", "关卡几何"],
    "game-difficulty": ["Difficulty Curve", "难度曲线", "数值平衡", "前 20 秒", "波浪"],
    "game-feel": ["Game Feel", "Juice", "Hitstop", "Screen Shake", "打击感", "顿帧", "震屏", "FOV", "火花"],
    "game-controller-deadzone": ["Banking", "Deadzone", "死区", "侧倾", "压弯", "控制器"],
    "game-coyote-buffering": ["Coyote Time", "Input Buffering", "土狼时间", "输入缓冲", "100ms", "120ms", "宽限", "提前按"],
    "game-timestep": ["deltaTime", "Fixed Timestep", "1/60s", "Math.min", "0.05", "钳位", "固定物理步长", "累加器", "60Hz", "144Hz"],
    "game-collider-ccd": ["Collider", "Hitbox", "Rapier", "CCD", "碰撞体", "连续碰撞", "穿模", "穿透"],
    "game-iframes": ["i-frames", "Invincibility", "无敌帧", "0.8s", "无敌闪烁", "扣血"],
    "game-navmesh-steering": ["NavMesh", "Steering", "导航网格", "寻路", "避障", "追人"],
    "game-hud-diegetic": ["HUD", "Diegetic UI", "抬头显示", "内嵌界面", "仪表", "四角"],
    # qa
    "qa-state-feedback": ["Smoke Test", "冒烟测试", "Regression", "回归", "QA Self-Check", "自查", "Console 0", "报错", "Device Matrix", "验收"],
    # 22 new gap terms (learn/02..09 & qa)
    "light-reflection-probes": ["Light Probes", "Reflection Probes", "光照探针", "反射探针"],
    "hybrid-bounce-gi": ["Hybrid 1-Bounce GI", "1-Bounce GI", "单次弹射", "动静混合", "RSM", "VPL"],
    "auto-exposure-hdr": ["Auto-Exposure", "Eye Adaptation", "WebGPU HDR", "自动曝光", "锁定曝光"],
    "delit-weathering": ["Delit Albedo", "去高光", "程序化磨损", "Weathering Mask"],
    "raymarching-sdf": ["Raymarching", "Signed Distance Fields", "SDF", "光线步进", "有向距离场"],
    "portal-hierarchical-culling": ["Portal Culling", "PVS", "Hierarchical Distance Culling", "门户裁剪", "层级距离剔除"],
    "world-gobo-caustics-cad": ["Gobo", "Caustics", "Parametric CAD", "CSG", "Manifold Mesh", "焦散", "彩窗投影"],
    "bodycam-optics": ["Body-Cam", "Helmet-Cam", "Head-Bob", "位移耦合步幅", "胸挂镜", "桶形畸变"],
    "acoustic-portal": ["Acoustic Portal", "Room-to-Room Reverb", "Dynamic Resolution", "声学门洞", "跨房混响", "动态分辨率"],
    "game-viewmodel-layer": ["Viewmodel Layer", "clearDepth", "VIEW_LAYER", "独立视图层", "深度清空"],
    "game-time-dilation": ["Time Dilation", "Multi-Timescale", "worldDt", "playerDt", "分层时间尺度", "子弹时间"],
    "game-bvh-capsule": ["three-mesh-bvh", "Mesh BVH", "Capsule Sweep", "moveCapsule", "BVH", "胶囊体扫掠"],
    "film-native-av-multicam": ["Native Audio-Video", "Multicam Melody Cut", "Multicam", "原生音视频", "多机位旋律剪辑"],
    "film-baked-performance": ["Single Baked Performance Track", "Single Baked Performance", "单一表演曲线", "帧锁定声画同步"],
    "film-offline-capture": ["Offline Deterministic Frame-Stepping Capture", "Offline Frame-Stepping", "离线逐帧捕获", "确定性逐帧捕获"],
    "film-temporal-watchdog": ["Temporal Denoising", "Chunked Render Watchdog", "路径时序降噪", "黑帧看门狗", "看门狗"],
    "film-word-alignment-hyperframes": ["Word-Level Forced Alignment", "HyperFrames", "Night Readability Floor", "逐词时间戳", "暗场手机可读底线", "暗场可读底线"],
    "web-native-scroll-vt": ["View Transitions", "startViewTransition", "animation-timeline", "Scroll-Driven", "滚动驱动动画"],
    "deck-cinema-branching": ["Auto-Play Cinema Mode", "Auto-Play Cinema", "Interactive Takeover", "Branching State", "影院自动放映", "分支状态机"],
    "deck-spatial-metaphor-scrubber": ["Scale-Escalation Spatial Metaphor", "Split-World Scrubber", "Stage-Cue", "@media print", "跨尺度物理隐喻", "双世界对比幕帘"],
    "qa-agent-contract-stubs": ["TEAM.md", "Interface Contract", "?stub=", "Module Stubs", "接口契约", "替身桩"],
    "qa-shot-harness-ref-anchor": ["shot.mjs", "Threshold Pixel-Diff", "Reference Anchoring", "Deterministic Shot Harness", "参考图锚定", "六视图", "确定性拍图"],
}


def normalize_lf(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def compute_content_hash(source_files: list[Path], root: Path = ROOT) -> str:
    h = hashlib.sha256()
    for p in sorted(source_files, key=lambda x: x.relative_to(root).as_posix()):
        rel = p.relative_to(root).as_posix()
        data = normalize_lf(p.read_text(encoding="utf-8")).encode("utf-8")
        h.update(rel.encode("utf-8"))
        h.update(b"\x00")
        h.update(data)
        h.update(b"\x00")
    return h.hexdigest()[:16]


def extract_term_links(markdown: str, anchor_to_id: dict[str, str], self_id: str) -> list[str]:
    """Extract unique learn term IDs referenced in markdown (excluding guides/reference/self)."""
    out: list[str] = []
    seen: set[str] = set()
    for href in re.findall(r"\]\(([^)]+)\)", markdown):
        if "guides/" in href or "reference/" in href:
            continue
        if "#" not in href:
            continue
        if href.startswith("#") or "learn/" in href or re.match(r"^\./0[1-9]-", href):
            anchor = href.split("#", 1)[1].strip()
            target_id = anchor_to_id.get(anchor)
            if target_id and target_id != self_id and target_id not in seen:
                seen.add(target_id)
                out.append(target_id)
    return out


def parse_glossary(glossary_path: Path) -> list[dict[str, Any]]:
    text = normalize_lf(glossary_path.read_text(encoding="utf-8"))
    current_domain: tuple[str, str] | None = None
    used_ids: set[str] = set()
    entries: list[dict[str, Any]] = []

    for line in text.splitlines():
        if line.startswith("## "):
            for prefix, dom in DOMAIN_SECTION_MAP.items():
                if prefix in line:
                    current_domain = dom
                    break
            else:
                if "五、" in line:
                    current_domain = None  # per-row domain column
            continue

        if not (line.startswith("| ") and "](./learn/" in line):
            continue

        cols = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cols) == 5:
            if current_domain is None:
                raise ValueError(f"Glossary 5-col row outside section 1-4: {line}")
            domain_id, domain_label = current_domain
            nick, term_col, one_liner, learn_col, ref_col = cols
        elif len(cols) == 6:
            wz_key = cols[0].replace("**", "").strip()
            if wz_key not in WARZONE_DOMAIN_MAP:
                raise ValueError(f"Unknown warzone domain '{wz_key}' in glossary row: {line}")
            domain_id, domain_label = WARZONE_DOMAIN_MAP[wz_key]
            nick, term_col, one_liner, learn_col, ref_col = cols[1:]
        else:
            raise ValueError(f"Unexpected glossary column count ({len(cols)}): {line}")

        # Always parse href (NEVER display text — lines 83-119 display learn/05#... while href points to learn/06..09)
        m_learn = re.search(r"\(\./([^)#]+)#([^)]+)\)", learn_col)
        if not m_learn:
            raise ValueError(f"Cannot parse learn href in glossary row: {line}")
        learn_file, learn_anchor = m_learn.group(1).strip(), m_learn.group(2).strip()

        term_id = learn_anchor if learn_anchor not in used_ids else f"{domain_id}-{learn_anchor}"
        if term_id in used_ids:
            raise ValueError(f"Duplicate normalized term id '{term_id}' in glossary row: {line}")
        used_ids.add(term_id)

        m_name = re.match(r"^\*\*(.+?)\*\*\s*/\s*`([^`]+)`$", term_col)
        if m_name:
            zh_name, en_name = m_name.group(1).strip(), m_name.group(2).strip()
        else:
            parts = [p.strip().strip("*`") for p in term_col.split("/", 1)]
            zh_name = parts[0]
            en_name = parts[1] if len(parts) > 1 else parts[0]

        ref_anchor: str | None = None
        m_ref = re.search(r"\(\./reference/[^)#]+#(ref-[^)]+)\)", ref_col)
        if m_ref:
            ref_anchor = m_ref.group(1).strip()

        entries.append(
            {
                "id": term_id,
                "domain": domain_id,
                "domainLabel": domain_label,
                "nickname": nick.strip(),
                "zhName": zh_name,
                "enName": en_name,
                "oneLiner": one_liner.strip(),
                "learnFile": learn_file,
                "learnAnchor": learn_anchor,
                "referenceAnchor": ref_anchor,
            }
        )

    return entries


def extract_details(chunk: str) -> tuple[dict[str, str] | None, str]:
    """Extract first <details>...</details> block and return (deepDive, chunk_without_details)."""
    m = re.search(r"<details>\s*<summary>(.*?)</summary>(.*?)</details>", chunk, re.S)
    if not m:
        return None, chunk
    summary = m.group(1).strip()
    body = m.group(2).strip()
    remainder = (chunk[: m.start()] + chunk[m.end() :]).strip()
    return {"summary": summary, "markdown": body}, remainder


def parse_learn_01_04(path: Path, rel_file: str) -> dict[str, dict[str, Any]]:
    text = normalize_lf(path.read_text(encoding="utf-8"))
    sections: dict[str, dict[str, Any]] = {}
    parts = re.split(r"(?=### <a id=\"[^\"]+\"></a>)", text)
    for part in parts[1:]:
        part = part.split("\n## ", 1)[0]
        m_head = re.match(r'^### <a id="([^"]+)"></a>\s*(.+)', part)
        if not m_head:
            continue
        anchor, heading = m_head.group(1).strip(), m_head.group(2).strip()
        raw_body = part[m_head.end() :].strip()
        # Strip trailing horizontal rule separator
        raw_body = re.sub(r"\n---\s*$", "", raw_body).strip()

        deep_dive, body_no_det = extract_details(raw_body)
        # Drop trailing engineering ref link line
        body_no_det = re.sub(r"\n\*\*查看工程硬指标\*\*[:：].*$", "", body_no_det, flags=re.M).strip()

        symptom = ""
        m_sym = re.search(
            r"^\*\*不加它会怎么(?:丑|卡|坏|崩|翻车|限制)\*\*[:：]\s*(.*?)(?=\n\n|\n\*\*|\n>|\Z)",
            body_no_det,
            re.S | re.M,
        )
        if m_sym:
            symptom = m_sym.group(1).strip()

        metaphor = ""
        m_met = re.search(
            r"^\*\*日常比喻\*\*[:：]\s*(.*?)(?=\n\n|\n\*\*|\n>|\Z)",
            body_no_det,
            re.S | re.M,
        )
        if m_met:
            metaphor = m_met.group(1).strip()

        bq_lines: list[str] = []
        in_bq = False
        for ln in body_no_det.splitlines():
            if ln.startswith(">"):
                in_bq = True
                bq_lines.append(re.sub(r"^>\s?", "", ln))
            elif in_bq and ln.strip() == "":
                bq_lines.append("")
            else:
                in_bq = False
        benchmark_note = "\n".join(bq_lines).strip() or None

        sections[anchor] = {
            "file": rel_file,
            "anchor": anchor,
            "heading": heading,
            "symptom": symptom,
            "metaphor": metaphor,
            "howToUse": None,
            "benchmarkNote": benchmark_note,
            "deepDive": deep_dive,
            "rawMarkdown": part,
        }
    return sections


def parse_learn_05_09(path: Path, rel_file: str) -> dict[str, dict[str, Any]]:
    text = normalize_lf(path.read_text(encoding="utf-8"))
    sections: dict[str, dict[str, Any]] = {}
    parts = re.split(r'(?=<a id="[^"]+"></a>\s*\n### )', text)
    for part in parts[1:]:
        m_head = re.match(r'^<a id="([^"]+)"></a>\s*\n###\s+(.+)', part)
        if not m_head:
            continue
        anchor, heading = m_head.group(1).strip(), m_head.group(2).strip()
        raw_body = part[m_head.end() :].strip()
        raw_body = re.sub(r"\n---\s*$", "", raw_body).strip()

        deep_dive, body_no_det = extract_details(raw_body)

        # Parse top-level bullets `* **<label>**[:：] ...` preserving indented continuation lines
        bullets: list[tuple[str, str]] = []
        cur_label: str | None = None
        cur_first: str = ""
        cur_cont: list[str] = []

        def flush_bullet() -> None:
            nonlocal cur_label, cur_first, cur_cont
            if cur_label is None:
                return
            cont_text = textwrap.dedent("\n".join(cur_cont)).strip()
            combined = "\n".join(p for p in (cur_first.strip(), cont_text) if p)
            bullets.append((cur_label, combined))
            cur_label = None
            cur_first = ""
            cur_cont = []

        for ln in body_no_det.splitlines():
            m_b = re.match(r"^\* \*\*([^*]+)\*\*[:：]\s*(.*)$", ln)
            if m_b:
                flush_bullet()
                cur_label = m_b.group(1).strip()
                cur_first = m_b.group(2)
            elif cur_label is not None:
                if ln.strip() == "" or ln.startswith("  ") or ln.startswith("\t"):
                    cur_cont.append(ln)
                else:
                    flush_bullet()
        flush_bullet()

        symptom = ""
        metaphor = ""
        how_parts: list[str] = []
        for label, content in bullets:
            if label == "没有它会怎么翻车":
                symptom = content.strip()
            elif label == "大白话与比喻":
                metaphor = content.strip()
            elif label in ("怎么用才对", "它解锁了什么", "可验证的同步闭环写法"):
                if content.strip():
                    cleaned = content.strip()
                    how_parts.append(cleaned if label != "可验证的同步闭环写法" else f"**{label}**：\n{cleaned}")

        bq_lines = [re.sub(r"^>\s?", "", ln) for ln in body_no_det.splitlines() if ln.startswith(">")]
        benchmark_note = "\n".join(bq_lines).strip() or None

        sections[anchor] = {
            "file": rel_file,
            "anchor": anchor,
            "heading": heading,
            "symptom": symptom,
            "metaphor": metaphor,
            "howToUse": "\n\n".join(how_parts).strip() or None,
            "benchmarkNote": benchmark_note,
            "deepDive": deep_dive,
            "rawMarkdown": part,
        }
    return sections


def parse_references(ref_dir: Path, root: Path = ROOT) -> dict[str, dict[str, str]]:
    refs: dict[str, dict[str, str]] = {}
    for p in sorted(ref_dir.glob("*.md")):
        rel_file = p.relative_to(root).as_posix()
        text = normalize_lf(p.read_text(encoding="utf-8"))
        matches = list(re.finditer(r'<a id="(ref-[^"]+)"></a>', text))
        for i, m in enumerate(matches):
            anchor = m.group(1).strip()
            start = m.end()
            end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
            chunk = text[start:end].strip()
            chunk = re.sub(r"\n---\s*$", "", chunk).strip()
            m_h = re.search(r"^##\s+(.+)$", chunk, re.M)
            heading = m_h.group(1).strip() if m_h else anchor
            if anchor in refs:
                raise ValueError(f"Duplicate reference anchor '{anchor}' in {rel_file}")
            refs[anchor] = {
                "anchor": anchor,
                "file": rel_file,
                "heading": heading,
                "markdown": chunk,
            }
    return refs


def parse_guide_section2_links(guide_path: Path) -> set[str]:
    text = normalize_lf(guide_path.read_text(encoding="utf-8"))
    m2 = re.search(r"## 2\. .*?(?=\n## |\Z)", text, re.S)
    if not m2:
        return set()
    return set(re.findall(r"\(\.\./learn/[^)#]+#([^)]+)\)", m2.group(0)))


def compile_alias_source(alias: str) -> str:
    escaped = re.escape(alias)
    # Use ASCII word boundaries for all pure ASCII alphanumeric aliases so e.g.
    # 'ToneMapping' doesn't match inside 'ACESFilmicToneMapping' or 'WebGPU' inside 'isWebGPUBackend'.
    if alias.isascii() and re.match(r"^[A-Za-z0-9]+$", alias):
        return rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])"
    return escaped


def get_term_aliases(term_id: str, en_name: str, zh_name: str) -> list[str]:
    # Use curated high-precision aliases to avoid noisy generic stems (e.g. "程序化", "风格", "校准").
    # Only fall back to zh/en name parts when a term has no explicit entry in TERM_ALIASES.
    if term_id in TERM_ALIASES:
        raw_aliases = list(TERM_ALIASES[term_id])
    else:
        raw_aliases = [z.strip() for z in re.split(r"[与、/（）()]", zh_name) if len(z.strip()) >= 2]
        raw_aliases += [e.strip() for e in re.split(r"[/&(),：:]+", en_name) if len(e.strip()) >= 4 and e.isascii()]
    deduped = list(dict.fromkeys(a for a in raw_aliases if a))
    deduped.sort(key=lambda a: (-len(a), a.lower(), a))
    return deduped


def compile_term_pattern(term_id: str, en_name: str, zh_name: str) -> re.Pattern[str]:
    aliases = get_term_aliases(term_id, en_name, zh_name)
    return re.compile("|".join(compile_alias_source(a) for a in aliases), re.I)


def utf16_len(text: str) -> int:
    return len(text.encode("utf-16-le")) // 2


def build_utf16_offset_map(text: str) -> list[int] | None:
    """Return code-point -> UTF-16 code-unit offset map if non-BMP chars exist."""
    if not any(ord(c) > 0xFFFF for c in text):
        return None
    offsets = [0] * (len(text) + 1)
    u16 = 0
    for i, ch in enumerate(text):
        u16 += 2 if ord(ch) > 0xFFFF else 1
        offsets[i + 1] = u16
    return offsets


def match_prompt_row(
    body: str,
    meta: str,
    warzone_id: str,
    compiled_terms: list[tuple[str, re.Pattern[str]]],
    term_domain: dict[str, str],
) -> tuple[list[list[int | str]], list[str]]:
    """Single-pass span and termId extraction for one warzone row or option.

    Overlaps are resolved deterministically: longest span first, earliest start,
    matching warzone domain, then deterministic termId order. Returned spans are
    compact UTF-16 [start, end, termId] triples sorted by start.
    """
    candidates: list[tuple[int, int, str]] = []
    matched_ids: set[str] = set()
    body_len = len(body)

    for term_id, pat in compiled_terms:
        for m in pat.finditer(body):
            start, end = m.span()
            if 0 <= start < end <= body_len:
                matched_ids.add(term_id)
                candidates.append((start, end, term_id))

    if meta:
        for term_id, pat in compiled_terms:
            if term_id not in matched_ids and pat.search(meta):
                matched_ids.add(term_id)

    candidates.sort(
        key=lambda c: (-(c[1] - c[0]), c[0], term_domain[c[2]] != warzone_id, c[2])
    )
    accepted: list[tuple[int, int, str]] = []
    for start, end, term_id in candidates:
        if any(not (end <= a_start or start >= a_end) for a_start, a_end, _ in accepted):
            continue
        accepted.append((start, end, term_id))

    accepted.sort(key=lambda c: (c[0], c[1], c[2]))
    u16_offsets = build_utf16_offset_map(body)
    if u16_offsets is not None:
        spans: list[list[int | str]] = [
            [u16_offsets[s], u16_offsets[e], tid] for s, e, tid in accepted
        ]
    else:
        spans = [[s, e, tid] for s, e, tid in accepted]

    return spans, sorted(matched_ids)


def build_kb_ir(root: Path = ROOT) -> tuple[dict[str, Any], list[Path], list[dict[str, Any]]]:
    glossary_path = root / "GLOSSARY.md"
    learn_files = sorted((root / "learn").glob("0[1-9]-*.md"))
    ref_files = sorted((root / "reference").glob("*.md"))
    guide_files = [root / rel for _, _, rel in sync_picker.WARZONE_SPECS]
    source_files = [glossary_path, *learn_files, *ref_files, *guide_files]

    glossary_entries = parse_glossary(glossary_path)
    references = parse_references(root / "reference", root)

    learn_sections: dict[str, dict[str, Any]] = {}
    for p in learn_files:
        rel = p.relative_to(root).as_posix()
        if re.match(r"^0[1-4]-", p.name):
            parsed = parse_learn_01_04(p, rel)
        else:
            parsed = parse_learn_05_09(p, rel)
        for anchor, sec in parsed.items():
            if anchor in learn_sections:
                raise ValueError(f"Duplicate learn anchor '{anchor}' across learn files ({learn_sections[anchor]['file']} vs {rel})")
            learn_sections[anchor] = sec

    # Map learn anchor -> primary term id (first occurrence in GLOSSARY, so perf owns state-feedback)
    anchor_to_primary_id: dict[str, str] = {}
    for e in glossary_entries:
        anchor_to_primary_id.setdefault(e["learnAnchor"], e["id"])

    # Parse guides via sync_picker for exact 4.1 / 4.2 parity
    raw_warzones = sync_picker.build_warzones(root)
    sec2_map: dict[str, set[str]] = {}
    for wz in raw_warzones:
        sec2_map[wz["id"]] = parse_guide_section2_links(root / wz["file"])

    # Compile one longest-first alternation regex per term (82 patterns total)
    compiled_terms = [
        (e["id"], compile_term_pattern(e["id"], e["enName"], e["zhName"]))
        for e in glossary_entries
    ]
    term_domain = {e["id"]: e["domain"] for e in glossary_entries}

    # Single pass over all warzone rows/options for both spans and termIds
    terms_with_prompt_usage: set[str] = set()
    warzones_full: list[dict[str, Any]] = []
    for wz in raw_warzones:
        base_rows: list[dict[str, Any]] = []
        for row in wz["base"]:
            spans, term_ids = match_prompt_row(
                row["body"],
                row["note"],
                wz["id"],
                compiled_terms,
                term_domain,
            )
            terms_with_prompt_usage.update(term_ids)
            base_rows.append(
                {
                    "note": row["note"],
                    "body": row["body"],
                    "spans": spans,
                    "termIds": term_ids,
                }
            )
        groups_full: list[dict[str, Any]] = []
        for g in wz["groups"]:
            options_full: list[dict[str, Any]] = []
            for opt in g["options"]:
                meta = f"{g['label']} {opt['title']} {opt['note']}"
                spans, term_ids = match_prompt_row(
                    opt["body"],
                    meta,
                    wz["id"],
                    compiled_terms,
                    term_domain,
                )
                terms_with_prompt_usage.update(term_ids)
                options_full.append(
                    {
                        "id": opt["id"],
                        "title": opt["title"],
                        "note": opt["note"],
                        "body": opt["body"],
                        "spans": spans,
                        "termIds": term_ids,
                    }
                )
            groups_full.append(
                {
                    "id": g["id"],
                    "label": g["label"],
                    "options": options_full,
                }
            )
        warzones_full.append(
            {
                "id": wz["id"],
                "label": wz["label"],
                "file": wz["file"],
                "placeholder": wz["placeholder"],
                "placeholderLabel": wz["placeholderLabel"],
                "base": base_rows,
                "groups": groups_full,
            }
        )

    domain_counts: dict[str, int] = {}
    terms: list[dict[str, Any]] = []
    for e in glossary_entries:
        sec = learn_sections.get(e["learnAnchor"])
        if sec is None:
            raise ValueError(f"Term '{e['id']}' references missing learn anchor '#{e['learnAnchor']}' ({e['learnFile']})")

        prereqs = extract_term_links(sec["rawMarkdown"], anchor_to_primary_id, e["id"])
        guide_warzones = [
            wz["id"]
            for wz in raw_warzones
            if e["learnAnchor"] in sec2_map[wz["id"]]
        ]

        term: dict[str, Any] = {
            "id": e["id"],
            "domain": e["domain"],
            "domainLabel": e["domainLabel"],
            "nickname": e["nickname"],
            "zhName": e["zhName"],
            "enName": e["enName"],
            "oneLiner": e["oneLiner"],
            "learnSource": {
                "file": sec["file"],
                "anchor": sec["anchor"],
                "heading": sec["heading"],
            },
            "symptom": sec["symptom"],
            "metaphor": sec["metaphor"],
        }
        if sec["howToUse"]:
            term["howToUse"] = sec["howToUse"]
        if sec["benchmarkNote"]:
            term["benchmarkNote"] = sec["benchmarkNote"]
        if sec["deepDive"]:
            term["deepDive"] = sec["deepDive"]
        term["prerequisites"] = prereqs
        term["guideWarzones"] = guide_warzones
        if e["referenceAnchor"]:
            term["referenceAnchor"] = e["referenceAnchor"]

        terms.append(term)
        domain_counts[e["domain"]] = domain_counts.get(e["domain"], 0) + 1

    domains = [
        {"id": did, "label": dlabel, "count": domain_counts.get(did, 0)}
        for did, dlabel in DOMAIN_ORDER
    ]

    unique_learn_anchors = len({t["learnSource"]["anchor"] for t in terms})
    stats = {
        "totalTerms": len(terms),
        "uniqueLearnAnchors": unique_learn_anchors,
        "withSymptom": sum(1 for t in terms if t.get("symptom")),
        "withHowToUse": sum(1 for t in terms if t.get("howToUse")),
        "withDeepDive": sum(1 for t in terms if t.get("deepDive")),
        "withReference": sum(1 for t in terms if t.get("referenceAnchor")),
        "withPromptUsage": sum(1 for t in terms if t["id"] in terms_with_prompt_usage),
    }

    ir: dict[str, Any] = {
        "schemaVersion": 1,
        "contentHash": compute_content_hash(source_files, root),
        "stats": stats,
        "domains": domains,
        "references": references,
        "terms": terms,
        "warzones": warzones_full,
    }
    return ir, source_files, raw_warzones


def validate_ir(
    ir: dict[str, Any],
    root: Path = ROOT,
    raw_warzones: list[dict[str, Any]] | None = None,
    serialized: str | None = None,
) -> list[str]:
    errors: list[str] = []
    terms = ir["terms"]
    refs = ir["references"]

    if len(terms) < 82:
        errors.append(f"Expected >= 82 terms, got {len(terms)}")

    ids = [t["id"] for t in terms]
    if len(ids) != len(set(ids)):
        dups = sorted({x for x in ids if ids.count(x) > 1})
        errors.append(f"Duplicate term ids found: {dups}")

    wz_ids = [w["id"] for w in ir["warzones"]]
    if len(wz_ids) != len(set(wz_ids)):
        dups = sorted({x for x in wz_ids if wz_ids.count(x) > 1})
        errors.append(f"Duplicate warzone ids found: {dups}")

    unique_anchors = {t["learnSource"]["anchor"] for t in terms}
    if len(unique_anchors) < 81:
        errors.append(f"Expected >= 81 unique learn anchors, got {len(unique_anchors)}")

    if not any(t["id"] == "qa-state-feedback" and t["learnSource"]["anchor"] == "state-feedback" for t in terms):
        errors.append("Missing disambiguated qa-state-feedback term pointing to #state-feedback")

    valid_ids = set(ids)
    for t in terms:
        if not t["symptom"].strip():
            errors.append(f"Term '{t['id']}' has empty symptom")
        if not t["metaphor"].strip():
            errors.append(f"Term '{t['id']}' has empty metaphor")
        if not t["learnSource"]["heading"].strip():
            errors.append(f"Term '{t['id']}' has empty learn heading")
        ref_a = t.get("referenceAnchor")
        if ref_a and ref_a not in refs:
            errors.append(f"Term '{t['id']}' references missing ref anchor '{ref_a}'")
        for pre in t["prerequisites"]:
            if pre not in valid_ids:
                errors.append(f"Term '{t['id']}' has unknown prerequisite id '{pre}'")

    # Verify strict parity with scripts/sync_picker.py
    expected_wz = raw_warzones if raw_warzones is not None else sync_picker.build_warzones(root)
    actual_map = {w["id"]: w for w in ir["warzones"]}
    used_term_ids: set[str] = set()
    for ew in expected_wz:
        aw = actual_map.get(ew["id"])
        exp_base = len(ew["base"])
        exp_opt = sum(len(g["options"]) for g in ew["groups"])
        if exp_base == 0:
            errors.append(f"Warzone '{ew['id']}' has 0 base rows in sync_picker")
        if not aw:
            errors.append(f"Warzone '{ew['id']}' missing from kb-ir.json")
            continue
        for field in ("placeholder", "placeholderLabel"):
            val = aw.get(field)
            if not isinstance(val, str) or not val.strip():
                errors.append(f"Warzone '{ew['id']}' has empty or invalid '{field}'")
        base_rows = aw.get("base")
        groups = aw.get("groups")
        if not isinstance(base_rows, list) or len(base_rows) == 0:
            errors.append(f"Warzone '{ew['id']}' has empty or invalid 'base'")
            base_rows = []
        if not isinstance(groups, list) or len(groups) == 0:
            errors.append(f"Warzone '{ew['id']}' has empty or invalid 'groups'")
            groups = []
        act_opt = sum(len(g.get("options", [])) for g in groups if isinstance(g, dict) and isinstance(g.get("options"), list))
        if len(base_rows) != exp_base or act_opt != exp_opt:
            errors.append(
                f"Warzone '{ew['id']}' count mismatch: ir=({len(base_rows)},{act_opt}) "
                f"vs sync_picker=({exp_base},{exp_opt})"
            )

        def check_spans_and_term_ids(label: str, body: str, spans: Any, term_ids: Any) -> None:
            if not isinstance(body, str):
                errors.append(f"{label} has invalid body")
                return
            term_id_set: set[str] = set()
            if not isinstance(term_ids, list):
                errors.append(f"{label} has invalid termIds")
            else:
                for tid in term_ids:
                    if not isinstance(tid, str) or tid not in valid_ids:
                        errors.append(f"{label} termIds references unknown termId '{tid}'")
                    elif tid in term_id_set:
                        errors.append(f"{label} has duplicate termId '{tid}'")
                    else:
                        term_id_set.add(tid)
                        used_term_ids.add(tid)
            if not isinstance(spans, list):
                errors.append(f"{label} has invalid spans")
            else:
                body_u16_len = utf16_len(body)
                prev_end = -1
                for si, sp in enumerate(spans):
                    if not isinstance(sp, list) or len(sp) != 3:
                        errors.append(f"{label} span[{si}] is not a 3-element tuple")
                        continue
                    s, e, tid = sp
                    if (
                        not isinstance(s, int)
                        or isinstance(s, bool)
                        or not isinstance(e, int)
                        or isinstance(e, bool)
                        or not (0 <= s < e <= body_u16_len)
                    ):
                        errors.append(f"{label} span[{si}] out of bounds: ({s}, {e}) for utf16_len={body_u16_len}")
                    elif s < prev_end:
                        errors.append(f"{label} span[{si}] overlaps or is unsorted: start={s} < prev_end={prev_end}")
                    else:
                        prev_end = e
                    if not isinstance(tid, str) or tid not in valid_ids:
                        errors.append(f"{label} span[{si}] references unknown termId '{tid}'")
                    elif tid not in term_id_set:
                        errors.append(f"{label} span[{si}] termId '{tid}' missing from row termIds")

        for ri, row in enumerate(base_rows):
            rlabel = f"Warzone '{ew['id']}' base[{ri}]"
            if not isinstance(row, dict):
                errors.append(f"{rlabel} is not an object")
                continue
            if ri < len(ew["base"]):
                erow = ew["base"][ri]
                if row.get("body") != erow["body"] or row.get("note") != erow["note"]:
                    errors.append(f"{rlabel} text differs from sync_picker")
            check_spans_and_term_ids(
                rlabel,
                row.get("body"),
                row.get("spans"),
                row.get("termIds"),
            )
        for gi, g in enumerate(groups):
            glabel = f"Warzone '{ew['id']}' groups[{gi}]"
            if not isinstance(g, dict):
                errors.append(f"{glabel} is not an object")
                continue
            eg = ew["groups"][gi] if gi < len(ew["groups"]) else None
            if eg is not None and (g.get("id") != eg["id"] or g.get("label") != eg["label"]):
                errors.append(f"{glabel} header differs from sync_picker")
            opts = g.get("options")
            if not isinstance(opts, list) or len(opts) == 0:
                errors.append(f"{glabel} has empty or invalid 'options'")
                continue
            for oi, opt in enumerate(opts):
                olabel = f"{glabel}.options[{oi}]"
                if not isinstance(opt, dict):
                    errors.append(f"{olabel} is not an object")
                    continue
                if eg is not None and oi < len(eg["options"]):
                    eopt = eg["options"][oi]
                    if (
                        opt.get("id") != eopt["id"]
                        or opt.get("title") != eopt["title"]
                        or opt.get("note") != eopt["note"]
                        or opt.get("body") != eopt["body"]
                    ):
                        errors.append(f"{olabel} text differs from sync_picker")
                check_spans_and_term_ids(
                    olabel,
                    opt.get("body"),
                    opt.get("spans"),
                    opt.get("termIds"),
                )

    exp_with_usage = sum(1 for tid in valid_ids if tid in used_term_ids)
    if ir["stats"].get("withPromptUsage") != exp_with_usage:
        errors.append(
            f"stats.withPromptUsage mismatch: ir={ir['stats'].get('withPromptUsage')} vs actual={exp_with_usage}"
        )

    # Sanity-check non-empty key domain phrases from source term/prompt bodies
    # Note: "死黑塑料盒" only exists in learn/02 H1 lesson title and 00-从这里开始.md,
    # whereas "塑料盒" appears in guides/02 prompts and "死黑"/"塑料" appear in learn/02 terms.
    haystack = serialized if serialized is not None else json.dumps(ir, ensure_ascii=False)
    for phrase in ("卡片粘连", "不冤死", "塑料盒"):
        if phrase not in haystack:
            errors.append(f"Expected key phrase missing from compiled IR: {phrase}")

    return errors


def main() -> None:
    check_only = "--check" in sys.argv[1:]
    ir, _, raw_warzones = build_kb_ir(ROOT)
    rendered = json.dumps(ir, ensure_ascii=False, indent=2) + "\n"
    errors = validate_ir(ir, ROOT, raw_warzones=raw_warzones, serialized=rendered)
    if errors:
        for e in errors:
            print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)

    if check_only:
        if not OUT_PATH.exists():
            print(f"ERROR: Missing generated IR file: {OUT_PATH} (run: python studio/scripts/build_kb_ir.py)", file=sys.stderr)
            sys.exit(1)
        on_disk = normalize_lf(OUT_PATH.read_text(encoding="utf-8"))
        if on_disk != rendered:
            print(f"ERROR: {OUT_PATH} is stale relative to source Markdown (run: python studio/scripts/build_kb_ir.py)", file=sys.stderr)
            sys.exit(1)
        print(f"KB-IR CHECK OK: hash={ir['contentHash']} stats={ir['stats']}")
        return

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    if OUT_PATH.exists() and normalize_lf(OUT_PATH.read_text(encoding="utf-8")) == rendered:
        print(f"KB-IR NO-OP (unchanged): {OUT_PATH} hash={ir['contentHash']} stats={ir['stats']}")
    else:
        OUT_PATH.write_text(rendered, encoding="utf-8", newline="\n")
        print(f"KB-IR WRITTEN: {OUT_PATH} hash={ir['contentHash']} stats={ir['stats']}")


if __name__ == "__main__":
    main()
