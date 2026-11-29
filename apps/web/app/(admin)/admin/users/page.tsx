"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, School, Trash2, UserPlus, X } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/dialog";
import { MultiSelectSearch } from "@/components/shared/searchable-select";
import { WakingUpBanner } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";
import type { UserRole } from "@classefy/shared";

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  approvalStatus: string;
  employeeId: string | null;
  rollNumber: string | null;
  prn: string | null;
}

interface InviteRow {
  id: string;
  code: string;
  role: "teacher" | "peon";
  max_uses: number;
  uses_count: number;
  expires_at: string;
}

export default function AdminUsersPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [staffOnboardingEnabled, setStaffOnboardingEnabled] = useState(true);

  const [open, setOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [assignTeacher, setAssignTeacher] = useState<UserRow | null>(null);
  const [assignedClassroomIds, setAssignedClassroomIds] = useState<string[]>([]);
  const [wakingUp, setWakingUp] = useState(false);
  const [creating, setCreating] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("teacher");
  const [createError, setCreateError] = useState<string | null>(null);

  const [inviteRole, setInviteRole] = useState<"teacher" | "peon">("teacher");
  const [maxUses, setMaxUses] = useState("25");
  const [expiresInDays, setExpiresInDays] = useState("14");

  const loadData = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    const [{ data: inst }, { data: profs }, { data: invs }, { data: cls }] = await Promise.all([
      supabase.from("institutions").select("staff_onboarding_enabled").limit(1).maybeSingle(),
      supabase
        .from("profiles")
        .select("id, full_name, email, role, approval_status, employee_id, roll_number, prn")
        .order("created_at", { ascending: false }),
      supabase
        .from("institution_invites")
        .select("id, code, role, max_uses, uses_count, expires_at")
        .order("created_at", { ascending: false })
        .limit(10),
      supabase.from("classrooms").select("id, name").order("name"),
    ]);

    if (inst) setStaffOnboardingEnabled(inst.staff_onboarding_enabled);
    setClassrooms(cls ?? []);
    setInvites((invs ?? []) as InviteRow[]);
    setUsers(
      (profs ?? []).map((p) => ({
        id: p.id,
        fullName: p.full_name,
        email: p.email,
        role: p.role as UserRole,
        approvalStatus: p.approval_status,
        employeeId: p.employee_id,
        rollNumber: p.roll_number,
        prn: p.prn,
      }))
    );
  };

  useEffect(() => {
    void loadData();
  }, []);

  const getToken = async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Sign in as Admin first.");
    return token;
  };

  const toggleOnboarding = async () => {
    try {
      const token = await getToken();
      const next = !staffOnboardingEnabled;
      await apiFetch("/api/admin/onboarding-toggle", {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({ enabled: next }),
      });
      setStaffOnboardingEnabled(next);
      toast({
        title: `Staff onboarding turned ${next ? "ON" : "OFF"}`,
        tone: next ? "success" : "info",
      });
    } catch (err) {
      toast({ title: "Toggle failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const reviewUser = async (userId: string, action: "approve" | "reject" | "delete") => {
    try {
      const token = await getToken();
      await apiFetch(`/api/admin/users/${userId}/review`, {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({ action }),
      });
      toast({ title: `User ${action}d`, tone: action === "approve" ? "success" : "info" });
      await loadData();
    } catch (err) {
      toast({ title: "Action failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const openAssignClassrooms = async (teacher: UserRow) => {
    setAssignTeacher(teacher);
    const supabase = createClient();
    const { data } = await supabase
      .from("classroom_teachers")
      .select("classroom_id")
      .eq("teacher_id", teacher.id);
    setAssignedClassroomIds((data ?? []).map((r) => r.classroom_id));
  };

  const saveTeacherClassrooms = async () => {
    if (!assignTeacher) return;
    try {
      const token = await getToken();
      await apiFetch(`/api/admin/teachers/${assignTeacher.id}/classrooms`, {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({ classroomIds: assignedClassroomIds }),
      });
      toast({ title: `Updated classrooms for ${assignTeacher.fullName}`, tone: "success" });
      setAssignTeacher(null);
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const handleCreate = async () => {
    setCreateError(null);
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    if (trimmedName.length < 2) {
      setCreateError("Full name must be at least 2 characters.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setCreateError("Enter a valid email address.");
      return;
    }
    if (trimmedPassword.length > 0 && trimmedPassword.length < 8) {
      setCreateError("Password must be at least 8 characters (or leave blank to auto-generate).");
      return;
    }

    setCreating(true);
    try {
      const token = await getToken();
      await apiFetch("/api/admin/users", {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          role,
          password: trimmedPassword || undefined,
        }),
      });
      setOpen(false);
      setFullName("");
      setEmail("");
      setPassword("");
      setCreateError(null);
      toast({ title: "User created", tone: "success" });
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error";
      setCreateError(msg);
      toast({ title: "Failed", description: msg, tone: "error" });
    } finally {
      setCreating(false);
    }
  };

  const handleGenerateInvite = async () => {
    setCreating(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{ invite: InviteRow }>("/api/admin/invites", {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({
          role: inviteRole,
          maxUses: Number(maxUses) || 25,
          expiresInDays: Number(expiresInDays) || 14,
        }),
      });
      setInvites((prev) => [res.invite, ...prev]);
      setInviteOpen(false);
      toast({ title: `Invite code ${res.invite.code} created`, tone: "success" });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    } finally {
      setCreating(false);
    }
  };

  const pendingUsers = users.filter((u) => u.approvalStatus === "pending");
  const activeUsers = users.filter((u) => u.approvalStatus !== "pending");

  const columns: ColumnDef<UserRow>[] = [
    {
      key: "fullName",
      header: "Name",
      sortable: true,
      sortValue: (r) => r.fullName,
      cell: (r) => (
        <div>
          <span className="font-medium">{r.fullName}</span>
          {(r.rollNumber || r.employeeId) && (
            <span className="block text-[11px] text-muted-foreground">
              {r.rollNumber ? `Roll: ${r.rollNumber}${r.prn ? ` · PRN: ${r.prn}` : ""}` : `ID: ${r.employeeId}`}
            </span>
          )}
        </div>
      ),
    },
    { key: "email", header: "Email", cell: (r) => r.email },
    { key: "role", header: "Role", cell: (r) => <StatusBadge tone="indigo" label={r.role} /> },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.approvalStatus} /> },
    {
      key: "actions",
      header: "",
      cell: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          {r.role === "teacher" && (
            <Button variant="outline" size="xs" onClick={() => void openAssignClassrooms(r)}>
              <School className="size-3" />
              Classes
            </Button>
          )}
          {r.role !== "admin" && (
            <Button variant="ghost" size="xs" onClick={() => void reviewUser(r.id, "delete")} title="Delete user">
              <Trash2 className="size-3.5 text-[#DC5353]" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users, Approvals & Staff Invites"
        description="Toggle teacher/peon onboarding, approve pending accounts, and assign teachers to multiple classrooms."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Users" }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant={staffOnboardingEnabled ? "default" : "outline"}
              size="sm"
              onClick={() => void toggleOnboarding()}
            >
              Staff Onboarding: {staffOnboardingEnabled ? "ON" : "OFF"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
              <KeyRound className="size-4" />
              Invite Link
            </Button>
            <Button size="sm" onClick={() => setOpen(true)}>
              <UserPlus className="size-4" />
              Create User
            </Button>
          </div>
        }
      />

      <WakingUpBanner visible={wakingUp} />

      {pendingUsers.length > 0 && (
        <section className="mb-6 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-900">
            Pending Account Reviews ({pendingUsers.length})
          </h2>
          <div className="space-y-2">
            {pendingUsers.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-card p-3 text-xs">
                <div>
                  <span className="font-semibold text-foreground">{u.fullName}</span>{" "}
                  <StatusBadge tone="indigo" label={u.role} />
                  <p className="mt-0.5 text-muted-foreground">
                    {u.email}
                    {u.employeeId ? ` · ID: ${u.employeeId}` : ""}
                    {u.rollNumber ? ` · Roll: ${u.rollNumber}` : ""}
                    {u.prn ? ` · PRN: ${u.prn}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="xs" onClick={() => void reviewUser(u.id, "approve")}>
                    <Check className="size-3.5" />
                    Approve
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => void reviewUser(u.id, "reject")}>
                    <X className="size-3.5" />
                    Reject
                  </Button>
                  <Button variant="destructive" size="xs" onClick={() => void reviewUser(u.id, "delete")}>
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {invites.length > 0 && (
        <section className="mb-6 rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Staff Invite Codes (Teacher &amp; Peon)
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {invites.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between rounded-md border border-border p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-foreground">{inv.code}</span>
                    <StatusBadge tone="indigo" label={inv.role} />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Uses: {inv.uses_count}/{inv.max_uses} · Exp {inv.expires_at.slice(0, 10)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    const url = `${window.location.origin}/join?invite=${inv.code}`;
                    void navigator.clipboard.writeText(url);
                    toast({ title: "Invite link copied", description: url, tone: "info" });
                  }}
                >
                  <Copy className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <DataTable
        data={activeUsers}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No users found"
        searchFilter={(r, q) =>
          r.fullName.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.role.toLowerCase().includes(q)
        }
      />

      <Modal
        open={Boolean(assignTeacher)}
        onClose={() => setAssignTeacher(null)}
        title={`Assign Classrooms · ${assignTeacher?.fullName ?? ""}`}
        description="A teacher can be assigned to multiple classrooms."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setAssignTeacher(null)}>Cancel</Button>
            <Button size="sm" onClick={() => void saveTeacherClassrooms()}>Save Assignments</Button>
          </>
        }
      >
        <MultiSelectSearch
          values={assignedClassroomIds}
          onChange={setAssignedClassroomIds}
          options={classrooms.map((c) => ({ value: c.id, label: c.name }))}
          searchPlaceholder="Filter classrooms..."
        />
      </Modal>

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setCreateError(null);
        }}
        title="Create User"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => { setOpen(false); setCreateError(null); }}>Cancel</Button>
            <Button size="sm" disabled={creating} onClick={() => void handleCreate()}>
              {creating ? "Creating..." : "Create User"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {createError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-[#DC5353]">
              {createError}
            </div>
          )}
          <div>
            <label className="mb-1 block font-medium">Full Name *</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Email *</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Temporary Password</label>
            <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 characters (or leave blank)" className="h-9 w-full rounded-md border border-input bg-background px-3" />
            <p className="mt-1 text-[11px] text-muted-foreground">Leave blank to auto-generate, or enter at least 8 characters.</p>
          </div>
          <div>
            <label className="mb-1 block font-medium">Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              <option value="teacher">Teacher</option>
              <option value="peon">Peon / Recording Staff</option>
              <option value="student">Student</option>
              <option value="admin">Institution Admin</option>
            </select>
          </div>
        </div>
      </Modal>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Generate Staff Invite Link"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={creating} onClick={() => void handleGenerateInvite()}>
              Generate Invite
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Role</label>
            <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as "teacher" | "peon")} className="h-9 w-full rounded-md border border-input bg-background px-3">
              <option value="teacher">Teacher</option>
              <option value="peon">Peon / Recording Staff</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-medium">Max Uses</label>
              <input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Expires (days)</label>
              <input type="number" value={expiresInDays} onChange={(e) => setExpiresInDays(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
