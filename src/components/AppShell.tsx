import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LayoutGrid, Settings as SettingsIcon, Info, LogOut, Menu, X, Sun, Moon, HelpCircle, CalendarDays, ChartNoAxesColumnIncreasing, BookOpen, Archive, Search, Bell, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sonner } from "@/components/Sonner";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutGrid, search: {} },
  { to: "/analytics", label: "Analytics", icon: ChartNoAxesColumnIncreasing, search: {} },
  { to: "/lesson-planner", label: "Lesson Planner", icon: BookOpen, search: {} },
  { to: "/dashboard", label: "Archives", icon: Archive, search: { view: "archived" } },
  { to: "/settings", label: "Settings", icon: SettingsIcon, search: {} },
  { to: "/help", label: "Help & Guide", icon: HelpCircle, search: {} },
  { to: "/about", label: "About", icon: Info, search: {} },
] as const;

type SearchResults = {
  classes: { id: string; name: string }[];
  students: { id: string; name: string; class_id: string; classes: { name: string } | null }[];
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, profile, signOut } = useAuth();
  const { mode, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useRouterState({ select: (state) => state.location });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTerm, setActiveTerm] = useState<{ id: string; term_name: string; academic_year: string } | null>(null);
  const [attentionCount, setAttentionCount] = useState(0);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState<SearchResults>({ classes: [], students: [] });
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!user) {
      setActiveTerm(null);
      setAttentionCount(0);
      return;
    }
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase
        .from("academic_terms")
        .select("id, term_name, academic_year")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();
      if (cancelled) return;
      setActiveTerm(data ?? null);
      if (!data) return setAttentionCount(0);
      const { data: behind } = await supabase.rpc("students_behind", {
        _term: data.id,
        _class_teacher: profile?.role === "class_teacher",
        _include_archived: false,
        _limit: 100000,
        _offset: 0,
      } as never);
      if (!cancelled) setAttentionCount(new Set((behind ?? []).map((row) => row.student_id)).size);
    };
    void load();
    const handler = () => void load();
    window.addEventListener("markbook:term-changed", handler);
    window.addEventListener("markbook:activity-changed", handler);
    return () => {
      cancelled = true;
      window.removeEventListener("markbook:term-changed", handler);
      window.removeEventListener("markbook:activity-changed", handler);
    };
  }, [user?.id, profile?.role]);

  useEffect(() => {
    const value = query.trim();
    if (!user || value.length < 2) {
      setResults({ classes: [], students: [] });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const pattern = `%${value.replace(/[%,]/g, "")}%`;
      const [classes, students] = await Promise.all([
        supabase.from("classes").select("id, name").ilike("name", pattern).order("name").limit(5),
        supabase.from("students").select("id, name, class_id, classes(name)").ilike("name", pattern).order("name").limit(5),
      ]);
      if (!cancelled) setResults({
        classes: classes.data ?? [],
        students: (students.data ?? []).map((row) => ({ ...row, classes: Array.isArray(row.classes) ? row.classes[0] ?? null : row.classes })),
      });
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, user?.id]);

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  const initials = (profile?.full_name ?? "Teacher").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const avatar = <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{initials}</span>;

  const searchBox = <div className="relative w-full max-w-xl">
    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    <Input
      ref={searchRef}
      value={query}
      onChange={(event) => { setQuery(event.target.value); setSearchOpen(true); }}
      onFocus={() => setSearchOpen(true)}
      onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
      placeholder="Search classes and students"
      aria-label="Search classes and students"
      className="h-10 border-transparent bg-muted/70 pl-10 pr-16 shadow-none focus-visible:border-input focus-visible:bg-card"
    />
    <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border bg-card px-1.5 py-0.5 text-[11px] text-muted-foreground sm:block">Ctrl K</kbd>
    {searchOpen && query.trim().length >= 2 && <div className="absolute left-0 right-0 top-12 z-50 max-h-96 overflow-y-auto rounded-lg border bg-popover p-2 text-popover-foreground shadow-card-elevated">
      {results.classes.length === 0 && results.students.length === 0 ? <p className="px-3 py-5 text-center text-sm text-muted-foreground">No classes or students found.</p> : <>
        {results.classes.length > 0 && <div><p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Classes</p>{results.classes.map((row) => <Link key={row.id} to="/class/$classId" params={{ classId: row.id }} onClick={() => { setSearchOpen(false); setQuery(""); }} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"><LayoutGrid className="size-4 text-muted-foreground" />{row.name}</Link>)}</div>}
        {results.students.length > 0 && <div><p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Students</p>{results.students.map((row) => <Link key={row.id} to="/class/$classId" params={{ classId: row.class_id }} search={{ student: row.id }} onClick={() => { setSearchOpen(false); setQuery(""); }} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"><UserRound className="size-4 text-muted-foreground" /><span>{row.name}</span><span className="ml-auto truncate text-xs text-muted-foreground">{row.classes?.name}</span></Link>)}</div>}
      </>}
    </div>}
  </div>;

  const SidebarContent = <div className="flex h-full flex-col">
    <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
      <Logo size={32} />
      <div className="text-lg font-semibold text-sidebar-foreground">MarkBook</div>
    </div>
    <nav className="flex-1 space-y-1 px-3 py-6" aria-label="Main navigation">
      {NAV.map((item) => {
        const isArchive = item.label === "Archives";
        const inArchives = location.pathname === "/dashboard" && (location.search as { view?: string }).view === "archived";
        const active = isArchive ? inArchives : location.pathname === item.to && !inArchives || item.to !== "/dashboard" && location.pathname.startsWith(`${item.to}/`);
        const Icon = item.icon;
        return <Link
          key={item.label}
          to={item.to}
          search={item.search}
          onClick={() => setMobileOpen(false)}
          aria-current={active ? "page" : undefined}
          className={`relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition ${active ? "bg-sidebar-active/15 font-medium text-sidebar-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-foreground/5 hover:text-sidebar-foreground"}`}
        >
          {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-sidebar-active" />}
          <Icon className="size-5" />
          {item.label}
        </Link>;
      })}
    </nav>
    {profile && <div className="border-t border-sidebar-border p-4">
      <div className="flex items-center gap-3">
        {avatar}
        <div className="min-w-0"><div className="truncate text-sm font-medium text-sidebar-foreground">{profile.full_name}</div><div className="mt-1 inline-flex rounded-full border border-sidebar-active/40 bg-sidebar-active/20 px-2 py-0.5 text-[10px] text-sidebar-foreground">{profile.role === "class_teacher" ? "Class Teacher" : "Subject Teacher"}</div></div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-sidebar-muted"><CalendarDays className="size-3.5" />{activeTerm ? <span>{activeTerm.term_name}, {activeTerm.academic_year}</span> : <Link to="/settings" className="underline">Set active term</Link>}</div>
      <button onClick={handleSignOut} className="mt-3 flex items-center gap-2 text-xs text-sidebar-muted transition hover:text-sidebar-foreground"><LogOut className="size-3.5" />Sign out</button>
    </div>}
  </div>;

  return <div className="min-h-screen bg-background">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 bg-sidebar md:block no-print">{SidebarContent}</aside>
    {mobileOpen && <div className="fixed inset-0 z-50 md:hidden no-print"><button aria-label="Close navigation" className="absolute inset-0 bg-background/80" onClick={() => setMobileOpen(false)} /><aside className="absolute inset-y-0 left-0 w-60 bg-sidebar">{SidebarContent}</aside></div>}
    <div className="md:pl-60">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card px-4 sm:px-8 no-print">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu className="size-5" /></Button>
        <div className="min-w-0 flex-1">{searchBox}</div>
        <button onClick={toggle} aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"} className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground">{mode === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}</button>
        <Link to="/dashboard" search={{}} hash="students-behind" aria-label={`${attentionCount} students need attention`} title="Students needing attention" className="relative flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"><Bell className="size-5" />{attentionCount > 0 && <span className="absolute right-0 top-0 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-semibold leading-4 text-destructive-foreground">{attentionCount > 99 ? "99+" : attentionCount}</span>}</Link>
        <Link to="/settings" aria-label="Open profile settings" className="shrink-0">{avatar}</Link>
      </header>
      <main className="print-area"><div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-8 sm:py-8">{children}</div></main>
    </div>
    <Sonner />
  </div>;
}
