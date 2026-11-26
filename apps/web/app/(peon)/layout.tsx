import type { ReactNode } from "react";
import { AppShell } from "@/components/shared/app-shell";
import { peonNavConfig } from "@/lib/nav/peon";

export default function PeonLayout({ children }: { children: ReactNode }) {
  return <AppShell nav={peonNavConfig}>{children}</AppShell>;
}
