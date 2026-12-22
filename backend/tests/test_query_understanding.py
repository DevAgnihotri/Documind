"""Tests for Phase 5 query understanding and transformation."""

from app.auth.policy import UserContext
from app.query.schemas import QueryIntent
from app.query.understanding import understand_query


def test_version_comparison_decomposition() -> None:
    res = understand_query("Compare refund exceptions from 2023 to 2025.")
    assert res.intent == QueryIntent.VERSION_COMPARISON
    assert res.entities.years == [2023, 2024, 2025]
    assert len(res.subquestions) == 3
    assert res.prefer_approved_only is False


def test_exact_identifier_lookup() -> None:
    res = understand_query("Find policy XC123.")
    assert res.intent == QueryIntent.IDENTIFIER_LOOKUP
    assert "XC123" in res.entities.identifiers
    assert res.prefer_keyword is True


def test_department_and_year_extraction() -> None:
    res = understand_query("What is the 2025 leave policy for engineering employees?")
    assert "Engineering" in res.entities.departments
    assert "Human Resources" in res.entities.departments
    assert 2025 in res.entities.years


def test_numerical_query_extraction() -> None:
    res = understand_query("Which invoices exceed INR 50,000?")
    assert "INR 50,000" in res.entities.numbers
    assert "Finance" in res.entities.departments


def test_multi_part_question_decomposition() -> None:
    res = understand_query("What is the refund window? And what is the API rollback threshold?")
    assert res.intent == QueryIntent.MULTI_PART
    assert len(res.subquestions) == 2


def test_ambiguous_and_unidentifiable_queries() -> None:
    unclear = understand_query("?")
    assert unclear.intent == QueryIntent.UNCLEAR

    no_doc = understand_query("What is the cafeteria menu?")
    assert no_doc.intent == QueryIntent.FACTUAL_LOOKUP
    assert no_doc.entities.identifiers == []
    assert no_doc.entities.departments == []


def test_permission_preserving_transformation() -> None:
    eng_emp = UserContext("eng_emp", "employee", "Engineering", "IN-BLR")
    res = understand_query("Show me Finance refund policy", user=eng_emp)
    assert res.metadata_filters.get("departments") == ["Engineering"]


def test_llm_unavailable_fallback() -> None:
    def _failing_llm(_q: str) -> str:
        raise TimeoutError("Provider timed out")

    res = understand_query("?", use_llm=True, llm_rewriter=_failing_llm)
    assert res.original_query == "?"
    assert len(res.warnings) == 1
    assert "deterministic fallback" in res.warnings[0]
