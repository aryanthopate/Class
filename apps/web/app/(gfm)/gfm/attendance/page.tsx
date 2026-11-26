import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { ClipboardCheck, AlertTriangle } from "lucide-react";

export default function GfmAttendancePage() {
  return (
    <div>
      <PageHeader
        title="Class Attendance Overview · FY-Comp-A"
        description="Monitor class attendance rates across subjects."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Attendance" }]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <MetricCard title="Class Average" value="92.1%" subtitle="64 students" icon={<ClipboardCheck className="size-5" />} />
        <MetricCard title="Below 75% Threshold" value={3} subtitle="Students needing follow-up" icon={<AlertTriangle className="size-5" />} />
      </div>
    </div>
  );
}
