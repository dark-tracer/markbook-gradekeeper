import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { QueryErrorResetBoundary, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, ChartNoAxesColumnIncreasing } from "lucide-react";
import { Component, Suspense, type ReactNode } from "react";
import { Protected } from "@/components/Protected";
import { ClassAverageChart } from "@/components/ClassAverageChart";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { analyticsResult, classComparison, sortClasses, toggleClass, type SortOrder } from "@/lib/analytics";
import { useAuth } from "@/lib/auth";
import { beceGradeLabel, gradeColorClass } from "@/lib/grading";
import { supabase } from "@/integrations/supabase/client";

type AnalyticsSearch = { term?: string; subject?: string; archived?: boolean; sort?: SortOrder; classes?: string[] };
const sortLabels: Record<SortOrder, string> = { highest: "Highest to Lowest", lowest: "Lowest to Highest", alphabetical: "Alphabetical" };
const description = "Compare average final grades across your classes and academic terms in MarkBook.";

export const Route = createFileRoute("/analytics")({
  validateSearch: (raw): AnalyticsSearch => ({
    term: typeof raw.term === "string" ? raw.term : undefined,
    subject: typeof raw.subject === "string" ? raw.subject : undefined,
    archived: raw.archived === true ? true : undefined,
    sort: raw.sort === "lowest" || raw.sort === "alphabetical" ? raw.sort : undefined,
    classes: Array.isArray(raw.classes) ? raw.classes.filter((id): id is string => typeof id === "string") : undefined,
  }),
  head: () => ({ meta: [
    { title: "Class Analytics | MarkBook" }, { name: "description", content: description },
    { property: "og:title", content: "Class Analytics | MarkBook" }, { property: "og:description", content: description },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <Protected><AnalyticsPage /></Protected>,
});

class AnalyticsError extends Component<{ children: ReactNode; reset: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div role="alert" className="space-y-3 py-8"><p>Analytics couldn’t load.</p>
      <Button variant="outline" onClick={() => { this.props.reset(); this.setState({ failed: false }); }}>Try again</Button>
    </div>;
  }
}

function AnalyticsPage() {
  const { user, profile } = useAuth();
  const search = Route.useSearch();
  if (!user || !profile) return null;
  return (
    <div className="min-w-0 space-y-6">
      <header>
        <div className="flex items-center gap-3"><ChartNoAxesColumnIncreasing className="size-7 text-primary" aria-hidden /><h1 className="text-3xl font-bold">Analytics</h1></div>
        <p className="mt-1 text-muted-foreground">Average final grade by class</p>
      </header>
      <QueryErrorResetBoundary>{({ reset }) => (
        <AnalyticsError key={JSON.stringify([user.id, search.term, search.subject, search.archived])} reset={reset}>
          <Suspense fallback={<p role="status" className="py-8 text-muted-foreground">Loading class analytics…</p>}>
            <AnalyticsContent userId={user.id} bySubject={profile.role === "class_teacher"} />
          </Suspense>
        </AnalyticsError>
      )}</QueryErrorResetBoundary>
    </div>
  );
}

function AnalyticsContent({ userId, bySubject }: { userId: string; bySubject: boolean }) {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/analytics" });
  const { data: terms } = useSuspenseQuery({
    queryKey: ["analytics-terms", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("academic_terms").select("id, term_name, academic_year, is_active")
        .eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    staleTime: 1000,
  });
  const term = terms.find((item) => item.id === search.term) ?? terms.find((item) => item.is_active) ?? terms[0];
  const { data } = useSuspenseQuery({
    queryKey: ["class-analytics", userId, term?.id, search.archived, bySubject, search.subject],
    queryFn: async () => {
      if (!term) return null;
      const { data, error } = await supabase.rpc("class_analytics", {
        _term_id: term.id, _include_archived: search.archived ?? false, _subject: bySubject ? search.subject : undefined,
      });
      if (error) throw error;
      return analyticsResult.parse(data);
    },
    refetchOnMount: "always",
  });
  const update = (changes: AnalyticsSearch) => void navigate({ search: (previous) => ({ ...previous, ...changes }), resetScroll: false });
  const classes = data?.classes ?? [];
  const allIds = classes.map((row) => row.id);
  const picked = allIds.filter((id) => search.classes?.includes(id));
  const selected = picked.length ? picked : allIds;
  const rows = sortClasses(classes.filter((row) => selected.includes(row.id)), search.sort ?? "highest");
  const comparison = classComparison(rows);
  const onlyOneClass = data?.classCount === 1;

  return (
    <>
      <section aria-label="Analytics filters" className="grid items-end gap-4 border-y py-4 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        <div className="space-y-1.5">
          <Label htmlFor="analytics-term">Term</Label>
          <Select value={term?.id ?? ""} disabled={!term} onValueChange={(value) => update({ term: value, classes: undefined })}>
            <SelectTrigger id="analytics-term" className="w-full bg-card"><SelectValue placeholder="No academic terms" /></SelectTrigger>
            <SelectContent>{terms.map((item) => <SelectItem key={item.id} value={item.id}>{item.term_name}, {item.academic_year}{item.is_active ? " (active)" : ""}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {bySubject && <div className="space-y-1.5">
          <Label htmlFor="analytics-subject">Subject</Label>
          <Select value={data?.subject ?? ""} disabled={!data?.subjects.length} onValueChange={(value) => update({ subject: value, classes: undefined })}>
            <SelectTrigger id="analytics-subject" className="w-full bg-card"><SelectValue placeholder="No subjects" /></SelectTrigger>
            <SelectContent>{data?.subjects.map((subject) => <SelectItem key={subject.key} value={subject.key}>{subject.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>}
        <div className="flex min-h-9 items-center gap-3 sm:justify-end">
          <Switch id="analytics-archived" checked={search.archived ?? false} onCheckedChange={(checked) => update({ archived: checked || undefined, classes: undefined })} />
          <Label htmlFor="analytics-archived">Include archived classes</Label>
        </div>
      </section>

      {classes.length > 0 && <fieldset className="min-w-0 space-y-3">
        <legend className="text-lg font-semibold">Classes</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground" aria-live="polite">{selected.length} of {classes.length} selected</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={selected.length === classes.length} onClick={() => update({ classes: undefined })}>Select All</Button>
            <Button variant="outline" size="sm" disabled={selected.length <= 1} onClick={() => update({ classes: selected.slice(0, 1) })}>Clear</Button>
          </div>
        </div>
        <div className="grid max-h-44 gap-x-5 gap-y-1 overflow-y-auto rounded-lg border bg-card p-2 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((row) => (
            <Label key={row.id} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-2.5 hover:bg-muted">
              <Checkbox checked={selected.includes(row.id)} disabled={selected.length === 1 && selected[0] === row.id}
                onCheckedChange={() => update({ classes: toggleClass(selected, row.id) })} />
              <span className="min-w-0 break-words">{row.name}{row.is_archived ? " (archived)" : ""}</span>
            </Label>
          ))}
        </div>
      </fieldset>}

      <section aria-label="Class comparison" className="space-y-4">
        {!onlyOneClass && rows.length > 0 && <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-bold">Class comparison</h2>
          <div className="flex items-center gap-2">
            <Label htmlFor="analytics-sort">Sort</Label>
            <Select value={search.sort ?? "highest"} onValueChange={(value) => update({ sort: value === "lowest" || value === "alphabetical" ? value : undefined })}>
              <SelectTrigger id="analytics-sort" className="w-44 bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(sortLabels).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>}
        {onlyOneClass && <p className="text-sm text-muted-foreground">Add another class in this term to compare.</p>}
        {comparison.mean === null && <div className="rounded-lg border border-dashed px-4 py-8 text-center text-muted-foreground">Calculate grades for your classes to see how they compare.</div>}
        {!onlyOneClass && comparison.mean !== null && <>
          {rows.length >= 2 && <dl className="grid gap-3 rounded-lg border bg-muted/30 px-4 py-3 sm:grid-cols-3">
            <div className="min-w-0"><dt className="text-xs text-muted-foreground">Highest class</dt><dd className="mt-1 break-words font-semibold">{comparison.highest?.name} · {comparison.highest?.average.toFixed(1)}%</dd></div>
            <div className="min-w-0"><dt className="text-xs text-muted-foreground">Lowest class</dt><dd className="mt-1 break-words font-semibold">{comparison.lowest?.name} · {comparison.lowest?.average.toFixed(1)}%</dd></div>
            <div><dt className="text-xs text-muted-foreground">Gap</dt><dd className="mt-1 font-semibold tabular-nums">{comparison.gap?.toFixed(1)} points</dd></div>
          </dl>}
          <ClassAverageChart rows={rows} mean={comparison.mean} passingScore={data?.passingScore ?? null} />
        </>}
        {rows.length > 0 && <p className="text-sm text-muted-foreground">Averages only include students with up-to-date calculated grades.</p>}
      </section>

      {rows.length > 0 && <section aria-labelledby="class-results-heading" className="space-y-3">
        <h2 id="class-results-heading" className="text-xl font-bold">Class results</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => <Link key={row.id} to="/class/$classId" params={{ classId: row.id }} className="group min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
            <Card className="h-full gap-3 p-4 transition-colors group-hover:border-primary">
              <div className="flex items-start justify-between gap-2"><h3 className="min-w-0 break-words font-semibold">{row.name}{row.is_archived ? " (archived)" : ""}</h3><ArrowRight className="size-4 shrink-0 text-primary" /></div>
              <div className="flex flex-wrap items-center gap-2"><span className="text-2xl font-bold tabular-nums">{row.average === null ? "—" : `${row.average.toFixed(1)}%`}</span>
                {row.average !== null && <span className={`rounded px-2 py-1 text-xs font-medium ${gradeColorClass(row.average)}`}>{beceGradeLabel(row.average)}</span>}</div>
              <dl className="grid grid-cols-2 gap-2 border-t pt-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Highest final grade</dt><dd className="tabular-nums">{row.highest ?? "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Lowest final grade</dt><dd className="tabular-nums">{row.lowest ?? "—"}</dd></div>
              </dl>
              <p className="text-xs text-muted-foreground">Based on {row.graded} of {row.students} students.</p>
            </Card>
          </Link>)}
        </div>
      </section>}
    </>
  );
}