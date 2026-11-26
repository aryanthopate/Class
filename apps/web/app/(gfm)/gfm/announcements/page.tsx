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

interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  priority: string;
  author: string;
  date: string;
}

export default function GfmAnnouncementsPage() {
  const { toast } = useToast();
  const [classroomId, setClassroomId] = useState<string | null>(null);
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"normal" | "important" | "urgent">("normal");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const { data: gfmRole } = await supabase
      .from("classroom_roles")
      .select("classroom_id")
      .eq("teacher_id", userData.user.id)
      .eq("role", "gfm")
      .limit(1)
      .maybeSingle();

    if (!gfmRole) return;
    setClassroomId(gfmRole.classroom_id);

    const { data } = await supabase
      .from("announcements")
      .select("id, title, body, priority, created_at, profiles(full_name)")
      .eq("classroom_id", gfmRole.classroom_id)
      .order("created_at", { ascending: false });

    setItems(
      (data ?? []).map((a) => {
        const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
        return {
          id: a.id,
          title: a.title,
          body: a.body,
          priority: a.priority,
          author: p?.full_name ?? "GFM",
          date: a.created_at.slice(0, 10),
        };
      })
    );
  };

  useEffect(() => {
    void load();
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
      priority,
      status: "published",
    });

    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    setBody("");
    toast({ title: "Class announcement published", tone: "success" });
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Class Announcements"
        description="Publish announcements to your GFM-managed classroom."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Announcements" }]}
        actions={
          <Button size="sm" disabled={!classroomId} onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Announcement
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState title="No class announcements yet" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Megaphone className="size-4 text-primary" />
                  <h3 className="text-sm font-semibold">{a.title}</h3>
                </div>
                <StatusBadge status={a.priority} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{a.body}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">Author: {a.author} · {a.date}</p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Class Announcement"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handlePublish()}>Publish</Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as "normal" | "important" | "urgent")} className="h-9 w-full rounded-md border border-input bg-background px-3">
              <option value="normal">Normal</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Body</label>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
