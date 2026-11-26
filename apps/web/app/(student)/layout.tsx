import type { ReactNode } from "react";
import { AppShell } from "@/components/shared/app-shell";
import { studentNavConfig } from "@/lib/nav/student";

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <AppShell nav={studentNavConfig}>{children}</AppShell>;
}
