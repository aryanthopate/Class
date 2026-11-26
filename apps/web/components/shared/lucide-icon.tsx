import * as Icons from "lucide-react";
import type { LucideProps } from "lucide-react";

const iconMap: Record<string, React.ComponentType<LucideProps>> = {
  LayoutDashboard: Icons.LayoutDashboard,
  Building2: Icons.Building2,
  Layers: Icons.Layers,
  CalendarRange: Icons.CalendarRange,
  School: Icons.School,
  BookOpen: Icons.BookOpen,
  DoorOpen: Icons.DoorOpen,
  Users: Icons.Users,
  Clock: Icons.Clock,
  Video: Icons.Video,
  Megaphone: Icons.Megaphone,
  ShieldCheck: Icons.ShieldCheck,
  BarChart3: Icons.BarChart3,
  GraduationCap: Icons.GraduationCap,
  Calendar: Icons.Calendar,
  ClipboardCheck: Icons.ClipboardCheck,
  FileCheck2: Icons.FileCheck2,
  Inbox: Icons.Inbox,
  Scissors: Icons.Scissors,
  BookMarked: Icons.BookMarked,
  FolderOpen: Icons.FolderOpen,
  FileText: Icons.FileText,
  HelpCircle: Icons.HelpCircle,
  QrCode: Icons.QrCode,
  Radio: Icons.Radio,
  MessageSquare: Icons.MessageSquare,
  UploadCloud: Icons.UploadCloud,
  CalendarClock: Icons.CalendarClock,
  History: Icons.History,
  MonitorCheck: Icons.MonitorCheck,
  Wrench: Icons.Wrench,
  PlayCircle: Icons.PlayCircle,
  CheckSquare: Icons.CheckSquare,
  Sparkles: Icons.Sparkles,
};

export function DynamicIcon({
  name,
  className = "size-4",
}: {
  name: string;
  className?: string;
}) {
  const Icon = iconMap[name] ?? Icons.Circle;
  return <Icon className={className} aria-hidden="true" />;
}
