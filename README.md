<div align="center">

# DocuMind — Enterprise Knowledge Intelligence Platform

**A secure, hybrid RAG platform that transforms enterprise documents into searchable, permission-aware knowledge with grounded AI answers and inspectable LangGraph execution traces.**

Built for the fictional enterprise **Nexora Technologies Pvt. Ltd.** · Runs locally on **Windows 11, 8 GB RAM, CPU-only, no Docker**.

![Python](https://img.shields.io/badge/Python-3.11%20%7C%203.13-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-REST%20API-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18%20%2B%20TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)
![LangGraph](https://img.shields.io/badge/LangGraph-7--Node%20Workflow-1C3C3C?style=flat-square)
![Qdrant](https://img.shields.io/badge/Qdrant-Local%20Vector%20Store-DC244C?style=flat-square)
![Tests](https://img.shields.io/badge/pytest-34%2F34%20PASSED-2EA043?style=flat-square)

[Features](#key-features) · [Architecture](#architecture--diagrams) · [Benchmarks](#performance--retrieval-benchmarks) · [Security](#security--access-control) · [Setup](#setup--run-windows-powershell) · [API](#api-endpoint-overview) · [Limitations](#limitations--roadmap)

</div>

---

## Key Features

- **AI Workspace:** Natural-language Q&A with safe Markdown rendering (`react-markdown` + `remark-gfm`, no arbitrary HTML execution), persistent suggested questions, clickable source citation modals, conflict/insufficient-evidence alerts, and direct links to inspect every execution.
- **Dev Operations Centre:** Node-by-node inspection of the real 7-node LangGraph workflow (`validate_auth` → `understand_query` → `build_filters` → `hybrid_retrieve` → `build_context` → `generate_answer` → `finalize`) with purpose, status, duration, sanitized inputs/outputs, and copyable JSON viewers.
- **Application-Wide Dev Mode:** Header toggle revealing raw JSON payloads, API endpoints, scores, and diagnostics across screens without ever exposing secrets or bypassing authorization.
- **Live Backend Health Indicator:** Real `/api/health` polling showing Online / Offline / Degraded status, latency, and last check time.
- **Guided Tour & About Project:** Interactive 10-step product tour and plain-English technical architecture guide.
- **Local Document Indexing:** PDF, DOCX, TXT, and CSV parsing with SHA-256 duplicate detection, incremental re-indexing, version history preservation, and parent-child chunking (500-token child / 75-token overlap / 1200-token parent).
- **Hybrid Retrieval & Context Engineering:** Local CPU embeddings (`FastEmbed` `sentence-transformers/all-MiniLM-L6-v2`) in persistent Qdrant + SQLite FTS5 BM25 + Reciprocal Rank Fusion (RRF), parent expansion with auth recheck, deduplication, chronological version ordering, extractive compression, and token-budget enforcement.
- **Backend RBAC + ABAC Security:** PBKDF2-HMAC-SHA256 salted password hashing, HMAC-SHA256 signed expiring bearer tokens, centralized pre-retrieval authorization, prompt-injection defense (`<EVIDENCE>` treated as untrusted data), and secret redaction.

---

## Actual Project Scale (Verified)

| Metric | Verified Value |
| :--- | :--- |
| Synthetic company documents | **110** (`pdf`: 29, `docx`: 28, `txt`: 27, `csv`: 26) |
| Departments | **5** (`Finance`: 24, `Human Resources`: 23, `Engineering`: 22, `Sales`: 21, `Operations`: 20) |
| Initial ingestion chunks | **386** parent + child chunks (0 failures, 1m9s CPU-only) |
| Policy versions | 2023, 2024, 2025 (distinct windows, limits, exceptions, approvals) |
| LangGraph workflow nodes | **7** (`validate_auth` → `finalize`) |
| React frontend screens | **10** routes (Login, AI Workspace, Document Library, Ingestion Monitor, Pipeline Inspector, Dev Ops Centre, Access Management, Evaluation Centre, Monitoring, System Settings, About Project) |
| Retrieval evaluation dataset | **25** curated cases (`eval_dataset.json`, verified against `manifest.json`) |
| Backend test suite | **34/34 PASSED** (`pytest -v`, isolated temp SQLite + Qdrant) |

*All data is 100% synthetic demonstration data for Nexora Technologies Pvt. Ltd.; no real customer or employee data is included.*

---

## Architecture & Diagrams

### 1. High-Level System Architecture

```mermaid
flowchart LR
    UI["React + TypeScript + Vite"] --> API["FastAPI Backend"]
    API --> AUTH["PBKDF2 / HMAC Auth + RBAC/ABAC Policy"]
    AUTH --> LG["LangGraph 7-Node Workflow"]
    LG --> QD[("Qdrant Local Vector Store")]
    LG --> FTS[("SQLite FTS5 BM25")]
    LG --> LLM["Gemini (gemini-3.5-flash-lite) / Groq / OpenRouter"]
    LLM --> FIN["Validated Citations + Node Trace"]
```

### 2. Document Ingestion Pipeline

```mermaid
flowchart LR
    FILES["PDF / DOCX / TXT / CSV"] --> VAL["Size & Type Validation + SHA-256 Dedup"]
    VAL --> PARSE["PyMuPDF / python-docx / pandas / UTF-8"]
    PARSE --> CHUNK["Parent-Child Chunker (500 / 75 / 1200 tok)"]
    CHUNK --> EMB["FastEmbed CPU (all-MiniLM-L6-v2)"]
    EMB --> QD[("Qdrant Local Persistent")]
    CHUNK --> DB[("SQLite Metadata + FTS5")]
```

### 3. LangGraph Execution Workflow & Conditional Routing

```mermaid
flowchart TD
    A["1. validate_auth"] -->|missing/invalid user| F["7. finalize"]
    A -->|valid| B["2. understand_query"]
    B --> C["3. build_filters"]
    C --> D["4. hybrid_retrieve"]
    D -->|empty / insufficient| F
    D -->|candidates found| E["5. build_context"]
    E -->|no authorized context| F
    E -->|authorized context| G["6. generate_answer"]
    G --> F
```

### 4. RBAC & ABAC Authorization Flow

```mermaid
flowchart LR
    REQ["Request + Bearer Token"] --> VER["Verify HMAC-SHA256 + exp"]
    VER --> DB["Load Role, Dept, Region from SQLite"]
    DB --> POL["evaluate_document_access()"]
    POL -->|allow| RET["Return Chunk / Expand Parent"]
    POL -->|deny| DROP["Exclude Before Ranking & LLM"]
```

---

## Performance & Retrieval Benchmarks

### 25-Question Retrieval Evaluation (`k = 6`)

> *Note: Measured outside the sandbox on `2026-12-22T21:07:42Z` when `qdrant_storage` was unlocked. A subsequent re-run reported `qdrant_storage is already accessed by another instance of Qdrant client` because local persistent Qdrant holds an exclusive file lock while `uvicorn` is running (keyword-only results remained identical: `Recall@6 = 0.7246`, `MRR = 0.6884`, `NDCG@6 = 0.8454`, `Security failures = 0`).*

| Metric | Semantic (Qdrant + FastEmbed) | Keyword (SQLite FTS5 BM25) | Hybrid (RRF, `k=60`) |
| :--- | ---: | ---: | ---: |
| **Precision@6** | 0.1319 | **0.1812** | 0.1522 |
| **Recall@6** | 0.5217 | **0.7246** | 0.5652 |
| **MRR** | 0.4109 | **0.6884** | 0.4580 |
| **NDCG@6** | 0.5303 | **0.8454** | 0.6124 |
| **Avg Latency** | 15.24 ms | **3.67 ms** | 11.01 ms |
| **Median Latency** | 6.56 ms | **3.71 ms** | 10.35 ms |
| **P95 Latency** | 7.85 ms | **4.75 ms** | 14.37 ms |
| **Security Failures** | **0** | **0** | **0** |

### Honest Analysis of These Findings
- **Why Keyword (BM25) outperformed Hybrid on this dataset:** The benchmark includes exact document IDs (`DOC-...`, `XC123`), department names, and years (`2023`–`2025`), which FTS5 BM25 matches exactly while dense embeddings (`all-MiniLM-L6-v2`) treat synthetic codes as out-of-vocabulary tokens.
- **Why Semantic `avg` (15.24 ms) > `P95` (7.85 ms):** The first query cold-loads the FastEmbed ONNX model, skewing the mean above P95.
- **Future Tuning:** Weighted RRF or dynamic query-intent routing (already partially implemented via `prefer_keyword` for exact IDs) can boost hybrid recall further.

### System & End-to-End Measurements

| Measurement | Recorded Value |
| :--- | :--- |
| Full 110-doc ingestion (CPU-only, first run) | **1m9s** (`110` processed, `0` failed, `386` chunks) |
| Idempotent re-ingestion (110 unchanged files) | **0** processed, **110** skipped duplicates |
| Live Gemini `gemini-3.5-flash-lite` probe | **HTTP 200**, `1464.23 ms`, `6` total tokens |
| Live authenticated `POST /api/query/ask` | **HTTP 200**, `1864.81 ms`, `1208` tokens (`850` prompt + `358` completion), cited `POL-FIN-REF-2025` |
| Backend regression suite (`pytest -v`) | **34/34 PASSED** in `25.45s` (1 `fitz` deprecation warning) |
| Frontend production build (`npm run build`) | **PASS** in `13.34s` (`dist/assets/index-GJmOOr5W.js 475.42 kB`) |
| Concurrent multi-user stress test | *Not measured* |

---

## Engineering Decisions & Validation

| Area | Status | Notes |
| :--- | :--- | :--- |
| **Gemini (`gemini-3.5-flash-lite`)** | **Live-Verified PASS** | Returned real grounded answer with validated citation `POL-FIN-REF-2025`. |
| **Groq Adapter** | **FAIL (credentials/model)** | Implemented & unit-tested; live probe failed with `HTTPStatusError`. |
| **OpenRouter Adapter** | **FAIL (auth)** | Implemented & unit-tested; live probe returned `HTTP 401`. |
| **No Silent Paid Fallback** | **PASS** | `get_llm_provider()` raises `ProviderError` rather than switching providers. |
| **RBAC/ABAC & Endpoint Guards** | **PASS** | Verified `401` unauth / `403` employee / `200` admin on protected routes including `POST /api/ingestion/run` and `GET /api/ingestion/jobs/{job_uid}`. |
| **Isolated Automated Tests** | **PASS** | `tests/conftest.py` uses `tmp_path_factory` temporary SQLite, FTS5, and Qdrant storage. |
| **Prompt-Injection Defense** | **Implemented & Tested** | `<EVIDENCE>` blocks are treated as untrusted data; invented citations are stripped. |
| **CrossEncoder Reranker & LangSmith** | **Optional (Disabled)** | Disabled by default for 8 GB RAM CPU-only hardware. |

---

## Demo Accounts *(synthetic local demo only)*
Demo usernames seeded in `backend/app/auth/seed.py`: `fin_mgr`, `fin_emp`, `hr_emp`, `eng_emp`, `eng_mgr`, `sales_emp`, `ops_emp`, `admin`. Quick-fill buttons are provided on the Login screen.

---

## API Endpoint Overview

| Endpoint | Method | Access | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/health` | `GET` | Public | Real backend, SQLite, and Qdrant health |
| `/api/auth/login` | `POST` | Public | Authenticate & issue signed bearer token |
| `/api/auth/me` | `GET` | Authenticated | Current user RBAC/ABAC context |
| `/api/auth/users` | `GET` | Manager / Admin | User directory (no password hashes) |
| `/api/documents` | `GET` | Authenticated | RBAC/ABAC-filtered document library |
| `/api/ingestion/jobs` | `GET` | Authenticated | List recent ingestion jobs |
| `/api/ingestion/jobs/{job_uid}` | `GET` | Authenticated | Per-job status and errors |
| `/api/ingestion/run` | `POST` | Admin | Trigger incremental directory ingestion |
| `/api/query/understand` | `POST` | Authenticated | Query classification & entity extraction |
| `/api/query/ask` | `POST` | Authenticated | Full 7-node LangGraph RAG workflow |
| `/api/retrieval/search` | `POST` | Authenticated | Live hybrid / semantic / keyword search |
| `/api/evaluation/run` | `POST` | Admin | Run 25-case retrieval & security benchmark |
| `/api/monitoring/summary` | `GET` | Admin | Real DB counts & redacted audit events |
| `/api/settings` | `GET` | Authenticated | Read-only non-secret configuration |

---

## Screenshots & Animated GIFs *(Manual Capture Checklist)*
Automated browser recording was not available in this session. To add real demos without fake assets, record these short GIFs locally into `docs/screenshots/`:
1. `ai-workspace.gif` — Asking a question, Markdown answer rendering, and clicking a citation.
2. `document-library.gif` — Searching, filtering, and internal panel scrolling.
3. `ingestion-monitor.gif` — Running an incremental job and inspecting results.
4. `dev-ops-centre.gif` — Clicking LangGraph nodes and inspecting sanitized JSON payloads.
5. `dev-mode.gif` — Toggling Dev Mode ON/OFF across screens.
6. `guided-tour.gif` — Stepping through the interactive onboarding tour.
7. `evaluation-centre.gif` — Running the 25-case benchmark table.

---

## Limitations & Roadmap
- **Local Qdrant single-process lock:** Local persistent Qdrant cannot be shared concurrently by two Python processes (e.g., running `uvicorn` and a separate CLI benchmark script simultaneously). For multi-process scaling, switch to Qdrant Server.
- **File upload UI:** Uploading new files directly from the React Document Library (`POST /api/documents/upload`) is planned as a future enhancement.
- **LLM-as-a-judge evaluation:** Answer faithfulness/relevance judging is intentionally disabled by default to avoid unapproved API charges.
