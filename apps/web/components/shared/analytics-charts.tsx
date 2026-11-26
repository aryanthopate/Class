"use client";

export interface PieSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutPieChart({
  title,
  subtitle,
  slices,
  centerLabel,
  centerSublabel,
}: {
  title: string;
  subtitle?: string;
  slices: PieSlice[];
  centerLabel?: string;
  centerSublabel?: string;
}) {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 56;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>

      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative flex size-40 shrink-0 items-center justify-center">
          <svg viewBox="0 0 150 150" className="size-full -rotate-90">
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="transparent"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-muted/30"
            />
            {total > 0 &&
              slices.map((slice) => {
                const val = Math.max(0, slice.value);
                if (val === 0) return null;
                const fraction = val / total;
                const dash = fraction * circumference;
                const offset = -cumulative * circumference;
                cumulative += fraction;
                return (
                  <circle
                    key={slice.label}
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold text-foreground">
              {centerLabel ?? total}
            </span>
            {centerSublabel && (
              <span className="text-[11px] text-muted-foreground">{centerSublabel}</span>
            )}
          </div>
        </div>

        <ul className="w-full space-y-2 text-xs">
          {slices.map((s) => {
            const pct = total > 0 ? Math.round((Math.max(0, s.value) / total) * 100) : 0;
            return (
              <li key={s.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-foreground">
                  <span
                    className="inline-block size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </span>
                <span className="font-mono text-muted-foreground">
                  {s.value} ({pct}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export interface ComparisonMetric {
  label: string;
  myValue: number; // 0..100
  classAvg: number; // 0..100
  hint?: string;
}

export function ComparisonBarChart({
  title,
  subtitle,
  metrics,
}: {
  title: string;
  subtitle?: string;
  metrics: ComparisonMetric[];
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm bg-[#2563EB]" />
            You
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" />
            Class Average
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {metrics.map((m) => {
          const mine = Math.max(0, Math.min(100, Math.round(m.myValue)));
          const avg = Math.max(0, Math.min(100, Math.round(m.classAvg)));
          const diff = mine - avg;

          return (
            <div key={m.label} className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium text-foreground">{m.label}</span>
                  {m.hint && (
                    <span className="ml-2 text-[11px] text-muted-foreground">{m.hint}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-[#2563EB]">{mine}%</span>
                  <span className="text-muted-foreground">vs {avg}%</span>
                  <span
                    className={
                      diff > 0
                        ? "rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : diff < 0
                          ? "rounded bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                          : "rounded bg-muted px-1.5 py-0.5 text-muted-foreground"
                    }
                  >
                    {diff > 0 ? `+${diff}%` : `${diff}%`}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted/50">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                    style={{ width: `${mine}%` }}
                  />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted/40">
                  <div
                    className="h-full rounded-full bg-slate-400/80 dark:bg-slate-500 transition-all duration-500"
                    style={{ width: `${avg}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
