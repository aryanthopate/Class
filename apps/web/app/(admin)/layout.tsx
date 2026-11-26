import type { ReactNode } from "react";
import { AppShell } from "@/components/shared/app-shell";
import { adminNavConfig } from "@/lib/nav/admin";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AppShell nav={adminNavConfig}>{children}</AppShell>;
}
