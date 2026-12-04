"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs } from "@/components/shared/tabs";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface InboxItem {
  id: string;
  assignmentId: string;
  title: string;
  classroom: string;
  subject: string;
  date: string;
  status: string;
}

const INBOX_TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "New" },
  { id: "accepted", label: "Accepted" },
  { id: "in_review", label: "In Review" },
  { id: "editing", label: "Editing" },
  { id: "ready_to_publish", label: "Ready" },
  { id: "published", label: "Published" },
  { id: "rejected", label: "Rejected" },
];

export default function TeacherInboxPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState("all");
  const [items, setItems] = useState<InboxItem[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const { data } = await supabase
        .from("recording_assignments")
        .select(
          "id, status, recording_id, recordings(id, title, lecture_date, classrooms(name), subjects(code))"
        )
        .eq("teacher_id", userData.user.id)
        .order("created_at", { ascending: false });

      const mapped: InboxItem[] = (data ?? []).map((row) => {
        const rec = Array.isArray(row.recordings) ? row.recordings[0] : row.recordings;
        const clsRaw = rec && Array.isArray(rec.classrooms) ? rec.classrooms[0] : rec?.classrooms;
        const cls = Array.isArray(clsRaw) ? clsRaw[0] : clsRaw;
        const subRaw = rec && Array.isArray(rec.subjects) ? rec.subjects[0] : rec?.subjects;
        const sub = Array.isArray(subRaw) ? subRaw[0] : subRaw;
        return {
          id: row.recording_id,
          assignmentId: row.id,
          title: rec?.title ?? "Untitled Lecture",
          classroom: cls?.name ?? "—",
          subject: sub?.code ?? "—",
          date: rec?.lecture_date ?? "—",
          status: row.status,
        };
      });
      setItems(mapped);
    }
    void load();
  }, []);

  const handleDelete = async (recordingId: string, assignmentId: string, title: string) => {
    if (deletingId) return;
    setDeletingId(assignmentId);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      await apiFetch(`/api/recordings/${recordingId}`, { method: "DELETE", token });
      setItems((prev) => prev.filter((i) => i.assignmentId !== assignmentId));
      toast({ title: "Recording removed", description: title, tone: "info" });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete recording",
        tone: "error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filtered =
    tab === "all" ? items : items.filter((i) => i.status === tab);

  return (
    <div>
      <PageHeader
        title="Incoming Recordings"
        description="Preview recordings before accepting. Your editing drafts are isolated from other teachers."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Incoming Recordings" }]}
      />

      <Tabs tabs={INBOX_TABS} activeTab={tab} onChange={setTab} className="mb-6" />

      {filtered.length === 0 ? (
        <EmptyState
          title="No recordings in this tab"
          description="Recordings routed to you by recording staff will appear here."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.assignmentId}
              className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                  <StatusBadge status={item.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.classroom} · {item.subject} · {item.date}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link href={`/teacher/inbox/${item.id}`}>
                  <Button variant="outline" size="sm">Preview &amp; Review</Button>
                </Link>
                {(item.status === "accepted" || item.status === "editing" || item.status === "ready_to_publish") && (
                  <Link href={`/teacher/studio/${item.assignmentId}`}>
                    <Button size="sm">Open Studio</Button>
                  </Link>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={deletingId === item.assignmentId}
                  onClick={() => void handleDelete(item.id, item.assignmentId, item.title)}
                  className="text-[#DC5353] hover:text-[#DC5353]"
                  title="Delete recording"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
