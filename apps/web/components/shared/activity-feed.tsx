import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export interface ActivityItem {
  id: string;
  title: string;
  actor?: string;
  timestamp: string;
  description?: string;
  icon?: ReactNode;
}

export function ActivityFeed({
  items,
  className,
}: {
  items: ActivityItem[];
  className?: string;
}) {
  if (items.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        No recent activity yet.
      </p>
    );
  }
  return (
    <ul className={cn("space-y-4", className)}>
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3">
          <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
            {item.icon ?? <span className="size-2 rounded-full bg-primary" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-foreground">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {item.description}
              </p>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              {item.actor ? `${item.actor} · ` : ""}
              {item.timestamp}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
