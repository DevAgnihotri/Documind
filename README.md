# DocuMind — Enterprise Knowledge Intelligence Platform

**Customer:** Nexora Technologies Pvt. Ltd. *(fictional demonstration enterprise)*  
**Type:** Secure, multi-department Enterprise RAG platform designed to run locally on **Windows 11, 8 GB RAM, CPU-only, and no Docker**.

DocuMind lets employees search company documents (PDF, DOCX, TXT, CSV) using natural language and receive grounded Markdown answers with verified source citations — while enforcing RBAC/ABAC authorization on the backend **before** retrieval and LLM generation.

---

## Key Features

- **AI Workspace:** Chat interface with safe Markdown rendering (`react-markdown` + `remark-gfm`), persistent question suggestions, clickable source citation modals, conflict/insufficient-evidence alerts, and direct links to the execution trace.
- **Dev Operations Centre:** Inspect real 7-node LangGraph workflow executions (`validate_auth` → `understand_query` → `build_filters` → `hybrid_retrieve` → `build_context` → `generate_answer` → `finalize`) with node purpose, status, duration, sanitized inputs/outputs, and copyable JSON viewers.
- **Application-Wide Dev Mode:** Header toggle revealing raw JSON payloads, API endpoints, and diagnostics across screens without ever exposing secrets or bypassing authorization.
- **Live Backend Health Indicator:** Real `/api/health` polling showing Online / Offline / Degraded status, response latency, and last check time.
- **Guided Tour & About Project:** Interactive 10-step onboarding tour and plain-English technical architecture guide.
- **Hybrid Retrieval & Context Engineering:** Local CPU embeddings (`FastEmbed` `all-MiniLM-L6-v2`) in persistent Qdrant + SQLite FTS5 BM25 + Reciprocal Rank Fusion (RRF), parent-child expansion with auth recheck, deduplication, chronological version ordering, extractive compression, and token-budget enforcement.
- **Backend Security:** PBKDF2-HMAC-SHA256 salted password hashing, HMAC-SHA256 signed bearer tokens, centralized RBAC/ABAC policy enforcement, prompt-injection defense (`<EVIDENCE>` treated as untrusted data), and secret redaction.
- **Evaluation & Monitoring:** Real Precision@6, Recall@6, MRR, NDCG@6, latency (`avg`, `median`, `p95`), and security-leakage checks; admin-protected evaluation & monitoring endpoints.

---

## Architecture Diagram

```mermaid
flowchart LR
    UI["React + TypeScript + Vite UI"] --> API["FastAPI Backend"]
    API --> AUTH["PBKDF2 / HMAC Auth + RBAC/ABAC Policy"]
    AUTH --> LG["LangGraph Workflow"]
    LG --> QU["understand_query"]
    QU --> BF["build_filters"]
    BF --> HR["hybrid_retrieve"]
    HR --> QD[("Qdrant Local Vector Store")]
    HR --> FTS[("SQLite FTS5 BM25")]
    HR --> CTX["build_context (Parent Expansion, Dedup, Budget)"]
    CTX --> LLM["Gemini (gemini-3.5-flash-lite) / Groq / OpenRouter"]
    LLM --> CIT["Citation Validation"]
    CIT --> FIN["finalize -> Answer + Citations + Node Trace"]
```

### Document Ingestion Path

```mermaid
flowchart LR
    FILES["PDF / DOCX / TXT / CSV"] --> VAL["Validation + SHA-256 Dedup"]
    VAL --> PARSE["PyMuPDF / python-docx / pandas"]
    PARSE --> CHUNK["Parent-Child Chunker (500 / 75 / 1200 tok)"]
    CHUNK --> EMB["FastEmbed CPU Embeddings"]
    EMB --> QD[("Qdrant Local")]
    CHUNK --> DB[("SQLite Metadata + FTS5")]
```

---

## Actual Retrieval Evaluation Results (`k = 6`, 25-case benchmark)

| Mode | Precision@6 | Recall@6 | MRR | NDCG@6 | Avg Latency | P95 Latency | Security Leaks |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Semantic** (Qdrant + FastEmbed) | 0.1319 | 0.5217 | 0.4109 | 0.5303 | 15.24 ms | 7.85 ms | 0 |
| **Keyword** (SQLite FTS5 BM25) | 0.1812 | 0.7246 | 0.6884 | 0.8454 | 3.67 ms | 4.75 ms | 0 |
| **Hybrid** (RRF, `k=60`) | 0.1522 | 0.5652 | 0.4580 | 0.6124 | 11.01 ms | 14.37 ms | 0 |

*Live LLM generation verified with Gemini `gemini-3.5-flash-lite`: `POST /api/query/ask` returned `HTTP 200`, grounded answer with validated citation `POL-FIN-REF-2025`, `1864.81 ms`, `1208` total tokens.*

---

## Setup & Run (Windows PowerShell)

### 1. Environment Configuration
```powershell
Copy-Item .env.example .env
```
Add your API key in `.env` (never commit `.env`):
```env
LLM_PROVIDER=gemini
GEMINI_API_KEY=<your-key>
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 2. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 4. Generate Synthetic Dataset & Run Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m data_gen.generate_dataset --output-dir ./data/synthetic --seed 42 --mode default
.\.venv\Scripts\python.exe -m pytest -v
```
All pytest tests run in isolated temporary SQLite, FTS5, and Qdrant storage (`tests/conftest.py`).

---

## Demo Accounts *(synthetic local demo only)*
Seeded usernames across departments: `fin_mgr`, `fin_emp`, `hr_emp`, `eng_emp`, `eng_mgr`, `sales_emp`, `ops_emp`, `admin`. Quick-fill buttons are available on the Login screen (see `backend/app/auth/seed.py` for demo credentials).

---

## Core API Endpoints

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

## Known Limitations & Screenshots
- **Groq & OpenRouter:** Adapters are implemented; live calls require valid credentials and supported model IDs in `.env`.
- **CrossEncoder reranker & LangSmith tracing:** Optional and disabled by default to fit 8 GB RAM CPU-only hardware.
- **Screenshots:** No automated browser screenshots were captured in this session; to add them, run the app locally and save captures into `docs/screenshots/`.
