"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";

export default function PeonRoomsPage() {
  const { toast } = useToast();
  const [rooms, setRooms] = useState([
    { id: "1", name: "Room 101", mic: true, camera: true, projector: true, ready: true },
    { id: "2", name: "Room 102", mic: true, camera: false, projector: true, ready: false },
  ]);

  return (
    <div>
      <PageHeader
        title="Room Readiness"
        description="Verify projector, mic, and camera readiness before physical lectures."
        breadcrumbs={[{ label: "Peon", href: "/peon/dashboard" }, { label: "Room Readiness" }]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {rooms.map((r) => (
          <div key={r.id} className="rounded-lg border border-border bg-card p-5 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{r.name}</h3>
              <StatusBadge tone={r.ready ? "success" : "warning"} label={r.ready ? "Ready" : "Check Needed"} />
            </div>
            <div className="flex gap-3 text-muted-foreground">
              <span>Mic: {r.mic ? "OK" : "Issue"}</span>
              <span>Camera: {r.camera ? "OK" : "Issue"}</span>
              <span>Projector: {r.projector ? "OK" : "Issue"}</span>
            </div>
            {!r.ready && (
              <Button
                size="xs"
                onClick={() => {
                  setRooms((prev) =>
                    prev.map((item) =>
                      item.id === r.id ? { ...item, camera: true, ready: true } : item
                    )
                  );
                  toast({ title: `${r.name} marked ready`, tone: "success" });
                }}
              >
                <CheckCircle2 className="size-3.5" />
                Mark Ready
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
