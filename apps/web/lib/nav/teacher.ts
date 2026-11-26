import type { RoleNavConfig } from "./types";

export const teacherNavConfig: RoleNavConfig = {
  roleLabel: "Teacher",
  roleColor: "blue",
  groups: [
    {
      title: "Workspace",
      items: [
        { label: "Dashboard", href: "/teacher/dashboard", icon: "LayoutDashboard" },
        { label: "Incoming Recordings", href: "/teacher/inbox", icon: "Inbox" },
        { label: "AI Video Studio", href: "/teacher/studio", icon: "Scissors" },
      ],
    },
    {
      title: "Teaching",
      items: [
        { label: "My Classrooms", href: "/teacher/classrooms", icon: "School" },
        { label: "Courses", href: "/teacher/courses", icon: "BookMarked" },
        { label: "Materials", href: "/teacher/materials", icon: "FolderOpen" },
        { label: "Announcements", href: "/teacher/announcements", icon: "Megaphone" },
      ],
    },
    {
      title: "Assessment & Live",
      items: [
        { label: "Assignments", href: "/teacher/assignments", icon: "FileText" },
        { label: "Quizzes", href: "/teacher/quizzes", icon: "HelpCircle" },
        { label: "Attendance", href: "/teacher/attendance", icon: "QrCode" },
        { label: "Live Classes", href: "/teacher/live", icon: "Radio" },
        { label: "Discussions", href: "/teacher/discussions", icon: "MessageSquare" },
      ],
    },
  ],
};
