"""Central RBAC + ABAC policy evaluation service."""

import json
from dataclasses import dataclass
from typing import Any, Dict, List


@dataclass
class UserContext:
    """Trusted user identity resolved from backend DB/token."""

    username: str
    role: str  # employee, manager, admin
    department: str
    region: str


def evaluate_document_access(
    user: UserContext,
    doc_meta: Dict[str, Any],
    include_non_approved: bool = False,
) -> tuple[bool, str]:
    """
    Evaluate whether `user` is authorized to access `doc_meta`.
    Returns (allowed: bool, reason: str).
    """
    role = user.role.lower()
    classification = str(doc_meta.get("classification", "internal")).lower()
    doc_dept = str(doc_meta.get("department", ""))
    doc_region = str(doc_meta.get("region", "GLOBAL"))
    doc_status = str(doc_meta.get("status", "approved")).lower()

    allowed_depts_raw = doc_meta.get("allowed_departments", [])
    if isinstance(allowed_depts_raw, str):
        try:
            allowed_depts: List[str] = json.loads(allowed_depts_raw)
        except Exception:
            allowed_depts = []
    else:
        allowed_depts = list(allowed_depts_raw)

    # 1. Administrator has full access
    if role == "admin":
        return True, "admin_override"

    # 2. Status check (non-approved docs restricted unless explicitly requested by manager/admin)
    if doc_status != "approved" and not include_non_approved:
        return False, f"status_restricted:{doc_status}"

    # 3. Region check
    if doc_region != "GLOBAL" and user.region != "GLOBAL" and doc_region != user.region:
        return False, f"region_mismatch:{doc_region}"

    # 4. Department check
    in_dept = (user.department == doc_dept) or (user.department in allowed_depts)
    if not in_dept:
        return False, f"department_denied:{doc_dept}"

    # 5. Classification check
    if classification == "restricted":
        return False, "restricted_classification_requires_admin"
    if classification == "confidential" and role not in {"manager", "admin"}:
        return False, "confidential_requires_manager"

    return True, "authorized"
