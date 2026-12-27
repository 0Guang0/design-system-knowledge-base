#!/usr/bin/env python3
"""Zero-dependency YAML frontmatter checker for 设计系统 KB files.

Checks KB files:
  00-从这里开始.md, README.md, GLOSSARY.md, REDIRECTS.md,
  learn/*.md, guides/*.md, reference/*.md (excluding _index.md)

Required keys:
  type, title, summary, tags, domain, status, last_verified, evidence, sources, qmd.metadata

Also checks that the first non-frontmatter non-empty line starts with '# '.
Supports --mode warn (default, exit 0) and --mode strict (exit 1 on any violation).
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ROOT_KB_FILES = ("00-从这里开始.md", "README.md", "GLOSSARY.md", "REDIRECTS.md")
KB_SUBDIRS = ("learn", "guides", "reference")

REQUIRED_TOP_KEYS = (
    "type",
    "title",
    "summary",
    "tags",
    "domain",
    "status",
    "last_verified",
    "evidence",
    "sources",
)


def configure_stdio() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def collect_kb_files(root: Path) -> list[Path]:
    files: list[Path] = []
    for name in ROOT_KB_FILES:
        p = root / name
        if p.is_file():
            files.append(p)
    for sub in KB_SUBDIRS:
        d = root / sub
        if d.is_dir():
            files.extend(
                sorted(p for p in d.glob("*.md") if p.is_file() and p.name != "_index.md")
            )
    return sorted(files, key=lambda p: p.relative_to(root).as_posix())


def split_frontmatter(text: str) -> tuple[str | None, str]:
    clean = text.lstrip("\ufeff")
    m = re.match(r"^---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|\Z)", clean, re.DOTALL)
    if not m:
        return None, clean
    return m.group(1), clean[m.end() :]


def parse_top_and_qmd(fm_text: str) -> tuple[dict[str, bool], bool]:
    """Return (top_key -> has_value_or_nested_block, has_qmd_metadata)."""
    lines = fm_text.splitlines()
    top_keys: dict[str, bool] = {}
    has_qmd_metadata = False

    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            i += 1
            continue
        m = re.match(r"^([A-Za-z_][\w-]*):(.*)$", line)
        if not m:
            i += 1
            continue
        key = m.group(1)
        inline_val = m.group(2).strip()
        if inline_val and not inline_val.startswith("#"):
            # Strip trailing inline comment only when unquoted
            val = inline_val if inline_val[:1] in ('"', "'") else re.split(r"\s+#", inline_val, maxsplit=1)[0].strip()
            has_val = val not in ("", "null", "~")
        else:
            has_val = False

        # Inspect indented children
        j = i + 1
        children: list[str] = []
        while j < len(lines):
            nxt = lines[j]
            if not nxt.strip() or nxt.strip().startswith("#"):
                j += 1
                continue
            if nxt[0] in (" ", "\t"):
                children.append(nxt)
                j += 1
            else:
                break

        if children:
            has_val = True
            if key == "qmd":
                for ci, child in enumerate(children):
                    cm = re.match(r"^[ \t]+metadata:(.*)$", child)
                    if cm:
                        c_indent = len(child) - len(child.lstrip(" \t"))
                        c_val = cm.group(1).strip()
                        if c_val and not c_val.startswith("#"):
                            has_qmd_metadata = True
                        else:
                            # Accept nested mapping/list or explicit empty mapping {}
                            for sub in children[ci + 1 :]:
                                sub_indent = len(sub) - len(sub.lstrip(" \t"))
                                if sub_indent > c_indent:
                                    has_qmd_metadata = True
                                    break
                                if sub.strip():
                                    break
                            else:
                                # Present as key with no children; treat as empty -> False
                                has_qmd_metadata = has_qmd_metadata or False
                        break

        top_keys[key] = has_val
        i = j

    return top_keys, has_qmd_metadata


def first_non_empty_line(body: str) -> str:
    for line in body.splitlines():
        if line.strip():
            return line
    return ""


def check_file(path: Path, rel: str) -> list[str]:
    issues: list[str] = []
    text = path.read_text(encoding="utf-8-sig", errors="replace")
    fm_raw, body = split_frontmatter(text)

    if fm_raw is None:
        issues.append(f"{rel}: missing YAML frontmatter")
    else:
        top_keys, has_qmd_metadata = parse_top_and_qmd(fm_raw)
        missing = [k for k in REQUIRED_TOP_KEYS if not top_keys.get(k)]
        if not has_qmd_metadata:
            missing.append("qmd.metadata")
        if missing:
            issues.append(f"{rel}: missing/empty frontmatter key(s): {', '.join(missing)}")

    first_line = first_non_empty_line(body)
    if not first_line.startswith("# "):
        preview = first_line[:50] if first_line else "<empty>"
        issues.append(f"{rel}: first non-empty body line does not start with '# ' (got: {preview!r})")

    return issues


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Validate KB YAML frontmatter and H1 opening line.")
    parser.add_argument("--mode", choices=("warn", "strict"), default="warn", help="warn (exit 0) or strict (exit 1).")
    parser.add_argument("--root", type=Path, default=ROOT, help="Repository root (default: parent of _tools).")
    args = parser.parse_args(argv)

    root = args.root.resolve()
    files = collect_kb_files(root)
    issues: list[str] = []
    for f in files:
        issues.extend(check_file(f, f.relative_to(root).as_posix()))

    prefix = "WARN" if args.mode == "warn" else "ERROR"
    for item in issues:
        print(f"{prefix}: {item}")

    affected = len({item.split(":", 1)[0] for item in issues})
    print(
        f"FRONTMATTER CHECK ({args.mode}): {len(files)} KB file(s) scanned, "
        f"{affected} file(s) with issues, {len(issues)} issue(s) total."
    )
    if args.mode == "strict" and issues:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
