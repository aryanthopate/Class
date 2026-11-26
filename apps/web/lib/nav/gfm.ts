import type { RoleNavConfig } from "./types";

export const gfmNavConfig: RoleNavConfig = {
  roleLabel: "Class Admin (GFM)",
  roleColor: "blue",
  groups: [
    {
      title: "Class Management",
      items: [
        { label: "Class Dashboard", href: "/gfm/dashboard", icon: "LayoutDashboard" },
        { label: "Students", href: "/gfm/students", icon: "GraduationCap" },
        { label: "Teachers", href: "/gfm/teachers", icon: "Users" },
        { label: "Announcements", href: "/gfm/announcements", icon: "Megaphone" },
      ],
    },
    {
      title: "Monitoring",
      items: [
        { label: "Timetable", href: "/gfm/timetable", icon: "Calendar" },
        { label: "Attendance", href: "/gfm/attendance", icon: "ClipboardCheck" },
        { label: "Assessments", href: "/gfm/assessments", icon: "FileCheck2" },
      ],
    },
    {
      title: "Teaching Workspace",
      items: [
        { label: "Teacher Dashboard", href: "/teacher/dashboard", icon: "LayoutDashboard" },
        { label: "Incoming Recordings", href: "/teacher/inbox", icon: "Inbox" },
        { label: "AI Video Studio", href: "/teacher/studio", icon: "Scissors" },
        { label: "My Classrooms", href: "/teacher/classrooms", icon: "School" },
        { label: "Courses", href: "/teacher/courses", icon: "BookMarked" },
        { label: "Materials", href: "/teacher/materials", icon: "FolderOpen" },
        { label: "Assignments", href: "/teacher/assignments", icon: "FileText" },
        { label: "Quizzes", href: "/teacher/quizzes", icon: "HelpCircle" },
        { label: "Live Classes", href: "/teacher/live", icon: "Radio" },
        { label: "Discussions", href: "/teacher/discussions", icon: "MessageSquare" },
      ],
    },
  ],
};
