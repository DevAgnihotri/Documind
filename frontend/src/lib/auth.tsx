import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type AskResponse, getStoredToken, setStoredToken, type UserInfo } from "./api";

interface AuthContextValue {
  user: UserInfo | null;
  loading: boolean;
  lastAsk: AskResponse | null;
  executions: AskResponse[];
  selectedExecutionId: string | null;
  setSelectedExecutionId: (id: string | null) => void;
  recordExecution: (resp: AskResponse) => void;
  devMode: boolean;
  setDevMode: (enabled: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [executions, setExecutions] = useState<AskResponse[]>([]);
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(null);
  const [devMode, setDevMode] = useState<boolean>(false);
  const [tourOpen, setTourOpen] = useState<boolean>(false);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((u) => setUser(u))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const recordExecution = (resp: AskResponse) => {
    const execId = resp.execution_id || `exec-${Date.now()}`;
    const stamped = { ...resp, execution_id: execId };
    setExecutions((prev) => [stamped, ...prev].slice(0, 20));
    setSelectedExecutionId(execId);
  };

  const login = async (username: string, password: string) => {
    const res = await api.login(username, password);
    setStoredToken(res.access_token);
    setUser(res.user);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setExecutions([]);
    setSelectedExecutionId(null);
  };

  const lastAsk =
    executions.find((e) => e.execution_id === selectedExecutionId) ?? executions[0] ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        lastAsk,
        executions,
        selectedExecutionId,
        setSelectedExecutionId,
        recordExecution,
        devMode,
        setDevMode,
        tourOpen,
        setTourOpen,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
