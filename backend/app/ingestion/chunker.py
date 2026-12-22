"""Structure-aware parent-child chunking with configurable token size and overlap."""

from dataclasses import dataclass
from typing import List, Optional

from app.ingestion.parsers import ParsedSection


@dataclass
class ChunkRecord:
    """Represents a parent or child chunk ready for indexing."""

    chunk_uid: str
    parent_chunk_uid: Optional[str]
    is_parent: bool
    chunk_index: int
    page_number: Optional[int]
    section_heading: Optional[str]
    token_count: int
    text: str


def _estimate_tokens(text: str) -> int:
    """Fast word-based token approximation (~1.33 tokens per word)."""
    words = text.split()
    return max(1, int(len(words) * 1.33))


def _split_words(text: str, max_tokens: int, overlap_tokens: int) -> List[str]:
    """Split text into overlapping windows bounded by approximate token count."""
    words = text.split()
    if not words:
        return []
    max_words = max(20, int(max_tokens / 1.33))
    overlap_words = min(max_words - 1, max(0, int(overlap_tokens / 1.33)))
    step = max(1, max_words - overlap_words)

    chunks: List[str] = []
    start = 0
    while start < len(words):
        end = min(len(words), start + max_words)
        chunks.append(" ".join(words[start:end]))
        if end >= len(words):
            break
        start += step
    return chunks


def build_parent_child_chunks(
    doc_id: str,
    version: str,
    sections: List[ParsedSection],
    child_tokens: int = 500,
    overlap_tokens: int = 75,
    parent_tokens: int = 1200,
) -> List[ChunkRecord]:
    """Create parent sections and smaller overlapping child chunks."""
    records: List[ChunkRecord] = []
    parent_idx = 0
    child_idx = 0

    for sec in sections:
        parent_texts = _split_words(sec.text, max_tokens=parent_tokens, overlap_tokens=0)
        for p_text in parent_texts:
            parent_uid = f"{doc_id}::v{version}::p{parent_idx}"
            records.append(
                ChunkRecord(
                    chunk_uid=parent_uid,
                    parent_chunk_uid=None,
                    is_parent=True,
                    chunk_index=parent_idx,
                    page_number=sec.page_number,
                    section_heading=sec.section_heading,
                    token_count=_estimate_tokens(p_text),
                    text=p_text,
                )
            )

            child_texts = _split_words(p_text, max_tokens=child_tokens, overlap_tokens=overlap_tokens)
            for c_text in child_texts:
                child_uid = f"{doc_id}::v{version}::c{child_idx}"
                records.append(
                    ChunkRecord(
                        chunk_uid=child_uid,
                        parent_chunk_uid=parent_uid,
                        is_parent=False,
                        chunk_index=child_idx,
                        page_number=sec.page_number,
                        section_heading=sec.section_heading,
                        token_count=_estimate_tokens(c_text),
                        text=c_text,
                    )
                )
                child_idx += 1
            parent_idx += 1

    return records
