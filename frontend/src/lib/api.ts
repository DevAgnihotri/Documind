export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const TOKEN_KEY = "documind_token";

export function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      }
    } catch {
      // keep default detail
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

export interface HealthResponse {
  status: string;
  app: string;
  environment: string;
  components: {
    backend: { status: string };
    sqlite: { status: string; path?: string; error?: string };
    qdrant: { status: string; collections_count?: number; error?: string };
  };
}

export interface UserInfo {
  username: string;
  full_name?: string;
  role: string;
  department: string;
  region: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: UserInfo;
}

export interface Citation {
  doc_id: string;
  title: string;
  version?: string | null;
  page_number?: number | null;
  section_heading?: string | null;
  chunk_uid: string;
}

export interface NodeTraceItem {
  node: string;
  duration_ms: number;
  status: string;
  count: number;
  started_at?: string;
  purpose?: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  warnings?: string[];
}

export interface AskResponse {
  execution_id?: string;
  query?: string;
  answer: string;
  citations: Citation[];
  evidence_coverage: string;
  conflicting_versions: string[];
  insufficient_evidence: boolean;
  provider: string;
  model: string;
  token_usage: Record<string, number>;
  latency_ms: number;
  node_trace: NodeTraceItem[];
  warnings: string[];
  pipeline: {
    intent?: string | null;
    rewritten_query?: string | null;
    filters?: Record<string, unknown>;
    semantic_count?: number;
    keyword_count?: number;
    rrf_count?: number;
    tokens_used?: number;
  };
}

export interface DocumentItem {
  doc_id: string;
  policy_id?: string | null;
  title: string;
  department: string;
  doc_type: string;
  format: string;
  version: string;
  status: string;
  classification: string;
  region: string;
}

export interface IngestionJobItem {
  job_uid: string;
  source_dir?: string;
  status: string;
  total_files: number;
  processed_files: number;
  skipped_duplicates: number;
  failed_files: number;
  chunks_created: number;
  started_at?: string | null;
  finished_at?: string | null;
  error_summary?: string | null;
}

export interface IngestionJobDetail extends IngestionJobItem {
  errors: { doc_id: string; file_path: string; error: string }[];
}

export interface RetrievalCandidate {
  chunk_uid: string;
  parent_chunk_uid?: string | null;
  doc_id: string;
  policy_id?: string | null;
  title: string;
  department: string;
  doc_type: string;
  classification: string;
  region: string;
  status: string;
  year?: number | null;
  version?: string | null;
  page_number?: number | null;
  section_heading?: string | null;
  text: string;
  semantic_rank?: number | null;
  semantic_score?: number | null;
  keyword_rank?: number | null;
  keyword_score?: number | null;
  rrf_score: number;
  rrf_rank?: number | null;
}

export interface RetrievalResult {
  query: string;
  final_chunks: RetrievalCandidate[];
  semantic_candidates: RetrievalCandidate[];
  keyword_candidates: RetrievalCandidate[];
  rrf_rankings: RetrievalCandidate[];
  latencies_ms: Record<string, number>;
  filter_decisions: Record<string, unknown>;
  insufficient_evidence: boolean;
  warnings: string[];
}

export interface EvalModeResult {
  precision_at_6?: number | null;
  recall_at_6?: number | null;
  mrr?: number | null;
  ndcg_at_6?: number | null;
  avg_latency_ms: number;
  median_latency_ms: number;
  p95_latency_ms: number;
  security_failures: { case_id: string; leaked_doc_id: string }[];
  failed_cases_count: number;
  failed_cases: { case_id: string; question: string; retrieved: string[] }[];
  [key: string]: unknown;
}

export interface EvaluationReport {
  timestamp: string;
  total_cases: number;
  k: number;
  modes: Record<string, EvalModeResult>;
}

export interface SafeSettingsResponse {
  app_name: string;
  app_env: string;
  llm: {
    active_provider: string;
    gemini: { model: string | null; api_key_configured: boolean };
    groq: { model: string | null; api_key_configured: boolean };
    openrouter: { model: string | null; api_key_configured: boolean };
  };
  ingestion: {
    embedding_model: string;
    embedding_batch_size: number;
    chunk_size_tokens: number;
    chunk_overlap_tokens: number;
    parent_chunk_size_tokens: number;
    max_file_size_mb: number;
  };
  retrieval: {
    initial_top_k: number;
    final_top_k: number;
    rrf_k: number;
    similarity_threshold: number;
    enable_reranker: boolean;
    reranker_model: string;
  };
  observability: {
    langsmith_tracing: boolean;
    langsmith_project: string;
    langsmith_api_key_configured: boolean;
  };
  viewer: {
    username: string;
    role: string;
  };
}

export interface MonitoringSummary {
  documents_count: number;
  chunks_count: number;
  recent_ingestion_jobs: IngestionJobItem[];
  recent_audit_events: {
    username: string;
    action: string;
    decision: string;
    reason: string;
  }[];
}

export const api = {
  health: () => apiRequest<HealthResponse>("/api/health"),
  login: (username: string, password: string) =>
    apiRequest<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: () => apiRequest<UserInfo>("/api/auth/me"),
  users: () => apiRequest<UserInfo[]>("/api/auth/users"),
  documents: (params?: { department?: string; doc_type?: string; include_non_approved?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.department) q.set("department", params.department);
    if (params?.doc_type) q.set("doc_type", params.doc_type);
    if (params?.include_non_approved) q.set("include_non_approved", "true");
    const qs = q.toString();
    return apiRequest<DocumentItem[]>(`/api/documents${qs ? `?${qs}` : ""}`);
  },
  ingestionJobs: () => apiRequest<IngestionJobItem[]>("/api/ingestion/jobs"),
  ingestionJobDetail: (jobUid: string) =>
    apiRequest<IngestionJobDetail>(`/api/ingestion/jobs/${encodeURIComponent(jobUid)}`),
  runIngestion: (sourceDir = "./data/synthetic") =>
    apiRequest<{ job_uid: string; status: string }>("/api/ingestion/run", {
      method: "POST",
      body: JSON.stringify({ source_dir: sourceDir }),
    }),
  ask: (query: string, disableLlm = false) =>
    apiRequest<AskResponse>("/api/query/ask", {
      method: "POST",
      body: JSON.stringify({ query, disable_llm: disableLlm }),
    }),
  search: (query: string, mode: "hybrid" | "semantic" | "keyword" = "hybrid", finalTopK = 6) =>
    apiRequest<RetrievalResult>("/api/retrieval/search", {
      method: "POST",
      body: JSON.stringify({ query, mode, final_top_k: finalTopK }),
    }),
  runEvaluation: (k = 6, maxCases = 25) =>
    apiRequest<EvaluationReport>(`/api/evaluation/run?k=${k}&max_cases=${maxCases}`, {
      method: "POST",
    }),
  settings: () => apiRequest<SafeSettingsResponse>("/api/settings"),
  monitoringSummary: () => apiRequest<MonitoringSummary>("/api/monitoring/summary"),
};
