"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Layers, School, Users, Video } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { DonutPieChart, type PieSlice } from "@/components/shared/analytics-charts";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function AdminDashboardPage() {
  const [counts, setCounts] = useState({ departments: 0, classrooms: 0, users: 0, recordings: 0 });
  const [institutionName, setInstitutionName] = useState("Institution Admin Dashboard");
  const [roleSlices, setRoleSlices] = useState<PieSlice[]>([]);
  const [recSlices, setRecSlices] = useState<PieSlice[]>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const [{ data: inst }, depts, cls, profs, recs] = await Promise.all([
        supabase.from("institutions").select("name").limit(1).maybeSingle(),
        supabase.from("departments").select("id", { count: "exact", head: true }),
        supabase.from("classrooms").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("role"),
        supabase.from("recordings").select("status"),
      ]);
      if (inst?.name) setInstitutionName(inst.name);
      const profList = profs.data ?? [];
      const recList = recs.data ?? [];

      setCounts({
        departments: depts.count ?? 0,
        classrooms: cls.count ?? 0,
        users: profList.length,
        recordings: recList.length,
      });

      const roleCount = { student: 0, teacher: 0, peon: 0, admin: 0 };
      for (const p of profList) {
        if (p.role in roleCount) roleCount[p.role as keyof typeof roleCount] += 1;
      }
      setRoleSlices([
        { label: "Students", value: roleCount.student, color: "#2563EB" },
        { label: "Teachers & GFMs", value: roleCount.teacher, color: "#16A36A" },
        { label: "Peons / Staff", value: roleCount.peon, color: "#D97706" },
        { label: "Admins", value: roleCount.admin, color: "#7C3AED" },
      ]);

      const published = recList.filter((r) => r.status === "published").length;
      const accepted = recList.filter((r) => r.status === "accepted" || r.status === "in_review").length;
      const pending = recList.length - published - accepted;
      setRecSlices([
        { label: "Published", value: published, color: "#16A36A" },
        { label: "In Studio / Accepted", value: accepted, color: "#2563EB" },
        { label: "Pending / Uploading", value: Math.max(0, pending), color: "#D97706" },
      ]);
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title={institutionName}
        description="Manage departments, classrooms, join codes, staff invites, and institution governance."
        breadcrumbs={[{ label: "Admin" }, { label: "Dashboard" }]}
        actions={
          <Link href="/admin/users">
            <Button size="sm">
              <Users className="size-4" />
              Invite Staff &amp; Users
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Departments" value={counts.departments} subtitle="Active units" icon={<Layers className="size-5" />} />
        <MetricCard title="Classrooms" value={counts.classrooms} subtitle="With student join codes" icon={<School className="size-5" />} />
        <MetricCard title="Total Users" value={counts.users} subtitle="Teachers, students, staff" icon={<Users className="size-5" />} />
        <MetricCard title="Recordings" value={counts.recordings} subtitle="Stored in Cloudflare R2" icon={<Video className="size-5" />} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <DonutPieChart
          title="Institution Members by Role"
          subtitle="Active distribution across students, faculty, and recording staff."
          slices={roleSlices}
          centerLabel={String(counts.users)}
          centerSublabel="Total Users"
        />
        <DonutPieChart
          title="Recording Pipeline Health"
          subtitle="Breakdown of captured lectures across upload, studio, and published states."
          slices={recSlices}
          centerLabel={String(counts.recordings)}
          centerSublabel="Recordings"
        />
      </div>

      <section className="mt-6 rounded-lg border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Institution Setup</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "1. Departments", href: "/admin/departments", desc: "Create departments & assign HODs." },
            { title: "2. Classrooms & Codes", href: "/admin/classrooms", desc: "Create divisions, rotate join codes, assign GFM." },
            { title: "3. Invite Teachers & Peons", href: "/admin/users", desc: "Generate invite links for staff." },
            { title: "4. Audit Logs", href: "/admin/audit-logs", desc: "Inspect append-only security events." },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="rounded-lg border border-border p-4 hover:border-primary/50 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Building2 className="size-4 text-primary" />
                {card.title}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{card.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
