import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LayoutDashboard, Package, FolderTree, Boxes, ClipboardList, Users, Tag, Image as ImgIcon, BarChart3, Settings, LogOut, Menu, Star, Truck, RotateCcw, Undo2, Hash, ScrollText } from "lucide-react";
import { useAuth, useIsAdmin } from "@/lib/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — CAVVE" }] }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/collections", label: "Collections", icon: FolderTree },
  { to: "/admin/inventory", label: "Inventory", icon: Boxes },
  { to: "/admin/orders", label: "Orders", icon: ClipboardList },
  { to: "/admin/refunds", label: "Refunds", icon: RotateCcw },
  { to: "/admin/returns", label: "Returns", icon: Undo2 },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/coupons", label: "Coupons", icon: Tag },
  { to: "/admin/tags", label: "Tags", icon: Hash },
  { to: "/admin/shipping", label: "Shipping", icon: Truck },
  { to: "/admin/homepage", label: "Homepage", icon: ImgIcon },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/audit-logs", label: "Audit Logs", icon: ScrollText },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

function AdminLayout() {
  const { user, loading } = useAuth();
  const isAdmin = useIsAdmin(user?.id);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  if (loading || isAdmin === null) return <div className="p-10 text-sm text-muted-foreground">Loading…</div>;
  if (!isAdmin) return (
    <div className="container-x py-20 text-center">
      <h1 className="font-display text-3xl">Restricted</h1>
      <p className="mt-2 text-sm text-muted-foreground">Admin access required.</p>
      <Link to="/" className="mt-6 inline-block border-b border-foreground pb-0.5 text-sm uppercase tracking-widest">Return home</Link>
    </div>
  );

  const signOut = async () => { await supabase.auth.signOut(); navigate({ to: "/auth", replace: true }); };

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="flex items-center justify-between gap-4 border-b border-border bg-background px-6 py-3 lg:hidden">
        <Link to="/admin" className="font-display text-xl tracking-[0.2em]">CAVVE</Link>
        <button onClick={() => setOpen(!open)}><Menu className="h-5 w-5" /></button>
      </header>
      <div className="flex">
        <aside className={cn("fixed inset-y-0 z-30 w-64 transform border-r border-border bg-background transition-transform lg:relative lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
          <div className="flex h-16 items-center border-b border-border px-6">
            <Link to="/admin" className="font-display text-xl tracking-[0.2em]">CAVVE</Link>
            <span className="ml-2 text-[10px] uppercase tracking-widest text-muted-foreground">Admin</span>
          </div>
          <nav className="p-3">
            {NAV.map((n) => {
              const Icon = n.icon;
              const active = n.exact ? pathname === n.to : pathname.startsWith(n.to);
              return (
                <Link key={n.to} to={n.to} className={cn("flex items-center gap-3 rounded-sm px-3 py-2 text-sm", active ? "bg-foreground text-background" : "hover:bg-secondary")}>
                  <Icon className="h-4 w-4" /> {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-border p-3">
            <Link to="/" className="flex items-center gap-3 rounded-sm px-3 py-2 text-sm hover:bg-secondary">View storefront</Link>
            <button onClick={signOut} className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-sm hover:bg-secondary">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </aside>
        <main className="min-h-[calc(100vh-3rem)] flex-1 p-6 lg:p-10"><Outlet /></main>
      </div>
    </div>
  );
}

export function AdminPage({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <h1 className="font-display text-3xl">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  );
}

export { Button };
