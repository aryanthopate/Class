export interface NavItem {
  label: string;
  href: string;
  icon: string;
  badge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export interface RoleNavConfig {
  roleLabel: string;
  roleColor: "blue" | "indigo" | "emerald" | "amber" | "slate";
  groups: NavGroup[];
}
