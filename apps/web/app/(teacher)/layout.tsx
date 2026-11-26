import type { ReactNode } from "react";
import { TeacherLayoutShell } from "@/components/shared/teacher-layout-shell";

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return <TeacherLayoutShell>{children}</TeacherLayoutShell>;
}
