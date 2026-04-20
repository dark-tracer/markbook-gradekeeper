import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

type Mode = "light" | "dark";

type ThemeCtx = {
  mode: Mode;
  setMode: (m: Mode) => void;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeCtx | undefined>(undefined);

const STORAGE_KEY = "markbook.display_mode";

function getSystemMode(): Mode {
  if (typeof window === "undefined") return "light";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyMode(mode: Mode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (mode === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
  root.style.colorScheme = mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [mode, setModeState] = useState<Mode>(() => {
    if (typeof window === "undefined") return "light";
    const stored = window.localStorage.getItem(STORAGE_KEY) as Mode | null;
    return stored ?? getSystemMode();
  });
  const hydratedFromDb = useRef(false);

  // Apply class on mount + every change
  useEffect(() => {
    applyMode(mode);
  }, [mode]);

  // Load saved preference from DB once user is known
  useEffect(() => {
    if (!user || hydratedFromDb.current) return;
    hydratedFromDb.current = true;
    void (async () => {
      const { data } = await supabase
        .from("settings")
        .select("display_mode")
        .eq("user_id", user.id)
        .maybeSingle();
      const dbMode = (data?.display_mode as Mode | undefined) ?? null;
      const stored = window.localStorage.getItem(STORAGE_KEY) as Mode | null;
      // Prefer DB if it exists; otherwise keep current (system or local)
      if (dbMode && dbMode !== mode && !stored) {
        setModeState(dbMode);
      } else if (dbMode && stored == null) {
        setModeState(dbMode);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Persist preference (local + DB)
  const persist = useCallback(
    async (next: Mode) => {
      window.localStorage.setItem(STORAGE_KEY, next);
      if (!user) return;
      const { data: existing } = await supabase
        .from("settings")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (existing) {
        await supabase
          .from("settings")
          .update({ display_mode: next, updated_at: new Date().toISOString() })
          .eq("id", existing.id);
      } else {
        await supabase.from("settings").insert({
          user_id: user.id,
          display_mode: next,
        });
      }
    },
    [user],
  );

  const setMode = useCallback(
    (m: Mode) => {
      setModeState(m);
      void persist(m);
    },
    [persist],
  );

  const toggle = useCallback(() => {
    setMode(mode === "dark" ? "light" : "dark");
  }, [mode, setMode]);

  return (
    <ThemeContext.Provider value={{ mode, setMode, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
