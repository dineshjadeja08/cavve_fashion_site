import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Heart, ShoppingBag } from "lucide-react";
import { getProductBySlug } from "@/services/products";
import { addToCart } from "@/services/cart";
import { toggleWishlist, isInWishlist } from "@/services/wishlist";
import { useAuth } from "@/lib/use-auth";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { ProductReviews } from "@/components/shop/ProductReviews";

export const Route = createFileRoute("/product/$slug")({
  component: ProductPage,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: product, isLoading } = useQuery({ queryKey: ["product", slug], queryFn: () => getProductBySlug(slug) });
  const [variantId, setVariantId] = useState<string | null>(null);
  const [activeImg, setActiveImg] = useState(0);
  const [wished, setWished] = useState(false);

  useEffect(() => {
    if (!user || !product) return;
    isInWishlist(user.id, product.id).then(setWished);
  }, [user, product]);

  if (isLoading) return <div className="container-x py-20"><p className="text-sm text-muted-foreground">Loading…</p></div>;
  if (!product) throw notFound();

  const images = [...(product.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const variants = (product.product_variants ?? []).filter((v) => v.stock > 0 || true);
  const selectedVariant = variants.find((v) => v.id === variantId) ?? null;
  const price = selectedVariant?.price_cents ?? product.price_cents;

  const onAdd = async () => {
    if (!user) { navigate({ to: "/auth", search: { redirect: `/product/${slug}` } as never }); return; }
    if (variants.length > 0 && !variantId) { toast.error("Please select an option"); return; }
    await addToCart(user.id, product.id, variantId, 1);
    toast.success("Added to bag");
    qc.invalidateQueries({ queryKey: ["cart"] });
  };

  const onWish = async () => {
    if (!user) { navigate({ to: "/auth", search: { redirect: `/product/${slug}` } as never }); return; }
    const now = await toggleWishlist(user.id, product.id);
    setWished(now);
    toast.success(now ? "Saved to wishlist" : "Removed from wishlist");
  };

  return (
    <div className="container-x py-10">
      <nav className="mb-6 text-xs uppercase tracking-[0.18em] text-muted-foreground">
        <Link to="/shop">Shop</Link> / <span className="text-foreground">{product.name}</span>
      </nav>
      <div className="grid gap-10 md:grid-cols-2">
        {/* Gallery */}
        <div>
          <div className="aspect-[4/5] overflow-hidden bg-secondary">
            {images[activeImg] ? <img src={images[activeImg].url} alt={images[activeImg].alt ?? product.name} className="h-full w-full object-cover" /> :
              <div className="grid h-full place-items-center font-display text-3xl text-muted-foreground">CAVVE</div>}
          </div>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {images.map((img, i) => (
                <button key={img.id} onClick={() => setActiveImg(i)} className={`aspect-square overflow-hidden bg-secondary ${i === activeImg ? "ring-1 ring-foreground" : ""}`}>
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="md:pt-4">
          <h1 className="font-display text-3xl md:text-4xl">{product.name}</h1>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-xl">{formatINR(price, product.currency)}</span>
            {product.compare_at_cents && product.compare_at_cents > price && (
              <span className="text-sm text-muted-foreground line-through">{formatINR(product.compare_at_cents, product.currency)}</span>
            )}
          </div>
          {product.short_description && <p className="mt-4 text-sm text-muted-foreground">{product.short_description}</p>}

          {variants.length > 0 && (
            <div className="mt-8">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Select option</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setVariantId(v.id)}
                    disabled={v.stock <= 0}
                    className={`border px-4 py-2 text-sm transition ${variantId === v.id ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground"} ${v.stock <= 0 ? "opacity-40 line-through" : ""}`}
                  >
                    {[v.size, v.color].filter(Boolean).join(" / ")}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <Button onClick={onAdd} size="lg" className="flex-1 min-w-48">
              <ShoppingBag className="mr-2 h-4 w-4" /> Add to bag
            </Button>
            <Button onClick={onWish} variant="outline" size="lg" aria-label="Wishlist">
              <Heart className={`h-4 w-4 ${wished ? "fill-current" : ""}`} />
            </Button>
          </div>

          {product.description && (
            <div className="mt-10 border-t border-border pt-6">
              <h3 className="text-xs uppercase tracking-[0.18em]">Description</h3>
              <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">{product.description}</p>
            </div>
          )}
          {(product.material || product.care) && (
            <div className="mt-6 border-t border-border pt-6 text-sm text-muted-foreground">
              {product.material && <p><span className="text-foreground">Material:</span> {product.material}</p>}
              {product.care && <p className="mt-1"><span className="text-foreground">Care:</span> {product.care}</p>}
            </div>
          )}
        </div>
      </div>

      <ProductReviews productId={product.id} />
    </div>
  );
}
