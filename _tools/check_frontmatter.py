#!/usr/bin/env python3
"""Zero-dependency OKF v0.3 YAML frontmatter & epistemic validator for 设计系统.

Scans:
- Active KB files: 00-从这里开始.md, README.md, GLOSSARY.md, REDIRECTS.md,
  learn/*.md, guides/*.md, reference/*.md (excluding _index.md)
- Evidence files: _sources/raw/*.md, _sources/claims/*.md, _sources/computations/*.md
  (excluding _index.md and README.md)

Enforces:
- Frontmatter size <= 16 KiB and no YAML anchors/aliases (& / *)
- Required keys: type, title, summary (or description), tags, domain, status,
  evidence, generated ({by, at}), sources ([{id, resource, locator?}]), qmd.metadata
- Strict enum validation for type, domain, status, evidence
- OKF v0.3 path resolution (leading '/' = repo root; relative = file dir; no '..' escape)
- Verified trust-tier invariant: status=verified requires verified[].at >= generated.at
- stale_after absolute timestamp check (supports --as-of for deterministic tests)
- Cross-file evidence propagation: status=verified cannot cite unverified/inferred local Markdown
- Attested Computation contract for type: Attested Computation
- Table wikilink pipe invariant ([[Target|Alias]], never [[Target\\|Alias]])
- First non-empty body line starts with '# '
"""
from __future__ import annotations

import argparse
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent

ROOT_KB_FILES = ("00-从这里开始.md", "README.md", "GLOSSARY.md", "REDIRECTS.md")
KB_SUBDIRS = ("learn", "guides", "reference")
SOURCE_SUBDIRS = ("_sources/raw", "_sources/claims", "_sources/computations")
EXCLUDED_SOURCE_NAMES = {"_index.md", "README.md"}

MAX_FRONTMATTER_BYTES = 16 * 1024

VALID_TYPES = frozenset({
    "concept", "learn", "guide", "reference", "glossary", "redirect",
    "source", "claim", "index", "note", "Attested Computation",
})
VALID_DOMAINS = frozenset({
    "visual", "3d", "motion", "perf", "web", "world", "film", "deck", "game", "qa", "cross",
})
VALID_STATUSES = frozenset({
    "draft", "verified", "external-inference", "not-checked", "needs-human", "archived", "deprecated",
})
NON_VERIFIED_SOURCE_STATUSES = frozenset({
    "draft", "external-inference", "not-checked", "needs-human",
})
VALID_EVIDENCE = frozenset({
    "empirical", "external-inference", "rule", "synthesis", "material", "mixed",
})

RFC3339_RE = re.compile(
    r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$"
)
YAML_ANCHOR_RE = re.compile(r"(?:^|[\s:,\[\{])[&*][A-Za-z_][A-Za-z0-9_-]*")
FENCE_RE = re.compile(r"^[ \t]*```[^\n]*\n.*?\n[ \t]*```", re.MULTILINE | re.DOTALL)
ESCAPED_TABLE_PIPE_RE = re.compile(r"\[\[[^\]]*\\\|[^\]]*\]\]")


def configure_stdio() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def collect_target_files(root: Path) -> list[Path]:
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
    for sub in SOURCE_SUBDIRS:
        d = root / sub
        if d.is_dir():
            files.extend(
                sorted(
                    p for p in d.glob("*.md")
                    if p.is_file() and p.name not in EXCLUDED_SOURCE_NAMES
                )
            )
    return sorted(files, key=lambda p: p.relative_to(root).as_posix())


def split_frontmatter(text: str) -> tuple[str | None, str]:
    clean = text.lstrip("\ufeff")
    m = re.match(r"^---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|\Z)", clean, re.DOTALL)
    if not m:
        return None, clean
    return m.group(1), clean[m.end() :]


def _strip_unquoted_comment(raw: str) -> str:
    in_single = False
    in_double = False
    i = 0
    while i < len(raw):
        ch = raw[i]
        if ch == "'" and not in_double:
            in_single = not in_single
        elif ch == '"' and not in_single and (i == 0 or raw[i - 1] != "\\"):
            in_double = not in_double
        elif ch == "#" and not in_single and not in_double:
            if i == 0 or raw[i - 1].isspace():
                return raw[:i].rstrip()
        i += 1
    return raw.strip()


def _parse_scalar(raw: str) -> Any:
    s = _strip_unquoted_comment(raw)
    if s in ("", "null", "~"):
        return None
    if s == "true":
        return True
    if s == "false":
        return False
    if len(s) >= 2 and s[0] == '"' and s[-1] == '"':
        return s[1:-1].replace('\\"', '"').replace("\\\\", "\\")
    if len(s) >= 2 and s[0] == "'" and s[-1] == "'":
        return s[1:-1].replace("''", "'")
    if s.startswith("[") and s.endswith("]"):
        inner = s[1:-1].strip()
        if not inner:
            return []
        return [_parse_scalar(part) for part in _split_flow_items(inner)]
    if s.startswith("{") and s.endswith("}"):
        inner = s[1:-1].strip()
        if not inner:
            return {}
        out: dict[str, Any] = {}
        for part in _split_flow_items(inner):
            if ":" in part:
                k, v = part.split(":", 1)
                out[k.strip().strip("\"'")] = _parse_scalar(v)
        return out
    if re.fullmatch(r"-?\d+", s):
        return int(s)
    return s


def _split_flow_items(text: str) -> list[str]:
    parts: list[str] = []
    cur: list[str] = []
    in_single = False
    in_double = False
    depth = 0
    for i, ch in enumerate(text):
        if ch == "'" and not in_double:
            in_single = not in_single
        elif ch == '"' and not in_single and (i == 0 or text[i - 1] != "\\"):
            in_double = not in_double
        elif not in_single and not in_double:
            if ch in "[{":
                depth += 1
            elif ch in "]}":
                depth -= 1
            elif ch == "," and depth == 0:
                parts.append("".join(cur).strip())
                cur = []
                continue
        cur.append(ch)
    if cur:
        parts.append("".join(cur).strip())
    return parts


def _parse_block(lines: list[tuple[int, str]], start: int, min_indent: int) -> tuple[Any, int]:
    if start >= len(lines):
        return None, start
    first_indent, first_content = lines[start]
    if first_indent < min_indent:
        return None, start
    if first_content.startswith("- ") or first_content == "-":
        return _parse_list(lines, start, first_indent)
    return _parse_mapping(lines, start, first_indent)


def _parse_list(lines: list[tuple[int, str]], start: int, list_indent: int) -> tuple[list[Any], int]:
    items: list[Any] = []
    i = start
    while i < len(lines):
        indent, content = lines[i]
        if indent < list_indent:
            break
        if indent > list_indent:
            break
        if not (content.startswith("- ") or content == "-"):
            break
        rest = content[2:].strip() if content.startswith("- ") else ""
        if not rest:
            val, i = _parse_block(lines, i + 1, list_indent + 1)
            items.append(val)
            continue
        km = re.match(r"^([A-Za-z_][\w-]*):(.*)$", rest)
        if km and not rest.startswith(('"', "'")):
            item_map: dict[str, Any] = {}
            k = km.group(1)
            v_raw = km.group(2).strip()
            item_indent = list_indent + 2
            if v_raw and not v_raw.startswith("#"):
                item_map[k] = _parse_scalar(v_raw)
                i += 1
            else:
                val, i = _parse_block(lines, i + 1, item_indent)
                item_map[k] = val
            while i < len(lines) and lines[i][0] >= item_indent:
                sub_indent, sub_content = lines[i]
                if sub_indent > item_indent:
                    break
                skm = re.match(r"^([A-Za-z_][\w-]*):(.*)$", sub_content)
                if not skm:
                    break
                sk = skm.group(1)
                sv_raw = skm.group(2).strip()
                if sv_raw and not sv_raw.startswith("#"):
                    item_map[sk] = _parse_scalar(sv_raw)
                    i += 1
                else:
                    sval, i = _parse_block(lines, i + 1, sub_indent + 1)
                    item_map[sk] = sval
            items.append(item_map)
        else:
            items.append(_parse_scalar(rest))
            i += 1
    return items, i


def _parse_mapping(lines: list[tuple[int, str]], start: int, map_indent: int) -> tuple[dict[str, Any], int]:
    out: dict[str, Any] = {}
    i = start
    while i < len(lines):
        indent, content = lines[i]
        if indent < map_indent:
            break
        if indent > map_indent:
            break
        km = re.match(r"^([A-Za-z_][\w-]*):(.*)$", content)
        if not km:
            i += 1
            continue
        key = km.group(1)
        val_raw = km.group(2).strip()
        if val_raw and not val_raw.startswith("#"):
            out[key] = _parse_scalar(val_raw)
            i += 1
        else:
            val, i = _parse_block(lines, i + 1, map_indent + 1)
            out[key] = val
    return out, i


def parse_frontmatter(fm_text: str) -> dict[str, Any]:
    lines: list[tuple[int, str]] = []
    for raw in fm_text.splitlines():
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        lines.append((indent, raw.lstrip(" ")))
    if not lines:
        return {}
    parsed, _ = _parse_mapping(lines, 0, lines[0][0])
    return parsed


def _parse_rfc3339(value: Any) -> datetime | None:
    if not isinstance(value, str) or not RFC3339_RE.match(value):
        return None
    normalized = value[:-1] + "+00:00" if value.endswith("Z") else value
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    return dt.astimezone(timezone.utc)


def _strip_quoted_segments(line: str) -> str:
    return re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\'\'|[^\'])*\'', '""', line)


def _has_yaml_anchor_or_alias(fm_text: str) -> bool:
    for line in fm_text.splitlines():
        if line.strip().startswith("#"):
            continue
        scrubbed = _strip_quoted_segments(line)
        if YAML_ANCHOR_RE.search(scrubbed):
            return True
    return False


def resolve_okf_path(resource: str, current_file: Path, root: Path) -> Path | None:
    """Resolve OKF v0.3 resource path; return None if it escapes root or is external URL."""
    if resource.startswith(("http://", "https://")):
        return None
    root_resolved = root.resolve()
    if resource.startswith("/"):
        candidate = (root_resolved / resource.lstrip("/")).resolve()
    else:
        candidate = (current_file.parent / resource).resolve()
    try:
        candidate.relative_to(root_resolved)
    except ValueError:
        return None
    return candidate


def _is_escaping_path(resource: str, current_file: Path, root: Path) -> bool:
    if resource.startswith(("http://", "https://")):
        return False
    root_resolved = root.resolve()
    if resource.startswith("/"):
        candidate = (root_resolved / resource.lstrip("/")).resolve()
    else:
        candidate = (current_file.parent / resource).resolve()
    try:
        candidate.relative_to(root_resolved)
        return False
    except ValueError:
        return True


def _validate_actor_stamp(stamp: Any, label: str) -> tuple[datetime | None, list[str]]:
    errs: list[str] = []
    if not isinstance(stamp, dict):
        return None, [f"{label} must be a mapping with 'by' and 'at'"]
    by_val = stamp.get("by")
    at_val = stamp.get("at")
    if not isinstance(by_val, str) or not by_val.strip():
        errs.append(f"{label}.by must be a non-empty string")
    dt = _parse_rfc3339(at_val)
    if dt is None:
        errs.append(f"{label}.at must be a valid RFC 3339 timestamp (got {at_val!r})")
    return dt, errs


def _check_table_wikilinks(body: str, rel: str) -> list[str]:
    issues: list[str] = []
    no_code = FENCE_RE.sub("", body)
    for lineno, line in enumerate(no_code.splitlines(), 1):
        if line.lstrip().startswith("|") and ESCAPED_TABLE_PIPE_RE.search(line):
            issues.append(f"{rel}: table wikilink uses escaped pipe '\\|' on body line {lineno}")
    return issues


def check_repository(root: Path, as_of: datetime | None = None) -> tuple[list[str], list[str], int]:
    """Return (errors, warnings, scanned_file_count)."""
    now = as_of if as_of is not None else datetime.now(timezone.utc)
    files = collect_target_files(root)
    parsed_by_path: dict[Path, tuple[str, dict[str, Any] | None, str]] = {}
    errors: list[str] = []
    warnings: list[str] = []

    for f in files:
        rel = f.relative_to(root).as_posix()
        text = f.read_text(encoding="utf-8-sig", errors="replace")
        fm_raw, body = split_frontmatter(text)
        if fm_raw is None:
            errors.append(f"{rel}: missing YAML frontmatter")
            parsed_by_path[f.resolve()] = (rel, None, body)
            continue
        if len(fm_raw.encode("utf-8")) > MAX_FRONTMATTER_BYTES:
            errors.append(f"{rel}: frontmatter exceeds OKF v0.3 16 KiB limit")
        if _has_yaml_anchor_or_alias(fm_raw):
            errors.append(f"{rel}: YAML anchor/alias (&/*) forbidden by OKF v0.3")
        fm = parse_frontmatter(fm_raw)
        parsed_by_path[f.resolve()] = (rel, fm, body)

    status_cache: dict[Path, str | None] = {}
    for p, (_, fm, _) in parsed_by_path.items():
        status_cache[p] = fm.get("status") if isinstance(fm, dict) and isinstance(fm.get("status"), str) else None

    for f in files:
        rel, fm, body = parsed_by_path[f.resolve()]
        # Opening H1 check
        first_line = next((ln for ln in body.splitlines() if ln.strip()), "")
        if not first_line.startswith("# "):
            preview = first_line[:50] if first_line else "<empty>"
            errors.append(f"{rel}: first non-empty body line does not start with '# ' (got: {preview!r})")
        # Table wikilink pipe invariant
        errors.extend(_check_table_wikilinks(body, rel))

        if fm is None:
            continue

        # Required top keys (summary or OKF alias description)
        for req in ("type", "title", "tags", "domain", "status", "evidence", "sources", "generated"):
            if fm.get(req) is None or fm.get(req) == "":
                errors.append(f"{rel}: missing/empty required frontmatter key '{req}'")
        if not (fm.get("summary") or fm.get("description")):
            errors.append(f"{rel}: missing/empty 'summary' (or OKF alias 'description')")

        qmd = fm.get("qmd")
        if not isinstance(qmd, dict) or not isinstance(qmd.get("metadata"), dict) or not qmd["metadata"]:
            errors.append(f"{rel}: missing/empty 'qmd.metadata'")

        # Enum checks
        doc_type = fm.get("type")
        if isinstance(doc_type, str) and doc_type not in VALID_TYPES:
            errors.append(f"{rel}: invalid type {doc_type!r}")
        domain = fm.get("domain")
        if isinstance(domain, str) and domain not in VALID_DOMAINS:
            errors.append(f"{rel}: invalid domain {domain!r}")
        status = fm.get("status")
        if isinstance(status, str) and status not in VALID_STATUSES:
            errors.append(f"{rel}: invalid status {status!r}")
        evidence = fm.get("evidence")
        if isinstance(evidence, str) and evidence not in VALID_EVIDENCE:
            errors.append(f"{rel}: invalid evidence {evidence!r}")

        # generated & verified timestamps
        gen_dt, gen_errs = _validate_actor_stamp(fm.get("generated"), f"{rel}: generated")
        errors.extend(gen_errs)

        ver_dts: list[datetime] = []
        raw_verified = fm.get("verified")
        if raw_verified is not None:
            if not isinstance(raw_verified, list):
                errors.append(f"{rel}: verified must be a list of {{by, at}} mappings")
            else:
                for idx, entry in enumerate(raw_verified):
                    dt, v_errs = _validate_actor_stamp(entry, f"{rel}: verified[{idx}]")
                    errors.extend(v_errs)
                    if dt is not None:
                        ver_dts.append(dt)

        if status == "verified" and gen_dt is not None:
            if not any(vdt >= gen_dt for vdt in ver_dts):
                errors.append(
                    f"{rel}: status=verified requires at least one verified[].at >= generated.at"
                )

        # stale_after check
        stale_raw = fm.get("stale_after")
        if stale_raw is not None:
            stale_dt = _parse_rfc3339(stale_raw)
            if stale_dt is None:
                errors.append(f"{rel}: stale_after must be a valid RFC 3339 timestamp (got {stale_raw!r})")
            elif now >= stale_dt:
                warnings.append(f"{rel}: note is stale (stale_after={stale_raw})")

        # sources OKF v0.3 {id, resource, locator?} + cross-file evidence propagation
        sources = fm.get("sources")
        if not isinstance(sources, list):
            if sources is not None:
                errors.append(f"{rel}: sources must be a list of {{id, resource}} mappings")
        else:
            for idx, src in enumerate(sources):
                if not isinstance(src, dict):
                    errors.append(
                        f"{rel}: sources[{idx}] must be an OKF v0.3 {{id, resource}} mapping (got {type(src).__name__})"
                    )
                    continue
                if "key" in src:
                    errors.append(f"{rel}: sources[{idx}] uses legacy 'key'; migrate to 'id' and 'resource'")
                sid = src.get("id")
                res = src.get("resource")
                if not isinstance(sid, str) or not sid.strip():
                    errors.append(f"{rel}: sources[{idx}].id must be a non-empty string")
                if not isinstance(res, str) or not res.strip():
                    errors.append(f"{rel}: sources[{idx}].resource must be a non-empty string")
                    continue
                if _is_escaping_path(res, f, root):
                    errors.append(f"{rel}: sources[{idx}].resource escapes repo root: {res!r}")
                    continue
                target = resolve_okf_path(res, f, root)
                if target is None:
                    continue
                if not target.exists():
                    errors.append(f"{rel}: sources[{idx}].resource not found: {res!r}")
                    continue
                if status == "verified" and target != f.resolve():
                    src_status = status_cache.get(target)
                    if src_status in NON_VERIFIED_SOURCE_STATUSES:
                        errors.append(
                            f"{rel}: status=verified cannot cite non-verified source "
                            f"{res!r} (status={src_status!r})"
                        )

        # superseded_by path guard
        sup_raw = fm.get("superseded_by")
        if isinstance(sup_raw, str) and sup_raw.strip():
            if _is_escaping_path(sup_raw, f, root):
                errors.append(f"{rel}: superseded_by escapes repo root: {sup_raw!r}")
            else:
                sup_target = resolve_okf_path(sup_raw, f, root)
                if sup_target is not None and not sup_target.exists():
                    errors.append(f"{rel}: superseded_by target not found: {sup_raw!r}")

        # Attested Computation contract
        if doc_type == "Attested Computation":
            for req_comp in ("computation", "executor", "attester"):
                if not fm.get(req_comp):
                    errors.append(f"{rel}: Attested Computation missing required '{req_comp}'")
            comp_res = fm.get("computation")
            if isinstance(comp_res, str):
                comp_path = resolve_okf_path(comp_res, f, root)
                if comp_path is None or not comp_path.exists():
                    errors.append(f"{rel}: Attested Computation target not found: {comp_res!r}")
            for role in ("executor", "attester"):
                obj = fm.get(role)
                if isinstance(obj, dict) and isinstance(obj.get("resource"), str):
                    rp = resolve_okf_path(obj["resource"], f, root)
                    if rp is None or not rp.exists():
                        errors.append(f"{rel}: {role}.resource not found: {obj['resource']!r}")

    return errors, warnings, len(files)


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Validate OKF v0.3 YAML frontmatter and epistemic rules.")
    parser.add_argument("--mode", choices=("warn", "strict"), default="warn", help="warn (exit 0) or strict (exit 1).")
    parser.add_argument("--root", type=Path, default=ROOT, help="Repository root (default: parent of _tools).")
    parser.add_argument("--as-of", type=str, default=None, help="Optional RFC 3339 UTC clock override for stale_after checks.")
    args = parser.parse_args(argv)

    as_of = _parse_rfc3339(args.as_of) if args.as_of else None
    if args.as_of and as_of is None:
        print(f"ERROR: invalid --as-of timestamp: {args.as_of!r}", file=sys.stderr)
        return 2

    errors, warnings, count = check_repository(args.root.resolve(), as_of=as_of)
    prefix_err = "WARN" if args.mode == "warn" else "ERROR"
    for item in errors:
        print(f"{prefix_err}: {item}")
    for item in warnings:
        print(f"{'WARN' if args.mode == 'warn' else 'ERROR'}: {item}")

    total_issues = len(errors) + len(warnings)
    affected = len({item.split(":", 1)[0] for item in (*errors, *warnings)})
    print(
        f"FRONTMATTER CHECK ({args.mode}): {count} file(s) scanned, "
        f"{affected} file(s) with issues, {total_issues} issue(s) total."
    )
    if args.mode == "strict" and total_issues > 0:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
