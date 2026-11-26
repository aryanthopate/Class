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
import { apiFetch } from "@/lib/api-client";

type TargetAudience = "all" | "student" | "teacher" | "peon";

interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  priority: string;
  audience: TargetAudience;
  author: string;
  date: string;
}

const AUDIENCE_LABELS: Record<TargetAudience, string> = {
  all: "All Users",
  student: "Students Only",
  teacher: "Teachers Only",
  peon: "Peons Only",
};

export default function AdminAnnouncementsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"normal" | "important" | "urgent">("normal");
  const [targetAudience, setTargetAudience] = useState<TargetAudience>("all");
  const [publishing, setPublishing] = useState(false);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("announcements")
      .select("id, title, body, priority, attachments, created_at, profiles(full_name)")
      .order("created_at", { ascending: false });

    setItems(
      (data ?? []).map((a) => {
        const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
        const att = Array.isArray(a.attachments) ? (a.attachments as Array<{ type?: string; target?: string }>) : [];
        const audienceMeta = att.find((x) => x?.type === "audience")?.target as TargetAudience | undefined;
        return {
          id: a.id,
          title: a.title,
          body: a.body,
          priority: a.priority,
          audience: audienceMeta ?? "all",
          author: p?.full_name ?? "Admin",
          date: a.created_at.slice(0, 10),
        };
      })
    );
  };

  useEffect(() => {
    void load();
  }, []);

  const handlePublish = async () => {
    if (!title.trim() || !body.trim()) return;
    setPublishing(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const res = await apiFetch<{ id: string; notifiedCount: number }>("/api/admin/announcements", {
        method: "POST",
        token,
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          priority,
          targetAudience,
        }),
      });

      setOpen(false);
      setTitle("");
      setBody("");
      setTargetAudience("all");
      toast({
        title: "Announcement & notifications sent",
        description: `Notified ${res.notifiedCount} user(s) (${AUDIENCE_LABELS[targetAudience]}).`,
        tone: "success",
      });
      void load();
    } catch (err) {
      toast({
        title: "Failed",
        description: err instanceof Error ? err.message : "Could not send announcement",
        tone: "error",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Institution Announcements"
        description="Publish institution-wide notices. Author identity is always shown."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Announcements" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Announcement
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState title="No announcements yet" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Megaphone className="size-4 text-primary" />
                  {a.title}
                </h3>
                <div className="flex items-center gap-2">
                  <StatusBadge tone="indigo" label={AUDIENCE_LABELS[a.audience]} />
                  <StatusBadge status={a.priority} />
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{a.body}</p>
              <p className="mt-3 text-[11px] text-muted-foreground">
                By {a.author} · {a.date}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Publish Institution Announcement"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={publishing} onClick={() => void handlePublish()}>
              {publishing ? "Sending..." : "Publish & Notify"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Target Audience</label>
            <select
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value as TargetAudience)}
              className="h-9 w-full rounded-md border border-input bg-background px-3"
            >
              <option value="all">All Institution (Students, Teachers & Peons)</option>
              <option value="student">Students Only</option>
              <option value="teacher">Teachers Only</option>
              <option value="peon">Peons / Recording Staff Only</option>
            </select>
          </div>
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
            <label className="mb-1 block font-medium">Message</label>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
