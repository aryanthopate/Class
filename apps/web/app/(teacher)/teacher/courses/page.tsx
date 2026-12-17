"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookMarked, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherCoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState<Array<{ id: string; title: string; classroom: string; status: string }>>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [classroomId, setClassroomId] = useState("");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: list }, { data: cls }] = await Promise.all([
      supabase
        .from("courses")
        .select("id, title, status, classrooms(name)")
        .eq("created_by", userData.user.id)
        .order("created_at", { ascending: false }),
      supabase.from("classrooms").select("id, name").order("name"),
    ]);

    setClassrooms(cls ?? []);
    if (!classroomId && cls?.[0]) setClassroomId(cls[0].id);

    setCourses(
      (list ?? []).map((c) => {
        const cr = Array.isArray(c.classrooms) ? c.classrooms[0] : c.classrooms;
        return {
          id: c.id,
          title: c.title,
          classroom: cr?.name ?? "Independent",
          status: c.status,
        };
      })
    );
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    if (!title.trim()) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    const { error } = await supabase.from("courses").insert({
      institution_id: prof.institution_id,
      classroom_id: classroomId || null,
      created_by: userData.user.id,
      title: title.trim(),
      description: description.trim() || null,
      status: "published",
    });

    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    setDescription("");
    toast({ title: "Course created", tone: "success" });
    void load();
  };

  const handleDelete = async (id: string, courseTitle: string) => {
    const supabase = createClient();
    const { error } = await supabase.from("courses").delete().eq("id", id);
    if (error) {
      toast({ title: "Delete failed", description: error.message, tone: "error" });
      return;
    }
    setCourses((prev) => prev.filter((c) => c.id !== id));
    toast({ title: "Course deleted", description: courseTitle, tone: "info" });
  };

  return (
    <div>
      <PageHeader
        title="Courses"
        description="Optional structured courses (Course → Unit → Chapter → Lesson). Classrooms work with or without courses."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Courses" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Course
          </Button>
        }
      />

      {courses.length === 0 ? (
        <EmptyState title="No courses created yet" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courses.map((c) => (
            <div key={c.id} className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <BookMarked className="size-4 shrink-0 text-primary" />
                    <h3 className="truncate text-sm font-semibold">{c.title}</h3>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{c.classroom}</p>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <Link href={`/teacher/courses/${c.id}`}>
                  <Button size="xs" variant="outline">
                    Manage Curriculum
                    <ArrowRight className="size-3.5" />
                  </Button>
                </Link>
                <Button
                  size="xs"
                  variant="ghost"
                  className="text-[#DC5353] hover:text-[#DC5353]"
                  onClick={() => void handleDelete(c.id, c.title)}
                  title="Delete course"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create Course"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleCreate()}>Create</Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Course Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Classroom (optional)</label>
            <select value={classroomId} onChange={(e) => setClassroomId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              <option value="">Independent Course</option>
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Description</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
