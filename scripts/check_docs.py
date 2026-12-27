"""Upgraded automated docs checker for 设计系统.

Checks:
1. Internal links & HTML/heading anchors (0 broken).
2. Redirect completeness for V1 (archive/) and V2 (archive-v2-2026-12-19/) moved paths & anchors.
3. URL manifest generation (scripts/url-manifest.txt).
4. Checked code examples: JS syntax via node --check, CSS balanced braces, Three.js r187 export verification.
5. Strict V2 parity: all 51 learn/05..09 anchors, 81 <details> blocks, 15 reference anchors,
   prompt-card lines inside guides/ AND 发令卡拼装页.html, and core terms OUTSIDE GLOSSARY.md.
6. Zero raw '$' in active Markdown files.
7. Informational duplication report distinguishing prose vs fenced prompt cards.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
from collections import defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARCHIVE_V1 = ROOT / "archive"
ARCHIVE_V2 = ROOT / "archive-v2-2026-12-19"
_three_env = os.environ.get("THREE_MOD_DIR", "").strip()
THREE_MOD_DIR = Path(_three_env) if _three_env else None

LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
ANCHOR_HTML_RE = re.compile(r"""<a\s+id=["']([^"']+)["']\s*>""", re.IGNORECASE)
HEADING_RE = re.compile(r"^#{1,6}\s+(.+)$", re.MULTILINE)
FENCE_RE = re.compile(r"^[ \t]*```([a-zA-Z0-9_-]*)\n(.*?)\n[ \t]*```", re.MULTILINE | re.DOTALL)

ARCHIVE_PARITY_ITEMS = [
    "Grid", "Visual Hierarchy", "Whitespace", "Bento Grid", "Gestalt Proximity",
    "Asymmetric", "Role-Based Radius", "60-30-10", "Hue-Rotation", "Color Script",
    "Tonal Elevation", "Hairline Border", "Glassmorphism", "Film Grain",
    "Inter", "tabular-nums", "Editorial", "Neubrutalism", "Swiss",
    "Type Scale", "Design Tokens", "WCAG", "focus-visible", "Skeleton", "Empty State",
    "Bevel", "Topology", "Recalculate Normals", "Z-fighting", "Silhouette", "Displacement",
    "Modular", "Collections", "Cutaway", "Real-World Scale", "Texel Density",
    "Roughness", "Surface Imperfections", "Subsurface Scattering", "SSS", "Transmission", "IOR", "Fresnel",
    "GLSL", "WGSL", "TSL", "Global Illumination", "HDRI", "RoomEnvironment", "PMREMGenerator",
    "Light Baking", "AO", "Three-Point Lighting", "Key Light", "Fill Light", "Rim Light",
    "Volumetric Fog", "God Rays", "Bloom", "SSAO", "ACESFilmicToneMapping", "Vignette",
    "Contact Shadows", "normalBias", "PCFShadowMap", "MSAA", "Tripo", "bpy",
    "cubic-bezier", "Spring Physics", "Stagger", "Micro-interaction",
    "Anticipation", "Follow-through", "IK", "transform", "opacity", "Zero CLS", "ResizeObserver",
    "Staging", "Dolly", "Pan", "Tilt", "Orbit", "Tracking",
    "Focal Length", "Depth of Field", "Bokeh", "Rack Focus", "Motion Blur", "Anamorphic",
    "Particle System", "Cloth", "Web Audio API", "Spatial Audio", "Foley", "Room Tone", "Reverb", "Ducking", "LUFS",
    "GSAP", "Theatre.js", "Remotion", "Manim", "Tone.js",
    "User Journey", "Wireframe", "Affordance", "State Machine", "100ms",
    "Input Mapping", "44", "a11y", "prefers-reduced-motion",
    "WebGL2", "WebGPU", "16.7ms", "Draw Calls", "InstancedMesh", "LOD",
    "Draco", "KTX2", "devicePixelRatio", "SVG", "Canvas 2D", "Preloader", "renderer.compile",
    "RenderPipeline", "autoReset", "CORS", "isSecureContext",
    "Spine", "Hero", "CTA", "Proof Chain", "Literal Copy", "Lenis", "ScrollTrigger", "lagSmoothing",
    "Parallax", "DOM + Canvas", "Cursor Spotlight", "Magnetic Button", "Scope Lock",
    "FBM", "Heightmap", "Leading Lines", "Set Dressing", "SkyMesh", "WaterMesh", "FogExp2",
    "Toon", "Ink-wash", "Low-Poly", "Cruise", "Free Roam",
    "Narrative Arc", "Beat Sheet", "Shot List", "Animatic", "Previs", "Establishing Shot",
    "Match Cut", "J-cut", "L-cut", "Cross Dissolve", "2.39:1", "Color Grading", "LUT", "AgX",
    "Compositing", "Render Passes", "Beat Sync", "yuv420p", "180",
    "One Idea Per Slide", "Action Title", "Talk Track", "Master Layout", "Page Beat",
    "Progressive Disclosure", "Hero Metrics", "Magic Move", "Exploded View", "Interactive", "Presenter Controls",
    "Core Loop", "Restart", "Game Feel", "Hitstop", "Screen Shake", "FOV",
    "Banking", "Camera Deadzone", "Coyote Time", "Input Buffering", "Grayboxing",
    "Difficulty Curve", "Balance", "Collider", "Hitbox", "Rapier", "CCD",
    "deltaTime", "Fixed Timestep", "i-frames", "NavMesh", "Steering", "HUD", "Diegetic UI",
    "Smoke Test", "Regression", "1440", "390", "CC0", "CC BY", "Sync License", "Likeness Rights",
]

VOLATILE_TERMS = ["PCFSoftShadowMap", "autoReset", "#E5A93C", "390×844", "16.7ms"]


KB_ROOT_FILES = {"00-从这里开始.md", "README.md", "GLOSSARY.md", "REDIRECTS.md"}
KB_SUBDIRS = {"learn", "guides", "reference"}


def strip_frontmatter(text: str) -> str:
    clean = text.lstrip("\ufeff")
    m = re.match(r"^---[ \t]*\r?\n.*?\r?\n---[ \t]*(?:\r?\n|\Z)", clean, re.DOTALL)
    return clean[m.end() :] if m else clean


def heading_slug(h: str) -> str:
    s = h.strip().lower()
    s = re.sub(r"[^\w\u4e00-\u9fff\- ]+", "", s)
    return s.replace(" ", "-")


def extract_anchors(text: str) -> set[str]:
    anchors = set(ANCHOR_HTML_RE.findall(text))
    for m in HEADING_RE.finditer(text):
        anchors.add(heading_slug(m.group(1)))
    return anchors


def is_active_md(p: Path) -> bool:
    rel = p.relative_to(ROOT)
    if len(rel.parts) == 1:
        return rel.parts[0] in KB_ROOT_FILES
    return rel.parts[0] in KB_SUBDIRS


def extract_redirect_sources(rtxt: str) -> set[str]:
    """Extract column-1 legacy paths/anchors documented in REDIRECTS.md tables."""
    sources: set[str] = set()
    for line in rtxt.splitlines():
        if not line.startswith("| `"):
            continue
        cols = [c.strip() for c in line.strip("|").split("|")]
        if not cols:
            continue
        sources.update(re.findall(r"`([^`]+)`", cols[0]))
    return sources


def check_js_syntax(code: str, node_bin: str | None) -> str | None:
    if not node_bin:
        return "SKIP:node missing"
    # Wrap partial snippets only if needed; check as ES module first
    with tempfile.NamedTemporaryFile("w", suffix=".mjs", encoding="utf-8", delete=False) as tf:
        tf.write(code)
        tpath = Path(tf.name)
    try:
        res = subprocess.run([node_bin, "--check", str(tpath)], capture_output=True, text=True, timeout=10)
        if res.returncode != 0:
            return res.stderr.strip().splitlines()[0] if res.stderr else "syntax error"
        return None
    finally:
        tpath.unlink(missing_ok=True)


def main(argv: list[str] | None = None):
    parser = argparse.ArgumentParser(description="Automated docs checker for 设计系统.")
    parser.add_argument(
        "--check-manifest",
        action="store_true",
        help="Verify scripts/url-manifest.txt without overwriting it (default behavior unless --update-manifest is set).",
    )
    parser.add_argument(
        "--update-manifest",
        action="store_true",
        help="Write the current URL/anchor manifest to scripts/url-manifest.txt.",
    )
    args = parser.parse_args(argv)

    md_files = sorted(p for p in ROOT.rglob("*.md") if is_active_md(p))
    file_raw_texts = {p: p.read_text(encoding="utf-8") for p in md_files}
    file_texts = {p: strip_frontmatter(t) for p, t in file_raw_texts.items()}
    file_anchors = {p: extract_anchors(t) for p, t in file_texts.items()}

    print(f"Active Markdown files: {len(md_files)}")

    # 1. Internal links + anchor resolution (including REDIRECTS.md) + duplicate anchors + reachability
    broken_links = []
    dup_anchor_errors = []
    graph = defaultdict(set)
    for p, txt in file_texts.items():
        ids = ANCHOR_HTML_RE.findall(txt)
        dups = sorted(a for a in set(ids) if ids.count(a) > 1)
        if dups:
            dup_anchor_errors.append((str(p.relative_to(ROOT)), dups))
        no_code = FENCE_RE.sub("", txt)
        for raw_target in LINK_RE.findall(no_code):
            target = raw_target.strip()
            if target.startswith(("http://", "https://", "mailto:")):
                continue
            rel_file, frag = target.split("#", 1) if "#" in target else (target, "")
            target_path = p if rel_file == "" else (p.parent / rel_file).resolve()
            if not target_path.exists():
                broken_links.append((str(p.relative_to(ROOT)), raw_target, "missing file"))
                continue
            if target_path in file_texts or target_path.suffix.lower() == ".html":
                graph[p].add(target_path)
            if target_path.is_dir() or target_path.suffix.lower() != ".md":
                continue
            if frag:
                anchors = file_anchors.get(target_path) or extract_anchors(strip_frontmatter(target_path.read_text(encoding="utf-8")))
                if frag not in anchors:
                    broken_links.append((str(p.relative_to(ROOT)), raw_target, f"missing anchor #{frag}"))

    # 2. Dollar sign check (raw text including frontmatter)
    dollar_hits = []
    for p, txt in file_raw_texts.items():
        for i, line in enumerate(txt.splitlines(), 1):
            if "$" in line:
                dollar_hits.append((str(p.relative_to(ROOT)), i, line.strip()[:80]))

    # 3. Redirect coverage check (V1 + V2 learn/05 anchors)
    redirect_errors = []
    redir_file = ROOT / "REDIRECTS.md"
    if not redir_file.exists():
        redirect_errors.append("Missing REDIRECTS.md")
    else:
        rtxt = redir_file.read_text(encoding="utf-8")
        if ARCHIVE_V1.exists():
            for old in sorted(ARCHIVE_V1.glob("*.md")):
                key = f"archive/{old.name}"
                if key not in rtxt:
                    redirect_errors.append(f"Missing V1 redirect row: {key}")
        v2_l5 = ARCHIVE_V2 / "learn" / "05-五大成品专属概念详解.md"
        if v2_l5.exists():
            old_anchors = ANCHOR_HTML_RE.findall(v2_l5.read_text(encoding="utf-8"))
            for a in old_anchors:
                key = f"learn/05-五大成品专属概念详解.md#{a}"
                if key not in rtxt:
                    redirect_errors.append(f"Missing V2 anchor redirect: {key}")
            # Verify every V2 anchor exists in new learn/05..09
            new_l5_anchors = set()
            for nf in sorted((ROOT / "learn").glob("0[5-9]-*.md")):
                new_l5_anchors |= set(ANCHOR_HTML_RE.findall(nf.read_text(encoding="utf-8")))
            for a in old_anchors:
                if a not in new_l5_anchors:
                    redirect_errors.append(f"Lost V2 anchor in active learn/05..09: #{a}")
        # Validate column-2 destination paths/anchors in REDIRECTS.md tables
        for i, line in enumerate(rtxt.splitlines(), 1):
            if not line.startswith("| `"):
                continue
            cols = [c.strip() for c in line.strip("|").split("|")]
            if len(cols) < 2:
                continue
            for tok in re.findall(r"`([^`]+)`", cols[1]):
                for part in [x.strip() for x in tok.split("·")]:
                    if not part or part in ("06", "09"):
                        continue
                    rp, frag = part.split("#", 1) if "#" in part else (part, "")
                    tp = (ROOT / rp).resolve()
                    if not tp.exists():
                        redirect_errors.append(f"REDIRECTS.md:{i} missing target: {part}")
                    elif frag and tp.suffix.lower() == ".md":
                        anchors = file_anchors.get(tp) or extract_anchors(tp.read_text(encoding="utf-8"))
                        if frag not in anchors:
                            redirect_errors.append(f"REDIRECTS.md:{i} missing anchor: {part}")

    # 4. URL manifest check / update
    manifest_lines = []
    for p in md_files:
        rel = p.relative_to(ROOT).as_posix()
        manifest_lines.append(rel)
        for a in sorted(ANCHOR_HTML_RE.findall(file_texts[p])):
            manifest_lines.append(f"{rel}#{a}")
    manifest_path = ROOT / "scripts" / "url-manifest.txt"
    manifest_errors = []
    manifest_warnings = []
    if args.update_manifest:
        manifest_path.write_text("\n".join(manifest_lines) + "\n", encoding="utf-8", newline="\n")
        manifest_action = f"updated ({len(manifest_lines)} entries)"
    else:
        if not manifest_path.exists():
            manifest_errors.append("Missing scripts/url-manifest.txt (run: python scripts/check_docs.py --update-manifest)")
            manifest_action = "checked (missing)"
        else:
            committed = [ln.strip() for ln in manifest_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
            committed_set = set(committed)
            current_set = set(manifest_lines)
            redir_sources = extract_redirect_sources(redir_file.read_text(encoding="utf-8")) if redir_file.exists() else set()
            for removed in sorted(committed_set - current_set):
                if removed in redir_sources:
                    manifest_warnings.append(f"Removed URL has redirect in REDIRECTS.md: {removed}")
                else:
                    manifest_errors.append(f"Removed URL/anchor missing redirect in REDIRECTS.md: {removed}")
            added = sorted(current_set - committed_set)
            if added:
                manifest_errors.append(
                    f"Manifest out of sync with {len(added)} new URL(s)/anchor(s) "
                    f"(first: {added[0]}); run: python scripts/check_docs.py --update-manifest"
                )
            manifest_action = f"checked ({len(committed)} committed vs {len(manifest_lines)} current)"

    # 5. Checked code examples (JS syntax, HTML inline script syntax, CSS braces, Three.js exports)
    node_bin = shutil.which("node")
    code_errors = []
    code_checked = {"js": 0, "css": 0, "html_js": 0, "three_exports": 0}
    three_source = (
        (THREE_MOD_DIR / "build" / "three.module.js").read_text(encoding="utf-8")
        if THREE_MOD_DIR and (THREE_MOD_DIR / "build" / "three.module.js").exists()
        else ""
    )

    for p, txt in file_texts.items():
        for lang, raw_body in FENCE_RE.findall(txt):
            body = textwrap.dedent(raw_body)
            lg = lang.lower()
            if lg in ("js", "javascript"):
                err = check_js_syntax(body, node_bin)
                code_checked["js"] += 1
                if err and not err.startswith("SKIP"):
                    code_errors.append((str(p.relative_to(ROOT)), lg, err))
                # Check Three.js named/property symbols
                if three_source:
                    for sym in re.findall(r"THREE\.([A-Za-z0-9_]+)", body):
                        code_checked["three_exports"] += 1
                        if sym == "PCFSoftShadowMap":
                            # Allow only if comment explicitly warns against it on same snippet
                            code_errors.append((str(p.relative_to(ROOT)), "api", "Forbidden PCFSoftShadowMap in code block"))
                        elif sym not in three_source:
                            code_errors.append((str(p.relative_to(ROOT)), "api", f"THREE.{sym} not found in three@0.187.0"))
            elif lg == "css":
                code_checked["css"] += 1
                if body.count("{") != body.count("}"):
                    code_errors.append((str(p.relative_to(ROOT)), "css", "Unbalanced CSS braces"))
            elif lg == "html":
                for sc in re.findall(r"<script[^>]*>(.*?)</script>", body, re.S | re.I):
                    err = check_js_syntax(sc, node_bin)
                    code_checked["html_js"] += 1
                    if err and not err.startswith("SKIP"):
                        code_errors.append((str(p.relative_to(ROOT)), "html-js", err))

    # 6. Strict V2 parity check (guides prompt lines, details count, ref anchors, non-glossary body terms)
    parity_errors = []
    if ARCHIVE_V2.exists():
        # <details> count parity across learn/
        old_details = sum(len(re.findall(r"<details>", f.read_text(encoding="utf-8"))) for f in (ARCHIVE_V2 / "learn").glob("*.md"))
        new_details = sum(len(re.findall(r"<details>", f.read_text(encoding="utf-8"))) for f in (ROOT / "learn").glob("*.md"))
        if new_details < old_details:
            parity_errors.append(f"<details> dropped: {new_details} < {old_details}")
        # Reference anchor parity
        old_ref_a = set()
        for f in (ARCHIVE_V2 / "reference").glob("*.md"):
            old_ref_a |= set(ANCHOR_HTML_RE.findall(f.read_text(encoding="utf-8")))
        new_ref_a = set()
        for f in (ROOT / "reference").glob("*.md"):
            new_ref_a |= set(ANCHOR_HTML_RE.findall(f.read_text(encoding="utf-8")))
        for a in sorted(old_ref_a - new_ref_a):
            parity_errors.append(f"Lost reference anchor: #{a}")
        # Prompt-card exact line parity in active guides AND picker HTML (all ```text blocks)
        picker_html = (ROOT / "发令卡拼装页.html").read_text(encoding="utf-8") if (ROOT / "发令卡拼装页.html").exists() else ""
        for old_g in sorted((ARCHIVE_V2 / "guides").glob("*.md")):
            new_g = ROOT / "guides" / old_g.name
            ntxt = new_g.read_text(encoding="utf-8")
            for block in re.findall(r"```text\n(.*?)\n```", old_g.read_text(encoding="utf-8"), re.S):
                for line in block.splitlines():
                    line_s = line.strip()
                    if not line_s:
                        continue
                    if line_s not in ntxt:
                        parity_errors.append(f"Guide line dropped in {old_g.name}: {line_s[:60]}")
                    # Extract body after "[note] "
                    body = re.sub(r"^\[[^\]]+\]\s+", "", line_s)
                    # JSON escapes quotes
                    if body.replace('"', '\\"') not in picker_html and body not in picker_html:
                        parity_errors.append(f"Picker HTML missing line from {old_g.name}: {body[:60]}")
    else:
        v2_parity_skipped = True
    if ARCHIVE_V2.exists():
        v2_parity_skipped = False

    # 6b. Regression guards: truncated labels, provenance accuracy, standalone HTML & reachability
    regression_errors = []
    for g in sorted((ROOT / "guides").glob("0[1-5]-*.md")):
        gtxt = g.read_text(encoding="utf-8")
        m42 = re.search(r"### 4\.2.*?(?=\n## |\Z)", gtxt, re.S)
        if m42:
            for line in m42.group(0).splitlines():
                if line.startswith("* **") and (
                    line.count("(") != line.count(")")
                    or ("(file" in line and "://" not in line)
                ):
                    regression_errors.append(f"Truncated label in {g.name}: {line}")

    for lf in sorted((ROOT / "learn").glob("0[5-9]-*.md")):
        ltxt = lf.read_text(encoding="utf-8")
        if "原巨型文件 `learn/05-网页专属概念详解.md`" in ltxt:
            regression_errors.append(f"Wrong split provenance in {lf.name}")

    # Active standalone HTML checks (only root 发令卡拼装页.html so studio/openwiki/OFS never pollute KB checks)
    picker_file = ROOT / "发令卡拼装页.html"
    active_html = [picker_file] if picker_file.exists() else []
    for hp in active_html:
        htxt = hp.read_text(encoding="utf-8")
        for sc in re.findall(r"<script[^>]*>(.*?)</script>", htxt, re.S | re.I):
            err = check_js_syntax(sc, node_bin)
            code_checked["html_js"] += 1
            if err and not err.startswith("SKIP"):
                code_errors.append((str(hp.relative_to(ROOT)), "active-html-js", err))
        for attr_t in re.findall(r'\b(?:href|src)=["\']([^"\']+)["\']', htxt, re.I):
            if attr_t.startswith(("#", "http://", "https://", "data:", "mailto:", "javascript:")):
                continue
            tp = (hp.parent / attr_t.split("#", 1)[0]).resolve()
            if not tp.exists():
                broken_links.append((str(hp.relative_to(ROOT)), attr_t, "missing html asset"))
            elif tp in file_texts:
                graph[hp].add(tp)
        wm = re.search(r"const WARZONES = (\[.*?\]);", htxt)
        if wm:
            try:
                wz_data = json.loads(wm.group(1))
                for wz in wz_data:
                    wf = (hp.parent / wz["file"]).resolve()
                    if not wf.exists():
                        broken_links.append((str(hp.relative_to(ROOT)), wz["file"], "missing WARZONES file"))
                    for grp in wz.get("groups", []):
                        for opt in grp.get("options", []):
                            title = opt.get("title", "")
                            if title.count("(") != title.count(")") or ("(file" in title and "://" not in title):
                                regression_errors.append(f"Truncated picker option in {hp.name} [{wz['id']}]: {title}")
            except Exception as exc:
                regression_errors.append(f"Invalid WARZONES JSON in {hp.name}: {exc}")

    # Reachability from 00-从这里开始.md (and README.md when present)
    entry = ROOT / "00-从这里开始.md"
    readme = ROOT / "README.md"
    all_nodes = set(file_texts) | set(active_html)
    roots = [entry] + ([readme] if readme.exists() and readme in all_nodes else [])
    visited = set(roots)
    q = deque(roots)
    while q:
        cur = q.popleft()
        for nxt in graph.get(cur, ()):
            if nxt in all_nodes and nxt not in visited:
                visited.add(nxt)
                q.append(nxt)
    unreachable = sorted(str(p.relative_to(ROOT)) for p in all_nodes - visited)
    if unreachable:
        regression_errors.append(f"Unreachable active files: {unreachable}")

    # 6c. Single-source sync check (guides/01..05 -> 发令卡拼装页.html + OPTION_META contract)
    sync_errors = []
    sync_warnings = []
    scripts_dir = str(Path(__file__).resolve().parent)
    if scripts_dir not in sys.path:
        sys.path.insert(0, scripts_dir)
    import sync_picker as _sync_picker
    sync_errors, sync_warnings = _sync_picker.check_sync(ROOT, ROOT / "发令卡拼装页.html")

    # Non-GLOSSARY term presence check (eliminates GLOSSARY-only false positives!)
    body_corpus = "\n".join(
        txt for p, txt in file_texts.items()
        if p.parent.name in ("learn", "guides", "reference")
    ).lower()
    missing_terms = [t for t in ARCHIVE_PARITY_ITEMS if t.lower() not in body_corpus]

    # 7. Duplication audit (prose vs prompt cards)
    dup_report = {}
    for term in VOLATILE_TERMS:
        prose_files = []
        card_files = []
        for p, txt in file_texts.items():
            if p.name in ("REDIRECTS.md", "GLOSSARY.md"):
                continue
            card_text = "\n".join(body for lang, body in FENCE_RE.findall(txt) if lang.lower() == "text")
            prose_text = FENCE_RE.sub("", txt)
            rel = p.relative_to(ROOT).as_posix()
            if term in prose_text:
                prose_files.append(rel)
            if term in card_text:
                card_files.append(rel)
        dup_report[term] = {"prose_files": len(prose_files), "card_files": len(card_files)}

    print("\n=== CHECK RESULTS ===")
    print(f"Broken internal links: {len(broken_links)}")
    for b in broken_links[:20]:
        print("  BROKEN:", b)
    print(f"Raw '$' hits: {len(dollar_hits)}")
    for d in dollar_hits[:10]:
        print("  DOLLAR:", d)
    print(f"Redirect & V2 anchor issues: {len(redirect_errors)}")
    for r in redirect_errors[:20]:
        print("  REDIR:", r)
    print(f"Code checks run: {code_checked} (three@0.187.0 loaded={bool(three_source)}, node={bool(node_bin)})")
    print(f"Code check errors: {len(code_errors)}")
    for c in code_errors[:20]:
        print("  CODE:", c)
    print(f"Duplicate anchor errors: {len(dup_anchor_errors)}")
    for da in dup_anchor_errors[:10]:
        print("  DUP-ID:", da)
    print(f"Regression & HTML guard issues: {len(regression_errors)}")
    for re_err in regression_errors[:20]:
        print("  GUARD:", re_err)
    print(f"Single-source picker sync errors: {len(sync_errors)}, warnings: {len(sync_warnings)}")
    for se in sync_errors[:10]:
        print("  SYNC-ERR:", se)
    for sw in sync_warnings[:10]:
        print("  SYNC-WARN:", sw)
    print(f"Reachable from 00-从这里开始.md: {len(visited)}/{len(all_nodes)}")
    if v2_parity_skipped:
        print("V2 parity: SKIPPED (local archive-v2-2026-12-19 not present)")
    else:
        print(f"V2 parity issues: {len(parity_errors)}")
    for pe in parity_errors[:20]:
        print("  PARITY:", pe)
    print(f"Archive body terms (excl. GLOSSARY) checked: {len(ARCHIVE_PARITY_ITEMS)}, missing: {len(missing_terms)}")
    if missing_terms:
        print("  MISSING BODY TERMS:", missing_terms)
    print(f"URL manifest {manifest_action}: errors={len(manifest_errors)}, warnings={len(manifest_warnings)}")
    for me in manifest_errors[:20]:
        print("  MANIFEST-ERR:", me)
    for mw in manifest_warnings[:10]:
        print("  MANIFEST-WARN:", mw)
    print("Informational duplication audit (prose vs prompt cards):")
    for k, v in dup_report.items():
        print(f"  {k:18s}: prose={v['prose_files']:2d} files | cards={v['card_files']:2d} files")

    if broken_links or dollar_hits or redirect_errors or manifest_errors or code_errors or parity_errors or missing_terms or dup_anchor_errors or regression_errors or sync_errors:
        sys.exit(1)
    print("ALL UPGRADED CHECKS PASSED CLEANLY.")


if __name__ == "__main__":
    main()
