"use client";

import { useEffect, useState } from "react";
import { FileText, Send } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface StudentAssignmentRow {
  id: string;
  title: string;
  classroom: string;
  due: string;
  submitted: boolean;
  marks: number | null;
}

export default function StudentAssignmentsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<StudentAssignmentRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: assigns }, { data: subs }] = await Promise.all([
      supabase
        .from("assignments")
        .select("id, title, due_at, classrooms(name)")
        .eq("is_published", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("assignment_submissions")
        .select("assignment_id, marks_obtained")
        .eq("student_id", userData.user.id),
    ]);

    const subMap = new Map<string, number | null>();
    for (const s of subs ?? []) subMap.set(s.assignment_id, s.marks_obtained);

    setItems(
      (assigns ?? []).map((a) => {
        const c = Array.isArray(a.classrooms) ? a.classrooms[0] : a.classrooms;
        return {
          id: a.id,
          title: a.title,
          classroom: c?.name ?? "Classroom",
          due: a.due_at ? a.due_at.slice(0, 10) : "No due date",
          submitted: subMap.has(a.id),
          marks: subMap.get(a.id) ?? null,
        };
      })
    );
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSubmit = async () => {
    if (!activeId || !answer.trim()) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    const { error } = await supabase.from("assignment_submissions").upsert(
      {
        institution_id: prof.institution_id,
        assignment_id: activeId,
        student_id: userData.user.id,
        text_answer: answer.trim(),
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "assignment_id,student_id" }
    );
    if (error) {
      toast({ title: "Submit failed", description: error.message, tone: "error" });
      return;
    }
    setActiveId(null);
    setAnswer("");
    toast({ title: "Assignment submitted", tone: "success" });
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Assignments"
        description="Submit text responses and view grading feedback."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Assignments" }]}
      />

      {items.length === 0 ? (
        <EmptyState title="No assignments published yet" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center gap-3">
                <FileText className="size-4 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">{a.title}</p>
                  <p className="text-muted-foreground">
                    {a.classroom} · Due {a.due} {a.marks !== null ? `· Score: ${a.marks}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge
                  status={a.marks !== null ? "approved" : a.submitted ? "uploaded" : "pending"}
                  label={a.marks !== null ? "Graded" : a.submitted ? "Submitted" : "Pending"}
                />
                <Button size="xs" variant={a.submitted ? "outline" : "default"} onClick={() => setActiveId(a.id)}>
                  {a.submitted ? "Edit / Resubmit" : "Submit"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(activeId)}
        onClose={() => setActiveId(null)}
        title="Submit Assignment"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setActiveId(null)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleSubmit()}>
              <Send className="size-3.5" />
              Submit Work
            </Button>
          </>
        }
      >
        <textarea
          rows={5}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Write your solution or notes here..."
          className="w-full rounded-md border border-input bg-background p-3 text-xs"
        />
      </Modal>
    </div>
  );
}
