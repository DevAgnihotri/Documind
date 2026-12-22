# DocuMind — Enterprise Knowledge Intelligence

**Customer:** Nexora Technologies Pvt. Ltd.  
**Type:** Secure, multi-department Enterprise RAG platform (Windows 11, 8 GB RAM, CPU-only, no Docker).

## Project Structure

```text
Documind/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── health.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   └── logging.py
│   │   ├── db/
│   │   │   └── database.py
│   │   ├── vectorstore/
│   │   │   └── qdrant_client.py
│   │   └── main.py
│   ├── tests/
│   │   └── test_health.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── lib/
    │   │   └── api.ts
    │   ├── App.tsx
    │   ├── index.css
    │   └── main.tsx
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    └── vite.config.ts
```

## Setup & Run (Windows PowerShell)

### 1. Environment

```powershell
Copy-Item .env.example .env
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

### 4. Run Backend Tests

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest
```
