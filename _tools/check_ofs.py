#!/usr/bin/env python3
"""Zero-dependency Open Factory Spec (OFS) & OpenWiki validator for 设计系统.

Validates:
- factory.yaml top-level keys, semver schemaVersion, blueprint reachability
- Cross-file reference existence (x-prompt stages, worker, scorer, runners, skills, automations)
- workers/ contains exactly one worker with workerRole: foreman
- scorers/*/scorer.md weights sum to 1.0 (±1e-6)
- benchmarks/*/suite.yaml pinnedCommits/baseCommit/targetCommit reachable in git (unless --no-git)
- openwiki/**/*.md repo://path#Lx(-Ly) line-range citations stay within file bounds
- Optional Draft 2020-12 JSON Schema validation when PyYAML+jsonschema are installed
- Zero plaintext secret token values across factory.yaml and OFS directories
Exits 1 on any violation.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import subprocess
import sys
from collections import deque
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
OFS_SUBDIRS = ("workers", "automations", "runners", "scorers", "benchmarks")

_TOOLS_DIR = str(Path(__file__).resolve().parent)
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)
from check_frontmatter import parse_frontmatter, split_frontmatter
from check_secrets import SECRET_RULES as SECRET_REGEXES

SENSITIVE_KEY_RE = re.compile(
    r"^[ \t]*(?:[A-Za-z0-9_-]*(?:secret|token|api[_-]?key|password))[ \t]*:[ \t]*(.+?)[ \t]*$",
    re.IGNORECASE,
)
SEMVER_RE = re.compile(r"^\d+\.\d+(?:\.\d+)?$")
REPO_REF_RE = re.compile(r"repo://([A-Za-z0-9_./\-]+)#L(\d+)(?:-L(\d+))?")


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


def parse_blueprint(lines: list[tuple[int, str]]) -> tuple[str | None, list[str], list[tuple[str, str]], list[str]]:
    """Extract (start, stage_names, transitions, referenced_files) from blueprint: section."""
    bp_idx = None
    for i, (indent, content) in enumerate(lines):
        if indent == 0 and re.match(r"^blueprint:\s*$", content):
            bp_idx = i
            break
    if bp_idx is None:
        return None, [], [], []

    bp_lines: list[tuple[int, str]] = []
    for indent, content in lines[bp_idx + 1 :]:
        if indent == 0:
            break
        bp_lines.append((indent, content))

    start: str | None = None
    stages: list[str] = []
    transitions: list[tuple[str, str]] = []
    refs: list[str] = []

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
            m_map_key = re.match(r"^([A-Za-z0-9_.-]+):\s*", content)
            if m_map_key and (stage_item_indent is None or indent == stage_item_indent):
                key_name = m_map_key.group(1)
                if key_name not in ("next", "on", "to", "transitions", "id", "name", "worker", "description"):
                    current_stage = key_name
                    stages.append(current_stage)
                    stage_item_indent = indent
            elif current_stage is not None:
                m_prompt = re.match(r"^x-prompt:\s*(.+)$", content)
                if m_prompt:
                    refs.append(f"stage:{current_stage}:x-prompt={strip_comment(m_prompt.group(1))}")
                m_worker = re.match(r"^worker:\s*(.+)$", content)
                if m_worker:
                    w = strip_comment(m_worker.group(1))
                    if w:
                        refs.append(f"stage:{current_stage}:worker=workers/{w}/worker.md")
                m_scorer = re.match(r"^scorer:\s*(.+)$", content)
                if m_scorer:
                    s = strip_comment(m_scorer.group(1))
                    if s:
                        refs.append(f"stage:{current_stage}:scorer=scorers/{s}/scorer.md")
        elif section == "transitions" and indent > section_indent:
            m_from = re.match(r"^-?\s*from:\s*(.+)$", content)
            m_to = re.match(r"^-?\s*to:\s*(.+)$", content)
            if m_from:
                current_from = strip_comment(m_from.group(1))
            elif m_to and current_from:
                t = strip_comment(m_to.group(1))
                if t:
                    transitions.append((current_from, t))

    return start, stages, transitions, refs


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


def _validate_factory_extra_refs(factory_text: str, root: Path) -> list[str]:
    errors: list[str] = []
    for pat, label in (
        (r"^\s*defaultRunner:\s*(.+)$", "workerDefaults.defaultRunner"),
        (r"^\s*browserRunner:\s*(.+)$", "workerDefaults.browserRunner"),
    ):
        for m in re.finditer(pat, factory_text, re.MULTILINE):
            ref = strip_comment(m.group(1))
            if ref and not (root / ref).exists():
                errors.append(f"factory.yaml: {label} target not found: {ref}")
    # Validate x-github.automations entries
    in_autos = False
    autos_indent = 0
    for raw in factory_text.splitlines():
        if not raw.strip() or raw.strip().startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        content = raw.lstrip(" ")
        if re.match(r"^automations:\s*$", content):
            in_autos = True
            autos_indent = indent
            continue
        if in_autos:
            if indent <= autos_indent:
                in_autos = False
                continue
            m_item = re.match(r"^-\s+(.+)$", content)
            if m_item:
                ref = strip_comment(m_item.group(1))
                if ref and not (root / ref).exists():
                    errors.append(f"factory.yaml: x-github.automations target not found: {ref}")
    return errors


def _validate_scorer_weights(fm: dict[str, Any], rel: str) -> list[str]:
    weights = fm.get("weights")
    if not isinstance(weights, dict) or not weights:
        return []
    total = 0.0
    for k, v in weights.items():
        if isinstance(v, (int, float)):
            total += float(v)
        elif isinstance(v, str):
            try:
                total += float(v)
            except ValueError:
                return [f"{rel}: scorer weight '{k}' is not numeric ({v!r})"]
        else:
            return [f"{rel}: scorer weight '{k}' is not numeric ({v!r})"]
    if not math.isclose(total, 1.0, abs_tol=1e-6):
        return [f"{rel}: scorer weights must sum to 1.0 (got {total:.6f})"]
    return []


def _git_commit_exists(root: Path, sha: str) -> bool:
    proc = subprocess.run(
        ["git", "cat-file", "-e", f"{sha}^{{commit}}"],
        cwd=str(root),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )
    return proc.returncode == 0


def _validate_benchmark_commits(text: str, rel: str, root: Path) -> list[str]:
    if not (root / ".git").exists():
        return []
    errors: list[str] = []
    seen: set[str] = set()
    for m in re.finditer(r"^\s*(?:-\s*)?(?:sha|parentSha|baseCommit|targetCommit):\s*['\"]?([0-9a-f]{7,40})['\"]?", text, re.MULTILINE):
        sha = m.group(1)
        if sha in seen:
            continue
        seen.add(sha)
        if not _git_commit_exists(root, sha):
            errors.append(f"{rel}: commit '{sha}' not reachable in local git history")
    return errors


def validate_openwiki_refs(root: Path) -> list[str]:
    errors: list[str] = []
    ow_dir = root / "openwiki"
    if not ow_dir.is_dir():
        return errors
    line_count_cache: dict[Path, int] = {}
    for md in sorted(ow_dir.rglob("*.md")):
        rel = md.relative_to(root).as_posix()
        txt = md.read_text(encoding="utf-8-sig", errors="replace")
        for m in REPO_REF_RE.finditer(txt):
            target_rel = m.group(1)
            start_ln = int(m.group(2))
            end_ln = int(m.group(3)) if m.group(3) else start_ln
            target_path = (root / target_rel).resolve()
            try:
                target_path.relative_to(root.resolve())
            except ValueError:
                errors.append(f"{rel}: repo:// ref escapes repo root: {m.group(0)}")
                continue
            if not target_path.is_file():
                errors.append(f"{rel}: repo:// ref file missing: {m.group(0)}")
                continue
            total_lines = line_count_cache.get(target_path)
            if total_lines is None:
                total_lines = len(target_path.read_text(encoding="utf-8-sig", errors="replace").splitlines())
                line_count_cache[target_path] = total_lines
            if start_ln < 1 or end_ln < start_ln or end_ln > total_lines:
                errors.append(
                    f"{rel}: repo:// ref line range out of bounds ({start_ln}-{end_ln} vs {total_lines} lines): {m.group(0)}"
                )
    return errors


def _optional_jsonschema_check(root: Path) -> tuple[list[str], str]:
    schema_path = root / "_meta" / "schemas" / "ofs-factory.schema.json"
    if not schema_path.is_file():
        return [], "skipped (no schema)"
    try:
        import yaml  # type: ignore[import-not-found]
        from jsonschema import Draft202012Validator  # type: ignore[import-not-found]
    except ImportError:
        return [], "skipped (optional pyyaml/jsonschema not installed)"
    data = yaml.safe_load((root / "factory.yaml").read_text(encoding="utf-8-sig"))
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)
    errs = [f"factory.yaml (jsonschema): {e.message}" for e in validator.iter_errors(data)]
    return errs, "validated"


def validate_ofs(root: Path, check_git: bool = True) -> tuple[list[str], str]:
    errors: list[str] = []
    factory_path = root / "factory.yaml"
    factory_text = factory_path.read_text(encoding="utf-8-sig", errors="replace")
    lines = parse_yaml_lines(factory_text)
    top = extract_top_level_keys(lines)

    for req in ("schemaVersion", "name", "repos", "blueprint"):
        if req not in top:
            errors.append(f"factory.yaml: missing required top-level key '{req}'")

    if "schemaVersion" in top:
        sv = top["schemaVersion"]
        if not sv or not SEMVER_RE.match(sv):
            errors.append(f"factory.yaml: schemaVersion must be semver (got {sv!r})")

    if "name" in top and not top["name"]:
        errors.append("factory.yaml: empty required key 'name'")

    if "blueprint" in top:
        start, stages, transitions, bp_refs = parse_blueprint(lines)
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
        for ref in bp_refs:
            label, path_str = ref.split("=", 1)
            if not (root / path_str).exists():
                errors.append(f"factory.yaml: {label} target not found: {path_str}")

    errors.extend(_validate_factory_extra_refs(factory_text, root))
    errors.extend(scan_text_for_secrets(factory_text, "factory.yaml"))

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

            fm_raw, _ = split_frontmatter(txt) if sf.suffix.lower() == ".md" else (txt, "")
            fm = parse_frontmatter(fm_raw) if fm_raw else {}

            if sub == "workers" and sf.name in ("worker.md", "worker.yaml", "worker.yml"):
                if fm.get("workerRole") == "foreman":
                    foremen.append(rel)
                skills = fm.get("skills")
                if isinstance(skills, list):
                    for sk in skills:
                        if isinstance(sk, str) and not (root / sk).exists():
                            errors.append(f"{rel}: skill ref not found: {sk}")

            if sub == "automations" and sf.name in ("automation.md", "automation.yaml", "automation.yml"):
                for key in ("workflow", "runner", "optionalRunner", "worker", "stage"):
                    ref = fm.get(key)
                    if isinstance(ref, str) and ref and not (root / ref).exists():
                        errors.append(f"{rel}: {key} ref not found: {ref}")
                scorers = fm.get("scorers")
                if isinstance(scorers, list):
                    for sc in scorers:
                        if isinstance(sc, str) and not (root / sc).exists():
                            errors.append(f"{rel}: scorer ref not found: {sc}")

            if sub == "scorers" and sf.name in ("scorer.md", "scorer.yaml", "scorer.yml"):
                errors.extend(_validate_scorer_weights(fm, rel))

            if sub == "benchmarks" and sf.name == "suite.yaml" and check_git:
                errors.extend(_validate_benchmark_commits(txt, rel, root))

    if (root / "workers").is_dir() and len(foremen) != 1:
        errors.append(
            f"workers/: expected exactly 1 workerRole: foreman, found {len(foremen)} ({foremen})"
        )

    errors.extend(validate_openwiki_refs(root))
    schema_errs, schema_note = _optional_jsonschema_check(root)
    errors.extend(schema_errs)
    return errors, schema_note


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Validate Open Factory Spec files and OpenWiki refs.")
    parser.add_argument("--root", type=Path, default=ROOT, help="Repository root.")
    parser.add_argument("--no-git", action="store_true", help="Skip git commit reachability checks.")
    args = parser.parse_args(argv)

    root = args.root.resolve()
    if not (root / "factory.yaml").exists():
        print("OFS check skipped: factory.yaml not present")
        return 0

    errors, schema_note = validate_ofs(root, check_git=not args.no_git)
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        print(f"OFS CHECK FAILED: {len(errors)} violation(s) (jsonschema: {schema_note}).")
        return 1

    print(f"OFS CHECK OK: factory.yaml, cross-refs, weights, and openwiki refs valid (jsonschema: {schema_note}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
