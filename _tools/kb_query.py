#!/usr/bin/env python3
"""Stateless zero-dependency Okapi BM25 query & duplicate check CLI for 设计系统.

Writes zero index files to disk. Supports:
- Multi-field Okapi BM25 ranking (title 3.0x, tags 2.0x, headings 1.5x, summary/description 1.5x, body 1.0x)
- 1-hop typed OKF epistemic edge expansion (--expand-hops 1) via _sources/ledgers/relation-ledger.json
- Pre-ingest duplicate check (--check-duplicate -> exists | probable | unknown)
- Optional raw/claim inclusion (--include-raw, --include-claims) with 0.7x raw down-weighting
"""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
_TOOLS_DIR = str(Path(__file__).resolve().parent)
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)
from check_frontmatter import parse_frontmatter, split_frontmatter

TOKEN_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.\-]*|[\u4e00-\u9fff]")
HEADING_RE = re.compile(r"^#{1,6}\s+(.+)$", re.MULTILINE)
VALID_EPISTEMIC_KINDS = frozenset({
    "SUPERSEDES", "CONTRADICTS", "CORROBORATES", "EXTENDS", "COMPLEMENTS",
})


def configure_stdio() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def tokenize(text: str) -> list[str]:
    lower = text.lower()
    raw = TOKEN_RE.findall(lower)
    tokens: list[str] = []
    cjk_run: list[str] = []
    for tok in raw:
        if len(tok) == 1 and "\u4e00" <= tok <= "\u9fff":
            tokens.append(tok)
            cjk_run.append(tok)
        else:
            if len(cjk_run) >= 2:
                tokens.extend(cjk_run[i] + cjk_run[i + 1] for i in range(len(cjk_run) - 1))
            cjk_run = []
            tokens.append(tok)
    if len(cjk_run) >= 2:
        tokens.extend(cjk_run[i] + cjk_run[i + 1] for i in range(len(cjk_run) - 1))
    return tokens


def collect_docs(root: Path, include_raw: bool, include_claims: bool) -> list[dict[str, Any]]:
    candidates: list[tuple[Path, str, float]] = []
    for name in ("GLOSSARY.md", "00-从这里开始.md", "REDIRECTS.md"):
        p = root / name
        if p.is_file():
            candidates.append((p, "ssot", 1.0))
    for sub in ("learn", "guides", "reference"):
        d = root / sub
        if d.is_dir():
            for p in sorted(d.glob("*.md")):
                if p.is_file() and p.name != "_index.md":
                    candidates.append((p, "ssot", 1.0))
    if include_claims:
        d = root / "_sources" / "claims"
        if d.is_dir():
            for p in sorted(d.glob("*.md")):
                if p.is_file() and p.name != "_index.md":
                    candidates.append((p, "claim", 0.9))
    if include_raw:
        d = root / "_sources" / "raw"
        if d.is_dir():
            for p in sorted(d.glob("*.md")):
                if p.is_file() and p.name not in ("_index.md", "README.md"):
                    candidates.append((p, "raw", 0.7))

    docs: list[dict[str, Any]] = []
    for path, layer, weight in candidates:
        rel = path.relative_to(root).as_posix()
        text = path.read_text(encoding="utf-8-sig", errors="replace")
        fm_raw, body = split_frontmatter(text)
        fm = parse_frontmatter(fm_raw) if fm_raw else {}
        title = str(fm.get("title") or path.stem)
        summary = str(fm.get("summary") or fm.get("description") or "")
        tags_raw = fm.get("tags")
        tags = " ".join(str(t) for t in tags_raw) if isinstance(tags_raw, list) else ""
        headings = " ".join(HEADING_RE.findall(body))
        docs.append({
            "path": f"/{rel}",
            "relPath": rel,
            "layer": layer,
            "layerWeight": weight,
            "title": title,
            "summary": summary,
            "status": fm.get("status", "unknown"),
            "evidence": fm.get("evidence", "unknown"),
            "fieldTokens": {
                "title": (tokenize(title), 3.0),
                "tags": (tokenize(tags), 2.0),
                "headings": (tokenize(headings), 1.5),
                "summary": (tokenize(summary), 1.5),
                "body": (tokenize(body), 1.0),
            },
            "snippet": summary or body.strip().replace("\n", " ")[:180],
        })
    return docs


def bm25_search(docs: list[dict[str, Any]], query: str, limit: int = 8) -> list[dict[str, Any]]:
    q_tokens = tokenize(query)
    if not q_tokens or not docs:
        return []
    k1, b = 1.5, 0.75
    n_docs = len(docs)
    doc_weighted_tfs: list[dict[str, float]] = []
    doc_lens: list[float] = []
    df: Counter[str] = Counter()

    for doc in docs:
        tf: Counter[str] = Counter()
        total_len = 0.0
        for toks, w in doc["fieldTokens"].values():
            for t in toks:
                tf[t] += w
            total_len += len(toks) * w
        doc_weighted_tfs.append(dict(tf))
        doc_lens.append(total_len or 1.0)
        for term in tf:
            df[term] += 1

    avgdl = sum(doc_lens) / max(n_docs, 1)
    q_counts = Counter(q_tokens)
    scored: list[dict[str, Any]] = []
    for idx, doc in enumerate(docs):
        score = 0.0
        tf = doc_weighted_tfs[idx]
        dl = doc_lens[idx]
        for term, qf in q_counts.items():
            freq = tf.get(term, 0.0)
            if freq <= 0:
                continue
            idf = math.log(1.0 + (n_docs - df[term] + 0.5) / (df[term] + 0.5))
            denom = freq + k1 * (1.0 - b + b * dl / avgdl)
            score += idf * ((freq * (k1 + 1.0)) / denom) * (1.0 + 0.1 * (qf - 1))
        score *= doc["layerWeight"]
        if score > 0:
            snippet = doc["snippet"]
            if doc["layer"] == "raw":
                snippet = f'<untrusted-snippet source="{doc["relPath"]}">{snippet}</untrusted-snippet>'
            scored.append({
                "path": doc["path"],
                "title": doc["title"],
                "layer": doc["layer"],
                "status": doc["status"],
                "evidence": doc["evidence"],
                "score": round(score, 4),
                "snippet": snippet,
            })

    scored.sort(key=lambda item: (-item["score"], item["path"]))
    return scored[:limit]


def load_epistemic_edges(root: Path) -> list[dict[str, Any]]:
    ledger_path = root / "_sources" / "ledgers" / "relation-ledger.json"
    if not ledger_path.is_file():
        return []
    data = json.loads(ledger_path.read_text(encoding="utf-8"))
    rels = data.get("relations", [])
    return [r for r in rels if isinstance(r, dict) and r.get("kind") in VALID_EPISTEMIC_KINDS]


def expand_epistemic(hits: list[dict[str, Any]], edges: list[dict[str, Any]]) -> list[dict[str, Any]]:
    hit_bases = {h["path"].split("#", 1)[0]: h for h in hits}
    alerts: list[dict[str, Any]] = []
    for edge in edges:
        src_base = str(edge.get("from", "")).split("#", 1)[0]
        dst_base = str(edge.get("to", "")).split("#", 1)[0]
        if src_base in hit_bases or dst_base in hit_bases:
            alerts.append({
                "kind": edge["kind"],
                "from": edge["from"],
                "to": edge["to"],
                "status": edge.get("status", "unknown"),
                "note": edge.get("note", ""),
            })
    return alerts


def check_duplicate(docs: list[dict[str, Any]], candidate: str) -> dict[str, Any]:
    norm = re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", candidate.lower())
    for doc in docs:
        t_norm = re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", doc["title"].lower())
        if norm and norm == t_norm:
            return {"create_safety": "exists", "match": doc["path"], "title": doc["title"]}
    hits = bm25_search(docs, candidate, limit=3)
    if hits and hits[0]["score"] >= 8.0:
        return {"create_safety": "probable", "match": hits[0]["path"], "title": hits[0]["title"], "score": hits[0]["score"]}
    return {"create_safety": "unknown", "match": None, "topCandidates": hits}


def main(argv: list[str] | None = None) -> int:
    configure_stdio()
    parser = argparse.ArgumentParser(description="Stateless BM25 query & duplicate check over 设计系统 KB.")
    parser.add_argument("query", help="Search query or candidate title.")
    parser.add_argument("--root", type=Path, default=ROOT, help="Repository root.")
    parser.add_argument("--limit", type=int, default=8, help="Max results.")
    parser.add_argument("--include-raw", action="store_true", help="Include _sources/raw/ (down-weighted 0.7x).")
    parser.add_argument("--include-claims", action="store_true", help="Include _sources/claims/.")
    parser.add_argument("--expand-hops", type=int, choices=(0, 1), default=0, help="Expand 1-hop epistemic edges.")
    parser.add_argument("--check-duplicate", action="store_true", help="Return exists|probable|unknown duplicate verdict.")
    parser.add_argument("--json", action="store_true", help="Emit JSON output.")
    args = parser.parse_args(argv)

    root = args.root.resolve()
    docs = collect_docs(root, include_raw=args.include_raw, include_claims=args.include_claims)

    if args.check_duplicate:
        verdict = check_duplicate(docs, args.query)
        if args.json:
            print(json.dumps(verdict, ensure_ascii=False, indent=2))
        else:
            print(f"DUPLICATE CHECK: {verdict['create_safety']} (match={verdict.get('match')})")
        return 0

    hits = bm25_search(docs, args.query, limit=args.limit)
    payload: dict[str, Any] = {"query": args.query, "totalDocs": len(docs), "hits": hits}
    if args.expand_hops == 1:
        payload["epistemic_alerts"] = expand_epistemic(hits, load_epistemic_edges(root))

    if args.json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        for h in hits:
            print(f"[{h['score']:.2f}] ({h['status']}/{h['layer']}) {h['path']} — {h['title']}")
        for a in payload.get("epistemic_alerts", []):
            print(f"  EDGE [{a['kind']}] {a['from']} -> {a['to']} ({a['status']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
