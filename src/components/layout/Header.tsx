import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Heart, ShoppingBag, User, Menu, X, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { NotificationBell } from "@/components/layout/NotificationBell";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/shop", label: "Shop" },
  { to: "/collections", label: "Collections" },
];

export function Header() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const { user } = useAuth();

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!user) { setCartCount(0); return; }
    let alive = true;
    const load = async () => {
      const { count } = await supabase
        .from("cart_items").select("id", { count: "exact", head: true }).eq("user_id", user.id);
      if (alive) setCartCount(count ?? 0);
    };
    load();
    const ch = supabase.channel(`cart-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "cart_items", filter: `user_id=eq.${user.id}` }, load)
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [user]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <button className="md:hidden" aria-label="Menu" onClick={() => setOpen((v) => !v)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <Link to="/" className="font-display text-2xl tracking-[0.2em]">CAVVE</Link>

        <nav className="hidden gap-8 md:flex">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="text-xs uppercase tracking-[0.18em] hover:text-accent" activeProps={{ className: "text-foreground" }} inactiveProps={{ className: "text-muted-foreground" }}>
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link to="/shop" aria-label="Search" className="hidden sm:block"><Search className="h-4 w-4" /></Link>
          {user && <NotificationBell userId={user.id} />}
          <Link to={user ? "/wishlist" : "/auth"} aria-label="Wishlist"><Heart className="h-4 w-4" /></Link>
          <Link to={user ? "/account" : "/auth"} aria-label="Account"><User className="h-4 w-4" /></Link>
          <Link to="/cart" aria-label="Cart" className="relative">
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-medium text-background">{cartCount}</span>
            )}
          </Link>
        </div>
      </div>

      {open && (
        <nav className="border-t border-border bg-background md:hidden">
          <div className="container-x flex flex-col py-2">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="py-3 text-sm uppercase tracking-[0.18em]">
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
