import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { getWishlist, toggleWishlist } from "@/services/wishlist";
import { addToCart } from "@/services/cart";
import { useAuth } from "@/lib/use-auth";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/wishlist")({
  head: () => ({ meta: [{ title: "Wishlist — CAVVE" }] }),
  component: WishlistPage,
});

function WishlistPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["wishlist", user?.id], enabled: !!user,
    queryFn: () => getWishlist(user!.id),
  });

  return (
    <div className="container-x py-12">
      <h1 className="font-display text-4xl md:text-5xl">Wishlist</h1>
      {isLoading ? <p className="mt-8 text-sm text-muted-foreground">Loading…</p> :
        items.length === 0 ? (
          <div className="mt-12 text-center">
            <p className="text-sm text-muted-foreground">Your wishlist is empty.</p>
            <Link to="/shop" className="mt-6 inline-block border-b border-foreground pb-0.5 text-sm uppercase tracking-widest">Discover pieces</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((it) => {
              const img = it.products?.product_images?.[0]?.url;
              return (
                <div key={it.id} className="group">
                  <Link to="/product/$slug" params={{ slug: it.products?.slug ?? "" }} className="block aspect-[3/4] overflow-hidden bg-secondary">
                    {img && <img src={img} alt="" className="h-full w-full object-cover" />}
                  </Link>
                  <div className="mt-3 flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium">{it.products?.name}</p>
                      <p className="text-sm">{formatINR(it.products?.price_cents ?? 0)}</p>
                    </div>
                    <button onClick={async () => { await toggleWishlist(user!.id, it.product_id); qc.invalidateQueries({ queryKey: ["wishlist"] }); }} aria-label="Remove">
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                  <Button variant="outline" size="sm" className="mt-3 w-full" onClick={async () => {
                    await addToCart(user!.id, it.product_id, null, 1);
                    toast.success("Added to bag");
                  }}>Add to bag</Button>
                </div>
              );
            })}
          </div>
        )
      }
    </div>
  );
}
