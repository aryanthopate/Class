"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/shared/toast";
import type { UserRole } from "@classefy/shared";

const ROLE_HOME: Record<UserRole, string> = {
  admin: "/admin/dashboard",
  teacher: "/teacher/dashboard",
  peon: "/peon/dashboard",
  student: "/student/dashboard",
};

export default function SignInPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConfigured =
    Boolean(clientEnv.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isConfigured) {
      setError(
        "Supabase keys are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInErr || !data.user) {
        setError(signInErr?.message ?? "Invalid email or password");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_active, approval_status")
        .eq("id", data.user.id)
        .single();

      if (profile && (profile.approval_status === "pending" || profile.approval_status === "rejected")) {
        router.push("/pending-review");
        router.refresh();
        return;
      }

      if (profile && !profile.is_active) {
        await supabase.auth.signOut();
        setError("Your account has been deactivated. Contact your institution admin.");
        return;
      }

      const role = (profile?.role as UserRole | undefined) ?? "student";
      toast({ title: "Welcome back", tone: "success" });
      router.push(ROLE_HOME[role]);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-foreground">
        Sign in to Classefy
      </h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Use your institution email and password to access your workspace.
      </p>

      {!isConfigured && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Setup note:</strong> Supabase env vars are not set yet. Once you add them
          to <code className="font-mono">apps/web/.env.local</code>, live sign-in will activate.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#DC5353]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSignIn} className="mt-5 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-foreground">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="prof.mehta@college.edu"
              className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-foreground">Password</label>
            <Link
              href="/reset-password"
              className="text-xs font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        New to Classefy?{" "}
        <Link href="/sign-up" className="font-medium text-primary hover:underline">
          Create institution or join with code
        </Link>
      </p>
    </div>
  );
}
