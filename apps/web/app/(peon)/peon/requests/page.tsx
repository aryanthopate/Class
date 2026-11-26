"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";

export default function PeonRequestsPage() {
  const { toast } = useToast();
  const [requests, setRequests] = useState([
    { id: "1", room: "Room 102", item: "Lapel Mic Battery Pack", status: "pending", date: "2026-11-25" },
  ]);
  const [open, setOpen] = useState(false);
  const [room, setRoom] = useState("Room 101");
  const [item, setItem] = useState("");

  return (
    <div>
      <PageHeader
        title="Equipment & Maintenance Requests"
        description="Report faulty mics, tripods, or projector issues to the institution admin."
        breadcrumbs={[{ label: "Peon", href: "/peon/dashboard" }, { label: "Requests" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Request
          </Button>
        }
      />

      <div className="space-y-3">
        {requests.map((req) => (
          <div key={req.id} className="flex items-center justify-between rounded-lg border border-border bg-card p-4 text-xs">
            <div>
              <p className="font-semibold">{req.item}</p>
              <p className="text-muted-foreground">{req.room} · {req.date}</p>
            </div>
            <StatusBadge status={req.status} />
          </div>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Equipment Request"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              onClick={() => {
                if (!item.trim()) return;
                setRequests((prev) => [
                  { id: String(Date.now()), room, item, status: "pending", date: new Date().toISOString().slice(0, 10) },
                  ...prev,
                ]);
                setOpen(false);
                setItem("");
                toast({ title: "Request submitted", tone: "success" });
              }}
            >
              Submit
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Room</label>
            <input value={room} onChange={(e) => setRoom(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Equipment / Issue</label>
            <input value={item} onChange={(e) => setItem(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" placeholder="e.g., HDMI cable replacement" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
