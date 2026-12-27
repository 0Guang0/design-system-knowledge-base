"""Single-source generator & drift checker: guides/01..05 -> 发令卡拼装页.html.

Usage:
  python scripts/sync_picker.py          # Sync guides/01..05 into 发令卡拼装页.html (idempotent)
  python scripts/sync_picker.py --check  # Verify zero drift & OPTION_META contract without editing
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PICKER_PATH = ROOT / "发令卡拼装页.html"

WARZONE_SPECS = [
    ("web", "交互网页", "guides/01-制作高阶交互网页.md"),
    ("world", "3D 数字场景", "guides/02-构建可漫游3D三维场景.md"),
    ("film", "影视短片", "guides/03-制作影视级大片与动态短片.md"),
    ("deck", "交互演示文稿", "guides/04-制作交互演示文稿与科普.md"),
    ("game", "浏览器小游戏", "guides/05-开发浏览器可玩小游戏.md"),
]

GROUP_ID_MAP = {
    "视觉画风 / 氛围": "style",
    "图形模块（2D / 3D）": "graphics",
    "交付方式": "delivery",
    "交付环境与渲染引擎": "delivery_engine",
    "制作软件管线": "pipeline",
    "画幅与帧率规格": "render_spec",
    "声音与配乐来源": "audio_source",
    "核心操作手感模板": "controls",
}

WARZONES_PREFIX = "const WARZONES = "
WARZONES_SUFFIX = ";\n"


def strip_frontmatter(text: str) -> str:
    clean = text.lstrip("\ufeff")
    m = re.match(r"^---[ \t]*\r?\n.*?\r?\n---[ \t]*(?:\r?\n|\Z)", clean, re.DOTALL)
    return clean[m.end() :] if m else clean


def parse_guide(guide_path: Path, wz_id: str, label: str, rel_file: str) -> dict:
    txt = strip_frontmatter(guide_path.read_text(encoding="utf-8"))

    m41 = re.search(r"### 4\.1.*?```text\n(.*?)\n```", txt, re.S)
    if not m41:
        raise ValueError(f"{rel_file}: missing section 4.1 fenced ```text block")

    base_rows = []
    for raw in m41.group(1).splitlines():
        line = raw.strip()
        if not line:
            continue
        mm = re.match(r"^\[([^\]]+)\]\s+(.*)$", line)
        if mm:
            base_rows.append({"note": mm.group(1), "body": mm.group(2)})
        else:
            base_rows.append({"note": "", "body": line})

    m42 = re.search(r"### 4\.2.*?(?=\n---\n|\n## |\Z)", txt, re.S)
    if not m42:
        raise ValueError(f"{rel_file}: missing section 4.2")

    groups = []
    chunks = re.split(r"\n####\s+", m42.group(0))
    for gi, ch in enumerate(chunks[1:]):
        ghead = ch.splitlines()[0].strip()
        glabel = re.sub(r"（严格单选.*?）$", "", ghead).strip()
        gid = GROUP_ID_MAP.get(glabel, f"group_{gi}")
        opts = re.findall(
            r"\* \*\*(.+?)\*\*：\s*\n\s*```text\s*\n\s*\[([^\]]+)\]\s+(.*?)\s*\n\s*```",
            ch,
            re.S,
        )
        if not opts:
            raise ValueError(f"{rel_file}: group '{glabel}' has no parseable options")
        groups.append(
            {
                "id": gid,
                "label": glabel,
                "options": [
                    {"id": f"{gid}_{oi}", "title": title.strip(), "note": note.strip(), "body": body.strip()}
                    for oi, (title, note, body) in enumerate(opts)
                ],
            }
        )

    ph_hits = re.findall(r"<填入[^>]+>", "\n".join(r["body"] for r in base_rows))
    if not ph_hits:
        raise ValueError(f"{rel_file}: no <填入...> placeholder found in section 4.1")
    placeholder = ph_hits[0]
    placeholder_label = placeholder.removeprefix("<填入").removesuffix(">")

    return {
        "id": wz_id,
        "label": label,
        "file": rel_file,
        "placeholder": placeholder,
        "placeholderLabel": placeholder_label,
        "base": base_rows,
        "groups": groups,
    }


def build_warzones(root: Path = ROOT) -> list[dict]:
    return [parse_guide(root / rel_file, wz_id, label, rel_file) for wz_id, label, rel_file in WARZONE_SPECS]


def extract_warzones_slice(picker_html: str) -> tuple[int, int, str]:
    start = picker_html.find(WARZONES_PREFIX)
    if start < 0:
        raise ValueError("Picker HTML missing 'const WARZONES = ' marker")
    val_start = start + len(WARZONES_PREFIX)
    end = picker_html.find("];\n", val_start)
    if end < 0:
        end = picker_html.find("];\r\n", val_start)
    if end < 0:
        raise ValueError("Picker HTML missing closing '];' for WARZONES")
    return val_start, end + 1, picker_html[val_start : end + 1]


def extract_option_meta_keys(picker_html: str) -> list[str]:
    m = re.search(r"const OPTION_META = \{(.*?)\n\};", picker_html, re.S)
    if not m:
        raise ValueError("Picker HTML missing 'const OPTION_META = { ... };'")
    return re.findall(r'^\s*"([^"]+)"\s*:\s*\{', m.group(1), re.M)


def check_sync(root: Path = ROOT, picker_path: Path = PICKER_PATH) -> tuple[list[str], list[str]]:
    """Return (errors, warnings) without touching any file."""
    errors: list[str] = []
    warnings: list[str] = []
    picker_html = picker_path.read_text(encoding="utf-8")

    expected = build_warzones(root)
    expected_json = json.dumps(expected, ensure_ascii=False)

    _, _, current_json = extract_warzones_slice(picker_html)
    if current_json != expected_json:
        # Pinpoint which warzone(s) drifted for actionable feedback
        try:
            current_obj = json.loads(current_json)
            cur_map = {w["id"]: w for w in current_obj}
            exp_map = {w["id"]: w for w in expected}
            drifted = []
            for wid, ew in exp_map.items():
                cw = cur_map.get(wid)
                if cw != ew:
                    diffs = [k for k in set(ew) | set(cw or {}) if ew.get(k) != (cw or {}).get(k)]
                    drifted.append(f"{wid}({','.join(sorted(diffs))})")
            errors.append(
                f"WARZONES drifted from guides/01..05: {', '.join(drifted) or 'JSON formatting differs'} "
                f"(run: python scripts/sync_picker.py)"
            )
        except json.JSONDecodeError as exc:
            errors.append(f"Current WARZONES JSON invalid: {exc}")

    # Schema contract: every guide option title must have an OPTION_META entry
    meta_keys = set(extract_option_meta_keys(picker_html))
    guide_titles = {opt["title"] for w in expected for g in w["groups"] for opt in g["options"]}
    missing_meta = sorted(guide_titles - meta_keys)
    stale_meta = sorted(meta_keys - guide_titles)
    for title in missing_meta:
        errors.append(f"OPTION_META missing entry for guide option: {title}")
    for title in stale_meta:
        warnings.append(f"OPTION_META has unused key not in guides/: {title}")

    return errors, warnings


def sync_picker(root: Path = ROOT, picker_path: Path = PICKER_PATH) -> tuple[bool, list[str]]:
    """Sync guides/01..05 WARZONES into picker HTML. Returns (changed, warnings)."""
    picker_html = picker_path.read_text(encoding="utf-8")
    expected = build_warzones(root)
    expected_json = json.dumps(expected, ensure_ascii=False)
    val_start, val_end, current_json = extract_warzones_slice(picker_html)

    changed = current_json != expected_json
    if changed:
        # Use literal slicing (no regex backreference hazards) and preserve LF
        updated = picker_html[:val_start] + expected_json + picker_html[val_end:]
        picker_path.write_text(updated, encoding="utf-8", newline="\n")

    # Still audit OPTION_META contract and surface clearly
    meta_keys = set(extract_option_meta_keys(picker_html))
    guide_titles = {opt["title"] for w in expected for g in w["groups"] for opt in g["options"]}
    warnings = [f"OPTION_META missing entry: {t}" for t in sorted(guide_titles - meta_keys)]
    warnings += [f"OPTION_META unused key: {t}" for t in sorted(meta_keys - guide_titles)]
    return changed, warnings


def main() -> None:
    check_only = "--check" in sys.argv[1:]
    if check_only:
        errors, warnings = check_sync()
        for w in warnings:
            print("WARN:", w)
        if errors:
            for e in errors:
                print("ERROR:", e)
            sys.exit(1)
        print("SYNC CHECK OK: 发令卡拼装页.html matches guides/01..05 and OPTION_META contract.")
        return

    changed, warnings = sync_picker()
    print("SYNC UPDATED:" if changed else "SYNC NO-OP (already up to date):", PICKER_PATH)
    for w in warnings:
        print("WARN:", w)


if __name__ == "__main__":
    main()
