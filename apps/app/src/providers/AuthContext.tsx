"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  decodeToken,
  getAccessToken,
  setAccessToken,
  silentRefresh,
  postLogout,
} from "@/lib/auth";
import type { JwtPayload } from "@restassured/types";

interface AuthState {
  accessToken: string | null;
  user: JwtPayload | null;
  /** True while the initial silentRefresh is resolving on mount.
   *  Prevents showing the login page during the cookie-restore window. */
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (token: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    accessToken: null,
    user: null,
    loading: true,
  });

  useEffect(() => {
    // Attempt to restore session from HttpOnly refresh cookie on every mount.
    // This covers page reloads: the access token is gone (in-memory) but the
    // cookie may still be valid for a new short-lived access token.
    silentRefresh().then((token) => {
      if (token) {
        setAccessToken(token);
        setState({ accessToken: token, user: decodeToken(token), loading: false });
      } else {
        setState({ accessToken: null, user: null, loading: false });
      }
    });
  }, []);

  function login(token: string) {
    setAccessToken(token);
    setState({ accessToken: token, user: decodeToken(token), loading: false });
  }

  async function logout() {
    await postLogout();
    setState({ accessToken: null, user: null, loading: false });
  }

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export { getAccessToken };
