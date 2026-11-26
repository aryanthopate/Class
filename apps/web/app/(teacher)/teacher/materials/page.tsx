"use client";

import { FolderOpen, Upload } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";

export default function TeacherMaterialsPage() {
  const materials = [
    { id: "1", title: "Unit 2: Binary Trees & Heaps Notes", file: "trees-notes.pdf", classroom: "FY-Comp-A", download: true },
    { id: "2", title: "Lecture Slides: Graph Traversal", file: "graphs.pptx", classroom: "FY-Comp-A", download: true },
  ];

  return (
    <div>
      <PageHeader
        title="Notes & Materials"
        description="Upload PDFs, slides, and reference documents organized by classroom and subject."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Materials" }]}
        actions={
          <Button size="sm">
            <Upload className="size-4" />
            Upload Material
          </Button>
        }
      />

      <div className="space-y-3">
        {materials.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
            <div className="flex items-center gap-3">
              <FolderOpen className="size-4 text-primary" />
              <div>
                <p className="font-semibold text-foreground">{m.title}</p>
                <p className="text-muted-foreground">{m.classroom} · {m.file}</p>
              </div>
            </div>
            <StatusBadge tone="success" label={m.download ? "Downloadable" : "View Only"} />
          </div>
        ))}
      </div>
    </div>
  );
}
