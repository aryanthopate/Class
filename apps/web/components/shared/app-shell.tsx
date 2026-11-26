"use client";

import { Suspense, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LogOut,
  Menu,
  Search,
} from "lucide-react";
import type { RoleNavConfig } from "@/lib/nav/types";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { DynamicIcon } from "./lucide-icon";
import { Drawer } from "./drawer";
import { NotificationBell } from "./notification-bell";

export interface AppShellUser {
  fullName: string;
  email: string;
  roleLabel?: string;
  institutionName?: string;
}

function AppShellInner({
  nav,
  user,
  unreadNotifications = 0,
  onSignOut,
  children,
}: {
  nav: RoleNavConfig;
  user?: AppShellUser;
  unreadNotifications?: number;
  onSignOut?: () => void;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    if (onSignOut) {
      onSignOut();
      return;
    }
    if (clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    router.push("/sign-in");
    router.refresh();
  };

  const flatItems = nav.groups.flatMap((g) => g.items);
  const mobileBottomItems = flatItems.slice(0, 4);

  const renderNavLinks = (isCollapsed: boolean, onNavigate?: () => void) => (
    <div className="space-y-5">
      {nav.groups.map((group) => (
        <div key={group.title}>
          {!isCollapsed && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.title}
            </p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={isCollapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-sidebar-foreground/80 hover:bg-muted hover:text-foreground",
                      isCollapsed && "justify-center px-2"
                    )}
                  >
                    <DynamicIcon name={item.icon} className="size-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200 md:flex",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-3">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-sm">
              <GraduationCap className="size-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-foreground">
                  Classefy
                </span>
                <span className="block truncate text-[10px] font-medium text-muted-foreground">
                  {nav.roleLabel}
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="size-4" />
            ) : (
              <ChevronLeft className="size-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4">
          {renderNavLinks(collapsed)}
        </nav>

        {user && (
          <div className="border-t border-sidebar-border p-3">
            <div className={cn("flex items-center gap-2.5", collapsed && "justify-center")}>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary-dark">
                {user.fullName.slice(0, 2).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {user.fullName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        side="left"
        title={`Classefy · ${nav.roleLabel}`}
      >
        {renderNavLinks(false, () => setMobileOpen(false))}
      </Drawer>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" />
            </button>
            <div className="hidden items-center gap-2 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-muted-foreground sm:flex sm:w-64">
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">Search classrooms, lectures...</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user?.institutionName && (
              <span className="hidden rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground lg:inline-flex">
                {user.institutionName}
              </span>
            )}
            <NotificationBell initialCount={unreadNotifications} />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-20 sm:px-6 md:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-30 flex h-14 items-center justify-around border-t border-border bg-card/95 px-2 backdrop-blur md:hidden"
        >
          {mobileBottomItems.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 rounded-md px-2 py-1 text-[10px] font-medium",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <DynamicIcon name={item.icon} className="size-4" />
                <span className="max-w-[68px] truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export function AppShell(props: {
  nav: RoleNavConfig;
  user?: AppShellUser;
  unreadNotifications?: number;
  onSignOut?: () => void;
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AppShellInner {...props} />
    </Suspense>
  );
}
