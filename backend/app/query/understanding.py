"""Deterministic query understanding, entity extraction, and permission-preserving transformation."""

import re
from typing import Callable, Dict, List, Optional

from app.auth.policy import UserContext
from app.query.schemas import ExtractedEntities, QueryIntent, QueryUnderstandingResult

_DEPT_PATTERNS = {
    "Finance": [r"\bfinance\b", r"\brefunds?\b", r"\binvoices?\b", r"\bexpenses?\b"],
    "Human Resources": [r"\bhuman resources\b", r"\bhr\b", r"\bleave\b", r"\bhandbook\b", r"\bonboarding\b"],
    "Engineering": [r"\bengineering\b", r"\bapi\b", r"\bdeployment\b", r"\brollback\b", r"\bon-call\b"],
    "Sales": [r"\bsales\b", r"\bdiscount\b", r"\bcustomer\b"],
    "Operations": [r"\boperations\b", r"\bops\b", r"\bincident\b", r"\bsla\b", r"\bvendor\b"],
}

_DOC_TYPE_PATTERNS = {
    "policy": [r"\bpolicy\b", r"\bpolicies\b"],
    "manual": [r"\bmanual\b", r"\bguide\b"],
    "invoice": [r"\binvoice\b", r"\binvoices\b"],
    "contract": [r"\bcontract\b", r"\bcontracts\b"],
    "handbook": [r"\bhandbook\b"],
    "sop": [r"\bsop\b", r"\bprocedure\b"],
    "incident_report": [r"\bincident\b"],
    "expense_report": [r"\bexpense\b"],
    "refund_log": [r"\brefund log\b", r"\brefund transaction\b"],
}

_ID_REGEX = re.compile(
    r"\b(?:POL-[A-Z0-9-]+|DOC-[A-Z0-9-]+|INV-\d{4}-\d+|CTR-\d{4}-\d+|RFD-\d{4}-\d+|EXP-\d{4}-\d+|XC\d{2,5})\b"
)
_YEAR_REGEX = re.compile(r"\b(202[0-9])\b")
_REGION_REGEX = re.compile(r"\b(IN-BLR|IN-MUM|US-WEST|GLOBAL)\b", re.IGNORECASE)
_VERSION_REGEX = re.compile(r"\bv(?:ersion)?\s*(\d+(?:\.\d+)?)\b", re.IGNORECASE)
_NUMBER_REGEX = re.compile(r"(?:INR|USD|₹|\$)\s?[\d,]+(?:\.\d+)?|\b\d+(?:\.\d+)?%")


def extract_entities_deterministic(query: str) -> ExtractedEntities:
    """Extract structured entities using deterministic regex and keyword rules."""
    q_lower = query.lower()

    departments = [
        dept
        for dept, patterns in _DEPT_PATTERNS.items()
        if any(re.search(p, q_lower) for p in patterns)
    ]
    doc_types = [
        dt
        for dt, patterns in _DOC_TYPE_PATTERNS.items()
        if any(re.search(p, q_lower) for p in patterns)
    ]
    identifiers = sorted(set(_ID_REGEX.findall(query)))
    years = sorted({int(y) for y in _YEAR_REGEX.findall(query)})
    regions = sorted({r.upper() for r in _REGION_REGEX.findall(query)})
    versions = sorted(set(_VERSION_REGEX.findall(query)))
    numbers = _NUMBER_REGEX.findall(query)

    temporal_focus: Optional[str] = None
    if any(w in q_lower for w in ("current", "latest", "active", "now")):
        temporal_focus = "current"
    elif len(years) > 1 or re.search(r"\bfrom\s+202\d\s+to\s+202\d\b", q_lower):
        temporal_focus = "range"
    elif len(years) == 1:
        temporal_focus = "historical"

    return ExtractedEntities(
        departments=departments,
        doc_types=doc_types,
        identifiers=identifiers,
        years=years,
        regions=regions,
        versions=versions,
        numbers=numbers,
        temporal_focus=temporal_focus,
    )


def classify_intent(query: str, entities: ExtractedEntities) -> QueryIntent:
    """Classify query intent deterministically."""
    q_lower = query.lower().strip()
    if len(q_lower) < 4 or q_lower in {"help", "test", "hello", "hi", "?"}:
        return QueryIntent.UNCLEAR

    if entities.identifiers and any(w in q_lower for w in ("find", "lookup", "get", "policy", "id")):
        return QueryIntent.IDENTIFIER_LOOKUP

    if any(w in q_lower for w in ("compare", "difference", "changed", "between", "vs")) and (
        len(entities.years) >= 2 or "version" in q_lower or entities.temporal_focus == "range"
    ):
        return QueryIntent.VERSION_COMPARISON

    if any(w in q_lower for w in ("summarise", "summarize", "summary", "overview")):
        return QueryIntent.SUMMARY_REQUEST

    if (" and " in q_lower and "?" in q_lower) or q_lower.count("?") > 1 or ";" in q_lower:
        return QueryIntent.MULTI_PART

    if "policy" in q_lower or "rule" in q_lower or "eligibility" in q_lower or "exception" in q_lower:
        return QueryIntent.POLICY_QUESTION

    return QueryIntent.FACTUAL_LOOKUP


def _expand_year_range(query: str, years: List[int]) -> List[int]:
    """Expand 'from 2023 to 2025' into [2023, 2024, 2025]."""
    m = re.search(r"\bfrom\s+(202\d)\s+to\s+(202\d)\b", query.lower())
    if m:
        start, end = int(m.group(1)), int(m.group(2))
        if start <= end and (end - start) <= 10:
            return list(range(start, end + 1))
    return years


def understand_query(
    query: str,
    user: Optional[UserContext] = None,
    use_llm: bool = False,
    llm_rewriter: Optional[Callable[[str], str]] = None,
) -> QueryUnderstandingResult:
    """
    Analyze and transform a user query without broadening user permissions.
    Uses deterministic extraction first; calls `llm_rewriter` only if `use_llm=True`
    and the query is complex/unclear, with graceful fallback on error/timeout.
    """
    entities = extract_entities_deterministic(query)
    entities.years = _expand_year_range(query, entities.years)
    intent = classify_intent(query, entities)

    warnings: List[str] = []
    rewritten_query = query.strip()
    expanded_queries: List[str] = [rewritten_query]
    subquestions: List[str] = []

    prefer_keyword = bool(entities.identifiers) or intent == QueryIntent.IDENTIFIER_LOOKUP
    prefer_approved_only = intent != QueryIntent.VERSION_COMPARISON and entities.temporal_focus != "historical"

    # Decomposition for version comparisons
    if intent == QueryIntent.VERSION_COMPARISON and entities.years:
        for y in entities.years:
            subq = f"{rewritten_query} ({y})"
            subquestions.append(subq)
            if subq not in expanded_queries:
                expanded_queries.append(subq)

    # Decomposition for multi-part queries
    elif intent == QueryIntent.MULTI_PART:
        parts = [p.strip() for p in re.split(r"[?;]|\band\b", rewritten_query) if len(p.strip()) > 5]
        subquestions = parts
        for p in parts:
            if p not in expanded_queries:
                expanded_queries.append(p)

    # Optional LLM rewrite only for complex/unclear queries when explicitly enabled
    if use_llm and llm_rewriter is not None and intent in {QueryIntent.UNCLEAR, QueryIntent.MULTI_PART}:
        try:
            candidate = llm_rewriter(rewritten_query).strip()
            if candidate:
                rewritten_query = candidate
                if candidate not in expanded_queries:
                    expanded_queries.insert(0, candidate)
        except Exception as exc:
            warnings.append(f"LLM rewrite unavailable, using deterministic fallback: {exc}")

    # Permission-preserving metadata filters (never broaden user's own department/region)
    metadata_filters: Dict[str, object] = {}
    if entities.departments:
        if user and user.role != "admin":
            # Intersect requested departments with user's own department
            allowed = [d for d in entities.departments if d == user.department]
            metadata_filters["departments"] = allowed if allowed else [user.department]
        else:
            metadata_filters["departments"] = entities.departments
    if entities.years:
        metadata_filters["years"] = entities.years
    if entities.doc_types:
        metadata_filters["doc_types"] = entities.doc_types
    if entities.identifiers:
        metadata_filters["identifiers"] = entities.identifiers

    explanation = (
        f"Classified as {intent.value}; extracted {len(entities.identifiers)} IDs, "
        f"{len(entities.years)} years, {len(entities.departments)} departments."
    )

    return QueryUnderstandingResult(
        original_query=query,
        intent=intent,
        entities=entities,
        rewritten_query=rewritten_query,
        expanded_queries=expanded_queries,
        subquestions=subquestions,
        prefer_keyword=prefer_keyword,
        prefer_approved_only=prefer_approved_only,
        explanation=explanation,
        warnings=warnings,
        metadata_filters=metadata_filters,
    )
