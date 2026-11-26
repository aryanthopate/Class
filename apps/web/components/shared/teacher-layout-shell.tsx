"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AppShell } from "@/components/shared/app-shell";
import { teacherNavConfig } from "@/lib/nav/teacher";
import type { RoleNavConfig } from "@/lib/nav/types";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

const GFM_GROUP = {
  title: "GFM Class Admin",
  items: [
    { label: "Class Dashboard", href: "/gfm/dashboard", icon: "LayoutDashboard" },
    { label: "Students & Onboarding", href: "/gfm/students", icon: "GraduationCap" },
    { label: "Class Teachers", href: "/gfm/teachers", icon: "Users" },
    { label: "GFM Announcements", href: "/gfm/announcements", icon: "Megaphone" },
    { label: "GFM Attendance", href: "/gfm/attendance", icon: "ClipboardCheck" },
  ],
};

export function TeacherLayoutShell({ children }: { children: ReactNode }) {
  const [nav, setNav] = useState<RoleNavConfig>(teacherNavConfig);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function checkGfm() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: gfmRoles } = await supabase
        .from("classroom_roles")
        .select("id")
        .eq("teacher_id", userData.user.id)
        .eq("role", "gfm")
        .limit(1);

      if (gfmRoles && gfmRoles.length > 0) {
        setNav({
          roleLabel: "Teacher · GFM",
          roleColor: "blue",
          groups: [...teacherNavConfig.groups, GFM_GROUP],
        });
      }
    }
    void checkGfm();
  }, []);

  return <AppShell nav={nav}>{children}</AppShell>;
}
