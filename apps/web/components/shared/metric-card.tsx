import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function MetricCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  className,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  trend?: { label: string; positive?: boolean };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card p-5 shadow-[0_1px_2px_rgba(23,35,60,0.04)] transition-shadow hover:shadow-[0_4px_12px_rgba(23,35,60,0.06)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        </div>
        {icon && (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
            {icon}
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          {trend && (
            <span
              className={cn(
                "font-medium",
                trend.positive ? "text-[#16A36A]" : "text-[#DC5353]"
              )}
            >
              {trend.label}
            </span>
          )}
          {subtitle && (
            <span className="truncate text-muted-foreground">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
}
