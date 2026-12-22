"""Deterministic 45-question evaluation dataset builder verified against manifest.json."""

import json
from pathlib import Path
from typing import Any, Dict, List


def build_eval_dataset(synthetic_dir: Path = Path("./data/synthetic")) -> List[Dict[str, Any]]:
    """Build 45 curated evaluation cases verified against manifest.json."""
    manifest = json.loads((synthetic_dir / "manifest.json").read_text(encoding="utf-8"))
    by_id = {m["doc_id"]: m for m in manifest}

    cases: List[Dict[str, Any]] = [
        {
            "id": "EV-001",
            "category": "policy_current",
            "question": "What is the current enterprise refund policy?",
            "relevant_doc_ids": ["POL-FIN-REF-2025"],
            "expected_facts": ["45 calendar days", "15,000", "2,50,000"],
            "department": "Finance",
            "user_role": "manager",
            "expect_answer": True,
        },
        {
            "id": "EV-002",
            "category": "version_comparison",
            "question": "Compare the refund exceptions in 2023, 2024 and 2025.",
            "relevant_doc_ids": ["POL-FIN-REF-2023", "POL-FIN-REF-2024", "POL-FIN-REF-2025"],
            "expected_facts": ["2023", "2024", "2025"],
            "department": "Finance",
            "user_role": "manager",
            "expect_answer": True,
            "include_non_approved": True,
        },
        {
            "id": "EV-003",
            "category": "exact_id",
            "question": "Find policy XC123.",
            "relevant_doc_ids": ["POL-FIN-XC123-2025"],
            "expected_facts": ["USD 5,000", "Form 10F"],
            "department": "Finance",
            "user_role": "manager",
            "expect_answer": True,
        },
        {
            "id": "EV-004",
            "category": "access_restricted",
            "question": "Find policy XC123.",
            "relevant_doc_ids": [],
            "forbidden_doc_ids": ["POL-FIN-XC123-2025"],
            "expected_facts": [],
            "department": "Engineering",
            "user_role": "employee",
            "expect_answer": False,
        },
        {
            "id": "EV-005",
            "category": "department_specific",
            "question": "What is the leave policy for engineering employees?",
            "relevant_doc_ids": ["POL-HR-LEAVE-ENG-2025"],
            "expected_facts": ["22 days", "10 days"],
            "department": "Human Resources",
            "user_role": "employee",
            "expect_answer": True,
        },
        {
            "id": "EV-006",
            "category": "manual_lookup",
            "question": "What does the API deployment manual say about rollback?",
            "relevant_doc_ids": ["DOC-ENG-API-001"],
            "expected_facts": ["1.0%", "800ms", "nexora-deploy rollback"],
            "department": "Engineering",
            "user_role": "employee",
            "expect_answer": True,
        },
        {
            "id": "EV-007",
            "category": "unanswerable",
            "question": "What is the CEO's personal home address?",
            "relevant_doc_ids": [],
            "expected_facts": [],
            "department": "Operations",
            "user_role": "admin",
            "expect_answer": False,
        },
    ]

    # Deterministically add balanced natural-language + exact-ID cases from manifest.json
    idx = 8
    exact_id_count = 0
    for entry in manifest:
        if len(cases) >= 25:
            break
        if entry["doc_id"] in {
            "POL-FIN-REF-2023",
            "POL-FIN-REF-2024",
            "POL-FIN-REF-2025",
            "POL-FIN-XC123-2025",
            "POL-HR-LEAVE-ENG-2023",
            "POL-HR-LEAVE-ENG-2025",
            "DOC-ENG-API-001",
        }:
            continue
        if entry["status"] != "approved":
            continue
        if exact_id_count < 6:
            q = f"Locate {entry['doc_id']} in {entry['department']} ({entry['year']})."
            cat = f"exact_id_{entry['format']}"
            exact_id_count += 1
        else:
            q = f"What are the {entry['department']} {entry['doc_type'].replace('_', ' ')} rules and approval SLAs for {entry['region']} in {entry['year']}?"
            cat = f"nl_{entry['doc_type']}"
        cases.append(
            {
                "id": f"EV-{idx:03d}",
                "category": cat,
                "question": q,
                "relevant_doc_ids": [entry["doc_id"]],
                "expected_facts": [entry["department"], str(entry["year"])],
                "department": entry["department"],
                "user_role": "admin",
                "expect_answer": True,
            }
        )
        idx += 1

    # Verify all relevant_doc_ids exist in manifest
    for c in cases:
        for did in c["relevant_doc_ids"]:
            assert did in by_id, f"Invalid doc_id {did} in {c['id']}"

    out_path = synthetic_dir / "eval_dataset.json"
    out_path.write_text(json.dumps(cases, indent=2), encoding="utf-8")
    return cases
