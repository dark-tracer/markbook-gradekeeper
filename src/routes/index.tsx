import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: 'MarkBook | Teacher Gradebook' }, { name: 'description', content: 'Manage classes, record scores, and calculate student grades in MarkBook.' }, { property: 'og:title', content: 'MarkBook | Teacher Gradebook' }, { property: 'og:description', content: 'Manage classes and student grades with MarkBook.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Index,
});

function Index() {
  const { user, profile, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  if (!profile) return <Navigate to="/role-selection" />;
  return <Navigate to="/dashboard" />;
}
