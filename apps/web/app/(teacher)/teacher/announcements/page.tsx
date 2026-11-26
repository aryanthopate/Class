"use client";

import { useEffect, useState } from "react";
import { Megaphone, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherAnnouncementsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Array<{ id: string; title: string; body: string; classroom: string; priority: string; date: string }>>([]);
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

    const [{ data: anns }, { data: sa }] = await Promise.all([
      supabase
        .from("announcements")
        .select("id, title, body, priority, created_at, classrooms(name)")
        .eq("author_id", userData.user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("subject_assignments")
        .select("classroom_id, classrooms(id, name)")
        .eq("teacher_id", userData.user.id),
    ]);

    const clsList: Array<{ id: string; name: string }> = [];
    const seen = new Set<string>();
    for (const row of sa ?? []) {
      const c = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
      if (c && !seen.has(c.id)) {
        seen.add(c.id);
        clsList.push({ id: c.id, name: c.name });
      }
    }
    setClassrooms(clsList);
    if (!classroomId && clsList[0]) setClassroomId(clsList[0].id);

    setItems(
      (anns ?? []).map((a) => {
        const c = Array.isArray(a.classrooms) ? a.classrooms[0] : a.classrooms;
        return {
          id: a.id,
          title: a.title,
          body: a.body,
          classroom: c?.name ?? "Institution",
          priority: a.priority,
          date: a.created_at.slice(0, 10),
        };
      })
    );
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePublish = async () => {
    if (!title.trim() || !body.trim() || !classroomId) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    const { error } = await supabase.from("announcements").insert({
      institution_id: prof.institution_id,
      author_id: userData.user.id,
      scope: "class",
      classroom_id: classroomId,
      title: title.trim(),
      body: body.trim(),
      priority: "normal",
      status: "published",
    });

    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    setBody("");
    toast({ title: "Announcement published", tone: "success" });
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Announcements"
        description="Publish announcements to your authorized classrooms."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Announcements" }]}
        actions={
          <Button size="sm" disabled={classrooms.length === 0} onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Announcement
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState title="No announcements published yet" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="size-4 text-primary" />
                  <span className="font-semibold text-sm">{a.title}</span>
                </div>
                <StatusBadge status={a.priority} />
              </div>
              <p className="mt-1.5 text-muted-foreground">{a.body}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">{a.classroom} · {a.date}</p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Classroom Announcement"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handlePublish()}>Publish</Button>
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
            <label className="mb-1 block font-medium">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Message</label>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
