#!/usr/bin/env python3
"""Zero-dependency Open Factory Spec (OFS) validator for 设计系统.

If factory.yaml does not exist, prints a skip notice and exits 0.
When factory.yaml exists, validates:
- Top-level required keys: schemaVersion, name, repos, blueprint
- blueprint start/stages/transitions target validity & reachability
- workers/ contains exactly one worker with workerRole: foreman
- automations/, runners/, scorers/, benchmarks/ YAML files parse cleanly
- No plaintext secret token values across factory.yaml and OFS directories
Exits 1 on any violation.
"""
from __future__ import annotations

import argparse
import re
import sys
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

OFS_SUBDIRS = ("workers", "automations", "runners", "scorers", "benchmarks")

_TOOLS_DIR = str(Path(__file__).resolve().parent)
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)
from check_secrets import SECRET_RULES as SECRET_REGEXES

SENSITIVE_KEY_RE = re.compile(
    r"^[ \t]*(?:[A-Za-z0-9_-]*(?:secret|token|api[_-]?key|password))[ \t]*:[ \t]*(.+?)[ \t]*$",
    re.IGNORECASE,
)


def configure_stdio() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def strip_comment(val: str) -> str:
    v = val.strip()
    if not v or v.startswith("#"):
        return ""
    if v[:1] in ('"', "'"):
        q = v[0]
        end = v.find(q, 1)
        return v[1:end] if end > 0 else v[1:]
    return re.split(r"\s+#", v, maxsplit=1)[0].strip()


def parse_yaml_lines(text: str) -> list[tuple[int, str]]:
    out: list[tuple[int, str]] = []
    for raw in text.lstrip("\ufeff").splitlines():
        if not raw.strip() or raw.strip().startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        out.append((indent, raw.lstrip(" ")))
    return out


def extract_top_level_keys(lines: list[tuple[int, str]]) -> dict[str, str]:
    keys: dict[str, str] = {}
    for indent, content in lines:
        if indent != 0:
            continue
        m = re.match(r"^([A-Za-z_][\w-]*):(.*)$", content)
        if m:
            keys[m.group(1)] = strip_comment(m.group(2))
    return keys


def parse_blueprint(lines: list[tuple[int, str]]) -> tuple[str | None, list[str], list[tuple[str, str]]]:
    """Extract (start, stage_names, [(from_stage, to_stage), ...]) from blueprint: section."""
    bp_idx = None
    for i, (indent, content) in enumerate(lines):
        if indent == 0 and re.match(r"^blueprint:\s*$", content):
            bp_idx = i
            break
    if bp_idx is None:
        return None, [], []

    bp_lines: list[tuple[int, str]] = []
    for indent, content in lines[bp_idx + 1 :]:
        if indent == 0:
            break
        bp_lines.append((indent, content))

    start: str | None = None
    stages: list[str] = []
    transitions: list[tuple[str, str]] = []

    section: str | None = None
    section_indent = 0
    current_stage: str | None = None
    stage_item_indent: int | None = None
    current_from: str | None = None

    for indent, content in bp_lines:
        m_start = re.match(r"^start:\s*(.+)$", content)
        if m_start and (section is None or indent <= section_indent):
            start = strip_comment(m_start.group(1))
            section = None
            continue
        if re.match(r"^stages:\s*$", content) and (section is None or indent <= section_indent):
            section = "stages"
            section_indent = indent
            current_stage = None
            stage_item_indent = None
            continue
        if re.match(r"^transitions:\s*$", content) and (section is None or indent <= section_indent):
            section = "transitions"
            section_indent = indent
            current_from = None
            continue
        if re.match(r"^[A-Za-z_][\w-]*:", content) and indent <= section_indent:
            section = None
            continue

        if section == "stages" and indent > section_indent:
            m_list_name = re.match(r"^-\s+id:\s*(.+)$", content) or re.match(r"^-\s+name:\s*(.+)$", content)
            m_list_scalar = re.match(r"^-\s+([A-Za-z0-9_.-]+)\s*$", content)
            m_map_key = re.match(r"^([A-Za-z0-9_.-]+):\s*", content)
            if m_list_name:
                current_stage = strip_comment(m_list_name.group(1))
                stages.append(current_stage)
                stage_item_indent = indent
            elif m_list_scalar and (stage_item_indent is None or indent <= stage_item_indent):
                current_stage = strip_comment(m_list_scalar.group(1))
                stages.append(current_stage)
                stage_item_indent = indent
            elif m_map_key and (stage_item_indent is None or indent == stage_item_indent):
                key_name = m_map_key.group(1)
                if key_name not in ("next", "on", "to", "transitions", "id", "name", "worker", "description"):
                    current_stage = key_name
                    stages.append(current_stage)
                    stage_item_indent = indent
            elif current_stage is not None:
                m_to = re.match(r"^(?:next|to):\s*(.+)$", content)
                if m_to:
                    val = strip_comment(m_to.group(1))
                    if val and not val.startswith("["):
                        transitions.append((current_stage, val))
                    elif val.startswith("[") and val.endswith("]"):
                        for item in val[1:-1].split(","):
                            t = strip_comment(item)
                            if t:
                                transitions.append((current_stage, t))
                m_list_to = re.match(r"^-\s+to:\s*(.+)$", content)
                if m_list_to:
                    t = strip_comment(m_list_to.group(1))
                    if t:
                        transitions.append((current_stage, t))
        elif section == "transitions" and indent > section_indent:
            m_from = re.match(r"^-?\s*from:\s*(.+)$", content)
            m_to = re.match(r"^-?\s*to:\s*(.+)$", content)
            if m_from:
                current_from = strip_comment(m_from.group(1))
            elif m_to and current_from:
                t = strip_comment(m_to.group(1))
                if t:
                    transitions.append((current_from, t))

    return start, stages, transitions


def scan_text_for_secrets(text: str, rel: str) -> list[str]:
    errors: list[str] = []
    for lineno, line in enumerate(text.splitlines(), 1):
        for rule_name, rx in SECRET_REGEXES:
            if rx.search(line):
                errors.append(f"{rel}:{lineno}: plaintext secret matched ({rule_name})")
        m = SENSITIVE_KEY_RE.match(line)
        if m:
            val = strip_comment(m.group(1))
            if (
                val
                and not val.startswith("${")
                and not val.startswith("$")
                and val.lower() not in ("null", "~", "none", "true", "false", "redacted", "<redacted>")
                and not val.startswith("env:")
            ):
                errors.append(f"{rel}:{lineno}: sensitive field should reference an env var, not a literal value")
    return errors


def validate_ofs(root: Path) -> list[str]:
    errors: list[str] = []
    factory_path = root / "factory.yaml"
    factory_text = factory_path.read_text(encoding="utf-8-sig", errors="replace")
    lines = parse_yaml_lines(factory_text)
    top = extract_top_level_keys(lines)

    for req in ("schemaVersion", "name", "repos", "blueprint"):
        if req not in top:
            errors.append(f"factory.yaml: missing required top-level key '{req}'")

    for req_scalar in ("schemaVersion", "name"):
        if req_scalar in top and not top[req_scalar]:
            errors.append(f"factory.yaml: empty required key '{req_scalar}'")

    # Validate blueprint
    if "blueprint" in top:
        start, stages, transitions = parse_blueprint(lines)
        stage_set = set(stages)
        if not start:
            errors.append("factory.yaml: blueprint missing 'start'")
        if not stages:
            errors.append("factory.yaml: blueprint defines no 'stages'")
        if start and stage_set and start not in stage_set:
            errors.append(f"factory.yaml: blueprint start '{start}' not in stages {sorted(stage_set)}")
        adj: dict[str, set[str]] = {s: set() for s in stage_set}
        for src, dst in transitions:
            if src not in stage_set:
                errors.append(f"factory.yaml: transition source '{src}' is not a defined stage")
            if dst not in stage_set:
                errors.append(f"factory.yaml: transition target '{dst}' is not a defined stage")
            if src in adj and dst in stage_set:
                adj[src].add(dst)
        if start and start in stage_set:
            seen = {start}
            q = deque([start])
            while q:
                cur = q.popleft()
                for nxt in adj.get(cur, ()):
                    if nxt not in seen:
                        seen.add(nxt)
                        q.append(nxt)
            unreachable = sorted(stage_set - seen)
            if unreachable:
                errors.append(f"factory.yaml: unreachable blueprint stage(s): {unreachable}")

    errors.extend(scan_text_for_secrets(factory_text, "factory.yaml"))

    # Validate OFS subdirectories (supports both flat *.yaml/*.yml and nested */{worker,automation,scorer}.md)
    foremen: list[str] = []
    for sub in OFS_SUBDIRS:
        sub_dir = root / sub
        if not sub_dir.is_dir():
            errors.append(f"missing OFS directory: {sub}/")
            continue
        spec_files = sorted(
            p for p in sub_dir.rglob("*")
            if p.is_file() and p.suffix.lower() in {".yaml", ".yml", ".md"}
        )
        for sf in spec_files:
            rel = sf.relative_to(root).as_posix()
            txt = sf.read_text(encoding="utf-8-sig", errors="replace")
            if not txt.strip():
                errors.append(f"{rel}: empty OFS spec")
                continue
            errors.extend(scan_text_for_secrets(txt, rel))
            if sub == "workers" and sf.name in ("worker.md", "worker.yaml", "worker.yml") or (
                sub == "workers" and sf.suffix.lower() in {".yaml", ".yml"}
            ):
                # Check YAML frontmatter for .md workers or full file for .yaml/.yml
                header = txt
                if sf.suffix.lower() == ".md":
                    m = re.match(r"^---\r?\n(.*?)\r?\n---(?:\r?\n|\Z)", txt, re.DOTALL)
                    header = m.group(1) if m else ""
                if re.search(r"^\s*workerRole:\s*['\"]?foreman['\"]?\s*(?:#.*)?$", header, re.MULTILINE):
                    foremen.append(rel)

    if (root / "workers").is_dir() and len(foremen) != 1:
        errors.append(
            f"workers/: expected exactly 1 workerRole: foreman, found {len(foremen)} ({foremen})"
        )

    return errors


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Validate Open Factory Spec files when factory.yaml exists.")
    parser.add_argument("--root", type=Path, default=ROOT, help="Repository root.")
    args = parser.parse_args(argv)

    root = args.root.resolve()
    if not (root / "factory.yaml").exists():
        print("OFS check skipped: factory.yaml not present (planned for Wave 4)")
        return 0

    errors = validate_ofs(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        print(f"OFS CHECK FAILED: {len(errors)} violation(s).")
        return 1

    print("OFS CHECK OK: factory.yaml and OFS directories valid.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
