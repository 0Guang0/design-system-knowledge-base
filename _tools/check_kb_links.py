#!/usr/bin/env python3
"""Zero-dependency KB link validator and learn/ concept prerequisite DAG checker.

Validates:
1. Internal Markdown links across KB files:
   00-从这里开始.md, README.md, GLOSSARY.md, REDIRECTS.md,
   learn/*.md, guides/*.md, reference/*.md
2. Learn concept DAG acyclicity:
   - Nodes: learn/<file>#<anchor> targets linked from GLOSSARY.md
   - Edges: internal links inside each learn section pointing to another learn node
     (ignores links to guides/ or reference/ and ignores self-links)

Supports --graph-out <path> to emit JSONL nodes and edges.
Exits 1 on any broken link or cycle.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ROOT_KB_FILES = ("00-从这里开始.md", "README.md", "GLOSSARY.md", "REDIRECTS.md")
KB_SUBDIRS = ("learn", "guides", "reference")

FENCE_RE = re.compile(r"^[ \t]*```[^\n]*\n.*?\n[ \t]*```", re.MULTILINE | re.DOTALL)
LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
ANCHOR_HTML_RE = re.compile(r"""<a\s+id=["']([^"']+)["']\s*>""", re.IGNORECASE)
HEADING_RE = re.compile(r"^#{1,6}\s+(.+)$", re.MULTILINE)


def configure_stdio() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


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


def collect_kb_files(root: Path) -> list[Path]:
    files: list[Path] = []
    for name in ROOT_KB_FILES:
        p = root / name
        if p.is_file():
            files.append(p)
    for sub in KB_SUBDIRS:
        d = root / sub
        if d.is_dir():
            files.extend(sorted(p for p in d.glob("*.md") if p.is_file()))
    return sorted(files, key=lambda p: p.relative_to(root).as_posix())


def clean_href(raw: str) -> str:
    s = raw.strip()
    if s.startswith("<") and s.endswith(">"):
        s = s[1:-1].strip()
    # Drop optional Markdown link title: path "title"
    if " " in s:
        s = s.split(" ", 1)[0].strip()
    return s


def resolve_internal_link(src: Path, raw_target: str) -> tuple[Path, str] | None:
    target = clean_href(raw_target)
    if not target or target.startswith(("http://", "https://", "mailto:", "data:", "javascript:")):
        return None
    if "#" in target:
        rel_file, frag = target.split("#", 1)
    else:
        rel_file, frag = target, ""
    target_path = src if rel_file == "" else (src.parent / rel_file).resolve()
    return target_path, frag


def build_learn_sections(text: str) -> list[tuple[str, str]]:
    """Split a learn/*.md body into (anchor_id, section_text) slices."""
    matches = list(ANCHOR_HTML_RE.finditer(text))
    sections: list[tuple[str, str]] = []
    for idx, m in enumerate(matches):
        aid = m.group(1)
        start = m.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        # Stop at a top-level ## heading if one precedes the next anchor
        chunk = text[start:end]
        next_h2 = re.search(r"\n##\s+", chunk)
        if next_h2:
            chunk = chunk[: next_h2.start()]
        sections.append((aid, chunk))
    return sections


def find_cycles(nodes: set[str], adj: dict[str, set[str]]) -> list[list[str]]:
    """Return canonical elementary cycles found via 3-color DFS."""
    WHITE, GRAY, BLACK = 0, 1, 2
    color: dict[str, int] = {n: WHITE for n in nodes}
    stack: list[str] = []
    pos_in_stack: dict[str, int] = {}
    cycles: list[list[str]] = []
    seen_sigs: set[tuple[str, ...]] = set()

    def dfs(u: str) -> None:
        color[u] = GRAY
        pos_in_stack[u] = len(stack)
        stack.append(u)
        for v in sorted(adj.get(u, ())):
            if v not in nodes:
                continue
            if color[v] == WHITE:
                dfs(v)
            elif color[v] == GRAY:
                cycle = stack[pos_in_stack[v] :]
                # Canonicalize rotation for deduplication
                min_i = min(range(len(cycle)), key=lambda i: cycle[i])
                sig = tuple(cycle[min_i:] + cycle[:min_i])
                if sig not in seen_sigs:
                    seen_sigs.add(sig)
                    cycles.append(list(sig) + [sig[0]])
        stack.pop()
        pos_in_stack.pop(u, None)
        color[u] = BLACK

    for n in sorted(nodes):
        if color[n] == WHITE:
            dfs(n)
    return cycles


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Validate KB internal links and learn/ concept DAG acyclicity.")
    parser.add_argument("--root", type=Path, default=ROOT, help="Repository root.")
    parser.add_argument("--graph-out", type=Path, default=None, help="Optional output path for JSONL concept graph.")
    args = parser.parse_args(argv)

    root = args.root.resolve()
    kb_files = collect_kb_files(root)
    bodies = {p: strip_frontmatter(p.read_text(encoding="utf-8-sig", errors="replace")) for p in kb_files}
    anchors_by_file = {p: extract_anchors(body) for p, body in bodies.items()}

    # 1. Internal Markdown link validation
    broken_links: list[tuple[str, str, str]] = []
    for p in kb_files:
        rel_src = p.relative_to(root).as_posix()
        no_code = FENCE_RE.sub("", bodies[p])
        for raw_target in LINK_RE.findall(no_code):
            resolved = resolve_internal_link(p, raw_target)
            if resolved is None:
                continue
            target_path, frag = resolved
            if not target_path.exists():
                broken_links.append((rel_src, raw_target, "missing file"))
                continue
            if frag and target_path.is_file() and target_path.suffix.lower() == ".md":
                target_anchors = anchors_by_file.get(target_path)
                if target_anchors is None:
                    t_body = strip_frontmatter(target_path.read_text(encoding="utf-8-sig", errors="replace"))
                    target_anchors = extract_anchors(t_body)
                if frag not in target_anchors:
                    broken_links.append((rel_src, raw_target, f"missing anchor #{frag}"))

    # 2. Build learn/ concept DAG from GLOSSARY.md
    glossary_path = root / "GLOSSARY.md"
    learn_dir = (root / "learn").resolve()
    nodes: set[str] = set()
    node_meta: dict[str, dict[str, str]] = {}

    if glossary_path in bodies:
        no_code_g = FENCE_RE.sub("", bodies[glossary_path])
        for raw_target in LINK_RE.findall(no_code_g):
            resolved = resolve_internal_link(glossary_path, raw_target)
            if resolved is None:
                continue
            target_path, frag = resolved
            if not frag or target_path.suffix.lower() != ".md":
                continue
            try:
                rel_t = target_path.relative_to(root).as_posix()
            except ValueError:
                continue
            if target_path.parent == learn_dir:
                nid = f"{rel_t}#{frag}"
                nodes.add(nid)
                node_meta[nid] = {"file": rel_t, "anchor": frag}

    adj: dict[str, set[str]] = defaultdict(set)
    edges: list[tuple[str, str]] = []
    if learn_dir.is_dir():
        for lp in sorted(learn_dir.glob("*.md")):
            if lp not in bodies:
                continue
            rel_l = lp.relative_to(root).as_posix()
            for aid, sec_text in build_learn_sections(bodies[lp]):
                src_id = f"{rel_l}#{aid}"
                if src_id not in nodes:
                    continue
                no_code_s = FENCE_RE.sub("", sec_text)
                for raw_target in LINK_RE.findall(no_code_s):
                    resolved = resolve_internal_link(lp, raw_target)
                    if resolved is None:
                        continue
                    target_path, frag = resolved
                    # Ignore links outside learn/ (e.g. guides/, reference/) and links without anchor
                    if target_path.parent != learn_dir or not frag:
                        continue
                    try:
                        rel_t = target_path.relative_to(root).as_posix()
                    except ValueError:
                        continue
                    dst_id = f"{rel_t}#{frag}"
                    if dst_id == src_id or dst_id not in nodes:
                        continue
                    adj[src_id].add(dst_id)

    for src_id in sorted(adj):
        for dst_id in sorted(adj[src_id]):
            edges.append((src_id, dst_id))

    cycles = find_cycles(nodes, adj)

    if args.graph_out is not None:
        out_path = args.graph_out
        out_path.parent.mkdir(parents=True, exist_ok=True)
        lines = [
            json.dumps({"type": "node", "id": nid, **node_meta[nid]}, ensure_ascii=False)
            for nid in sorted(nodes)
        ] + [
            json.dumps({"type": "edge", "from": s, "to": d}, ensure_ascii=False)
            for s, d in edges
        ]
        out_path.write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8", newline="\n")

    print(f"KB files scanned: {len(kb_files)}")
    print(f"Broken internal links: {len(broken_links)}")
    for src, tgt, reason in broken_links[:25]:
        print(f"  BROKEN: {src} -> {tgt} ({reason})")
    print(f"Learn concept DAG: nodes={len(nodes)}, edges={len(edges)}, cycles={len(cycles)}")
    for cyc in cycles[:10]:
        print("  CYCLE: " + " -> ".join(cyc))
    if args.graph_out is not None:
        print(f"Graph JSONL written: {args.graph_out}")

    if broken_links or cycles:
        return 1
    print("KB LINKS & DAG CHECK OK.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
