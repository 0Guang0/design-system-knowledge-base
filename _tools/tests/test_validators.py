#!/usr/bin/env python3
"""Behavior tests with negative fixtures for OKF v0.3 & OFS validators."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parents[1]
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import check_frontmatter  # noqa: E402
import check_ofs  # noqa: E402
import kb_query  # noqa: E402
import vault_health_check  # noqa: E402


def _valid_kb_md(
    *,
    doc_type: str = "learn",
    status: str = "verified",
    evidence: str = "rule",
    gen_at: str = "2026-12-24T00:00:00Z",
    ver_at: str | None = "2026-12-24T00:00:00Z",
    stale_after: str | None = None,
    sources_yaml: str = "  - id: base\n    resource: /_sources/raw/base.md",
    extra_fm: str = "",
    body: str = "# Sample\n\nBody.\n",
) -> str:
    ver_block = (
        f'verified:\n  - by: "repo:tester"\n    at: "{ver_at}"\n'
        if ver_at is not None
        else ""
    )
    stale_block = f'stale_after: "{stale_after}"\n' if stale_after else ""
    return (
        "---\n"
        f"type: {doc_type}\n"
        "title: Sample Doc\n"
        "summary: Short summary.\n"
        "tags: [sample]\n"
        "domain: visual\n"
        f"status: {status}\n"
        f"evidence: {evidence}\n"
        "generated:\n"
        '  by: "repo:tester"\n'
        f'  at: "{gen_at}"\n'
        f"{ver_block}{stale_block}"
        "sources:\n"
        f"{sources_yaml}\n"
        f"{extra_fm}"
        "qmd:\n"
        "  metadata:\n"
        "    lang: zh-CN\n"
        "---\n\n"
        f"{body}"
    )


def _seed_minimal_repo(root: Path) -> None:
    (root / "_sources" / "raw").mkdir(parents=True)
    (root / "_sources" / "claims").mkdir(parents=True)
    (root / "learn").mkdir(parents=True)
    (root / "_sources" / "raw" / "base.md").write_text(
        _valid_kb_md(doc_type="source", evidence="material"),
        encoding="utf-8",
    )
    (root / "_sources" / "claims" / "pending.md").write_text(
        _valid_kb_md(doc_type="claim", status="not-checked", evidence="material", ver_at=None),
        encoding="utf-8",
    )


def _seed_minimal_ofs(root: Path, *, prompt_exists: bool = True, weights_ok: bool = True) -> None:
    for d in ("stages", "workers/foreman", "automations/a1", "runners", "scorers/s1", "benchmarks/b1", "skills/sk1"):
        (root / d).mkdir(parents=True, exist_ok=True)
    if prompt_exists:
        (root / "stages" / "01.md").write_text("# Stage 1\n", encoding="utf-8")
    (root / "skills" / "sk1" / "SKILL.md").write_text("# Skill\n", encoding="utf-8")
    (root / "runners" / "r1.yaml").write_text("id: r1\n", encoding="utf-8")
    w2 = "0.50" if weights_ok else "0.70"
    (root / "scorers" / "s1" / "scorer.md").write_text(
        f"---\nid: s1\nweights:\n  a: 0.50\n  b: {w2}\n---\n# Scorer\n",
        encoding="utf-8",
    )
    (root / "workers" / "foreman" / "worker.md").write_text(
        "---\nname: foreman\nworkerRole: foreman\nskills:\n  - skills/sk1/SKILL.md\n---\n# Foreman\n",
        encoding="utf-8",
    )
    (root / "automations" / "a1" / "automation.md").write_text(
        "---\nid: a1\nrunner: runners/r1.yaml\nworker: workers/foreman/worker.md\nstage: stages/01.md\n---\n# Auto\n",
        encoding="utf-8",
    )
    (root / "benchmarks" / "b1" / "suite.yaml").write_text("id: b1\n", encoding="utf-8")
    (root / "factory.yaml").write_text(
        'schemaVersion: "0.2.0"\n'
        "name: test-factory\n"
        'repos:\n  - "owner/repo"\n'
        "workerDefaults:\n"
        "  defaultRunner: runners/r1.yaml\n"
        "blueprint:\n"
        "  start: s1\n"
        "  stages:\n"
        "    s1:\n"
        "      worker: foreman\n"
        "      scorer: s1\n"
        "      x-prompt: stages/01.md\n",
        encoding="utf-8",
    )


class TestFrontmatterValidator(unittest.TestCase):
    def test_valid_repo_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            (root / "learn" / "01-ok.md").write_text(_valid_kb_md(), encoding="utf-8")
            errs, warns, count = check_frontmatter.check_repository(root)
            self.assertEqual(errs, [])
            self.assertEqual(warns, [])
            self.assertEqual(count, 3)

    def test_rejects_verified_citing_unverified_claim(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            (root / "learn" / "01-bad.md").write_text(
                _valid_kb_md(
                    status="verified",
                    sources_yaml="  - id: pending\n    resource: /_sources/claims/pending.md",
                ),
                encoding="utf-8",
            )
            errs, _, _ = check_frontmatter.check_repository(root)
            self.assertTrue(any("cannot cite non-verified source" in e for e in errs), errs)

    def test_rejects_stale_verified_timestamp(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            (root / "learn" / "01-old-ver.md").write_text(
                _valid_kb_md(gen_at="2026-12-29T00:00:00Z", ver_at="2026-12-24T00:00:00Z"),
                encoding="utf-8",
            )
            errs, _, _ = check_frontmatter.check_repository(root)
            self.assertTrue(any("verified[].at >= generated.at" in e for e in errs), errs)

    def test_warns_when_stale_after_expired(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            (root / "learn" / "01-stale.md").write_text(
                _valid_kb_md(stale_after="2026-12-01T00:00:00Z"),
                encoding="utf-8",
            )
            _, warns, _ = check_frontmatter.check_repository(
                root, as_of=datetime(2026, 12, 29, tzinfo=timezone.utc)
            )
            self.assertTrue(any("note is stale" in w for w in warns), warns)

    def test_rejects_legacy_source_and_path_escape(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            (root / "learn" / "01-legacy.md").write_text(
                _valid_kb_md(sources_yaml="  - _sources/raw/base.md"),
                encoding="utf-8",
            )
            (root / "learn" / "02-escape.md").write_text(
                _valid_kb_md(sources_yaml="  - id: esc\n    resource: ../../../outside.md"),
                encoding="utf-8",
            )
            errs, _, _ = check_frontmatter.check_repository(root)
            self.assertTrue(any("OKF v0.3" in e for e in errs), errs)
            self.assertTrue(any("escapes repo root" in e for e in errs), errs)

    def test_rejects_yaml_anchor_oversize_and_escaped_table_pipe(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            big_note = "x" * (16 * 1024 + 64)
            (root / "learn" / "01-anchor.md").write_text(
                _valid_kb_md(extra_fm="alias_test: &a1 value\n", body="# T\n\n| [[Foo\\|Bar]] | x |\n"),
                encoding="utf-8",
            )
            (root / "learn" / "02-big.md").write_text(
                _valid_kb_md(extra_fm=f'huge: "{big_note}"\n'),
                encoding="utf-8",
            )
            errs, _, _ = check_frontmatter.check_repository(root)
            self.assertTrue(any("YAML anchor" in e for e in errs), errs)
            self.assertTrue(any("escaped pipe" in e for e in errs), errs)
            self.assertTrue(any("16 KiB" in e for e in errs), errs)

    def test_rejects_invalid_enum_and_attested_computation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            (root / "learn" / "01-enum.md").write_text(
                _valid_kb_md(evidence="bogus"),
                encoding="utf-8",
            )
            (root / "_sources" / "computations").mkdir(parents=True)
            (root / "_sources" / "computations" / "bad.md").write_text(
                _valid_kb_md(doc_type="Attested Computation"),
                encoding="utf-8",
            )
            errs, _, _ = check_frontmatter.check_repository(root)
            self.assertTrue(any("invalid evidence" in e for e in errs), errs)
            self.assertTrue(any("Attested Computation missing" in e for e in errs), errs)


class TestOfsAndOpenWikiValidator(unittest.TestCase):
    def test_valid_ofs_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_ofs(root)
            errs, _ = check_ofs.validate_ofs(root, check_git=False)
            self.assertEqual(errs, [])

    def test_catches_missing_prompt_and_bad_weights_and_openwiki_bounds(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_ofs(root, prompt_exists=False, weights_ok=False)
            (root / "openwiki").mkdir(parents=True)
            (root / "openwiki" / "doc.md").write_text(
                "See `repo://factory.yaml#L1-L999`.\n",
                encoding="utf-8",
            )
            errs, _ = check_ofs.validate_ofs(root, check_git=False)
            self.assertTrue(any("x-prompt target not found" in e for e in errs), errs)
            self.assertTrue(any("weights must sum to 1.0" in e for e in errs), errs)
            self.assertTrue(any("out of bounds" in e for e in errs), errs)


class TestVaultHealthAndQuery(unittest.TestCase):
    def test_vault_health_ignores_instruction_and_skill_docs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "skills" / "a").mkdir(parents=True)
            (root / "skills" / "a" / "SKILL.md").write_text("# Skill\n", encoding="utf-8")
            (root / "AGENTS.md").write_text("# Agents\n", encoding="utf-8")
            (root / "learn").mkdir(parents=True)
            (root / "learn" / "01.md").write_text(
                "---\ntype: learn\ndescription: ok\nsources: []\n---\n# Learn\n",
                encoding="utf-8",
            )
            report = vault_health_check.check_vault(root)
            self.assertEqual(report["total_notes"], 1)
            self.assertEqual(report["missing_frontmatter"], [])
            self.assertEqual(report["missing_summary"], [])

    def test_kb_query_bm25_epistemic_and_duplicate(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _seed_minimal_repo(root)
            (root / "learn" / "01-coyote.md").write_text(
                _valid_kb_md(body="# 土狼时间 Coyote Time\n\nPrevent jumping frustration.\n"),
                encoding="utf-8",
            )
            (root / "_sources" / "ledgers").mkdir(parents=True)
            (root / "_sources" / "ledgers" / "relation-ledger.json").write_text(
                json.dumps({
                    "relations": [{
                        "from": "/learn/01-coyote.md",
                        "to": "/_sources/claims/pending.md",
                        "kind": "CONTRADICTS",
                        "status": "not-checked",
                        "note": "Pending check",
                    }]
                }),
                encoding="utf-8",
            )
            docs = kb_query.collect_docs(root, include_raw=True, include_claims=True)
            hits = kb_query.bm25_search(docs, "Coyote Time")
            self.assertEqual(hits[0]["path"], "/learn/01-coyote.md")
            alerts = kb_query.expand_epistemic(hits, kb_query.load_epistemic_edges(root))
            self.assertEqual(alerts[0]["kind"], "CONTRADICTS")
            dup = kb_query.check_duplicate(docs, "Sample Doc")
            self.assertEqual(dup["create_safety"], "exists")


if __name__ == "__main__":
    unittest.main()
