import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type AskResponse, getStoredToken, setStoredToken, type UserInfo } from "./api";

interface AuthContextValue {
  user: UserInfo | null;
  loading: boolean;
  lastAsk: AskResponse | null;
  setLastAsk: (resp: AskResponse | null) => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [lastAsk, setLastAsk] = useState<AskResponse | null>(null);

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

  const login = async (username: string, password: string) => {
    const res = await api.login(username, password);
    setStoredToken(res.access_token);
    setUser(res.user);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setLastAsk(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, lastAsk, setLastAsk, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
