"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/dialog";
import { EmptyState } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface AcademicYearRow {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
}

export default function AdminAcademicYearsPage() {
  const { toast } = useToast();
  const [years, setYears] = useState<AcademicYearRow[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("2026-27");
  const [startDate, setStartDate] = useState("2026-07-01");
  const [endDate, setEndDate] = useState("2027-05-31");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("academic_years")
      .select("id, name, start_date, end_date, is_current")
      .order("start_date", { ascending: false });
    setYears(data ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    if (saving || !name.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
      if (!prof) return;

      const { error } = await supabase.from("academic_years").insert({
        institution_id: prof.institution_id,
        name: name.trim(),
        start_date: startDate,
        end_date: endDate,
        is_current: years.length === 0,
      });
      if (error) {
        toast({ title: "Failed", description: error.message, tone: "error" });
        return;
      }
      setOpen(false);
      toast({ title: "Academic year created", tone: "success" });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Academic Years & Semesters"
        description="Define active academic terms and semester boundaries."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Academic Years" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Academic Year
          </Button>
        }
      />

      {years.length === 0 ? (
        <EmptyState title="No academic years yet" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {years.map((y) => (
            <div key={y.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{y.name}</h3>
                <StatusBadge status={y.is_current ? "active" : "inactive"} label={y.is_current ? "Current" : "Archived"} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {y.start_date} → {y.end_date}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Academic Year"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={saving || !name.trim()} onClick={() => void handleCreate()}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-medium">Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
            </div>
            <div>
              <label className="mb-1 block font-medium">End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
