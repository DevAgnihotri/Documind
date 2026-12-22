"""Format-specific document writers for TXT, CSV, DOCX, and PDF."""

from pathlib import Path
from typing import Any, Dict, List, Sequence

import fitz  # PyMuPDF
import pandas as pd
from docx import Document as DocxDocument


def write_txt(
    path: Path,
    title: str,
    metadata: Dict[str, Any],
    sections: Sequence[Dict[str, str]],
) -> None:
    """Write a structured plain-text enterprise document."""
    path.parent.mkdir(parents=True, exist_ok=True)
    lines: List[str] = [
        f"NEXORA TECHNOLOGIES PVT. LTD. — SYNTHETIC DEMONSTRATION DATA",
        f"TITLE: {title}",
        f"DOCUMENT ID: {metadata['doc_id']} | POLICY ID: {metadata.get('policy_id', 'N/A')}",
        f"DEPARTMENT: {metadata['department']} | VERSION: {metadata['version']} | STATUS: {metadata['status']}",
        f"EFFECTIVE DATE: {metadata['effective_date']} | CLASSIFICATION: {metadata['classification']}",
        "=" * 72,
        "",
    ]
    for sec in sections:
        lines.append(f"## {sec['heading']}")
        lines.append(sec["body"].strip())
        lines.append("")
    path.write_text("\n".join(lines), encoding="utf-8")


def write_csv(path: Path, rows: List[Dict[str, Any]]) -> None:
    """Write structured business records to CSV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    df = pd.DataFrame(rows)
    df.to_csv(path, index=False, encoding="utf-8")


def write_docx(
    path: Path,
    title: str,
    metadata: Dict[str, Any],
    sections: Sequence[Dict[str, str]],
) -> None:
    """Write a formatted DOCX enterprise document."""
    path.parent.mkdir(parents=True, exist_ok=True)
    doc = DocxDocument()
    doc.add_heading(title, level=0)
    meta_p = doc.add_paragraph()
    meta_p.add_run("Nexora Technologies Pvt. Ltd. (Synthetic Demonstration Data)\n").bold = True
    meta_p.add_run(
        f"Document ID: {metadata['doc_id']} | Policy ID: {metadata.get('policy_id', 'N/A')}\n"
        f"Department: {metadata['department']} | Version: {metadata['version']} | Status: {metadata['status']}\n"
        f"Effective Date: {metadata['effective_date']} | Classification: {metadata['classification']}"
    )
    for sec in sections:
        doc.add_heading(sec["heading"], level=1)
        for para in sec["body"].strip().split("\n\n"):
            doc.add_paragraph(para.strip())
    doc.save(str(path))


def write_pdf(
    path: Path,
    title: str,
    metadata: Dict[str, Any],
    sections: Sequence[Dict[str, str]],
) -> None:
    """Write a clean multi-page PDF document using PyMuPDF."""
    path.parent.mkdir(parents=True, exist_ok=True)
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)  # A4
    y = 50
    margin_x = 50
    max_y = 780

    def _new_page() -> fitz.Page:
        nonlocal y
        p = doc.new_page(width=595, height=842)
        y = 50
        return p

    def _write_wrapped(text: str, fontsize: int = 10, bold: bool = False) -> None:
        nonlocal page, y
        fontname = "helv" if not bold else "hebo"
        max_chars = 85 if fontsize <= 10 else 65
        for raw_line in text.split("\n"):
            words = raw_line.split(" ")
            current = ""
            for w in words:
                candidate = f"{current} {w}".strip()
                if len(candidate) > max_chars and current:
                    if y > max_y:
                        page = _new_page()
                    page.insert_text((margin_x, y), current, fontsize=fontsize, fontname=fontname)
                    y += fontsize + 4
                    current = w
                else:
                    current = candidate
            if current or raw_line == "":
                if y > max_y:
                    page = _new_page()
                page.insert_text((margin_x, y), current, fontsize=fontsize, fontname=fontname)
                y += fontsize + 4

    _write_wrapped(title, fontsize=14, bold=True)
    y += 4
    _write_wrapped(
        f"Nexora Technologies Pvt. Ltd. (Synthetic Demonstration Data)\n"
        f"Document ID: {metadata['doc_id']} | Policy ID: {metadata.get('policy_id', 'N/A')}\n"
        f"Department: {metadata['department']} | Version: {metadata['version']} | Status: {metadata['status']}\n"
        f"Effective Date: {metadata['effective_date']} | Classification: {metadata['classification']}",
        fontsize=9,
    )
    y += 10
    for sec in sections:
        _write_wrapped(sec["heading"], fontsize=12, bold=True)
        y += 2
        _write_wrapped(sec["body"].strip(), fontsize=10, bold=False)
        y += 8

    doc.save(str(path))
    doc.close()
