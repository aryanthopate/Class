"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface NotificationRow {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export function NotificationBell({ initialCount = 0 }: { initialCount?: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(initialCount);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL || !clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      return;
    }

    const supabase = createClient();
    let active = true;

    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user || !active) return;

      const { data } = await supabase
        .from("notifications")
        .select("id, title, body, link, is_read, created_at")
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (data && active) {
        setItems(data);
        setUnread(data.filter((n) => !n.is_read).length);
      }

      const channel = supabase
        .channel(`notifications:${userData.user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userData.user.id}`,
          },
          (payload) => {
            const row = payload.new as NotificationRow;
            setItems((prev) => [row, ...prev].slice(0, 10));
            setUnread((c) => c + 1);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    const cleanupPromise = load();
    return () => {
      active = false;
      void cleanupPromise.then((fn) => fn?.());
    };
  }, []);

  const markRead = async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    setUnread((c) => Math.max(0, c - 1));
    if (clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      const supabase = createClient();
      await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Notifications"
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex size-2 rounded-full bg-[#DC5353]" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-border bg-card shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
            <span className="text-xs font-semibold">Notifications</span>
            <span className="text-[11px] text-muted-foreground">{unread} unread</span>
          </div>
          <div className="max-h-72 divide-y divide-border overflow-y-auto">
            {items.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-2 px-3.5 py-2.5 text-xs ${
                    n.is_read ? "opacity-70" : "bg-secondary/30"
                  }`}
                >
                  <div className="min-w-0">
                    {n.link ? (
                      <Link
                        href={n.link}
                        onClick={() => {
                          void markRead(n.id);
                          setOpen(false);
                        }}
                        className="font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {n.title}
                      </Link>
                    ) : (
                      <p className="font-medium text-foreground">{n.title}</p>
                    )}
                    {n.body && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2">
                        {n.body}
                      </p>
                    )}
                  </div>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => void markRead(n.id)}
                      className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="Mark as read"
                    >
                      <Check className="size-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
