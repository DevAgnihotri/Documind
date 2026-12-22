"""Deterministic synthetic enterprise dataset generator for Nexora Technologies Pvt. Ltd."""

import argparse
import json
import random
from pathlib import Path
from typing import Any, Dict, List

from faker import Faker

from data_gen.templates import get_ground_truth_questions, get_versioned_policies
from data_gen.writers import write_csv, write_docx, write_pdf, write_txt

DEPARTMENTS = ["Finance", "Human Resources", "Engineering", "Sales", "Operations"]
REGIONS = ["IN-BLR", "IN-MUM", "US-WEST", "GLOBAL"]
FORMATS = ["pdf", "docx", "txt", "csv"]


def _generate_csv_records(
    rng: random.Random,
    fake: Faker,
    doc_type: str,
    department: str,
    count: int = 12,
) -> List[Dict[str, Any]]:
    """Generate structured business records for CSV files."""
    rows: List[Dict[str, Any]] = []
    for i in range(count):
        if doc_type == "invoice":
            rows.append(
                {
                    "invoice_id": f"INV-{rng.randint(2023, 2025)}-{1000 + i}",
                    "vendor_id": f"VND-{rng.randint(100, 999)}",
                    "vendor_name": fake.company(),
                    "department": department,
                    "amount_inr": rng.randint(12000, 450000),
                    "status": rng.choice(["approved", "paid", "pending_review"]),
                    "invoice_date": fake.date_between(start_date="-2y", end_date="today").isoformat(),
                }
            )
        elif doc_type == "refund_log":
            rows.append(
                {
                    "refund_id": f"RFD-{rng.randint(2023, 2025)}-{500 + i}",
                    "customer_id": f"CUST-{rng.randint(1000, 9999)}",
                    "product_code": rng.choice(["NX-CORE", "NX-AI-ADDON", "NX-ENT-SUP"]),
                    "amount_inr": rng.randint(5000, 180000),
                    "reason": rng.choice(["SLA_BREACH", "DUPLICATE_BILLING", "CANCELLED_WITHIN_WINDOW"]),
                    "approved_by": fake.name(),
                    "status": rng.choice(["approved", "processed", "rejected"]),
                }
            )
        elif doc_type == "expense_report":
            rows.append(
                {
                    "expense_id": f"EXP-{rng.randint(2023, 2025)}-{200 + i}",
                    "employee_id": f"EMP-{rng.randint(1001, 1499)}",
                    "employee_name": fake.name(),
                    "department": department,
                    "category": rng.choice(["Travel", "Software", "Client_Meal", "Hardware"]),
                    "amount_inr": rng.randint(800, 45000),
                    "status": rng.choice(["approved", "pending", "flagged"]),
                }
            )
        else:
            rows.append(
                {
                    "record_id": f"REC-{rng.randint(1000, 9999)}-{i}",
                    "department": department,
                    "owner": fake.name(),
                    "contract_ref": f"CTR-{rng.randint(2023, 2025)}-{rng.randint(10, 99)}",
                    "region": rng.choice(REGIONS),
                    "status": rng.choice(["active", "archived", "under_review"]),
                }
            )
    return rows


def _build_department_doc(
    idx: int,
    dept: str,
    fmt: str,
    rng: random.Random,
    fake: Faker,
) -> Dict[str, Any]:
    """Build a realistic department-specific document."""
    year = rng.choice([2023, 2024, 2025])
    status = "approved" if year == 2025 else rng.choice(["approved", "superseded"])
    classification = rng.choices(
        ["internal", "confidential", "restricted"], weights=[0.6, 0.3, 0.1]
    )[0]
    region = rng.choice(REGIONS)

    type_map = {
        "Finance": ["invoice", "expense_report", "refund_log", "contract"],
        "Human Resources": ["handbook", "policy", "onboarding_record"],
        "Engineering": ["sop", "incident_report", "api_manual"],
        "Sales": ["contract", "discount_policy", "support_playbook"],
        "Operations": ["sop", "incident_report", "vendor_contract"],
    }
    doc_type = rng.choice(type_map[dept])
    doc_id = f"DOC-{dept[:3].upper()}-{year}-{idx:04d}"
    policy_id = f"POL-{dept[:3].upper()}-{idx:03d}"

    allowed = [dept]
    if classification == "internal" and rng.random() > 0.5:
        other = rng.choice([d for d in DEPARTMENTS if d != dept])
        allowed.append(other)

    title = f"{dept} {doc_type.replace('_', ' ').title()} #{idx:03d} ({year})"
    effective_date = f"{year}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}"

    sections = [
        {
            "heading": "1. Executive Summary",
            "body": (
                f"This {doc_type.replace('_', ' ')} applies to {dept} operations at Nexora Technologies Pvt. Ltd. "
                f"for region {region}, effective {effective_date}. Owner: {fake.name()} ({fake.job()})."
            ),
        },
        {
            "heading": "2. Operational Rules and Thresholds",
            "body": (
                f"All {dept} requests under {policy_id} must reference contract CTR-{year}-{rng.randint(10, 99)} "
                f"and adhere to a standard approval SLA of {rng.choice([2, 3, 5, 7])} business days. "
                f"Financial exposure above INR {rng.choice(['25,000', '75,000', '1,50,000'])} requires Department Manager sign-off."
            ),
        },
        {
            "heading": "3. Compliance and Exceptions",
            "body": (
                f"Classification level is {classification.upper()}. Exceptions require written justification "
                f"logged in the Nexora Compliance Portal with audit reference AUD-{year}-{rng.randint(100, 999)}."
            ),
        },
    ]

    return {
        "doc_id": doc_id,
        "policy_id": policy_id,
        "title": title,
        "department": dept,
        "doc_type": doc_type,
        "version": f"{year - 2022}.0",
        "year": year,
        "effective_date": effective_date,
        "status": status,
        "classification": classification,
        "region": region,
        "allowed_departments": allowed,
        "format": fmt,
        "sections": sections,
    }


def generate_dataset(output_dir: Path, seed: int = 42, mode: str = "default") -> Dict[str, Any]:
    """Generate the synthetic dataset, manifest.json, and ground_truth.json."""
    rng = random.Random(seed)
    fake = Faker("en_IN")
    Faker.seed(seed)

    output_dir.mkdir(parents=True, exist_ok=True)
    docs_dir = output_dir / "documents"
    docs_dir.mkdir(parents=True, exist_ok=True)

    manifest: List[Dict[str, Any]] = []

    # 1. Write curated versioned policies first
    curated = get_versioned_policies()
    for item in curated:
        fmt = item["format"]
        rel_path = Path("documents") / item["department"].lower().replace(" ", "_") / f"{item['doc_id']}.{fmt}"
        full_path = output_dir / rel_path
        if fmt == "pdf":
            write_pdf(full_path, item["title"], item, item["sections"])
        elif fmt == "docx":
            write_docx(full_path, item["title"], item, item["sections"])
        elif fmt == "txt":
            write_txt(full_path, item["title"], item, item["sections"])

        manifest.append(
            {
                "doc_id": item["doc_id"],
                "policy_id": item["policy_id"],
                "title": item["title"],
                "file_path": rel_path.as_posix(),
                "format": fmt,
                "department": item["department"],
                "doc_type": item["doc_type"],
                "version": item["version"],
                "year": item["year"],
                "effective_date": item["effective_date"],
                "status": item["status"],
                "classification": item["classification"],
                "region": item["region"],
                "allowed_departments": item["allowed_departments"],
            }
        )

    # 2. Generate remaining documents to reach target count (110 default, 1000 large)
    target_total = 110 if mode == "default" else 1000
    remaining = max(0, target_total - len(curated))

    for idx in range(1, remaining + 1):
        dept = DEPARTMENTS[idx % len(DEPARTMENTS)]
        fmt = FORMATS[idx % len(FORMATS)]
        item = _build_department_doc(idx, dept, fmt, rng, fake)
        rel_path = Path("documents") / dept.lower().replace(" ", "_") / f"{item['doc_id']}.{fmt}"
        full_path = output_dir / rel_path

        if fmt == "csv":
            rows = _generate_csv_records(rng, fake, item["doc_type"], dept)
            write_csv(full_path, rows)
        elif fmt == "pdf":
            write_pdf(full_path, item["title"], item, item["sections"])
        elif fmt == "docx":
            write_docx(full_path, item["title"], item, item["sections"])
        else:
            write_txt(full_path, item["title"], item, item["sections"])

        manifest.append(
            {
                "doc_id": item["doc_id"],
                "policy_id": item["policy_id"],
                "title": item["title"],
                "file_path": rel_path.as_posix(),
                "format": fmt,
                "department": item["department"],
                "doc_type": item["doc_type"],
                "version": item["version"],
                "year": item["year"],
                "effective_date": item["effective_date"],
                "status": item["status"],
                "classification": item["classification"],
                "region": item["region"],
                "allowed_departments": item["allowed_departments"],
            }
        )

    manifest_path = output_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    gt = get_ground_truth_questions()
    gt_path = output_dir / "ground_truth.json"
    gt_path.write_text(json.dumps(gt, indent=2), encoding="utf-8")

    return {
        "total_documents": len(manifest),
        "manifest_path": str(manifest_path),
        "ground_truth_path": str(gt_path),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate Nexora synthetic dataset.")
    parser.add_argument("--output-dir", type=Path, default=Path("./data/synthetic"))
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--mode", choices=["default", "large"], default="default")
    args = parser.parse_args()

    summary = generate_dataset(args.output_dir, seed=args.seed, mode=args.mode)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
