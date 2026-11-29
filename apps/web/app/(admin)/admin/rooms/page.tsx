"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/dialog";
import { EmptyState } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface RoomRow {
  id: string;
  name: string;
  building: string | null;
  capacity: number;
  has_recording_rig: boolean;
}

export default function AdminRoomsPage() {
  const { toast } = useToast();
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [building, setBuilding] = useState("");
  const [capacity, setCapacity] = useState("60");
  const [hasRig, setHasRig] = useState(true);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("rooms")
      .select("id, name, building, capacity, has_recording_rig")
      .order("name");
    setRooms(data ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    if (saving || !name.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
      if (!prof) return;

      const { error } = await supabase.from("rooms").insert({
        institution_id: prof.institution_id,
        name: name.trim(),
        building: building.trim() || null,
        capacity: Number(capacity) || 60,
        has_recording_rig: hasRig,
      });
      if (error) {
        toast({ title: "Failed", description: error.message, tone: "error" });
        return;
      }
      setOpen(false);
      setName("");
      setBuilding("");
      toast({ title: "Room added", tone: "success" });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Physical Rooms"
        description="Manage physical lecture rooms, capacities, and recording rig availability."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Rooms" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            Add Room
          </Button>
        }
      />

      {rooms.length === 0 ? (
        <EmptyState title="No rooms configured" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => (
            <div key={r.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{r.name}</h3>
                <StatusBadge tone={r.has_recording_rig ? "success" : "neutral"} label={r.has_recording_rig ? "Recording Rig" : "No Rig"} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{r.building ?? "Main Campus"}</p>
              <p className="mt-2 text-xs font-medium">Capacity: {r.capacity} seats</p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Physical Room"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={saving || !name.trim()} onClick={() => void handleCreate()}>
              {saving ? "Adding..." : "Add Room"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Room Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" placeholder="Room 204" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Building</label>
            <input value={building} onChange={(e) => setBuilding(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" placeholder="Academic Block B" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Capacity</label>
            <input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={hasRig} onChange={(e) => setHasRig(e.target.checked)} />
            <span>Has recording rig installed</span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
