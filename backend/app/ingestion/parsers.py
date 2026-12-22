"""Document parsing, text cleaning, and SHA-256 hashing for PDF, DOCX, TXT, and CSV."""

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

import pandas as pd
import pymupdf
from docx import Document as DocxDocument

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".csv"}


@dataclass
class ParsedSection:
    """Extracted text unit with page number and optional section heading."""

    text: str
    page_number: Optional[int] = None
    section_heading: Optional[str] = None


def compute_sha256(file_path: Path) -> str:
    """Compute SHA-256 hex digest of a file."""
    h = hashlib.sha256()
    with file_path.open("rb") as f:
        for block in iter(lambda: f.read(65536), b""):
            h.update(block)
    return h.hexdigest()


def clean_text(raw: str) -> str:
    """Normalize whitespace while preserving paragraph breaks."""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def parse_document(file_path: Path) -> List[ParsedSection]:
    """Parse PDF, DOCX, TXT, or CSV into cleaned ParsedSection units."""
    ext = file_path.suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(f"Unsupported file type: {ext}")

    if ext == ".pdf":
        sections: List[ParsedSection] = []
        doc = pymupdf.open(str(file_path))
        try:
            for idx, page in enumerate(doc, start=1):
                txt = clean_text(page.get_text("text"))
                if txt:
                    sections.append(ParsedSection(text=txt, page_number=idx))
        finally:
            doc.close()
        return sections

    if ext == ".docx":
        doc = DocxDocument(str(file_path))
        sections = []
        current_heading: Optional[str] = None
        buffer: List[str] = []
        for para in doc.paragraphs:
            style_name = (para.style.name or "").lower() if para.style else ""
            txt = clean_text(para.text)
            if not txt:
                continue
            if "heading" in style_name:
                if buffer:
                    sections.append(
                        ParsedSection(
                            text="\n\n".join(buffer),
                            page_number=1,
                            section_heading=current_heading,
                        )
                    )
                    buffer = []
                current_heading = txt
            else:
                buffer.append(txt)
        if buffer:
            sections.append(
                ParsedSection(
                    text="\n\n".join(buffer),
                    page_number=1,
                    section_heading=current_heading,
                )
            )
        return sections

    if ext == ".txt":
        raw = file_path.read_text(encoding="utf-8", errors="replace")
        cleaned = clean_text(raw)
        if not cleaned:
            return []
        return [ParsedSection(text=cleaned, page_number=1)]

    if ext == ".csv":
        df = pd.read_csv(file_path)
        if df.empty:
            return []
        rows_text: List[str] = []
        for i, row in df.iterrows():
            pairs = [f"{col}: {row[col]}" for col in df.columns]
            rows_text.append(f"Row {i + 1}: " + " | ".join(pairs))
        return [ParsedSection(text="\n".join(rows_text), page_number=1, section_heading="CSV Records")]

    return []
