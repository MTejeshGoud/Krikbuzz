import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { API } from "../config";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem("krikbuzz_theme") || "dark");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("krikbuzz_theme", theme);
  }, [theme]);

  useEffect(() => {
    const token = localStorage.getItem("krikbuzz_token");
    if (!token) { setAuthLoading(false); return; }
    api.get(API.me).then((res) => setUser(res.data.user || res.data))
      .catch(() => { localStorage.removeItem("krikbuzz_token"); setUser(null); })
      .finally(() => setAuthLoading(false));
    const onUnauthorized = () => setUser(null);
    window.addEventListener("krikbuzz:unauthorized", onUnauthorized);
    return () => window.removeEventListener("krikbuzz:unauthorized", onUnauthorized);
  }, []);

  const value = useMemo(() => ({
    theme,
    toggleTheme: () => setTheme((v) => v === "dark" ? "light" : "dark"),
    user,
    setUser,
    authLoading,
    logout: () => { localStorage.removeItem("krikbuzz_token"); setUser(null); }
  }), [theme, user, authLoading]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
