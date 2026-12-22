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

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health");
  if (!res.ok) {
    throw new Error(`Health check failed with status ${res.status}`);
  }
  return res.json();
}
