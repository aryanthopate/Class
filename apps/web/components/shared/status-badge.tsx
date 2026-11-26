import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "primary"
  | "indigo"
  | "success"
  | "warning"
  | "danger";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  primary: "bg-blue-50 text-[#245CC5] border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
  indigo: "bg-indigo-50 text-[#6558D3] border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
  success: "bg-emerald-50 text-[#16A36A] border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  warning: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  danger: "bg-red-50 text-[#DC5353] border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
};

const statusToneMap: Record<string, BadgeTone> = {
  draft: "neutral",
  pending: "neutral",
  uploading: "primary",
  uploaded: "primary",
  processing: "indigo",
  sent_to_teachers: "primary",
  received: "primary",
  accepted: "success",
  in_review: "indigo",
  editing: "indigo",
  ready_to_publish: "success",
  ready: "success",
  published: "success",
  approved: "success",
  present: "success",
  active: "success",
  late: "warning",
  needs_review: "warning",
  reupload_requested: "warning",
  important: "warning",
  rejected: "danger",
  failed: "danger",
  absent: "danger",
  urgent: "danger",
  inactive: "neutral",
};

export function StatusBadge({
  status,
  tone,
  label,
  className,
}: {
  status?: string;
  tone?: BadgeTone;
  label?: string;
  className?: string;
}) {
  const resolvedTone = tone ?? (status ? statusToneMap[status] ?? "neutral" : "neutral");
  const display =
    label ??
    (status ? status.replaceAll("_", " ") : "unknown");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize whitespace-nowrap",
        toneClasses[resolvedTone],
        className
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-75" />
      {display}
    </span>
  );
}
