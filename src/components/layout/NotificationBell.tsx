import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  listNotifications,
  countUnreadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type Notification,
} from "@/services/notifications";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function NotificationBell({ userId }: { userId: string }) {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  const refresh = async () => {
    try {
      const [c, l] = await Promise.all([countUnreadNotifications(), listNotifications()]);
      setCount(c); setItems(l);
    } catch { /* silent */ }
  };

  useEffect(() => {
    let alive = true;
    refresh().catch(() => {});
    const ch = supabase
      .channel(`notif-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => {
        if (alive) refresh();
      })
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const onOpenChange = async (next: boolean) => {
    setOpen(next);
    if (next && count > 0) {
      await markAllNotificationsRead();
      setCount(0);
      setItems((p) => p.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    }
  };

  const onClickItem = async (n: Notification) => {
    if (!n.read_at) await markNotificationRead(n.id);
    setOpen(false);
  };

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button aria-label="Notifications" className="relative">
          <Bell className="h-4 w-4" />
          {count > 0 && (
            <span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-medium text-background">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="border-b border-border px-4 py-3 text-xs uppercase tracking-[0.18em]">Notifications</div>
        <ul className="max-h-96 divide-y divide-border overflow-y-auto">
          {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">You're all caught up.</li>}
          {items.map((n) => {
            const inner = (
              <div className="px-4 py-3 hover:bg-secondary/50">
                <p className="text-sm font-medium">{n.title}</p>
                {n.body && <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{n.body}</p>}
                <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  <Link to={n.link} onClick={() => onClickItem(n)}>{inner}</Link>
                ) : (
                  <button className="block w-full text-left" onClick={() => onClickItem(n)}>{inner}</button>
                )}
              </li>
            );
          })}
        </ul>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
