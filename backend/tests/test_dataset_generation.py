"""Validation tests for Phase 2 synthetic dataset generation."""

import json
from pathlib import Path

import fitz

from data_gen.generate_dataset import DEPARTMENTS, FORMATS, generate_dataset


def test_generate_dataset_and_validate(tmp_path: Path) -> None:
    out1 = tmp_path / "run1"
    summary = generate_dataset(out1, seed=42, mode="default")
    assert 100 <= summary["total_documents"] <= 120

    manifest = json.loads((out1 / "manifest.json").read_text(encoding="utf-8"))
    gt = json.loads((out1 / "ground_truth.json").read_text(encoding="utf-8"))
    assert len(manifest) == summary["total_documents"]

    # Check all formats & departments
    formats_seen = {m["format"] for m in manifest}
    depts_seen = {m["department"] for m in manifest}
    assert formats_seen == set(FORMATS)
    assert depts_seen == set(DEPARTMENTS)

    # Check every file exists and is non-empty
    doc_ids = set()
    for entry in manifest:
        doc_ids.add(entry["doc_id"])
        fp = out1 / entry["file_path"]
        assert fp.exists(), f"Missing file: {fp}"
        assert fp.stat().st_size > 0, f"Empty file: {fp}"

    # Check ground truth references valid doc_ids
    assert len(gt) >= 5
    for q in gt:
        for ref in q["relevant_doc_ids"]:
            assert ref in doc_ids, f"Ground truth {q['id']} references missing {ref}"

    # Check versioned refund policies are genuinely different
    ref_texts = []
    for y in (2023, 2024, 2025):
        p = out1 / f"documents/finance/POL-FIN-REF-{y}.pdf"
        doc = fitz.open(str(p))
        ref_texts.append("".join(page.get_text() for page in doc))
        doc.close()
    assert len(set(ref_texts)) == 3

    # Check deterministic repeatability
    out2 = tmp_path / "run2"
    generate_dataset(out2, seed=42, mode="default")
    assert (out1 / "manifest.json").read_text(encoding="utf-8") == (
        out2 / "manifest.json"
    ).read_text(encoding="utf-8")
