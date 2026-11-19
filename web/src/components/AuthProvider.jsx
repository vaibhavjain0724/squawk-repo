import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getCurrentUser, loginUser, signupUser } from "../services/api";

const AuthContext = createContext(null);
const TOKEN_KEY = "squawk.auth.token";
const USER_KEY = "squawk.auth.user";

function readStoredUser() {
  try {
    const value = sessionStorage.getItem(USER_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);
  const [isReady, setIsReady] = useState(false);

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }

  function persistSession(nextToken, nextUser) {
    sessionStorage.setItem(TOKEN_KEY, nextToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!token) {
        if (!cancelled) setIsReady(true);
        return;
      }

      try {
        const { user: currentUser } = await getCurrentUser(token);
        if (!cancelled) {
          sessionStorage.setItem(USER_KEY, JSON.stringify(currentUser));
          setUser(currentUser);
        }
      } catch (error) {
        if (!cancelled && error.status === 401) clearSession();
      } finally {
        if (!cancelled) setIsReady(true);
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function login(credentials) {
    const data = await loginUser(credentials);
    persistSession(data.token, data.user);
    return data.user;
  }

  async function signup(credentials) {
    return signupUser(credentials);
  }

  const value = useMemo(
    () => ({
      token,
      user,
      isReady,
      isAuthenticated: Boolean(token && user),
      login,
      signup,
      logout: clearSession,
    }),
    [token, user, isReady]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
