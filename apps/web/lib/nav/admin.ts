import type { RoleNavConfig } from "./types";

export const adminNavConfig: RoleNavConfig = {
  roleLabel: "Institution Admin",
  roleColor: "indigo",
  groups: [
    {
      title: "Overview",
      items: [
        { label: "Dashboard", href: "/admin/dashboard", icon: "LayoutDashboard" },
        { label: "Institution", href: "/admin/institution", icon: "Building2" },
      ],
    },
    {
      title: "Academic Structure",
      items: [
        { label: "Departments", href: "/admin/departments", icon: "Layers" },
        { label: "Academic Years", href: "/admin/academic-years", icon: "CalendarRange" },
        { label: "Classrooms", href: "/admin/classrooms", icon: "School" },
        { label: "Subjects", href: "/admin/subjects", icon: "BookOpen" },
        { label: "Rooms", href: "/admin/rooms", icon: "DoorOpen" },
      ],
    },
    {
      title: "People & Operations",
      items: [
        { label: "Users & Roles", href: "/admin/users", icon: "Users" },
        { label: "Timetable", href: "/admin/timetable", icon: "Clock" },
        { label: "Recordings", href: "/admin/recordings", icon: "Video" },
        { label: "Announcements", href: "/admin/announcements", icon: "Megaphone" },
      ],
    },
    {
      title: "Governance",
      items: [
        { label: "Audit Logs", href: "/admin/audit-logs", icon: "ShieldCheck" },
        { label: "Reports", href: "/admin/reports", icon: "BarChart3" },
      ],
    },
  ],
};
