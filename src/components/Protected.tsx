import { Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import type { ReactNode } from "react";
import { OnboardingModal } from "@/components/OnboardingModal";

export function Protected({ children }: { children: ReactNode }) {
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
  return (
    <AppShell>
      {children}
      <OnboardingModal />
    </AppShell>
  );
}
