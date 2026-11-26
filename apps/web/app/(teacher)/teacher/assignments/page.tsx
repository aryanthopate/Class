"use client";

import { useEffect, useState } from "react";
import { FileText, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherAssignmentsPage() {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState<Array<{ id: string; title: string; classroom: string; due: string; published: boolean }>>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [classroomId, setClassroomId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState("");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: list }, { data: sa }] = await Promise.all([
      supabase
        .from("assignments")
        .select("id, title, due_at, is_published, classrooms(name)")
        .eq("created_by", userData.user.id)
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

    setAssignments(
      (list ?? []).map((a) => {
        const c = Array.isArray(a.classrooms) ? a.classrooms[0] : a.classrooms;
        return {
          id: a.id,
          title: a.title,
          classroom: c?.name ?? "—",
          due: a.due_at ? a.due_at.slice(0, 10) : "No due date",
          published: a.is_published,
        };
      })
    );
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    if (!title.trim() || !classroomId) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    const { error } = await supabase.from("assignments").insert({
      institution_id: prof.institution_id,
      classroom_id: classroomId,
      created_by: userData.user.id,
      title: title.trim(),
      instructions: instructions.trim() || null,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
      is_published: true,
    });
    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    setInstructions("");
    toast({ title: "Assignment published", tone: "success" });
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Assignments"
        description="Create assignments, review student submissions, grade, and return feedback."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Assignments" }]}
        actions={
          <Button size="sm" disabled={classrooms.length === 0} onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Assignment
          </Button>
        }
      />

      {assignments.length === 0 ? (
        <EmptyState title="No assignments yet" />
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center gap-3">
                <FileText className="size-4 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">{a.title}</p>
                  <p className="text-muted-foreground">{a.classroom} · Due {a.due}</p>
                </div>
              </div>
              <StatusBadge status={a.published ? "published" : "draft"} />
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Assignment"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleCreate()}>Publish</Button>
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
            <label className="mb-1 block font-medium">Due Date</label>
            <input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Instructions</label>
            <textarea rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
