#!/usr/bin/env python3
"""Zero-dependency vault health checker adapted for 设计系统.

Checks:
- Broken relative Markdown links [text](path) and wikilinks [[...]]
- Frontmatter presence, summary, and source/sources
- Orphan notes (no inbound link, excluding index/entry files)
- Duplicate content (SHA-256)
- Filenames containing spaces
- Empty directories

Exits 1 on broken links (or missing source when --require-source is set).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

EXCLUDE_DIRS = {
    ".git",
    ".github",
    "node_modules",
    "studio",
    ".mcp-trash",
    "openwiki",
    "stages",
    "workers",
    "automations",
    "scorers",
    "benchmarks",
    "runners",
    "skills",
    "_meta",
    "_templates",
    "_tools",
}
EXCLUDE_PREFIXES = ("archive",)
EXCLUDE_REL_PATHS = {
    "AGENTS.md",
    "CLAUDE.md",
    "GEMINI.md",
    "CONTEXT.md",
    "_sources/CONTEXT.md",
    "_sources/methods/patterns.md",
    "_sources/raw/README.md",
}

FENCE_RE = re.compile(r"^[ \t]*```[^\n]*\n.*?\n[ \t]*```", re.MULTILINE | re.DOTALL)
MD_LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
WIKILINK_RE = re.compile(r"\[\[([^\]]+)\]\]")

INDEX_STEMS = {
    "index",
    "_index",
    "readme",
    "home",
    "moc",
    "00-从这里开始",
    "glossary",
    "redirects",
}


def configure_stdio() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def is_excluded_dir(name: str) -> bool:
    return name in EXCLUDE_DIRS or any(name.startswith(p) for p in EXCLUDE_PREFIXES)


def find_md_and_empty_dirs(vault: Path) -> tuple[list[Path], list[str]]:
    md_files: list[Path] = []
    empty_dirs: list[str] = []
    for cur_root, dirs, files in os.walk(vault):
        dirs[:] = sorted(d for d in dirs if not is_excluded_dir(d))
        if not dirs and not files and Path(cur_root) != vault:
            empty_dirs.append(Path(cur_root).relative_to(vault).as_posix())
        for f in sorted(files):
            if f.endswith(".md"):
                candidate = Path(cur_root) / f
                rel = candidate.relative_to(vault).as_posix()
                if rel in EXCLUDE_REL_PATHS:
                    continue
                md_files.append(candidate)
    return sorted(md_files, key=lambda p: p.relative_to(vault).as_posix()), empty_dirs


def parse_frontmatter(text: str) -> tuple[dict[str, str] | None, str]:
    clean = text.lstrip("\ufeff")
    m = re.match(r"^---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|\Z)", clean, re.DOTALL)
    if not m:
        return None, clean
    fm: dict[str, str] = {}
    for line in m.group(1).splitlines():
        km = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", line)
        if km:
            fm[km.group(1)] = km.group(2).strip()
    return fm, clean[m.end() :]


def wikilink_stem(raw: str) -> str:
    target = raw.split("|")[0].split("#")[0].split("^")[0].strip()
    return os.path.splitext(os.path.basename(target))[0].lower()


def clean_md_href(raw: str) -> str:
    s = raw.strip()
    if s.startswith("<") and s.endswith(">"):
        s = s[1:-1].strip()
    if " " in s:
        s = s.split(" ", 1)[0].strip()
    return s


def check_vault(vault: Path, require_source: bool = False) -> dict:
    md_files, empty_dirs = find_md_and_empty_dirs(vault)
    by_resolved = {p.resolve(): p.relative_to(vault).as_posix() for p in md_files}
    by_stem_lower = {p.stem.lower(): p.relative_to(vault).as_posix() for p in md_files}

    broken_links: list[dict[str, str]] = []
    missing_fm: list[str] = []
    missing_source: list[str] = []
    missing_summary: list[str] = []
    spaced_names: list[str] = []
    inbound: dict[str, int] = defaultdict(int)
    hashes: dict[str, list[str]] = defaultdict(list)

    for path in md_files:
        rel = path.relative_to(vault).as_posix()
        text = path.read_text(encoding="utf-8-sig", errors="replace")

        h = hashlib.sha256(text.encode("utf-8", "replace")).hexdigest()
        hashes[h].append(rel)

        if " " in path.name:
            spaced_names.append(rel)

        fm, body = parse_frontmatter(text)
        if fm is None:
            if path.stem.lower() not in INDEX_STEMS:
                missing_fm.append(rel)
        else:
            if "source" not in fm and "sources" not in fm:
                missing_source.append(rel)
            if "summary" not in fm and "description" not in fm:
                missing_summary.append(rel)

        no_code = FENCE_RE.sub("", body)

        # Wikilinks
        for raw in WIKILINK_RE.findall(no_code):
            stem = wikilink_stem(raw)
            if not stem:
                continue
            tgt_rel = by_stem_lower.get(stem)
            if tgt_rel is not None:
                if tgt_rel != rel:
                    inbound[tgt_rel] += 1
            else:
                broken_links.append({"file": rel, "type": "wikilink", "target": raw.strip()})

        # Relative Markdown links
        for raw in MD_LINK_RE.findall(no_code):
            href = clean_md_href(raw)
            if not href or href.startswith(("#", "http://", "https://", "mailto:", "data:", "javascript:")):
                continue
            rel_part = href.split("#", 1)[0]
            if not rel_part:
                continue
            target_path = (path.parent / rel_part).resolve()
            if not target_path.exists():
                broken_links.append({"file": rel, "type": "markdown", "target": raw.strip()})
            elif target_path in by_resolved:
                tgt_rel = by_resolved[target_path]
                if tgt_rel != rel:
                    inbound[tgt_rel] += 1

    orphans = [
        p.relative_to(vault).as_posix()
        for p in md_files
        if p.stem.lower() not in INDEX_STEMS and inbound[p.relative_to(vault).as_posix()] == 0
    ]
    duplicates = [group for group in hashes.values() if len(group) > 1]

    return {
        "vault": vault.as_posix(),
        "total_notes": len(md_files),
        "broken_links": broken_links,
        "missing_frontmatter": missing_fm,
        "missing_source": missing_source,
        "missing_summary": missing_summary,
        "orphans": orphans,
        "duplicates": duplicates,
        "spaced_names": spaced_names,
        "empty_dirs": empty_dirs,
        "require_source": require_source,
    }


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Vault health checker for Markdown and wikilinks.")
    parser.add_argument("--dir", type=Path, default=ROOT, help="Directory to scan (default: repo root).")
    parser.add_argument("--json", action="store_true", help="Print report as JSON.")
    parser.add_argument("--require-source", action="store_true", help="Exit 1 if any note lacks source/sources.")
    args = parser.parse_args(argv)

    vault = args.dir.resolve()
    if not vault.is_dir():
        print(f"ERROR: directory does not exist: {vault}", file=sys.stderr)
        return 1

    report = check_vault(vault, require_source=args.require_source)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"Vault: {report['vault']} ({report['total_notes']} markdown file(s))")
        print(f"Broken links: {len(report['broken_links'])}")
        for b in report["broken_links"][:25]:
            print(f"  BROKEN [{b['type']}]: {b['file']} -> {b['target']}")
        print(
            f"Frontmatter: missing={len(report['missing_frontmatter'])}, "
            f"missing_summary={len(report['missing_summary'])}, "
            f"missing_source={len(report['missing_source'])}"
        )
        print(f"Orphans: {len(report['orphans'])}")
        for o in report["orphans"][:10]:
            print(f"  ORPHAN: {o}")
        print(f"Duplicate SHA-256 groups: {len(report['duplicates'])}")
        print(f"Filenames with spaces: {len(report['spaced_names'])}")
        print(f"Empty directories: {len(report['empty_dirs'])}")

    failed = bool(report["broken_links"]) or (args.require_source and bool(report["missing_source"]))
    if failed:
        return 1
    if not args.json:
        print("VAULT HEALTH CHECK OK.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
