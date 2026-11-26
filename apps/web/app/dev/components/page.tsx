"use client";

import { useState } from "react";
import { BookOpen, Users, Video, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { Tabs } from "@/components/shared/tabs";
import { ConfirmDialog } from "@/components/shared/dialog";
import { SearchableSelect, MultiSelectSearch } from "@/components/shared/searchable-select";
import { FileUpload } from "@/components/shared/file-upload";
import { VideoPreview } from "@/components/shared/video-preview";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { EmptyState, ErrorState, SkeletonCard, WakingUpBanner } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";

interface DemoRow {
  id: string;
  title: string;
  classroom: string;
  status: string;
}

const demoRows: DemoRow[] = [
  { id: "1", title: "Data Structures — Trees & Graphs", classroom: "SY-Comp-A", status: "published" },
  { id: "2", title: "Operating Systems — Deadlocks", classroom: "SY-Comp-B", status: "in_review" },
  { id: "3", title: "Database Systems — Normalization", classroom: "TY-Comp-A", status: "rejected" },
];

const columns: ColumnDef<DemoRow>[] = [
  { key: "title", header: "Lecture", sortable: true, sortValue: (r) => r.title, cell: (r) => <span className="font-medium">{r.title}</span> },
  { key: "classroom", header: "Classroom", sortable: true, sortValue: (r) => r.classroom, cell: (r) => r.classroom },
  { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
];

export default function ComponentsShowcasePage() {
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const [multi, setMulti] = useState<string[]>(["t1"]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        title="Classefy Design System"
        description="Reusable UI primitives verified at desktop and 360px mobile viewports."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Components" }]}
        actions={
          <Button
            size="sm"
            onClick={() =>
              toast({ title: "Saved", description: "Design system toast works.", tone: "success" })
            }
          >
            Trigger Toast
          </Button>
        }
      />

      <WakingUpBanner visible />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Classrooms" value={18} subtitle="Active this semester" icon={<BookOpen className="size-5" />} />
        <MetricCard title="Students" value="1,240" trend={{ label: "+4.2%", positive: true }} subtitle="Enrolled" icon={<Users className="size-5" />} />
        <MetricCard title="Recordings" value={342} subtitle="84% published" icon={<Video className="size-5" />} />
        <MetricCard title="Attendance" value="91.4%" trend={{ label: "Normal", positive: true }} icon={<CheckCircle2 className="size-5" />} />
      </div>

      <div className="mt-8 space-y-6">
        <Tabs
          tabs={[
            { id: "overview", label: "Table & Badges", count: 3 },
            { id: "inputs", label: "Selects & Upload" },
            { id: "states", label: "States & Media" },
          ]}
          activeTab={tab}
          onChange={setTab}
        />

        {tab === "overview" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <StatusBadge status="draft" />
              <StatusBadge status="uploading" />
              <StatusBadge status="sent_to_teachers" />
              <StatusBadge status="in_review" />
              <StatusBadge status="published" />
              <StatusBadge status="reupload_requested" />
              <StatusBadge status="rejected" />
            </div>
            <DataTable
              data={demoRows}
              columns={columns}
              rowKey={(r) => r.id}
              searchFilter={(r, q) =>
                r.title.toLowerCase().includes(q) || r.classroom.toLowerCase().includes(q)
              }
            />
          </div>
        )}

        {tab === "inputs" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4 rounded-lg border border-border bg-card p-5">
              <h3 className="text-sm font-semibold">Searchable & Multi Select</h3>
              <SearchableSelect
                value={selected}
                onChange={setSelected}
                options={[
                  { value: "c1", label: "FY-Comp-A", subtitle: "Computer Engineering · Sem 1" },
                  { value: "c2", label: "SY-Comp-B", subtitle: "Computer Engineering · Sem 3" },
                ]}
              />
              <MultiSelectSearch
                values={multi}
                onChange={setMulti}
                options={[
                  { value: "t1", label: "Prof. Mehta", subtitle: "Data Structures · GFM" },
                  { value: "t2", label: "Prof. Khan", subtitle: "Data Structures" },
                ]}
              />
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                Open Confirm Dialog
              </Button>
            </div>
            <div className="rounded-lg border border-border bg-card p-5">
              <h3 className="mb-3 text-sm font-semibold">Resumable File Upload</h3>
              <FileUpload
                status="uploading"
                progress={62}
                selectedFileName="lecture-cs201-2026-11-25.mp4"
                onSelectFile={() => {}}
                onAbort={() => {}}
              />
            </div>
          </div>
        )}

        {tab === "states" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <SkeletonCard />
              <EmptyState title="No recordings yet" description="Uploaded lectures will appear here." />
              <ErrorState message="Could not reach the backend API." onRetry={() => {}} />
            </div>
            <div className="space-y-4">
              <VideoPreview title="Sample Lecture Player" />
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="mb-3 text-sm font-semibold">Activity Feed</h3>
                <ActivityFeed
                  items={[
                    { id: "a1", title: "Published lecture to SY-Comp-A", actor: "Prof. Mehta", timestamp: "5 mins ago" },
                    { id: "a2", title: "Uploaded raw lecture (1.2 GB)", actor: "Ramesh (Peon)", timestamp: "20 mins ago" },
                  ]}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onConfirm={() => {
          setDialogOpen(false);
          toast({ title: "Confirmed", tone: "info" });
        }}
        title="Confirm action"
        description="Are you sure you want to proceed?"
      />
    </div>
  );
}
