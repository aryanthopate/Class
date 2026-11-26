"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function StudentDiscussionsPage() {
  const { toast } = useToast();
  const [threads, setThreads] = useState<Array<{ id: string; title: string; classroom: string; resolved: boolean }>>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [classroomId, setClassroomId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: list }, { data: mems }] = await Promise.all([
      supabase
        .from("discussions")
        .select("id, title, is_resolved, classrooms(name)")
        .order("created_at", { ascending: false }),
      supabase
        .from("classroom_members")
        .select("classroom_id, classrooms(id, name)")
        .eq("student_id", userData.user.id),
    ]);

    const clsList: Array<{ id: string; name: string }> = [];
    for (const m of mems ?? []) {
      const c = Array.isArray(m.classrooms) ? m.classrooms[0] : m.classrooms;
      if (c) clsList.push({ id: c.id, name: c.name });
    }
    setClassrooms(clsList);
    if (!classroomId && clsList[0]) setClassroomId(clsList[0].id);

    setThreads(
      (list ?? []).map((t) => {
        const c = Array.isArray(t.classrooms) ? t.classrooms[0] : t.classrooms;
        return {
          id: t.id,
          title: t.title,
          classroom: c?.name ?? "Classroom",
          resolved: t.is_resolved,
        };
      })
    );
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAsk = async () => {
    if (!title.trim() || !body.trim() || !classroomId) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    const { error } = await supabase.from("discussions").insert({
      institution_id: prof.institution_id,
      classroom_id: classroomId,
      author_id: userData.user.id,
      title: title.trim(),
      body: body.trim(),
    });
    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    setBody("");
    toast({ title: "Doubt posted", tone: "success" });
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Doubts & Discussions"
        description="Ask questions in your enrolled classrooms."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Discussions" }]}
        actions={
          <Button size="sm" disabled={classrooms.length === 0} onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            Ask Doubt
          </Button>
        }
      />

      {threads.length === 0 ? (
        <EmptyState title="No discussion threads yet" />
      ) : (
        <div className="space-y-3">
          {threads.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center gap-3">
                <MessageSquare className="size-4 text-primary" />
                <div>
                  <p className="font-semibold">{t.title}</p>
                  <p className="text-muted-foreground">{t.classroom}</p>
                </div>
              </div>
              <StatusBadge tone={t.resolved ? "success" : "warning"} label={t.resolved ? "Resolved" : "Open"} />
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Ask a Doubt"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleAsk()}>Post Question</Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Classroom</label>
            <select value={classroomId} onChange={(e) => setClassroomId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Question Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Details</label>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
