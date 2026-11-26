"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Drawer({
  open,
  onClose,
  title,
  side = "right",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  side?: "left" | "right";
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex bg-slate-950/50 backdrop-blur-[1px]" role="dialog" aria-modal="true">
      {side === "right" && <div className="flex-1" onClick={onClose} />}
      <div
        className={cn(
          "flex h-full w-72 max-w-[85vw] flex-col border-border bg-card shadow-2xl",
          side === "left" ? "border-r" : "border-l"
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold text-foreground">{title ?? "Menu"}</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close drawer"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">{children}</div>
      </div>
      {side === "left" && <div className="flex-1" onClick={onClose} />}
    </div>
  );
}
