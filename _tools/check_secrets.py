#!/usr/bin/env python3
"""Zero-dependency secret scanner for 设计系统.

Scans repository text files against:
1. Optional literal patterns in _meta/keep-out.txt (one pattern per line; # comments ignored).
2. Built-in high-signal token regexes.

Prints ONLY file:line and rule name. Never echoes matched secret values.
Exits 1 if any match is found, 0 otherwise.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

SKIP_DIR_NAMES = {
    ".git",
    "node_modules",
    ".mcp-trash",
    "__pycache__",
}

SKIP_DIR_PREFIXES = ("archive",)

SKIP_REL_DIRS = (
    "studio/release",
    "studio/dist",
    "studio/src/generated",
)

SKIP_REL_FILES = {
    "_meta/keep-out.txt",
    "_tools/check_secrets.py",
}

SKIP_SUFFIXES = {
    ".png",
    ".jpg",
    ".webp",
    ".pdf",
    ".zip",
    ".sqlite",
}

SECRET_RULES: list[tuple[str, re.Pattern[str]]] = [
    ("token:as_sk", re.compile(r"as_sk_[A-Za-z0-9_-]{8,}")),
    ("token:sk", re.compile(r"\bsk-[A-Za-z0-9_-]{16,}")),
    ("token:ghp", re.compile(r"\bghp_[A-Za-z0-9]{20,}")),
    ("token:github_pat", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}")),
    ("token:aws_akia", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("token:google_aiza", re.compile(r"\bAIza[0-9A-Za-z_-]{20,}")),
    ("token:slack_xoxb", re.compile(r"\bxoxb-[0-9A-Za-z-]{10,}")),
    ("key:private_pem", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
]


def configure_stdio() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def load_keep_out(keep_out_path: Path) -> list[tuple[str, str | re.Pattern[str]]]:
    if not keep_out_path.is_file():
        return []
    patterns: list[tuple[str, str | re.Pattern[str]]] = []
    for idx, raw in enumerate(keep_out_path.read_text(encoding="utf-8-sig", errors="replace").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("regex:"):
            expr = line[len("regex:") :].strip()
            try:
                patterns.append((f"keep-out:line-{idx}:regex", re.compile(expr)))
            except re.error as exc:
                print(f"ERROR: invalid regex in {keep_out_path}:{idx}: {exc}", file=sys.stderr)
                raise SystemExit(1) from exc
        else:
            patterns.append((f"keep-out:line-{idx}", line))
    return patterns


def should_skip_dir(rel_posix: str, name: str) -> bool:
    if name in SKIP_DIR_NAMES or any(name.startswith(pref) for pref in SKIP_DIR_PREFIXES):
        return True
    for skip_dir in SKIP_REL_DIRS:
        if rel_posix == skip_dir or rel_posix.startswith(skip_dir + "/"):
            return True
    return False


def iter_candidate_files(target: Path, base_root: Path) -> list[Path]:
    if target.is_file():
        return [target]
    files: list[Path] = []
    stack = [target]
    while stack:
        cur = stack.pop()
        for entry in sorted(cur.iterdir(), key=lambda p: p.name):
            try:
                rel_posix = entry.relative_to(base_root).as_posix()
            except ValueError:
                rel_posix = entry.name
            if entry.is_dir():
                if not should_skip_dir(rel_posix, entry.name):
                    stack.append(entry)
                continue
            if rel_posix in SKIP_REL_FILES:
                continue
            if entry.suffix.lower() in SKIP_SUFFIXES:
                continue
            files.append(entry)
    return sorted(files, key=lambda p: p.as_posix())


def scan_file(
    path: Path,
    display_path: str,
    keep_out: list[tuple[str, str | re.Pattern[str]]],
) -> list[tuple[str, int, str]]:
    try:
        raw = path.read_bytes()
    except OSError:
        return []
    if b"\x00" in raw[:4096]:
        return []
    text = raw.decode("utf-8-sig", errors="replace")
    hits: list[tuple[str, int, str]] = []
    for lineno, line in enumerate(text.splitlines(), 1):
        for rule_name, matcher in keep_out:
            matched = matcher.search(line) is not None if isinstance(matcher, re.Pattern) else (matcher in line)
            if matched:
                hits.append((display_path, lineno, rule_name))
        for rule_name, regex in SECRET_RULES:
            if regex.search(line):
                hits.append((display_path, lineno, rule_name))
    return hits


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Scan files for secrets without printing secret values.")
    parser.add_argument("--path", type=Path, default=ROOT, help="File or directory to scan (default: repo root).")
    parser.add_argument(
        "--keep-out",
        type=Path,
        default=ROOT / "_meta" / "keep-out.txt",
        help="Optional keep-out literal patterns file (default: _meta/keep-out.txt).",
    )
    args = parser.parse_args(argv)

    target = args.path.resolve()
    if not target.exists():
        print(f"ERROR: scan target does not exist: {target}", file=sys.stderr)
        return 1

    base_root = target if target.is_dir() else target.parent
    keep_out = load_keep_out(args.keep_out)
    files = iter_candidate_files(target, base_root)

    all_hits: list[tuple[str, int, str]] = []
    for f in files:
        try:
            disp = f.relative_to(base_root).as_posix()
        except ValueError:
            disp = f.name
        all_hits.extend(scan_file(f, disp, keep_out))

    if all_hits:
        for disp, lineno, rule_name in all_hits:
            print(f"{disp}:{lineno} [{rule_name}]")
        print(f"SECRETS CHECK FAILED: {len(all_hits)} hit(s) across {len(files)} file(s).")
        return 1

    ko_note = f"keep-out rules={len(keep_out)}" if args.keep_out.is_file() else "keep-out absent"
    print(f"SECRETS CHECK OK: 0 hits across {len(files)} file(s) ({ko_note}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
