import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Minus, Plus, Trash2 } from "lucide-react";
import { getCart, updateCartItem, removeCartItem, cartSubtotalCents, type CartItem } from "@/services/cart";
import { useAuth } from "@/lib/use-auth";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Your bag — CAVVE" }] }),
  component: CartPage,
});

function CartPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["cart", user?.id], enabled: !!user,
    queryFn: () => getCart(user!.id),
  });

  if (loading) return <div className="container-x py-20"><p className="text-sm text-muted-foreground">Loading…</p></div>;
  if (!user) return (
    <div className="container-x py-20 text-center">
      <h1 className="font-display text-3xl">Your bag awaits</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sign in to view your bag.</p>
      <Link to="/auth" className="mt-6 inline-block border-b border-foreground pb-0.5 text-sm uppercase tracking-widest">Sign in</Link>
    </div>
  );

  const subtotal = cartSubtotalCents(items);

  return (
    <div className="container-x py-12">
      <h1 className="font-display text-4xl md:text-5xl">Your bag</h1>
      {isLoading ? <p className="mt-8 text-sm text-muted-foreground">Loading…</p> :
        items.length === 0 ? (
          <div className="mt-12 text-center">
            <p className="text-sm text-muted-foreground">Your bag is empty.</p>
            <Link to="/shop" className="mt-6 inline-block border-b border-foreground pb-0.5 text-sm uppercase tracking-widest">Shop now</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
            <ul className="divide-y divide-border border-y border-border">
              {items.map((it) => <Row key={it.id} item={it} onChange={() => qc.invalidateQueries({ queryKey: ["cart"] })} />)}
            </ul>
            <aside className="h-fit border border-border p-6">
              <h3 className="text-xs uppercase tracking-[0.18em]">Summary</h3>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
                <div className="flex justify-between text-muted-foreground"><dt>Shipping</dt><dd>Calculated at checkout</dd></div>
              </dl>
              <div className="mt-4 flex justify-between border-t border-border pt-4 text-base">
                <span>Total</span><span>{formatINR(subtotal)}</span>
              </div>
              <Link to="/checkout" className="mt-6 block">
                <Button size="lg" className="w-full">Checkout</Button>
              </Link>
            </aside>
          </div>
        )
      }
    </div>
  );
}

function Row({ item, onChange }: { item: CartItem; onChange: () => void }) {
  const [qty, setQty] = useState(item.quantity);
  useEffect(() => setQty(item.quantity), [item.quantity]);
  const img = item.products?.product_images?.[0]?.url;
  const price = item.product_variants?.price_cents ?? item.products?.price_cents ?? 0;
  return (
    <li className="flex gap-4 py-6">
      <div className="h-32 w-24 shrink-0 overflow-hidden bg-secondary">
        {img && <img src={img} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div>
            {item.products && <Link to="/product/$slug" params={{ slug: item.products.slug }} className="text-sm font-medium">{item.products.name}</Link>}
            {item.product_variants && (
              <p className="mt-1 text-xs text-muted-foreground">{[item.product_variants.size, item.product_variants.color].filter(Boolean).join(" / ")}</p>
            )}
          </div>
          <button aria-label="Remove" onClick={async () => { await removeCartItem(item.id); onChange(); toast.success("Removed"); }}>
            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-foreground" />
          </button>
        </div>
        <div className="mt-auto flex items-center justify-between">
          <div className="inline-flex items-center border border-border">
            <button className="px-2 py-1" aria-label="Less" onClick={async () => { const q = Math.max(1, qty - 1); setQty(q); await updateCartItem(item.id, q); onChange(); }}><Minus className="h-3 w-3" /></button>
            <span className="w-8 text-center text-sm">{qty}</span>
            <button className="px-2 py-1" aria-label="More" onClick={async () => { const q = qty + 1; setQty(q); await updateCartItem(item.id, q); onChange(); }}><Plus className="h-3 w-3" /></button>
          </div>
          <span className="text-sm">{formatINR(price * qty)}</span>
        </div>
      </div>
    </li>
  );
}
