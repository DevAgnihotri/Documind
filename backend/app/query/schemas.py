"""Typed schemas for query understanding and transformation."""

from enum import Enum
from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class QueryIntent(str, Enum):
    FACTUAL_LOOKUP = "factual_lookup"
    POLICY_QUESTION = "policy_question"
    VERSION_COMPARISON = "version_comparison"
    IDENTIFIER_LOOKUP = "identifier_lookup"
    MULTI_PART = "multi_part"
    SUMMARY_REQUEST = "summary_request"
    UNCLEAR = "unclear"


class ExtractedEntities(BaseModel):
    departments: List[str] = Field(default_factory=list)
    doc_types: List[str] = Field(default_factory=list)
    identifiers: List[str] = Field(default_factory=list)
    years: List[int] = Field(default_factory=list)
    regions: List[str] = Field(default_factory=list)
    versions: List[str] = Field(default_factory=list)
    numbers: List[str] = Field(default_factory=list)
    temporal_focus: Optional[str] = None  # "current", "historical", "range"


class QueryUnderstandingResult(BaseModel):
    original_query: str
    intent: QueryIntent
    entities: ExtractedEntities
    rewritten_query: str
    expanded_queries: List[str] = Field(default_factory=list)
    subquestions: List[str] = Field(default_factory=list)
    prefer_keyword: bool = False
    prefer_approved_only: bool = True
    explanation: str
    warnings: List[str] = Field(default_factory=list)
    metadata_filters: Dict[str, object] = Field(default_factory=dict)
