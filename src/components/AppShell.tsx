import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { LayoutGrid, Settings as SettingsIcon, Info, LogOut, Menu, X, Sun, Moon, HelpCircle, CalendarDays, ChartNoAxesColumnIncreasing, BookOpen } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Sonner } from "@/components/Sonner";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/dashboard", label: "Classes", icon: LayoutGrid },
  { to: "/analytics", label: "Analytics", icon: ChartNoAxesColumnIncreasing },
  { to: "/lesson-planner", label: "Lesson Planner", icon: BookOpen },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
  { to: "/help", label: "Help & Guide", icon: HelpCircle },
  { to: "/about", label: "About", icon: Info },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { user, profile, signOut } = useAuth();
  const { mode, toggle } = useTheme();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTerm, setActiveTerm] = useState<{ term_name: string; academic_year: string } | null>(null);

  useEffect(() => {
    if (!user) {
      setActiveTerm(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase
        .from("academic_terms")
        .select("term_name, academic_year")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();
      if (!cancelled) setActiveTerm(data ?? null);
    };
    void load();

    // Refresh when active term changes anywhere in the app
    const handler = () => void load();
    window.addEventListener("markbook:term-changed", handler);
    return () => {
      cancelled = true;
      window.removeEventListener("markbook:term-changed", handler);
    };
  }, [user?.id]);

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  const ThemeToggle = (
    <button
      onClick={toggle}
      aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted transition shadow-sm"
    >
      {mode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-5 py-5 border-b border-sidebar-border">
        <Logo size={32} />
        <div>
          <div className="text-lg font-bold text-sidebar-foreground leading-none">MarkBook</div>
          <div className="text-[11px] text-sidebar-muted mt-1">Every mark, perfectly recorded.</div>
        </div>
      </div>

      {profile && (
        <div className="px-5 py-4 border-b border-sidebar-border">
          <div className="text-sm font-medium text-sidebar-foreground truncate">
            {profile.full_name}
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-sidebar-active/20 px-2.5 py-0.5 text-[11px] font-medium text-sidebar-foreground border border-sidebar-active/40">
            <span className="h-1.5 w-1.5 rounded-full bg-sidebar-active" />
            {profile.role === "class_teacher" ? "Class Teacher" : `Subject Teacher${profile.subject_name ? " · " + profile.subject_name : ""}`}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-sidebar-muted">
            <CalendarDays className="h-3 w-3" />
            {activeTerm
              ? <span className="text-sidebar-foreground/90">{activeTerm.term_name}, {activeTerm.academic_year}</span>
              : <Link to="/settings" className="underline hover:text-sidebar-foreground">Set active term</Link>}
          </div>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map((item) => {
          const active = path === item.to || path.startsWith(item.to + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition " +
                (active
                  ? "bg-sidebar-active text-white shadow"
                  : "text-sidebar-foreground/85 hover:bg-white/5")
              }
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-sidebar-border">
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-sidebar-foreground/85 hover:bg-white/5 transition"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile header */}
      <div className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-sidebar text-sidebar-foreground border-b border-sidebar-border no-print">
        <div className="flex items-center gap-2">
          <Logo size={26} />
          <span className="font-bold">MarkBook</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggle}
            aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-sidebar-foreground hover:bg-white/10 transition"
          >
            {mode === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            className="text-sidebar-foreground hover:bg-white/10"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 no-print">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 bg-sidebar">{SidebarContent}</aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 bg-sidebar border-r border-sidebar-border no-print">
        {SidebarContent}
      </aside>

      {/* Desktop floating theme toggle */}
      <div className="hidden md:flex fixed top-4 right-4 z-30 no-print">
        {ThemeToggle}
      </div>

      <main className="md:pl-64 print-area">
        <div className="px-4 sm:px-8 py-6 sm:py-10 max-w-7xl mx-auto">{children}</div>
      </main>

      <Sonner />
    </div>
  );
}
