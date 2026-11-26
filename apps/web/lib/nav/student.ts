import type { RoleNavConfig } from "./types";

export const studentNavConfig: RoleNavConfig = {
  roleLabel: "Student",
  roleColor: "emerald",
  groups: [
    {
      title: "Learn",
      items: [
        { label: "Dashboard", href: "/student/dashboard", icon: "LayoutDashboard" },
        { label: "My Classrooms", href: "/student/classrooms", icon: "School" },
        { label: "Recordings", href: "/student/recordings", icon: "PlayCircle" },
        { label: "Courses", href: "/student/courses", icon: "BookOpen" },
      ],
    },
    {
      title: "Tasks & Progress",
      items: [
        { label: "Assignments", href: "/student/assignments", icon: "FileText" },
        { label: "Quizzes", href: "/student/quizzes", icon: "CheckSquare" },
        { label: "Attendance", href: "/student/attendance", icon: "QrCode" },
        { label: "Calendar", href: "/student/calendar", icon: "Calendar" },
      ],
    },
    {
      title: "Support",
      items: [
        { label: "Doubts & Discussions", href: "/student/discussions", icon: "MessageSquare" },
        { label: "AI Study Assistant", href: "/student/assistant", icon: "Sparkles" },
      ],
    },
  ],
};
