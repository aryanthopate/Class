"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, GraduationCap, KeyRound, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { WakingUpBanner } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type OnboardingMode = "institution" | "staff" | "student";

function SignUpInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialMode = (searchParams.get("mode") as OnboardingMode) || "institution";
  const [mode, setMode] = useState<OnboardingMode>(
    ["institution", "staff", "student"].includes(initialMode) ? initialMode : "institution"
  );
  const [wakingUp, setWakingUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // Institution admin fields
  const [institutionName, setInstitutionName] = useState("");
  const [institutionCode, setInstitutionCode] = useState("");
  const [address, setAddress] = useState("");

  // Staff fields
  const [inviteCode, setInviteCode] = useState(searchParams.get("invite") ?? "");
  const [employeeId, setEmployeeId] = useState("");

  // Student fields
  const [classroomCode, setClassroomCode] = useState(searchParams.get("code") ?? "");
  const [rollNumber, setRollNumber] = useState("");
  const [prn, setPrn] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "institution") {
        await apiFetch("/api/onboarding/register-institution", {
          method: "POST",
          onWakingUp: setWakingUp,
          body: JSON.stringify({
            institutionName,
            institutionCode,
            address: address || undefined,
            fullName,
            email,
            phone: phone || undefined,
            password,
          }),
        });
      } else if (mode === "staff") {
        await apiFetch("/api/onboarding/join-staff", {
          method: "POST",
          onWakingUp: setWakingUp,
          body: JSON.stringify({
            inviteCode,
            fullName,
            email,
            phone: phone || undefined,
            employeeId: employeeId || undefined,
            password,
          }),
        });
      } else {
        await apiFetch("/api/onboarding/join-student", {
          method: "POST",
          onWakingUp: setWakingUp,
          body: JSON.stringify({
            classroomCode,
            fullName,
            email,
            rollNumber,
            prn: prn || undefined,
            phone: phone || undefined,
            password,
          }),
        });
      }

      const supabase = createClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInErr) {
        toast({ title: "Account created! Please sign in.", tone: "success" });
        router.push("/sign-in");
        return;
      }

      if (mode === "institution") {
        toast({ title: "Institution registered", tone: "success" });
        router.push("/admin/dashboard");
      } else {
        toast({ title: "Request submitted for approval", tone: "info" });
        router.push("/pending-review");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-foreground">
        Get started with Classefy
      </h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Create an institution or apply to join an existing college with an invite or class code.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-lg border border-border bg-muted/50 p-1 text-[11px] font-medium">
        <button
          type="button"
          onClick={() => setMode("institution")}
          className={cn(
            "flex items-center justify-center gap-1 rounded-md py-1.5 transition-colors",
            mode === "institution" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Building2 className="size-3.5" />
          Institution
        </button>
        <button
          type="button"
          onClick={() => setMode("staff")}
          className={cn(
            "flex items-center justify-center gap-1 rounded-md py-1.5 transition-colors",
            mode === "staff" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <KeyRound className="size-3.5" />
          Teacher/Peon
        </button>
        <button
          type="button"
          onClick={() => setMode("student")}
          className={cn(
            "flex items-center justify-center gap-1 rounded-md py-1.5 transition-colors",
            mode === "student" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <GraduationCap className="size-3.5" />
          Student
        </button>
      </div>

      <div className="mt-4">
        <WakingUpBanner visible={wakingUp} />
      </div>

      {error && (
        <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#DC5353]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
        {mode === "institution" && (
          <>
            <div>
              <label className="mb-1 block font-medium">College / Institution Name *</label>
              <input
                required
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="e.g. Pune Institute of Engineering"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-medium">Short Code *</label>
                <input
                  required
                  value={institutionCode}
                  onChange={(e) => setInstitutionCode(e.target.value.toUpperCase())}
                  placeholder="PIE-2026"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">City / Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Pune, India"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
            </div>
          </>
        )}

        {mode === "staff" && (
          <>
            <div>
              <label className="mb-1 block font-medium">Staff Invite Code *</label>
              <input
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="TCH-XXXX or STF-XXXX"
                className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm uppercase tracking-wider"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Ask your Institution Admin to generate a <code className="font-mono">TCH-</code> or <code className="font-mono">STF-</code> invite code in Users &amp; Roles (not the Institution Short Code).
              </p>
            </div>
            <div>
              <label className="mb-1 block font-medium">Employee / Staff ID (optional)</label>
              <input
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="e.g. FAC-1042"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
          </>
        )}

        {mode === "student" && (
          <>
            <div>
              <label className="mb-1 block font-medium">Classroom Join Code *</label>
              <input
                required
                value={classroomCode}
                onChange={(e) => setClassroomCode(e.target.value.toUpperCase())}
                placeholder="e.g. 52E54C1D"
                className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm uppercase tracking-wider"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-medium">Roll Number *</label>
                <input
                  required
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. 24"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">PRN (optional)</label>
                <input
                  value={prn}
                  onChange={(e) => setPrn(e.target.value)}
                  placeholder="e.g. 72210452K"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
            </div>
          </>
        )}

        <div>
          <label className="mb-1 block font-medium">Full Name *</label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block font-medium">Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Phone (optional)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98..."
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block font-medium">Password (min 8 characters) *</label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {mode === "institution"
            ? "Create Institution & Admin Account"
            : mode === "staff"
            ? "Submit Staff Request"
            : "Submit Student Request"}
        </Button>
      </form>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-xs text-muted-foreground">Loading...</div>}>
      <SignUpInner />
    </Suspense>
  );
}
