import type { ReactNode } from "react";
import { AppShell } from "@/components/shared/app-shell";
import { gfmNavConfig } from "@/lib/nav/gfm";

export default function GfmLayout({ children }: { children: ReactNode }) {
  return <AppShell nav={gfmNavConfig}>{children}</AppShell>;
}
