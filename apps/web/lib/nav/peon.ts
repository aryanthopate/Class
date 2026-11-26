import type { RoleNavConfig } from "./types";

export const peonNavConfig: RoleNavConfig = {
  roleLabel: "Recording Staff",
  roleColor: "amber",
  groups: [
    {
      title: "Recording Ops",
      items: [
        { label: "Dashboard", href: "/peon/dashboard", icon: "LayoutDashboard" },
        { label: "Upload Lecture", href: "/peon/upload", icon: "UploadCloud" },
        { label: "Today's Schedule", href: "/peon/schedule", icon: "CalendarClock" },
        { label: "Recording History", href: "/peon/history", icon: "History" },
      ],
    },
    {
      title: "Rooms & Support",
      items: [
        { label: "Room Readiness", href: "/peon/rooms", icon: "MonitorCheck" },
        { label: "Equipment Requests", href: "/peon/requests", icon: "Wrench" },
      ],
    },
  ],
};
