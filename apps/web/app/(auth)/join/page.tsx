"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";

function JoinInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const inviteParam = searchParams.get("invite") ?? "";
  const codeParam = searchParams.get("code") ?? "";
  const [classroomCode, setClassroomCode] = useState(codeParam);
  const [checking, setChecking] = useState(true);
  const [signedInStudent, setSignedInStudent] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (inviteParam) {
      router.replace(`/sign-up?mode=staff&invite=${encodeURIComponent(inviteParam)}`);
      return;
    }

    async function checkAuth() {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        if (codeParam) {
          router.replace(`/sign-up?mode=student&code=${encodeURIComponent(codeParam)}`);
          return;
        }
        setChecking(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      if (profile?.role === "student") {
        setSignedInStudent(true);
      }
      setChecking(false);
    }

    void checkAuth();
  }, [inviteParam, codeParam, router]);

  const handleJoinClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setJoining(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Please sign in first.");

      const res = await apiFetch<{ classroomName: string }>("/api/classrooms/join", {
        method: "POST",
        token,
        body: JSON.stringify({ classroomCode }),
      });

      toast({ title: `Joined ${res.classroomName}`, tone: "success" });
      router.push("/student/classrooms");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join classroom");
    } finally {
      setJoining(false);
    }
  };

  if (checking) {
    return (
      <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin" />
        Checking invite...
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Join with a Code</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        {signedInStudent
          ? "Enter a classroom join code from your institution to enroll."
          : "Use an institution invite code (Teacher/Staff) or classroom code (Student)."}
      </p>

      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#DC5353]">
          {error}
        </div>
      )}

      {signedInStudent ? (
        <form onSubmit={handleJoinClassroom} className="mt-5 space-y-4">
          <input
            required
            value={classroomCode}
            onChange={(e) => setClassroomCode(e.target.value.toUpperCase())}
            placeholder="Classroom Join Code"
            className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm uppercase tracking-wider"
          />
          <Button type="submit" className="w-full" disabled={joining}>
            {joining && <Loader2 className="size-4 animate-spin" />}
            Join Classroom
          </Button>
        </form>
      ) : (
        <div className="mt-5 space-y-2.5">
          <Link href="/sign-up?mode=staff" className="block">
            <Button variant="outline" className="w-full justify-start">
              <KeyRound className="size-4" />
              I have a Teacher / Staff Invite Code
            </Button>
          </Link>
          <Link href="/sign-up?mode=student" className="block">
            <Button className="w-full justify-start">
              <KeyRound className="size-4" />
              I have a Student Classroom Code
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-xs text-muted-foreground">Loading...</div>}>
      <JoinInner />
    </Suspense>
  );
}
