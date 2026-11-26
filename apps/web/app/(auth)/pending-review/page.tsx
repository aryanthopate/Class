"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogOut, RefreshCw, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@classefy/shared";

const ROLE_HOME: Record<UserRole, string> = {
  admin: "/admin/dashboard",
  teacher: "/teacher/dashboard",
  peon: "/peon/dashboard",
  student: "/student/dashboard",
};

export default function PendingReviewPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"pending" | "rejected" | "loading">("loading");
  const [role, setRole] = useState<UserRole>("student");
  const [fullName, setFullName] = useState("");

  const checkStatus = async () => {
    setStatus("loading");
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      router.push("/sign-in");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role, approval_status, is_active")
      .eq("id", userData.user.id)
      .single();

    if (!profile) {
      setStatus("pending");
      return;
    }

    setFullName(profile.full_name);
    setRole(profile.role as UserRole);

    if (profile.approval_status === "approved" && profile.is_active) {
      router.push(ROLE_HOME[profile.role as UserRole]);
      router.refresh();
      return;
    }

    setStatus(profile.approval_status === "rejected" ? "rejected" : "pending");
  };

  useEffect(() => {
    void checkStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/sign-in");
    router.refresh();
  };

  const approverLabel =
    role === "student" ? "your Class Admin (GFM) or Institution Admin" : "your Institution Admin";

  return (
    <div className="text-center space-y-4">
      {status === "rejected" ? (
        <>
          <XCircle className="mx-auto size-10 text-[#DC5353]" />
          <h1 className="text-lg font-semibold text-foreground">Account Not Approved</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Hi {fullName || "there"}, your onboarding request was declined by {approverLabel}.
            Contact your institution if you believe this is a mistake.
          </p>
        </>
      ) : (
        <>
          <Clock className="mx-auto size-10 text-[#E9A23B]" />
          <h1 className="text-lg font-semibold text-foreground">Account Review in Progress</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Hi <strong>{fullName || "there"}</strong>, your <strong>{role}</strong> account is
            waiting for approval from {approverLabel}. Once approved, you will get full access to
            your workspace.
          </p>
        </>
      )}

      <div className="flex items-center justify-center gap-2 pt-2">
        <Button variant="outline" size="sm" onClick={() => void checkStatus()}>
          <RefreshCw className="size-3.5" />
          Check Status
        </Button>
        <Button variant="ghost" size="sm" onClick={() => void handleSignOut()}>
          <LogOut className="size-3.5" />
          Sign out
        </Button>
      </div>
    </div>
  );
}
