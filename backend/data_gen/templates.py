"""Curated synthetic enterprise document templates for Nexora Technologies Pvt. Ltd."""

from typing import Any, Dict, List


def get_versioned_policies() -> List[Dict[str, Any]]:
    """Return core versioned policies (2023, 2024, 2025) with genuine rule differences."""
    return [
        # --- Enterprise Refund Policy (2023, 2024, 2025) ---
        {
            "doc_id": "POL-FIN-REF-2023",
            "policy_id": "REF-ENT-01",
            "title": "Enterprise Customer Refund Policy (2023)",
            "department": "Finance",
            "doc_type": "policy",
            "version": "1.0",
            "year": 2023,
            "effective_date": "2023-01-01",
            "status": "superseded",
            "classification": "internal",
            "region": "GLOBAL",
            "allowed_departments": ["Finance", "Sales", "Operations"],
            "format": "pdf",
            "sections": [
                {
                    "heading": "1. Purpose and Scope",
                    "body": "This policy governs customer refund requests for Nexora Technologies Pvt. Ltd. enterprise software licenses and support contracts during fiscal year 2023.",
                },
                {
                    "heading": "2. Eligibility Window and Numerical Limits",
                    "body": "Standard refund requests must be submitted within 14 calendar days of invoice date. Finance Managers may approve refunds up to INR 50,000. Any refund exceeding INR 50,000 requires written approval from the Director of Finance.",
                },
                {
                    "heading": "3. Exceptions (2023)",
                    "body": "No partial refunds are permitted for annual SaaS subscriptions. Custom onboarding and integration fees are strictly non-refundable. Hardware appliances are refundable only if unopened within 7 days.",
                },
            ],
        },
        {
            "doc_id": "POL-FIN-REF-2024",
            "policy_id": "REF-ENT-01",
            "title": "Enterprise Customer Refund Policy (2024)",
            "department": "Finance",
            "doc_type": "policy",
            "version": "2.0",
            "year": 2024,
            "effective_date": "2024-01-01",
            "status": "superseded",
            "classification": "internal",
            "region": "GLOBAL",
            "allowed_departments": ["Finance", "Sales", "Operations"],
            "format": "pdf",
            "sections": [
                {
                    "heading": "1. Purpose and Scope",
                    "body": "This policy updates the 2023 Enterprise Customer Refund Policy for Nexora Technologies Pvt. Ltd. for fiscal year 2024.",
                },
                {
                    "heading": "2. Eligibility Window and Numerical Limits",
                    "body": "The standard refund eligibility window is extended to 30 calendar days from invoice date. Finance Managers may approve refunds up to INR 1,00,000. Refunds above INR 1,00,000 require VP of Finance approval.",
                },
                {
                    "heading": "3. Exceptions (2024)",
                    "body": "Pro-rata refunds for annual SaaS subscriptions are permitted only if Nexora fails to meet the 99.5% uptime SLA for two consecutive months. Custom integration fees remain non-refundable unless delivery is delayed by more than 45 days.",
                },
            ],
        },
        {
            "doc_id": "POL-FIN-REF-2025",
            "policy_id": "REF-ENT-01",
            "title": "Enterprise Customer Refund Policy (2025)",
            "department": "Finance",
            "doc_type": "policy",
            "version": "3.0",
            "year": 2025,
            "effective_date": "2025-01-01",
            "status": "approved",
            "classification": "internal",
            "region": "GLOBAL",
            "allowed_departments": ["Finance", "Sales", "Operations"],
            "format": "pdf",
            "sections": [
                {
                    "heading": "1. Purpose and Scope",
                    "body": "This is the current active Enterprise Customer Refund Policy for Nexora Technologies Pvt. Ltd., effective January 1, 2025.",
                },
                {
                    "heading": "2. Eligibility Window and Numerical Limits",
                    "body": "Customers may request refunds within 45 calendar days of invoice date. Automated self-service refunds are enabled for amounts up to INR 15,000. Finance Managers may approve up to INR 1,50,000, and VP of Finance approval is required up to INR 2,50,000. Amounts above INR 2,50,000 require CFO sign-off.",
                },
                {
                    "heading": "3. Exceptions (2025)",
                    "body": "AI-compute add-ons and metered API token packages are strictly non-refundable once consumed. Pro-rata SaaS refunds apply if uptime falls below 99.9% in any billing quarter. Duplicate billing errors are refunded within 5 business days regardless of window.",
                },
            ],
        },
        # --- Policy XC123 (Explicitly referenced in master prompt) ---
        {
            "doc_id": "POL-FIN-XC123-2025",
            "policy_id": "XC123",
            "title": "Policy XC123 — Cross-Border Vendor & Expense Compliance",
            "department": "Finance",
            "doc_type": "policy",
            "version": "2.1",
            "year": 2025,
            "effective_date": "2025-02-01",
            "status": "approved",
            "classification": "confidential",
            "region": "GLOBAL",
            "allowed_departments": ["Finance", "Operations"],
            "format": "docx",
            "sections": [
                {
                    "heading": "1. Scope of Policy XC123",
                    "body": "Policy XC123 regulates all cross-border vendor payments, foreign currency expense reimbursements, and withholding tax documentation at Nexora Technologies Pvt. Ltd.",
                },
                {
                    "heading": "2. Approval Thresholds and Documentation",
                    "body": "Any cross-border invoice exceeding USD 5,000 requires dual approval from Finance Compliance and Operations Procurement, plus a valid Form 10F / Tax Residency Certificate prior to wire release.",
                },
                {
                    "heading": "3. Prohibited Transactions",
                    "body": "Payments to unverified offshore shell entities or personal bank accounts are strictly prohibited under Policy XC123. Violations must be reported to the Chief Compliance Officer within 24 hours.",
                },
            ],
        },
        # --- Engineering Leave Policy (2023, 2024, 2025) ---
        {
            "doc_id": "POL-HR-LEAVE-ENG-2023",
            "policy_id": "HR-ENG-LV",
            "title": "Engineering Leave & On-Call Comp-Off Policy (2023)",
            "department": "Human Resources",
            "doc_type": "policy",
            "version": "1.0",
            "year": 2023,
            "effective_date": "2023-01-01",
            "status": "superseded",
            "classification": "internal",
            "region": "IN-BLR",
            "allowed_departments": ["Human Resources", "Engineering"],
            "format": "txt",
            "sections": [
                {
                    "heading": "1. Annual Leave Entitlement",
                    "body": "Engineering employees receive 18 days of earned leave and 8 days of casual/sick leave per calendar year.",
                },
                {
                    "heading": "2. On-Call Comp-Off",
                    "body": "Engineers completing a 7-day primary on-call rotation receive 1 compensatory off day, which must be used within 30 days.",
                },
            ],
        },
        {
            "doc_id": "POL-HR-LEAVE-ENG-2025",
            "policy_id": "HR-ENG-LV",
            "title": "Engineering Leave & On-Call Comp-Off Policy (2025)",
            "department": "Human Resources",
            "doc_type": "policy",
            "version": "2.0",
            "year": 2025,
            "effective_date": "2025-01-01",
            "status": "approved",
            "classification": "internal",
            "region": "IN-BLR",
            "allowed_departments": ["Human Resources", "Engineering"],
            "format": "docx",
            "sections": [
                {
                    "heading": "1. Annual Leave Entitlement",
                    "body": "Engineering employees receive 22 days of earned leave, 10 days of casual/sick leave, and 2 floating wellness days per calendar year.",
                },
                {
                    "heading": "2. On-Call Comp-Off",
                    "body": "Engineers completing a 7-day primary on-call rotation receive 2 compensatory off days, valid for 90 days. Weekend P1 incident response (>4 hours) grants an additional 0.5 day comp-off.",
                },
            ],
        },
        # --- API Deployment & Rollback Manual ---
        {
            "doc_id": "DOC-ENG-API-001",
            "policy_id": "ENG-API-DEP",
            "title": "API Deployment and Rollback Manual",
            "department": "Engineering",
            "doc_type": "manual",
            "version": "3.2",
            "year": 2025,
            "effective_date": "2025-01-15",
            "status": "approved",
            "classification": "internal",
            "region": "GLOBAL",
            "allowed_departments": ["Engineering", "Operations"],
            "format": "pdf",
            "sections": [
                {
                    "heading": "1. Pre-Deployment Checklist",
                    "body": "All production API deployments require passing integration tests, database migration dry-runs, and canary health checks at 5% traffic for 15 minutes.",
                },
                {
                    "heading": "2. Automated and Manual Rollback Procedure",
                    "body": "If HTTP 5xx error rate exceeds 1.0% or p99 latency exceeds 800ms for 3 consecutive minutes, the deployment pipeline triggers an automatic rollback to the previous immutable container digest. For manual rollback, run `nexora-deploy rollback --service <name> --to-rev previous` and notify #ops-incidents within 10 minutes.",
                },
                {
                    "heading": "3. Database Migration Rollback",
                    "body": "Destructive schema drops are forbidden in forward migrations. Rollbacks must use backward-compatible down-migrations or feature-flag toggles without data loss.",
                },
            ],
        },
    ]


def get_ground_truth_questions() -> List[Dict[str, Any]]:
    """Return ground-truth evaluation questions tied to known synthetic documents."""
    return [
        {
            "id": "GT-001",
            "question": "What is the current enterprise refund policy?",
            "expected_answer": "The current 2025 Enterprise Customer Refund Policy (POL-FIN-REF-2025) allows refund requests within 45 calendar days, automated refunds up to INR 15,000, Finance Manager approval up to INR 1,50,000, VP of Finance up to INR 2,50,000, and CFO above INR 2,50,000.",
            "relevant_doc_ids": ["POL-FIN-REF-2025"],
            "department": "Finance",
        },
        {
            "id": "GT-002",
            "question": "Compare the refund exceptions in 2023, 2024 and 2025.",
            "expected_answer": "In 2023, no partial SaaS refunds were allowed and custom onboarding was non-refundable. In 2024, pro-rata SaaS refunds were allowed only if uptime fell below 99.5% for 2 consecutive months. In 2025, AI-compute add-ons and metered API tokens are non-refundable once consumed, pro-rata SaaS refunds apply below 99.9% quarterly uptime, and duplicate billing errors are refunded within 5 business days.",
            "relevant_doc_ids": ["POL-FIN-REF-2023", "POL-FIN-REF-2024", "POL-FIN-REF-2025"],
            "department": "Finance",
        },
        {
            "id": "GT-003",
            "question": "Find policy XC123.",
            "expected_answer": "Policy XC123 (POL-FIN-XC123-2025) regulates cross-border vendor payments and foreign currency expense reimbursements, requiring dual approval and Form 10F/TRC for invoices over USD 5,000.",
            "relevant_doc_ids": ["POL-FIN-XC123-2025"],
            "department": "Finance",
        },
        {
            "id": "GT-004",
            "question": "What is the leave policy for engineering employees?",
            "expected_answer": "Under the 2025 Engineering Leave & On-Call Comp-Off Policy (POL-HR-LEAVE-ENG-2025), engineering employees receive 22 earned leave days, 10 casual/sick days, 2 floating wellness days, and 2 comp-off days per 7-day primary on-call rotation (valid 90 days).",
            "relevant_doc_ids": ["POL-HR-LEAVE-ENG-2025"],
            "department": "Human Resources",
        },
        {
            "id": "GT-005",
            "question": "What does the API deployment manual say about rollback?",
            "expected_answer": "The API Deployment and Rollback Manual (DOC-ENG-API-001) states that if HTTP 5xx exceeds 1.0% or p99 latency exceeds 800ms for 3 consecutive minutes, an automatic rollback triggers. Manual rollback uses `nexora-deploy rollback --service <name> --to-rev previous` and requires notifying #ops-incidents within 10 minutes.",
            "relevant_doc_ids": ["DOC-ENG-API-001"],
            "department": "Engineering",
        },
    ]
