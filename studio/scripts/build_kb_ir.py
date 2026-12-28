#!/usr/bin/env python3
"""Compile root Markdown knowledge base into studio/src/generated/kb-ir.json.

Single-source compiler (zero third-party dependencies, Python 3.10+).
Loads declarative mappings from studio/config/*.json, reuses scripts/sync_picker.py
for guides/01..05 section 4.1/4.2 parity and frontmatter stripping, and emits
_sources/ledgers/unit-dependency-map.json for incremental impact tracking.

Usage:
  python studio/scripts/build_kb_ir.py          # Generate kb-ir.json & unit-dependency-map.json (if changed)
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
CONFIG_DIR = ROOT / "studio" / "config"
DOMAINS_CONFIG_PATH = CONFIG_DIR / "domains.json"
TERM_ALIASES_CONFIG_PATH = CONFIG_DIR / "term-aliases.json"
OUT_PATH = ROOT / "studio" / "src" / "generated" / "kb-ir.json"
DEP_MAP_PATH = ROOT / "_sources" / "ledgers" / "unit-dependency-map.json"
DEP_MAP_SCHEMA_VERSION = "learn-from-materials/unit-dependency-map-v1"
DEP_MAP_PAGE_ID = "design-system-kb"

SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))
TOOLS_DIR = ROOT / "_tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import sync_picker  # noqa: E402
from check_frontmatter import parse_frontmatter, split_frontmatter  # noqa: E402


def _extract_doc_meta(source_files: list[Path], root: Path) -> dict[str, dict[str, Any]]:
    doc_meta: dict[str, dict[str, Any]] = {}
    for path in sorted(source_files, key=lambda p: p.relative_to(root).as_posix()):
        rel = path.relative_to(root).as_posix()
        fm_raw, _ = split_frontmatter(path.read_text(encoding="utf-8-sig"))
        if fm_raw is None:
            raise ValueError(f"Missing YAML frontmatter in SSOT file: {rel}")
        fm = parse_frontmatter(fm_raw)
        sources_out: list[dict[str, str]] = []
        for s in fm.get("sources") or []:
            if not isinstance(s, dict) or not s.get("id") or not s.get("resource"):
                raise ValueError(f"{rel}: sources entries must be OKF v0.3 {{id, resource}} mappings")
            item = {"id": str(s["id"]), "resource": str(s["resource"])}
            if s.get("locator"):
                item["locator"] = str(s["locator"])
            sources_out.append(item)
        gen = fm.get("generated")
        if not isinstance(gen, dict) or not gen.get("by") or not gen.get("at"):
            raise ValueError(f"{rel}: missing generated {{by, at}}")
        entry: dict[str, Any] = {
            "status": str(fm["status"]),
            "evidence": str(fm["evidence"]),
            "sources": sources_out,
            "generated": {"by": str(gen["by"]), "at": str(gen["at"])},
        }
        ver = fm.get("verified")
        if isinstance(ver, list) and ver:
            entry["verified"] = [{"by": str(v["by"]), "at": str(v["at"])} for v in ver if isinstance(v, dict)]
        if isinstance(fm.get("stale_after"), str) and fm["stale_after"]:
            entry["staleAfter"] = fm["stale_after"]
        if isinstance(fm.get("superseded_by"), str) and fm["superseded_by"]:
            entry["supersededBy"] = fm["superseded_by"]
        doc_meta[rel] = entry
    return doc_meta


def _load_json_object(path: Path) -> dict[str, Any]:
    if not path.is_file():
        raise ValueError(f"Missing required config file: {path}")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON in config file {path}: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError(f"Config file {path} must contain a top-level JSON object")
    return data


def _parse_domain_pair_map(raw: Any, key: str, path: Path) -> dict[str, tuple[str, str]]:
    if not isinstance(raw, dict) or not raw:
        raise ValueError(f"{path}: '{key}' must be a non-empty object mapping prefix -> [id, label]")
    out: dict[str, tuple[str, str]] = {}
    for k, v in raw.items():
        if (
            not isinstance(k, str)
            or not k
            or not isinstance(v, list)
            or len(v) != 2
            or not all(isinstance(x, str) and x.strip() for x in v)
        ):
            raise ValueError(f"{path}: invalid entry '{k}' in '{key}' (expected [id, label] strings)")
        out[k] = (v[0], v[1])
    return out


def _parse_domain_order(raw: Any, key: str, path: Path) -> list[tuple[str, str]]:
    if not isinstance(raw, list) or not raw:
        raise ValueError(f"{path}: '{key}' must be a non-empty list of [id, label] pairs")
    out: list[tuple[str, str]] = []
    for i, item in enumerate(raw):
        if not isinstance(item, list) or len(item) != 2 or not all(isinstance(x, str) and x.strip() for x in item):
            raise ValueError(f"{path}: invalid item at '{key}[{i}]' (expected [id, label] strings)")
        out.append((item[0], item[1]))
    return out


def load_domains_config(
    path: Path = DOMAINS_CONFIG_PATH,
) -> tuple[dict[str, tuple[str, str]], dict[str, tuple[str, str]], list[tuple[str, str]]]:
    data = _load_json_object(path)
    return (
        _parse_domain_pair_map(data.get("domainSectionMap"), "domainSectionMap", path),
        _parse_domain_pair_map(data.get("warzoneDomainMap"), "warzoneDomainMap", path),
        _parse_domain_order(data.get("domainOrder"), "domainOrder", path),
    )


def load_term_aliases_config(path: Path = TERM_ALIASES_CONFIG_PATH) -> dict[str, list[str]]:
    data = _load_json_object(path)
    if not data:
        raise ValueError(f"{path}: term aliases object must not be empty")
    out: dict[str, list[str]] = {}
    for term_id, aliases in data.items():
        if (
            not isinstance(term_id, str)
            or not term_id.strip()
            or not isinstance(aliases, list)
            or not all(isinstance(a, str) and a for a in aliases)
        ):
            raise ValueError(f"{path}: invalid alias list for term '{term_id}'")
        out[term_id] = list(aliases)
    return out


DOMAIN_SECTION_MAP, WARZONE_DOMAIN_MAP, DOMAIN_ORDER = load_domains_config()
TERM_ALIASES = load_term_aliases_config()


def strip_frontmatter(text: str) -> str:
    """Strip optional leading UTF-8 BOM and YAML frontmatter block."""
    return sync_picker.strip_frontmatter(text)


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
    text = normalize_lf(strip_frontmatter(glossary_path.read_text(encoding="utf-8")))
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
    text = normalize_lf(strip_frontmatter(path.read_text(encoding="utf-8")))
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
    text = normalize_lf(strip_frontmatter(path.read_text(encoding="utf-8")))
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
        text = normalize_lf(strip_frontmatter(p.read_text(encoding="utf-8")))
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
    text = normalize_lf(strip_frontmatter(guide_path.read_text(encoding="utf-8")))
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
        "docMeta": _extract_doc_meta(source_files, root),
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

    doc_meta = ir.get("docMeta")
    if not isinstance(doc_meta, dict) or not doc_meta:
        errors.append("docMeta must be a non-empty object")
    else:
        for t in terms:
            if t["learnSource"]["file"] not in doc_meta:
                errors.append(f"docMeta missing learnSource file '{t['learnSource']['file']}'")
        for r in refs.values():
            if r["file"] not in doc_meta:
                errors.append(f"docMeta missing reference file '{r['file']}'")
        for w in ir["warzones"]:
            if w["file"] not in doc_meta:
                errors.append(f"docMeta missing warzone file '{w['file']}'")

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


def _unit_id_for_source(rel: str) -> str:
    if rel == "GLOSSARY.md":
        return "kb:glossary"
    p = Path(rel)
    prefix = p.stem.split("-", 1)[0]
    return f"kb:{p.parent.as_posix()}:{prefix}"


def build_unit_dependency_map(
    ir: dict[str, Any],
    source_files: list[Path],
    root: Path = ROOT,
) -> dict[str, Any]:
    """Build learn-from-materials/unit-dependency-map-v1 payload for parsed KB files."""
    terms_by_learn_file: dict[str, list[str]] = {}
    for term in ir["terms"]:
        terms_by_learn_file.setdefault(term["learnSource"]["file"], []).append(f"term:{term['id']}")

    refs_by_file: dict[str, list[str]] = {}
    for ref in ir["references"].values():
        refs_by_file.setdefault(ref["file"], []).append(f"ref:{ref['anchor']}")

    warzones_by_file: dict[str, dict[str, Any]] = {w["file"]: w for w in ir["warzones"]}
    all_term_refs = sorted(f"term:{t['id']}" for t in ir["terms"])

    entries: list[dict[str, Any]] = []
    for path in source_files:
        rel = path.relative_to(root).as_posix()
        file_bytes = normalize_lf(path.read_text(encoding="utf-8")).encode("utf-8")
        sha256_hex = hashlib.sha256(file_bytes).hexdigest()

        if rel == "GLOSSARY.md":
            derived = all_term_refs
        elif rel.startswith("learn/"):
            derived = sorted(set(terms_by_learn_file.get(rel, [])))
        elif rel.startswith("reference/"):
            derived = sorted(set(refs_by_file.get(rel, [])))
        elif rel.startswith("guides/"):
            wz = warzones_by_file.get(rel)
            if wz is not None:
                wz_terms: set[str] = set()
                for row in wz["base"]:
                    wz_terms.update(row["termIds"])
                for group in wz["groups"]:
                    for opt in group["options"]:
                        wz_terms.update(opt["termIds"])
                derived = [f"warzone:{wz['id']}", *sorted(f"term:{tid}" for tid in wz_terms)]
            else:
                derived = []
        else:
            derived = []

        entries.append(
            {
                "sourceKey": f"{rel}#file:0",
                "contentHash": sha256_hex,
                "unitIds": [_unit_id_for_source(rel)],
                "claimIds": [],
                "derivedRefs": derived,
            }
        )

    entries.sort(key=lambda e: e["sourceKey"])
    return {
        "schemaVersion": DEP_MAP_SCHEMA_VERSION,
        "pageId": DEP_MAP_PAGE_ID,
        "entries": entries,
    }


def validate_dependency_map(
    dep_map: dict[str, Any],
    source_files: list[Path],
    root: Path = ROOT,
) -> list[str]:
    errors: list[str] = []
    if dep_map.get("schemaVersion") != DEP_MAP_SCHEMA_VERSION:
        errors.append(f"unit-dependency-map schemaVersion mismatch: {dep_map.get('schemaVersion')}")
    if dep_map.get("pageId") != DEP_MAP_PAGE_ID:
        errors.append(f"unit-dependency-map pageId mismatch: {dep_map.get('pageId')}")

    entries = dep_map.get("entries")
    if not isinstance(entries, list):
        errors.append("unit-dependency-map entries must be a list")
        return errors

    keys = [e.get("sourceKey") for e in entries if isinstance(e, dict)]
    if keys != sorted(keys):
        errors.append("unit-dependency-map entries are not sorted by sourceKey")
    if len(keys) != len(set(keys)):
        errors.append("unit-dependency-map contains duplicate sourceKey values")

    expected_keys = sorted(f"{p.relative_to(root).as_posix()}#file:0" for p in source_files)
    if keys != expected_keys:
        errors.append(f"unit-dependency-map sourceKey set mismatch: got {len(keys)}, expected {len(expected_keys)}")

    for entry in entries:
        sk = entry.get("sourceKey")
        ch = entry.get("contentHash")
        if not isinstance(ch, str) or not re.fullmatch(r"[0-9a-f]{64}", ch):
            errors.append(f"unit-dependency-map '{sk}' has invalid SHA-256 contentHash: {ch!r}")
        for field in ("unitIds", "claimIds", "derivedRefs"):
            vals = entry.get(field)
            if not isinstance(vals, list) or len(vals) != len(set(vals)):
                errors.append(f"unit-dependency-map '{sk}' field '{field}' must be a list of unique strings")
            elif not all(isinstance(v, str) and v for v in vals):
                errors.append(f"unit-dependency-map '{sk}' field '{field}' contains empty/non-string value")
        if not entry.get("unitIds"):
            errors.append(f"unit-dependency-map '{sk}' has empty unitIds")

    return errors


def _write_if_changed(path: Path, rendered: str, label: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and normalize_lf(path.read_text(encoding="utf-8")) == rendered:
        print(f"{label} NO-OP (unchanged): {path}")
    else:
        path.write_text(rendered, encoding="utf-8", newline="\n")
        print(f"{label} WRITTEN: {path}")


def main() -> None:
    check_only = "--check" in sys.argv[1:]
    ir, source_files, raw_warzones = build_kb_ir(ROOT)
    rendered_ir = json.dumps(ir, ensure_ascii=False, indent=2) + "\n"
    dep_map = build_unit_dependency_map(ir, source_files, ROOT)
    rendered_dep_map = json.dumps(dep_map, ensure_ascii=False, indent=2) + "\n"

    errors = validate_ir(ir, ROOT, raw_warzones=raw_warzones, serialized=rendered_ir)
    errors.extend(validate_dependency_map(dep_map, source_files, ROOT))
    if errors:
        for e in errors:
            print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)

    if check_only:
        drift_errors: list[str] = []
        if not OUT_PATH.exists():
            drift_errors.append(
                f"Missing generated IR file: {OUT_PATH} (run: python studio/scripts/build_kb_ir.py)"
            )
        elif normalize_lf(OUT_PATH.read_text(encoding="utf-8")) != rendered_ir:
            drift_errors.append(
                f"{OUT_PATH} is stale relative to source Markdown (run: python studio/scripts/build_kb_ir.py)"
            )

        if not DEP_MAP_PATH.exists():
            drift_errors.append(
                f"Missing generated unit dependency map: {DEP_MAP_PATH} (run: python studio/scripts/build_kb_ir.py)"
            )
        elif normalize_lf(DEP_MAP_PATH.read_text(encoding="utf-8")) != rendered_dep_map:
            drift_errors.append(
                f"{DEP_MAP_PATH} is stale relative to source Markdown (run: python studio/scripts/build_kb_ir.py)"
            )

        if drift_errors:
            for e in drift_errors:
                print(f"ERROR: {e}", file=sys.stderr)
            sys.exit(1)

        print(
            f"KB-IR CHECK OK: hash={ir['contentHash']} stats={ir['stats']} "
            f"depMapEntries={len(dep_map['entries'])}"
        )
        return

    _write_if_changed(OUT_PATH, rendered_ir, "KB-IR")
    _write_if_changed(DEP_MAP_PATH, rendered_dep_map, "DEP-MAP")
    print(f"SUMMARY: hash={ir['contentHash']} stats={ir['stats']} depMapEntries={len(dep_map['entries'])}")


if __name__ == "__main__":
    main()
